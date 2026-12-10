"""Neighbouring communities and the crown, a currency they all accept.

Each neighbour has a size, a direction, a relationship with you and a demand for each good: they pay
more for what they lack. Selling a lot floods their market a little (lower price next time), buying
drains it (higher price); demand recovers each dawn. Every trade improves relations, and better
relations mean better prices. Caravans from a neighbour visit by day and wait at your hall; a
finished Market lets you trade with any neighbour at any time.

Relations are also a building block for later (alliances, tribute, calls for aid).
"""
import math

from . import settings as S


class Community:
    def __init__(self, rng, name, angle):
        self.name = name
        self.angle = angle                       # direction from your hall (caravans come from here)
        self.size = rng.randint(20, 70)
        self.relation = rng.randint(25, 50)      # 0..100
        # what they lack (>1, pay more) or have plenty of (<1, pay less)
        self.home = {g: round(rng.uniform(0.6, 1.5), 2) for g in S.TRADE_GOODS}
        self.demand = dict(self.home)
        self.traded = 0                          # crowns of business done with you
        self.last_trade = 0                      # day of the last deal
        self.contract = None                     # standing order: dict(good, qty, reward, due)
        # what they have on the shelf: more of what they have plenty of, scaled by their size
        self.cap = {g: max(S.TRADE_LOT, int(self.size * S.STOCK_PER_SIZE * (1.7 - self.home[g]))) for g in S.TRADE_GOODS}
        self.stock = dict(self.cap)

    def standing(self):
        name = S.STANDINGS[0][1]
        for lo, n in S.STANDINGS:
            if self.relation >= lo:
                name = n
        return name

    def price_factor(self):
        """Relations shift prices by up to 10% either way."""
        return 0.9 + 0.2 * self.relation / 100

    def merchants(self):
        w = getattr(self, "world", None)
        return w.merchant_mult if w is not None else 0.0

    def sell_price(self, good):
        """Crowns they pay you per unit."""
        return S.BASE_PRICE[good] * self.demand[good] * self.price_factor() * (1 + self.merchants())

    def buy_price(self, good):
        """Crowns you pay them per unit."""
        return S.BASE_PRICE[good] * self.demand[good] * S.BUY_MARKUP * (2.0 - self.price_factor()) * (1 - self.merchants())

    def lot_sell(self, good):
        return max(1, round(self.sell_price(good) * S.TRADE_LOT))

    def lot_buy(self, good):
        return max(1, round(self.buy_price(good) * S.TRADE_LOT))


class Caravan:
    def __init__(self, community, x, y):
        self.community = community
        self.x, self.y = x, y
        self.stay = S.CARAVAN_STAY
        self.state = "arriving"                  # arriving | trading | leaving


class Trade:
    def __init__(self, world):
        self.w = world
        rng = world.rng
        names = list(S.NEIGHBOUR_NAMES)
        rng.shuffle(names)
        base = rng.random() * math.tau
        self.communities = [Community(rng, names[i], base + i * math.tau / S.NEIGHBOUR_COUNT + rng.uniform(-0.4, 0.4))
                            for i in range(S.NEIGHBOUR_COUNT)]
        for c in self.communities:
            c.world = world
        self.caravan = None
        self.caravan_at = None                   # time of day the next caravan arrives
        self.ledger = []                         # (time, text), not shown in the UI

    # ------------------------------------------------------------ availability
    @property
    def has_market(self):
        return self.w.count("market") > 0

    def partners(self):
        """Communities you can trade with right now."""
        if self.has_market:
            return list(self.communities)
        if self.caravan and self.caravan.state == "trading":
            return [self.caravan.community]
        return []

    # ------------------------------------------------------------ trading
    def sell(self, c, good):
        w = self.w
        if c not in self.partners():
            return "No one to trade with"
        n = min(S.TRADE_LOT, int(w.res[good]))
        if n <= 0:
            return f"No {good} to sell"
        crowns = max(1, round(c.sell_price(good) * n))
        w.res[good] -= n
        w.res["crowns"] += crowns
        c.stock[good] = min(c.cap[good] * 2, c.stock[good] + n)
        c.demand[good] *= 1 - S.SATURATION
        self._done(c, crowns, f"sold {n} {good} to {c.name} for {crowns} crowns")
        return None

    def buy(self, c, good):
        w = self.w
        if c not in self.partners():
            return "No one to trade with"
        crowns = c.lot_buy(good)
        if c.stock[good] < S.TRADE_LOT:
            return f"{c.name} has no {good} to spare"
        if w.res["crowns"] < crowns:
            return "Not enough crowns"
        w.res["crowns"] -= crowns
        w.res[good] += S.TRADE_LOT
        c.stock[good] -= S.TRADE_LOT
        c.demand[good] *= 1 + S.SATURATION
        self._done(c, crowns, f"bought {S.TRADE_LOT} {good} from {c.name} for {crowns} crowns")
        return None

    # ------------------------------------------------------------ standing orders
    def contract_error(self, c):
        k = c.contract
        if k is None:
            return "No order"
        if c not in self.partners():
            return "No one to trade with"
        if self.w.res[k["good"]] < k["qty"]:
            return f"Needs {k['qty']} {k['good']}"
        return None

    def fill(self, c):
        """Hand over a neighbour's standing order: crowns now, warmer relations, sometimes a settler too."""
        err = self.contract_error(c)
        if err:
            return err
        w, k = self.w, c.contract
        w.res[k["good"]] -= k["qty"]
        w.res["crowns"] += k["reward"]
        c.relation = min(100, c.relation + S.CONTRACT_REL)
        c.last_trade = w.day
        c.contract = None
        c.stock[k["good"]] = min(c.cap[k["good"]] * 2, c.stock[k["good"]] + k["qty"])
        w.stats["orders"] = w.stats.get("orders", 0) + 1
        w.say(f"{c.name}'s order is filled: +{k['reward']} crowns.", "good")
        self.ledger.append((w.time, f"filled {c.name}'s order of {k['qty']} {k['good']} for {k['reward']} crowns"))
        return None

    def new_contract(self, c):
        w = self.w
        goods = [g for g in S.CONTRACT_GOODS if c.home[g] >= 1.0]      # they ask for what they lack
        g = w.rng.choice(goods or list(S.CONTRACT_GOODS))
        qty = max(10, int(round(c.size * w.rng.uniform(0.3, 0.7) / 5.0) * 5))
        if S.BASE_PRICE[g] >= 8:
            qty = max(5, qty // 4)                  # tools, arms: a few at a time
        reward = max(10, round(S.BASE_PRICE[g] * qty * w.rng.uniform(*S.CONTRACT_MARGIN) * c.price_factor()))
        c.contract = dict(good=g, qty=qty, reward=reward, due=w.day + S.CONTRACT_DAYS)
        w.say(f"{c.name} wants {qty} {g} within {S.CONTRACT_DAYS} days for {reward} crowns.", "info")

    def _done(self, c, crowns, text):
        c.traded += crowns
        c.last_trade = self.w.day
        c.relation = min(100, c.relation + 1)
        self.ledger.append((self.w.time, text))
        del self.ledger[:-60]

    # ------------------------------------------------------------ time
    def dawn(self):
        w = self.w
        for c in self.communities:
            for g in S.TRADE_GOODS:
                c.demand[g] += (c.home[g] - c.demand[g]) * S.DEMAND_RECOVERY
                c.stock[g] += int(round((c.cap[g] - c.stock[g]) * S.STOCK_REFILL)) if c.stock[g] < c.cap[g] else 0
            if w.day - c.last_trade > S.NEGLECT_DAYS and c.relation > S.NEGLECT_FLOOR:
                c.relation -= S.NEGLECT_LOSS               # friends you ignore drift away
            k = c.contract
            if k and w.day > k["due"]:
                c.contract = None
                c.relation = max(0, c.relation - S.CONTRACT_REL // 2)
                w.say(f"{c.name}'s order for {k['qty']} {k['good']} lapsed.", "bad")
            elif k is None and w.tier >= 1 and w.rng.random() < S.CONTRACT_CHANCE:
                self.new_contract(c)
        # warm neighbours send caravans more often
        warmth = sum(c.relation for c in self.communities) / (100.0 * len(self.communities))
        chance = min(0.95, S.CARAVAN_CHANCE + 0.3 * warmth)
        if w.day >= 2 and w.rng.random() < chance:
            self.caravan_at = w.rng.uniform(10, S.DAY_LEN * 0.5)
        else:
            self.caravan_at = None

    def update(self, dt):
        w = self.w
        if self.caravan_at is not None and w.phase == "day" and w.phase_t >= self.caravan_at:
            self.caravan_at = None
            c = w.rng.choice(self.communities)
            r = w.radius + 300
            self.caravan = Caravan(c, w.hall.x + math.cos(c.angle) * r, w.hall.y + math.sin(c.angle) * r)
            self.caravan.x = max(30, min(S.WORLD_W - 30, self.caravan.x))
            self.caravan.y = max(30, min(S.WORLD_H - 30, self.caravan.y))
            w.say(f"A caravan from {c.name} is on its way. Trade with crowns (T).", "good")
        cv = self.caravan
        if cv is None:
            return
        hall = w.hall
        spot = (hall.x + math.cos(cv.community.angle) * (hall.w / 2 + 50),
                hall.y + math.sin(cv.community.angle) * (hall.h / 2 + 50))
        if cv.state == "arriving":
            if w.move(cv, *spot, 70, dt):
                cv.state = "trading"
                c = cv.community
                n = 2 if c.relation >= S.ALLIED_RELATION else (1 if c.relation >= S.TRADER_RELATION else 0)
                n = min(n, max(0, w.housing - w.pop))
                for _ in range(n):                       # friends send people to settle
                    w.add_settler(spot[0], spot[1])
                if n:
                    w.say(f"{c.name} ({c.standing()}) sends {n} settler{'s' if n > 1 else ''} with the caravan.", "good")
        elif cv.state == "trading":
            cv.stay -= dt
            if cv.stay <= 0 or w.phase == "night" or w.nearest_enemy(cv.x, cv.y, 200):
                cv.state = "leaving"
                w.say(f"The {cv.community.name} caravan moves on.", "info")
        else:
            a = cv.community.angle
            if w.move(cv, hall.x + math.cos(a) * 1600, hall.y + math.sin(a) * 1600, 90, dt) or \
                    not (0 < cv.x < S.WORLD_W and 0 < cv.y < S.WORLD_H):
                self.caravan = None
