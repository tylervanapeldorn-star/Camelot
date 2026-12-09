"""Rival camps: bands that settle far out, build and expand like you do, and send warbands at you.

A camp's folk gather wood, stone and food from its land, place building sites (tents, huts, pens,
watchtowers, a war forge, a palisade, longhouses) and build them, then build a bigger great tent to
grow to the next level, and send folk out to raise war posts toward your hall. A garrison defends its
land and its towers shoot anyone close. Every few nights it sends a warband at you. Burn the great tent
to break the band. Every warrior or worker of theirs you kill sets them back.
"""
import math

from . import settings as S


def dist(ax, ay, bx, by):
    return math.hypot(ax - bx, ay - by)


def cap(text):
    return text[:1].upper() + text[1:]


class CampBuilding:
    def __init__(self, kind, x, y, built=False):
        spec = S.CAMP_BUILDINGS[kind]
        self.kind, self.x, self.y = kind, x, y
        self.w, self.h = spec["size"]
        self.work = spec["work"]
        self.progress = self.work if built else 0.0

    @property
    def built(self):
        return self.progress >= self.work

    @property
    def frac(self):
        return min(1.0, self.progress / self.work) if self.work else 1.0


class Camp:
    def __init__(self, cid, name, color, x, y, post_of=None, level=0):
        self.id = cid
        self.name, self.color = name, color
        self.x, self.y = x, y
        self.post_of = post_of            # the camp this war post belongs to
        self.level = level
        self.strength = float(S.CAMP_LEVELS[level]["need"])
        self.max_hp = self.hp = float(S.CAMP_POST["hp"] if post_of else S.CAMP_LEVELS[level]["hp"])
        self.alive = True
        self.buildings, self.posts = [], []
        self.stock = dict(S.CAMP_START_STOCK)
        self.nights = S.CAMP_ATTACK_NIGHTS[level]   # nightfalls until it attacks
        self.garrison_t = 0.0
        self.folk_t = S.CAMP_FOLK_T
        self.shot_t = 0.0
        self.plan_t = 1.0
        self.upgrading = False            # building a bigger great tent
        self.up_progress = 0.0
        self.want_post = False
        self.built = True                 # a war post starts as a site
        self.progress, self.work = 0.0, float(S.CAMP_POST_WORK)
        self.spots = 0                    # next lot on the camp's plan

    @property
    def is_post(self):
        return self.post_of is not None

    @property
    def radius(self):
        return S.CAMP_POST["radius"] if self.is_post else S.CAMP_LEVELS[self.level]["radius"]

    @property
    def title(self):
        if self.is_post:
            return "War post" if self.built else "War post (building)"
        return S.CAMP_LEVELS[self.level]["name"]

    @property
    def garrison_cap(self):
        return S.CAMP_POST["garrison"] if self.is_post else S.CAMP_LEVELS[self.level]["garrison"]

    @property
    def towers(self):
        return [(b.x, b.y) for b in self.buildings if b.kind == "tower" and b.built]

    @property
    def stockade(self):
        return any(b.kind == "palisade" and b.built for b in self.buildings)

    @property
    def palisade(self):
        """0..1 how much of the palisade stands (0 when there's none)."""
        p = next((b for b in self.buildings if b.kind == "palisade"), None)
        return p.frac if p else 0.0

    @property
    def owner(self):
        return self.post_of or self

    def has(self, kind):
        return any(b.kind == kind and b.built for b in self.buildings)

    def sites(self):
        return [b for b in self.buildings if not b.built]

    def housing(self):
        return 2 + sum(S.CAMP_BUILDINGS[b.kind].get("folk", 0) for b in self.buildings if b.built)


class Rivals:
    def __init__(self, world):
        self.w = world
        self.camps = []          # live camps and war posts
        self.next_id = 1
        self.pending = []        # (day, name, color, level): survivors who will settle again
        self.founded = 0
        self.land_t = 0.0
        self.assign_t = 0.0
        self.names = list(S.CAMP_NAMES)
        world.rng.shuffle(self.names)
        first = self.found()
        first.nights = max(1, S.FIRST_RAID_NIGHT - 1)

    # ------------------------------------------------------------ queries
    def bands(self):
        return [c for c in self.camps if c.alive and not c.is_post]

    def guards_of(self, c):
        return [e for e in self.w.enemies if e.camp is c and e.role == "guard" and e.alive]

    def folk_of(self, c):
        return [e for e in self.w.enemies if e.camp is c and e.role == "folk" and e.alive]

    def held_by(self, x, y, pad=0):
        for c in self.camps:
            if c.alive and dist(x, y, c.x, c.y) < c.radius + pad:
                return c
        return None

    def at(self, x, y, pad=0):
        """The camp whose great tent is at (x, y)."""
        for c in self.camps:
            if c.alive and dist(x, y, c.x, c.y) < S.CAMP_CORE + pad:
                return c
        return None

    def stage(self):
        """How strong the worst band is (0-4), or -1 when there are none."""
        return max([c.level for c in self.bands()] or [-1])

    def threat(self, c):
        """Rough defence of a camp, in fighters of yours needed to match it."""
        g = sum(S.ENEMIES[e.kind]["cost"] for e in self.guards_of(c)) / 3.0
        return 1.0 + g + 1.5 * len(c.towers) + c.max_hp / 800.0

    def next_attack(self):
        """(nights, camp) of the band due to attack soonest, or None."""
        bands = self.bands()
        if not bands:
            return None
        c = min(bands, key=lambda b: b.nights)
        return max(c.nights, S.FIRST_RAID_NIGHT - self.w.night), c

    def doing(self, c):
        """What the camp is working on, for the camp card."""
        if not c.built:
            return f"Raising this war post ({int(100 * c.progress / c.work)}%)"
        if c.upgrading:
            nxt = S.CAMP_LEVELS[c.level + 1]["name"].lower()
            return f"Building a bigger great tent to become a {nxt} ({int(100 * c.up_progress / S.CAMP_PLAN[c.level]['work'])}%)"
        site = next(iter(c.sites()), None)
        if site:
            return f"Building a {S.CAMP_BUILDINGS[site.kind]['name'].lower()} ({int(100 * site.frac)}%)"
        if c.is_post:
            return "Holding the land toward you"
        nxt = self.next_build(c)
        if nxt:
            return f"Gathering for a {S.CAMP_BUILDINGS[nxt]['name'].lower()}"
        if c.level < len(S.CAMP_LEVELS) - 1:
            need = S.CAMP_LEVELS[c.level + 1]["need"]
            if self.can_pay(c, S.CAMP_PLAN[c.level]["up"]) and c.strength < need:
                return f"Gathering warriors before it grows ({int(c.strength)}/{need} strength)"
            return "Gathering wood and stone to grow"
        return "Holding its land"

    # ------------------------------------------------------------ founding
    def found(self, name=None, color=None, level=0):
        w = self.w
        hx, hy = w.hall.x, w.hall.y
        others = [c for c in self.camps if c.alive]
        best, bs = None, -1e9
        for _ in range(80):
            a = w.rng.random() * math.tau
            r = w.rng.uniform(*S.CAMP_DIST)
            x = max(170, min(S.WORLD_W - 170, hx + math.cos(a) * r))
            y = max(170, min(S.WORLD_H - 170, hy + math.sin(a) * r))
            d = dist(x, y, hx, hy)
            if d < 1000 or w.in_zone(x, y) or d < w.radius + 500:
                continue
            sc = min([dist(x, y, o.x, o.y) for o in others] or [2000]) + w.rng.uniform(0, 200)
            if sc > bs:
                best, bs = (x, y), sc
        x, y = best or (hx + 1200, hy)
        if name is None:
            name = self.names.pop(0) if self.names else f"band {self.next_id}"
            color = S.CAMP_COLORS[(self.next_id - 1) % len(S.CAMP_COLORS)]
        c = Camp(self.next_id, name, color, x, y, level=level)
        self.next_id += 1
        self.founded += 1
        self.clear_ground(c.x, c.y, S.CAMP_CORE + 30)
        self.wilds(c)
        for lv in range(level):                      # survivors rebuild what they had, a level lower
            for kind in S.CAMP_PLAN[lv]["build"]:
                self.place(c, kind, built=True)
        self.camps.append(c)
        for _ in range(c.garrison_cap - 1):
            self.spawn_guard(c)
        for _ in range(S.CAMP_FOLK_START + level):
            self.spawn_folk(c)
        self.refresh_land()
        return c

    def wilds(self, c):
        """The land a band settles has woods, stone and berries of its own."""
        from .sim import Node
        w = self.w
        for kind, n, r0, r1 in (("tree", S.CAMP_WILDS["tree"], 0.5, 1.6), ("rock", S.CAMP_WILDS["rock"], 0.6, 1.5),
                                ("berry", S.CAMP_WILDS["berry"], 0.6, 1.3)):
            for _ in range(n):
                for _ in range(20):
                    a = w.rng.random() * math.tau
                    r = w.rng.uniform(S.CAMP_CORE + 50, c.radius * r1 if r1 > 1 else c.radius) if r0 < 1 else 0
                    r = max(r, c.radius * r0) + w.rng.uniform(0, c.radius * (r1 - r0))
                    x, y = c.x + math.cos(a) * r, c.y + math.sin(a) * r
                    if 40 < x < S.WORLD_W - 40 and 40 < y < S.WORLD_H - 40 and dist(x, y, w.hall.x, w.hall.y) > w.radius + 200:
                        w.nodes.append(Node(kind, x, y))
                        break

    def clear_ground(self, x, y, r):
        self.w.nodes = [n for n in self.w.nodes if dist(n.x, n.y, x, y) > r + n.radius]

    def lot(self, c, kind):
        """Where the next building goes: towers round the edge, the rest in a spiral round the great tent."""
        if kind == "palisade":
            return c.x, c.y
        if kind == "tower":
            n = sum(1 for b in c.buildings if b.kind == "tower")
            a = (c.id * 0.9) + n * math.tau / 4 + (n // 4) * 0.4
            r = c.radius * 0.8
            return c.x + math.cos(a) * r, c.y + math.sin(a) * r
        w_, h_ = S.CAMP_BUILDINGS[kind]["size"]
        towers = [(b.x, b.y) for b in c.buildings if b.kind == "tower"]
        for _ in range(80):
            k = c.spots
            c.spots += 1
            a = k * 2.39996 + c.id
            r = S.CAMP_CORE + 40 + 21 * math.sqrt(k)
            if r > c.radius * 0.78:
                c.spots = 0                         # no room further out: go round again, looking for gaps
                continue
            x, y = c.x + math.cos(a) * r, c.y + math.sin(a) * r
            if all(abs(x - b.x) > (w_ + b.w) / 2 + 8 or abs(y - b.y) > (h_ + b.h) / 2 + 8
                   for b in c.buildings if b.kind != "palisade") \
                    and all(dist(x, y, tx, ty) > 30 for tx, ty in towers):
                return x, y
        return None

    def place(self, c, kind, built=False):
        spot = self.lot(c, kind)
        if spot is None:
            return None
        b = CampBuilding(kind, spot[0], spot[1], built)
        if kind != "palisade":
            self.clear_ground(b.x, b.y, max(b.w, b.h) / 2 + 4)
        c.buildings.append(b)
        return b

    def next_build(self, c):
        """The next building on the camp's plan that it hasn't placed yet."""
        if c.is_post:
            return None
        want = {}
        for lv in range(c.level + 1):
            for kind in S.CAMP_PLAN[lv]["build"]:
                want[kind] = want.get(kind, 0) + 1
                if sum(1 for b in c.buildings if b.kind == kind) < want[kind]:
                    return kind
        return None

    def found_post(self, c):
        """Send folk out to raise a war post partway toward your hall."""
        w = self.w
        a = math.atan2(w.hall.y - c.y, w.hall.x - c.x) + w.rng.uniform(-0.5, 0.5)
        d = dist(c.x, c.y, w.hall.x, w.hall.y) * S.CAMP_POST_WAY
        x, y = c.x + math.cos(a) * d, c.y + math.sin(a) * d
        if w.in_zone(x, y) or dist(x, y, w.hall.x, w.hall.y) < w.radius + 300 or self.held_by(x, y, 60):
            return None
        p = Camp(self.next_id, c.name, c.color, x, y, post_of=c, level=c.level)
        p.built, p.hp = False, p.max_hp * 0.3
        self.next_id += 1
        self.clear_ground(x, y, S.CAMP_CORE + 20)
        self.camps.append(p)
        c.posts.append(p)
        w.say(f"{cap(c.name)} are raising a war post to the {w.compass(math.atan2(y - w.hall.y, x - w.hall.x))}.", "bad")
        return p

    def finish_post(self, p):
        p.built, p.hp = True, p.max_hp
        for kind in ("tent", "tent", "tower"):
            self.place(p, kind, built=True)
        self.spawn_guard(p)
        self.refresh_land()

    # ------------------------------------------------------------ units
    def scale(self):
        return 1.0 + 0.04 * max(0, self.w.night - S.FIRST_RAID_NIGHT)

    def pool(self, c):
        return S.RAID_STAGES[min(len(S.RAID_STAGES) - 1, c.owner.level)]["pool"]

    def spawn_guard(self, c):
        from .sim import Enemy
        w = self.w
        a = w.rng.random() * math.tau
        arms = S.CAMP_FORGE_SCALE if c.owner.has("forge") else 1.0
        e = Enemy(w.rng.choice(self.pool(c)), c.x + math.cos(a) * (S.CAMP_CORE + 14),
                  c.y + math.sin(a) * (S.CAMP_CORE + 14), self.scale() * S.CAMP_HOME_SCALE * arms)
        e.camp, e.role, e.post = c, "guard", a
        w.enemies.append(e)
        return e

    def spawn_folk(self, c):
        from .sim import Enemy
        w = self.w
        a = w.rng.random() * math.tau
        e = Enemy("folk", c.x + math.cos(a) * (S.CAMP_CORE + 10), c.y + math.sin(a) * (S.CAMP_CORE + 10))
        e.camp, e.role, e.post = c, "folk", a
        e.task, e.want, e.carry, e.carry_res, e.timer = None, None, 0, None, 0.0
        w.enemies.append(e)
        return e

    def guard_target(self, e):
        """Whoever is trespassing on the camp's land, nearest first."""
        w, c = self.w, e.camp
        reach = c.radius + S.CAMP_GUARD_REACH
        best, bd = None, 1e9
        cands = [s for s in w.settlers if s.alive and not s.indoors]
        if w.leader.alive:
            cands.append(w.leader)
        for o in cands:
            if dist(o.x, o.y, c.x, c.y) < reach:
                d = dist(e.x, e.y, o.x, o.y)
                if d < bd:
                    best, bd = o, d
        if best is None:
            for b in w.buildings:
                if dist(b.x, b.y, c.x, c.y) < reach:
                    d = dist(e.x, e.y, b.x, b.y)
                    if d < bd:
                        best, bd = b, d
        return best

    @staticmethod
    def walk(e, x, y, dt, speed=1.0):
        """Straight-line walk. True on arrival."""
        d = dist(e.x, e.y, x, y)
        step = e.speed * speed * dt
        if d <= step:
            e.x, e.y = x, y
            return True
        e.x += (x - e.x) / d * step
        e.y += (y - e.y) / d * step
        e.walked = getattr(e, "walked", 0.0) + step
        return False

    def guard_home(self, e, dt):
        c = e.camp
        r = c.radius * 0.5
        px, py = c.x + math.cos(e.post) * r, c.y + math.sin(e.post) * r
        if dist(e.x, e.y, px, py) > 4:
            self.walk(e, px, py, dt, 0.6)

    # ------------------------------------------------------------ the camp's folk
    def needs(self, c):
        """The resource the camp is shortest of for what it wants next."""
        want = dict(wood=20, stone=0, food=S.CAMP_FOLK_FOOD * 2)
        nxt = self.next_build(c)
        if nxt:
            for k, v in S.CAMP_BUILDINGS[nxt]["cost"].items():
                want[k] += v
        up = S.CAMP_PLAN[c.level]["up"]
        if up and not nxt:
            for k, v in up.items():
                want[k] += v
        if c.want_post:
            for k, v in S.CAMP_POST_COST.items():
                want[k] += v
        short = {k: want[k] - c.stock[k] for k in want}
        k = max(short, key=lambda r: short[r])
        if short[k] > 0:
            return k
        spare = [r for r in ("wood", "stone", "food") if c.stock[r] < S.CAMP_STOCK_CAP[r]]
        if not spare:
            return None                      # stores are full: rest
        return min(spare, key=lambda r: c.stock[r] / S.CAMP_STOCK_CAP[r])   # stock up for later

    def jobs(self, c):
        """Builders first (two to a site), everyone else gathers."""
        sites = c.sites() + [p for p in c.posts if p.alive and not p.built]
        if c.upgrading:
            sites.insert(0, c)
        for i, e in enumerate(self.folk_of(c)):
            if i < 2 * len(sites):
                site = sites[i // 2]
                if e.task is not site:
                    e.task, e.target = site, None
            else:
                e.task = None

    def update_folk(self, e, dt):
        w, c = self.w, e.camp
        if not c.alive:
            e.hp = 0                         # their home burned: they scatter
            return
        home = (c.x + math.cos(e.post) * (S.CAMP_CORE + 8), c.y + math.sin(e.post) * (S.CAMP_CORE + 8))
        if e.carry and (e.want is None or w.phase == "night"):
            if self.walk(e, *home, dt):
                c.stock[e.carry_res] += e.carry
                e.carry, e.carry_res = 0, None
            return
        if w.phase == "night":
            self.walk(e, *home, dt)
            return
        t = e.task
        if t is not None:                     # building
            if t is c:                          # the bigger great tent
                spot = home
            elif isinstance(t, Camp):           # a war post
                if not t.alive or t.built:
                    e.task = None
                    return
                spot = (t.x + math.cos(e.post) * S.CAMP_CORE * 0.8, t.y + math.sin(e.post) * S.CAMP_CORE * 0.8)
            else:
                if t.built or t not in c.buildings:
                    e.task = None
                    return
                if t.kind == "palisade":
                    r = c.radius * 0.88
                    spot = (c.x + math.cos(e.post) * r, c.y + math.sin(e.post) * r)
                else:
                    spot = (t.x + math.cos(e.post) * (t.w / 2 + 6), t.y + math.sin(e.post) * (t.h / 2 + 6))
            if self.walk(e, *spot, dt):
                rate = S.CAMP_BUILD_RATE * dt
                e.timer += dt
                if e.timer >= 0.6:
                    e.timer = 0.0
                    w.fx("hammer", x=e.x, y=e.y - 10, ttl=0.2)
                if t is c:
                    c.up_progress += rate
                    if c.up_progress >= S.CAMP_PLAN[c.level]["work"]:
                        c.upgrading, c.up_progress = False, 0.0
                        self.level_up(c)
                elif isinstance(t, Camp):
                    t.progress += rate
                    if t.progress >= t.work:
                        self.finish_post(t)
                else:
                    t.progress += rate
            return
        # gathering
        n = e.target
        if e.want is None or n is None or n not in w.nodes or n.amount <= 0:
            e.want = self.needs(c) if not e.carry else (e.carry_res or "wood")
            if e.want is None:               # nothing needed: loaf about the camp
                self.walk(e, c.x + math.cos(e.post) * c.radius * 0.45, c.y + math.sin(e.post) * c.radius * 0.45, dt, 0.4)
                return
            n = self.find_node(c, e, e.want)
            if n is None and e.want != "wood":
                n = self.find_node(c, e, "wood")
                e.want = "wood" if n else e.want
            e.target = n
            if n is None:
                if e.carry:
                    e.want = None             # nothing more out here: take what we have home
                else:
                    self.walk(e, c.x + math.cos(e.post) * c.radius * 0.4, c.y + math.sin(e.post) * c.radius * 0.4, dt, 0.5)
                return
        a = math.atan2(e.y - n.y, e.x - n.x)
        if self.walk(e, n.x + math.cos(a) * (n.radius + 6), n.y + math.sin(a) * (n.radius + 6), dt):
            e.timer += dt
            if e.timer >= S.CAMP_GATHER_T:
                e.timer = 0.0
                n.amount -= 1
                e.carry_res = n.resource
                e.carry += 1
                if n.amount <= 0:
                    w.deplete(n)
                    e.target = None
                if e.carry >= S.CAMP_CARRY:
                    e.want = None             # full: home with it

    def find_node(self, c, e, res):
        best, bd = None, 1e9
        reach = c.radius + S.CAMP_FOLK_REACH * (1 + 0.5 * c.level)
        for o in self.w.nodes:
            if o.alive and o.amount > 0 and o.resource == res and o.kind in ("tree", "rock", "berry") \
                    and dist(o.x, o.y, c.x, c.y) < reach:
                d = dist(e.x, e.y, o.x, o.y)
                if d < bd:
                    best, bd = o, d
        return best

    def on_kill(self, e):
        c = getattr(e, "camp", None)
        if c is not None:
            o = c.owner
            o.strength = max(0.0, o.strength - S.ENEMIES[e.kind]["cost"] * S.CAMP_LOSS)

    # ------------------------------------------------------------ war
    def hit(self, c, dmg, x, y):
        if not c.alive:
            return
        c.hp -= dmg * (3 if self.w.has("siegecraft") else 1)
        self.w.fx("slash", x=c.x + (x - c.x) * 0.4, y=c.y + (y - c.y) * 0.4, ttl=0.15)
        if c.hp <= 0:
            self.burn(c)

    def burn(self, c):
        w = self.w
        doomed = [c] + ([p for p in c.posts if p.alive] if not c.is_post else [])
        for d in doomed:
            d.alive = False
            for e in [e for e in w.enemies if e.camp is d and e.role in ("guard", "folk")]:
                w.enemies.remove(e)        # the defenders and workers scatter
            w.fx("puff", x=d.x, y=d.y)
            w.fx("burn", x=d.x, y=d.y, ttl=6)
        self.camps = [o for o in self.camps if o.alive]
        mult = 1 if c.is_post else c.level + 1
        loot = {k: int(v * mult * (0.5 if c.is_post else 1.0)) for k, v in S.CAMP_LOOT.items()}
        if not c.is_post:                  # and whatever was in their stores
            loot["wood"] += int(c.stock["wood"]) // 2
            loot["stone"] = int(c.stock["stone"]) // 2
            loot["food"] += int(c.stock["food"]) // 2
        for k, v in loot.items():
            w.res[k] += v
        loot = {k: v for k, v in loot.items() if v}
        people = 0 if c.is_post else c.level // 2 + 1
        names = [w.add_settler(c.x + w.rng.uniform(-20, 20), c.y + w.rng.uniform(-20, 20)).name for _ in range(people)]
        text = ", ".join(f"{v} {k}" for k, v in loot.items())
        if c.is_post:
            w.say(f"You burned a war post of {c.name}! Took {text}.", "good")
        else:
            w.stats["camps"] += 1
            self.pending.append((w.day + S.CAMP_RESETTLE_DAYS, c.name, c.color, max(0, c.level - 1)))
            msg = f"You burned the {c.title.lower()} of {c.name}! Took {text}"
            if names:
                msg += f". Freed captives join you: {', '.join(names)}"
            w.say(msg + ".", "good")
        w.fx("text", x=c.x, y=c.y - 30, text=text, color=(240, 210, 120), ttl=1.8)
        if w.war is not None and not w.war.alive:
            w.war, w.war_by = None, None
        self.refresh_land()

    def attack(self, c):
        """Send a warband from the camp (or its war post nearest you) at the town."""
        w = self.w
        n = max(0, w.night - S.FIRST_RAID_NIGHT)
        budget = S.CAMP_BAND_BASE + c.strength * S.CAMP_BAND + w.pop * S.CAMP_BAND_POP
        pool, queue = self.pool(c), []
        while budget > 0:
            kind = w.rng.choice(pool)
            cost = S.ENEMIES[kind]["cost"]
            if cost > budget and queue:
                break
            queue.append(kind)
            budget -= cost
        origin = min([c] + [p for p in c.posts if p.alive and p.built], key=lambda o: dist(o.x, o.y, w.hall.x, w.hall.y))
        a = math.atan2(w.hall.y - origin.y, w.hall.x - origin.x)
        sx, sy = origin.x + math.cos(a) * (origin.radius * 0.6), origin.y + math.sin(a) * (origin.radius * 0.6)
        scale = (1.0 + 0.04 * n) * (S.CAMP_FORGE_SCALE if c.has("forge") else 1.0)
        w.spawn_queue = [(k, sx, sy, scale, c) for k in queue]
        stage = S.RAID_STAGES[min(len(S.RAID_STAGES) - 1, c.level)]
        back = math.atan2(origin.y - w.hall.y, origin.x - w.hall.x)
        w.raid_info = dict(title=stage["title"], count=len(queue), angle=back, camp=c.name)
        w.stats["raids"] += 1
        w.say(f"{stage['title']} of {c.name} march on you from the {w.compass(back)}! ({len(queue)} foes)", "bad")

    def nightfall(self):
        """Called as night falls. True when a camp attacks tonight."""
        w = self.w
        if w.night < S.FIRST_RAID_NIGHT:
            return False
        attacked = False
        for c in sorted(self.bands(), key=lambda b: (b.nights, -b.level)):
            c.nights -= 1
            if c.nights > 0:
                continue
            if attacked:
                c.nights = 1                     # one band a night: the other waits its turn
                continue
            self.attack(c)
            attacked = True
            c.nights = S.CAMP_ATTACK_NIGHTS[c.level] + (1 if w.rng.random() < 0.25 else 0)
        return attacked

    def dawn(self):
        w = self.w
        if self.founded < S.CAMP_COUNT and w.day >= S.CAMP_SECOND_DAY:
            c = self.found()
            c.nights = 2
            w.say(f"A new band, {c.name}, has made camp to the {w.compass(math.atan2(c.y - w.hall.y, c.x - w.hall.x))}.", "bad")
        for item in list(self.pending):
            day, name, color, level = item
            if w.day >= day:
                self.pending.remove(item)
                c = self.found(name, color, level)
                c.nights = 2
                w.say(f"Survivors of {name} have made a new camp to the {w.compass(math.atan2(c.y - w.hall.y, c.x - w.hall.x))}.", "bad")

    # ------------------------------------------------------------ growth
    def refresh_land(self):
        """Mark the resource nodes inside (or close to) a camp's land: your people won't harvest there."""
        live = [c for c in self.camps if c.alive]
        for n in self.w.nodes:
            n.held = any(dist(n.x, n.y, c.x, c.y) < c.radius + S.CAMP_GUARD_REACH + 40 for c in live)

    def level_up(self, c):
        frac = c.hp / c.max_hp
        c.level += 1
        c.max_hp = float(S.CAMP_LEVELS[c.level]["hp"])
        c.hp = c.max_hp * frac
        w = self.w
        w.say(f"{cap(c.name)} have grown into a {c.title.lower()} to the {w.compass(math.atan2(c.y - w.hall.y, c.x - w.hall.x))}.", "bad")
        if c.level in S.CAMP_POST_LEVELS:
            c.want_post = True
        self.refresh_land()

    @staticmethod
    def can_pay(c, cost):
        return all(c.stock.get(k, 0) >= v for k, v in cost.items())

    @staticmethod
    def pay(c, cost):
        for k, v in cost.items():
            c.stock[k] -= v

    def plan(self, c):
        """Like your steward: place the next building, then grow the great tent, then raise a war post."""
        if c.want_post and self.can_pay(c, S.CAMP_POST_COST):
            c.want_post = False
            if self.found_post(c):
                self.pay(c, S.CAMP_POST_COST)
        if c.sites() or c.upgrading:
            return
        nxt = self.next_build(c)
        if nxt:
            cost = S.CAMP_BUILDINGS[nxt]["cost"]
            if self.can_pay(c, cost) and self.place(c, nxt):
                self.pay(c, cost)
            return
        plan = S.CAMP_PLAN[c.level]
        if plan["up"] and c.level < len(S.CAMP_LEVELS) - 1 and c.strength >= S.CAMP_LEVELS[c.level + 1]["need"] \
                and self.can_pay(c, plan["up"]):
            self.pay(c, plan["up"])
            c.upgrading, c.up_progress = True, 0.0

    def update(self, dt):
        w = self.w
        self.land_t -= dt
        if self.land_t <= 0:
            self.land_t = 2.0
            self.refresh_land()
        self.assign_t -= dt
        assign = self.assign_t <= 0
        if assign:
            self.assign_t = 1.5
        for c in list(self.camps):
            if not c.alive:
                continue
            if not c.is_post:
                land = sum(1 for n in w.nodes if n.alive and dist(n.x, n.y, c.x, c.y) < c.radius)
                c.strength += dt * S.CAMP_GROWTH * (1 + min(S.CAMP_LAND_MAX, S.CAMP_LAND * land))
                c.hp = min(c.max_hp, c.hp + dt * 2.0)      # they mend their tent
                for b in c.buildings:
                    food = S.CAMP_BUILDINGS[b.kind].get("food")
                    if food and b.built:
                        c.stock["food"] += food * dt
                c.plan_t -= dt
                if c.plan_t <= 0:
                    c.plan_t = 3.0
                    self.plan(c)
                if assign:
                    self.jobs(c)
                if len(self.folk_of(c)) < c.housing():
                    c.folk_t -= dt
                    if c.folk_t <= 0 and c.stock["food"] >= S.CAMP_FOLK_FOOD:
                        c.folk_t = S.CAMP_FOLK_T
                        c.stock["food"] -= S.CAMP_FOLK_FOOD
                        self.spawn_folk(c)
            if not c.built:
                continue
            if len(self.guards_of(c)) < c.garrison_cap:
                c.garrison_t -= dt
                if c.garrison_t <= 0:
                    c.garrison_t = S.CAMP_GARRISON_T * (1.5 if c.is_post else 1.0) * (0.4 if c.hp < c.max_hp - 1 else 1.0)
                    self.spawn_guard(c)
            towers = c.towers
            if towers:
                c.shot_t -= dt
                if c.shot_t <= 0:
                    c.shot_t = 0.3
                    for tx, ty in towers:
                        t = self.tower_target(c, tx, ty)
                        if t:
                            c.shot_t = S.CAMP_TOWER_RATE / len(towers)
                            w.fx("shot", x=tx, y=ty - 14, x2=t.x, y2=t.y, ttl=0.12)
                            w.damage_friendly(t, S.CAMP_TOWER_DAMAGE * (1 + 0.15 * c.owner.level))
                            break

    def tower_target(self, c, x, y):
        """Nearest trespasser in range: only those on (or close to) the camp's land."""
        w = self.w
        best, bd = None, S.CAMP_TOWER_RANGE
        cands = [s for s in w.settlers if s.alive and not s.indoors]
        if w.leader.alive:
            cands.append(w.leader)
        reach = c.radius + S.CAMP_GUARD_REACH
        for o in cands:
            d = dist(x, y, o.x, o.y)
            if d < bd and dist(o.x, o.y, c.x, c.y) < reach:
                best, bd = o, d
        return best
