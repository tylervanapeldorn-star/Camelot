"""Camelot - prototype. Run: python main.py   (needs: pip install pygame-ce)"""
import math
import sys

import pygame

from camelot import settings as S
from camelot.sim import World, dist

PANEL_X = S.SCREEN_W - S.SIDE_PANEL
VIEW_W, VIEW_H = PANEL_X, S.SCREEN_H - S.TOP_BAR - S.BOTTOM_BAR

COL = dict(grass=(74, 110, 62), grass2=(68, 103, 57), ui=(30, 28, 34), ui2=(46, 42, 52), text=(235, 230, 215),
           dim=(160, 155, 145), good=(120, 210, 120), bad=(230, 100, 90), gold=(240, 205, 80))
RES_COL = dict(wood=(170, 120, 70), stone=(170, 170, 185), food=(220, 190, 80), gold=(240, 205, 80),
               crowns=(200, 215, 235), clay=(185, 105, 70), iron=(120, 130, 150), herbs=(110, 190, 100),
               planks=(200, 160, 100), bricks=(180, 80, 60), tools=(150, 160, 175), wool=(235, 235, 220), cloth=(170, 140, 210), ale=(200, 150, 50),
               weapons=(200, 205, 215), bows=(160, 120, 70), armor=(120, 130, 150))
RES_OPEN = dict(clay=1, iron=2)   # settlement tier when a resource shows in the top bar (or once you have some)
TRADE_RECT = pygame.Rect(170, 40, 560, 600)
ECON_RECT = pygame.Rect(120, 44, 660, 610)
PICK_RECT = pygame.Rect(8, S.TOP_BAR + 22, 290, 140)
TECH_RECT = pygame.Rect(8, 40, 1264, 672)
BRANCH_COL = [(150, 110, 60), (150, 160, 60), (170, 70, 60), (90, 110, 170), (150, 90, 160)]
TRAIT_WORDS = dict(bravery=("brave", "timid"), diligence=("hard-working", "lazy"), sociability=("outgoing", "shy"),
                   temper=("hot-headed", "calm"), loyalty=("loyal", "fickle"), curiosity=("curious", "set in their ways"))
DOING = dict(woodcutter="Cutting wood", builder="Building", mason="Quarrying", miner="Mining", farmer="Working the fields",
             guard="On guard", hunter="Hunting", scout="Scouting the wilds", baker="Baking bread", innkeeper="Running the tavern",
             merchant="Haggling at the market", scholar="Studying", smith="Forging weapons", archer="Watching for raiders",
             healer="Tending the sick", idle="Wandering, looking for work", bowyer="Making bows",
             bladesmith="Forging weapons", armorer="Making armor")


def person_doing(w, s):
    if s.asleep:
        return "Asleep at home"
    if s.hidden:
        return "Sheltering in the hall"
    if s.on_break:
        where = s.on_break[3]
        return f"On a break at the {S.BUILDINGS[where]['name'].lower() if where in S.BUILDINGS else where}"
    if s.loot:
        return "Bringing a find home"
    if s.carry:
        return f"Carrying {s.carry} {s.carry_res} home"
    if s.job in ("guard", "archer") and getattr(s, "falling_back", False):
        return "Falling back to the hall to mend"
    if s.job in ("guard", "archer") and w.war is not None:
        m = getattr(w, "muster", None)
        return f"Mustering to march on {w.war.name}" if m and not m["go"] else f"Marching on {w.war.name}"
    if s.job == "builder" and s.target is not None and hasattr(s.target, "built"):
        return f"Building the {S.BUILDINGS[s.target.kind]['name'].lower()}"
    return DOING.get(s.job, "Busy")


def skill_str(k):
    """'level 4', or 'level 10 (master)', or 'level 2, 1 star'."""
    if not k:
        return "level 1"
    return f"level {k[0]}" + (" (master)" if k[0] >= S.SKILL_MAX else "") + (f", {k[1]} star{'s' if k[1] > 1 else ''}" if k[1] else "")


JOB_LABEL = dict(woodcutter="Woodcutters", builder="Builders", mason="Masons", miner="Miners", farmer="Farmers", guard="Guards",
                 hunter="Hunters", scout="Scouts", baker="Bakers", innkeeper="Innkeepers",
                 merchant="Merchants", scholar="Scholars", smith="Smiths", archer="Archers", healer="Healers",
                 sawyer="Sawyers", shepherd="Shepherds", brickmaker="Brickmakers", weaver="Weavers", brewer="Brewers", toolmaker="Toolmakers",
                 bowyer="Bowyers", bladesmith="Bladesmiths", armorer="Armorers")
JOB_TIP = dict(woodcutter="Cut trees for wood", builder="Build sites, repair damage, else cut wood",
               mason="Quarry rocks for stone (and dig clay from Township)",
               miner="Dig iron, and gold from veins at Town. Needs a Mine (3 each)", farmer="Work farms (2 each), else pick berries",
               hunter="Hunt past the border for food. Needs a Hunting Lodge (2 each)",
               scout="Explore the wilds and bring home supplies and lost people. Needs a Scout Camp (2 each)",
               baker="Bake bread: each cuts the food eaten at dawn by 8%. Needs a Bakery (2 each)",
               innkeeper="Run the tavern: +2 cozy, and breaks there cheer people more. Needs a Tavern (1 each)",
               merchant="Haggle: 5% better trade prices and +2 gold at dawn. Needs a Market (1 each)",
               scholar="Study: research 30% faster each. Needs a School (2 each)",
               smith="+15% damage to guards, archers, towers. Needs a Forge (2 each)",
               guard="Fight raiders up close", archer="Shoot raiders from range. Needs an Archery Range (3 each)",
               healer="Mend wounded settlers and you. Needs a Chapel (2 each)",
               sawyer="Saw 3 wood into 2 planks. Needs a Sawmill (2 each)", shepherd="Keep sheep for wool. Needs a Pasture (2 each)",
               brickmaker="Fire 2 clay and 1 wood into 2 bricks. Needs a Brickworks (2 each)",
               weaver="Weave 2 wool into 1 cloth. Needs a Weavery (2 each)",
               brewer="Brew 3 food into 2 ale, only with food to spare. Needs a Brewery (2 each)",
               toolmaker="Make tools from 1 iron and 1 plank. Needs a Workshop (2 each)",
               bowyer="Make bows for archers from 2 planks and 1 wool. Needs a Fletcher (2 each)",
               bladesmith="Forge weapons for guards from 2 iron and 1 plank. Needs a Weaponsmith (2 each)",
               armorer="Make armor for guards and archers from 2 iron and 1 cloth. Needs an Armorsmith (2 each)")
SPEEDS = [1, 2, 4, 8]
# the Build menu: buildings sorted into groups, opened from the Build button at the bottom
BUILD_GROUPS = [("Homes & town", ["hut", "tavern", "market", "school", "chapel", "garden", "well", "statue", "palace"]),
                ("Food", ["farm", "lodge", "bakery", "pasture", "brewery"]),
                ("Industry", ["storehouse", "mine", "sawmill", "brickworks", "weavery", "workshop", "scoutcamp", "outpost"]),
                ("Military", ["palisade", "stonewall", "gate", "moat", "drawbridge", "spikes", "tower", "belltower", "catapult", "barracks", "range", "forge", "fletchery",
                              "weaponsmith", "armorsmith"])]
for _k in S.BUILDINGS:                    # anything new lands in Industry
    if not any(_k in g[1] for g in BUILD_GROUPS):
        BUILD_GROUPS[2][1].append(_k)
BMENU_COLS, BMENU_BW, BMENU_BH = 3, 190, 46


def build_menu_rect():
    rows = -(-max(len(g[1]) for g in BUILD_GROUPS) // BMENU_COLS)
    h = 44 + rows * (BMENU_BH + 6) + 28
    return pygame.Rect(8, S.SCREEN_H - S.BOTTOM_BAR - h - 4, 600, h)


def dist2(ax, ay, bx, by):
    return (ax - bx) ** 2 + (ay - by) ** 2
ZOOM_MIN, ZOOM_MAX = 0.5, 2.0


class Game:
    def __init__(self, headless=False):
        pygame.init()
        flags = 0 if headless else pygame.RESIZABLE
        self.window = pygame.display.set_mode((S.SCREEN_W, S.SCREEN_H), flags)
        pygame.display.set_caption("Camelot - prototype")
        self.screen = pygame.Surface((S.SCREEN_W, S.SCREEN_H))
        self.clock = pygame.time.Clock()
        self.f = pygame.font.SysFont("dejavusans,arial", 15)
        self.fs = pygame.font.SysFont("dejavusans,arial", 12)
        self.fb = pygame.font.SysFont("dejavusans,arial", 22, bold=True)
        self.fh = pygame.font.SysFont("dejavusans,arial", 44, bold=True)
        self.new_game()

    def new_game(self):
        self.w = World()
        self.cam = [self.w.hall.x - VIEW_W / 2, self.w.hall.y - VIEW_H / 2]
        self.sel = None          # selected building kind
        self.pick = None         # placed building clicked on (upgrade card)
        self.person = None       # settler clicked on (person card)
        self.camp = None         # rival camp clicked on (camp card)
        self.camp_rect = None
        self.follow = False      # camera follows that person
        self.watch_hero = False  # camera follows the hero while he runs himself
        self.person_rect = None
        self.person_tab = "about"   # person card tab: about | family
        self.hero_card = False      # the hero's own card
        self.hero_tab = "about"     # hero card tab: about | skills
        self.hero_rect = None
        self.speed_i = 0
        self.zoom = 1.0
        self.ws = None           # off-screen surface the world is drawn on, scaled for zoom
        self.paused = False
        self.help = True
        self.trading = False     # trade window open
        self.econ = False        # economy window open
        self.trade_i = 0         # which neighbour the window shows
        self.teching = False     # tech tree open (pauses the game)
        self.msg = ("", 0)
        self.painting = False
        self.buttons = []        # (rect, callback, tooltip)
        self.build_bar_rects = {}

    # ---------------------------------------------------------------- coords
    # world -> position on the off-screen world surface (before zoom scaling)
    def to_screen(self, x, y):
        return int(x - self.cam[0]), int(y - self.cam[1])

    # window position -> world
    def to_world(self, sx, sy):
        return sx / self.zoom + self.cam[0], (sy - S.TOP_BAR) / self.zoom + self.cam[1]

    @property
    def view_size(self):
        """How much of the world fits in the view at this zoom."""
        return VIEW_W / self.zoom, VIEW_H / self.zoom

    def set_zoom(self, z):
        old_w, old_h = self.view_size
        self.zoom = max(ZOOM_MIN, min(ZOOM_MAX, z))
        new_w, new_h = self.view_size
        # keep the centre of the view in place
        self.cam[0] += (old_w - new_w) / 2
        self.cam[1] += (old_h - new_h) / 2

    def quota_click(self, job, delta):
        if self.w.steward.auto_jobs:
            self.flash("Auto jobs off: you set the jobs now (J to turn back on)")
        self.w.set_quota(job, delta)

    def set_speed(self, i):
        self.speed_i = i
        self.paused = False

    def flash(self, text):
        self.msg = (text, 2.2)

    # ---------------------------------------------------------------- input
    def mouse_pos(self):
        mx, my = pygame.mouse.get_pos()
        ww, wh = self.window.get_size()
        return int(mx * S.SCREEN_W / ww), int(my * S.SCREEN_H / wh)

    def in_view(self, sx, sy):
        return sx < PANEL_X and S.TOP_BAR <= sy < S.SCREEN_H - S.BOTTOM_BAR

    def try_place(self, sx, sy):
        wx, wy = self.to_world(sx, sy)
        err = self.w.build(self.sel, wx, wy)
        if err:
            self.flash(err)
        return err is None

    def upgrade_pick(self):
        b = self.pick
        if not b:
            self.flash("Click a building, then press Y to upgrade it")
            return
        err = self.w.upgrade_building(b)
        self.flash(err or f"{S.BUILDINGS[b.kind]['name']} is now level {b.level}")

    def handle_event(self, ev):
        w = self.w
        if ev.type == pygame.KEYDOWN:
            if ev.key == pygame.K_ESCAPE:
                self.build_open = False
                self.sel = None
                self.pick = None
                self.person = None
                self.hero_card = False
                self.camp = None
                self.follow = False
                self.trading = False
                self.teching = False
                self.econ = False
            elif ev.key == pygame.K_e and not self.teching:
                self.econ = not self.econ
                self.trading = False
            elif ev.key == pygame.K_k:
                self.teching = not self.teching
                self.trading = False
            elif self.teching and ev.key not in (pygame.K_p, pygame.K_SPACE, pygame.K_h):
                return
            elif ev.key == pygame.K_t:
                if w.trade.partners():
                    self.trading = not self.trading
                    self.econ = False
                else:
                    self.trading = False
                    self.flash("No one to trade with: wait for a caravan or build a Market")
            elif ev.key == pygame.K_x:
                self.flash(w.leader_home() or "You return to the hall")
            elif ev.key in (pygame.K_RETURN, pygame.K_KP_ENTER):
                self.toggle_hero()
            elif ev.key in (pygame.K_p, pygame.K_SPACE):
                self.paused = not self.paused
            elif ev.key == pygame.K_TAB:
                self.speed_i = (self.speed_i + 1) % len(SPEEDS)
            elif ev.key in (pygame.K_EQUALS, pygame.K_PLUS, pygame.K_KP_PLUS):
                self.set_zoom(self.zoom * 1.25)
            elif ev.key in (pygame.K_MINUS, pygame.K_KP_MINUS):
                self.set_zoom(self.zoom / 1.25)
            elif ev.key == pygame.K_h:
                self.help = not self.help
            elif ev.key == pygame.K_j:
                w.steward.auto_jobs = not w.steward.auto_jobs
                self.flash("Auto jobs " + ("on" if w.steward.auto_jobs else "off"))
            elif ev.key == pygame.K_g:
                w.steward.auto_build = not w.steward.auto_build
                self.flash("Auto build " + ("on" if w.steward.auto_build else "off"))
            elif ev.key == pygame.K_u:
                err = w.upgrade()
                if err:
                    self.flash(err)
            elif ev.key == pygame.K_y:
                self.upgrade_pick()
            elif ev.key == pygame.K_r and w.state != "playing":
                self.new_game()
            elif ev.unicode:
                for k, spec in S.BUILDINGS.items():
                    if spec["key"] and spec["key"].lower() == ev.unicode.lower():
                        self.sel = None if self.sel == k else k
        elif ev.type == pygame.MOUSEBUTTONDOWN:
            mx, my = self.mouse_pos()
            if ev.button == 1:
                for rect, cb, _ in self.buttons:
                    if rect.collidepoint(mx, my):
                        cb()
                        return
                if self.teching:
                    return
                if getattr(self, "build_open", False):
                    if build_menu_rect().collidepoint(mx, my):
                        return
                    self.build_open = False          # a click outside closes it
                if self.econ and ECON_RECT.collidepoint(mx, my):
                    return
                if self.trading and TRADE_RECT.collidepoint(mx, my):
                    return
                if self.sel and self.in_view(mx, my):
                    self.try_place(mx, my)
                    self.painting = bool(S.BUILDINGS[self.sel].get("wall"))
                elif self.pick and PICK_RECT.collidepoint(mx, my):
                    return
                elif self.person and self.person_rect and self.person_rect.collidepoint(mx, my):
                    return
                elif self.hero_card and self.hero_rect and self.hero_rect.collidepoint(mx, my):
                    return
                elif self.camp and self.camp_rect and self.camp_rect.collidepoint(mx, my):
                    return
                elif self.in_view(mx, my):
                    self.camp = w.rivals.at(*self.to_world(mx, my), 14)
                    if self.camp:
                        self.person, self.pick, self.follow, self.hero_card = None, None, False, False
                        return
                    wx, wy = self.to_world(mx, my)
                    L = w.leader
                    if L.alive and dist2(L.x, L.y, wx, wy) < 256 / self.zoom:
                        self.open_hero()
                        return
                    s = self.settler_at(wx, wy)
                    if s:
                        self.follow = self.follow and self.person is s
                        self.person, self.pick, self.hero_card = s, None, False
                        return
                    self.person, self.follow, self.hero_card = None, False, False
                    b = w.building_at(*self.to_world(mx, my))
                    self.pick = b if b and b is not w.hall else None
            elif ev.button == 3:
                if self.teching:
                    cur = w.tech.current
                    if cur and self.tech_box(cur).collidepoint(mx, my):
                        w.tech.cancel()
                        self.flash("Research cancelled (refunded)")
                    return
                if self.sel:
                    self.sel = None
                elif self.in_view(mx, my):
                    b = w.building_at(*self.to_world(mx, my))
                    if b and b is not w.hall:
                        if b is self.pick:
                            self.pick = None
                        was_site = not b.built
                        w.demolish(b)
                        self.flash("Site cancelled (full refund)" if was_site else "Demolished (half refunded)")
        elif ev.type == pygame.MOUSEWHEEL:
            self.set_zoom(self.zoom * (1.12 ** ev.y))
        elif ev.type == pygame.MOUSEBUTTONUP and ev.button == 1:
            self.painting = False

    # ---------------------------------------------------------------- update
    def update(self, dt):
        keys = pygame.key.get_pressed()
        mv = (keys[pygame.K_d] - keys[pygame.K_a] + keys[pygame.K_RIGHT] - keys[pygame.K_LEFT],
              keys[pygame.K_s] - keys[pygame.K_w] + keys[pygame.K_DOWN] - keys[pygame.K_UP])
        act = not (mv[0] or mv[1])          # standing still next to a tree, rock, berry bush or site: work it
        if self.painting and self.sel:
            mx, my = self.mouse_pos()
            if self.in_view(mx, my) and pygame.mouse.get_pressed()[0]:
                wx, wy = self.to_world(mx, my)
                self.w.build(self.sel, wx, wy)   # silently skip invalid cells while dragging
        if not self.paused and not self.help and not self.teching:
            for _ in range(SPEEDS[self.speed_i]):
                self.w.update(dt, mv, act)
            if self.w.alert:
                if self.speed_i > 0:
                    self.speed_i = 0
                    self.flash(self.w.alert + " Speed set to x1")
                self.w.alert = None
        vw, vh = self.view_size
        if self.w.hero_auto and not (self.follow and self.person) and not self.watch_hero:
            self.cam[0] += mv[0] * 700 / self.zoom * dt      # the hero runs himself: WASD looks around
            self.cam[1] += mv[1] * 700 / self.zoom * dt
        else:
            who = self.person if (self.follow and self.person) else self.w.leader
            tx, ty = who.x - vw / 2, who.y - vh / 2
            self.cam[0] += (tx - self.cam[0]) * min(1, dt * 6)
            self.cam[1] += (ty - self.cam[1]) * min(1, dt * 6)
        self.cam[0] = max(0, min(S.WORLD_W - vw, self.cam[0]))
        self.cam[1] = max(0, min(S.WORLD_H - vh, self.cam[1]))
        t, left = self.msg
        self.msg = (t, max(0, left - dt))

    # ---------------------------------------------------------------- drawing
    def text(self, s, pos, font=None, color=None, center=False):
        img = (font or self.f).render(s, True, color or COL["text"])
        r = img.get_rect()
        if center:
            r.center = pos
        else:
            r.topleft = pos
        self.screen.blit(img, r)
        return r

    def draw_world(self):
        # draw the world at 1:1 on an off-screen surface sized to what the zoom shows, then scale it into the view
        vw, vh = (int(math.ceil(v)) for v in self.view_size)
        if self.ws is None or self.ws.get_size() != (vw, vh):
            self.ws = pygame.Surface((vw, vh))
        real = self.screen
        self.screen = self.ws
        try:
            self._draw_world(vw, vh)
        finally:
            self.screen = real
        if (vw, vh) == (VIEW_W, VIEW_H):
            real.blit(self.ws, (0, S.TOP_BAR))
        else:
            real.blit(pygame.transform.smoothscale(self.ws, (VIEW_W, VIEW_H)), (0, S.TOP_BAR))

    def _draw_world(self, VW, VH):
        w, scr = self.w, self.screen
        view = pygame.Rect(0, 0, VW, VH)
        scr.fill(COL["grass"], view)
        g = 120
        x0 = -int(self.cam[0]) % g
        y0 = -int(self.cam[1]) % g
        for gx in range(x0 - g, VW, g):
            for gy in range(y0 - g, VH, g):
                if ((gx + int(self.cam[0])) // g + (gy + int(self.cam[1])) // g) % 2 == 0:
                    pygame.draw.rect(scr, COL["grass2"], (gx, gy, g, g))
        hx, hy = self.to_screen(w.hall.x, w.hall.y)
        pygame.draw.circle(scr, (96, 135, 80), (hx, hy), w.radius, 3)
        for b in w.outposts():                      # outpost rings: more land to build on
            pygame.draw.circle(scr, (110, 140, 90), self.to_screen(b.x, b.y), int(w.outpost_radius(b)), 2)
        if self.sel == "outpost":                   # where a new outpost may go
            pygame.draw.circle(scr, (200, 180, 110), (hx, hy), int(w.radius + S.OUTPOST_REACH), 1)
            for b in w.outposts():
                pygame.draw.circle(scr, (200, 180, 110), self.to_screen(b.x, b.y), int(w.outpost_radius(b) + S.OUTPOST_REACH), 1)
        # the main streets of the town plan, crossing at the hall
        st, R_ = S.STREET_HALF, int(w.radius)
        for rr in ((hx - R_, hy - st, 2 * R_, 2 * st), (hx - st, hy - R_, 2 * st, 2 * R_)):
            pygame.draw.rect(scr, (128, 108, 76), rr)
        for d in (-1, 1):   # back lanes between the house rows
            for lane in (132, 256):
                for side in (-1, 1):
                    x1 = S.PLAN_HALL[0] + st + 8
                    if R_ - 30 > x1:
                        pygame.draw.rect(scr, (110, 100, 72), (hx + x1 if side > 0 else hx - R_ + 30, hy + d * lane - 8, R_ - 30 - x1, 16))
        # raid direction hint
        if w.raid_info and w.phase == "night":
            a = w.raid_info["angle"]
            px, py = hx + math.cos(a) * (w.radius + 90), hy + math.sin(a) * (w.radius + 90)
            pygame.draw.polygon(scr, (230, 80, 70), [(px + math.cos(a) * 24, py + math.sin(a) * 24),
                                (px + math.cos(a + 2.4) * 16, py + math.sin(a + 2.4) * 16),
                                (px + math.cos(a - 2.4) * 16, py + math.sin(a - 2.4) * 16)])
        for c in w.rivals.camps:
            self.draw_camp(c)
        for f in w.finds:
            if not f.found or f.taken:
                continue
            sx, sy = self.to_screen(f.x, f.y)
            if not (-40 < sx < VW + 40 and -40 < sy < VH + 40):
                continue
            self.draw_find(f, sx, sy)
        for n in w.nodes:
            sx, sy = self.to_screen(n.x, n.y)
            if not (-30 < sx < VW + 30 and -30 < sy < VH + 30):
                continue
            if n.kind == "tree":
                pygame.draw.rect(scr, (90, 60, 40), (sx - 3, sy, 6, 12))
                pygame.draw.circle(scr, (40, 100, 45), (sx, sy - 4), n.radius)
            elif n.kind == "rock":
                pygame.draw.circle(scr, (125, 125, 135), (sx, sy), n.radius)
                pygame.draw.circle(scr, (160, 160, 170), (sx - 4, sy - 4), n.radius // 2)
            elif n.kind in ("clay", "iron", "goldvein"):
                base = {"clay": (150, 85, 60), "iron": (85, 85, 95), "goldvein": (120, 115, 105)}[n.kind]
                fleck = {"clay": (200, 120, 85), "iron": (170, 110, 80), "goldvein": (245, 210, 80)}[n.kind]
                pygame.draw.ellipse(scr, base, (sx - n.radius, sy - n.radius * 0.7, n.radius * 2, n.radius * 1.4))
                for dx, dy in ((-5, -2), (4, -4), (2, 4)):
                    pygame.draw.circle(scr, fleck, (sx + dx, sy + dy), 2)
                if not w.node_open(n):
                    self.text("locked", (sx, sy + n.radius + 4), self.fs, (200, 150, 130), center=True)
            elif n.kind == "herbs":
                pygame.draw.circle(scr, (60, 120, 60), (sx, sy), n.radius)
                if n.amount > 0:
                    for dx, dy in ((-3, -3), (3, -2), (0, 3)):
                        pygame.draw.circle(scr, (170, 230, 140), (sx + dx, sy + dy), 2)
            else:
                col = (200, 60, 90) if n.amount > 0 else (95, 120, 80)
                pygame.draw.circle(scr, (50, 95, 50), (sx, sy), n.radius)
                if n.amount > 0:
                    for dx, dy in ((-4, -3), (3, -4), (0, 4), (5, 3)):
                        pygame.draw.circle(scr, col, (sx + dx, sy + dy), 3)
        for b in w.buildings:
            sx, sy = self.to_screen(b.x, b.y)
            r = pygame.Rect(0, 0, b.w, b.h)
            r.center = (sx, sy)
            if b is w.hall:
                col = (180, 170, 150)
                pygame.draw.rect(scr, col, r)
                pygame.draw.rect(scr, (90, 80, 70), r, 3)
                pygame.draw.polygon(scr, (170, 50, 50), [(sx - 14, r.top), (sx + 14, r.top), (sx, r.top - 22)])
                self.text(S.TIERS[w.tier]["name"], (sx, r.bottom + 10), self.fs, center=True)
            elif not b.built:
                # construction site: faint outline, scaffolding, and the finished part rising from the bottom
                spec = S.BUILDINGS[b.kind]
                site = pygame.Surface(r.size, pygame.SRCALPHA)
                site.fill((*spec["color"], 70))
                done = int(r.h * b.build_frac)
                pygame.draw.rect(site, (*spec["color"], 230), (0, r.h - done, r.w, done))
                scr.blit(site, r)
                for i in range(r.left + 6, r.right, 12):
                    pygame.draw.line(scr, (205, 175, 120), (i, r.top), (i, r.bottom), 1)
                pygame.draw.line(scr, (205, 175, 120), r.topleft, r.bottomright, 1)
                pygame.draw.line(scr, (205, 175, 120), r.topright, r.bottomleft, 1)
                pygame.draw.rect(scr, (225, 195, 130), r, 1)
                self.bar(sx - 20, r.top - 8, 40, b.build_frac, (240, 200, 80))
                continue
            elif b.kind == "moat":
                pygame.draw.rect(scr, (55, 105, 145), r)
                pygame.draw.line(scr, (120, 170, 200), (r.left + 5, sy - 3), (r.left + 13, sy - 3), 1)
                pygame.draw.line(scr, (120, 170, 200), (r.right - 13, sy + 5), (r.right - 5, sy + 5), 1)
            elif b.kind == "drawbridge":
                pygame.draw.rect(scr, (55, 105, 145), r)
                if getattr(b, "raised", False):           # up: just its chains and the dark gap below
                    pygame.draw.rect(scr, (90, 60, 35), r.inflate(-4, -18))
                    pygame.draw.line(scr, (60, 60, 65), r.topleft, (sx, sy), 1)
                    pygame.draw.line(scr, (60, 60, 65), r.topright, (sx, sy), 1)
                else:
                    pygame.draw.rect(scr, (150, 110, 65), r.inflate(-2, -2))
                    for i in range(r.left + 4, r.right - 2, 6):
                        pygame.draw.line(scr, (100, 70, 40), (i, r.top + 1), (i, r.bottom - 2), 1)
            elif b.kind == "gate":
                pygame.draw.rect(scr, (120, 115, 110) if w.tier >= S.STONE_FROM_TIER else (110, 80, 50), r)
                pygame.draw.rect(scr, (30, 25, 20), r, 2)
                pygame.draw.rect(scr, (70, 45, 25), (sx - 7, sy - 6, 14, 14))
                pygame.draw.circle(scr, (70, 45, 25), (sx, sy - 6), 7)
            else:
                spec = S.BUILDINGS[b.kind]
                pygame.draw.rect(scr, spec["color"], r)
                pygame.draw.rect(scr, (30, 25, 20), r, 2)
                if b.kind == "tower":
                    pygame.draw.circle(scr, (220, 220, 200), (sx, sy), 6)
                elif b.kind == "sawmill":
                    pygame.draw.circle(scr, (200, 200, 210), (r.right - 10, r.top + 10), 7, 2)
                    pygame.draw.rect(scr, (200, 160, 100), (r.left + 6, r.bottom - 12, r.width - 24, 6))
                elif b.kind == "pasture":
                    for i in range(3):
                        pygame.draw.ellipse(scr, (240, 240, 230), (r.left + 8 + i * 18, r.top + 12 + (i % 2) * 12, 12, 8))
                elif b.kind == "brickworks":
                    pygame.draw.rect(scr, (90, 50, 40), (r.right - 14, r.top - 10, 8, 14))
                    for i in range(3):
                        pygame.draw.rect(scr, (200, 100, 70), (r.left + 6 + i * 10, r.bottom - 10, 8, 5))
                elif b.kind == "weavery":
                    for i in range(4):
                        pygame.draw.line(scr, (240, 230, 250), (r.left + 10 + i * 8, r.top + 8), (r.left + 10 + i * 8, r.bottom - 8), 1)
                elif b.kind == "brewery":
                    for i in range(2):
                        pygame.draw.ellipse(scr, (120, 80, 30), (r.left + 8 + i * 16, r.bottom - 16, 12, 14))
                elif b.kind == "workshop":
                    pygame.draw.line(scr, (210, 210, 220), (sx - 8, sy + 8), (sx + 8, sy - 8), 3)
                    pygame.draw.line(scr, (160, 110, 60), (sx - 8, sy - 8), (sx + 8, sy + 8), 3)
                elif b.kind == "fletchery":       # a bow on the wall
                    pygame.draw.arc(scr, (110, 75, 40), (sx - 10, sy - 12, 14, 24), -1.4, 1.4, 3)
                    pygame.draw.line(scr, (230, 225, 210), (sx + 2, sy - 11), (sx + 2, sy + 11), 1)
                elif b.kind == "weaponsmith":     # crossed swords
                    pygame.draw.line(scr, (220, 225, 235), (sx - 9, sy + 9), (sx + 9, sy - 9), 3)
                    pygame.draw.line(scr, (220, 225, 235), (sx - 9, sy - 9), (sx + 9, sy + 9), 3)
                    pygame.draw.rect(scr, (90, 90, 95), (r.right - 14, r.top - 10, 8, 14))
                elif b.kind == "armorsmith":      # a helm
                    pygame.draw.circle(scr, (170, 175, 185), (sx, sy), 9)
                    pygame.draw.rect(scr, (40, 40, 45), (sx - 6, sy - 1, 12, 3))
                elif b.kind == "outpost":
                    pygame.draw.polygon(scr, (90, 65, 40), [(r.left - 2, r.top + 4), (r.right + 2, r.top + 4), (sx, r.top - 12)])
                    pygame.draw.line(scr, (60, 40, 25), (sx, r.top - 12), (sx, r.top - 28), 2)
                    pygame.draw.polygon(scr, (60, 110, 200), [(sx, r.top - 28), (sx + 12, r.top - 24), (sx, r.top - 20)])
                elif b.kind == "lodge":
                    pygame.draw.polygon(scr, (80, 60, 35), [(r.left, r.top), (r.right, r.top), (sx, r.top - 14)])
                    pygame.draw.line(scr, (230, 220, 190), (sx - 8, sy - 6), (sx - 3, sy + 2), 2)
                    pygame.draw.line(scr, (230, 220, 190), (sx + 8, sy - 6), (sx + 3, sy + 2), 2)
                elif b.kind == "range":
                    for i, c in enumerate(((230, 230, 220), (200, 60, 50), (230, 230, 220))):
                        pygame.draw.circle(scr, c, (r.right - 16, sy), 11 - i * 4)
                    pygame.draw.line(scr, (90, 60, 30), (r.left + 8, sy - 10), (r.left + 8, sy + 10), 3)
                elif b.kind == "forge":
                    glow = 5 + int(2 * math.sin(w.time * 8)) if any(s.working for s in b.workers) else 3
                    pygame.draw.circle(scr, (250, 140, 40), (sx, sy + 4), glow)
                    pygame.draw.rect(scr, (60, 55, 55), (r.right - 14, r.top - 12, 8, 14))
                elif b.kind == "chapel":
                    pygame.draw.polygon(scr, (120, 70, 60), [(r.left, r.top), (r.right, r.top), (sx, r.top - 18)])
                    pygame.draw.line(scr, (240, 210, 90), (sx, sy - 12), (sx, sy + 8), 3)
                    pygame.draw.line(scr, (240, 210, 90), (sx - 7, sy - 5), (sx + 7, sy - 5), 3)
                elif b.kind == "mine":
                    pygame.draw.rect(scr, (40, 30, 25), (sx - 10, sy - 4, 20, 16))
                    pygame.draw.line(scr, (140, 100, 60), (sx - 12, sy - 6), (sx + 12, sy - 6), 3)
                    pygame.draw.circle(scr, (85, 85, 95), (r.right - 10, r.bottom - 8), 5)
                elif b.kind == "bakery":
                    pygame.draw.polygon(scr, (150, 80, 50), [(r.left, r.top), (r.right, r.top), (sx, r.top - 14)])
                    pygame.draw.circle(scr, (250, 150, 60) if any(o.working for o in b.workers) else (90, 60, 40), (sx, sy + 6), 7)
                    pygame.draw.rect(scr, (110, 100, 95), (r.right - 12, r.top - 14, 7, 12))
                elif b.kind == "school":
                    pygame.draw.polygon(scr, (90, 70, 100), [(r.left, r.top), (r.right, r.top), (sx, r.top - 16)])
                    pygame.draw.rect(scr, (240, 230, 200), (sx - 9, sy - 6, 18, 12))
                    pygame.draw.line(scr, (60, 50, 40), (sx, sy - 6), (sx, sy + 6), 1)
                elif b.kind == "scoutcamp":
                    pygame.draw.polygon(scr, (200, 175, 120), [(sx - 14, r.bottom - 6), (sx + 14, r.bottom - 6), (sx, r.top + 4)])
                    pygame.draw.line(scr, (90, 60, 30), (r.right - 8, r.bottom - 4), (r.right - 8, r.top - 10), 2)
                    pygame.draw.polygon(scr, (60, 120, 200), [(r.right - 8, r.top - 10), (r.right + 6, r.top - 6), (r.right - 8, r.top - 2)])
                elif b.kind == "garden":
                    for i, c in enumerate(((230, 90, 110), (240, 210, 80), (190, 120, 230), (250, 250, 240), (230, 90, 110))):
                        fx, fy = r.left + 6 + (i * 9) % (r.w - 10), r.top + 7 + (i * 13) % (r.h - 12)
                        pygame.draw.circle(scr, (50, 110, 45), (fx, fy), 5)
                        pygame.draw.circle(scr, c, (fx, fy), 3)
                elif b.kind == "well":
                    pygame.draw.circle(scr, (110, 110, 120), (sx, sy), 11)
                    pygame.draw.circle(scr, (40, 80, 140), (sx, sy), 7)
                    pygame.draw.line(scr, (90, 60, 30), (r.left + 2, r.top - 6), (r.right - 2, r.top - 6), 3)
                elif b.kind == "statue":
                    pygame.draw.rect(scr, (120, 120, 125), (sx - 10, r.bottom - 10, 20, 8))
                    pygame.draw.rect(scr, (200, 200, 205), (sx - 4, r.top + 8, 8, 16))
                    pygame.draw.circle(scr, (200, 200, 205), (sx, r.top + 6), 5)
                elif b.kind == "palace":
                    pygame.draw.rect(scr, (215, 205, 225), (r.left + 6, r.top + 18, r.w - 12, r.h - 22))
                    for tx in (r.left + 4, r.right - 18):
                        pygame.draw.rect(scr, (190, 180, 205), (tx, r.top + 4, 14, r.h - 8))
                        pygame.draw.polygon(scr, (110, 70, 150), [(tx - 2, r.top + 6), (tx + 16, r.top + 6), (tx + 7, r.top - 8)])
                    pygame.draw.polygon(scr, (110, 70, 150), [(r.left + 18, r.top + 20), (r.right - 18, r.top + 20), (sx, r.top + 2)])
                    pygame.draw.rect(scr, (90, 60, 40), (sx - 7, r.bottom - 18, 14, 14))
                    pygame.draw.line(scr, (90, 60, 30), (sx, r.top + 2), (sx, r.top - 14), 2)
                    pygame.draw.polygon(scr, (230, 190, 60), [(sx, r.top - 14), (sx + 12, r.top - 10), (sx, r.top - 6)])
                elif b.kind == "farm":
                    for i in range(1, 5):
                        pygame.draw.line(scr, (120, 100, 40), (r.left + 4, r.top + i * 11), (r.right - 4, r.top + i * 11), 2)
            if b.hp < b.max_hp:
                self.bar(sx - 20, r.top - 8, 40, b.hp / b.max_hp, (210, 70, 60))
            if b.level > 1:
                for i in range(b.level):
                    pygame.draw.circle(scr, (30, 25, 20), (r.left + 6 + i * 8, r.bottom - 6), 4)
                    pygame.draw.circle(scr, COL["gold"], (r.left + 6 + i * 8, r.bottom - 6), 3)
            if b is self.pick:
                pygame.draw.rect(scr, COL["gold"], r.inflate(8, 8), 2)
            if b.built and (b.kind == "hut" or b is w.hall) and any(o.asleep and o.home is b for o in w.settlers):
                zt = w.time * 1.5
                for i in range(2):
                    self.text("z", (r.right - 6 + i * 6, r.top - 12 - i * 8 - int(4 * math.sin(zt + i))), self.fs, (220, 230, 255))
            if (b.kind == "hut" or b is w.hall) and b.built and w.crowded(b):
                self.text(f"{len(w.occupants(b))}/{w.room(b)} crowded", (sx, r.bottom + (24 if b is w.hall else 8)), self.fs, COL["bad"], center=True)
        # settlers
        for s in w.settlers:
            if s.indoors:
                continue
            sx, sy = self.to_screen(s.x, s.y)
            if s is self.person:
                pygame.draw.circle(scr, (255, 230, 140), (sx, sy), 10, 2)
            rr = 4 if s.child else 6
            pygame.draw.circle(scr, (20, 20, 20), (sx, sy), rr)
            pygame.draw.circle(scr, S.JOB_COLORS[s.job], (sx, sy), rr - 1)
            if s.carry:
                pygame.draw.circle(scr, RES_COL[s.carry_res or "wood"], (sx + 5, sy - 5), 2)
            if s.on_break and dist2(s.x, s.y, s.on_break[0], s.on_break[1]) < 64:
                pygame.draw.circle(scr, (250, 250, 240), (sx + 7, sy - 14), 5)
                pygame.draw.circle(scr, (230, 120, 90) if s.on_break[3] == "tavern" else (120, 170, 230), (sx + 7, sy - 14), 2)
            if s.loot:
                pygame.draw.rect(scr, (170, 120, 60), (sx - 4, sy - 13, 8, 6))
                for i in range(s.loot["people"]):
                    pygame.draw.circle(scr, (20, 20, 20), (sx - 10 - i * 9, sy + 4), 5)
                    pygame.draw.circle(scr, (235, 200, 150), (sx - 10 - i * 9, sy + 4), 4)
            if s.hp < s.max_hp:
                self.bar(sx - 8, sy - 12, 16, s.hp / s.max_hp, (210, 70, 60))
            k = s.skills.get(s.job)
            if k and (k[1] or k[0] >= S.SKILL_MAX):      # masters get a gold dot, prestige a star each
                for i in range(max(1, k[1])):
                    cx, cy = sx - 4 * (max(1, k[1]) - 1) + 8 * i, sy - 17
                    pts = [(cx + math.cos(a) * r, cy + math.sin(a) * r)
                           for j in range(10) for a, r in [(-math.pi / 2 + j * math.pi / 5, 4 if j % 2 == 0 else 1.8)]]
                    pygame.draw.polygon(scr, (250, 210, 70) if k[1] else (200, 190, 150), pts)
        for e in w.enemies:
            sx, sy = self.to_screen(e.x, e.y)
            if e.camp is not None:     # band colours
                pygame.draw.circle(scr, e.camp.color, (sx, sy), e.radius + 3)
            pygame.draw.circle(scr, (20, 10, 10), (sx, sy), e.radius + 1)
            pygame.draw.circle(scr, S.ENEMIES[e.kind]["color"], (sx, sy), e.radius)
            if e.hp < e.max_hp:
                self.bar(sx - 10, sy - e.radius - 7, 20, e.hp / e.max_hp, (210, 70, 60))
        L = w.leader
        if L.alive:
            sx, sy = self.to_screen(L.x, L.y)
            pygame.draw.circle(scr, (20, 20, 20), (sx, sy), 10)
            pygame.draw.circle(scr, (250, 215, 90), (sx, sy), 8)
            pygame.draw.line(scr, (255, 255, 255), (sx, sy), (sx + math.cos(L.facing) * 13, sy + math.sin(L.facing) * 13), 3)
            self.bar(sx - 12, sy - 18, 24, L.hp / L.max_hp, (90, 210, 90))
        for f in w.effects:
            k = f["kind"]
            if k == "shot":
                pygame.draw.line(scr, (255, 240, 160), self.to_screen(f["x"], f["y"]), self.to_screen(f["x2"], f["y2"]), 2)
            elif k == "slash":
                pygame.draw.circle(scr, (255, 255, 255), self.to_screen(f["x"], f["y"]), 12, 2)
            elif k == "puff":
                pygame.draw.circle(scr, (220, 220, 210), self.to_screen(f["x"], f["y"]), int(8 + f["t"] * 60), 2)
            elif k == "heal":
                hx_, hy_ = self.to_screen(f["x"], f["y"] - f["t"] * 20)
                pygame.draw.line(scr, (120, 240, 140), (hx_ - 4, hy_), (hx_ + 4, hy_), 2)
                pygame.draw.line(scr, (120, 240, 140), (hx_, hy_ - 4), (hx_, hy_ + 4), 2)
            elif k == "hammer":
                hx_, hy_ = self.to_screen(f["x"], f["y"])
                pygame.draw.line(scr, (250, 235, 190), (hx_ - 4, hy_ - 4), (hx_ + 4, hy_ + 4), 2)
                pygame.draw.line(scr, (250, 235, 190), (hx_ + 4, hy_ - 4), (hx_ - 4, hy_ + 4), 2)
            elif k == "ring":
                pygame.draw.circle(scr, (255, 240, 160), self.to_screen(f["x"], f["y"]), int(f["r"] * f["t"] / f["ttl"]), 4)
            elif k == "text":
                sx, sy = self.to_screen(f["x"], f["y"] - f["t"] * 30)
                self.text(f["text"], (sx, sy), self.fs, f["color"], center=True)
        cv = w.trade.caravan
        if cv:
            sx, sy = self.to_screen(cv.x, cv.y)
            pygame.draw.rect(scr, (120, 85, 50), (sx - 14, sy - 9, 28, 14))
            pygame.draw.rect(scr, (230, 220, 190), (sx - 12, sy - 17, 24, 9))
            for wx_ in (sx - 9, sx + 9):
                pygame.draw.circle(scr, (40, 30, 20), (wx_, sy + 6), 4)
            if cv.state == "trading":
                self.text(cv.community.name, (sx, sy - 26), self.fs, (230, 230, 240), center=True)
        # placement ghost
        if self.sel:
            mx, my = self.mouse_pos()
            if self.in_view(mx, my):
                wx, wy = self.w.snap(self.sel, *self.to_world(mx, my))
                err = self.w.placement_error(self.sel, wx, wy)
                spec = S.BUILDINGS[self.sel]
                gh = pygame.Surface(spec["size"], pygame.SRCALPHA)
                gh.fill((90, 220, 90, 150) if not err else (230, 70, 70, 150))
                rr = gh.get_rect(center=self.to_screen(wx, wy))
                scr.blit(gh, rr)
                if spec.get("range"):
                    pygame.draw.circle(scr, (255, 255, 255), rr.center, spec["range"] + self.w.shot_reach, 1)
        # night tint
        if w.phase == "night":
            dark = pygame.Surface((VW, VH), pygame.SRCALPHA)
            dark.fill((10, 15, 50, 110))
            scr.blit(dark, (0, 0))

    FIND_COL = dict(cache=(170, 120, 60), ruins=(150, 150, 160), orchard=(200, 70, 80), wreck=(140, 95, 55),
                    survivors=(235, 200, 150), hermit=(120, 90, 60))

    def draw_find(self, f, sx, sy):
        scr = self.screen
        pulse = 3 * math.sin(self.w.time * 3)
        pygame.draw.circle(scr, (240, 210, 120), (sx, sy), int(22 + pulse), 1)
        c = self.FIND_COL[f.kind]
        if f.kind == "survivors":
            for dx in (-7, 0, 7):
                pygame.draw.circle(scr, (20, 20, 20), (sx + dx, sy), 5)
                pygame.draw.circle(scr, c, (sx + dx, sy), 4)
            pygame.draw.line(scr, (240, 160, 60), (sx + 12, sy + 4), (sx + 12, sy - 12), 2)   # torch
        elif f.kind == "ruins":
            for dx, h in ((-10, 16), (-2, 10), (7, 20)):
                pygame.draw.rect(scr, c, (sx + dx, sy + 6 - h, 6, h))
        elif f.kind == "orchard":
            pygame.draw.circle(scr, (50, 110, 45), (sx, sy - 2), 11)
            for dx, dy in ((-4, -4), (4, -1), (-1, 3)):
                pygame.draw.circle(scr, c, (sx + dx, sy + dy), 2)
        elif f.kind == "hermit":
            pygame.draw.rect(scr, c, (sx - 9, sy - 4, 18, 12))
            pygame.draw.polygon(scr, (90, 60, 40), [(sx - 12, sy - 4), (sx + 12, sy - 4), (sx, sy - 14)])
        else:
            pygame.draw.rect(scr, c, (sx - 10, sy - 7, 20, 14))
            pygame.draw.rect(scr, (30, 25, 20), (sx - 10, sy - 7, 20, 14), 1)
            pygame.draw.line(scr, (230, 200, 90), (sx - 10, sy - 1), (sx + 10, sy - 1), 2)
        self.text(S.FINDS[f.kind]["name"].capitalize(), (sx, sy + 20), self.fs, (240, 220, 160), center=True)

    def bar(self, x, y, wd, frac, color):
        pygame.draw.rect(self.screen, (20, 20, 20), (x - 1, y - 1, wd + 2, 5))
        pygame.draw.rect(self.screen, color, (x, y, int(wd * max(0, min(1, frac))), 3))

    def open_hero(self, tab=None):
        self.hero_card = True
        self.person, self.pick, self.camp, self.follow = None, None, None, False
        if tab:
            self.hero_tab = tab

    def toggle_hero(self):
        w = self.w
        w.hero_auto = not w.hero_auto
        w.leader.goal = None
        self.watch_hero = False
        self.flash("You take control of your hero" if not w.hero_auto else "Your hero acts on his own. WASD now looks around")

    def button(self, rect, label, cb, enabled=True, tip="", selected=False, font=None):
        rect = pygame.Rect(rect)
        hover = rect.collidepoint(self.mouse_pos())
        col = (80, 110, 80) if selected else ((70, 66, 80) if hover and enabled else COL["ui2"])
        pygame.draw.rect(self.screen, col, rect, border_radius=4)
        pygame.draw.rect(self.screen, (110, 105, 120) if enabled else (60, 58, 66), rect, 1, border_radius=4)
        self.text(label, rect.center, font or self.f, COL["text"] if enabled else COL["dim"], center=True)
        self.buttons.append((rect, cb if enabled else (lambda: None), tip))
        if hover and tip:
            self.tooltip = tip

    def cost_str(self, cost):
        return "  ".join(f"{v} {k}" for k, v in cost.items()) or "free"

    def draw_ui(self):
        w, scr = self.w, self.screen
        self.buttons = []
        self.tooltip = ""
        mp = self.mouse_pos()
        if self.in_view(*mp):                       # hover a settler: who they are and how good they are
            mx, my = self.to_world(*mp)
            near = [s for s in w.settlers if not s.indoors and dist2(s.x, s.y, mx, my) < 100]
            if near:
                s = min(near, key=lambda o: dist2(o.x, o.y, mx, my))
                self.tooltip = f"{s.name}, {S.JOB_NAMES[s.job]}" + (f" {skill_str(s.skills.get(s.job))}" if s.job not in ("idle", "child") else "") + f", age {int(s.age)}"
                other = sorted(((k[1], k[0], j) for j, k in s.skills.items() if j != s.job and (k[0] > 1 or k[1])), reverse=True)[:2]
                if other:
                    self.tooltip += ". Also " + ", ".join(f"{S.JOB_NAMES[j].lower()} {skill_str(s.skills[j])}" for _, _, j in other)
        pygame.draw.rect(scr, COL["ui"], (0, 0, S.SCREEN_W, S.TOP_BAR))
        x = 10
        for k in S.RAW:
            if w.res[k] <= 0 and w.tier < RES_OPEN.get(k, 0):
                continue
            pygame.draw.circle(scr, RES_COL[k], (x + 6, 17), 6)
            r = self.text(f"{w.res[k]}", (x + 16, 8), self.f)
            x = r.right + 12
        made = [g for g in S.RESOURCES if g not in S.RAW]
        if w.tier >= 1 or any(w.res[g] for g in made):   # made goods: one button, E opens the economy
            r = pygame.Rect(x, 5, 74, 24)
            self.button(r, f"Goods {sum(w.res[g] for g in made)}", lambda: setattr(self, "econ", not self.econ), True,
                        "Made goods: " + ", ".join(f"{w.res[g]} {g}" for g in made) + ". E: the economy", selected=self.econ, font=self.fs)
            x = r.right + 10
        kids = len(w.children)
        r = self.text(f"Pop {w.pop}/{w.housing}" + (f" ({kids} kids)" if kids else ""), (x + 10, 8), self.f, COL["good"] if w.pop < w.housing else COL["dim"])
        x = r.right + 24
        upkeep = w.upkeep
        r = self.text(f"Eats {upkeep}", (x, 8), self.f, COL["bad"] if w.res["food"] < upkeep else COL["dim"])
        x = r.right + 20
        cz, cs = w.cozy, w.cozy_spec
        lv = cz["level"] if cz else 1
        heart = (230, 110, 120) if lv >= 3 else (200, 170, 120) if lv >= 1 else COL["bad"]
        pygame.draw.circle(scr, heart, (x + 4, 15), 4)
        pygame.draw.circle(scr, heart, (x + 10, 15), 4)
        pygame.draw.polygon(scr, heart, [(x, 16), (x + 14, 16), (x + 7, 24)])
        r = self.text(f"{cs['name']}", (x + 20, 8), self.f, heart)
        if pygame.Rect(x - 2, 4, r.right - x + 4, 26).collidepoint(self.mouse_pos()):
            self.tooltip = (f"Cozy level {lv}: {cz['points'] if cz else 0} comfort for {w.pop} people. "
                            f"Work x{cs['work']:.2f}, arrivals x{cs['arrive']:.2f}, mood {cs['mood']:+d}. "
                            + (f"{w.crowding()} people over their home's room. " if w.crowding() else "")
                            + "Huts, taverns, chapels, markets, gardens, wells, statues and upgrades help")
        # day clock
        if w.phase == "day":
            frac, label, c = w.phase_t / S.DAY_LEN, f"Day {w.day}", (240, 210, 110)
        else:
            frac, label, c = min(1, w.phase_t / S.NIGHT_LEN), f"Night {w.night}", (120, 130, 220)
        self.text(label, (PANEL_X - 190, 8), self.f, c)
        pygame.draw.rect(scr, (20, 20, 20), (PANEL_X - 120, 11, 100, 12))
        pygame.draw.rect(scr, c, (PANEL_X - 120, 11, int(100 * frac), 12))
        # zoom and speed controls
        self.text(f"Zoom {int(self.zoom * 100)}%", (PANEL_X - 330, 8), self.fs, COL["dim"])
        self.button((PANEL_X - 254, 6, 22, 22), "-", lambda: self.set_zoom(self.zoom / 1.25), True, "Zoom out (- or mouse wheel)")
        self.button((PANEL_X - 229, 6, 22, 22), "+", lambda: self.set_zoom(self.zoom * 1.25), True, "Zoom in (+ or mouse wheel)")
        self.button((PANEL_X + 6, 5, 38, 24), "II", lambda: setattr(self, "paused", not self.paused), True,
                    "Pause (SPACE or P)", selected=self.paused, font=self.fs)
        for i, sp in enumerate(SPEEDS):
            self.button((PANEL_X + 48 + i * 44, 5, 40, 24), f"x{sp}", lambda i=i: self.set_speed(i), True,
                        "Game speed (TAB cycles)", selected=(self.speed_i == i and not self.paused), font=self.fs)

        # bottom strip: the Build button, and what you're placing
        by = S.SCREEN_H - S.BOTTOM_BAR
        pygame.draw.rect(scr, COL["ui"], (0, by, PANEL_X, S.BOTTOM_BAR))
        opened = getattr(self, "build_open", False)
        self.button((8, by + 3, 124, S.BOTTOM_BAR - 6), "Build  v" if opened else "Build  ^",
                    lambda: setattr(self, "build_open", not getattr(self, "build_open", False)), True,
                    "Open the build menu (hotkeys like 1 Hut, 2 Farm still work)", selected=opened)
        if self.sel:
            spec, cost = S.BUILDINGS[self.sel], w.build_cost(self.sel)
            pygame.draw.rect(scr, spec["color"], (142, by + 9, 12, 12))
            msg = f"Placing {spec['name']}: {self.cost_str(cost)}.  Click the map to place it" + \
                  (" (drag for a line)" if spec.get("wall") else "") + ", right-click or Esc to stop"
            self.text(msg, (160, by + 7), self.fs, COL["text"] if w.can_afford(cost) else COL["bad"])
        else:
            self.text("Pick a building from the Build menu, or press its hotkey.  Click a building or person to see more.",
                      (142, by + 7), self.fs, COL["dim"])

        # right panel
        pygame.draw.rect(scr, COL["ui"], (PANEL_X, S.TOP_BAR, S.SIDE_PANEL, S.SCREEN_H - S.TOP_BAR))
        y = S.TOP_BAR + 8
        self.text(S.TIERS[w.tier]["name"], (PANEL_X + 12, y), self.fb, COL["gold"])
        y += 32
        nxt = w.upgrade_cost()
        if nxt is not None:
            spec = S.TIERS[w.tier + 1]
            err = w.upgrade_error()
            self.button((PANEL_X + 10, y, S.SIDE_PANEL - 20, 30), f"[U] Upgrade to {spec['name']}",
                        lambda: self.flash(w.upgrade() or ""), err is None,
                        "Needs " + self.cost_str(nxt) + f" and {spec['pop']} settlers")
            y += 34
            self.text(self.cost_str(nxt).replace("  ", "  "), (PANEL_X + 12, y), self.fs,
                      COL["good"] if w.can_afford(nxt) else COL["dim"])
            y += 15
            self.text(f"needs {spec['pop']} grown settlers (have {w.adults})", (PANEL_X + 12, y), self.fs,
                      COL["good"] if w.adults >= spec["pop"] else COL["dim"])
            y += 22
        else:
            self.text("Reach dawn to win!" if not w.state == "won" else "Victory!", (PANEL_X + 12, y), self.f, COL["good"])
            y += 28
        st = w.steward
        self.text("Jobs", (PANEL_X + 12, y), self.f, COL["dim"])
        self.button((PANEL_X + 80, y - 1, 142, 21), f"[J] Auto jobs: {'ON' if st.auto_jobs else 'OFF'}",
                    lambda: setattr(st, "auto_jobs", not st.auto_jobs), True,
                    "The steward sets jobs from what the colony needs. Using +/- takes over by hand",
                    selected=st.auto_jobs, font=self.fs)
        y += 24
        counts = {j: sum(1 for s in w.settlers if s.job == j) for j in S.JOBS}
        idle = sum(1 for s in w.settlers if s.job == "idle")
        shown = [j for j in S.JOBS if w.job_cap(j) > 0 or counts[j] or w.quota[j]]   # jobs without their building stay hidden
        rh = 22 if len(shown) <= 14 else 18          # squeeze rows when many jobs are open
        for j in shown:
            locked = w.job_cap(j) == 0
            pygame.draw.circle(scr, S.JOB_COLORS[j], (PANEL_X + 18, y + 10), 5)
            self.text(f"{JOB_LABEL[j]}", (PANEL_X + 30, y + 2), self.f, COL["dim"] if locked else COL["text"])
            self.text(f"{counts[j]}/{w.quota[j]}", (PANEL_X + 135, y + 2), self.f, COL["dim"] if locked else COL["gold"])
            tip = JOB_TIP[j]
            doers = [s for s in w.settlers if s.job == j]
            if doers:
                best = max(doers, key=lambda o: w.skill(o))
                tip += f". Best: {best.name}, {skill_str(best.skills.get(j))}"
            self.button((PANEL_X + 175, y, 22, rh - 2), "-", lambda j=j: self.quota_click(j, -1), True, tip, font=self.f)
            self.button((PANEL_X + 200, y, 22, rh - 2), "+", lambda j=j: self.quota_click(j, 1), True, tip, font=self.f)
            if pygame.Rect(PANEL_X + 8, y, 165, 20).collidepoint(self.mouse_pos()):
                self.tooltip = tip
            y += rh
        if len(shown) < len(S.JOBS):
            self.text(f"+{len(S.JOBS) - len(shown)} more jobs need their buildings", (PANEL_X + 12, y), self.fs, COL["dim"])
            if pygame.Rect(PANEL_X + 8, y, 220, 16).collidepoint(self.mouse_pos()):
                self.tooltip = "Locked: " + ", ".join(JOB_LABEL[j] for j in S.JOBS if j not in shown)
            y += 18
        self.button((PANEL_X + 10, y, 212, 21), f"[G] Auto build: {'ON' if st.auto_build else 'OFF'}",
                    lambda: setattr(st, "auto_build", not st.auto_build), True,
                    "The steward places buildings the colony is short of (not walls or upgrades)",
                    selected=st.auto_build, font=self.fs)
        y += 25
        L = w.leader
        self.button((PANEL_X + 10, y, 104, 21), "Hero: " + ("auto" if w.hero_auto else "you lead"), self.toggle_hero, True,
                    "(Enter) Take control of your hero, or let him act on his own. He levels up from what he does either way",
                    selected=not w.hero_auto, font=self.fs)
        self.button((PANEL_X + 118, y, 50, 21), "Watch", lambda: setattr(self, "watch_hero", not self.watch_hero), w.hero_auto,
                    "Keep the camera on your hero while he acts on his own (WASD looks around otherwise)",
                    selected=self.watch_hero and w.hero_auto, font=self.fs)
        pts = w.hero_points()
        self.button((PANEL_X + 172, y, 50, 21), f"Skills{' ' + str(pts) if pts else ''}", lambda: self.open_hero("skills"), True,
                    "Your hero's card and his own skill tree (or click him)" + (f": {pts} point{'s' if pts > 1 else ''} to spend" if pts else ""),
                    selected=self.hero_card, font=self.fs)
        y += 24
        pct = 100 if L.level >= S.HERO_MAX else int(100 * L.xp / w.hero_need(L.level))
        what = ("Dead, back soon" if not L.alive else L.doing) if w.hero_auto else "Under your command"
        self.text(f"Lvl {L.level} ({pct}%) {what}"[:40], (PANEL_X + 12, y), self.fs, (200, 190, 240))
        y += 17
        c = w.consort
        heirs = len(w.heirs())
        self.text((f"{L.title} {L.name}, {int(L.age)}" + (f", wed {w.plain_name(c)}" if c else ", unwed")
                   + (f", {heirs} heir{'s' if heirs != 1 else ''}" if heirs else ""))[:37], (PANEL_X + 12, y), self.fs, (230, 200, 120))
        y += 17
        self.text(f"Idle: {idle}   Guard slots: {w.guard_slots}", (PANEL_X + 12, y + 2), self.fs, COL["dim"])
        y += 16
        nsites = len(w.sites())
        if nsites:
            self.text(f"Sites waiting: {nsites}" + ("  (no builders!)" if not counts["builder"] else ""),
                      (PANEL_X + 12, y + 2), self.fs, COL["bad"] if not counts["builder"] else COL["dim"])
        y += 20
        # raid info
        raiders = w.raiders()
        if w.raid_info and (w.phase == "night") and (raiders or w.spawn_queue):
            self.text(f"RAID: {w.raid_info['title']} of {w.raid_info['camp']}", (PANEL_X + 12, y), self.fs, COL["bad"])
            left = len(raiders) + len(w.spawn_queue)
            self.text(f"{left} foes remain", (PANEL_X + 12, y + 16), self.fs, COL["bad"])
            y += 34
        else:
            nxt = w.rivals.next_attack()
            if nxt:
                n, c = nxt
                stage = S.RAID_STAGES[min(len(S.RAID_STAGES) - 1, c.level)]["title"]
                when = "tonight" if n <= 1 and w.phase == "day" else ("tomorrow night" if n <= 1 else f"in {n} nights")
                self.text(f"{stage} of {c.name}: {when}", (PANEL_X + 12, y), self.fs, COL["bad"] if n <= 1 else COL["dim"])
            else:
                self.text("No rival camps (for now)", (PANEL_X + 12, y), self.fs, COL["good"])
            y += 18
            if w.war is not None:
                self.text(f"At war: {w.war.title.lower()} of {w.war.name}", (PANEL_X + 12, y), self.fs, COL["gold"])
                self.button((PANEL_X + 160, y - 2, 62, 18), "Call off", lambda: w.call_off(), True, "Bring your fighters home", font=self.fs)
            y += 20
        # tech tree button with research progress
        cur = w.tech.current
        rr = pygame.Rect(PANEL_X + 10, y, 212, 22)
        label = (f"[K] {S.TECHS[cur]['name']} {int(w.tech.frac * 100)}%" if cur
                 else f"[K] Tech tree ({len(w.tech.done)}/{len(S.TECHS)})")
        tip = f"Researching {S.TECHS[cur]['name']}: {S.TECHS[cur]['desc']}" if cur else "Research improvements for your people"
        self.button(rr, label, lambda: setattr(self, "teching", not self.teching), True, tip,
                    selected=self.teching, font=self.fs)
        if cur:
            pygame.draw.rect(scr, (120, 170, 230), (rr.x + 2, rr.bottom - 5, int((rr.w - 4) * w.tech.frac), 3))
        y += 26
        partners = w.trade.partners()
        if partners:
            who = "Market" if w.trade.has_market else partners[0].name + " caravan"
            self.button((PANEL_X + 10, y, 212, 22), f"[T] Trade ({who})", lambda: setattr(self, "trading", not self.trading),
                        True, "Buy and sell goods for crowns", selected=self.trading, font=self.fs)
            y += 26
        elif self.trading:
            self.trading = False
        kids = w.children
        if kids:
            soon = min(S.CHILD_DAYS - (w.day - c.born) for c in kids)
            self.text(f"Children: {len(kids)} (next comes of age in {max(1, soon)} day{'s' if soon > 1 else ''})", (PANEL_X + 12, y), self.fs, (250, 200, 215))
            y += 18
        self.text(f"New settler in ~{max(0, int(w.arrival_t))}s" if w.pop < w.housing else "Full: only kin come. Build huts",
                  (PANEL_X + 12, y), self.fs, COL["dim"] if w.pop < w.housing else COL["bad"])
        y += 22
        # log
        ly = S.SCREEN_H - 12
        for t, msg, kind in reversed(w.log[-9:]):
            c = {"good": COL["good"], "bad": COL["bad"]}.get(kind, COL["text"])
            words, line, lines = msg.split(), "", []
            for wd in words:
                if self.fs.size(line + " " + wd)[0] > S.SIDE_PANEL - 24:
                    lines.append(line)
                    line = wd
                else:
                    line = (line + " " + wd).strip()
            lines.append(line)
            for ln in reversed(lines):
                if ly < y + 6:
                    break
                self.text(ln, (PANEL_X + 12, ly - 13), self.fs, c)
                ly -= 14
            ly -= 3
        # hall HP / flash message / tooltip
        hp = w.hall.hp / w.hall.max_hp
        self.text("Hall", (12, S.TOP_BAR + 6), self.fs)
        self.bar(42, S.TOP_BAR + 9, 120, hp, (210, 70, 60) if hp < 0.4 else (90, 190, 90))
        if self.pick and (self.pick not in w.buildings):
            self.pick = None
        if self.pick:
            self.draw_pick()
        if self.person and self.person not in w.settlers:
            self.flash(f"{self.person.name} is gone")
            self.person, self.follow = None, False
        self.person_rect = None
        if self.person and not self.pick and not self.teching:
            self.draw_person()
        self.hero_rect = None
        if self.hero_card and not self.pick and not self.person and not self.teching:
            self.draw_hero()
        if self.camp and not self.camp.alive:
            self.camp = None
        self.camp_rect = None
        if self.camp and not self.pick and not self.person and not self.teching:
            self.draw_camp_card()
        if self.msg[1] > 0:
            self.text(self.msg[0], (PANEL_X // 2, S.TOP_BAR + 40), self.fb, COL["gold"], center=True)
        if self.paused and not self.help and not self.teching:
            vw = PANEL_X
            band = pygame.Surface((vw, 44), pygame.SRCALPHA)
            band.fill((0, 0, 0, 140))
            self.screen.blit(band, (0, S.TOP_BAR + 70))
            self.text("PAUSED  (SPACE to resume)", (vw // 2, S.TOP_BAR + 92), self.fb, COL["gold"], center=True)
        if getattr(self, "build_open", False) and not self.teching:
            self.draw_build_menu()
        if self.trading:
            self.draw_trade()
        if self.econ:
            self.draw_econ()
        if self.teching:
            self.draw_tech()
        if self.tooltip:
            mx, my = self.mouse_pos()
            img = self.fs.render(self.tooltip, True, COL["text"])
            r = img.get_rect(bottomleft=(min(mx, S.SCREEN_W - img.get_width() - 12), min(my, S.SCREEN_H - 4) - 6))
            pygame.draw.rect(scr, (15, 15, 20), r.inflate(10, 8))
            scr.blit(img, r)

        if self.help:
            self.draw_overlay([
                "CAMELOT", "",
                "You begin with nothing. Gather, attract settlers, grow from camp to castle.",
                "Rival camps grow out in the wilds and send warbands every few nights. Click one to send your fighters to burn it.", "",
                "WASD / arrows  look around (Enter: take control, then they move your hero)",
                "Stand still    next to trees, rocks or berries to gather (or at a site to build it)",
                "SPACE          pause and resume (P too). The game drops to x1 when a warband is coming",
                "Build (bottom left) or hotkeys 1-9, 0, L, B, F, O, I, Q, Z, V, N, M, C  pick a building, click the map to place it",
                "Click a building, then Y to upgrade it (3 levels). Gardens, wells and statues make it cozier",
                "Outpost (Z)    claims land away from the hall: build inside its ring, drop off goods, it shoots raiders",
                "Click a person  see their job, skill, mood, personality, family and friends (Follow keeps the camera on them)",
                "Skill   people get better at a job by doing it (levels 1-10). Masters then earn prestige stars. Hover someone to see",
                "Builders       construct sites and repair damage. Stand at a site to build it yourself",
                "Walls          drag with the mouse to paint a line",
                "Economy (E)    sawmills, pastures, brickworks, weaveries, breweries and workshops turn raw goods into planks, bricks, wool, cloth, ale and tools",
                "Arms    a Fletcher, Weaponsmith and Armorsmith make bows, weapons and armor; guards and archers take them from the stores",
                "Jobs panel     set how many of each job you want (hover a job to see what it does)",
                "Hunters, scouts, smiths, archers, healers need a lodge, scout camp, forge, range or chapel",
                "Bakers, innkeepers, merchants, scholars work at a bakery, tavern, market or school. Folk sleep at night",
                "Clay (Township), iron (Village, Mine) and gold veins (Town) need a bigger town. Herbs help healers",
                "Scouts roam the wilds and bring back supplies and lost people. Walk up to a find to take it yourself",
                "Mouse wheel or +/-  zoom     TAB or the x1-x8 buttons  game speed",
                "J / G  auto jobs / auto build     T  trade for crowns (caravan or Market)",
                "K              tech tree: research better tools, farming, weapons and laws",
                "X              return to the hall if you get boxed in   U upgrade   SPACE pause   H help", "",
                "Each family shares one house (hut or hall). Too many in one house lowers cozy. Settlers eat 2 food a dawn.",
                "Reach Castle and survive until dawn to win.  Lose the hall and it's over.", "",
                "Press any key to begin"])
        elif w.state != "playing":
            won = w.state == "won"
            self.draw_overlay([
                "VICTORY" if won else "CAMELOT HAS FALLEN", "",
                f"Days survived: {w.day}   Raids: {w.stats['raids']}   Camps burned: {w.stats['camps']}",
                f"Foes defeated: {w.stats['kills']}   Settlers joined: {w.stats['settlers']}",
                "", "Press R to start again"])

    def draw_camp(self, c):
        scr = self.screen
        sx, sy = self.to_screen(c.x, c.y)
        R = int(c.radius * self.zoom)
        if not (-R - 40 < sx < VIEW_W + R + 40 and -R - 40 < sy < VIEW_H + R + 40):
            return
        z = self.zoom
        pygame.draw.circle(scr, tuple(int(v * 0.5 + 60) for v in c.color), (sx, sy), R, 1)
        if c.stockade:
            pygame.draw.circle(scr, (110, 80, 50), (sx, sy), int(c.wall_r * z), max(2, int(4 * z)))
        if 0 < c.palisade < 1:          # palisade going up: stakes appear round the ring
            pygame.draw.arc(scr, (110, 80, 50), pygame.Rect(sx - c.wall_r * z, sy - c.wall_r * z,
                            c.wall_r * 2 * z, c.wall_r * 2 * z), 0, math.tau * c.palisade, max(2, int(4 * z)))
        for b in c.buildings:
            if b.kind == "palisade":
                continue
            px, py = self.to_screen(b.x, b.y)
            bw, bh = b.w * z, b.h * z
            rr = pygame.Rect(0, 0, bw, bh)
            rr.center = (px, py)
            if not b.built:
                pygame.draw.rect(scr, (150, 120, 80), rr, 1)
                done = rr.copy()
                done.height = int(bh * b.frac)
                done.bottom = rr.bottom
                pygame.draw.rect(scr, (120, 95, 65), done)
                self.bar(px - 14, rr.top - 6, 28, b.frac, (240, 200, 80))
            elif b.kind == "tower":
                pygame.draw.rect(scr, (90, 70, 50), (px - 7 * z, py - 16 * z, 14 * z, 24 * z))
                pygame.draw.rect(scr, c.color, (px - 9 * z, py - 20 * z, 18 * z, 6 * z))
            elif b.kind == "tent":
                pygame.draw.polygon(scr, (150, 125, 90), [(rr.left, rr.bottom), (rr.right, rr.bottom), (px, rr.top)])
                pygame.draw.polygon(scr, (40, 30, 20), [(rr.left, rr.bottom), (rr.right, rr.bottom), (px, rr.top)], 1)
            elif b.kind == "pen":
                pygame.draw.rect(scr, (110, 140, 70), rr)
                pygame.draw.rect(scr, (110, 80, 50), rr, 2)
            elif b.kind == "field":
                pygame.draw.rect(scr, (150, 130, 60), rr)
                for k in range(1, 4):
                    yy = rr.top + rr.height * k // 4
                    pygame.draw.line(scr, (110, 90, 40), (rr.left + 2, yy), (rr.right - 2, yy), 1)
            else:
                body = {"hut": (120, 90, 60), "longhouse": (100, 75, 50), "forge": (90, 85, 85)}[b.kind]
                pygame.draw.rect(scr, body, rr)
                pygame.draw.polygon(scr, tuple(int(v * 0.6) for v in c.color),
                                    [(rr.left - 2, rr.top + 4), (rr.right + 2, rr.top + 4), (px, rr.top - 8 * z)])
                pygame.draw.rect(scr, (40, 30, 20), rr, 1)
        if not c.built:
            self.bar(sx - 30, sy - 4, 60, c.progress / c.work, (240, 200, 80))
        if c.is_hamlet:                  # a hamlet: a road home and a banner pole instead of a great tent
            o = c.owner
            ox, oy = self.to_screen(o.x, o.y)
            pygame.draw.line(scr, (120, 100, 70), (sx, sy), (ox, oy), max(1, int(3 * z)))
        k = S.CAMP_CORE * z * (0.6 if c.is_hamlet else 1.0)
        pygame.draw.polygon(scr, c.color, [(sx - k, sy + k * 0.6), (sx + k, sy + k * 0.6), (sx, sy - k * 0.9)])
        pygame.draw.polygon(scr, (20, 15, 15), [(sx - k, sy + k * 0.6), (sx + k, sy + k * 0.6), (sx, sy - k * 0.9)], 2)
        pygame.draw.line(scr, (40, 30, 20), (sx, sy - k * 0.9), (sx, sy - k * 1.5), 2)
        pygame.draw.polygon(scr, c.color, [(sx, sy - k * 1.5), (sx + 14, sy - k * 1.35), (sx, sy - k * 1.2)])
        if c.hp < c.max_hp:
            self.bar(sx - 30, sy + k * 0.6 + 6, 60, c.hp / c.max_hp, (210, 70, 60))
        self.text(f"{c.name} ({c.title.lower()})", (sx, sy - k * 1.5 - 16), self.fs, (240, 170, 150), center=True)

    def draw_camp_card(self):
        w, scr, c = self.w, self.screen, self.camp
        rv = w.rivals
        mood = S.CAMP_MOODS[c.mood]
        lines = [(f"{c.title}" + (f" of {c.name}" if not c.is_post else f", part of {c.name}" if c.is_hamlet
                                  else f", an outpost of {c.name}"), COL["text"]),
                 (f"Temper: {mood['name']}, {mood['desc']}", (230, 160, 130)),
                 (rv.doing(c), (220, 190, 150)),
                 ("Stores: " + ", ".join(f"{int(v)} {k}" for k, v in c.owner.stock.items()) + f"   Workers {len(rv.folk_of(c.owner))}/{c.owner.housing()}", COL["dim"]),
                 (f"Mouths to feed {len(rv.mouths(c.owner))}, food for {rv.food_days(c.owner):.1f} days"
                  + (f". HUNGRY ({c.owner.starved} lost to hunger)" if c.owner.hungry else (f", {c.owner.starved} lost to hunger" if c.owner.starved else "")),
                  COL["bad"] if c.owner.hungry else COL["dim"]),
                 (f"Great tent {int(c.hp)}/{int(c.max_hp)}", COL["text"]),
                 (f"Defenders {len(rv.guards_of(c))}/{c.garrison_cap}   Towers {len(c.towers)}", COL["text"])]
        if not c.is_post:
            nxt = S.CAMP_LEVELS[c.level + 1]["need"] if c.level < len(S.CAMP_LEVELS) - 1 else None
            lines.append((f"Strength {int(c.strength)}" + (f" (grows at {nxt})" if nxt else " (at its peak)"), COL["dim"]))
            want = max(0, S.CAMP_HAMLETS[c.level] + mood["hamlets"])
            lines.append((f"Hamlets {len(c.hamlets())}/{want}" + ("" if want else " (wants none yet)"), COL["dim"]))
            goal = rv.border_goal(c)
            lines.append((f"Border reaches {int(c.radius)}" + (" and is pushing out" if goal > c.radius + 1 else " and is being pushed back" if goal < c.radius - 1
                          else f" (full size {S.CAMP_LEVELS[c.level]['radius']})" if goal >= S.CAMP_LEVELS[c.level]["radius"] else " (hemmed in)"), COL["dim"]))
            lines.append((f"Next attack: " + ("tonight" if c.nights <= 1 else f"in {c.nights} nights"), COL["bad"]))
        fighters = sum(1 for s in w.settlers if s.job in ("guard", "archer"))
        lines.append((f"You have {fighters} fighters. It would take about {math.ceil(rv.threat(c))}.", COL["gold"]))
        lines.append(("Kill their warriors to set them back; burn the tent to break them.", COL["dim"]))
        r = pygame.Rect(8, S.TOP_BAR + 22, 400, 62 + 17 * len(lines))
        self.camp_rect = r
        pygame.draw.rect(scr, (24, 22, 28), r)
        pygame.draw.rect(scr, c.color, r, 2)
        self.text(c.name[:1].upper() + c.name[1:], (r.x + 10, r.y + 6), self.f, COL["gold"])
        self.button((r.right - 24, r.y + 4, 20, 20), "x", lambda: setattr(self, "camp", None), True, "Close (Esc)", font=self.fs)
        y = r.y + 30
        for txt, col in lines:
            self.text(txt, (r.x + 10, y), self.fs, col)
            y += 17
        if w.war is c:
            self.button((r.x + 10, y + 4, 120, 22), "Call off", lambda: w.call_off(), True, "Bring your fighters home")
        else:
            def go():
                err = w.declare_war(c)
                if err:
                    self.flash(err)
            self.button((r.x + 10, y + 4, 120, 22), "Attack", go, True, "Send every guard and archer to burn it")

    def settler_at(self, x, y):
        near = [s for s in self.w.settlers if not s.indoors and dist2(s.x, s.y, x, y) < 144 / self.zoom]
        return min(near, key=lambda o: dist2(o.x, o.y, x, y)) if near else None

    def draw_person(self):
        """Person card: who they are, what they're doing, skill, mood, personality and people."""
        w, scr, s = self.w, self.screen, self.person
        m, k = s.mind, s.skills.get(s.job)
        by_id = {o.id: o for o in w.settlers}
        rel = [(by_id[i], b) for i, b in (m.bonds.items() if m else []) if i in by_id]
        partner = next((o for o, b in rel if b.partner), None)
        kin = [o for o, b in rel if b.kin and not b.partner]
        friends = sorted([(o, b) for o, b in rel if not b.partner and b.label in ("friend", "close friend")], key=lambda p: -p[1].affinity)
        rivals = [o for o, b in rel if b.label == "rival"]
        lines = []                                   # (text, colour)
        lines.append((person_doing(w, s), (170, 200, 240)))
        lines.append((f"Health {math.ceil(s.hp)}/{math.ceil(s.max_hp)}", COL["text"]))
        if m:
            word = "Happy" if m.mood >= 75 else "Content" if m.mood >= 55 else "Uneasy" if m.mood >= 35 else "Miserable"
            lines.append((f"Mood {round(m.mood)}: {word}" + (", grieving" if m.grief > 5 else "") + f". Works x{w.mood_mult(s):.2f} for it", COL["good"] if m.mood >= 55 else COL["bad"] if m.mood < 35 else COL["gold"]))
        life = w.lifespan(s)
        lines.append((f"Age {int(s.age)}" + (", an elder" if s.age >= S.ELDER_AGE else "") + f". Health: {w.health_word(s)}"
                      + ("" if s.child else f", likely to live to about {int(life)}"), COL["gold"] if life - s.age < 4 else COL["text"]))
        if s.child:
            left = S.CHILD_DAYS - (w.day - s.born)
            lines.append((f"Born on day {s.born}. Turns {S.ADULT_AGE} and can work in {max(1, left)} day{'s' if left > 1 else ''}", (250, 200, 215)))
        elif s.job != "idle":
            kk = k or [1, 0, 0]
            done = kk[0] >= S.SKILL_MAX and kk[1] >= S.SKILL_STARS_MAX
            pct = 100 if done else int(100 * kk[2] / w.skill_need(kk[0], kk[1]))
            nxt = "fully prestiged" if done else (f"{pct}% to level {kk[0] + 1}" if kk[0] < S.SKILL_MAX else f"{pct}% to star {kk[1] + 1}")
            lines.append((f"Skill {skill_str(kk)}, {nxt}. Works at x{w.skill(s):.2f}", (150, 200, 255)))
        if s.job in S.GEAR:
            have = [dict(weapons="weapon", bows="bow", armor="armor")[g] for g in S.GEAR[s.job] if g in s.gear]
            miss = [dict(weapons="weapon", bows="bow", armor="armor")[g] for g in S.GEAR[s.job] if g not in s.gear]
            lines.append(("Gear: " + (", ".join(have) if have else "none") + (f" (no {', '.join(miss)} in store)" if miss else ""),
                          COL["good"] if not miss else COL["gold"]))
        other = sorted(((v[1], v[0], j) for j, v in s.skills.items() if j != s.job and (v[0] > 1 or v[1])), reverse=True)[:3]
        if other:
            lines.append(("Also: " + ", ".join(f"{S.JOB_NAMES[j].lower()} {lv}" + (f" ({st} star)" if st else "") for st, lv, j in other), COL["dim"]))
        if m:
            words = [TRAIT_WORDS[t][0 if m.traits[t] >= 0.5 else 1] for t in S.TRAITS]
            lines.append(("Personality: " + ", ".join(words), COL["text"]))
            lines.append((f"Loves {S.JOB_NAMES[m.likes].lower()} work, dislikes {S.JOB_NAMES[m.dislikes].lower()} work. {m.quirk.capitalize()}.", COL["text"]))
        home = ("the hall" if s.home is w.hall else "the palace" if s.home.kind == "palace" else "a hut") if s.home else None
        lines.append((f"Lives in {home}" + (" (crowded)" if w.crowded(s.home) else "") if home else "No home yet", COL["text"]))
        L = w.leader
        if s.royal == "consort":
            lines.append((f"Wed to {L.title} {L.name} on day {L.wed_day}. {L.kids} royal child{'ren' if L.kids != 1 else ''}", (230, 200, 120)))
        elif s.royal == "heir":
            line = w.heirs().index(s) + 1 if s in w.heirs() else 0
            lines.append(("Heir to the throne" if line == 1 else f"Number {line} in line to the throne", (230, 200, 120)))
        elif s.royal == "dowager":
            lines.append(("Widowed royal, lives at court", (230, 200, 120)))
        elif w.can_wed(s):
            lines.append((f"Single: could marry {L.title} {L.name} (Wed button)", (230, 200, 120)))
        if partner or kin:
            lines.append(((f"Partner: {partner.name}. " if partner else "") + (("Family: " + ", ".join(o.name for o in kin[:4])) if kin else ""), (245, 170, 190)))
        if friends:
            lines.append(("Friends: " + ", ".join(o.name + (" (close)" if b.label == "close friend" else "") for o, b in friends[:4]), COL["good"]))
        if rivals:
            lines.append(("Rivals: " + ", ".join(o.name for o in rivals[:4]), COL["bad"]))
        for t, txt in (list(reversed(m.memories[-3:])) if m else []):
            lines.append((f"- {txt[0].upper() + txt[1:]}", COL["dim"]))
        tree = w.family_tree(s) if self.person_tab == "family" else None
        if tree:
            rows, links, other = tree
            r = pygame.Rect(8, S.TOP_BAR + 22, 340, 76 + 50 * len(rows) + (20 if other else 0) + (0 if any(lb for lb, _ in rows) else 20) + 18)
        else:
            r = pygame.Rect(8, S.TOP_BAR + 22, 340, 76 + 17 * len(lines))
        self.person_rect = r
        pygame.draw.rect(scr, (24, 22, 28), r)
        pygame.draw.rect(scr, COL["gold"], r, 1)
        pygame.draw.circle(scr, (20, 20, 20), (r.x + 22, r.y + 22), 13)
        pygame.draw.circle(scr, S.JOB_COLORS[s.job], (r.x + 22, r.y + 22), 12)
        self.text(s.name, (r.x + 42, r.y + 6), self.f, COL["gold"])
        self.text(S.JOB_NAMES[s.job] + (f", level {k[0]}" + (f", {k[1]} star{'s' if k[1] > 1 else ''}" if k[1] else "") if k and s.job not in ("idle", "child") else ""),
                  (r.x + 42, r.y + 26), self.fs, COL["text"])
        self.button((r.right - 24, r.y + 4, 20, 20), "x", lambda: (setattr(self, "person", None), setattr(self, "follow", False)), True, "Close (Esc)", font=self.fs)
        self.button((r.right - 90, r.y + 4, 62, 20), "Following" if self.follow else "Follow", lambda: setattr(self, "follow", not self.follow), True,
                    "Keep the camera on this person", selected=self.follow, font=self.fs)
        if w.can_wed(s):
            self.button((r.right - 158, r.y + 4, 64, 20), "Wed hero", lambda: w.wed(s), True,
                        f"Marry {s.name} to {w.leader.title} {w.leader.name}: they become royal and have princes and princesses", font=self.fs)
        for i, (tab, label) in enumerate((("about", "About"), ("family", "Family tree"))):
            self.button((r.x + 10 + i * 96, r.y + 46, 92, 20), label, lambda tab=tab: setattr(self, "person_tab", tab), True,
                        "", selected=self.person_tab == tab, font=self.fs)
        y = r.y + 72
        if tree:
            self.draw_tree(r, y, s, rows, links, other)
            return
        for txt, col in lines:
            self.text(txt, (r.x + 10, y), self.fs, col)
            y += 17

    def draw_hero(self):
        """Hero card: About (who he is, his stats and buffs) and Skills (his own tree of personal buffs and colony passives)."""
        w, scr, L = self.w, self.screen, self.w.leader
        skills = self.hero_tab == "skills"
        nb = len(S.HERO_BRANCHES)
        tiers = max(v["tier"] for v in S.HERO_SKILLS.values())
        lines = []
        if not skills:
            pct = 100 if L.level >= S.HERO_MAX else int(100 * L.xp / w.hero_need(L.level))
            what = ("Fallen, back soon" if not L.alive else L.doing) if w.hero_auto else "Under your command"
            lines.append((what, (170, 200, 240)))
            lines.append((f"Level {L.level}/{S.HERO_MAX}" + ("" if L.level >= S.HERO_MAX else f", {pct}% to level {L.level + 1}")
                          + f". Learned {int(L.xp_self)} xp on his own, {int(L.xp_you)} under you", (200, 190, 240)))
            lines.append((f"Health {math.ceil(max(0, L.hp))}/{math.ceil(L.max_hp)}. Damage {w.hero_dmg:.0f}. Works x{w.hero_work:.2f}", COL["text"]))
            c = w.consort
            lines.append((f"Age {int(L.age)}, reign {L.reign}. " + (f"Wed to {w.plain_name(c)} on day {L.wed_day}" if c else "Unwed"), COL["text"]))
            hs = w.heirs()
            if hs:
                lines.append(("Heirs: " + ", ".join(w.plain_name(h) for h in hs[:4]), (230, 200, 120)))
            pts = w.hero_points()
            lines.append((f"{len(w.hero_skills)} skills learned, {pts} point{'s' if pts != 1 else ''} to spend" +
                          (" (he spends them himself at dawn)" if pts and w.hero_auto else ""), COL["gold"] if pts else COL["dim"]))
            me = [S.HERO_ME_TEXT[k].format(v) for (side, k), v in sorted(w.hb.items()) if side == "me"]
            town = [S.HERO_TOWN_TEXT[k].format(v) for (side, k), v in sorted(w.hb.items()) if side == "town"]
            for i in range(0, max(1, len(me)), 3):
                lines.append((("Himself: " if i == 0 else "    ") + (", ".join(me[i:i + 3]) if me else "no skills yet"), COL["good"] if me else COL["dim"]))
            for i in range(0, max(1, len(town)), 3):
                lines.append((("Colony: " if i == 0 else "    ") + (", ".join(town[i:i + 3]) if town else "no passives yet"), COL["good"] if town else COL["dim"]))
            r = pygame.Rect(8, S.TOP_BAR + 22, 430, 76 + 17 * len(lines))
        else:
            r = pygame.Rect(8, S.TOP_BAR + 22, 430, 76 + 40 + tiers * 46 + 4)
        self.hero_rect = r
        pygame.draw.rect(scr, (24, 22, 28), r)
        pygame.draw.rect(scr, COL["gold"], r, 1)
        pygame.draw.circle(scr, (20, 20, 20), (r.x + 22, r.y + 22), 13)
        pygame.draw.circle(scr, (235, 200, 90), (r.x + 22, r.y + 22), 12)
        self.text(f"{L.title} {L.name}", (r.x + 42, r.y + 6), self.f, COL["gold"])
        self.text(f"Your hero, level {L.level}", (r.x + 42, r.y + 26), self.fs, COL["text"])
        self.button((r.right - 24, r.y + 4, 20, 20), "x", lambda: setattr(self, "hero_card", False), True, "Close (Esc)", font=self.fs)
        self.button((r.right - 90, r.y + 4, 62, 20), "Watching" if self.watch_hero else "Watch", lambda: setattr(self, "watch_hero", not self.watch_hero),
                    w.hero_auto, "Keep the camera on your hero", selected=self.watch_hero and w.hero_auto, font=self.fs)
        pts = w.hero_points()
        for i, (tab, label) in enumerate((("about", "About"), ("skills", f"Skills ({pts})" if pts else "Skills"))):
            self.button((r.x + 10 + i * 96, r.y + 46, 92, 20), label, lambda tab=tab: setattr(self, "hero_tab", tab), True,
                        "", selected=self.hero_tab == tab, font=self.fs)
        y = r.y + 72
        if not skills:
            for txt, col in lines:
                self.text(txt, (r.x + 10, y), self.fs, col)
                y += 17
            return
        self.text(f"{pts} point{'s' if pts != 1 else ''} to spend (one per level). Skills buff him and the colony",
                  (r.x + 10, y), self.fs, COL["gold"] if pts else COL["dim"])
        y += 20
        cw = (r.w - 20) // nb
        for b, bname in enumerate(S.HERO_BRANCHES):
            col = S.HERO_BRANCH_COLORS[b]
            x = r.x + 10 + b * cw
            self.text(bname, (x + cw // 2, y), self.fs, col, center=True)
        y += 20
        for sid, sp in S.HERO_SKILLS.items():
            b = sp["branch"]
            col = S.HERO_BRANCH_COLORS[b]
            box = pygame.Rect(r.x + 10 + b * cw + 3, y + (sp["tier"] - 1) * 46, cw - 6, 40)
            if sp["tier"] > 1:
                pygame.draw.line(scr, col if sid in w.hero_skills else (70, 66, 74), (box.centerx, box.y - 6), (box.centerx, box.y), 2)
            st = w.hero_skill_state(sid)
            fx = [S.HERO_ME_TEXT[k].format(v) for k, v in sp["me"].items()]
            tx = [S.HERO_TOWN_TEXT[k].format(v) for k, v in sp["town"].items()]
            tip = f"{sp['name']} ({S.HERO_BRANCHES[b]}). Hero: {', '.join(fx) or 'nothing'}. Colony: {', '.join(tx)}. " + \
                  {"have": "Learned", "ready": f"Click to learn ({sp['cost']} point{'s' if sp['cost'] > 1 else ''})",
                   "poor": f"Needs {sp['cost']} points", "locked": f"Needs hero level {sp['lvl']} and the skill above it"}[st]
            if st == "ready":
                self.button(box, "", lambda sid=sid: w.hero_learn(sid), True, tip)
                pygame.draw.rect(scr, col, box, 2, border_radius=4)
            else:
                bg = tuple(int(c * 0.35) for c in col) if st == "have" else (34, 32, 38)
                pygame.draw.rect(scr, bg, box, border_radius=4)
                pygame.draw.rect(scr, col if st == "have" else (70, 66, 74), box, 1, border_radius=4)
                if box.collidepoint(self.mouse_pos()):
                    self.tooltip = tip
            tc = COL["gold"] if st == "have" else COL["text"] if st in ("ready", "poor") else COL["dim"]
            self.text(sp["name"], (box.centerx, box.y + 5), self.fs, tc, center=True)
            sub = (tx[0] if tx else "") if st == "have" else f"Lvl {sp['lvl']}, {sp['cost']} pt{'s' if sp['cost'] > 1 else ''}"
            while self.fs.size(sub)[0] > box.w - 6:
                sub = sub[:-2]
            self.text(sub, (box.centerx, box.y + 21), self.fs, col if st != "locked" else COL["dim"], center=True)

    def draw_tree(self, r, y, s, rows, links, other):
        """Family tree tab: one row per generation, lines from parents to children. Click someone to see them."""
        w, scr = self.w, self.screen
        alive = {o.id: o for o in w.settlers}
        bw, gap = 72, 12
        pos = {}
        for label, ids in rows:
            ids = ids[:4]
            if label:
                self.text(label, (r.x + 10, y), self.fs, COL["dim"])
            x0 = r.centerx - (len(ids) * (bw + gap) - gap) // 2
            for j, i in enumerate(ids):
                pos[i] = pygame.Rect(x0 + j * (bw + gap), y + 14, bw, 30)
            y += 50
        for ln in links:
            if ln[0] == "partner":
                a, b = pos.get(ln[1]), pos.get(ln[2])
                if a and b:
                    l, rr = (a, b) if a.x < b.x else (b, a)
                    pygame.draw.line(scr, (245, 170, 190), (l.right, l.centery), (rr.x, rr.centery), 2)
                continue
            p, c = pos.get(ln[0]), pos.get(ln[1])
            if p and c:
                ps = [pos[q] for q in w.folk[ln[1]]["parents"] if q in pos]
                if len(ps) == 2 and ps[0].y == ps[1].y:      # both parents shown: one line from between them
                    if p is not ps[0]:
                        continue
                    top = ((ps[0].centerx + ps[1].centerx) // 2, ps[0].centery)
                else:
                    top = p.midbottom
                pygame.draw.line(scr, (120, 110, 90), top, c.midtop, 1)
        for i, box in pos.items():
            rec, o = w.folk[i], alive.get(i)
            me = i == s.id
            if o is not None and not me:
                self.button(box, "", lambda o=o: setattr(self, "person", o), True, f"Show {o.name}")
            else:
                pygame.draw.rect(scr, (60, 52, 40) if me else (34, 32, 38), box, border_radius=4)
                pygame.draw.rect(scr, COL["gold"] if me else (70, 66, 74), box, 1, border_radius=4)
            L = w.leader
            ruler = i == L.folk_id
            words = rec["name"].split(" ", 1)
            royal = len(words) == 2 and words[0] in ("King", "Queen", "Prince", "Princess", "Consort")
            nm = words[1] if royal else rec["name"]            # titles show by colour and on the line below
            age = o.age if o else (L.age if ruler else None)
            col = COL["gold"] if me else (230, 200, 120) if royal and (o or ruler) else COL["text"] if o or ruler else COL["dim"]
            self.text(nm + (f", {int(age)}" if age is not None else ""), (box.centerx, box.y + 8), self.fs, col, center=True)
            if ruler:
                sub = f"{L.title}, ruling"
            elif o:
                sub = (words[0] + ", child" if royal else "Child") if o.child else (words[0] if royal else S.JOB_NAMES[o.job])
            else:
                sub = (f"{words[0] + ', d.' if royal else 'died at'} {rec.get('age', '?')}" if rec["gone"] in ("died", "old age") else "left")
            self.text(sub, (box.centerx, box.y + 22), self.fs, (250, 200, 215) if o and o.child else (200, 175, 110) if royal else COL["dim"], center=True)
        if not any(label for label, _ in rows):
            self.text("No parents or children here yet", (r.x + 10, y + 2), self.fs, COL["dim"])
            y += 20
        if other:
            self.text("Other kin here: " + ", ".join(o.name for o in other[:5]) + (f" +{len(other) - 5}" if len(other) > 5 else ""),
                      (r.x + 10, y + 2), self.fs, (245, 170, 190))

    def draw_pick(self):
        w, scr, b = self.w, self.screen, self.pick
        spec = S.BUILDINGS[b.kind]
        r = PICK_RECT
        pygame.draw.rect(scr, (24, 22, 28), r)
        pygame.draw.rect(scr, COL["gold"], r, 1)
        x, y = r.x + 10, r.y + 6
        self.text(f"{spec['name']}  level {b.level}/3", (x, y), self.f, COL["gold"])
        self.button((r.right - 24, r.y + 4, 20, 20), "x", lambda: setattr(self, "pick", None), True, "Close (Esc)", font=self.fs)
        y += 22
        if not b.built:
            self.text("Under construction", (x, y), self.fs, COL["dim"])
            return
        desc = S.UPGRADE_DESC.get(b.kind, "")
        cz = S.COZY_POINTS.get(b.kind, 0)
        self.text(f"Health {int(b.hp)}/{int(b.max_hp)}" + (f"   Cozy +{cz * b.level}" if cz else ""), (x, y), self.fs, COL["dim"])
        y += 16
        if b.kind == "hut":
            occ = w.occupants(b)
            fams = [f for f in w.households() if f[0].home is b]
            names = [w.family_name(f) for f in fams]
            who = (", ".join(names[:2]) + f" +{len(names) - 2} more") if len(names) > 2 else (", ".join(names) or "no one yet")
            crowd = len(occ) > w.room(b)
            self.text(f"Home of {who} ({len(occ)}/{w.room(b)})" + ("  crowded!" if crowd else ""), (x, y), self.fs,
                      COL["bad"] if crowd else COL["good"])
            y += 16
        for ln in self.wrap("Each level: " + desc, r.w - 20, self.fs):
            self.text(ln, (x, y), self.fs)
            y += 15
        cost = w.building_upgrade_cost(b)
        if cost is None:
            self.text("Fully upgraded", (x, r.bottom - 26), self.fs, COL["good"])
            return
        err = w.building_upgrade_error(b)
        self.text("Cost: " + self.cost_str(cost), (x, r.bottom - 48), self.fs,
                  COL["good"] if w.can_afford(cost) else COL["bad"])
        self.button((x, r.bottom - 30, r.w - 20, 24), f"[Y] Upgrade to level {b.level + 1}", self.upgrade_pick,
                    err is None, err or "Upgrade this building", font=self.fs)

    def draw_build_menu(self):
        """A tab per group, a button per building with its hotkey and cost."""
        w, scr = self.w, self.screen
        r = build_menu_rect()
        tab = getattr(self, "build_tab", 0)
        pygame.draw.rect(scr, (24, 22, 28), r, border_radius=6)
        pygame.draw.rect(scr, (120, 110, 90), r, 2, border_radius=6)
        tw = (r.w - 60) // len(BUILD_GROUPS)
        for i, (name, ks) in enumerate(BUILD_GROUPS):
            ready = sum(1 for k in ks if S.BUILDINGS[k]["tier"] <= w.tier)
            self.button((r.x + 10 + i * tw, r.y + 8, tw - 6, 26), f"{name} ({ready})", lambda i=i: setattr(self, "build_tab", i),
                        True, f"{ready} of {len(ks)} open at your tier", selected=(tab == i), font=self.fs)
        self.button((r.right - 42, r.y + 8, 30, 26), "x", lambda: setattr(self, "build_open", False), True, "Close (Esc)")
        for i, k in enumerate(BUILD_GROUPS[tab][1]):
            spec = S.BUILDINGS[k]
            locked = spec["tier"] > w.tier
            cost = w.build_cost(k)
            rect = pygame.Rect(r.x + 10 + (i % BMENU_COLS) * (BMENU_BW + 6), r.y + 44 + (i // BMENU_COLS) * (BMENU_BH + 6),
                               BMENU_BW, BMENU_BH)
            def pick(k=k):
                self.sel = None if self.sel == k else k
                self.build_open = False
            self.button(rect, "", pick, not locked, f"{spec['name']}: {spec['desc']}. Costs {self.cost_str(cost)}",
                        selected=(self.sel == k))
            pygame.draw.rect(scr, spec["color"], (rect.x + 8, rect.y + 8, 12, 12))
            n = w.count(k, sites=True)
            self.text(spec["name"] + (f"  ({n})" if n else ""), (rect.x + 26, rect.y + 5), self.fs,
                      COL["dim"] if locked else COL["text"])
            if spec["key"]:
                pygame.draw.rect(scr, (42, 38, 48), (rect.right - 26, rect.y + 5, 20, 18), border_radius=3)
                self.text(spec["key"], (rect.right - 16, rect.y + 14), self.fs, COL["gold"], center=True)
            if locked:
                self.text(f"needs {S.TIERS[spec['tier']]['name']}", (rect.x + 8, rect.y + 26), self.fs, COL["bad"])
            else:
                cs = self.cost_str(cost)
                while self.fs.size(cs)[0] > rect.w - 14 and len(cs) > 4:
                    cs = cs[:-2].rstrip() + "…" if not cs.endswith("…") else cs[:-2] + "…"
                self.text(cs, (rect.x + 8, rect.y + 26), self.fs, COL["good"] if w.can_afford(cost) else COL["bad"])
        self.text("Hover a building to see what it does. Esc or a click outside closes this.", (r.x + 12, r.bottom - 22),
                  self.fs, COL["dim"])

    def draw_econ(self):
        """The economy: every good with stock, made and used yesterday and its price; then each workshop."""
        w, scr = self.w, self.screen
        r = ECON_RECT
        pygame.draw.rect(scr, (24, 22, 28), r, border_radius=6)
        pygame.draw.rect(scr, (120, 110, 90), r, 2, border_radius=6)
        self.text("Economy", (r.x + 16, r.y + 10), self.fb, COL["gold"])
        self.button((r.right - 30, r.y + 8, 22, 22), "x", lambda: setattr(self, "econ", False), True, "Close (E)", font=self.fs)
        partners = w.trade.partners() or w.trade.communities
        y = r.y + 46
        for i, h in enumerate(("Good", "Stock", "Made", "Used", "Sells for")):
            self.text(h, (r.x + 18 + (0, 110, 170, 230, 290)[i], y), self.fs, COL["dim"])
        self.text("Yesterday's figures. Prices per unit at the best neighbour.", (r.x + 380, y), self.fs, COL["dim"])
        y += 18
        for g in S.RESOURCES:
            pygame.draw.circle(scr, RES_COL[g], (r.x + 24, y + 8), 5)
            self.text(g.capitalize(), (r.x + 34, y), self.fs, COL["text"])
            self.text(str(w.res[g]), (r.x + 128, y), self.fs, COL["text"])
            self.text(str(w.made_last.get(g, 0)), (r.x + 188, y), self.fs, COL["good"])
            self.text(str(w.used_last.get(g, 0)), (r.x + 248, y), self.fs, COL["bad"])
            if g in S.TRADE_GOODS and partners:
                self.text(f"{max(c.sell_price(g) for c in partners):.1f}", (r.x + 308, y), self.fs, COL["gold"])
            y += 17
        x, y = r.x + 380, r.y + 84
        self.text("Workshops", (x, y), self.f, COL["gold"])
        y += 22
        for kind, rec in S.RECIPES.items():
            spec = S.BUILDINGS[kind]
            n = w.count(kind)
            workers = [s for s in w.settlers if s.job == rec["job"]]
            ins = " + ".join(f"{v} {g}" for g, v in rec["inp"].items()) or "sheep"
            outs = " + ".join(f"{v} {g}" for g, v in rec["out"].items())
            col = COL["text"] if n else COL["dim"]
            self.text(f"{spec['name']} x{n}" + (f", {len(workers)} {S.JOB_NAMES[rec['job']].lower()}s" if n else f" (needs {S.TIERS[spec['tier']]['name']})" if spec['tier'] > w.tier else " (none built)"), (x, y), self.fs, col)
            y += 15
            short = n and workers and not any(s.working for s in workers)
            self.text(f"  {ins} -> {outs}" + ("   waiting for goods" if short else ""), (x, y), self.fs, COL["bad"] if short else COL["dim"])
            y += 19
        y += 6
        self.text("What made goods do", (x, y), self.f, COL["gold"])
        y += 20
        for line in (f"Tools: all work x{S.TOOL_BOOST} while you have some", f"Cloth: +1 cozy per {S.CLOTH_COZY} people",
                     f"Ale: +{S.ALE_COZY} cozy per tavern", "Planks, bricks: buildings and upgrades",
                     f"Weapons x{S.WEAPON_DAMAGE} guard damage, bows x{S.BOW_DAMAGE} archer damage",
                     f"Armor: x{S.ARMOR_HP} health for guards and archers", "Everything sells for crowns (T)"):
            self.text(line, (x, y), self.fs, COL["dim"])
            y += 16

    def draw_trade(self):
        w, scr = self.w, self.screen
        partners = w.trade.partners()
        if not partners:
            return
        self.trade_i %= len(partners)
        c = partners[self.trade_i]
        r = TRADE_RECT
        pygame.draw.rect(scr, (24, 22, 28), r, border_radius=6)
        pygame.draw.rect(scr, (120, 110, 90), r, 2, border_radius=6)
        self.text(f"Trade with {c.name}", (r.x + 16, r.y + 12), self.fb, COL["gold"])
        self.text(f"{c.size} people   relations {c.relation}/100   you have {w.res['crowns']} crowns",
                  (r.x + 18, r.y + 44), self.fs, COL["dim"])
        if len(partners) > 1:
            self.button((r.right - 132, r.y + 12, 36, 26), "<", lambda: setattr(self, "trade_i", self.trade_i - 1), True,
                        "Previous neighbour", font=self.f)
            self.button((r.right - 92, r.y + 12, 36, 26), ">", lambda: setattr(self, "trade_i", self.trade_i + 1), True,
                        "Next neighbour", font=self.f)
        y = r.y + 72
        self.text("Good", (r.x + 18, y), self.fs, COL["dim"])
        self.text("You have", (r.x + 120, y), self.fs, COL["dim"])
        self.text(f"Sell {S.TRADE_LOT}", (r.x + 230, y), self.fs, COL["dim"])
        self.text(f"Buy {S.TRADE_LOT}", (r.x + 390, y), self.fs, COL["dim"])
        y += 22
        for g in S.TRADE_GOODS:
            pygame.draw.circle(scr, RES_COL[g], (r.x + 24, y + 11), 6)
            self.text(g.capitalize(), (r.x + 36, y + 3), self.f)
            self.text(str(w.res[g]), (r.x + 120, y + 3), self.f)
            sp, bp = c.lot_sell(g), c.lot_buy(g)
            self.button((r.x + 220, y, 140, 22), f"+{sp} crowns", lambda g=g: self.flash(w.trade.sell(c, g) or ""),
                        w.res[g] >= 1, f"Sell up to {S.TRADE_LOT} {g}", font=self.fs)
            self.button((r.x + 380, y, 140, 22), f"-{bp} crowns", lambda g=g: self.flash(w.trade.buy(c, g) or ""),
                        w.res["crowns"] >= bp, f"Buy {S.TRADE_LOT} {g}", font=self.fs)
            y += 25
        how = "Your Market trades with every neighbour." if w.trade.has_market else \
            f"The caravan leaves in {max(0, int(w.trade.caravan.stay))}s. A Market lets you trade any time."
        self.text(how, (r.x + 18, r.bottom - 44), self.fs, COL["dim"])
        self.text("Prices fall as you flood a market and recover each dawn. Trade improves relations.",
                  (r.x + 18, r.bottom - 26), self.fs, COL["dim"])
        self.button((r.right - 46, r.y + 12, 30, 26), "x", lambda: setattr(self, "trading", False), True, "Close (T)",
                    font=self.f)

    # ---------------------------------------------------------------- tech tree
    def tech_box(self, tid):
        t = S.TECHS[tid]
        return pygame.Rect(TECH_RECT.x + 118 + t["col"] * 188, TECH_RECT.y + 58 + t["branch"] * 118, 176, 106)

    def wrap(self, msg, maxw, font):
        lines, line = [], ""
        for wd in msg.split():
            if font.size(line + " " + wd)[0] > maxw:
                lines.append(line)
                line = wd
            else:
                line = (line + " " + wd).strip()
        lines.append(line)
        return lines

    def draw_tech(self):
        w, scr, T, r = self.w, self.screen, self.w.tech, TECH_RECT
        pygame.draw.rect(scr, (22, 20, 26), r, border_radius=8)
        pygame.draw.rect(scr, (120, 110, 90), r, 2, border_radius=8)
        self.text("Tech tree", (r.x + 18, r.y + 14), self.fb, COL["gold"])
        if T.current:
            t = S.TECHS[T.current]
            head = f"Researching {t['name']}: {math.ceil(t['time'] - T.t)}s left. Right-click it to cancel (full refund)."
        else:
            head = "Pick one thing to research. You pay up front and it takes game time. The game is paused while this is open."
        self.text(head, (r.x + 150, r.y + 20), self.fs, COL["dim"])
        self.button((r.right - 46, r.y + 12, 30, 26), "x", lambda: setattr(self, "teching", False), True, "Close (K)",
                    font=self.f)
        for i, name in enumerate(S.TECH_BRANCHES):
            y = r.y + 58 + i * 118
            lane = pygame.Surface((r.w - 24, 114), pygame.SRCALPHA)
            lane.fill((*BRANCH_COL[i], 26))
            scr.blit(lane, (r.x + 12, y - 4))
            self.text(name, (r.x + 20, y + 44), self.f, tuple(min(255, int(c * 1.4)) for c in BRANCH_COL[i]))
        for tid, t in S.TECHS.items():
            for req in t["req"]:
                a, b = self.tech_box(req), self.tech_box(tid)
                known = T.has(req)
                pygame.draw.line(scr, (240, 205, 80) if known else (90, 87, 82), a.midright, b.midleft, 3 if known else 2)
        mx, my = self.mouse_pos()
        for tid, t in S.TECHS.items():
            box = self.tech_box(tid)
            err, done, cur = T.error(tid), T.has(tid), T.current == tid
            avail = err is None
            gated = not done and not cur and (t["tier"] > w.tier or any(not T.has(q) for q in t["req"]))
            hover = box.collidepoint(mx, my)
            fill = (90, 75, 30) if done else (40, 60, 90) if cur else (70, 80, 60) if hover and avail else (40, 37, 46)
            edge = (240, 205, 80) if done else (120, 168, 232) if cur else (120, 210, 120) if avail else \
                (74, 70, 82) if gated else (138, 128, 112)
            pygame.draw.rect(scr, fill, box, border_radius=6)
            pygame.draw.rect(scr, edge, box, 2 if (done or cur or avail) else 1, border_radius=6)
            pygame.draw.circle(scr, tuple(int(c * 0.6) for c in BRANCH_COL[t["branch"]]), (box.x + 20, box.y + 22), 13)
            nf = self.f if self.f.size(t["name"])[0] <= box.w - 44 else self.fs
            self.text(t["name"], (box.x + 40, box.y + 10), nf, COL["dim"] if gated else COL["text"])
            for i, ln in enumerate(self.wrap(t["desc"], box.w - 14, self.fs)[:3]):
                self.text(ln, (box.x + 7, box.y + 33 + i * 14), self.fs, (120, 116, 110) if gated else (210, 205, 190))
            if done:
                st, sc = "Known", COL["gold"]
            elif cur:
                st, sc = f"Researching {int(T.frac * 100)}%", (150, 190, 240)
                pygame.draw.rect(scr, (120, 170, 230), (box.x + 8, box.bottom - 10, int((box.w - 16) * T.frac), 4))
            elif t["tier"] > w.tier:
                st, sc = f"Needs {S.TIERS[t['tier']]['name']}", COL["bad"]
            elif any(not T.has(q) for q in t["req"]):
                st, sc = "Needs " + ", ".join(S.TECHS[q]["name"] for q in t["req"] if not T.has(q)), COL["bad"]
            else:
                st = self.cost_str(t["cost"]) + f"   {t['time']}s"
                sc = COL["good"] if w.can_afford(t["cost"]) else COL["bad"]
            while self.fs.size(st)[0] > box.w - 12 and len(st) > 4:
                st = st[:-2].rstrip() + "…" if not st.endswith("…") else st[:-2] + "…"
            self.text(st, (box.x + 8, box.bottom - (26 if cur else 21)), self.fs, sc)
            if not done and not cur:
                def start(tid=tid):
                    err = T.start(tid)
                    self.flash(err or f"Researching {S.TECHS[tid]['name']}")
                self.buttons.append((box, start, ""))
            if hover:
                after = (", after " + " and ".join(S.TECHS[q]["name"] for q in t["req"])) if t["req"] else ""
                self.tooltip = f"{t['name']}: {t['desc']}. Costs {self.cost_str(t['cost'])}, takes {t['time']}s{after}."
        self.text(f"Known {len(T.done)} of {len(S.TECHS)}.  Later techs open up as your settlement grows.",
                  (r.x + 18, r.bottom - 22), self.fs, COL["dim"])

    def draw_overlay(self, lines):
        ov = pygame.Surface((S.SCREEN_W, S.SCREEN_H), pygame.SRCALPHA)
        ov.fill((10, 10, 15, 215))
        self.screen.blit(ov, (0, 0))
        y = 90 if len(lines) < 18 else 40
        lh = min(26, (S.SCREEN_H - y - 70) / max(1, len(lines) - 1))   # long help squeezes to fit
        font = self.f if lh >= 22 else self.fs
        for i, ln in enumerate(lines):
            if i == 0:
                self.text(ln, (S.SCREEN_W // 2, y), self.fh, COL["gold"], center=True)
                y += 50
            else:
                self.text(ln, (S.SCREEN_W // 2, int(y)), font, center=True)
                y += lh

    # ---------------------------------------------------------------- loop
    def run(self):
        while True:
            dt = min(0.05, self.clock.tick(S.FPS) / 1000)
            for ev in pygame.event.get():
                if ev.type == pygame.QUIT:
                    pygame.quit()
                    return
                if self.help and ev.type == pygame.KEYDOWN:
                    self.help = False
                    continue
                self.handle_event(ev)
            self.update(dt)
            self.draw_world()
            self.draw_ui()
            self.window.blit(pygame.transform.smoothscale(self.screen, self.window.get_size())
                             if self.window.get_size() != self.screen.get_size() else self.screen, (0, 0))
            pygame.display.flip()


if __name__ == "__main__":
    Game().run()
