"""Renders a few frames headless and saves a screenshot to check the UI draws without errors."""
import os
os.environ["SDL_VIDEODRIVER"] = "dummy"
os.environ["SDL_AUDIODRIVER"] = "dummy"
import pygame
from main import Game
g = Game(headless=True)
g.help = False
for i in range(600):
    g.w.update(1/30, (1, 0) if i < 200 else (0, 1), True)
g.w.res.update(wood=500, stone=500, food=100, gold=100)
g.w.build("hut", g.w.hall.x + 100, g.w.hall.y)
g.w.build("farm", g.w.hall.x - 120, g.w.hall.y)
g.w.upgrade()
g.w.build("tower", g.w.hall.x, g.w.hall.y - 120)
g.sel = "hut"
g.w.phase_t = 1000; g.w.update(0.1)
for _ in range(60):
    g.update(1/30); g.draw_world(); g.draw_ui()
pygame.image.save(g.screen, "/tmp/camelot_shot.png")
g.help = True; g.draw_world(); g.draw_ui()
pygame.image.save(g.screen, "/tmp/camelot_help.png")
print("ui ok")
