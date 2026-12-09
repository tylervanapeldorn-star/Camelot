"""Rival camps: bands that settle far out, grow and expand like you do, and send warbands at you.

A camp has a great tent (burn it to break the band), a garrison that defends its land, towers that
shoot anyone close, and on reaching some levels a forward war post toward your hall. Camps grow
stronger over time and from the land they hold; every warrior of theirs you kill sets them back.
"""
import math

from . import settings as S


def dist(ax, ay, bx, by):
    return math.hypot(ax - bx, ay - by)


def cap(text):
    return text[:1].upper() + text[1:]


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
        self.huts, self.towers, self.posts = [], [], []
        self.nights = S.CAMP_ATTACK_NIGHTS[level]   # nightfalls until it attacks
        self.garrison_t = 0.0
        self.shot_t = 0.0

    @property
    def is_post(self):
        return self.post_of is not None

    @property
    def radius(self):
        return S.CAMP_POST["radius"] if self.is_post else S.CAMP_LEVELS[self.level]["radius"]

    @property
    def title(self):
        return "War post" if self.is_post else S.CAMP_LEVELS[self.level]["name"]

    @property
    def garrison_cap(self):
        return S.CAMP_POST["garrison"] if self.is_post else S.CAMP_LEVELS[self.level]["garrison"]

    @property
    def stockade(self):
        return not self.is_post and self.level >= 2

    @property
    def owner(self):
        return self.post_of or self


class Rivals:
    def __init__(self, world):
        self.w = world
        self.camps = []          # live camps and war posts
        self.next_id = 1
        self.pending = []        # (day, name, color): survivors who will settle again
        self.founded = 0
        self.land_t = 0.0
        self.names = list(S.CAMP_NAMES)
        world.rng.shuffle(self.names)
        first = self.found()
        first.nights = max(1, S.FIRST_RAID_NIGHT - 1)

    # ------------------------------------------------------------ queries
    def bands(self):
        return [c for c in self.camps if c.alive and not c.is_post]

    def guards_of(self, c):
        return [e for e in self.w.enemies if e.camp is c and e.role == "guard" and e.alive]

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
            if d < 1000 or w.in_zone(x, y) or dist(x, y, hx, hy) < w.radius + 500:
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
        self.clear_ground(c)
        for _ in range(level + 1):
            self.layout(c)
        self.camps.append(c)
        for _ in range(c.garrison_cap - 1):
            self.spawn_guard(c)
        self.refresh_land()
        return c

    def clear_ground(self, c):
        self.w.nodes = [n for n in self.w.nodes if dist(n.x, n.y, c.x, c.y) > S.CAMP_CORE + 30]

    def layout(self, c):
        """Add huts for this level and place the towers."""
        rng = self.w.rng
        for _ in range(2 if c.is_post else 3):
            for _ in range(30):
                a = rng.random() * math.tau
                r = rng.uniform(S.CAMP_CORE + 22, c.radius * 0.72)
                x, y = c.x + math.cos(a) * r, c.y + math.sin(a) * r
                if all(dist(x, y, hx, hy) > 28 for hx, hy in c.huts):
                    c.huts.append((x, y))
                    break
        n = S.CAMP_POST["towers"] if c.is_post else S.CAMP_LEVELS[c.level]["towers"]
        off = (c.id * 0.9) % math.tau
        c.towers = [(c.x + math.cos(off + i * math.tau / n) * c.radius * 0.82,
                     c.y + math.sin(off + i * math.tau / n) * c.radius * 0.82) for i in range(n)]

    def found_post(self, c):
        w = self.w
        a = math.atan2(w.hall.y - c.y, w.hall.x - c.x) + w.rng.uniform(-0.5, 0.5)
        d = dist(c.x, c.y, w.hall.x, w.hall.y) * S.CAMP_POST_WAY
        x, y = c.x + math.cos(a) * d, c.y + math.sin(a) * d
        if w.in_zone(x, y) or dist(x, y, w.hall.x, w.hall.y) < w.radius + 300 or self.held_by(x, y, 60):
            return None
        p = Camp(self.next_id, c.name, c.color, x, y, post_of=c, level=c.level)
        self.next_id += 1
        self.clear_ground(p)
        self.layout(p)
        self.camps.append(p)
        c.posts.append(p)
        self.spawn_guard(p)
        w.say(f"{cap(c.name)} have built a war post to the {w.compass(math.atan2(y - w.hall.y, x - w.hall.x))}.", "bad")
        return p

    # ------------------------------------------------------------ units
    def scale(self):
        return 1.0 + 0.04 * max(0, self.w.night - S.FIRST_RAID_NIGHT)

    def pool(self, c):
        return S.RAID_STAGES[min(len(S.RAID_STAGES) - 1, c.owner.level)]["pool"]

    def spawn_guard(self, c):
        from .sim import Enemy
        w = self.w
        a = w.rng.random() * math.tau
        e = Enemy(w.rng.choice(self.pool(c)), c.x + math.cos(a) * (S.CAMP_CORE + 14),
                  c.y + math.sin(a) * (S.CAMP_CORE + 14), self.scale() * S.CAMP_HOME_SCALE)
        e.camp, e.role, e.post = c, "guard", a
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

    def guard_home(self, e, dt):
        c = e.camp
        r = c.radius * 0.5
        px, py = c.x + math.cos(e.post) * r, c.y + math.sin(e.post) * r
        d = dist(e.x, e.y, px, py)
        if d > 4:
            step = min(d, e.speed * 0.6 * dt)
            e.x += (px - e.x) / d * step
            e.y += (py - e.y) / d * step

    def on_kill(self, e):
        c = getattr(e, "camp", None)
        if c is not None:
            o = c.owner
            o.strength = max(0.0, o.strength - S.ENEMIES[e.kind]["cost"] * S.CAMP_LOSS)

    # ------------------------------------------------------------ war
    def hit(self, c, dmg, x, y):
        if not c.alive:
            return
        c.hp -= dmg
        self.w.fx("slash", x=c.x + (x - c.x) * 0.4, y=c.y + (y - c.y) * 0.4, ttl=0.15)
        if c.hp <= 0:
            self.burn(c)

    def burn(self, c):
        w = self.w
        doomed = [c] + ([p for p in c.posts if p.alive] if not c.is_post else [])
        for d in doomed:
            d.alive = False
            for e in self.guards_of(d):
                w.enemies.remove(e)        # the defenders scatter
            w.fx("puff", x=d.x, y=d.y)
        self.camps = [o for o in self.camps if o.alive]
        mult = 1 if c.is_post else c.level + 1
        loot = {k: int(v * mult * (0.5 if c.is_post else 1.0)) for k, v in S.CAMP_LOOT.items()}
        for k, v in loot.items():
            w.res[k] += v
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
        origin = min([c] + [p for p in c.posts if p.alive], key=lambda o: dist(o.x, o.y, w.hall.x, w.hall.y))
        a = math.atan2(w.hall.y - origin.y, w.hall.x - origin.x)
        sx, sy = origin.x + math.cos(a) * (origin.radius * 0.6), origin.y + math.sin(a) * (origin.radius * 0.6)
        scale = 1.0 + 0.04 * n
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
        """Mark the resource nodes inside a camp's land: your people won't harvest there."""
        live = [c for c in self.camps if c.alive]
        for n in self.w.nodes:
            n.held = any(dist(n.x, n.y, c.x, c.y) < c.radius + S.CAMP_GUARD_REACH + 40 for c in live)

    def level_up(self, c):
        frac = c.hp / c.max_hp
        c.level += 1
        c.max_hp = float(S.CAMP_LEVELS[c.level]["hp"])
        c.hp = c.max_hp * frac
        self.layout(c)
        self.clear_ground(c)
        w = self.w
        w.say(f"{cap(c.name)} have grown into a {c.title.lower()} to the {w.compass(math.atan2(c.y - w.hall.y, c.x - w.hall.x))}.", "bad")
        if c.level in S.CAMP_POST_LEVELS:
            self.found_post(c)
        self.refresh_land()

    def update(self, dt):
        w = self.w
        self.land_t -= dt
        if self.land_t <= 0:
            self.land_t = 2.0
            self.refresh_land()
        for c in list(self.camps):
            if not c.alive:
                continue
            if not c.is_post:
                land = sum(1 for n in w.nodes if n.alive and dist(n.x, n.y, c.x, c.y) < c.radius)
                c.strength += dt * S.CAMP_GROWTH * (1 + min(S.CAMP_LAND_MAX, S.CAMP_LAND * land))
                if c.level < len(S.CAMP_LEVELS) - 1 and c.strength >= S.CAMP_LEVELS[c.level + 1]["need"]:
                    self.level_up(c)
                c.hp = min(c.max_hp, c.hp + dt * 2.0)      # they mend their tent
            if len(self.guards_of(c)) < c.garrison_cap:
                c.garrison_t -= dt
                if c.garrison_t <= 0:
                    c.garrison_t = S.CAMP_GARRISON_T * (1.5 if c.is_post else 1.0) * (0.4 if c.hp < c.max_hp - 1 else 1.0)
                    self.spawn_guard(c)
            if c.towers:
                c.shot_t -= dt
                if c.shot_t <= 0:
                    c.shot_t = 0.3
                    for tx, ty in c.towers:
                        t = self.tower_target(c, tx, ty)
                        if t:
                            c.shot_t = S.CAMP_TOWER_RATE / len(c.towers)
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
