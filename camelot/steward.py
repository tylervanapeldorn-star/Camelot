"""The steward: runs the colony on its own, based on what it needs.

Two switches, both on by default:
- auto_jobs: every few seconds, work out how many of each job the colony needs (food running low,
  sites waiting for builders, a raid coming, wounded to heal, stone for the next upgrade) and set the
  job quotas to match. Settlers are matched to jobs by personality (see World.job_fit).
- auto_build: place the next building the colony needs (housing, food, defence, then growth),
  and trade with caravans or through the Market: sell surpluses for crowns, buy shortages
  when it can afford it. It only builds what the colony is short of, so resources still pile up
  for the settlement upgrade, which stays the player's call.

The player can still do everything by hand: changing a quota turns auto_jobs off, and placing
buildings works alongside auto_build.
"""
import math

from . import settings as S


class Steward:
    def __init__(self, world):
        self.w = world
        self.auto_jobs = True
        self.auto_build = True
        self.jobs_t = 0.0
        self.build_t = 2.0
        self.war_t = 5.0
        self.renovate_t = S.RENOVATE_EVERY
        self.wall_t = 3.0
        self.rings = {}            # radius -> [(x, y, on_street)] snapped wall-grid cells round the hall
        self.reason = ""           # why the last building was ordered (for UI/debug)

    def update(self, dt):
        self.jobs_t -= dt
        self.build_t -= dt
        if self.auto_jobs and self.jobs_t <= 0:
            self.jobs_t = S.STEWARD_JOBS_EVERY
            self.plan_jobs()
        if self.auto_build and self.build_t <= 0:
            self.build_t = S.STEWARD_BUILD_EVERY
            self.plan_build()
            self.plan_trade()
        self.wall_t -= dt
        if self.auto_build and self.wall_t <= 0:
            self.wall_t = S.STEWARD_BUILD_EVERY
            self.plan_walls()
        self.renovate_t -= dt
        if self.auto_build and self.renovate_t <= 0:
            self.renovate_t = S.RENOVATE_EVERY
            self.plan_renovate()
        self.war_t -= dt
        if self.auto_jobs and self.war_t <= 0:
            self.war_t = 2.0
            self.plan_war()

    # ------------------------------------------------------------ war
    def plan_war(self):
        """Burn a rival camp when there are fighters enough; bring them home before dark."""
        w = self.w
        if w.war is not None:
            if w.war_by == "steward":
                fighters = sum(1 for s in w.settlers if s.job in ("guard", "archer"))
                if w.phase == "night" or w.phase_t > S.DAY_LEN * 0.85:
                    w.call_off("Your fighters come home before dark.")
                elif fighters < w.rivals.threat(w.war) * 0.8:
                    w.call_off(f"Your fighters fall back from {w.war.name}.")
            return
        if w.phase != "day" or w.phase_t > S.DAY_LEN * 0.3 or w.tier < 2 or self.raid_soon():
            return
        could = min(math.ceil(w.adults * (S.DEFENSE_SHARE_WAR + 0.03 * max(0, w.raid_stage()))),
                    w.job_cap("guard") + w.job_cap("archer"))
        hx, hy = w.hall.x, w.hall.y      # hamlets only matter once they creep close
        targets = [c for c in w.rivals.camps if c.alive and (not c.is_hamlet or math.hypot(c.x - hx, c.y - hy) < w.radius + 900)]
        if not targets:
            return
        hx, hy = w.hall.x, w.hall.y
        c = min(targets, key=lambda o: w.rivals.threat(o) + math.hypot(o.x - hx, o.y - hy) / 400)
        if could >= w.rivals.threat(c) * S.WAR_MARGIN:
            w.declare_war(c, by="steward")

    # ------------------------------------------------------------ needs
    def raid_soon(self):
        w = self.w
        if w.phase == "night":
            return bool(w.raid_info or w.raiders() or w.spawn_queue)
        nxt = w.rivals.next_attack()
        return bool(nxt) and nxt[0] <= 1 and w.night + 1 >= S.FIRST_RAID_NIGHT and w.phase_t > S.DAY_LEN * 0.7

    def food_days(self):
        """Dawns the current food would last."""
        upkeep = max(1, self.w.upkeep)
        return self.w.res["food"] / upkeep

    def site_work(self):
        return sum(b.work - b.progress for b in self.w.sites())

    def shortfall(self):
        """Wood and stone still missing for the next upgrade, the next wanted building and a small float."""
        w = self.w
        need = dict(wood=80, stone=30)
        for k, v in (w.upgrade_cost() or {}).items():
            if k in need:
                need[k] += v
        wants = self.wants()
        if wants:
            for k, v in w.build_cost(wants[0][0]).items():
                if k in need:
                    need[k] += v
        return max(0, need["wood"] - w.res["wood"]), max(0, need["stone"] - w.res["stone"])

    def wounded(self):
        return sum(1 for s in self.w.settlers if s.hp < s.max_hp * 0.8)

    # ------------------------------------------------------------ jobs
    def plan_jobs(self):
        w = self.w
        pop = w.adults                  # children can't work
        left = pop
        q = {j: 0 for j in S.JOBS}

        def give(job, n):
            nonlocal left
            n = int(max(0, min(n, left, w.job_cap(job))))
            q[job] += n
            left -= n

        stage = w.raid_stage() if w.night + 1 >= S.FIRST_RAID_NIGHT else -1
        share = S.DEFENSE_SHARE_RAID if self.raid_soon() else S.DEFENSE_SHARE
        if w.war is not None:
            share = max(share, S.DEFENSE_SHARE_WAR)
        fighters = 0 if stage < 0 and not w.raiders() else math.ceil(pop * (share + 0.03 * max(0, stage)))
        archers = min(w.job_cap("archer"), fighters // 2)
        give("archer", archers)
        give("guard", fighters - q["archer"])
        if w.job_cap("healer"):
            give("healer", 2 if self.wounded() >= 3 else 1)
        give("smith", w.job_cap("smith") if pop >= 12 else 0)
        give("miner", min(w.job_cap("miner"), 1 + pop // 12) if pop >= 10 else 0)
        give("innkeeper", w.job_cap("innkeeper") if pop >= 8 else 0)
        give("baker", w.job_cap("baker") if pop >= 8 and self.food_days() < 8 else 0)   # no bakers while the stores overflow
        give("merchant", w.job_cap("merchant") if pop >= 12 else 0)
        give("scholar", w.job_cap("scholar") if pop >= 14 and w.tech.current else 0)
        give("woodcutter", pop // 10)      # a floor of woodcutters, so jobs in town never take every hand
        self.plan_crafters(give)
        # builders: one per ~25s of waiting work, at least one when anything waits
        work = self.site_work()
        give("builder", 0 if work <= 0 else min(max(1, pop // 4), 1 + int(work // 25)))
        if not q["builder"] and pop >= 6:
            give("builder", 1)    # one on standby: repairs and wood
        # food: more hands when stores are low, fewer when they're full
        days = self.food_days()
        food_share = 0.45 if days < 1 else (0.33 if days < 3 else (0.22 if days < 6 else (0.12 if days < 10 else 0.06)))
        food = math.ceil(pop * food_share)
        give("farmer", min(food, w.slots("farm") * w.count("farm")))
        give("hunter", food - q["farmer"])
        if pop >= 6 and not self.raid_soon():
            give("scout", 1 + (pop >= 18) + (pop >= 35))
        if food > q["farmer"] + q["hunter"]:
            give("farmer", food - q["farmer"] - q["hunter"])   # berry pickers
        # everyone else gathers, split between wood and stone by what's missing
        dw, ds = self.shortfall()
        stone_share = ds / (dw + ds) if dw + ds > 0 else 0.3
        masons = round(left * stone_share) if pop >= 3 else 0
        if left >= 2:
            masons = max(0, min(masons, left - 1))    # always keep a woodcutter
        give("mason", masons)
        give("woodcutter", left)
        w.quota.update(q)

    def plan_crafters(self, give):
        """Staff the workshops whose goods the colony needs and whose inputs are in store."""
        w = self.w
        keep = self.keep()
        for kind, rec in S.RECIPES.items():
            job = rec["job"]
            cap = w.job_cap(job)
            if not cap:
                continue
            out = next(iter(rec["out"]))
            if w.res[out] >= keep.get(out, 0) + (2 if out in S.GEAR_GOODS else 20):   # plenty in store (the rest is sold)
                continue
            spare = all(w.res[g] - (w.upkeep * S.FOOD_SPARE if g == "food" else keep.get(g, 0)) >= v * 3 for g, v in rec["inp"].items())
            if spare:                                          # inputs to spare: full staff
                give(job, cap)
            elif w.res[out] < keep.get(out, 0) and w.can_craft(rec):
                give(job, 1)                                   # short of the goods: one worker on what there is

    # ------------------------------------------------------------ building
    def wants(self):
        """Buildings the colony needs now, most urgent first, each with a reason."""
        w = self.w
        n = lambda k: w.count(k, sites=True)
        out = []
        if w.pop >= w.housing - 1 and n("hut") == w.count("hut"):
            out.append(("hut", "more housing"))
        elif n("hut") == w.count("hut") and w.crowding() >= 2 and any(
                len(f) <= 3 and f[0].home is not None and w.crowded(f[0].home) for f in w.households()):
            out.append(("hut", "a crowded home"))
        if self.food_days() < 2 and n("farm") * 2 < max(2, w.pop // 3):
            out.append(("farm", "food is short"))
        if w.pop >= 4 and n("lodge") < 1 + w.pop // 20:
            out.append(("lodge", "more food"))
        if w.pop >= 7 and n("scoutcamp") < 1:
            out.append(("scoutcamp", "explore the wilds"))
        if w.tier >= 1:
            home_towers = sum(1 for b in w.buildings if b.kind == "tower" and math.hypot(b.x - w.hall.x, b.y - w.hall.y) <= w.radius)
            if home_towers < 2 + 2 * w.tier:
                out.append(("tower", "defence"))
            if n("spikes") < 4 * w.tier:
                out.append(("spikes", "slow raiders at the border"))
            if w.tier >= 2 and n("belltower") < 1:
                out.append(("belltower", "warn everyone when raiders come"))
            if w.tier >= 3 and n("catapult") < w.tier - 2:
                out.append(("catapult", "hit raiders from afar"))
            if n("storehouse") < 1:
                out.append(("storehouse", "shorter trips for gatherers"))
            if n("range") < 1 + w.tier // 2:
                out.append(("range", "archers"))
            if n("tavern") < 1 + w.tier // 2:
                out.append(("tavern", "more settlers"))
        if w.tier >= 1 and w.pop >= 10 and n("bakery") < 1 + w.pop // 30:
            out.append(("bakery", "bread to stretch the food"))
        if w.tier >= 2:
            if w.pop >= 12 and n("mine") < 1:
                out.append(("mine", "iron for tools and arms"))
            if n("school") < 1:
                out.append(("school", "faster research"))
            if n("barracks") < 1:
                out.append(("barracks", "more guards"))
            if n("forge") < 1:
                out.append(("forge", "better weapons"))
            if n("market") < 1:
                out.append(("market", "gold"))
        if w.tier >= 1 and w.pop >= 10 and n("outpost") < min(S.OUTPOST_MAX, 1 + w.tier // 2) and self.outpost_target():
            out.append(("outpost", "reach far-off riches"))
        out += self.outpost_wants()
        # the economy: workshops for made goods
        if w.tier >= 1:
            if w.pop >= 8 and n("sawmill") < 1 + w.pop // 40:
                out.append(("sawmill", "planks"))
            if w.pop >= 10 and n("pasture") < 1:
                out.append(("pasture", "wool"))
            if w.pop >= 12 and n("brickworks") < 1:
                out.append(("brickworks", "bricks"))
        if w.tier >= 2:
            if w.pop >= 14 and n("workshop") < 1:
                out.append(("workshop", "tools for every trade"))
            if w.pop >= 14 and n("weavery") < 1 and w.count("pasture"):
                out.append(("weavery", "cloth"))
            if w.pop >= 18 and n("brewery") < 1 and w.count("tavern"):
                out.append(("brewery", "ale for the tavern"))
        # arms and armor for the fighters
        fighters = sum(1 for s in w.settlers if s.job in ("guard", "archer"))
        if w.tier >= 1 and fighters >= 4 and w.count("range") and w.count("pasture") and w.count("sawmill") and n("fletchery") < 1:
            out.append(("fletchery", "bows for the archers"))
        if w.tier >= 2 and fighters >= 6 and w.count("mine") and n("weaponsmith") < 1:
            out.append(("weaponsmith", "weapons for the guards"))
        if w.tier >= 2 and fighters >= 8 and w.count("mine") and w.count("weavery") and n("armorsmith") < 1:
            out.append(("armorsmith", "armor for the fighters"))
        if w.tier >= 2 and w.leader.spouse is not None and n("palace") < 1:
            out.append(("palace", "a home for the royal family"))
        if w.tier >= 3 and n("chapel") < 1:
            out.append(("chapel", "healers"))
        if n("farm") * 2 < w.pop // 3 and self.food_days() < 10:      # no more fields while the stores overflow
            out.append(("farm", "food for a growing colony"))
        cozy = w.cozy["level"] if w.cozy else 1
        if w.pop >= 5 and cozy < 3 and n("garden") < 1 + w.pop // 8:
            out.append(("garden", "your people need comfort"))
        if w.tier >= 1 and cozy < 3 and n("well") < 1 + w.pop // 20:
            out.append(("well", "a place to gather"))
        return out

    def plan_build(self):
        w = self.w
        if sum(1 for b in w.sites() if not b.is_wall) >= S.STEWARD_MAX_SITES:
            return
        for want in self.wants():
            kind, why = want[0], want[1]
            spec = S.BUILDINGS[kind]
            if spec["tier"] > w.tier or not w.can_afford(w.build_cost(kind)):
                continue
            spot = self.find_spot(kind, want[2] if len(want) > 2 else None)
            if spot and w.build(kind, *spot) is None:
                w.buildings[-1].by_steward = True
                self.reason = f"{spec['name']}: {why}"
                w.say(f"Your steward orders {'an' if spec['name'][0] in 'AEIOU' else 'a'} {spec['name'].lower()} ({why}).", "info")
                return

    # ------------------------------------------------------------ walled kingdoms
    def ring(self, r):
        """Snapped wall-grid cells round the hall at radius r, each with whether a main street runs through it."""
        if r not in self.rings:
            w, g = self.w, S.WALL_GRID
            hx, hy = w.hall.x, w.hall.y
            seen, out = set(), []
            n = int(math.tau * r / 9)
            for i in range(n):
                a = i * math.tau / n
                x, y = round((hx + math.cos(a) * r) / g) * g, round((hy + math.sin(a) * r) / g) * g
                if (x, y) in seen:
                    continue
                seen.add((x, y))
                dx, dy = abs(x - hx), abs(y - hy)       # gates on the four main streets and the four diagonals
                out.append((x, y, dx < S.WALL_GATE_W or dy < S.WALL_GATE_W or abs(dx - dy) < S.WALL_GATE_W * 1.1))
            self.rings[r] = out
        return self.rings[r]

    def ring_done(self, r):
        """Share of the ring's cells that hold a finished wall, gate, moat or drawbridge."""
        have = {(b.x, b.y) for b in self.w.buildings if b.is_wall and b.built}
        cells = self.ring(r)
        return sum(1 for x, y, _ in cells if (x, y) in have) / max(1, len(cells))

    def clear_for_wall(self, x, y):
        """Spike pits and trees in the wall's way are cleared (pits refunded)."""
        w, g = self.w, S.WALL_GRID / 2 + 2
        for b in list(w.buildings):
            if b.kind == "spikes" and abs(b.x - x) < g + b.w / 2 and abs(b.y - y) < g + b.h / 2:
                w.demolish(b)
        gone = [n for n in w.nodes if abs(n.x - x) < g + n.radius and abs(n.y - y) < g + n.radius]
        for n in gone:
            n.amount = 0
            w.nodes.remove(n)

    def plan_walls(self):
        """Ring the town: palisade and gates from Village, a moat and drawbridges from Town, stone from Stronghold."""
        w = self.w
        if w.tier < S.WALLS_FROM_TIER or self.raid_soon():
            return
        busy = sum(1 for b in w.sites() if b.is_wall)
        room = S.WALL_BATCH - busy
        if room <= 0:
            return
        keep = self.keep(with_up=False)            # the wall comes before saving for the next hall
        full = self.keep()                         # stone walls only come out of what's left after saving for the hall
        spare = lambda cost, k2=keep: all(w.res[k] >= v + k2.get(k, 0) for k, v in cost.items())
        at = {(b.x, b.y): b for b in w.buildings if b.is_wall}
        jobs = []
        for x, y, street in self.ring(S.WALL_RING):
            b = at.get((x, y))
            if b is None:
                kind = "gate" if street else ("stonewall" if w.tier >= S.STONE_FROM_TIER else "palisade")
                jobs.append((kind, x, y, None))
            elif w.tier >= S.STONE_FROM_TIER and b.kind == "palisade" and b.built:
                jobs.append(("stonewall", x, y, b))
        if w.tier >= S.MOAT_FROM_TIER and self.ring_done(S.WALL_RING) >= 0.85:
            for x, y, street in self.ring(S.MOAT_RING):
                if (x, y) not in at:
                    jobs.append(("drawbridge" if street else "moat", x, y, None))
        jobs.sort(key=lambda j: (j[0] not in ("gate", "drawbridge"), j[3] is not None))   # gates first, swaps last
        placed = 0
        for kind, x, y, old in jobs:
            if placed >= room:
                break
            cost = w.build_cost(kind)
            if S.BUILDINGS[kind]["tier"] > w.tier or not spare(cost, full if kind == "stonewall" else keep):
                continue
            if old is not None:
                w.demolish(old)                     # the palisade comes down, stone goes up in its place
            else:
                self.clear_for_wall(x, y)
            if w.build(kind, x, y) is None:
                w.buildings[-1].by_steward = True
                placed += 1
        if placed and not getattr(self, "walls_said", {}).get((w.tier >= S.MOAT_FROM_TIER, w.tier >= S.STONE_FROM_TIER)):
            self.walls_said = getattr(self, "walls_said", {})
            self.walls_said[(w.tier >= S.MOAT_FROM_TIER, w.tier >= S.STONE_FROM_TIER)] = True
            what = "rebuilding the town wall in stone" if w.tier >= S.STONE_FROM_TIER else \
                ("digging a moat round the town wall, with drawbridges on the streets" if w.tier >= S.MOAT_FROM_TIER
                 else "raising a wall round the town, with gates on the main streets")
            w.say(f"Your steward is {what}.", "info")

    # ------------------------------------------------------------ rebuilding in better places
    def misplaced(self, b):
        """Why one of the steward's own buildings would be better somewhere else, and where; or None."""
        w = self.w
        hx, hy = w.hall.x, w.hall.y
        d = math.hypot(b.x - hx, b.y - hy)
        if d > w.radius:                             # out in an outpost's ring: that's on purpose
            return None
        lots = self.plan_lots(b.kind)
        if any(abs(b.x - x) < 3 and abs(b.y - y) < 3 for x, y in lots):
            return None                              # already on the plan
        if b.kind == "tower":
            if d >= w.radius * S.RENOVATE_TOWER_IN:
                return None
            why = "out to the border, which has grown past it"
        else:
            why = "onto the town plan, nearer the streets"
        for x, y in lots:
            if w.placement_error(b.kind, x, y) is None:
                if b.kind != "tower" and math.hypot(x - hx, y - hy) > d - S.RENOVATE_GAIN:
                    return None                      # the free lots are no better
                return why, (x, y)
        return None

    def plan_renovate(self):
        """Tear down a badly placed building and rebuild it on the plan, when there's peace, room and spare goods."""
        w = self.w
        if w.tier < S.RENOVATE_FROM_TIER or self.raid_soon() or w.raiders():
            return
        if any(getattr(b, "moving_to", None) is not None for b in w.buildings):
            return                                   # one move at a time
        if sum(1 for b in w.sites() if not b.is_wall) >= S.STEWARD_MAX_SITES:
            return
        keep = self.keep()
        for b in w.buildings:
            if not getattr(b, "by_steward", False) or not b.built or b.level > 1 or b.kind not in S.PLAN_ZONE \
                    or S.BUILDINGS[b.kind].get("unique") or b.kind == "mine":
                continue
            cost = w.build_cost(b.kind)
            if any(w.res[k] < v + keep.get(k, 0) for k, v in cost.items()):
                continue
            m = self.misplaced(b)
            if not m:
                continue
            why, spot = m
            if w.build(b.kind, *spot) is None:
                site = w.buildings[-1]
                site.by_steward = True
                b.moving_to = site
                name = S.BUILDINGS[b.kind]["name"].lower()
                w.say(f"Your steward is moving the {name} {why}. The old one comes down when the new one is up.", "info")
                return

    def keep(self, with_up=True):
        """How much of each good to hold on to before selling the rest."""
        w = self.w
        need = dict(wood=150, stone=80, food=max(2, w.upkeep) * 4, gold=20,
                    clay=40 if w.tier >= 1 else 0, iron=30 if w.tier >= 2 else 0, herbs=15 if w.count("chapel") else 0,
                    planks=30 if w.tier >= 1 else 0, bricks=20 if w.tier >= 2 else 0, tools=10 if w.tier >= 2 else 0,
                    wool=10 if w.count("weavery") else 0, cloth=10 if w.tier >= 2 else 0, ale=10 if w.count("tavern") else 0)
        for g in S.GEAR_GOODS:                     # arms for every fighter still without, and a couple spare
            need[g] = w.gear_short(g) + 2
        if w.count("armorsmith"):
            need["cloth"] += 4
        if w.count("weaponsmith") or w.count("armorsmith"):
            need["iron"] += 10
        for k, v in ((w.upgrade_cost() or {}) if with_up else {}).items():
            if k in need:
                need[k] += v
        return need

    def plan_trade(self):
        """Sell one lot of the biggest surplus, or buy one lot of the worst shortage, at the best price."""
        w = self.w
        partners = w.trade.partners()
        if not partners:
            return
        keep = self.keep()
        for c in partners:                          # standing orders first, when the stores can spare them
            k = c.contract
            if k and w.res[k["good"]] - k["qty"] >= keep.get(k["good"], 0) and w.trade.fill(c) is None:
                return
        surplus = [(w.res[g] - keep[g], g) for g in S.TRADE_GOODS if w.res[g] - keep[g] >= S.TRADE_LOT]
        short = [(keep[g] - w.res[g], g) for g in S.TRADE_GOODS if keep[g] - w.res[g] > 0]
        if short:
            _, g = max(short)
            c = min(partners, key=lambda c: c.buy_price(g))
            if w.res["crowns"] >= c.lot_buy(g) and w.trade.buy(c, g) is None:
                return
        if surplus:
            _, g = max(surplus)
            c = max(partners, key=lambda c: c.sell_price(g))
            w.trade.sell(c, g)

    def plan_lots(self, kind):
        """The planned spots for a kind of building, best first (see PLAN_ZONE in settings)."""
        w = self.w
        hx, hy = w.hall.x, w.hall.y
        HX, HY = S.PLAN_HALL
        st = S.STREET_HALF
        zone = S.PLAN_ZONE.get(kind)
        lots = []                                   # (priority, x, y)
        sw, sh = S.BUILDINGS[kind]["size"]
        x0 = HX + st + 8 + 23                       # first house column
        if zone == "homes":
            for i in range(14):
                for ri, dy in enumerate(S.HOME_ROWS):
                    if i == 0 and dy < 120:
                        continue                    # kept for the square
                    for k, (sx, sy) in enumerate(((1, -1), (-1, 1), (-1, -1), (1, 1))):
                        lots.append((i + 2.2 * ri + 0.01 * k, hx + sx * (x0 + i * S.HOME_STEP), hy + sy * dy))
        if zone == "square":
            near = st + sh / 2 + 6
            for k, (sx, sy) in enumerate(((1, -1), (-1, 1), (-1, -1), (1, 1))):
                lots.append((k, hx + sx * x0, hy + sy * near))
                lots.append((4 + k, hx + sx * x0, hy + sy * (near + sh + 6)))
        if zone in ("crafts", "square"):
            for k in range(10):
                for sx in (1, -1):
                    lots.append((10 + k, hx + sx * (st + 46), hy - (HY + 40 + 70 * k)))
        if zone == "fields":
            for k in range(10):
                for sx in (1, -1):
                    lots.append((k, hx + sx * (st + 48), hy + (HY + 38 + 66 * k)))
                    if k >= 4:                      # past the house rows the fields spread wider
                        lots.append((k + 0.5, hx + sx * (st + 48 + 92), hy + (HY + 38 + 66 * k)))
        if zone == "ring":
            r = w.radius * 0.8
            order = [0, 4, 2, 6, 1, 5, 3, 7]
            for j, a in enumerate(order + [o + 0.5 for o in order]):
                ang = math.pi / 8 + a * math.pi / 4
                lots.append((j, hx + math.cos(ang) * r, hy + math.sin(ang) * r))
        lots.sort()
        out = []
        for _, x, y in lots:
            if math.hypot(x - hx, y - hy) + max(sw, sh) / 2 > w.radius - 6:
                continue                            # keep the whole building inside the border
            if abs(x - hx) < st + sw / 2 or abs(y - hy) < st + sh / 2:
                continue                            # never on the main streets
            d = math.hypot(x - hx, y - hy)
            if d + max(sw, sh) / 2 > S.WALL_RING - 22 and d - max(sw, sh) / 2 < S.MOAT_RING + 22:
                continue                            # keep the ring for the town wall and its moat
            out.append((x, y))
        return out

    def in_ring(self, op):
        """Buildings and sites inside an outpost's ring (not the outpost itself)."""
        r = self.w.outpost_radius(op)
        return [b for b in self.w.buildings if b is not op and math.hypot(b.x - op.x, b.y - op.y) <= r]

    def ring_nodes(self, op, res):
        r = self.w.outpost_radius(op)
        return [n for n in self.w.nodes if n.alive and n.resource in res and self.w.node_open(n)
                and math.hypot(n.x - op.x, n.y - op.y) <= r]

    def outpost_wants(self):
        """What each finished outpost's ring needs: towers to hold it, a mine by its iron, a hut or two, a farm, a well."""
        w = self.w
        out = []
        for op in w.outposts():
            here = self.in_ring(op)
            kinds = [b.kind for b in here]
            if w.tier >= 1 and kinds.count("tower") < S.OUTPOST_TOWERS[1 if w.tier >= 3 else 0]:
                out.append(("tower", "guard the outpost", op))
            if w.tier >= 2 and "mine" not in kinds and self.ring_nodes(op, ("iron", "gold")):
                out.append(("mine", "dig at the outpost", op))
            if w.tier >= 2 and kinds.count("hut") < (1 if w.tier < 3 else 2):
                out.append(("hut", "homes at the outpost", op))
            if "farm" not in kinds and (self.food_days() < 4 or w.pop >= 25) and w.pop >= 20:
                out.append(("farm", "fields at the outpost", op))
            if w.tier >= 2 and "well" not in kinds and len(here) >= 3:
                out.append(("well", "water for the outpost", op))
        return out

    def ring_spot(self, kind, op, focus=None):
        """A free spot in an outpost's ring, as close to focus (or the outpost) as it gets."""
        w = self.w
        fx, fy = focus if focus else (op.x, op.y)
        R = w.outpost_radius(op)
        r0 = 30 if focus else 55
        for r in range(r0, int(R), 24):
            steps = max(8, int(2 * math.pi * r / 36))
            for i in range(steps):
                a = i * math.tau / steps
                x, y = fx + math.cos(a) * r, fy + math.sin(a) * r
                if kind == "tower" and not focus:
                    x, y = op.x + math.cos(a) * R * 0.7, op.y + math.sin(a) * R * 0.7
                if math.hypot(x - op.x, y - op.y) > R - 12:
                    continue
                if w.placement_error(kind, x, y) is None:
                    return x, y
            if kind == "tower" and not focus:
                break
        return None

    def outpost_target(self):
        """The richest patch of open iron, gold, clay or stone outside your land that an outpost could claim."""
        w = self.w
        far = [n for n in w.nodes if n.alive and w.node_open(n) and not getattr(n, "held", False) and n.resource in ("iron", "gold", "clay", "stone")
               and not w.in_zone(n.x, n.y) and w.outpost_reach(n.x, n.y) and not w.rivals.held_by(n.x, n.y, 320)]
        best, score = None, 0
        for n in far:
            sc = sum((3 if o.resource in ("iron", "gold") else 1) for o in far if math.hypot(n.x - o.x, n.y - o.y) < S.OUTPOST_RADIUS * 0.8)
            sc -= math.hypot(n.x - w.hall.x, n.y - w.hall.y) / 400
            if sc > score:
                best, score = n, sc
        return best if score >= 2 else None

    def find_spot(self, kind, op=None):
        """The first free planned lot; failing that, any free spot inside the border, then inside an outpost's ring.
        With op, a spot in that outpost's ring (a mine goes by its iron)."""
        w = self.w
        if kind == "spikes" and op is None:         # on the border, in front of the towers
            hx, hy = w.hall.x, w.hall.y
            for f in (0.92, 0.88, 0.96, 0.84):
                r = w.radius * f
                steps = int(2 * math.pi * r / 30)
                start = w.rng.random() * math.tau
                if w.tier >= S.WALLS_FROM_TIER and S.WALL_RING - 40 < r < S.MOAT_RING + 40:
                    continue                        # that's where the wall and moat go
                for i in range(steps):
                    a = start + i * math.tau / steps
                    x, y = hx + math.cos(a) * r, hy + math.sin(a) * r
                    if w.placement_error(kind, x, y) is None:
                        return x, y
            return None
        if op is not None:
            focus = None
            if kind == "mine":
                ores = self.ring_nodes(op, ("iron", "gold"))
                if ores:
                    n = min(ores, key=lambda o: math.hypot(o.x - op.x, o.y - op.y))
                    focus = (n.x, n.y)
            return self.ring_spot(kind, op, focus)
        spot = self.home_spot(kind)
        if spot is None and kind not in ("outpost", "tower"):
            for o in w.outposts():                  # the home land is full: use the outposts
                spot = self.ring_spot(kind, o)
                if spot:
                    break
        return spot

    def home_spot(self, kind):
        w = self.w
        if kind == "outpost":
            n = self.outpost_target()
            if n is None:
                return None
            for r in (50, 75, 100, 130):
                for i in range(12):
                    a = i * math.tau / 12
                    x, y = n.x + math.cos(a) * r, n.y + math.sin(a) * r
                    if w.placement_error(kind, x, y) is None:
                        return x, y
            return None
        for x, y in self.plan_lots(kind):
            if w.placement_error(kind, x, y) is None:
                return x, y
        hx, hy = w.hall.x, w.hall.y
        if kind == "tower":
            rings = [w.radius * f for f in (0.78, 0.7, 0.86, 0.62)]
        else:
            rings = list(range(95 + 10 * w.tier, int(w.radius) - 40, 26))
        for r in rings:
            steps = max(8, int(2 * math.pi * r / 40))
            start = w.rng.random() * math.tau
            for i in range(steps):
                a = start + i * math.tau / steps
                x, y = hx + math.cos(a) * r, hy + math.sin(a) * r
                sw, sh = S.BUILDINGS[kind]["size"]
                if abs(x - hx) < S.STREET_HALF + sw / 2 or abs(y - hy) < S.STREET_HALF + sh / 2:
                    continue                    # keep the main streets clear
                if w.placement_error(kind, x, y) is None:
                    return x, y
        return None
