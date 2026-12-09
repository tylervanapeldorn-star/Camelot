"""Tech tree: research one improvement at a time. Pay up front, then it takes game time.

The effects themselves live in World (see the "tech effects" helpers in sim.py), which asks
`world.has(tech_id)` wherever a number changes.
"""
from . import settings as S


class Tech:
    def __init__(self, world):
        self.w = world
        self.done = set()
        self.current = None     # tech id being researched
        self.t = 0.0

    def has(self, tid):
        return tid in self.done

    def error(self, tid):
        """Why this tech can't be started now, or None."""
        t, w = S.TECHS[tid], self.w
        if tid in self.done:
            return "Already known"
        if self.current == tid:
            return "Being researched"
        if self.current:
            return "Already researching " + S.TECHS[self.current]["name"]
        if t["tier"] > w.tier:
            return "Needs " + S.TIERS[t["tier"]]["name"]
        missing = [r for r in t["req"] if r not in self.done]
        if missing:
            return "Needs " + " and ".join(S.TECHS[r]["name"] for r in missing)
        if not w.can_afford(t["cost"]):
            return "Not enough resources"
        return None

    def start(self, tid):
        err = self.error(tid)
        if err:
            return err
        self.w.pay(S.TECHS[tid]["cost"])
        self.current, self.t = tid, 0.0
        self.w.say(f"Your people begin work on {S.TECHS[tid]['name']}.", "info")
        return None

    def cancel(self):
        if not self.current:
            return
        t = S.TECHS[self.current]
        for k, v in t["cost"].items():
            self.w.res[k] += v
        self.w.say(f"{t['name']} abandoned (refunded).", "info")
        self.current, self.t = None, 0.0

    @property
    def frac(self):
        return min(1.0, self.t / S.TECHS[self.current]["time"]) if self.current else 0.0

    def update(self, dt):
        if not self.current:
            return
        self.t += dt * self.w.research_mult
        if self.t >= S.TECHS[self.current]["time"]:
            tid = self.current
            self.current, self.t = None, 0.0
            self.done.add(tid)
            self.w.on_tech(tid)
            self.w.say(f"Research complete: {S.TECHS[tid]['name']}!", "good")
