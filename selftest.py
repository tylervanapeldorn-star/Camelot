"""Headless balance check: the colony runs itself and we print how it went.
Usage: python selftest.py [seconds] [seed] [--manual] [--no-tech]
By default the built-in steward manages jobs and building (only the hall upgrade is pressed here).
--manual turns the steward off and uses the scripted bot below instead.
Unless --no-tech, the first tech that can be started is researched whenever nothing is."""
import sys
from camelot import settings as S
from camelot.sim import World

def bot(w):
    # keep a sensible job mix that adds up to the population, fighters first
    pop = w.adults
    left = pop
    def give(job, n):
        nonlocal left
        n = max(0, min(n, left, w.job_cap(job)))
        w.quota[job] = n
        left -= n
    give("guard", pop // 4)
    give("archer", pop // 6)
    give("smith", 2)
    give("healer", 1)
    give("builder", max(1, pop // 7))
    give("farmer", min(2 * w.count("farm"), pop // 4))
    give("hunter", pop // 8)
    give("mason", pop // 6)
    give("woodcutter", left)
    cx, cy = w.hall.x, w.hall.y
    import math
    n = len(w.buildings)
    def spot(i, r):
        a = i * 2.4
        return cx + math.cos(a) * r, cy + math.sin(a) * r
    want = []
    count = lambda k: w.count(k, sites=True)
    if w.pop >= w.housing - 1 and count("hut") == w.count("hut"):
        want.append("hut")
    if count("farm") < max(1, w.pop // 4):
        want.append("farm")
    if w.tier >= 1 and count("tower") < 2 + 2 * w.tier:
        want.append("tower")
    if w.tier >= 1 and count("tavern") < 2:
        want.append("tavern")
    if w.tier >= 1 and count("storehouse") < 1:
        want.append("storehouse")
    if w.tier >= 2 and count("barracks") < 1:
        want.append("barracks")
    if w.tier >= 2 and count("market") < 1:
        want.append("market")
    if w.pop >= 3 and count("lodge") < 1:
        want.append("lodge")
    if w.tier >= 1 and count("range") < 1 + w.tier // 2:
        want.append("range")
    if w.tier >= 2 and count("forge") < 1:
        want.append("forge")
    if w.tier >= 3 and count("chapel") < 1:
        want.append("chapel")
    for k in want:
        for i in range(60):
            x, y = spot(n * 7 + i, 90 + (i % 10) * 18 + 20 * w.tier)
            if not w.placement_error(k, x, y):
                w.build(k, x, y)
                break
    if not w.upgrade_error():
        w.upgrade()
    # leader helps gather when idle
    return (0, 0)

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    manual = "--manual" in sys.argv
    secs = float(args[0]) if len(args) > 0 else 1500
    seed = int(args[1]) if len(args) > 1 else 1
    w = World(seed)
    if manual:
        w.steward.auto_jobs = w.steward.auto_build = False
    dt = 1 / 30
    t = 0
    nxt = 0
    while t < secs and w.state == "playing":
        if t >= nxt:
            if manual:
                bot(w)
            elif not w.upgrade_error():
                w.upgrade()
            if "--no-tech" not in sys.argv and not w.tech.current:
                tid = next((t for t in S.TECHS if w.tech.error(t) is None), None)
                if tid:
                    w.tech.start(tid)
            nxt += 2
        # leader auto-gather near hall: teleport-free simple behaviour (stand still, fight)
        w.update(dt, (0, 0), False)
        t += dt
        if int(t) % 120 == 0 and abs(t - round(t)) < dt:
            print(f"t={int(t):5d} day={w.day:2d} {S.TIERS[w.tier]['name']:10s} pop={w.pop:2d}/{w.housing:2d} "
                  f"res={w.res} enemies={len(w.enemies)} hallhp={int(w.hall.hp)}")
    lv = sorted(((k[1], k[0], s.name, j) for s in w.settlers for j, k in s.skills.items()), reverse=True)
    print("skills: top", [f"{n} {j} lvl{l}{'*' * st}" for st, l, n, j in lv[:6]],
          "masters", sum(1 for x in lv if x[0] or x[1] >= S.SKILL_MAX), "stars", sum(x[0] for x in lv))
    from collections import Counter
    print("walls:", dict(Counter(b.kind for b in w.buildings if b.is_wall and b.built)))
    print("RESULT:", w.state, "day", w.day, "tier", S.TIERS[w.tier]["name"], "stats", w.stats,
          "techs", len(w.tech.done))

if __name__ == "__main__":
    main()
