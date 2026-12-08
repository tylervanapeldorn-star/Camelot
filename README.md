# Camelot (prototype)

Start with nothing, grow a camp into a castle, and defend it with the people who join you.

## Run
    pip install pygame-ce
    python main.py

## Controls
- WASD / arrows: move your leader (auto-attacks foes in reach)
- Hold SPACE: gather from nearby trees, rocks and berries
- 1-9 or click the bottom bar: choose a building, click to place, right-click a building to remove it. Drag to paint walls.
- Jobs panel (right): set how many woodcutters, masons, farmers and guards you want. New settlers fill the gaps.
- U: upgrade the settlement. TAB: game speed. P: pause. H: help. R: restart after a win or loss.

## Loop
Gather -> build huts so settlers arrive (and feed them) -> upgrade Camp > Township > Village > Town > Stronghold > Castle
-> survive nightly raids (looters, rebels, warbands, armies). Lose the hall and it's over. Reach Castle and survive to dawn to win.

## Layout
- camelot/settings.py: every tunable number (costs, tiers, enemies)
- camelot/sim.py: game simulation, no graphics
- main.py: pygame rendering and input
- selftest.py: headless bot run for balance checks; smoke_ui.py: render check
