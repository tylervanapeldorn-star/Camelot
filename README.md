# Camelot (prototype)

Start with nothing, grow a camp into a castle, and defend it with the people who join you.

## Run
    pip install pygame-ce
    python main.py

## Controls
- WASD / arrows: move your leader (auto-attacks foes in reach)
- Hold SPACE: gather from nearby trees, rocks and berries
- 1-9, 0, L, B, F, O, I, Q, Z, V, N, M, C or click the bottom bar: choose a building, click to place a construction site, right-click a building to remove it (cancelling an unfinished site refunds it in full). Drag to paint walls.
- Builders walk to sites and build them over time; a site does nothing until it's finished. With no sites waiting they repair damaged buildings, then cut wood. Hold SPACE next to a site to build it yourself.
- Jobs panel (right): set how many woodcutters, builders, masons, farmers, hunters, smiths, guards, archers and healers you want. New settlers fill the gaps. Hover a job to see what it does.
- Hunters need a Hunting Lodge, archers an Archery Range, smiths a Forge (they boost all damage) and healers a Chapel.
- Mouse wheel or +/-: zoom. TAB or the x1/x2/x4/x8 buttons: game speed.
- J / G: auto jobs / auto build on or off. By default a steward sets jobs from what the colony needs (food, sites, raids, wounded, wood and stone) and places the buildings it is short of. Settlers are matched to jobs by personality. Pressing a job's +/- takes over jobs by hand.
- T: trade. Crowns are the coin every community accepts: sell goods to neighbouring communities for crowns and buy what you lack. Caravans visit by day; a Market lets you trade any time. Prices move with supply and demand, and trading improves relations. With auto build on, the steward also sells surpluses and buys shortages.
- K: tech tree. Four branches (Industry, Farming, Warfare, Civics) of four techs each. Research one at a time: you pay up front and it takes game time; later techs need earlier ones and a bigger settlement. Right-click the one in progress to cancel it for a full refund. The game pauses while the tree is open.
- Click a placed building to open its card, then Y (or the card's button) upgrades it, up to level 3. Each kind gets its own bonus (huts house more, farms work faster, towers hit harder and further, walls get tougher, job buildings take more workers, and so on). Level 2 needs a Township, level 3 a Town, and level 3 also costs gold.
- Cozy level (heart in the top bar): comfort from huts, taverns, chapels, markets and the new Garden (V), Well (N) and Statue (M), times their level, against the population. Crowding, hunger and wrecked buildings lower it. From Bleak to Idyllic it changes work speed (x0.9 to x1.2), how fast settlers arrive, and settler mood. The steward builds gardens and wells when it's low.
- Townsfolk: bakers (Bakery, O) cut the food eaten at dawn by 8% each, innkeepers (1 per Tavern) add cozy and make tavern breaks more cheering, merchants (1 per Market) get 5% better trade prices and +2 gold a dawn each, and scholars (School, I) speed research 30% each. The jobs panel only lists jobs whose building you have.
- Everyday life: by night most townsfolk walk home and sleep (guards, archers, healers, builders and innkeepers stay up), and wake at dawn. By day workers take short breaks at the tavern, well, market, garden or statue, which lifts their mood and lets them chat with each other.
- Town plan: the steward builds to a plan. Two main streets cross at the hall; huts (with gardens and wells between them) go in straight rows along the east-west street with back lanes between, the craft quarter lines the street north, fields the street south, taverns, markets, chapels and statues form a square flanking the hall, and towers ring the border evenly. Nothing is built on the streets. Buildings you place yourself can go anywhere.
- Homes: every family (kin, plus partners) lives together in one house, a hut or the hall. A house takes the whole family however big, but each person over its room (hut: 2 + level, hall: the tier's housing) costs 3 cozy, and the people in a crowded house are less happy. Families move out of the hall into a hut with room. When housing is full, kin still trickle in to join their families. Upgrade huts to fit big families.
- Scouting: the map is now 4000x3000 with wide wilds past your border. Build a Scout Camp (L) and scouts range far out, spotting finds (abandoned caches, old ruins, wild orchards, wrecked carts, lost travellers, a hermit's hut) and bringing home the supplies or the people, who join you. You spot finds too, and take one by walking up to it. Scouts stay home at night; new finds turn up each dawn. Upgrading the camp adds a scout and lets scouts see further.
- Resources: besides wood, stone, food and gold there are clay, iron and herbs. Their nodes are on the map from the start, but some can't be harvested early: clay pits open at Township (masons dig them), iron deposits at Village (miners at a Mine, Q) and gold veins at Town (a miner's second slot digs gold). Locked nodes show a padlock and say what they need. Herbs regrow and can be picked any time; healers pick them when no one is hurt, and with herbs in store they heal 1.5x faster. Clay goes into bakeries, schools, building upgrades and civic techs; iron into forges, barracks, level 3 upgrades and war techs. All of them can be traded, so you can buy what you can't dig yet. Locked resources stay out of the top bar until you have some.
- Job skill: every settler gets better at a job by doing it, from level 1 to 10 (+4% a level: faster work, or harder hits and faster healing for guards, archers and healers; bakers, scholars, merchants, innkeepers and smiths count for more). A level 10 master earns a prestige star after one more climb, then starts again at level 1 with +40% kept for good (up to 3 stars, each climb 50% longer). Skills are kept per job, and the colony keeps people in the jobs they're good at. Masters show a pale star and prestiged settlers a gold star each; hover a settler to see their levels.
- Click a person to open their card: what they're doing right now, health, mood, job skill and progress to the next level or star, other skills, personality, the job they love and hate, their quirk, home, partner, family, friends and rivals, and what happened to them lately. Follow keeps the camera on them (Esc or x closes it).
- Outposts (Z, from Township): place one up to 500 past your border (or past another outpost's ring, so they can be chained). Once built it claims a ring of land (210, +60 a level) where you can build anything, works as a drop-off point for gatherers, and shoots raiders like a small tower. Placing other buildings outside your border and every outpost ring is refused. With auto build on, the steward builds outposts from Township (up to 3, one more every two tiers, chaining outward) beside the richest open patch of iron, gold, clay or stone outside your land, then fills each ring: one or two towers, a mine by any iron or gold, a hut or two, a farm and a well. When the home land is full, other buildings go into outpost rings too.
- Economy (E): six workshops turn raw goods into made goods, each with its own job. Sawmill (sawyers: 3 wood into 2 planks), Pasture (shepherds: wool), Brickworks (brickmakers: 2 clay + 1 wood into 2 bricks), Weavery (weavers: 2 wool into cloth), Brewery (brewers: 3 food into 2 ale, only with food to spare) and Workshop (toolmakers: iron + plank into tools). Made goods are used: tools make all work 20% faster and wear out daily, cloth adds cozy and is worn daily, ale adds cozy per tavern and is poured daily, planks and bricks go into later buildings, upgrades and the Town, Stronghold and Castle upgrades. Everything trades for crowns, made goods at better prices. The top bar shows raw goods and a Goods button; E opens the economy window with stock, made and used yesterday, prices and how each workshop is doing. The steward builds the workshops, staffs them when their inputs are to spare or their goods run short, and sells the surplus. Workshops have no hotkey: pick them in the build bar. SPACE is now the only gather key.
- X: return to the hall if you get boxed in. A watchdog also frees settlers and raiders who are stuck.
- U: upgrade the settlement (always your call). P: pause. H: help. R: restart after a win or loss.

## Loop
Gather -> build huts so settlers arrive (and feed them) -> upgrade Camp > Township > Village > Town > Stronghold > Castle
-> survive nightly raids (looters, rebels, warbands, armies). Lose the hall and it's over. Reach Castle and survive to dawn to win.

## Layout
- camelot/settings.py: every tunable number (costs, tiers, enemies)
- camelot/sim.py: game simulation, no graphics
- camelot/social.py: settler personalities, moods and relationships (background; only famine departures use it so far)
- main.py: pygame rendering and input
- camelot/trade.py: neighbouring communities, crowns, caravans and prices
- camelot/tech.py: the tech tree (research state); the techs and their numbers are in settings.py, their effects in sim.py
- camelot/steward.py: automatic jobs and building from the colony's needs
- selftest.py: headless run for balance checks (steward plays and researches; --manual uses the scripted bot, --no-tech skips research); smoke_ui.py: render check

## Browser version (what Tyler plays)
The browser game is one self-contained HTML file built from `web/src/`. Edit the sources, never the built file.

    node web/build.js             # build web/dist/Camelot.html + index.html, then play 3 headless test games
    node web/build.js --publish   # same, then copy the builds to /mnt/project-files (share/ and camelot-web/)

Needs Node and Playwright with Chromium (preinstalled in Claude's cloud sessions). The test games seed `Math.random`, let the
steward play (upgrading the hall and researching whenever it can, like `selftest.py`) and print one line each plus
`RESULT: n/3 reached Castle (days ...), n errors` in about a minute. Each test game replays exactly for its seed, so
unchanged gameplay gives the same lines every time (today: all three win on day 16, pop 125/126/142, 0 errors); different
numbers mean the game plays differently. `--publish` refuses to copy if there were errors. Other flags: `--games N`, `--days N`, `--no-test`.

The sources are slices of one script, glued in order inside one `{ }` block, so they share one scope (no imports):

| file | what's in it | Python twin |
|---|---|---|
| `page.html` | page shell, CSS, canvas; `@@GAME@@` marks where the script goes | |
| `01_settings.js` | `S`: every tunable number | settings.py |
| `02_core.js` | helpers, Building, Node, Find, Settler, Builder, Leader, Enemy | sim.py |
| `03_camps.js` | rival camps: Camp, CampBuilding, Rivals | camps.py |
| `04_social.js` | personalities and bonds: Mind, Bond, Society | social.py |
| `05_steward.js` | Steward: auto jobs, town plan, building, walls, war | steward.py |
| `06_trade_tech.js` | Community, Trade, Tech | trade.py, tech.py |
| `07_world.js` | World: the whole simulation | sim.py |
| `08_input.js` | screen layout, game state `G`, keys and mouse, drawing helpers | main.py |
| `09_render_terrain.js` | textures, ground, minimap image, particles, figures, trees and rocks | |
| `10_render_buildings.js` | building art, hall, sites, water | |
| `11_render_people.js` | settlers, finds, enemies and camps, hero, lighting, `drawWorld` | |
| `12_ui.js` | top bar, side panel, trade, build menu, economy, building/person/hero/camp cards | main.py |
| `13_screens_loop.js` | tech tree screen, overlays, the frame loop, `window.__camelot` | main.py |

Each file starts with the anchor line listed in `PARTS` in `web/build.js`; keep those lines. To add a file, add it to
`PARTS`. If someone edited a built single file instead, `node web/build.js --import that.html` splits it back into
`web/src` (check `git diff` afterwards). The share copy differs from `index.html` only in its title ("Camelot: From
Nothing") and the missing search meta line. Gameplay changes should still be mirrored in the Python version.
