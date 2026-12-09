"""Personality and relationships for settlers.

Background simulation only: every settler gets a personality (traits, a liked and a disliked job,
a quirk), a mood, short memories, and a relationship with each settler they have spent time near.
Relationships drift as people meet, turn into friendships, rivalries and partnerships, and are
shaken by deaths. Little of this affects play yet (only who leaves first in a famine); it is the
building block later mechanics (loyalty, desertion, families, events) can read from.
"""
from . import settings as S


class Bond:
    """How one settler feels about another. Kept symmetric: both sides hold the same values."""

    def __init__(self, affinity=0.0, kin=False):
        self.affinity = affinity   # -100 (hate) .. 100 (love)
        self.kin = kin             # same family
        self.partner = False
        self.met = 0               # times they have interacted
        self.label = "acquaintance"

    @property
    def status(self):
        return self.label

    def relabel(self):
        """Update the label; a bond has to fall 10 points past a line before it is lost (no flicker)."""
        a, cur = self.affinity, self.label
        rank = {"acquaintance": 0, "rival": 0, "friend": 1, "close friend": 2, "partner": 2}
        if self.partner:
            new = "partner"
        elif a <= S.RIVAL_AT or (cur == "rival" and a <= S.RIVAL_AT + 10):
            new = "rival"
        else:
            new = "acquaintance"
            for name, at in (("close friend", S.CLOSE_FRIEND_AT), ("friend", S.FRIEND_AT)):
                held = rank[cur] >= rank[name]
                if a >= at or (held and a >= at - 10):
                    new = name
                    break
        self.label = new
        return new


class Mind:
    """A settler's personality, relationships and inner state."""

    def __init__(self, rng, family):
        self.traits = {t: round(rng.random(), 2) for t in S.TRAITS}
        jobs = list(S.JOBS)
        self.likes = rng.choice(jobs)
        jobs.remove(self.likes)
        self.dislikes = rng.choice(jobs)
        self.quirk = rng.choice(S.QUIRKS)
        self.family = family
        self.bonds = {}            # other settler id -> Bond
        self.memories = []         # (time, text), newest last
        self.grief = 0.0
        self.mood = 50.0           # 0..100, recomputed each social tick

    def remember(self, t, text):
        self.memories.append((t, text))
        del self.memories[:-S.MEMORY_LEN]

    def describe(self):
        hi = [t for t, v in self.traits.items() if v >= 0.75]
        lo = [t for t, v in self.traits.items() if v <= 0.2]
        words = dict(bravery=("brave", "timid"), diligence=("hard-working", "lazy"),
                     sociability=("outgoing", "shy"), temper=("hot-headed", "calm"),
                     loyalty=("loyal", "fickle"), curiosity=("curious", "set in their ways"))
        parts = [words[t][0] for t in hi] + [words[t][1] for t in lo]
        return ", ".join(parts[:3] + [self.quirk])


class Society:
    def __init__(self, world):
        self.w = world
        self.t = 0.0
        self.next_family = 1
        self.log = []              # (time, text) of social events, not shown in the UI

    def note(self, text):
        self.log.append((self.w.time, text))
        del self.log[:-60]

    # ------------------------------------------------------------ lifecycle
    def on_join(self, s, kin=False):
        w = self.w
        kin_of = None
        if w.settlers[:-1] and (kin or w.rng.random() < S.KIN_CHANCE):
            kin_of = w.rng.choice(w.settlers[:-1])
        if kin_of is not None:
            family = kin_of.mind.family
        else:
            family = self.next_family
            self.next_family += 1
        s.mind = Mind(w.rng, family)
        if kin_of is not None:
            for o in w.settlers:
                if o is not s and o.mind.family == family:
                    bd = self.bond(s, o, kin=True)
                    bd.affinity = 50.0
                    bd.relabel()
            s.mind.remember(w.time, f"came to join {kin_of.name}")
            self.note(f"{s.name} arrives, kin of {kin_of.name}")
        return kin_of

    def on_birth(self, s, a, b, other=None):
        """A baby of partners a and b: their family, a blend of their natures, close to its kin.
        A royal baby has the consort as both a and b, and other names the ruler."""
        w = self.w
        s.mind = Mind(w.rng, a.mind.family)
        for t in S.TRAITS:
            v = (a.mind.traits[t] + b.mind.traits[t]) / 2 + w.rng.uniform(-0.2, 0.2)
            s.mind.traits[t] = round(max(0.0, min(1.0, v)), 2)
        fams = {a.mind.family, b.mind.family}
        for o in w.settlers:
            if o is not s and o.mind.family in fams:
                bd = self.bond(s, o, kin=True)
                bd.affinity = 70.0 if o in (a, b) else 55.0
                bd.relabel()
        bname = other or b.name
        s.mind.remember(w.time, f"born to {a.name} and {bname}")
        for p, q in (((a, bname),) if other else ((a, b.name), (b, a.name))):
            p.mind.remember(w.time, f"had a baby, {s.name}, with {q}")
            p.mind.grief = max(0.0, p.mind.grief - 20)
        self.note(f"{s.name} born to {a.name} and {bname}")

    def bond(self, a, b, kin=False):
        """The shared Bond between two settlers, created if needed."""
        bd = a.mind.bonds.get(b.id)
        if bd is None:
            bd = Bond(kin=kin)
            a.mind.bonds[b.id] = bd
            b.mind.bonds[a.id] = bd
        return bd

    def on_leave(self, s, died=False):
        w = self.w
        for o in w.settlers:
            if o is s:
                continue
            bd = o.mind.bonds.pop(s.id, None)
            if bd is None:
                continue
            if died and (bd.kin or bd.partner or bd.affinity >= S.FRIEND_AT):
                hurt = 60 if bd.partner else (40 if bd.kin else 25 + bd.affinity * 0.2)
                o.mind.grief += hurt
                o.mind.remember(w.time, f"lost {s.name}")
            elif bd.partner:
                o.mind.remember(w.time, f"{s.name} left")
                o.mind.grief += 20
        if died:
            self.note(f"{s.name} is mourned")

    # ------------------------------------------------------------ helpers
    def compatibility(self, a, b):
        """-1..1: similar people with matching jobs get on; two tempers clash."""
        ta, tb = a.mind.traits, b.mind.traits
        diff = sum(abs(ta[t] - tb[t]) for t in S.TRAITS) / len(S.TRAITS)
        c = 1.0 - 3.0 * diff                      # diff ~0.33 on average -> ~0
        if a.job == b.job and a.job != "idle":
            c += 0.25
        if ta["temper"] > 0.75 and tb["temper"] > 0.75:
            c -= 0.5
        c += 0.3 * (ta["sociability"] + tb["sociability"] - 1.0)
        return max(-1.0, min(1.0, c))

    def friends(self, s):
        return [i for i, b in s.mind.bonds.items() if b.affinity >= S.FRIEND_AT]

    def compute_mood(self, s):
        w, m = self.w, s.mind
        mood = 50.0
        mood += 10 if w.res["food"] >= w.upkeep else -15
        mood += w.cozy_spec["mood"]
        if s.home is not None and w.crowded(s.home):
            mood -= S.CROWD_MOOD
        mood += 10 if s.job == m.likes else (-10 if s.job == m.dislikes else 0)
        nf = sum(1 for b in m.bonds.values() if b.affinity >= S.FRIEND_AT)
        nr = sum(1 for b in m.bonds.values() if b.affinity <= S.RIVAL_AT)
        mood += min(20, 5 * nf) - 5 * nr
        mood += 10 if any(b.partner for b in m.bonds.values()) else 0
        if s.royal:
            mood += S.ROYAL_MOOD
        if w.palace is not None and w.royals():
            mood += S.PALACE_MOOD
        mood -= m.grief * 0.5
        mood += s.cheer
        mood += w.hb.get(("town", "mood"), 0)
        if w.has("festivals"):
            mood += 8
        if w.phase == "night" and w.raid_info:
            mood -= 10 * (1 - m.traits["bravery"])
        return max(0.0, min(100.0, mood))

    # ------------------------------------------------------------ tick
    def update(self, dt):
        w = self.w
        for s in w.settlers:
            s.mind.grief = max(0.0, s.mind.grief - S.GRIEF_DECAY * dt)
        self.t -= dt
        if self.t > 0:
            return
        self.t = S.SOCIAL_TICK
        people = [s for s in w.settlers if not s.indoors]
        for i, a in enumerate(people):
            for b in people[i + 1:]:
                if abs(a.x - b.x) > S.SOCIAL_RANGE or abs(a.y - b.y) > S.SOCIAL_RANGE:
                    continue
                chance = 0.25 + 0.5 * (a.mind.traits["sociability"] + b.mind.traits["sociability"]) / 2
                if w.rng.random() < chance:
                    self.interact(a, b)
        for s in w.settlers:
            s.mind.mood = self.compute_mood(s)

    def courting(self, a, b):
        """Single grown-ups close in age take a shine to each other faster."""
        if a.child or b.child or a.age >= S.FERTILE_AGE or b.age >= S.FERTILE_AGE or abs(a.age - b.age) > 12:
            return False
        return not any(x.partner for x in a.mind.bonds.values()) and not any(x.partner for x in b.mind.bonds.values())

    def interact(self, a, b):
        w = self.w
        bd = self.bond(a, b)
        before = bd.status
        bd.met += 1
        delta = 3.0 * self.compatibility(a, b) + w.rng.uniform(-1.5, 1.5)
        if bd.kin:
            delta += 0.5
        elif self.courting(a, b):
            delta += S.COURTING
        if w.rng.random() < 0.04 * (a.mind.traits["temper"] + b.mind.traits["temper"]):
            delta -= 8.0                           # a quarrel
        bd.affinity = max(-100.0, min(100.0, bd.affinity + delta))
        if (bd.affinity >= S.PARTNER_AT and not bd.kin and not bd.partner and not a.child and not b.child
                and a.royal not in ("consort", "dowager") and b.royal not in ("consort", "dowager")
                and not any(x.partner for x in a.mind.bonds.values())
                and not any(x.partner for x in b.mind.bonds.values())):
            bd.partner = True
        elif bd.partner and bd.affinity < S.FRIEND_AT:
            bd.partner = False
        after = bd.relabel()
        if after != before:
            text = {"partner": "became partners with", "close friend": "became close friends with",
                    "friend": "became friends with", "rival": "became rivals with",
                    "acquaintance": "drifted apart from"}[after]
            a.mind.remember(w.time, f"{text} {b.name}")
            b.mind.remember(w.time, f"{text} {a.name}")
            self.note(f"{a.name} {text} {b.name}")
