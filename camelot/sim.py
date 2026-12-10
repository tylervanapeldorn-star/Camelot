"""Headless simulation. No pygame in here, so it can be tested and balanced without a window."""
import heapq
import math
import random

from . import settings as S
from .camps import Rivals
from .social import Society
from .steward import Steward
from .tech import Tech
from .trade import Trade


def dist(ax, ay, bx, by):
    return math.hypot(ax - bx, ay - by)


def rect_circle_dist(rect, x, y):
    """Distance from a point to the nearest edge of a rect (0 if inside)."""
    cx = max(rect[0], min(x, rect[0] + rect[2]))
    cy = max(rect[1], min(y, rect[1] + rect[3]))
    return dist(cx, cy, x, y)


class Building:
    def __init__(self, kind, x, y, hp=None, site=False):
        spec = S.BUILDINGS.get(kind)
        self.kind = kind
        self.x, self.y = x, y
        self.w, self.h = spec["size"] if spec else (96, 80)
        self.max_hp = hp if hp is not None else spec["hp"]
        self.hp = self.max_hp
        self.cooldown = 0.0
        self.workers = []   # farm: assigned farmers
        self.level = 1      # building upgrades go to 3
        # construction: a site does nothing until builders finish it
        self.work = spec.get("build", 0) if (spec and site) else 0
        self.progress = 0.0
        self.built = not self.work
        if not self.built:
            self.hp = self.max_hp * S.SITE_START_HP

    @property
    def rect(self):
        return (self.x - self.w / 2, self.y - self.h / 2, self.w, self.h)

    @property
    def build_frac(self):
        return 1.0 if self.built else self.progress / self.work

    @property
    def is_wall(self):
        return bool(S.BUILDINGS.get(self.kind, {}).get("wall"))

    @property
    def ground(self):
        """Lies flat (spike pits, moats, a lowered drawbridge): nobody is blocked by it."""
        if self.kind == "drawbridge":
            return not getattr(self, "raised", False)
        return bool(S.BUILDINGS.get(self.kind, {}).get("ground"))

    @property
    def passable(self):
        """Your people walk through it (gates, drawbridges) on their way in and out."""
        spec = S.BUILDINGS.get(self.kind, {})
        return bool(spec.get("gate") or spec.get("bridge"))


class Node:
    def __init__(self, kind, x, y):
        spec = S.NODE_SPECS[kind]
        self.kind, self.x, self.y = kind, x, y
        self.resource = spec["resource"]
        self.max_amount = spec["amount"]
        self.amount = spec["amount"]
        self.radius = spec["radius"]
        self.regrow = 0.0

    @property
    def alive(self):
        return self.amount > 0


class Find:
    """Something worth fetching out in the wilds: supplies, or people who would join."""
    def __init__(self, kind, x, y):
        self.kind, self.x, self.y = kind, x, y
        self.found = False       # spotted by a scout or the leader
        self.claimed = None      # the scout on its way to it
        self.taken = False


class Settler:
    _next_id = 1

    def __init__(self, x, y, name):
        self.id = Settler._next_id
        Settler._next_id += 1
        self.mind = None        # personality and relationships, set by Society.on_join
        self.kin_of = None
        self.x, self.y = x, y
        self.name = name
        self.job = "idle"
        self.hp = S.SETTLER_HP
        self.max_hp = S.SETTLER_HP
        self.gear = set()               # arms and armor taken from the stores (S.GEAR)
        self.child = False              # born here and not grown up yet: eats, can't work
        self.born = None                # the day a child was born
        self.age = 0.0                  # years (S.YEARS_PER_DAY a game day)
        self.vigor = 0.5                # 0 frail .. 1 hardy: how long they will live (S.OLD_AGE)
        self.wear = 0.0                 # years of life lost to wounds and famine
        self.carry = 0
        self.carry_res = None
        self.timer = 0.0
        self.target = None
        self.retarget = 0.0
        self.phase = None       # hunter/scout trip stage: None | out | hunt/search | back
        self.asleep = False     # sleeping at home (night)
        self.on_break = None    # (x, y, seconds left, where) while taking a break
        self.break_t = random.uniform(*S.BREAK_EVERY)
        self.cheer = 0.0        # mood from recent breaks, fading
        self.skills = {}        # job -> [level 1-10, prestige stars, xp toward the next level]
        self.home = None        # the house (hut or hall) this settler's family lives in
        self.royal = None       # None | "consort" (wed to the hero) | "heir" (prince/princess) | "dowager" (widowed consort)
        self.loot = None        # what a scout is bringing home: dict(res=..., people=n, kind=...)
        self.goal = None        # the find a scout is heading for
        self.working = False    # smith standing at the forge
        self.hidden = False
        self.cooldown = 0.0
        self.wander = (x, y)
        self.post_angle = random.random() * math.tau
        self.flip = 0

    @property
    def alive(self):
        return self.hp > 0

    @property
    def indoors(self):
        """Out of sight and reach: sheltering in the hall, or asleep at home."""
        return self.hidden or self.asleep


class Builder:
    """Job logic for settlers whose job is "builder".

    Priority: finish construction sites (nearest first, spreading builders out),
    then repair damaged buildings, otherwise help out by cutting wood."""

    def __init__(self, world):
        self.w = world

    def pick_site(self, s):
        w = self.w
        sites = w.sites()
        if not sites:
            return None
        crew = {}
        for o in w.settlers:
            if o is not s and o.job == "builder" and isinstance(o.target, Building):
                crew[id(o.target)] = crew.get(id(o.target), 0) + 1
        # nearest site, but a site that already has builders counts as further away
        return min(sites, key=lambda b: dist(s.x, s.y, b.x, b.y) + 220 * crew.get(id(b), 0))

    def pick_repair(self, s):
        w = self.w
        hurt = [b for b in w.buildings if b.built and b.hp < b.max_hp]
        if not hurt:
            return None
        return min(hurt, key=lambda b: dist(s.x, s.y, b.x, b.y) * (b.hp / b.max_hp + 0.2))

    def update(self, s, dt):
        w = self.w
        t = s.target if isinstance(s.target, Building) and s.target in w.buildings else None
        if t is not None and t.built and t.hp >= t.max_hp:
            t = None
        s.retarget -= dt
        # stick with an unfinished site once chosen; otherwise look again now and then
        if (s.retarget <= 0 and (t is None or t.built)) or (t is None and isinstance(s.target, Building)):
            s.retarget = 2.0
            t = self.pick_site(s) or self.pick_repair(s)
            if t is not None and s.carry:
                # drop off any wood first
                s.target, s.timer = None, -1
                w.update_gatherer(s, "wood", dt)
                return
            s.target = t
        if t is None:
            w.update_gatherer(s, "wood", dt)
            return
        if rect_circle_dist(t.rect, s.x, s.y) > S.BUILD_REACH:
            # walk to the side of the building nearest to us
            r = t.rect
            tx = max(r[0] - 6, min(s.x, r[0] + r[2] + 6))
            ty = max(r[1] - 6, min(s.y, r[1] + r[3] + 6))
            if tx == s.x and ty == s.y:
                tx, ty = t.x, r[1] + r[3] + 6
            w.move(s, tx, ty, S.SETTLER_SPEED, dt)
            return
        if not t.built:
            w.add_build_work(t, S.BUILDER_RATE * dt * w.skill(s))
            s.timer += dt
            if s.timer >= 0.6:
                s.timer = 0
                w.fx("hammer", x=s.x, y=s.y - 8, ttl=0.2)
        else:
            t.hp = min(t.max_hp, t.hp + S.REPAIR_RATE * dt)


class Leader:
    def __init__(self, x, y):
        self.x, self.y = x, y
        self.hp = S.LEADER_HP
        self.max_hp = S.LEADER_HP
        self.cooldown = 0.0
        self.gather_t = 0.0
        self.respawn = 0.0
        self.facing = 0.0
        self.level, self.xp = 1, 0.0
        self.xp_you = self.xp_self = 0.0   # how much he learned under your control / on his own
        self.goal = None                    # on his own: (what, thing, x, y)
        self.think_t = 0.0
        self.resting = False
        self.doing = "Looking for something to do"
        self.name, self.title = S.HERO_NAME, "King"
        self.age = float(S.HERO_AGE)
        self.folk_id = 0                    # his record in World.folk (the family tree)
        self.spouse = None                  # the consort's settler id
        self.wed_day = None
        self.kids = 0                       # royal children of this ruler
        self.last_birth = -99
        self.reign = 1                      # 1 = the first ruler, 2 = their successor...

    @property
    def alive(self):
        return self.hp > 0


class Enemy:
    def __init__(self, kind, x, y, scale=1.0):
        spec = S.ENEMIES[kind]
        self.kind = kind
        self.x, self.y = x, y
        self.max_hp = int(spec["hp"] * scale)
        self.hp = self.max_hp
        self.damage = spec["damage"] * scale
        self.speed = spec["speed"]
        self.radius = spec["radius"]
        self.cooldown = random.random()
        self.target = None
        self.retarget = 0.0
        self.walked = 0.0       # distance moved since the last stuck check
        self.camp = None        # the rival camp it came from
        self.role = "raid"      # raid: attacks the town | guard: defends its camp
        self.post = 0.0

    @property
    def alive(self):
        return self.hp > 0


class World:
    def __init__(self, seed=None):
        self.rng = random.Random(seed)
        random.seed(seed)
        cx, cy = S.WORLD_W / 2, S.WORLD_H / 2
        self.hall = Building("hall", cx, cy, hp=S.TIERS[0]["hall_hp"])
        self.buildings = [self.hall]
        self.settlers, self.enemies, self.nodes = [], [], []
        self.leader = Leader(cx, cy + 90)
        self.watch_t = S.STUCK_CHECK
        self.home_t = 0.0             # cooldown for leader_home()
        self.res = dict(S.START_RESOURCES)
        self.tier = 0
        self.quota = {j: 0 for j in S.JOBS}
        self.quota.update(woodcutter=1, builder=1)
        self.builders = Builder(self)
        self.society = Society(self)
        self._alarm = 130
        self.stolen = {}              # what raiders carried off tonight (told at dawn)
        self.alert = None             # set when something needs the player's eye (the UI drops the speed to x1)
        self.folk = {}                # settler id -> record kept for the family tree, also after they leave or die
        self.folk[0] = dict(name=f"King {S.HERO_NAME}", parents=[], kids=[], gone=None, born=None, kin_of=None, hero=True)
        self.steward = Steward(self)
        self.trade = Trade(self)
        self.tech = Tech(self)
        self.time = 0.0
        self.phase = "day"
        self.phase_t = 0.0
        self.day = 1
        self.night = 0
        self.arrival_t = 6.0
        self.assign_t = 0.0
        self.spawn_queue = []
        self.spawn_t = 0.0
        self.raid_info = None      # dict(title, count, angle) while a raid is live
        self.log = []              # (time, text, kind)
        self.made, self.used = {}, {}             # goods made and used today (economy)
        self.made_last, self.used_last = {}, {}
        self.effects = []          # dict(kind, ...) short-lived visuals
        self.state = "playing"     # playing | won | lost
        self.stats = dict(kills=0, raids=0, settlers=0, lost=0, finds=0, camps=0)
        self.finds = []
        self.name_pool = list(S.SETTLER_NAMES)
        self.rng.shuffle(self.name_pool)
        self._gen_nodes()
        self.hero_auto = True                  # the hero runs himself until you take control
        self.hero_skills = set()               # the ruler's own skill tree (S.HERO_SKILLS)
        self.hb = {}                           # summed skill buffs: ('me'|'town', key) -> value
        self.war, self.war_by = None, None     # rival camp your fighters are sent against, and who sent them
        self.rivals = Rivals(self)
        for _ in range(S.FINDS_START):
            self.add_find()
        self.cozy = None
        self.cozy_t = 0.0
        self.update_cozy()
        self.say("You arrive with nothing. Stand next to trees to gather wood.", "info")

    # ------------------------------------------------------------ world gen
    def _gen_nodes(self):
        cx, cy = self.hall.x, self.hall.y
        def scatter(kind, n, rmin, rmax):
            for _ in range(n):
                for _ in range(40):
                    a = self.rng.random() * math.tau
                    r = self.rng.uniform(rmin, rmax)
                    x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
                    on_street = (abs(x - cx) < S.STREET_HALF + 20 or abs(y - cy) < S.STREET_HALF + 20) and r < 900
                    if 40 < x < S.WORLD_W - 40 and 40 < y < S.WORLD_H - 40 and not on_street:
                        self.nodes.append(Node(kind, x, y))
                        break
        scatter("berry", 7, 110, 230)
        scatter("tree", 26, 110, 420)
        scatter("tree", 80, 300, 950)
        scatter("rock", 8, 200, 450)
        scatter("rock", 26, 400, 950)
        scatter("berry", 14, 350, 900)
        # the wider wilds
        scatter("tree", 150, 900, 2400)
        scatter("rock", 40, 900, 2400)
        scatter("berry", 24, 900, 2400)
        # the land's other riches, mostly further out (some can't be harvested until the settlement grows)
        scatter("herbs", 30, 250, 1800)
        scatter("clay", 18, 350, 1500)
        scatter("iron", 22, 700, 2300)
        scatter("goldvein", 10, 1200, 2400)
        # the middle wilds, between home and the rival camps
        scatter("tree", 160, 1100, 2300)
        scatter("rock", 45, 1100, 2300)
        # the far wilds of the bigger map
        scatter("tree", 220, 2400, 3800)
        scatter("rock", 60, 2400, 3800)
        scatter("berry", 30, 2400, 3800)
        scatter("herbs", 20, 1800, 3400)
        scatter("iron", 14, 2300, 3600)
        scatter("goldvein", 8, 2400, 3700)
        # the outer wilds, out where the rival bands settle on the larger map
        scatter("tree", 240, 3800, 5400)
        scatter("rock", 60, 3800, 5400)
        scatter("berry", 30, 3800, 5400)
        scatter("herbs", 15, 3400, 5000)
        scatter("iron", 12, 3600, 5200)
        scatter("goldvein", 8, 3700, 5400)

    def add_find(self):
        """Scatter one new find out in the wilds, away from the hall and other finds."""
        if sum(1 for f in self.finds if not f.taken) >= S.FINDS_MAX:
            return None
        kinds = list(S.FINDS)
        weights = [S.FINDS[k]["weight"] for k in kinds]
        kind = self.rng.choices(kinds, weights)[0]
        for _ in range(60):
            x, y = self.rng.uniform(80, S.WORLD_W - 80), self.rng.uniform(80, S.WORLD_H - 80)
            if dist(x, y, self.hall.x, self.hall.y) < max(S.FIND_MIN_DIST, self.radius + 200):
                continue
            if any(dist(x, y, f.x, f.y) < 220 for f in self.finds if not f.taken):
                continue
            f = Find(kind, x, y)
            self.finds.append(f)
            return f
        return None

    # ------------------------------------------------------------ helpers
    def say(self, text, kind="info"):
        self.log.append((self.time, text, kind))
        self.log = self.log[-40:]

    def fx(self, kind, **kw):
        kw.update(kind=kind, ttl=kw.get("ttl", 0.35), t=0.0)
        self.effects.append(kw)

    @property
    def tier_spec(self):
        return S.TIERS[self.tier]

    @property
    def radius(self):
        return self.tier_spec["radius"]

    def count(self, kind, sites=False):
        """Finished buildings of a kind (pass sites=True to include ones still being built)."""
        return sum(1 for b in self.buildings if b.kind == kind and (b.built or sites))

    def sites(self):
        return [b for b in self.buildings if not b.built]

    @property
    def housing(self):
        n = self.tier_spec["housing"] + (4 if self.has("charter") else 0)
        n += sum(self.room(b) for b in self.buildings if b.kind == "palace" and b.built)
        return n + self.levels("hut", lambda x: 3 + x)

    def levels(self, kind, f=lambda x: x):
        """Sum of f(extra levels above 1) over the finished buildings of a kind."""
        return sum(f(b.level - 1) for b in self.buildings if b.kind == kind and b.built)

    # ------------------------------------------------------------ cozy level
    def cozy_points(self):
        pts = 2 + 2 * self.tier
        for b in self.buildings:
            if not b.built:
                continue
            pts += S.COZY_POINTS.get(b.kind, 0) * b.level
            if b is not self.hall and b.hp < b.max_hp * 0.5 and not S.BUILDINGS.get(b.kind, {}).get("wall"):
                pts -= 2
        pts -= S.CROWD_COZY * self.crowding()
        pts += round(S.INNKEEPER_COZY * self.skilled("innkeeper"))
        if self.res["cloth"] > 0:
            pts += self.pop // S.CLOTH_COZY          # well dressed
        if self.res["ale"] > 0:
            pts += S.ALE_COZY * self.count("tavern")  # ale on tap
        if self.has("festivals"):
            pts += self.pop // 6                     # feast days
        if self.res["food"] < self.upkeep:
            pts -= math.ceil(self.pop * 0.5)
        return pts

    # ------------------------------------------------------------ homes and families
    def houses(self):
        return [b for b in self.buildings if b.built and (b.kind == "hut" or b is self.hall)]

    def room(self, b):
        """How many a house holds without crowding."""
        if b is self.hall:
            return self.tier_spec["housing"] + (4 if self.has("charter") else 0)
        if b.kind == "palace":
            return S.PALACE_ROOM + 3 * (b.level - 1)
        return 2 + b.level

    def households(self):
        """Families who live together: kin share a family id, and partners join each other's family."""
        parent = {}
        def root(f):
            while parent.get(f, f) != f:
                f = parent[f]
            return f
        by_id = {s.id: s for s in self.settlers}
        for s in self.settlers:
            for oid, bd in s.mind.bonds.items():
                if bd.partner and oid in by_id:
                    a, b = root(s.mind.family), root(by_id[oid].mind.family)
                    if a != b:
                        parent[max(a, b)] = min(a, b)
        groups = {}
        for s in self.settlers:
            groups.setdefault(root(s.mind.family), []).append(s)
        return list(groups.values())

    def family_name(self, members):
        first = min(members, key=lambda o: o.id)
        return first.name if len(members) == 1 else f"{first.name}'s family"

    def occupants(self, b):
        return [s for s in self.settlers if s.home is b]

    def crowded(self, b):
        return len(self.occupants(b)) > self.room(b)

    def crowding(self):
        """People over the room of the houses they live in, across the settlement."""
        n = {}
        for s in self.settlers:
            if s.home is not None:
                n[s.home] = n.get(s.home, 0) + 1
        return sum(max(0, k - self.room(b)) for b, k in n.items())

    def update_homes(self):
        """Give every family one house. Families stay put while their house stands and fits them;
        otherwise they move to the house with the most room. A family never splits up."""
        houses = self.houses()
        if not houses:
            return
        free = {b: self.room(b) for b in houses}
        pal = self.palace
        royals = [s for s in self.settlers if s.royal] if pal else []
        for s in royals:
            s.home = pal                    # the royal family lives at court
        fams = [[s for s in fam if not (pal and s.royal)] for fam in self.households()]
        fams = sorted([f for f in fams if f], key=len, reverse=True)
        placed = []
        for fam in fams:
            old = fam[0].home if all(s.home is fam[0].home for s in fam) else None
            hut_fits = any(b is not self.hall and free[b] >= len(fam) for b in houses)
            if old in free and free[old] >= len(fam) and not (old is self.hall and hut_fits):
                home = old
            else:
                fits = [b for b in houses if free[b] >= len(fam)]
                home = (max(fits, key=lambda b: (b is not self.hall, -free[b])) if fits else
                        (old if old in free else max(houses, key=lambda b: free[b])))
            free[home] -= len(fam)
            placed.append((fam, home))
        for fam, home in placed:
            moved = fam[0].home is self.hall and home is not self.hall
            for s in fam:
                s.home = home
            if moved:
                self.say(f"{self.family_name(fam)} moved into a hut.", "info")
        crowded_now = {b for b in houses if free[b] < 0}
        for b in crowded_now - getattr(self, "_crowded", set()):
            fam = self.occupants(b)
            where = "the hall" if b is self.hall else "a hut"
            self.say(f"{len(fam)} people are crammed into {where} built for {self.room(b)}. Build more huts.", "bad")
        self._crowded = crowded_now

    def update_cozy(self):
        pts = self.cozy_points()
        ratio = pts / max(4, self.pop)
        lv = max(i for i, c in enumerate(S.COZY_LEVELS) if ratio >= c["at"])
        old = self.cozy["level"] if self.cozy else None
        self.cozy = dict(points=pts, ratio=ratio, level=lv)
        if old is not None and lv > old:
            self.say(f"Your people feel {S.COZY_LEVELS[lv]['name'].lower()}. Cozy level {lv}.", "good")
        elif old is not None and lv < old:
            self.say(f"Comfort slips: {S.COZY_LEVELS[lv]['name'].lower()}.", "bad")

    @property
    def cozy_spec(self):
        return S.COZY_LEVELS[self.cozy["level"] if self.cozy else 1]

    @property
    def work_mult(self):
        boost = (1.3 if self.has("toolmaking") else S.TOOL_BOOST) if self.res["tools"] > 0 else 1.0
        return self.cozy_spec["work"] * boost

    # ------------------------------------------------------------ building upgrades
    def building_upgrade_cost(self, b):
        if b.level >= 3:
            return None
        m = S.UPGRADE_COST_MULT[b.level + 1]
        cost = {k: max(1, round(v * m)) for k, v in self.build_cost(b.kind).items()}
        total = sum(cost.values())
        if b.level + 1 == 3:
            cost["gold"] = cost.get("gold", 0) + 10 + round(total / 12)
            cost["iron"] = cost.get("iron", 0) + 3 + round(total / 30)
        cost["clay"] = cost.get("clay", 0) + 4 + round(total / 20)
        return cost

    def building_upgrade_error(self, b):
        if b is self.hall:
            return "Upgrade the hall with U"
        if not b.built:
            return "Still being built"
        if b.level >= 3:
            return "Fully upgraded"
        need = S.UPGRADE_TIER[b.level + 1]
        if need > self.tier:
            return "Needs " + S.TIERS[need]["name"]
        if not self.can_afford(self.building_upgrade_cost(b)):
            return "Not enough resources"
        return None

    def upgrade_building(self, b):
        err = self.building_upgrade_error(b)
        if err:
            return err
        self.pay(self.building_upgrade_cost(b))
        b.level += 1
        spec = S.BUILDINGS[b.kind]
        m = 1.5 if spec.get("wall") else 1.25
        b.max_hp *= m
        b.hp *= m
        self.fx("puff", x=b.x, y=b.y)
        self.fx("ring", x=b.x, y=b.y, r=40, ttl=0.5)
        if not spec.get("wall"):
            self.say(f"The {spec['name'].lower()} is now level {b.level}.", "good")
        self.assign_t = 0
        return None

    def slots_of(self, b):
        """Workers one building takes, including its upgrade levels."""
        return self.slots(b.kind) + S.JOB_EXTRA.get(b.kind, 0) * (b.level - 1)

    # ------------------------------------------------------------ tech effects
    def has(self, tid):
        return self.tech.has(tid)

    def gather_time(self, res, base=None):
        t = (S.GATHER_TIME[res] if base is None else base) / self.work_mult
        if (res == "wood" and self.has("axes")) or (res == "stone" and self.has("quarry")):
            t *= 0.7
        if res in ("clay", "iron", "gold") and self.has("deep_mines"):
            t *= 0.65
        return t / (1 + self.hb.get(("town", "gather"), 0.0))

    @property
    def carry_max(self):
        return 8 if self.has("baskets") else S.CARRY

    def build_cost(self, kind):
        cost = S.BUILDINGS[kind]["cost"]
        if not self.has("guilds"):
            return cost
        return {k: max(1, round(v * 0.8)) for k, v in cost.items()}

    @property
    def farm_time(self):
        return S.FARM_TIME * (0.6 if self.has("rotation") else 1.0) / self.work_mult / (1 + self.hb.get(("town", "farm"), 0.0))

    def slots(self, kind):
        if kind == "farm" and self.has("plough"):
            return 3
        return S.BUILDINGS[kind].get("workers", 2)

    # ------------------------------------------------------------ job skill
    def skill(self, s, job=None):
        """Work multiplier from a settler's level and prestige stars in a job."""
        k = s.skills.get(job or s.job)
        base = 1.0 if not k else 1.0 + S.SKILL_PER_LEVEL * (k[0] - 1) + S.SKILL_STAR * k[1]
        return base * self.mood_mult(s)

    @staticmethod
    def mood_mult(s):
        """Happy people work faster, miserable ones drag their feet."""
        m = getattr(s, "mind", None)
        return 1.0 if m is None else 1.0 + S.MOOD_WORK * (m.mood - 50) / 100

    @staticmethod
    def skill_need(level, stars):
        return S.SKILL_XP * level * (1 + S.SKILL_STAR_XP * stars)

    def train(self, s, dt):
        """Doing a job makes you better at it: levels 1-10, then a prestige star and a fresh climb."""
        if s.job in ("idle", "child"):
            return
        k = s.skills.setdefault(s.job, [1, 0, 0.0])
        if k[0] >= S.SKILL_MAX and k[1] >= S.SKILL_STARS_MAX:
            return
        k[2] += dt * (1.5 if self.has("schooling") else 1.0) * (1 + self.hb.get(("town", "xp"), 0.0))
        need = self.skill_need(k[0], k[1])
        if k[2] < need:
            return
        k[2] -= need
        name = S.JOB_NAMES[s.job].lower()
        if k[0] < S.SKILL_MAX:
            k[0] += 1
            if k[0] == S.SKILL_MAX:
                self.say(f"{s.name} has mastered the {name}'s craft (level {S.SKILL_MAX}).", "good")
                self.fx("ring", x=s.x, y=s.y, r=22, ttl=0.6)
                if s.mind:
                    s.mind.remember(self.time, f"mastered the {name}'s craft")
            else:
                self.fx("text", x=s.x, y=s.y - 18, text=f"{name} lvl {k[0]}", color=(150, 220, 255), ttl=1.0)
        else:
            k[0], k[1] = 1, k[1] + 1
            self.say(f"{s.name} earns prestige star {k[1]} as {'an' if name[0] in 'aeiou' else 'a'} {name}!", "good")
            self.fx("ring", x=s.x, y=s.y, r=30, ttl=0.8)
            if s.mind:
                s.mind.remember(self.time, f"earned a prestige star as {'an' if name[0] in 'aeiou' else 'a'} {name}")

    def skilled(self, job):
        """Working settlers in a job, each counted by their skill."""
        return sum(self.skill(s) for s in self.settlers if s.job == job and s.working)

    def working(self, job):
        return sum(1 for s in self.settlers if s.job == job and s.working)

    @property
    def upkeep(self):
        """Food eaten at dawn."""
        n = (S.FOOD_PER_SETTLER * self.adults + S.CHILD_FOOD * len(self.children)) * (1 - S.BAKER_SAVE * min(S.BAKER_MAX, self.skilled("baker")))
        return math.ceil(n * 0.75) if self.has("smoking") else math.ceil(n)

    @property
    def research_mult(self):
        return (1 + S.SCHOLAR_BOOST * self.skilled("scholar")) * (1 + self.hb.get(("town", "research"), 0.0))

    @property
    def merchant_mult(self):
        return S.MERCHANT_PRICE * min(S.MERCHANT_MAX, self.skilled("merchant")) + (0.15 if self.has("trade_routes") else 0.0) + self.hb.get(("town", "trade"), 0.0)

    @property
    def guard_mult(self):
        return 1.3 if self.has("spears") else 1.0

    @property
    def shot_mult(self):
        return (1.3 if self.has("fletching") else 1.0) * (1 + self.hb.get(("town", "tower"), 0.0))

    @property
    def shot_reach(self):
        return (40 if self.has("fletching") else 0) + self.hb.get(("town", "reach"), 0)

    @property
    def drill_hp(self):
        return 1.4 if self.has("drills") else 1.0

    @property
    def hall_mult(self):
        return 1.25 if self.has("masonry") else 1.0

    def on_tech(self, tid):
        """One-off changes when a tech is learned (the rest are read live through has())."""
        if tid == "masonry":
            for b in self.buildings:
                m = 1.25 if b is self.hall else 1.5
                b.max_hp *= m
                b.hp *= m
        elif tid == "engineering":
            for b in self.buildings:
                if b.kind in ("tower", "outpost") or S.BUILDINGS.get(b.kind, {}).get("wall"):
                    b.max_hp *= 1.5
                    b.hp *= 1.5
        elif tid == "chivalry":
            L = self.leader
            frac = L.hp / L.max_hp
            L.max_hp = self.hero_base_hp()
            if L.alive:
                L.hp = L.max_hp * frac
        self.fx("ring", x=self.hall.x, y=self.hall.y, r=120, ttl=0.8)

    @property
    def pop(self):
        return len(self.settlers)

    @property
    def adults(self):
        return sum(1 for s in self.settlers if not s.child)

    @property
    def children(self):
        return [s for s in self.settlers if s.child]

    @property
    def guard_slots(self):
        return (S.GUARD_BASE_SLOTS + self.levels("barracks", lambda x: S.BARRACKS_SLOTS + 2 * x) + 2 * self.tier
                + (2 if self.has("drills") else 0))

    def job_cap(self, job):
        """Most settlers a job can take: guards by guard slots, building jobs by their buildings."""
        if job == "guard":
            return self.guard_slots
        if job in S.JOB_SLOTS:
            kind, n = S.JOB_SLOTS[job]
            return self.levels(kind, lambda x: n + S.JOB_EXTRA.get(kind, 0) * x)
        return 99

    @property
    def arms_bonus(self):
        """Damage multiplier from smiths working at forges."""
        return (1.0 + S.SMITH_BONUS * min(S.SMITH_MAX + self.levels("forge"), self.skilled("smith"))) * (1.0 + self.bell_bonus()) * (1 + self.hb.get(("town", "fight"), 0.0))

    def bell_level(self):
        return max((b.level for b in self.buildings if b.kind == "belltower" and b.built), default=0)

    def bell_bonus(self):
        lv = self.bell_level()
        return S.BELL_BONUS + 0.1 * (lv - 1) if lv else 0.0

    def can_afford(self, cost):
        return all(self.res[k] >= v for k, v in cost.items())

    def pay(self, cost):
        for k, v in cost.items():
            self.res[k] -= v

    def dropoffs(self):
        return [b for b in self.buildings if b.kind in ("hall", "storehouse", "outpost") and b.built]

    def nearest_dropoff(self, x, y):
        return min(self.dropoffs(), key=lambda b: dist(x, y, b.x, b.y))

    def node_open(self, n):
        """Whether the settlement is far enough along to harvest this node."""
        return S.NODE_SPECS[n.kind].get("tier", 0) <= self.tier

    def nearest_node(self, x, y, resource, maxd=1e9):
        best, bd = None, maxd
        for n in self.nodes:
            if n.resource == resource and n.alive and self.node_open(n) and not getattr(n, "held", False):
                d = dist(x, y, n.x, n.y)
                if d < bd:
                    best, bd = n, d
        return best

    def nearest_enemy(self, x, y, maxd, armed=False):
        best, bd = None, maxd
        for e in self.enemies:
            if armed and e.role == "folk":
                continue
            d = dist(x, y, e.x, e.y)
            if e.alive and d < bd:
                best, bd = e, d
        return best

    # ------------------------------------------------------------ building
    def placement_error(self, kind, x, y):
        spec = S.BUILDINGS[kind]
        if spec["tier"] > self.tier:
            return "Needs " + S.TIERS[spec["tier"]]["name"]
        if not self.can_afford(self.build_cost(kind)):
            return "Not enough resources"
        if spec.get("unique") and self.count(kind, sites=True):
            return f"You can only have one {spec['name'].lower()}"
        if kind == "outpost":
            if not self.outpost_reach(x, y):
                return f"Too far: outposts go up to {S.OUTPOST_REACH} past your border or another outpost"
        elif not self.in_zone(x, y):
            return "Outside your land (an outpost lets you build further out)"
        held = self.rivals.held_by(x, y, 30)
        if held:
            return f"That land is held by {held.name}"
        w, h = spec["size"]
        rect = (x - w / 2, y - h / 2, w, h)
        for b in self.buildings:
            br = b.rect
            if (rect[0] < br[0] + br[2] and rect[0] + rect[2] > br[0] and
                    rect[1] < br[1] + br[3] and rect[1] + rect[3] > br[1]):
                return "Blocked"
        for n in self.nodes:
            if n.alive and rect_circle_dist(rect, n.x, n.y) < n.radius:
                return "Blocked by resource"
        L = self.leader
        if L.alive and rect_circle_dist(rect, L.x, L.y) < 12:
            return "You're standing there"
        for e in self.enemies:
            if rect_circle_dist(rect, e.x, e.y) < e.radius + 2:
                return "Someone is in the way"
        return None

    # ------------------------------------------------------------ outposts
    def outposts(self):
        return [b for b in self.buildings if b.kind == "outpost" and b.built]

    def outpost_radius(self, b):
        return S.OUTPOST_RADIUS + S.OUTPOST_RADIUS_LEVEL * (b.level - 1)

    def in_zone(self, x, y):
        """Inside your border or a finished outpost's ring: you can build here."""
        if dist(x, y, self.hall.x, self.hall.y) <= self.radius:
            return True
        return any(dist(x, y, b.x, b.y) <= self.outpost_radius(b) for b in self.outposts())

    def outpost_reach(self, x, y):
        if dist(x, y, self.hall.x, self.hall.y) <= self.radius + S.OUTPOST_REACH:
            return True
        return any(dist(x, y, b.x, b.y) <= self.outpost_radius(b) + S.OUTPOST_REACH for b in self.outposts())

    def snap(self, kind, x, y):
        if S.BUILDINGS[kind].get("wall"):
            g = S.WALL_GRID
            return round(x / g) * g, round(y / g) * g
        return x, y

    def build(self, kind, x, y):
        x, y = self.snap(kind, x, y)
        err = self.placement_error(kind, x, y)
        if err:
            return err
        cost = self.build_cost(kind)
        self.pay(cost)
        b = Building(kind, x, y, site=True)
        b.paid = cost
        if self.has("masonry"):
            b.max_hp *= 1.5
            b.hp *= 1.5
        if self.has("engineering") and (kind in ("tower", "outpost") or S.BUILDINGS[kind].get("wall")):
            b.max_hp *= 1.5
            b.hp *= 1.5
        self.buildings.append(b)
        self.fx("puff", x=x, y=y)
        return None

    def add_build_work(self, b, amount):
        """Push a construction site forward; finishes it when the work is done."""
        if b.built:
            return
        step = min(amount * (1.5 if self.has("guilds") else 1.0) * (1.4 if self.has("engineering") else 1.0) * self.work_mult * (1 + self.hb.get(("town", "build"), 0.0)),
                   b.work - b.progress)
        b.progress += step
        b.hp = min(b.max_hp, b.hp + b.max_hp * (1 - S.SITE_START_HP) * step / b.work)
        if b.progress >= b.work - 1e-6:
            self.finish_building(b)

    def finish_building(self, b):
        b.built = True
        b.progress = b.work
        self.fx("puff", x=b.x, y=b.y)
        spec = S.BUILDINGS[b.kind]
        old = next((o for o in self.buildings if getattr(o, "moving_to", None) is b), None)
        if old is not None:                          # a move: the old building comes down now
            self.demolish(old)
            self.stats["moved"] = self.stats.get("moved", 0) + 1
            self.say(f"The new {spec['name'].lower()} is up and the old one has been torn down (half its cost back).", "good")
            if b.kind in ("hut", "palace"):
                self.update_homes()
            return
        if b.kind == "hut":
            self.say("A hut is finished. Room for 3 more settlers.")
        elif not spec.get("wall"):
            self.say(f"The {spec['name'].lower()} is finished.", "good")

    def demolish(self, b):
        if b is self.hall or b not in self.buildings:
            return
        cost = getattr(b, "paid", None) or S.BUILDINGS[b.kind]["cost"]
        for k, v in cost.items():
            # cancelling an unfinished site gives everything back
            self.res[k] += v if not b.built else v // 2
        self.remove_building(b)

    def remove_building(self, b):
        if b in self.buildings:
            self.buildings.remove(b)
        for o in self.buildings:                     # a move whose new site is gone is called off
            if getattr(o, "moving_to", None) is b:
                o.moving_to = None
        for s in self.settlers:
            if s.target is b:
                s.target = None
        self.fx("puff", x=b.x, y=b.y)

    def building_at(self, x, y):
        for b in reversed(self.buildings):
            r = b.rect
            if r[0] <= x <= r[0] + r[2] and r[1] <= y <= r[1] + r[3]:
                return b
        return None

    def upgrade_cost(self):
        if self.tier + 1 >= len(S.TIERS):
            return None
        cost = S.TIERS[self.tier + 1]["cost"]
        if self.has("charter"):
            return {k: round(v * 0.75) for k, v in cost.items()}
        return cost

    def upgrade_error(self):
        nxt = self.upgrade_cost()
        if nxt is None:
            return "Already a castle"
        spec = S.TIERS[self.tier + 1]
        if self.adults < spec["pop"]:
            return f"Needs {spec['pop']} grown settlers"
        if not self.can_afford(nxt):
            return "Not enough resources"
        return None

    def upgrade(self):
        err = self.upgrade_error()
        if err:
            return err
        self.pay(self.upgrade_cost())
        self.tier += 1
        spec = self.tier_spec
        self.hall.max_hp = spec["hall_hp"] * self.hall_mult
        self.hall.hp = self.hall.max_hp
        self.hall.w, self.hall.h = 96 + 14 * self.tier, 80 + 12 * self.tier
        self.say(f"Your settlement is now a {spec['name']}!", "good")
        self.fx("ring", x=self.hall.x, y=self.hall.y, r=spec["radius"], ttl=1.2)
        return None

    def set_quota(self, job, delta):
        self.steward.auto_jobs = False      # the player takes charge of jobs
        cap = self.job_cap(job)
        self.quota[job] = max(0, min(cap, self.quota[job] + delta))
        self.assign_t = 0

    # ------------------------------------------------------------ people
    def add_settler(self, x, y, kin=False):
        name = self.name_pool.pop() if self.name_pool else "Villager"
        if not self.name_pool:
            self.name_pool = list(S.SETTLER_NAMES)
        s = Settler(x, y, name)
        s.age = self.rng.uniform(*S.ARRIVE_AGE)
        s.vigor = round(self.rng.random(), 2)
        self.settlers.append(s)
        self.stats["settlers"] += 1
        s.kin_of = self.society.on_join(s, kin)
        self.remember_person(s, kin_of=s.kin_of)
        self.update_homes()
        return s

    def remember_person(self, s, parents=(), kin_of=None):
        self.folk[s.id] = dict(name=s.name, parents=[p.id for p in parents], kids=[], gone=None,
                               born=self.day if parents else None, kin_of=kin_of.id if kin_of else None)
        for p in parents:
            if p.id in self.folk:
                self.folk[p.id]["kids"].append(s.id)

    def person_gone(self, s, how):
        if s.id in self.folk:
            self.folk[s.id]["gone"] = how
            self.folk[s.id]["age"] = int(s.age)

    def family_tree(self, s):
        """Generations around a settler, as rows of ids (oldest first), plus links parent -> child."""
        f = self.folk
        rec = lambda i: f.get(i, dict(parents=[], kids=[]))
        uniq = lambda xs: list(dict.fromkeys(x for x in xs if x in f))
        me = rec(s.id)
        parents = uniq(me["parents"])
        grand = uniq(g for p in parents for g in rec(p)["parents"])
        sibs = uniq(k for p in parents for k in rec(p)["kids"] if k != s.id)
        kids = uniq(me["kids"])
        grandkids = uniq(g for k in kids for g in rec(k)["kids"])
        partner = next((oid for oid, bd in s.mind.bonds.items() if bd.partner), None) if s.mind else None
        if partner is None:     # the other parent of their children, even if gone
            partner = next((p for k in kids for p in rec(k)["parents"] if p != s.id), None)
        mid = sibs + [s.id] + ([partner] if partner in f and partner not in sibs else [])
        rows = [("Grandparents", grand), ("Parents", parents), ("", mid), ("Children", kids), ("Grandchildren", grandkids)]
        rows = [(lab, ids) for lab, ids in rows if ids]
        shown = {i for _, ids in rows for i in ids}
        links = [(p, i) for i in shown for p in rec(i)["parents"] if p in shown]
        if partner in shown:
            links.append(("partner", s.id, partner))
        alive = {o.id: o for o in self.settlers}
        other = [alive[i] for i, bd in (s.mind.bonds.items() if s.mind else []) if bd.kin and i in alive and i not in shown]
        return rows, links, other

    def birth(self, a, b):
        """A couple has a baby: it joins their family and home, and needs a few days to grow up."""
        name = self.name_pool.pop() if self.name_pool else "Villager"
        if not self.name_pool:
            self.name_pool = list(S.SETTLER_NAMES)
        home = a.home if a.home in self.buildings else self.hall
        x, y = self.door(home)
        s = Settler(x, y, name)
        s.child, s.born, s.job = True, self.day, "child"
        s.vigor = round(max(0.0, min(1.0, (a.vigor + b.vigor) / 2 + self.rng.uniform(-0.2, 0.2))), 2)
        s.hp = s.max_hp = S.CHILD_HP
        self.settlers.append(s)
        self.stats["births"] = self.stats.get("births", 0) + 1
        self.society.on_birth(s, a, b)
        self.remember_person(s, parents=(a, b))
        self.update_homes()
        self.fx("ring", x=x, y=y, r=18, ttl=0.6)
        self.say(f"{a.name} and {b.name} had a baby, {s.name}.", "good")
        return s

    def couples(self):
        """Partner pairs of grown-ups."""
        by_id = {s.id: s for s in self.settlers}
        out = []
        for s in self.settlers:
            for oid, bd in s.mind.bonds.items():
                o = by_id.get(oid)
                if (bd.partner and o is not None and s.id < oid and not s.child and not o.child
                        and s.age < S.FERTILE_AGE and o.age < S.FERTILE_AGE):
                    out.append((s, o, bd))
        return out

    def births(self):
        """At dawn, couples with room and food may have a baby."""
        if self.res["food"] < self.upkeep * S.BIRTH_FOOD:
            return
        room = self.housing + max(2, int(self.housing * S.KIN_OVERFLOW))
        for a, b, bd in self.couples():
            if self.pop >= room:
                return
            kids = getattr(bd, "kids", 0)
            if kids >= S.CHILD_MAX or self.day - getattr(bd, "last_birth", -99) < S.BIRTH_GAP:
                continue
            if self.rng.random() < S.BIRTH_CHANCE:
                bd.kids, bd.last_birth = kids + 1, self.day
                self.birth(a, b)

    # ------------------------------------------------------------ the royal family
    @property
    def palace(self):
        return next((b for b in self.buildings if b.kind == "palace" and b.built), None)

    @property
    def consort(self):
        sid = self.leader.spouse
        return next((s for s in self.settlers if s.id == sid), None) if sid is not None else None

    def royals(self):
        return [s for s in self.settlers if s.royal]

    def heirs(self):
        return sorted([s for s in self.settlers if s.royal == "heir"], key=lambda s: (s.child, -s.age, s.id))

    def plain_name(self, s):
        return s.name.split(" ", 1)[1] if s.royal else s.name

    def can_wed(self, s):
        """Single grown-ups who are not royal can marry the hero, while he has no living spouse."""
        if self.consort is not None or s.child or s.royal or s.age >= S.FERTILE_AGE - 5:
            return False
        return not any(bd.partner for bd in s.mind.bonds.values())

    def wed(self, s):
        if not self.can_wed(s):
            return False
        L = self.leader
        base = s.name
        title = "Queen" if base in S.FEMININE_NAMES else "Consort"
        s.royal, s.name = "consort", f"{title} {base}"
        L.spouse, L.wed_day, L.kids, L.last_birth = s.id, self.day, 0, -99
        if s.id in self.folk:
            self.folk[s.id]["name"] = s.name
            self.folk[s.id]["wed"] = L.folk_id
        s.mind.remember(self.time, f"married {L.title} {L.name}")
        s.mind.grief = 0.0
        self.society.note(f"{base} married {L.title} {L.name}")
        self.fx("ring", x=s.x, y=s.y, r=30, ttl=0.9)
        self.say(f"{L.title} {L.name} has married {base}! Long live the {title.lower()}.", "good")
        self.update_homes()
        return True

    def royal_dawn(self):
        """The hero picks a spouse if you haven't, and the royal couple may have a baby."""
        L = self.leader
        c = self.consort
        if L.spouse is not None and c is None:
            L.spouse = None                 # the consort died or left: he may wed again
        if c is None and self.tier >= S.ROYAL_FROM_TIER and self.day >= S.ROYAL_WED_DAY:
            cands = [s for s in self.settlers if self.can_wed(s)]
            if cands:
                self.wed(max(cands, key=lambda s: s.mind.mood + 20 * s.vigor - abs(s.age - 22) + self.rng.uniform(0, 10)))
            return
        if (c is None or c.child or c.age >= S.FERTILE_AGE or L.kids >= S.ROYAL_KIDS
                or self.day - L.last_birth < S.ROYAL_GAP or self.res["food"] < self.upkeep * S.BIRTH_FOOD):
            return
        chance = S.ROYAL_BIRTH + (S.PALACE_BIRTH if self.palace else 0.0)
        if self.rng.random() < chance:
            self.royal_birth(c)

    def royal_birth(self, c):
        L = self.leader
        girl = self.rng.random() < 0.5
        pool = [n for n in self.name_pool if (n in S.FEMININE_NAMES) == girl] or [n for n in S.SETTLER_NAMES if (n in S.FEMININE_NAMES) == girl]
        base = self.rng.choice(pool)
        if base in self.name_pool:
            self.name_pool.remove(base)
        home = c.home if c.home in self.buildings else self.hall
        x, y = self.door(home)
        s = Settler(x, y, f"{'Princess' if girl else 'Prince'} {base}")
        s.child, s.born, s.job, s.royal = True, self.day, "child", "heir"
        s.vigor = round(max(0.0, min(1.0, (c.vigor + 0.7) / 2 + self.rng.uniform(-0.2, 0.2))), 2)
        s.hp = s.max_hp = S.CHILD_HP
        self.settlers.append(s)
        self.stats["births"] = self.stats.get("births", 0) + 1
        self.stats["royals"] = self.stats.get("royals", 0) + 1
        self.society.on_birth(s, c, c, other=f"{L.title} {L.name}")
        self.remember_person(s, parents=(c,))
        self.folk[s.id]["parents"].append(L.folk_id)
        if L.folk_id in self.folk:
            self.folk[L.folk_id]["kids"].append(s.id)
        L.kids += 1
        L.last_birth = self.day
        self.update_homes()
        self.fx("ring", x=x, y=y, r=24, ttl=0.8)
        self.say(f"A royal baby! {s.name} is born to {L.title} {L.name} and {c.name}.", "good")
        return s

    def succession(self):
        """The ruler dies of old age: the eldest grown heir is crowned, else the consort, else the ablest settler."""
        L = self.leader
        old = f"{L.title} {L.name}"
        if L.folk_id in self.folk:
            self.folk[L.folk_id]["gone"] = "old age"
            self.folk[L.folk_id]["age"] = int(L.age)
        grown = [s for s in self.heirs() if not s.child]
        heir = grown[0] if grown else None
        c = self.consort
        new = heir or (c if c is not None and not c.child else None)
        if new is None:
            adults = [s for s in self.settlers if not s.child]
            new = max(adults, key=lambda s: (s.mind.mood + 10 * sum(v[0] for v in s.skills.values()))) if adults else None
        keep = max(1, int(L.level * S.HEIR_LEVELS)) if new is heir and heir is not None else 1
        if c is not None and c is not new:
            c.royal = "dowager"
        L.spouse, L.wed_day, L.kids, L.last_birth = None, None, 0, -99
        if new is not None:
            base = new.name.split(" ", 1)[1] if new.royal else new.name
            L.name, L.age, L.folk_id = base, max(float(S.ADULT_AGE), new.age), new.id
            L.x, L.y = new.x, new.y
            for g in new.gear:
                self.res[g] += 1
            new.gear.clear()
            self.settlers.remove(new)
            self.free_settler(new)
            self.society.on_leave(new)
            if new.id in self.folk:
                self.folk[new.id]["name"] = f"{'Queen' if base in S.FEMININE_NAMES else 'King'} {base}"
        else:
            L.name, L.age, L.folk_id = f"{S.HERO_NAME} the Younger", 25.0, -L.reign
            self.folk[L.folk_id] = dict(name=f"King {L.name}", parents=[], kids=[], gone=None, born=None, kin_of=None, hero=True)
        L.title = "Queen" if L.name in S.FEMININE_NAMES else "King"
        L.reign += 1
        L.level, L.xp = keep, 0.0
        self.hero_skills.clear()
        self.hero_recalc()
        L.max_hp = self.hero_base_hp()
        L.hp, L.respawn = L.max_hp, 0.0
        L.goal = None
        self.stats["reigns"] = L.reign
        self.fx("ring", x=L.x, y=L.y, r=34, ttl=1.0)
        how = "the heir" if new is heir and heir is not None else ("the consort" if new is c and c is not None else "chosen by the people")
        self.say(f"{old} has died of old age. Long live {L.title} {L.name}, {how} (level {keep})!", "good")
        self.update_homes()

    def lifespan(self, s):
        """The age this settler will die of old age, from their health."""
        lo, hi = S.OLD_AGE
        extra = S.HEALER_YEARS if any(o.job == "healer" for o in self.settlers) else 0.0
        return lo + (hi - lo) * s.vigor - s.wear + extra

    def health_word(self, s):
        v = s.vigor - s.wear / 10
        return "hardy" if v >= 0.7 else "sound" if v >= 0.35 else "frail"

    def years_to_days(self, years):
        return years / S.YEARS_PER_DAY

    def age_tick(self):
        """Once a second: children come of age, the old pass away."""
        for s in list(self.settlers):
            if s.child and self.day - s.born >= S.CHILD_DAYS:
                self.grow_up(s)
            elif not s.child and s.age >= self.lifespan(s):
                self.die_of_age(s)
        if self.leader.age >= S.HERO_OLD_AGE:
            self.succession()

    def die_of_age(self, s):
        for g in s.gear:
            self.res[g] += 1
        s.gear.clear()
        self.settlers.remove(s)
        self.free_settler(s)
        self.society.on_leave(s, died=True)
        self.person_gone(s, "died")
        self.stats["old_age"] = self.stats.get("old_age", 0) + 1
        self.fx("ring", x=s.x, y=s.y, r=20, ttl=0.8)
        self.say(f"{s.name} died of old age at {int(s.age)}.", "info")
        self.update_homes()

    def grow_up(self, s):
        s.child, s.job, s.age = False, "idle", float(S.ADULT_AGE)
        frac = s.hp / s.max_hp
        s.max_hp = S.SETTLER_HP
        s.hp = s.max_hp * frac
        if s.mind:
            s.mind.remember(self.time, "grew up")
        self.fx("ring", x=s.x, y=s.y, r=22, ttl=0.6)
        self.say(f"{s.name} has come of age ({S.ADULT_AGE}) and is ready to work.", "good")

    def wander_spot(self, h, lo, hi, fallback):
        """A free point round building h (not inside a building or on a blocked path cell); fallback if none turns up."""
        cells = self.blocked_cells()
        c = self.PATH_CELL
        for _ in range(8):
            a = self.rng.random() * math.tau
            r = self.rng.uniform(lo, hi)
            x, y = h.x + math.cos(a) * r, h.y + math.sin(a) * r
            if self.blocking(x, y, 9) is None and (int(x // c), int(y // c)) not in cells:
                return x, y
        return fallback

    def update_child(self, s, dt):
        """Children play near home (or the hall) and do no work."""
        if dist(s.x, s.y, *s.wander) < 6 or self.rng.random() < dt * 0.15:
            h = s.home if s.home is not None and s.home in self.buildings else self.hall
            lo, hi = (20, 60) if h is not self.hall else (40, 90)
            s.wander = self.wander_spot(h, lo + h.w / 2, hi + h.w / 2, (self.hall.x, self.hall.y + self.hall.h / 2 + 30))
        self.move(s, *s.wander, S.SETTLER_SPEED * S.CHILD_SPEED, dt)

    def arrival_interval(self):
        v = S.ARRIVAL_BASE - 3.0 * self.tier - self.levels("tavern", lambda x: 5.0 + 4.0 * x)
        return max(S.ARRIVAL_MIN, v) * (0.75 if self.has("tales") else 1.0) * self.cozy_spec["arrive"] / (1 + self.hb.get(("town", "arrive"), 0.0))

    def job_fit(self, s, job):
        """How well a settler suits a job, from their personality."""
        m = s.mind
        if m is None:
            return 0.0
        t = m.traits
        fit = 2.0 if job == m.likes else (-2.0 if job == m.dislikes else 0.0)
        k = s.skills.get(job)
        if k:                                   # people stay with what they're good at
            fit += S.SKILL_FIT * (k[0] - 1 + S.SKILL_MAX * k[1])
        if job in ("guard", "archer"):
            fit += 2.0 * t["bravery"] + 0.5 * t["loyalty"]
        elif job in ("builder", "mason", "woodcutter", "smith") or job in S.CRAFTERS:
            fit += 1.5 * t["diligence"]
        elif job == "miner":
            fit += t["diligence"] + 0.5 * t["bravery"]
        elif job in ("innkeeper", "merchant"):
            fit += 1.5 * t["sociability"]
        elif job == "scholar":
            fit += t["curiosity"] + 0.5 * t["diligence"]
        elif job == "baker":
            fit += t["diligence"] + 0.5 * (1.0 - t["temper"])
        elif job in ("hunter", "scout"):
            fit += t["curiosity"] + 0.5 * t["bravery"]
        elif job == "healer":
            fit += t["sociability"] + (1.0 - t["temper"])
        elif job == "farmer":
            fit += t["diligence"] + 0.5 * (1.0 - t["curiosity"])
        return fit

    def assign_jobs(self):
        by = {j: [s for s in self.settlers if s.job == j] for j in S.JOBS}
        for j in S.JOBS:
            cap = self.job_cap(j)
            want = min(self.quota[j], cap)
            if len(by[j]) > want:
                by[j].sort(key=lambda o: self.job_fit(o, j), reverse=True)   # least suited go first
            while len(by[j]) > want:
                s = by[j].pop()
                self.free_settler(s)
                if s.loot is not None:      # a scout taken off the job hands in what they carry
                    self.bring_home(s.loot, s.x, s.y, f"Scout {s.name}")
                    s.loot = None
                s.job = "idle"
        idle = [s for s in self.settlers if s.job == "idle"]
        for j in S.JOBS:
            cap = self.job_cap(j)
            want = min(self.quota[j], cap)
            while len(by[j]) < want and idle:
                s = max(idle, key=lambda o: self.job_fit(o, j))           # best suited first
                idle.remove(s)
                s.job = j
                s.target = None
                s.timer = 0
                by[j].append(s)

    def free_settler(self, s):
        for b in self.buildings:
            if s in b.workers:
                b.workers.remove(s)
        s.target = None
        s.carry = 0
        s.phase = None
        s.working = False
        s.on_break = None
        if s.goal is not None and s.goal.claimed is s:
            s.goal.claimed = None
        s.goal = None

    def move(self, e, tx, ty, speed, dt):
        d = dist(e.x, e.y, tx, ty)
        if d < 3:
            return True
        if d > 14 and isinstance(e, Settler):
            wp = self.waypoint(e, tx, ty)
            if wp is not None:                  # round the buildings in the way
                wx, wy = wp
                dw = dist(e.x, e.y, wx, wy) or 1
                step = min(dw, speed * dt)
                e.x += (wx - e.x) / dw * step
                e.y += (wy - e.y) / dw * step
                e.walked = getattr(e, "walked", 0.0) + step
                if dw - step < 4:
                    e.path.pop(0)
                return False
        step = min(d, speed * dt)
        e.x += (tx - e.x) / d * step
        e.y += (ty - e.y) / d * step
        e.walked = getattr(e, "walked", 0.0) + step
        return step >= d - 0.01

    PATH_CELL = 20

    def blocked_cells(self):
        """Grid cells that buildings, walls and moats stand on (not gates, drawbridges or pits), rebuilt when the town changes."""
        if getattr(self, "_cells", None) is None or self.time >= self._cells_t or len(self.buildings) != self._cells_n:
            c, cells = self.PATH_CELL, set()
            moat = set()
            for b in self.buildings:
                spec = S.BUILDINGS.get(b.kind, {})
                if spec.get("moat") and b.built:
                    moat.add((round(b.x / S.WALL_GRID), round(b.y / S.WALL_GRID)))
                if b.passable or (b.ground and not spec.get("moat")):
                    continue
                m = 1 if b.is_wall else 7                 # walls: only what they cover, so a gate between two stays open
                for cx in range(int((b.x - b.w / 2 - m) // c), int((b.x + b.w / 2 + m) // c) + 1):
                    for cy in range(int((b.y - b.h / 2 - m) // c), int((b.y + b.h / 2 + m) // c) + 1):
                        px, py = (cx + 0.5) * c, (cy + 0.5) * c
                        if abs(px - b.x) < b.w / 2 + m and abs(py - b.y) < b.h / 2 + m:
                            cells.add((cx, cy))
            self._moat = moat
            new = cells != getattr(self, "_cells", None)
            self._cells, self._cells_t, self._cells_n = cells, self.time + 1.0, len(self.buildings)
            if new:
                self._cells_v = getattr(self, "_cells_v", 0) + 1
        return self._cells

    def clear_line(self, x0, y0, x1, y1, cells):
        """True when a straight walk from (x0, y0) to (x1, y1) doesn't cross a building
        (the first and last few steps don't count: people start and stop right next to buildings)."""
        c = self.PATH_CELL
        d = dist(x0, y0, x1, y1)
        n = int(d // 8)
        for i in range(1, n):
            f = i / n
            if f * d < 12 or (1 - f) * d < 12:
                continue
            if (int((x0 + (x1 - x0) * f) // c), int((y0 + (y1 - y0) * f) // c)) in cells:
                return False
        return True

    def waypoint(self, e, tx, ty):
        """The next point to walk to on the way to (tx, ty), or None to walk straight there."""
        cells = self.blocked_cells()
        goal = (round(tx), round(ty))
        if getattr(e, "path_goal", None) != goal or getattr(e, "path_v", None) != self._cells_v:
            e.path_goal, e.path_v = goal, self._cells_v
            e.path = self.find_path(e.x, e.y, tx, ty, cells)
        if not e.path:
            return None
        return e.path[0]

    def find_path(self, x0, y0, x1, y1, cells):
        """A* over a coarse grid round the town's buildings; smoothed to a few corner points. [] = go straight."""
        if self.clear_line(x0, y0, x1, y1, cells):
            return []
        c = self.PATH_CELL
        s, g = (int(x0 // c), int(y0 // c)), (int(x1 // c), int(y1 // c))
        pad = 8
        lo = (min(s[0], g[0]) - pad, min(s[1], g[1]) - pad)
        hi = (max(s[0], g[0]) + pad, max(s[1], g[1]) + pad)
        near = lambda p, q: abs(p[0] - q[0]) <= 1 and abs(p[1] - q[1]) <= 1
        free = lambda p: p not in cells or near(p, s) or near(p, g)
        h = lambda p: math.hypot(p[0] - g[0], p[1] - g[1])
        openq, came, cost = [(h(s), 0.0, s)], {s: None}, {s: 0.0}
        steps = 0
        while openq:
            f, gc, p = heapq.heappop(openq)
            if p == g:
                break
            if gc > cost.get(p, 1e9):
                continue
            steps += 1
            if steps > 5000:
                return []
            for dx, dy, w in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
                q = (p[0] + dx, p[1] + dy)
                if not (lo[0] <= q[0] <= hi[0] and lo[1] <= q[1] <= hi[1]) or not free(q):
                    continue
                if dx and dy and not (free((p[0] + dx, p[1])) and free((p[0], p[1] + dy))):
                    continue                    # no cutting corners
                nc = gc + w
                if nc < cost.get(q, 1e9):
                    cost[q], came[q] = nc, p
                    heapq.heappush(openq, (nc + h(q), nc, q))
        if g not in came:
            return []
        pts, p = [], g
        while p is not None:
            pts.append(((p[0] + 0.5) * c, (p[1] + 0.5) * c))
            p = came[p]
        pts.reverse()
        pts[0], pts[-1] = (x0, y0), (x1, y1)
        out, cur, i = [], pts[0], 0                 # string-pull: skip points we can see past
        while i < len(pts) - 1:
            j = len(pts) - 1
            while j > i + 1 and not self.clear_line(cur[0], cur[1], pts[j][0], pts[j][1], cells):
                j -= 1
            cur = pts[j]
            out.append(cur)
            i = j
        return out[:-1]                             # the goal itself is walked to straight

    def update_settler(self, s, dt):
        s.cooldown = max(0, s.cooldown - dt)
        hall = self.hall
        self.heal_rest(s, dt)
        nerve = s.mind.traits["bravery"] if s.mind else 0.5
        enemies_near = self.nearest_enemy(s.x, s.y, self._alarm * (1 - S.BRAVE_ALARM * nerve), armed=True)
        # civilians run for the hall when raiders get close
        if s.asleep and (enemies_near or s.home not in self.buildings):
            s.asleep = False                        # woken by raiders, or the house is gone
        if s.job not in ("guard", "archer"):
            if s.hidden:
                if not self.nearest_enemy(hall.x, hall.y, 260):
                    s.hidden = False
                return
            if enemies_near:
                if dist(s.x, s.y, hall.x, hall.y) < 55:
                    s.hidden = True
                    self.free_settler(s)
                else:
                    self.move(s, hall.x, hall.y, S.SETTLER_SPEED * 1.25, dt)
                return
        s.cheer = max(0.0, s.cheer - S.CHEER_DECAY * dt)
        if self.daily_life(s, dt):
            return
        self.train(s, dt)
        if s.job == "guard":
            self.update_guard(s, dt)
        elif s.job in ("baker", "innkeeper", "merchant", "scholar"):
            self.update_station(s, dt)
        elif s.job in S.CRAFTERS:
            self.update_crafter(s, dt)
        elif s.job == "builder":
            self.builders.update(s, dt)
        elif s.job in ("woodcutter", "mason"):
            self.update_gatherer(s, self.mason_res(s) if s.job == "mason" else "wood", dt)
        elif s.job == "miner":
            self.update_miner(s, dt)
        elif s.job == "farmer":
            self.update_farmer(s, dt)
        elif s.job == "hunter":
            self.update_hunter(s, dt)
        elif s.job == "scout":
            self.update_scout(s, dt)
        elif s.job == "smith":
            self.update_smith(s, dt)
        elif s.job == "archer":
            self.update_archer(s, dt)
        elif s.job == "healer":
            self.update_healer(s, dt)
        elif s.job == "child":
            self.update_child(s, dt)
        else:
            self.update_idle(s, dt)

    def heal_rest(self, s, dt):
        """Wounds heal on their own: quickly at rest, slowly otherwise, not at all in the thick of a fight."""
        if s.hp >= s.max_hp:
            return
        rest = s.asleep or s.hidden or s.on_break is not None or \
            (getattr(s, "falling_back", False) and dist(s.x, s.y, self.hall.x, self.hall.y) < 110)
        k = 1 + self.hb.get(("town", "heal"), 0.0)
        if rest:
            s.hp = min(s.max_hp, s.hp + S.REST_HEAL * k * dt)
        elif self.time - getattr(s, "hurt_t", -99.0) > S.CALM_T:
            s.hp = min(s.max_hp, s.hp + S.IDLE_HEAL * k * dt)

    def fall_back(self, s, dt):
        """Badly hurt guards and archers go back to the hall to mend, then return. True while they do."""
        if s.hp < s.max_hp * S.FALL_BACK:
            if not getattr(s, "falling_back", False):
                self.fx("text", x=s.x, y=s.y - 16, text="falls back", color=(240, 200, 120), ttl=0.9)
            s.falling_back = True
        elif s.hp >= s.max_hp * S.RALLY_BACK:
            s.falling_back = False
        if not getattr(s, "falling_back", False):
            return False
        h = self.hall
        if dist(s.x, s.y, h.x, h.y) < 110 and self.nearest_enemy(s.x, s.y, 24, armed=True):
            return False                        # cornered at the hall: fight
        self.move(s, h.x + math.cos(s.post_angle) * h.w * 0.4, h.y + h.h / 2 + 16, S.SETTLER_SPEED * 1.1, dt)
        return True

    def update_muster(self, dt):
        """At war, fighters gather at a muster point on the border, then march out together."""
        war = self.war
        if war is None:
            self.muster = None
            return
        m = getattr(self, "muster", None)
        if m is None or m["camp"] is not war:
            h = self.hall
            a = math.atan2(war.y - h.y, war.x - h.x)
            r = self.radius + 70
            m = self.muster = dict(camp=war, x=h.x + math.cos(a) * r, y=h.y + math.sin(a) * r, t=0.0, go=False)
        if m["go"]:
            return
        m["t"] += dt
        ready = [s for s in self.settlers if s.job in ("guard", "archer") and not getattr(s, "falling_back", False)]
        there = sum(1 for s in ready if dist(s.x, s.y, m["x"], m["y"]) < 70)
        if ready and (there >= S.MUSTER_SHARE * len(ready) or m["t"] >= S.MUSTER_MAX):
            m["go"] = True
            self.say(f"{there} fighters march out together for {war.name}!", "info")

    def marching(self, s, dt):
        """Waiting at the muster point. True while the army is still gathering."""
        m = getattr(self, "muster", None)
        if m is None or m["go"]:
            return False
        self.move(s, m["x"] + math.cos(s.post_angle) * 26, m["y"] + math.sin(s.post_angle) * 26, S.SETTLER_SPEED * 1.1, dt)
        return True

    # ------------------------------------------------------------ everyday life
    def daily_life(self, s, dt):
        """Sleep at home at night, short breaks by day. True when that took the settler's turn."""
        if self.phase == "night":
            s.on_break = None
            if s.job not in S.SLEEPERS or s.carry or s.loot or (s.job in ("hunter", "scout") and s.phase is not None):
                return False
            home = s.home if s.home in self.buildings else None
            if home is None:
                return False
            if s.asleep:
                return True
            door = self.door(home)
            if self.move(s, *door, S.SETTLER_SPEED, dt):
                s.asleep = True
                s.working = False
            return True
        if s.asleep:                                # morning: out of the door
            s.asleep = False
            s.break_t = self.rng.uniform(*S.BREAK_EVERY)
        if s.on_break is not None:
            x, y, left, where = s.on_break
            if dist(s.x, s.y, x, y) > 6:
                self.move(s, x, y, S.SETTLER_SPEED, dt)
            else:
                left -= dt
                if left <= 0:
                    s.on_break = None
                    s.break_t = self.rng.uniform(*S.BREAK_EVERY)
                    return False
            s.on_break = (x, y, left, where)
            return True
        if s.job in ("guard", "archer", "healer", "innkeeper") or s.carry or s.loot or s.phase is not None:
            return False
        s.break_t -= dt
        if s.break_t > 0:
            return False
        spots = [b for b in self.buildings if b.built and b.kind in S.SPOTS]
        b = min(spots, key=lambda o: dist(s.x, s.y, o.x, o.y)) if spots else self.hall
        a = self.rng.random() * math.tau
        x, y = b.x + math.cos(a) * (b.w / 2 + 14), b.y + b.h / 2 + 10 + self.rng.uniform(-6, 6)
        if b.kind == "tavern" and any(o.job == "innkeeper" and o.working and o.target is b for o in self.settlers):
            s.cheer = min(S.CHEER_MAX, s.cheer + S.BREAK_CHEER * 1.5)
        else:
            s.cheer = min(S.CHEER_MAX, s.cheer + S.BREAK_CHEER)
        s.working = False
        s.on_break = (x, y, S.BREAK_LEN, b.kind)
        return True

    def door(self, b):
        """The free side of a building to walk up to (houses stand back to back in the town plan)."""
        for x, y in ((b.x, b.y + b.h / 2 + 6), (b.x, b.y - b.h / 2 - 6), (b.x + b.w / 2 + 6, b.y), (b.x - b.w / 2 - 6, b.y)):
            if self.blocking(x, y, 5) is None:
                return x, y
        return b.x, b.y + b.h / 2 + 6

    def update_station(self, s, dt):
        """Bakers, innkeepers, merchants and scholars work at their building."""
        kind = S.JOB_SLOTS[s.job][0]
        b = self.workplace(s, kind)
        s.working = False
        if b is None:
            self.update_idle(s, dt)
            return
        if self.move(s, *self.work_spot(b, s), S.SETTLER_SPEED, dt):
            s.working = True
            s.timer += dt
            if s.timer >= 4.0:
                s.timer = 0
                if s.job == "baker":
                    self.fx("text", x=b.x, y=b.y - b.h / 2 - 6, text="bread", color=(235, 205, 150), ttl=0.9)

    # ------------------------------------------------------------ the economy
    def note_made(self, g, v):
        self.made[g] = self.made.get(g, 0) + v

    def can_craft(self, rec):
        spare = lambda g: self.upkeep * S.FOOD_SPARE if g == "food" else 0
        return all(self.res[g] >= v + spare(g) for g, v in rec["inp"].items())

    def update_crafter(self, s, dt):
        """Sawyers, shepherds, brickmakers, weavers, brewers and toolmakers turn goods into better goods at their workshop."""
        kind = S.JOB_SLOTS[s.job][0]
        b = self.workplace(s, kind)
        s.working = False
        if b is None:
            self.update_idle(s, dt)
            return
        if not self.move(s, *self.work_spot(b, s), S.SETTLER_SPEED, dt):
            return
        rec = S.RECIPES[kind]
        if not self.can_craft(rec):
            s.timer = 0
            s.short = True                  # waiting for inputs
            return
        s.short = False
        s.working = True
        s.timer += dt * self.work_mult * self.skill(s) * (1 + 0.25 * (b.level - 1)) * self.craft_mult(kind)
        if s.timer >= rec["time"]:
            s.timer = 0
            for g, v in rec["inp"].items():
                self.res[g] -= v
                self.used[g] = self.used.get(g, 0) + v
            for g, v in rec["out"].items():
                v += 1 if (kind == "brewery" and self.has("brewing")) else 0
                self.res[g] += v
                self.made[g] = self.made.get(g, 0) + v
            g, v = next(iter(rec["out"].items()))
            self.fx("text", x=b.x, y=b.y - b.h / 2 - 6, text=f"+{v} {g}", color=(230, 210, 160), ttl=0.9)

    def craft_mult(self, kind):
        if kind in ("sawmill", "brickworks") and self.has("sawpits"):
            return 1.35
        if kind in ("pasture", "weavery") and self.has("weaving"):
            return 1.35
        return 1.0

    def wear_goods(self):
        """Dawn: tools wear out, cloth is worn, taverns pour ale."""
        use = dict(tools=math.ceil(sum(1 for s in self.settlers if s.job not in ("idle", "child")) / S.TOOL_WEAR / (2 if self.has("toolmaking") else 1)),
                   cloth=math.ceil(self.pop / S.CLOTH_USE), ale=S.ALE_USE * self.count("tavern"))
        for g, v in use.items():
            v = min(v, self.res[g])
            self.res[g] -= v
            if v:
                self.used[g] = self.used.get(g, 0) + v

    def update_idle(self, s, dt):
        if dist(s.x, s.y, *s.wander) < 6 or self.rng.random() < dt * 0.05:
            h = s.home if s.home is not None and s.home in self.buildings else self.hall
            lo, hi = (40, 120) if h is self.hall else (26, 50)
            s.wander = self.wander_spot(h, lo + h.w / 2, hi + h.w / 2, (self.hall.x, self.hall.y + self.hall.h / 2 + 30))
        self.move(s, *s.wander, S.SETTLER_SPEED * 0.5, dt)

    def update_gatherer(self, s, res, dt):
        if s.carry >= self.carry_max or (s.carry > 0 and s.target is None and s.timer < 0):
            drop = self.nearest_dropoff(s.x, s.y)
            if self.move(s, drop.x, drop.y + drop.h / 2 + 6, S.SETTLER_SPEED, dt):
                got = s.carry + (drop.level - 1 if drop.kind == "storehouse" else 0)
                self.res[s.carry_res or res] += got
                self.note_made(s.carry_res or res, got)
                s.carry = 0
                s.target = None
                s.timer = 0
            return
        node = s.target if isinstance(s.target, Node) and s.target.alive else None
        if node is None:
            node = self.nearest_node(s.x, s.y, res, maxd=1100)
            s.target = node
            if node is None:
                if s.carry:
                    s.timer = -1
                else:
                    self.update_idle(s, dt)
                return
        if self.move(s, node.x, node.y, S.SETTLER_SPEED, dt) or dist(s.x, s.y, node.x, node.y) < node.radius + 6:
            s.timer += dt
            if s.timer >= self.gather_time(res) / self.skill(s):
                s.timer = 0
                node.amount -= 1
                s.carry += 1
                s.carry_res = res
                if node.amount <= 0:
                    self.deplete(node)
                    s.target = None

    def mason_res(self, s):
        """Masons quarry stone; one in three digs clay while stores are low (from Township)."""
        if s.carry and s.carry_res in ("stone", "clay"):
            return s.carry_res
        if self.tier >= 1 and self.res["clay"] < S.CLAY_KEEP and s.id % 3 == 0:
            return "clay"
        return "stone"

    def update_miner(self, s, dt):
        # miners keep their slot at the mine while their target is the rock they're digging
        mine = next((b for b in self.buildings if b.kind == "mine" and s in b.workers), None)
        if mine is None:
            saved = s.target
            mine = self.workplace(s, "mine")
            s.target = saved if isinstance(saved, Node) else None
        if mine is None:
            self.update_idle(s, dt)
            return
        res = s.carry_res if s.carry else ("gold" if self.tier >= 3 and mine.workers.index(s) == 1 else "iron")
        self.update_gatherer(s, res, dt)

    def deplete(self, node):
        if node.kind in ("berry", "herbs"):
            fast = self.has("snares") if node.kind == "berry" else self.has("herb_gardens")
            node.regrow = S.NODE_SPECS[node.kind]["regrow"] * node.max_amount * (0.5 if fast else 1.0)
        else:
            self.nodes.remove(node)
            self.fx("puff", x=node.x, y=node.y)

    def workplace(self, s, kind):
        """The finished building of this kind the settler works at, claiming a free slot if needed."""
        b = s.target if isinstance(s.target, Building) and s.target in self.buildings else None
        if b is None:
            for c in self.buildings:
                if c.kind == kind and c.built and len(c.workers) < self.slots_of(c):
                    c.workers.append(s)
                    b = s.target = c
                    break
        return b

    def work_spot(self, b, s):
        """Where a worker stands: spread along the building's front."""
        i = b.workers.index(s) if s in b.workers else 0
        n = max(2, len(b.workers))
        return b.x + (i - (n - 1) / 2) * (28 / (n - 1)), b.y + b.h / 2 + 8

    def update_farmer(self, s, dt):
        farm = self.workplace(s, "farm")
        if farm is None:
            self.update_gatherer(s, "food", dt)
            return
        i, n = farm.workers.index(s), max(2, len(farm.workers))
        fx = farm.x + (i - (n - 1) / 2) * (28 / (n - 1)) * (1.4 if n > 2 else 1.0)
        if self.move(s, fx, farm.y, S.SETTLER_SPEED, dt):
            s.timer += dt
            if s.timer >= self.farm_time / (1 + 0.25 * (farm.level - 1)) / self.skill(s):
                s.timer = 0
                crop = 2 if self.has("windmills") else 1
                self.res["food"] += crop
                self.note_made("food", crop)
                self.fx("text", x=s.x, y=s.y - 14, text=f"+{crop} food", color=(230, 200, 80), ttl=0.8)

    def update_hunter(self, s, dt):
        lodge = self.workplace(s, "lodge")
        if lodge is None:
            self.update_gatherer(s, "food", dt)
            return
        if s.phase is None:
            # head out past the border to hunt
            a = self.rng.random() * math.tau
            r = self.radius + self.rng.uniform(80, 260)
            s.wander = (max(40, min(S.WORLD_W - 40, self.hall.x + math.cos(a) * r)),
                        max(40, min(S.WORLD_H - 40, self.hall.y + math.sin(a) * r)))
            s.phase, s.timer = "out", 0
        if s.phase == "out":
            if self.move(s, *s.wander, S.SETTLER_SPEED, dt):
                s.phase = "hunt"
        elif s.phase == "hunt":
            s.timer += dt
            if s.timer >= S.HUNT_TIME / self.work_mult / self.skill(s):
                s.timer = 0
                s.carry, s.carry_res = S.HUNT_FOOD + (2 if self.has("snares") else 0), "food"
                s.phase = "back"
        elif s.phase == "back":
            if self.move(s, *self.work_spot(lodge, s), S.SETTLER_SPEED, dt):
                self.res["food"] += s.carry
                self.note_made("food", s.carry)
                self.fx("text", x=s.x, y=s.y - 14, text=f"+{s.carry} food", color=(230, 200, 80), ttl=0.8)
                s.carry = 0
                s.phase = None

    # ------------------------------------------------------------ scouting
    def scout_sight(self, s=None):
        camp = self.workplace(s, "scoutcamp") if s is not None else None
        return S.SCOUT_SIGHT * (1 + 0.25 * ((camp.level if camp else 1) - 1))

    def spot_finds(self, x, y, sight, who):
        for f in self.finds:
            if not f.found and not f.taken and dist(x, y, f.x, f.y) < sight:
                f.found = True
                self.say(f"{who} spotted {S.FINDS[f.kind]['name']} to the {self.compass(math.atan2(f.y - self.hall.y, f.x - self.hall.x))}.", "good")

    def roll_loot(self, f):
        spec = S.FINDS[f.kind]
        res = {k: self.rng.randint(lo, hi) for k, (lo, hi) in spec["supplies"].items()}
        lo, hi = spec["people"]
        return dict(res=res, people=self.rng.randint(lo, hi) if hi else 0, kind=f.kind)

    def loot_text(self, loot):
        parts = [f"{v} {k}" for k, v in loot["res"].items()]
        if loot["people"]:
            parts.append(f"{loot['people']} {'person' if loot['people'] == 1 else 'people'}")
        return ", ".join(parts) or "nothing"

    def bring_home(self, loot, x, y, who):
        for k, v in loot["res"].items():
            self.res[k] += v
        names = []
        for _ in range(loot["people"]):
            p = self.add_settler(x + self.rng.uniform(-12, 12), y + self.rng.uniform(-12, 12))
            names.append(p.name)
        self.stats["finds"] += 1
        msg = f"{who} brought home {self.loot_text(loot)}"
        if names:
            msg += f". {', '.join(names)} {'joins' if len(names) == 1 else 'join'} you"
        self.say(msg + ".", "good")
        self.fx("text", x=x, y=y - 16, text=self.loot_text(loot), color=(240, 210, 120), ttl=1.4)

    def update_scout(self, s, dt):
        camp = self.workplace(s, "scoutcamp")
        if camp is None:
            self.update_idle(s, dt)
            return
        if s.max_hp != S.SCOUT_HP:
            s.hp = S.SCOUT_HP * s.hp / s.max_hp
            s.max_hp = S.SCOUT_HP
        home = self.work_spot(camp, s)
        speed = S.SCOUT_SPEED
        if s.loot is not None and s.phase != "back":
            s.phase = "back"
        if s.phase is None:
            if self.phase == "night":
                self.move(s, *home, S.SETTLER_SPEED * 0.5, dt)    # no scouting in the dark
                return
            known = [f for f in self.finds if f.found and not f.taken and f.claimed is None]
            if known:
                f = min(known, key=lambda f: dist(s.x, s.y, f.x, f.y))
                f.claimed, s.goal = s, f
                s.wander = (f.x, f.y)
            else:
                a = self.rng.random() * math.tau
                r = self.radius + self.rng.uniform(*S.SCOUT_RANGE)
                s.wander = (max(60, min(S.WORLD_W - 60, self.hall.x + math.cos(a) * r)),
                            max(60, min(S.WORLD_H - 60, self.hall.y + math.sin(a) * r)))
            s.phase, s.timer = "out", 0
        if s.phase == "out":
            self.spot_finds(s.x, s.y, self.scout_sight(s), f"Scout {s.name}")
            g = s.goal
            if g is not None and (g.taken or g.claimed is not s):
                s.goal, s.phase = None, None
                return
            if g is None:
                # exploring: switch to a find as soon as one is spotted
                near = [f for f in self.finds if f.found and not f.taken and f.claimed is None]
                if near:
                    f = min(near, key=lambda f: dist(s.x, s.y, f.x, f.y))
                    f.claimed, s.goal = s, f
                    s.wander = (f.x, f.y)
            if self.move(s, *s.wander, speed, dt):
                if s.goal is not None:
                    s.phase, s.timer = "search", 0
                else:
                    s.phase = "back" if self.phase == "night" or self.rng.random() < 0.5 else None
        elif s.phase == "search":
            s.timer += dt
            if s.timer >= S.SCOUT_SEARCH / self.work_mult / self.skill(s):
                f = s.goal
                f.taken = True
                s.goal = None
                s.loot = self.roll_loot(f)
                s.phase = "back"
                self.say(f"Scout {s.name} found {S.FINDS[f.kind]['name']}: {self.loot_text(s.loot)}. Heading home.", "info")
        elif s.phase == "back":
            if self.move(s, *home, speed * (0.8 if s.loot and s.loot["people"] else 1.0), dt):
                if s.loot is not None:
                    self.bring_home(s.loot, s.x, s.y, f"Scout {s.name}")
                    s.loot = None
                s.phase = None

    def update_smith(self, s, dt):
        forge = self.workplace(s, "forge")
        s.working = False
        if forge is None:
            self.update_idle(s, dt)
            return
        if self.move(s, *self.work_spot(forge, s), S.SETTLER_SPEED, dt):
            s.working = True
            s.timer += dt
            if s.timer >= 0.7:
                s.timer = 0
                self.fx("hammer", x=s.x, y=s.y - 8, ttl=0.2)

    def update_archer(self, s, dt):
        ahp = S.ARCHER_HP * self.drill_hp * (S.ARMOR_HP if "armor" in s.gear else 1.0)
        bow = (S.BOW_DAMAGE, S.BOW_RANGE) if "bows" in s.gear else (1.0, 0)
        if s.max_hp != ahp:
            s.hp = ahp * s.hp / s.max_hp
            s.max_hp = ahp
        if self.fall_back(s, dt):
            return
        foe = self.nearest_enemy(s.x, s.y, 320)
        if foe:
            if dist(s.x, s.y, foe.x, foe.y) <= S.ARCHER_RANGE + self.shot_reach + bow[1]:
                if s.cooldown <= 0:
                    s.cooldown = S.ARCHER_COOLDOWN
                    self.fx("shot", x=s.x, y=s.y - 8, x2=foe.x, y2=foe.y, ttl=0.12)
                    self.hit_enemy(foe, S.ARCHER_DAMAGE * bow[0] * self.arms_bonus * self.shot_mult * self.skill(s), s.x, s.y)
            else:
                self.move(s, foe.x, foe.y, S.SETTLER_SPEED, dt)
            return
        war = self.war
        if war is not None and self.marching(s, dt):
            return
        if war is not None:
            if dist(s.x, s.y, war.x, war.y) <= S.CAMP_CORE + S.ARCHER_RANGE * 0.7:
                if s.cooldown <= 0:
                    s.cooldown = S.ARCHER_COOLDOWN
                    self.fx("shot", x=s.x, y=s.y - 8, x2=war.x, y2=war.y, ttl=0.12)
                    self.rivals.hit(war, S.ARCHER_DAMAGE * bow[0] * self.arms_bonus * self.shot_mult * self.skill(s), s.x, s.y)
            else:
                self.move(s, war.x, war.y, S.SETTLER_SPEED, dt)
            return
        r = 70 + 30 * self.tier
        self.move(s, self.hall.x + math.cos(s.post_angle) * r, self.hall.y + math.sin(s.post_angle) * r,
                  S.SETTLER_SPEED * 0.8, dt)

    def update_healer(self, s, dt):
        hall = self.hall
        best, bd = None, self.radius + 60
        cands = [o for o in self.settlers if o is not s and o.alive and not o.indoors and o.hp < o.max_hp]
        if self.leader.alive and self.leader.hp < self.leader.max_hp:
            cands.append(self.leader)
        for o in cands:
            if dist(o.x, o.y, hall.x, hall.y) < self.radius + 60:
                d = dist(s.x, s.y, o.x, o.y)
                if d < bd:
                    best, bd = o, d
        if best is None:
            chapel = next((b for b in self.buildings if b.kind == "chapel" and b.built), None)
            if s.carry or (self.res["herbs"] < 20 and self.nearest_node(s.x, s.y, "herbs", self.radius + 200)):
                self.update_gatherer(s, "herbs", dt)    # nobody hurt: gather herbs
                return
            if chapel is None:
                self.update_idle(s, dt)
            else:
                self.move(s, chapel.x, chapel.y + chapel.h / 2 + 10, S.SETTLER_SPEED * 0.6, dt)
            return
        if bd > S.HEAL_REACH:
            self.move(s, best.x, best.y, S.SETTLER_SPEED, dt)
            return
        chapel_lv = max([b.level for b in self.buildings if b.kind == "chapel" and b.built] or [1])
        herbs = S.HERB_HEAL if self.res["herbs"] > 0 else 1.0
        before = best.hp
        best.hp = min(best.max_hp, best.hp + S.HEAL_RATE * (1 + 0.3 * (chapel_lv - 1)) * herbs * self.skill(s)
                      * (1.5 if self.has("herb_gardens") else 1.0) * dt)
        if herbs > 1:
            self.herb_hp = getattr(self, "herb_hp", 0.0) + best.hp - before
            if self.herb_hp >= S.HERB_HP:
                self.herb_hp -= S.HERB_HP
                self.res["herbs"] -= 1
        s.timer += dt
        if s.timer >= 0.5:
            s.timer = 0
            self.fx("heal", x=best.x, y=best.y - 12, ttl=0.5)

    def update_guard(self, s, dt):
        bonus = S.BARRACKS_BONUS if self.count("barracks") else 1.0
        ghp = S.GUARD_HP * bonus * self.drill_hp * (S.ARMOR_HP if "armor" in s.gear else 1.0)
        bonus *= S.WEAPON_DAMAGE if "weapons" in s.gear else 1.0
        if s.max_hp != ghp:
            frac = s.hp / s.max_hp
            s.max_hp = ghp
            s.hp = s.max_hp * frac
        if self.fall_back(s, dt):
            return
        foe = self.nearest_enemy(s.x, s.y, 230)
        if foe:
            if dist(s.x, s.y, foe.x, foe.y) <= foe.radius + 16:
                if s.cooldown <= 0:
                    s.cooldown = S.GUARD_COOLDOWN
                    self.hit_enemy(foe, S.GUARD_DAMAGE * bonus * self.arms_bonus * self.guard_mult * self.skill(s), s.x, s.y)
            else:
                self.move(s, foe.x, foe.y, S.SETTLER_SPEED * 1.1, dt)
            return
        war = self.war
        if war is not None and self.marching(s, dt):
            return
        if war is not None:
            if dist(s.x, s.y, war.x, war.y) <= S.CAMP_CORE + 16:
                if s.cooldown <= 0:
                    s.cooldown = S.GUARD_COOLDOWN
                    self.rivals.hit(war, S.GUARD_DAMAGE * bonus * self.arms_bonus * self.guard_mult * self.skill(s), s.x, s.y)
            else:
                self.move(s, war.x, war.y, S.SETTLER_SPEED * 1.1, dt)
            return
        r = 100 + 30 * self.tier
        px = self.hall.x + math.cos(s.post_angle) * r
        py = self.hall.y + math.sin(s.post_angle) * r
        self.move(s, px, py, S.SETTLER_SPEED * 0.8, dt)

    # ------------------------------------------------------------ combat
    def hit_enemy(self, e, dmg, fx_, fy_):
        e.hp -= dmg
        e.hurt_t = self.time
        self.fx("slash", x=e.x, y=e.y, ttl=0.15)
        if e.hp <= 0:
            self.stats["kills"] += 1
            self.rivals.on_kill(e)
            if getattr(e, "loot", None):            # stolen goods dropped: back to the stores
                for k, v in e.loot.items():
                    self.res[k] += v
                    self.stolen[k] = max(0, self.stolen.get(k, 0) - v)
                self.fx("text", x=e.x, y=e.y - 22, text="recovered", color=(150, 230, 150), ttl=0.9)
                e.loot = None
            loot = {"looter": 1, "rebel": 1, "raider": 2, "soldier": 3, "knight": 5}.get(e.kind, 1)
            if self.rng.random() < 0.5:
                self.res["gold"] += loot
                self.fx("text", x=e.x, y=e.y - 10, text=f"+{loot} gold", color=(240, 210, 80), ttl=0.9)

    def steal(self, e):
        """A raider at your stores grabs what it can carry and runs for home."""
        got = {k: min(v, int(self.res[k])) for k, v in S.RAID_STEAL.items()}
        got = {k: v for k, v in got.items() if v > 0}
        if not got:
            return False
        for k, v in got.items():
            self.res[k] -= v
            self.stolen[k] = self.stolen.get(k, 0) + v
        e.loot, e.role, e.target = got, "loot", None
        self.fx("text", x=e.x, y=e.y - 16, text="-" + " ".join(f"{v} {k}" for k, v in got.items()), color=(240, 120, 100), ttl=1.0)
        return True

    def damage_friendly(self, t, dmg):
        t.hp -= dmg
        t.hurt_t = self.time
        self.fx("slash", x=t.x, y=t.y, ttl=0.15)

    def update_enemy(self, e, dt):
        e.cooldown = max(0, e.cooldown - dt)
        e.retarget -= dt
        spec = S.ENEMIES[e.kind]
        if e.role in ("folk", "guard") and e.hp < e.max_hp and self.time - getattr(e, "hurt_t", -99.0) > S.CALM_T:
            e.hp = min(e.max_hp, e.hp + e.max_hp * S.ENEMY_HEAL * dt)     # resting at home
        if e.role == "folk":
            self.rivals.update_folk(e, dt)
            return
        if e.role == "raid" and e.camp is not None and e.hp < e.max_hp * S.FLEE_HP:
            e.role, e.loot, e.target = "loot", {}, None      # its nerve breaks: run for home
            self.fx("text", x=e.x, y=e.y - 16, text="flees!", color=(240, 200, 120), ttl=0.9)
            return
        if e.role == "loot":
            self.rivals.bring_loot(e, dt)
            return
        if e.role == "guard":
            if not e.camp.alive:
                e.role = "raid"                  # its camp burned: fight on
            elif e.retarget <= 0 or not self.target_ok(e.target):
                e.retarget = 0.5
                e.target = self.rivals.guard_target(e)
            if e.role == "guard" and e.target is None:
                self.rivals.guard_home(e, dt)
                return
        if e.role != "guard" and (e.retarget <= 0 or not self.target_ok(e.target)):
            e.retarget = 0.5
            e.target = self.pick_target(e)
        t = e.target
        if t is None:
            return
        if isinstance(t, Building):
            d = rect_circle_dist(t.rect, e.x, e.y) - e.radius
        else:
            d = dist(e.x, e.y, t.x, t.y) - e.radius - 6
        if d <= 6:
            if e.role == "raid" and isinstance(t, Building) and t.kind in ("hall", "storehouse", "farm", "bakery", "market") \
                    and self.steal(e):
                return
            if e.cooldown <= 0:
                e.cooldown = spec["cooldown"]
                self.damage_friendly(t, e.damage)
            return
        tx, ty = (t.x, t.y)
        dx, dy = tx - e.x, ty - e.y
        L = math.hypot(dx, dy) or 1
        step = e.speed * dt * (S.SPIKE_SLOW if getattr(e, "slow_t", 0) > 0 else 1.0) * (S.MOAT_SLOW if self.in_moat(e.x, e.y) else 1.0)
        nx, ny = e.x + dx / L * step, e.y + dy / L * step
        blocker = self.blocking(nx, ny, e.radius)
        if blocker is None:
            e.x, e.y = nx, ny
            e.walked += step
            return
        if blocker.is_wall and blocker is not t:     # a wall, gate or raised drawbridge: break through it
            if e.cooldown <= 0:
                e.cooldown = spec["cooldown"]
                self.damage_friendly(blocker, e.damage)
            return
        # slide round buildings if possible, otherwise chew through the blocker
        for ax, ay in ((e.x + dx / L * step, e.y), (e.x, e.y + dy / L * step)):
            if self.blocking(ax, ay, e.radius) is None:
                e.x, e.y = ax, ay
                e.walked += step
                return
        if blocker is not t and e.cooldown <= 0:
            e.cooldown = spec["cooldown"]
            self.damage_friendly(blocker, e.damage)

    # ------------------------------------------------------------ stuck failsafe
    def free_spot(self, x, y, radius, pull=None):
        """Nearest point to (x, y) where something of this radius isn't inside a building.
        With pull=(px, py), prefer spots on the side facing that point."""
        if self.blocking(x, y, radius + 2) is None:
            return x, y
        best, bd = None, 1e9
        for r in range(8, 260, 8):
            for i in range(16):
                a = i * math.tau / 16
                px, py = x + math.cos(a) * r, y + math.sin(a) * r
                if not (10 < px < S.WORLD_W - 10 and 10 < py < S.WORLD_H - 10):
                    continue
                if self.blocking(px, py, radius + 2) is None:
                    d = r + (0.3 * dist(px, py, *pull) if pull else 0)
                    if d < bd:
                        best, bd = (px, py), d
            if best:
                return best
        return self.hall.x, self.hall.y + self.hall.h / 2 + 20

    def unstick(self, e):
        """Move something out of a jam and make it rethink what it was doing."""
        radius = getattr(e, "radius", 9)
        pull = (self.hall.x, self.hall.y) if not isinstance(e, Enemy) else None
        e.x, e.y = self.free_spot(e.x, e.y, radius, pull)
        e.walked = 0.0
        if isinstance(e, Settler):
            self.free_settler(e)        # drop the job target; the job itself stays
        elif isinstance(e, Enemy):
            e.retarget = 0
            # stop circling: go for the nearest building instead
            bs = [b for b in self.buildings if b is not self.hall]
            if bs:
                e.target = min(bs, key=lambda b: rect_circle_dist(b.rect, e.x, e.y))
                e.retarget = 4.0
        self.stats["unstuck"] = self.stats.get("unstuck", 0) + 1

    def watchdog(self, dt):
        """Every few seconds, free anyone who has been walking without getting anywhere."""
        self.home_t = max(0.0, self.home_t - dt)
        self.watch_t -= dt
        if self.watch_t > 0:
            return
        self.watch_t = S.STUCK_CHECK
        for e in self.settlers + self.enemies:
            if getattr(e, "indoors", False) or getattr(e, "child", False) or getattr(e, "on_break", None):
                e.anchor, e.walked = (e.x, e.y), 0.0       # playing and breaks wander in circles: not a jam
                continue
            anchor = getattr(e, "anchor", None)
            walked = getattr(e, "walked", 0.0)
            if anchor is not None and walked > S.STUCK_WALK and dist(e.x, e.y, *anchor) < S.STUCK_NET:
                self.unstick(e)
            e.anchor = (e.x, e.y)
            e.walked = 0.0

    def leader_home(self):
        """Player failsafe: walk-free return to the hall if you've boxed yourself in."""
        L = self.leader
        if not L.alive:
            return "You are being carried home"
        if self.home_t > 0:
            return f"Wait {int(self.home_t) + 1}s"
        self.home_t = S.LEADER_HOME_COOLDOWN
        L.x, L.y = self.free_spot(self.hall.x, self.hall.y + self.hall.h / 2 + 24, 9)
        self.fx("puff", x=L.x, y=L.y)
        return None

    def blocking(self, x, y, radius, friend=False):
        """The building in the way of something this size here. friend: your hero, who uses his own walls' gates."""
        for b in self.buildings:
            if rect_circle_dist(b.rect, x, y) < radius - 1 and not b.ground and not (friend and b.is_wall):
                return b
        return None

    def in_moat(self, x, y):
        self.blocked_cells()
        return (round(x / S.WALL_GRID), round(y / S.WALL_GRID)) in getattr(self, "_moat", ())

    def update_bridges(self, dt):
        """Drawbridges go up when raiders come near and down again when they're gone."""
        self.bridge_t = getattr(self, "bridge_t", 0.0) - dt
        if self.bridge_t > 0:
            return
        self.bridge_t = 0.5
        raised = 0
        for b in self.buildings:
            if b.kind != "drawbridge" or not b.built:
                continue
            up = any(e.role in ("raid", "loot") and dist(e.x, e.y, b.x, b.y) < S.BRIDGE_RAISE for e in self.enemies)
            if up and not getattr(b, "raised", False):
                raised += 1
            b.raised = up
        if raised:
            self.say("Raiders near: the drawbridges are up!", "bad")

    def target_ok(self, t):
        if t is None:
            return False
        if isinstance(t, Building):
            return t in self.buildings
        if isinstance(t, Settler):
            return t.alive and not getattr(t, "indoors", False) and t in self.settlers
        return t.hp > 0

    def pick_target(self, e):
        best, bd = None, 170
        cands = [s for s in self.settlers if s.alive and not s.indoors]
        if self.leader.alive:
            cands.append(self.leader)
        for c in cands:
            d = dist(e.x, e.y, c.x, c.y)
            if d < bd:
                best, bd = c, d
        for b in self.buildings:
            if b.is_wall and b is not self.hall:
                continue
            d = rect_circle_dist(b.rect, e.x, e.y)
            if d < bd - 20:
                best, bd = b, d
        return best or self.hall

    # ------------------------------------------------------------ leader
    # ------------------------------------------------------------ the hero
    def hero_need(self, lv):
        return S.HERO_XP * lv ** 1.4

    def hero_xp(self, v):
        """The hero learns from everything he does, whether you're steering him or not."""
        L = self.leader
        if L.level >= S.HERO_MAX:
            return
        L.xp += v
        if self.hero_auto:
            L.xp_self += v
        else:
            L.xp_you += v
        while L.level < S.HERO_MAX and L.xp >= self.hero_need(L.level):
            L.xp -= self.hero_need(L.level)
            L.level += 1
            L.max_hp += S.HERO_HP_PER
            L.hp = min(L.max_hp, L.hp + S.HERO_HP_PER * 2)
            self.say(f"Your hero reaches level {L.level}!", "good")
            self.fx("ring", x=L.x, y=L.y, r=26, ttl=0.7)

    @property
    def hero_dmg(self):
        return S.LEADER_DAMAGE * (1.5 if self.has("chivalry") else 1.0) * (1 + S.HERO_DMG_PER * (self.leader.level - 1)) \
            * (1 + self.hb.get(("me", "dmg"), 0.0))

    @property
    def hero_work(self):
        return (1 + S.HERO_WORK_PER * (self.leader.level - 1)) * (1 + self.hb.get(("me", "work"), 0.0))

    # ------------------------------------------------------------ the hero's skill tree
    def hero_base_hp(self):
        L = self.leader
        return (200 if self.has("chivalry") else S.LEADER_HP) + S.HERO_HP_PER * (L.level - 1) + self.hb.get(("me", "hp"), 0)

    def hero_points(self):
        """Unspent skill points: one per level after the first."""
        return self.leader.level - 1 - sum(S.HERO_SKILLS[k]["cost"] for k in self.hero_skills)

    def hero_recalc(self):
        self.hb = {}
        for k in self.hero_skills:
            sp = S.HERO_SKILLS[k]
            for side in ("me", "town"):
                for key, v in sp[side].items():
                    self.hb[(side, key)] = self.hb.get((side, key), 0) + v

    def hero_skill_state(self, sid):
        """'have', 'ready' (can learn now), 'locked' (needs the skill before it or a higher level) or 'poor' (not enough points)."""
        if sid in self.hero_skills:
            return "have"
        sp = S.HERO_SKILLS[sid]
        prev = [k for k, v in S.HERO_SKILLS.items() if v["branch"] == sp["branch"] and v["tier"] == sp["tier"] - 1]
        if (prev and prev[0] not in self.hero_skills) or self.leader.level < sp["lvl"]:
            return "locked"
        return "ready" if self.hero_points() >= sp["cost"] else "poor"

    def hero_learn(self, sid):
        if self.hero_skill_state(sid) != "ready":
            return False
        L = self.leader
        self.hero_skills.add(sid)
        old = self.hb.get(("me", "hp"), 0)
        self.hero_recalc()
        gain = self.hb.get(("me", "hp"), 0) - old
        L.max_hp += gain
        if L.alive:
            L.hp = min(L.max_hp, L.hp + gain)
        self.say(f"{L.title} {L.name} learns {S.HERO_SKILLS[sid]['name']}.", "good")
        self.fx("ring", x=L.x, y=L.y, r=30, ttl=0.8)
        return True

    def hero_auto_learn(self):
        """On his own, the hero spends his points at dawn: cheapest first, spreading across the branches."""
        while True:
            ready = [k for k in S.HERO_SKILLS if self.hero_skill_state(k) == "ready"]
            if not ready:
                return
            have = [sum(1 for h in self.hero_skills if S.HERO_SKILLS[h]["branch"] == b) for b in range(len(S.HERO_BRANCHES))]
            self.hero_learn(min(ready, key=lambda k: (S.HERO_SKILLS[k]["cost"], have[S.HERO_SKILLS[k]["branch"]], S.HERO_SKILLS[k]["branch"])))

    def hero_goal_ok(self, g):
        if g is None:
            return False
        what, o = g[0], g[1]
        if what == "foe":
            return o.alive and o in self.enemies
        if what == "site":
            return o in self.buildings and not o.built
        if what == "node":
            return o.alive and o.amount > 0
        if what == "find":
            return not o.taken
        if what in ("tent", "rally"):
            return self.war is not None
        return True

    def hero_choose(self):
        """On his own the hero mends when hurt, then fights raiders, marches with the army, fetches finds,
        builds, and otherwise gathers what the town is shortest of."""
        L, h = self.leader, self.hall
        if L.hp < L.max_hp * S.HERO_REST:
            L.resting = True
        elif L.hp >= L.max_hp * S.HERO_READY:
            L.resting = False
        if L.resting:
            return ("rest", None, h.x, h.y + h.h / 2 + 22), "Mending at the hall"
        reach = self.radius + S.HERO_PATROL
        foes = [e for e in self.enemies if e.alive and e.role in ("raid", "loot")
                and (dist(e.x, e.y, h.x, h.y) < reach or dist(e.x, e.y, L.x, L.y) < 150)]
        if foes:
            e = min(foes, key=lambda o: dist(o.x, o.y, L.x, L.y))
            return ("foe", e, e.x, e.y), "Fighting off raiders"
        war = self.war
        if war is not None:
            m = getattr(self, "muster", None)
            if m and not m["go"]:
                return ("rally", None, m["x"], m["y"]), f"Mustering to march on {war.name}"
            near = self.nearest_enemy(L.x, L.y, 140, armed=True)
            if near:
                return ("foe", near, near.x, near.y), f"Fighting at {war.name}"
            return ("tent", war, war.x, war.y), f"Leading the attack on {war.name}"
        finds = [f for f in self.finds if f.found and not f.taken and dist(f.x, f.y, h.x, h.y) < self.radius + S.HERO_FIND_REACH
                 and not self.rivals.held_by(f.x, f.y, 60)]
        if finds:
            f = min(finds, key=lambda o: dist(o.x, o.y, L.x, L.y))
            return ("find", f, f.x, f.y), f"Fetching {S.FINDS[f.kind]['name']}"
        sites = self.sites()
        if sites:
            b = min(sites, key=lambda o: dist(o.x, o.y, L.x, L.y))
            return ("site", b, b.x, b.y), f"Building the {S.BUILDINGS[b.kind]['name'].lower()}"
        target = dict(wood=150, stone=90, food=max(60, 6 * self.upkeep))
        want = min(target, key=lambda r: self.res[r] / target[r])     # what the town is shortest of
        for res in (want, "wood"):
            nodes = [n for n in self.nodes if n.alive and n.amount > 0 and n.resource == res and self.node_open(n)
                     and not getattr(n, "held", False) and dist(n.x, n.y, h.x, h.y) < self.radius + 150]
            if nodes:
                n = min(nodes, key=lambda o: dist(o.x, o.y, L.x, L.y))
                return ("node", n, n.x, n.y), f"Gathering {res}"
        return None, "Looking for something to do"

    def hero_brain(self, dt):
        """What the hero does when you're not steering him: a direction to walk and whether to work."""
        L = self.leader
        L.think_t -= dt
        if L.think_t <= 0 or not self.hero_goal_ok(L.goal):
            L.think_t = 1.0
            L.goal, L.doing = self.hero_choose()
        g = L.goal
        if g is None:
            return (0, 0), True
        what, o, x, y = g
        if what == "foe":
            x, y = o.x, o.y
            d, reach = dist(L.x, L.y, x, y), 34
        elif what == "site":
            d, reach = rect_circle_dist(o.rect, L.x, L.y), 22
        elif what == "node":
            d, reach = dist(L.x, L.y, x, y) - o.radius, 28
        elif what == "tent":
            d, reach = dist(L.x, L.y, x, y), S.CAMP_CORE + 12
        else:
            d, reach = dist(L.x, L.y, x, y), 16
        if d <= reach:
            return (0, 0), what in ("site", "node")
        wp = self.waypoint(L, x, y) if d > 40 else None
        if wp is not None and dist(L.x, L.y, *wp) < 10:
            L.path.pop(0)
            wp = L.path[0] if L.path else None
        tx, ty = wp if wp is not None else (x, y)
        return (tx - L.x, ty - L.y), False

    def update_leader(self, dt, move, act):
        L = self.leader
        if self.hero_auto and L.alive:
            move, act = self.hero_brain(dt)
        if not L.alive:
            L.respawn -= dt
            if L.respawn <= 0:
                L.hp = L.max_hp
                L.x, L.y = self.hall.x, self.hall.y + 70
                self.say("You return to your people.", "good")
            return
        L.cooldown = max(0, L.cooldown - dt)
        if L.hp < L.max_hp and self.time - getattr(L, "hurt_t", -99.0) > S.CALM_T:
            near = dist(L.x, L.y, self.hall.x, self.hall.y) < 110
            L.hp = min(L.max_hp, L.hp + (S.REST_HEAL if near else S.IDLE_HEAL) * dt)
        if L.hp < L.max_hp and self.hb.get(("me", "regen")):
            L.hp = min(L.max_hp, L.hp + self.hb[("me", "regen")] * dt)
        dx, dy = move
        n = math.hypot(dx, dy)
        if n:
            L.facing = math.atan2(dy, dx)
            sp = S.LEADER_SPEED * (1 + S.HERO_SPEED_PER * (L.level - 1)) * (1 + self.hb.get(("me", "speed"), 0.0))
            nx, ny = L.x + dx / n * sp * dt, L.y + dy / n * sp * dt
            if self.blocking(L.x, L.y, 9, True) is not None:
                self.unstick(L)            # something got built on top of us
            elif self.blocking(nx, ny, 9, True) is None:
                L.x, L.y = nx, ny
            elif self.blocking(nx, L.y, 9, True) is None:
                L.x = nx
            elif self.blocking(L.x, ny, 9, True) is None:
                L.y = ny
            L.x = max(10, min(S.WORLD_W - 10, L.x))
            L.y = max(10, min(S.WORLD_H - 10, L.y))
        self.spot_finds(L.x, L.y, S.LEADER_SIGHT, "You")
        for f in self.finds:
            if not f.taken and dist(L.x, L.y, f.x, f.y) < 34:
                f.taken = True
                if f.claimed is not None:
                    f.claimed.goal, f.claimed.phase = None, None
                self.bring_home(self.roll_loot(f), L.x, L.y, "You")
                self.hero_xp(S.HERO_XP_FIND)
        foe = self.nearest_enemy(L.x, L.y, 52)
        tent = None if foe else self.rivals.at(L.x, L.y, 20)
        if foe and L.cooldown <= 0:
            L.cooldown = S.LEADER_COOLDOWN
            self.hit_enemy(foe, self.hero_dmg, L.x, L.y)
            if foe.hp <= 0:
                self.hero_xp(S.HERO_XP_KILL + S.ENEMIES[foe.kind]["cost"])
        elif tent and L.cooldown <= 0:
            L.cooldown = S.LEADER_COOLDOWN
            self.rivals.hit(tent, self.hero_dmg, L.x, L.y)
            self.hero_xp(S.HERO_XP_TENT * self.hero_dmg)
        elif act and not foe and not tent:
            site = None
            for b in self.sites():
                if rect_circle_dist(b.rect, L.x, L.y) < 30:
                    site = b
                    break
            if site:
                self.add_build_work(site, S.LEADER_BUILD_RATE * self.hero_work * dt)
                self.hero_xp(S.HERO_XP_BUILD * dt)
                L.gather_t += dt
                if L.gather_t >= 0.5:
                    L.gather_t = 0
                    self.fx("hammer", x=L.x, y=L.y - 10, ttl=0.2)
                return
            node = None
            bd = 46
            for nd in self.nodes:
                if nd.alive and not self.node_open(nd):
                    if dist(L.x, L.y, nd.x, nd.y) - nd.radius < 30 and self.time - getattr(L, "lock_said", -9.0) > 1.2:
                        L.lock_said = self.time
                        need = S.TIERS[S.NODE_SPECS[nd.kind]["tier"]]["name"]
                        self.fx("text", x=nd.x, y=nd.y - 18, text=f"Needs {need}", color=(240, 140, 120), ttl=0.9)
                    continue
                if nd.alive:
                    d = dist(L.x, L.y, nd.x, nd.y) - nd.radius
                    if d < bd:
                        node, bd = nd, d
            if node:
                L.gather_t += dt
                if L.gather_t >= self.gather_time(node.resource, S.LEADER_GATHER_TIME) / self.hero_work:
                    L.gather_t = 0
                    node.amount -= 1
                    self.res[node.resource] += 1
                    self.hero_xp(S.HERO_XP_GATHER)
                    self.fx("text", x=node.x, y=node.y - 18, text=f"+1 {node.resource}",
                            color=(255, 255, 255), ttl=0.6)
                    if node.amount <= 0:
                        self.deplete(node)

    # ------------------------------------------------------------ raids (from rival camps)
    def raid_stage(self):
        """Strength of the strongest rival band (0-4), -1 when there is none."""
        return self.rivals.stage()

    def raiders(self):
        return [e for e in self.enemies if e.role == "raid"]

    @staticmethod
    def compass(a):
        names = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"]
        return names[int(((a + math.pi / 8) % math.tau) // (math.pi / 4))]

    def spawn_one(self):
        kind, x, y, scale, camp = self.spawn_queue.pop()
        e = Enemy(kind, x + self.rng.uniform(-30, 30), y + self.rng.uniform(-30, 30), scale)
        e.camp = camp
        self.enemies.append(e)

    def declare_war(self, camp, by="you"):
        """Send every guard and archer against a rival camp (or war post)."""
        if camp is None or not camp.alive:
            return "That camp is gone"
        if not any(s.job in ("guard", "archer") for s in self.settlers):
            return "You have no guards or archers to send"
        self.war, self.war_by = camp, by
        self.say(f"Your fighters march on the {camp.title.lower()} of {camp.name}!", "info")
        return None

    def call_off(self, why=None):
        if self.war is not None:
            self.war, self.war_by = None, None
            self.say(why or "Your fighters come home.", "info")

    # ------------------------------------------------------------ towers
    def update_spikes(self, dt):
        """Raiders crossing a spike pit get hurt and slowed; the pit wears down."""
        pits = [b for b in self.buildings if b.kind == "spikes" and b.built and b.hp >= S.SPIKE_WEAR]
        for e in self.enemies:
            e.spike_cd = getattr(e, "spike_cd", 0.0) - dt
            e.slow_t = getattr(e, "slow_t", 0.0) - dt
            if e.role == "folk" or not pits:
                continue
            for b in pits:
                if rect_circle_dist(b.rect, e.x, e.y) < e.radius:
                    e.slow_t = 0.4
                    if e.spike_cd <= 0 and b.hp >= S.SPIKE_WEAR:
                        e.spike_cd = S.SPIKE_EVERY
                        b.hp -= S.SPIKE_WEAR
                        self.hit_enemy(e, S.BUILDINGS["spikes"]["damage"] * (1 + 0.5 * (b.level - 1)), b.x, b.y)
                    break

    def update_hall_shots(self, dt):
        h, spec = self.hall, S.HALL_SHOTS
        if self.tier < spec["tier"]:
            return
        h.cooldown = max(0, getattr(h, "cooldown", 0) - dt)
        if h.cooldown > 0:
            return
        foe = self.nearest_enemy(h.x, h.y, spec["range"] + self.shot_reach)
        if foe:
            h.cooldown = spec["rate"]
            self.fx("shot", x=h.x, y=h.y - 30, x2=foe.x, y2=foe.y, ttl=0.12)
            self.hit_enemy(foe, (spec["damage"] + 3 * (self.tier - spec["tier"])) * self.arms_bonus * self.shot_mult, h.x, h.y)

    def update_catapult(self, b, dt):
        spec = S.BUILDINGS["catapult"]
        foe = self.nearest_enemy(b.x, b.y, spec["range"] + self.shot_reach + 30 * (b.level - 1))
        if not foe:
            return
        b.cooldown = spec["rate"]
        dmg = spec["damage"] * self.arms_bonus * (1 + 0.3 * (b.level - 1))
        self.fx("shot", x=b.x, y=b.y - 14, x2=foe.x, y2=foe.y, ttl=0.3)
        self.fx("ring", x=foe.x, y=foe.y, r=spec["splash"], ttl=0.35)
        for e in [e for e in self.enemies if dist(e.x, e.y, foe.x, foe.y) < spec["splash"] + e.radius]:
            self.hit_enemy(e, dmg, foe.x, foe.y)

    def update_towers(self, dt):
        self.update_hall_shots(dt)
        for b in self.buildings:
            if b.kind == "catapult" and b.built:
                b.cooldown = max(0, b.cooldown - dt)
                if b.cooldown <= 0:
                    self.update_catapult(b, dt)
                continue
            if b.kind not in ("tower", "outpost") or not b.built:
                continue
            b.cooldown = max(0, b.cooldown - dt)
            if b.cooldown > 0:
                continue
            spec = S.BUILDINGS[b.kind]
            foe = self.nearest_enemy(b.x, b.y, spec["range"] + self.shot_reach + 30 * (b.level - 1))
            if foe:
                b.cooldown = spec["rate"] * (0.65 if self.has("watchfires") else 1.0)
                self.fx("shot", x=b.x, y=b.y - 14, x2=foe.x, y2=foe.y, ttl=0.12)
                self.hit_enemy(foe, spec["damage"] * self.arms_bonus * self.shot_mult * (1 + 0.3 * (b.level - 1)), b.x, b.y)

    # ------------------------------------------------------------ main step
    def dawn(self):
        self.day += 1
        self.phase, self.phase_t = "day", 0.0
        self.trade.dawn()
        self.rivals.dawn()
        self.finds = [f for f in self.finds if not f.taken]
        for _ in range(S.FINDS_PER_DAWN):
            self.add_find()
        self.wear_goods()
        self.made_last, self.used_last = self.made, self.used   # yesterday's figures, for the economy panel
        took = {k: v for k, v in self.stolen.items() if v > 0}
        if took:
            self.say("Raiders carried off " + ", ".join(f"{v} {k}" for k, v in took.items()) + " in the night.", "bad")
        self.stolen = {}
        self.made, self.used = {}, {}
        eaten = self.upkeep
        bank = 2 if self.has("banking") else 1
        for s in self.settlers:
            if s.hp < s.max_hp / 3:
                s.wear += S.WOUND_YEARS          # bad wounds shorten a life
        gold = S.TAX_PER_SETTLER * self.adults + bank * self.levels("market", lambda x: int(self.pop * (1 + 0.5 * x)))
        gold += round(S.MERCHANT_GOLD * self.skilled("merchant") * bank)
        if self.has("coinage"):
            gold += self.pop
        gold = round(gold * (1 + self.hb.get(("town", "gold"), 0.0)))
        self.res["gold"] += gold
        self.used["food"] = self.used.get("food", 0) + min(eaten, self.res["food"])
        self.note_made("gold", gold)
        if self.res["food"] >= eaten:
            self.res["food"] -= eaten
            self.say(f"Dawn of day {self.day}. Ate {eaten} food, collected {gold} gold.", "info")
        else:
            short = eaten - self.res["food"]
            self.res["food"] = 0
            for s in self.settlers:
                s.wear += S.FAMINE_YEARS
            leave = max(1, short // S.FOOD_PER_SETTLER)
            # the unhappiest leave first
            order = sorted(self.settlers, key=lambda o: (o.child or bool(o.royal), o.mind.mood + self.rng.uniform(0, 15)))   # children stay with family
            for s in order[:min(leave, len(self.settlers))]:
                for g in s.gear:
                    self.res[g] += 1
                s.gear.clear()
                self.settlers.remove(s)
                self.free_settler(s)
                self.society.on_leave(s)
                self.person_gone(s, "left")
                self.stats["lost"] += 1
            self.say(f"Famine! {leave} settler(s) left in the night.", "bad")
        self.births()
        self.royal_dawn()
        if self.hero_auto:
            self.hero_auto_learn()
        if self.tier == len(S.TIERS) - 1 and self.stats["raids"] > 0:
            self.state = "won"
            self.say("Camelot stands. Your people have built a castle.", "good")

    def equip(self):
        """Fighters take arms and armor from the stores; anyone who changed job hands theirs back."""
        for s in self.settlers:
            want = S.GEAR.get(s.job, ())
            for g in [g for g in s.gear if g not in want]:
                s.gear.discard(g)
                self.res[g] += 1
            for g in want:
                if g not in s.gear and self.res[g] >= 1:
                    self.res[g] -= 1
                    self.used[g] = self.used.get(g, 0) + 1
                    s.gear.add(g)
                    word = dict(weapons="a weapon", bows="a bow", armor="armor")[g]
                    self.fx("text", x=s.x, y=s.y - 18, text=f"+{word}", color=(200, 210, 230), ttl=0.9)

    def gear_short(self, g):
        """Fighters still without this piece of gear."""
        return sum(1 for s in self.settlers if g in S.GEAR.get(s.job, ()) and g not in s.gear)

    def update(self, dt, move=(0, 0), act=False):
        if self.state != "playing":
            return
        self.time += dt
        self.equip_t = getattr(self, "equip_t", 0.0) - dt
        if self.equip_t <= 0:
            self.equip_t = 1.0
            self.equip()
            self.age_tick()
        self.phase_t += dt
        # day / night
        if self.phase == "day" and self.phase_t >= S.DAY_LEN:
            self.phase, self.phase_t = "night", 0.0
            self.night += 1
            if self.rivals.nightfall():
                self.alert = "A warband is coming!"     # the game slows down to x1 for it
            else:
                self.say("Night falls. All is quiet.", "info")
        elif self.phase == "night":
            if self.spawn_queue:
                self.spawn_t -= dt
                if self.spawn_t <= 0:
                    self.spawn_t = 0.45
                    self.spawn_one()
            elif not self.raiders() and self.phase_t >= S.NIGHT_LEN:
                if self.raid_info:
                    self.say("The raid is beaten back.", "good")
                self.raid_info = None
                self.dawn()
        # arrivals
        grown = self.adults                 # children don't keep newcomers away (they do crowd the houses)
        full = grown >= self.housing
        overflow = grown < self.housing + max(2, int(self.housing * S.KIN_OVERFLOW)) and grown > 0
        if (not full or overflow) and self.res["food"] > 0:
            self.arrival_t -= dt * (0.5 if full else 1.0)
            if self.arrival_t <= 0:
                self.arrival_t = self.arrival_interval()
                a = self.rng.random() * math.tau
                s = self.add_settler(self.hall.x + math.cos(a) * (self.radius + 160),
                                     self.hall.y + math.sin(a) * (self.radius + 160), kin=full)
                kin = s.kin_of.name if s.kin_of else None
                self.say(f"{s.name} has come to join you" + (f", kin of {kin}." if kin else "."), "good")
        # jobs
        self.assign_t -= dt
        if self.assign_t <= 0:
            self.assign_t = 1.0
            self.assign_jobs()
        self.update_leader(dt, move, act)
        yrs = dt * S.YEARS_PER_DAY / (S.DAY_LEN + S.NIGHT_LEN)
        for s in self.settlers:
            if not s.child:                     # babies stay 0 until they jump to ADULT_AGE
                s.age += yrs
        self.leader.age += yrs
        self._alarm = S.BELL_ALARM if self.bell_level() else 130     # how close raiders get before civilians run
        for s in list(self.settlers):
            self.update_settler(s, dt)
        for e in list(self.enemies):
            self.update_enemy(e, dt)
        self.update_towers(dt)
        self.update_spikes(dt)
        self.rivals.update(dt)
        self.update_muster(dt)
        if self.war is not None and (self.spawn_queue or self.raiders()):
            self.call_off("A warband is coming! Your fighters hurry home.")
        self.society.update(dt)
        self.watchdog(dt)
        self.update_bridges(dt)
        self.cozy_t -= dt
        if self.cozy_t <= 0:
            self.cozy_t = 1.0
            self.update_homes()
            self.update_cozy()
        self.trade.update(dt)
        self.steward.update(dt)
        self.tech.update(dt)
        # regrow berries
        for n in self.nodes:
            if n.kind == "berry" and n.amount <= 0:
                n.regrow -= dt
                if n.regrow <= 0:
                    n.amount = n.max_amount
        # cleanup
        for s in [s for s in self.settlers if not s.alive]:
            self.settlers.remove(s)
            self.free_settler(s)
            self.society.on_leave(s, died=True)
            self.person_gone(s, "died")
            self.stats["lost"] += 1
            self.say(f"{s.name} has fallen.", "bad")
        self.enemies = [e for e in self.enemies if e.alive]
        for b in [b for b in self.buildings if b.hp <= 0]:
            if b is self.hall:
                self.state = "lost"
                self.say("The hall has fallen. Camelot is lost.", "bad")
            else:
                self.remove_building(b)
        if not self.leader.alive and self.leader.respawn <= 0 and self.leader.hp <= 0:
            self.leader.respawn = 5.0 if self.has("chivalry") else S.LEADER_RESPAWN
            self.say("You have fallen! Your people carry you home...", "bad")
        for f in self.effects:
            f["t"] += dt
        self.effects = [f for f in self.effects if f["t"] < f["ttl"]]
