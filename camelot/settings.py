"""All tunable numbers live here so balancing never means digging through game logic."""

SCREEN_W, SCREEN_H = 1280, 720
WORLD_W, WORLD_H = 9000, 6750
FPS = 60

TOP_BAR = 34
BOTTOM_BAR = 30
SIDE_PANEL = 230

DAY_LEN = 110.0      # seconds of daylight
NIGHT_LEN = 40.0    # minimum seconds of night (raids must also be cleared)

RESOURCES = ("wood", "stone", "food", "gold", "crowns", "clay", "iron", "herbs", "planks", "bricks", "tools", "wool", "cloth", "ale", "weapons", "bows", "armor")   # crowns: the coin every community accepts (trade)
START_RESOURCES = dict(wood=0, stone=0, food=10, gold=0, crowns=0, clay=0, iron=0, herbs=0, planks=0, bricks=0, tools=0, wool=0, cloth=0, ale=0, weapons=0, bows=0, armor=0)
RAW = ("wood", "stone", "food", "gold", "crowns", "clay", "iron", "herbs")   # shown in the top bar; the rest are made goods (E opens the economy)

# ---- Settlement tiers -------------------------------------------------------
TIERS = [
    dict(name="Camp",       radius=260, housing=2,  pop=0,  hall_hp=400,  cost={}),
    dict(name="Township",   radius=360, housing=4,  pop=4,  hall_hp=700,  cost=dict(wood=60, stone=15, food=20)),
    dict(name="Village",    radius=460, housing=6,  pop=9,  hall_hp=1100, cost=dict(wood=220, stone=100, food=80, gold=40)),
    dict(name="Town",       radius=560, housing=8,  pop=15, hall_hp=1600, cost=dict(wood=380, stone=260, food=150, gold=120, planks=20)),
    dict(name="Stronghold", radius=660, housing=10, pop=22, hall_hp=2400, cost=dict(wood=450, stone=420, food=220, gold=260, planks=30, bricks=25, tools=6)),
    dict(name="Castle",     radius=760, housing=14, pop=30, hall_hp=3500, cost=dict(wood=600, stone=700, food=300, gold=500, bricks=40, tools=12, cloth=15)),
]

# ---- Buildings ---------------------------------------------------------------
# key: hotkey. tier: settlement tier needed to unlock. Order here is the order in the build bar.
BUILDINGS = {
    "hut":        dict(name="Hut",        key="1", build=8, size=(46, 40), cost=dict(wood=15),                     hp=150, tier=0, housing=3,
                       color=(150, 110, 70), desc="Houses 3 settlers"),
    "farm":       dict(name="Farm",       key="2", build=10, size=(84, 60), cost=dict(wood=20),                     hp=120, tier=0, workers=2,
                       color=(170, 150, 60), desc="2 farmers grow food"),
    "palisade":   dict(name="Palisade",   key="3", build=1.5, size=(28, 28), cost=dict(wood=3),                      hp=220, tier=0, wall=True,
                       color=(120, 85, 50), desc="Wooden wall. Drag to paint"),
    "tower":      dict(name="Tower", key="4", build=16, size=(36, 36), cost=dict(wood=40, stone=20),           hp=320, tier=1,
                       color=(110, 100, 90), range=270, damage=14, rate=1.1, desc="Shoots raiders"),
    "storehouse": dict(name="Storehouse", key="5", build=12, size=(56, 44), cost=dict(wood=40, stone=10),           hp=200, tier=1,
                       color=(130, 95, 60), desc="Drop-off point for gatherers"),
    "tavern":     dict(name="Tavern",     key="6", build=18, size=(60, 48), cost=dict(wood=70, stone=30, gold=10),  hp=200, tier=1, workers=1,
                       color=(160, 80, 50), desc="Word spreads: settlers arrive faster"),
    "barracks":   dict(name="Barracks",   key="7", build=22, size=(72, 50), cost=dict(wood=80, stone=40, gold=20, iron=10), hp=300, tier=2,
                       color=(120, 60, 60), desc="+4 guard slots, tougher guards"),
    "market":     dict(name="Market",     key="8", build=18, size=(64, 50), cost=dict(wood=60, stone=30),           hp=200, tier=2, workers=1,
                       color=(180, 140, 40), desc="+1 gold per settler each dawn"),
    "stonewall":  dict(name="Stone Wall", key="9", build=3, size=(28, 28), cost=dict(stone=6),                     hp=700, tier=3, wall=True,
                       color=(140, 140, 150), desc="Strong wall. Drag to paint"),
    "lodge":      dict(name="Hunting Lodge", key="0", build=10, size=(52, 42), cost=dict(wood=25),               hp=140, tier=0, workers=2,
                       color=(115, 90, 55), desc="2 hunters bring back game for food"),
    "scoutcamp":  dict(name="Scout Camp", key="L", build=10, size=(44, 40), cost=dict(wood=30, food=10),       hp=140, tier=0, workers=2,
                       color=(150, 120, 70), desc="2 scouts explore the wilds for supplies and lost people"),
    "range":      dict(name="Archery Range", key="B", build=16, size=(70, 46), cost=dict(wood=60, stone=10),     hp=220, tier=1,
                       color=(140, 120, 70), desc="+3 archer slots. Archers shoot from range"),
    "forge":      dict(name="Forge",      key="F", build=20, size=(56, 46), cost=dict(wood=60, stone=60, gold=20, iron=15), hp=260, tier=2, workers=2,
                       color=(90, 80, 80), desc="2 smiths: each gives +15% damage to guards, archers, towers"),
    "garden":     dict(name="Garden",     key="V", build=4, size=(44, 34), cost=dict(wood=10, food=10),         hp=60, tier=0, deco=True,
                       color=(110, 160, 80), desc="Flowers, herbs and a bench. +3 cozy"),
    "well":       dict(name="Well",       key="N", build=8, size=(30, 30), cost=dict(wood=10, stone=25),        hp=200, tier=1, deco=True,
                       color=(120, 130, 140), desc="A place to meet and gossip. +4 cozy"),
    "statue":     dict(name="Statue",     key="M", build=20, size=(32, 32), cost=dict(stone=80, gold=40),       hp=400, tier=3, deco=True,
                       color=(200, 200, 190), desc="A monument to your people. +8 cozy"),
    "palace":     dict(name="Palace",     key="", build=40, size=(84, 64), cost=dict(wood=140, stone=80, gold=50, planks=10), hp=900, tier=2,
                       deco=True, unique=True, color=(170, 150, 200),
                       desc="Home and court of the royal family (only one). +10 cozy, everyone is happier, more royal babies"),
    "outpost":    dict(name="Outpost",    key="Z", build=22, size=(44, 44), cost=dict(wood=70, stone=40, food=20), hp=360, tier=1,
                       color=(120, 90, 60), range=210, damage=8, rate=1.4,
                       desc="Claims land away from the hall: build inside its ring, drop off goods there, it shoots raiders"),
    "mine":       dict(name="Mine",       key="Q", build=18, size=(50, 44), cost=dict(wood=60, stone=40),         hp=240, tier=2, workers=3,
                       color=(110, 95, 85), desc="3 miners dig iron (and gold from veins, from Town)"),
    "bakery":     dict(name="Bakery",     key="O", build=14, size=(50, 42), cost=dict(wood=40, stone=20, clay=15), hp=180, tier=1, workers=2,
                       color=(190, 130, 80), desc="2 bakers: bread makes the food eaten at dawn go further"),
    "school":     dict(name="School",     key="I", build=20, size=(60, 46), cost=dict(wood=60, stone=50, gold=20, clay=20), hp=220, tier=2, workers=2,
                       color=(150, 120, 150), desc="2 scholars: research goes faster"),
    "chapel":     dict(name="Chapel",     key="C", build=24, size=(54, 62), cost=dict(wood=80, stone=120, gold=60, bricks=20), hp=300, tier=3,
                       color=(200, 195, 175), desc="+2 healer slots. Healers mend the wounded"),
    # ---- more defences (no hotkey: pick them in the Build menu's Military tab)
    # ---- walled kingdoms: gates in the walls, a moat outside them, drawbridges over the moat
    "gate":       dict(name="Gate",       key="", build=6, size=(28, 28), cost=dict(wood=12, stone=6),           hp=900, tier=1, wall=True, gate=True,
                       color=(110, 80, 50), desc="A door in your wall: your people walk through, raiders have to break it. Put it in a wall"),
    "moat":       dict(name="Moat",       key="", build=2.5, size=(28, 28), cost=dict(stone=1),                  hp=9999, tier=2, wall=True, ground=True, moat=True,
                       color=(60, 110, 150), desc="Water ditch: raiders wade it at a crawl under your towers' fire. Your people cross at drawbridges. Drag to paint"),
    "drawbridge": dict(name="Drawbridge", key="", build=8, size=(28, 28), cost=dict(wood=16, planks=3),          hp=1000, tier=2, wall=True, bridge=True,
                       color=(140, 100, 60), desc="Crosses a moat. Raised by itself when raiders come near, and then it bars the way like a gate"),
    "spikes":     dict(name="Spike Pit",  key="", build=2, size=(22, 22), cost=dict(wood=6),                     hp=60, tier=1, wall=True, ground=True,
                       color=(110, 90, 60), damage=12, desc="Sharpened stakes: hurt and slow raiders who cross them. Drag to paint. Wears down; builders mend it"),
    "belltower":  dict(name="Bell Tower", key="", build=18, size=(30, 30), cost=dict(wood=60, stone=40, iron=6),   hp=260, tier=2,
                       color=(150, 130, 100), desc="Rings when raiders cross the border: people take cover sooner and fighters hit 15% harder"),
    "catapult":   dict(name="Catapult",   key="", build=26, size=(40, 40), cost=dict(wood=120, stone=60, iron=20, planks=10), hp=300, tier=3,
                       color=(130, 100, 70), range=420, damage=30, rate=4.0, splash=60,
                       desc="Hurls stones far: hits every raider near where they land"),
    # ---- the economy: workshops that turn raw goods into made goods (see RECIPES). No hotkey: pick them in the build bar.
    "sawmill":    dict(name="Sawmill",    key="", build=14, size=(54, 42), cost=dict(wood=50, stone=15),          hp=200, tier=1, workers=2,
                       color=(150, 110, 70), desc="2 sawyers: 3 wood into 2 planks"),
    "pasture":    dict(name="Pasture",    key="", build=10, size=(64, 48), cost=dict(wood=35),                    hp=120, tier=1, workers=2,
                       color=(120, 160, 80), desc="2 shepherds: sheep give wool"),
    "brickworks": dict(name="Brickworks", key="", build=16, size=(52, 44), cost=dict(wood=30, stone=30, clay=10), hp=240, tier=1, workers=2,
                       color=(170, 90, 60), desc="2 brickmakers: 2 clay and 1 wood into 2 bricks"),
    "weavery":    dict(name="Weavery",    key="", build=16, size=(50, 42), cost=dict(wood=50, planks=10),         hp=180, tier=2, workers=2,
                       color=(180, 160, 200), desc="2 weavers: 2 wool into 1 cloth"),
    "brewery":    dict(name="Brewery",    key="", build=16, size=(54, 44), cost=dict(wood=50, stone=20, planks=10), hp=200, tier=2, workers=2,
                       color=(160, 120, 60), desc="2 brewers: 3 food into 2 ale (only with food to spare)"),
    "workshop":   dict(name="Workshop",   key="", build=18, size=(54, 44), cost=dict(wood=40, stone=40, planks=15, iron=10), hp=240, tier=2, workers=2,
                       color=(120, 110, 100), desc="2 toolmakers: 1 iron and 1 plank into 1 tools"),
    # arms for your fighters: guards and archers take them from the stores (see GEAR)
    "fletchery":  dict(name="Fletcher",   key="", build=14, size=(50, 40), cost=dict(wood=40, planks=10),          hp=180, tier=1, workers=2,
                       color=(140, 120, 70), desc="2 bowyers: 2 planks and 1 wool into 1 bow"),
    "weaponsmith": dict(name="Weaponsmith", key="", build=18, size=(52, 44), cost=dict(wood=40, stone=40, iron=15), hp=260, tier=2, workers=2,
                       color=(110, 100, 105), desc="2 bladesmiths: 2 iron and 1 plank into 1 weapon"),
    "armorsmith": dict(name="Armorsmith", key="", build=20, size=(54, 44), cost=dict(wood=40, stone=50, iron=20, planks=10), hp=280, tier=2, workers=2,
                       color=(130, 130, 140), desc="2 armorers: 2 iron and 1 cloth into 1 suit of armor"),
}
# what each workshop makes: inputs used and outputs made per cycle of "time" seconds of work
RECIPES = {
    "sawmill":    dict(job="sawyer",     inp=dict(wood=3),           out=dict(planks=2), time=5.0),
    "pasture":    dict(job="shepherd",   inp=dict(),                 out=dict(wool=1),   time=7.0),
    "brickworks": dict(job="brickmaker", inp=dict(clay=2, wood=1),   out=dict(bricks=2), time=6.0),
    "weavery":    dict(job="weaver",     inp=dict(wool=2),           out=dict(cloth=1),  time=7.0),
    "brewery":    dict(job="brewer",     inp=dict(food=3),           out=dict(ale=2),    time=7.0),
    "workshop":   dict(job="toolmaker",  inp=dict(iron=1, planks=1), out=dict(tools=1),  time=8.0),
    "fletchery":  dict(job="bowyer",     inp=dict(planks=2, wool=1), out=dict(bows=1),   time=8.0),
    "weaponsmith": dict(job="bladesmith", inp=dict(iron=2, planks=1), out=dict(weapons=1), time=10.0),
    "armorsmith": dict(job="armorer",    inp=dict(iron=2, cloth=1),  out=dict(armor=1),  time=12.0),
}
# Arms and armor. Each guard takes a weapon and a suit of armor from the stores, each archer a bow and armor.
# Gear goes back to the stores when someone changes job, and is lost when they fall.
GEAR = dict(guard=("weapons", "armor"), archer=("bows", "armor"))
GEAR_GOODS = ("weapons", "bows", "armor")
WEAPON_DAMAGE = 1.5        # a guard with a weapon hits this much harder
BOW_DAMAGE = 1.4           # an archer with a bow shoots this much harder...
BOW_RANGE = 30             # ...and this much further
ARMOR_HP = 1.5             # armor: this much more health
CRAFTERS = tuple(r["job"] for r in RECIPES.values())
# what made goods do while you have some in store, and how fast they are used up (each dawn)
TOOL_BOOST = 1.2           # all work 20% faster with tools in store...
TOOL_WEAR = 12             # ...wearing out 1 tool per this many workers a day
CLOTH_COZY = 8             # 1 cozy per this many settlers while there is cloth...
CLOTH_USE = 20             # ...using 1 cloth per this many settlers a day
ALE_COZY = 3               # each tavern +3 cozy while there is ale...
ALE_USE = 2                # ...each tavern pours 2 ale a day
FOOD_SPARE = 3             # brewers only take food beyond this many days of upkeep
WALL_GRID = 28

# ---- Building upgrades -----------------------------------------------------------
# Every building can go to level 3. Level 2 needs a Township, level 3 a Town.
# Cost = building cost x1.5 for level 2, x2.5 plus some gold for level 3. Health +25% a level (walls +50%).
UPGRADE_TIER = (0, 0, 1, 3)            # index = level being bought
UPGRADE_COST_MULT = (0, 0, 1.5, 2.5)
UPGRADE_DESC = dict(
    hut="+1 housing and +1 cozy a level", farm="Farmers here work 25% faster a level", palisade="+50% health a level",
    stonewall="+50% health a level", spikes="+50% damage a level", belltower="+10% more fighter damage a level",
    catapult="+30% damage a level", tower="+30% damage and +30 range a level",
    storehouse="Each load dropped here brings +1 a level", tavern="Settlers arrive 4s sooner, +3 cozy and +1 innkeeper a level",
    barracks="+2 guard slots a level", market="+1 gold per 2 settlers each dawn and +1 merchant a level", lodge="+1 hunter slot a level",
    scoutcamp="+1 scout slot and scouts see 25% further a level",
    range="+2 archer slots a level", forge="+1 smith slot a level (and +1 to the smith cap)",
    chapel="+1 healer slot, healing 30% faster and +3 cozy a level", bakery="+1 baker slot a level",
    school="+1 scholar slot a level", mine="+1 miner slot a level", garden="+3 cozy a level", well="+4 cozy a level",
    statue="+8 cozy a level", sawmill="+1 sawyer a level", pasture="+1 shepherd a level", brickworks="+1 brickmaker a level",
    weavery="+1 weaver a level", brewery="+1 brewer a level", workshop="+1 toolmaker a level", fletchery="+1 bowyer a level",
    weaponsmith="+1 bladesmith a level", armorsmith="+1 armorer a level", outpost="+60 to its ring and +30% damage a level",
    palace="+3 royal rooms and +10 cozy a level")
# outposts: build away from the hall
OUTPOST_RADIUS = 210       # the ring around a finished outpost where you can build
OUTPOST_RADIUS_LEVEL = 60  # more ring per upgrade level
OUTPOST_MAX = 3            # most outposts the steward builds (1, +1 per two tiers)
OUTPOST_TOWERS = (1, 2)    # towers the steward puts in each outpost ring: before / from Town
OUTPOST_REACH = 500        # an outpost can go this far past your border or another outpost's ring
JOB_EXTRA = dict(lodge=1, forge=1, range=2, chapel=1, scoutcamp=1, bakery=1, school=1, tavern=1, market=1, mine=1,
                 sawmill=1, pasture=1, brickworks=1, weavery=1, brewery=1, workshop=1, fletchery=1, weaponsmith=1, armorsmith=1)   # extra job slots per level above 1

# ---- Cozy level ------------------------------------------------------------------
# Comfort points from homes, gathering places and decorations (x building level), plus 2 + 2 per settlement
# tier, minus crowding, hunger and badly damaged buildings. Divided by the population (at least 4) it
# picks a level, which changes how fast people work, how fast newcomers arrive and how happy everyone is.
COZY_POINTS = dict(hut=1, bakery=1, tavern=3, chapel=3, market=2, garden=3, well=4, statue=8, palace=10)
COZY_LEVELS = (
    dict(name="Bleak",   at=-99, work=0.9,  arrive=1.15, mood=-8),
    dict(name="Plain",   at=0.3, work=1.0,  arrive=1.0,  mood=0),
    dict(name="Homely",  at=0.6, work=1.05, arrive=0.95, mood=4),
    dict(name="Cozy",    at=1.2, work=1.1,  arrive=0.9,  mood=8),
    dict(name="Snug",    at=1.8, work=1.15, arrive=0.85, mood=12),
    dict(name="Idyllic", at=2.6, work=1.2,  arrive=0.8,  mood=16),
)

# ---- People ------------------------------------------------------------------
JOBS = ("woodcutter", "builder", "mason", "miner", "farmer", "hunter", "scout", "sawyer", "shepherd", "brickmaker", "weaver",
        "brewer", "toolmaker", "bowyer", "bladesmith", "armorer", "baker", "innkeeper", "merchant", "scholar", "smith",
        "guard", "archer", "healer")
JOB_COLORS = dict(idle=(220, 220, 200), woodcutter=(90, 170, 70), mason=(150, 150, 170), miner=(120, 95, 75),
                  farmer=(230, 200, 80), guard=(70, 120, 220), builder=(225, 130, 55),
                  hunter=(120, 150, 60), scout=(215, 165, 95), baker=(235, 215, 170), innkeeper=(170, 90, 60),
                  merchant=(200, 160, 60), scholar=(140, 110, 170), smith=(120, 110, 120), archer=(60, 160, 170), healer=(235, 235, 245),
                  sawyer=(190, 140, 80), shepherd=(230, 230, 210), brickmaker=(190, 90, 60), weaver=(190, 150, 210),
                  brewer=(170, 120, 40), toolmaker=(140, 140, 150), bowyer=(160, 130, 70), bladesmith=(170, 170, 185),
                  armorer=(110, 120, 140))
JOB_RESOURCE = dict(woodcutter="wood", mason="stone", farmer="food")
GATHER_TIME = dict(wood=0.7, stone=0.9, food=0.6, clay=0.8, iron=1.1, herbs=0.7, gold=1.4)   # seconds per unit
CARRY = 5
FARM_TIME = 5.0            # seconds per food per farmer
SETTLER_SPEED = 95
SETTLER_HP = 40
GUARD_HP = 90
GUARD_DAMAGE = 10
GUARD_COOLDOWN = 0.8
GUARD_BASE_SLOTS = 2
BARRACKS_SLOTS = 4
BARRACKS_BONUS = 1.5
FOOD_PER_SETTLER = 2       # eaten each dawn
TAX_PER_SETTLER = 1        # gold each dawn

# Construction: placed buildings start as sites that builders (and the leader) work on.
# Each building's "build" value is seconds of work for one builder.
BUILDER_RATE = 1.0         # work-seconds per second per builder
LEADER_BUILD_RATE = 1.5    # the leader builds a bit faster (stand still next to a site)
SITE_START_HP = 0.2        # a fresh site has this fraction of its finished hp
REPAIR_RATE = 10           # hp per second a builder restores when no sites are waiting
BUILD_REACH = 14           # how close (to the edge) a builder must stand to work

# Jobs that need a building: slots per building (the job's cap is the sum)
JOB_SLOTS = dict(hunter=("lodge", 2), miner=("mine", 3), scout=("scoutcamp", 2), baker=("bakery", 2), innkeeper=("tavern", 1),
                 merchant=("market", 1), scholar=("school", 2), smith=("forge", 2), archer=("range", 3), healer=("chapel", 2),
                 sawyer=("sawmill", 2), shepherd=("pasture", 2), brickmaker=("brickworks", 2), weaver=("weavery", 2),
                 brewer=("brewery", 2), toolmaker=("workshop", 2), bowyer=("fletchery", 2), bladesmith=("weaponsmith", 2),
                 armorer=("armorsmith", 2))
HUNT_TIME = 3.0            # seconds spent hunting out past the border
HUNT_FOOD = 4              # food per trip
SMITH_BONUS = 0.15         # damage bonus per working smith
SMITH_MAX = 4              # most smiths that count
# Townsfolk at their stations (World.update_station)
BAKER_SAVE = 0.08          # each working baker cuts the food eaten at dawn by 8%...
BAKER_MAX = 5              # ...counting this many at most
SCHOLAR_BOOST = 0.3        # research speed per working scholar
INNKEEPER_COZY = 2         # cozy points per working innkeeper (and taverns with one cheer visitors more)
MERCHANT_PRICE = 0.05      # better prices per working merchant (sell higher, buy lower)...
MERCHANT_MAX = 3
MERCHANT_GOLD = 2          # ...and gold each dawn per merchant

# Everyday life: sleep at home at night, short breaks by day at the tavern, well, market or garden
SLEEPERS = ("idle", "woodcutter", "mason", "miner", "farmer", "hunter", "scout", "baker", "merchant", "scholar", "smith",
            "sawyer", "shepherd", "brickmaker", "weaver", "brewer", "toolmaker", "bowyer", "bladesmith", "armorer", "child")
BREAK_EVERY = (50, 110)    # seconds of work between breaks
BREAK_LEN = 6.0            # seconds spent on a break
BREAK_CHEER = 6            # mood from a break (more at a staffed tavern), fading over time
CHEER_MAX = 15
CHEER_DECAY = 0.08         # per second
SPOTS = ("tavern", "well", "market", "garden", "statue")   # where people go on a break (else the hall square)

# Scouts range far past the border, spot finds and bring them home (World.update_scout)
SCOUT_SPEED = 135
SCOUT_HP = 50
SCOUT_SIGHT = 260          # how close a scout must pass to spot a find
LEADER_SIGHT = 180         # the leader spots finds too, and loots them by walking up to them
SCOUT_SEARCH = 4.0         # seconds spent searching a find
SCOUT_RANGE = (380, 1700)  # how far past the border scouts explore
FINDS_START = 24           # finds scattered across the wilds at the start
FINDS_MAX = 40
FINDS_PER_DAWN = 1         # new finds that turn up each dawn
FIND_MIN_DIST = 850        # finds are at least this far from the hall
# kind: weight, supplies (low, high) per resource, people (low, high)
FINDS = {
    "cache":     dict(name="abandoned cache",  weight=4, supplies=dict(wood=(25, 50), stone=(10, 30)), people=(0, 0)),
    "ruins":     dict(name="old ruins",        weight=3, supplies=dict(stone=(35, 70), gold=(10, 30)), people=(0, 0)),
    "orchard":   dict(name="wild orchard",     weight=3, supplies=dict(food=(30, 60)), people=(0, 0)),
    "wreck":     dict(name="wrecked cart",     weight=2, supplies=dict(gold=(20, 45), crowns=(5, 15)), people=(0, 0)),
    "survivors": dict(name="lost travellers",  weight=3, supplies=dict(), people=(1, 3)),
    "hermit":    dict(name="hermit's hut",     weight=1, supplies=dict(food=(10, 25)), people=(1, 1)),
}

ARCHER_HP = 60
ARCHER_DAMAGE = 8
ARCHER_RANGE = 175
ARCHER_COOLDOWN = 1.0
HEAL_RATE = 8              # hp per second
HEAL_REACH = 30
HERB_HEAL = 1.5            # healers heal this much faster while there are herbs in store...
# job skill: settlers get better at a job by doing it, up to level 10, then earn prestige stars
JOB_NAMES = dict(idle="Idle", woodcutter="Woodcutter", builder="Builder", mason="Mason", miner="Miner", farmer="Farmer",
                 guard="Guard", hunter="Hunter", smith="Smith", archer="Archer", healer="Healer", scout="Scout", baker="Baker",
                 innkeeper="Innkeeper", merchant="Merchant", scholar="Scholar", sawyer="Sawyer", shepherd="Shepherd",
                 brickmaker="Brickmaker", weaver="Weaver", brewer="Brewer", toolmaker="Toolmaker", bowyer="Bowyer",
                 bladesmith="Bladesmith", armorer="Armorer")
SKILL_MAX = 10             # mastery level
SKILL_XP = 25.0            # seconds of work from level 1 to 2; level L to L+1 takes SKILL_XP * L
SKILL_PER_LEVEL = 0.04     # work speed (or strength) per level above 1: level 10 is +36%
SKILL_STAR = 0.4           # each prestige star: +40%, kept for good (so a star never makes anyone worse)
SKILL_STARS_MAX = 3
SKILL_STAR_XP = 0.5        # each star makes the next climb 50% longer
SKILL_FIT = 0.3            # how much a level counts when the colony picks who does a job (per level; a star = 10 levels)
HERB_HP = 20               # ...using one herb per this much health mended
CLAY_KEEP = 60             # masons dig clay (one in three) while stores are below this

LEADER_SPEED = 190
LEADER_HP = 140
LEADER_DAMAGE = 22
LEADER_COOLDOWN = 0.45
LEADER_GATHER_TIME = 0.45
LEADER_RESPAWN = 10.0
# ---- the hero: runs himself unless you take control, and levels up from whatever he does
HERO_MAX = 20              # highest level
HERO_XP = 30               # xp for level 2; level n needs HERO_XP * n^1.4
HERO_HP_PER = 12           # max health per level
HERO_DMG_PER = 0.08        # +8% damage per level
HERO_WORK_PER = 0.06       # +6% building and gathering speed per level
HERO_SPEED_PER = 0.012     # +1.2% walking speed per level
HERO_XP_KILL = 3           # xp per kill (+ the foe's cost)
HERO_XP_TENT = 0.04        # xp per point of damage to a great tent
HERO_XP_BUILD = 0.5        # xp per second of building
HERO_XP_GATHER = 0.6       # xp per resource gathered
HERO_XP_FIND = 10          # xp per find looted
HERO_REST = 0.35           # on his own he goes home to mend below this share of health...
HERO_READY = 0.9           # ...and goes back out at this share
HERO_PATROL = 180          # how far past the border he will chase raiders
HERO_FIND_REACH = 700      # how far past the border he will go for a find

# Homes: every family (kin, plus partners) lives together in one house: a hut, or the hall for those
# without one. A house takes as many as the family needs, but each person over its room costs comfort.
CROWD_COZY = 3             # cozy points lost per person over a house's room
CROWD_MOOD = 10            # mood lost by people living in an overcrowded house
# Ages: everyone grows older, YEARS_PER_DAY years for each game day (day + night)
YEARS_PER_DAY = 4.0        # grown-ups only: babies stay 0 for their first "year" (CHILD_DAYS), then jump to ADULT_AGE
CHILD_DAYS = 4             # game days a baby stays a child (its "year")
ADULT_AGE = 18             # the age a child jumps to when it comes of age
ARRIVE_AGE = (18, 30)      # newcomers' ages
OLD_AGE = (50, 60)         # people die of old age in this range: frail ones early, hardy ones late
FERTILE_AGE = 45           # parents older than this have no more babies
ELDER_AGE = 50             # shown as an elder on the person card
WOUND_YEARS = 1.0          # years of life lost when someone is badly hurt (under a third of their health at dawn)
FAMINE_YEARS = 1.0         # years of life everyone loses in a famine
HEALER_YEARS = 2.0         # longer lives while a healer works in the settlement
# Children: partners who share a home have babies at dawn. A child eats, needs room and can't work
# until it is ADULT_AGE
COURTING = 2.0             # extra liking per meeting between single grown-ups close in age (under FERTILE_AGE)
BIRTH_CHANCE = 0.4         # each dawn, per couple that can have one
BIRTH_GAP = 2              # days between babies for the same couple
BIRTH_FOOD = 2.0           # only with this many days of food in store
CHILD_MAX = 3              # most children a couple will have
CHILD_FOOD = 1             # eaten each dawn (adults eat FOOD_PER_SETTLER)
CHILD_HP = 25
CHILD_SPEED = 0.8          # of SETTLER_SPEED
KIN_OVERFLOW = 0.25        # kin keep arriving past full housing, up to this share over it (slower)

ARRIVAL_BASE = 40.0        # seconds between arrivals before bonuses
ARRIVAL_MIN = 10.0

# ---- Resource nodes ------------------------------------------------------------
NODE_SPECS = {
    "tree":  dict(resource="wood",  amount=30, radius=16),
    "rock":  dict(resource="stone", amount=45, radius=18),
    "berry": dict(resource="food",  amount=12, radius=11, regrow=7.0),
    # more of the land's riches; "tier" is the settlement stage needed before anyone can harvest them
    "herbs": dict(resource="herbs", amount=8,  radius=10, regrow=10.0, name="Herb patch"),
    "clay":  dict(resource="clay",  amount=40, radius=15, tier=1, name="Clay pit"),
    "iron":  dict(resource="iron",  amount=50, radius=17, tier=2, name="Iron deposit"),
    "goldvein": dict(resource="gold", amount=30, radius=15, tier=3, name="Gold vein"),
}

# ---- Enemies -----------------------------------------------------------------
ENEMIES = {
    "looter":  dict(name="Looter",      hp=30,  damage=4,  speed=75, cooldown=1.0, radius=9,  cost=2,  color=(150, 120, 90)),
    "rebel":   dict(name="Rebel",       hp=50,  damage=7,  speed=70, cooldown=1.0, radius=10, cost=3,  color=(170, 70, 60)),
    "raider":  dict(name="Warband",     hp=90,  damage=12, speed=80, cooldown=0.9, radius=11, cost=5,  color=(120, 40, 40)),
    "soldier": dict(name="Man-at-arms", hp=140, damage=16, speed=65, cooldown=1.0, radius=11, cost=7,  color=(90, 90, 110)),
    "folk":    dict(name="Camp worker", hp=25,  damage=2,  speed=55, cooldown=1.2, radius=8,  cost=1,  color=(140, 120, 95)),
    "knight":  dict(name="Knight",      hp=260, damage=25, speed=95, cooldown=1.1, radius=13, cost=12, color=(60, 60, 80)),
}
RAID_STAGES = [
    dict(title="Looters",       pool=["looter"]),
    dict(title="Rebels",        pool=["looter", "rebel"]),
    dict(title="A warband",     pool=["rebel", "raider"]),
    dict(title="An army",       pool=["raider", "soldier"]),
    dict(title="The royal army", pool=["soldier", "knight"]),
]
FIRST_RAID_NIGHT = 4       # the first night a rival camp may attack
RAID_SPAWN_DIST = 1300     # (old nightly waves; raids now come from rival camps)

# ---- Rival camps (camelot/camps.py) ----
# One or two rival bands settle far out. They grow and expand like you: more huts, towers, a stockade,
# forward war posts, and a bigger garrison. Every few nights a camp sends a warband at you.
# Burn a camp's great tent (send guards and archers: click the camp, Attack) to break the band.
CAMP_COUNT = 2
CAMP_SECOND_DAY = 4        # the second band settles on this day
CAMP_DIST = (2900, 3300)   # how far from the hall they settle
CAMP_CORE = 40             # radius of the great tent you have to burn
CAMP_LEVELS = [            # strength needed, tent hp, garrison size, towers, land radius
    dict(name="Camp",     need=0,   hp=1500, garrison=4,  towers=0, radius=170),
    dict(name="Village",  need=30,  hp=2500, garrison=7,  towers=1, radius=245),
    dict(name="Stockade", need=70,  hp=3600, garrison=10, towers=2, radius=320),
    dict(name="Keep",     need=120, hp=5000, garrison=14, towers=3, radius=395),
    dict(name="Fortress", need=185, hp=7000, garrison=18, towers=4, radius=470),
]
CAMP_BORDER_SPEED = 12     # px per second a band's border pushes out (or is pushed back) toward its size
CAMP_BORDER_GAP = 120      # a band's land stops this far short of your border and other bands' land
CAMP_BORDER_MIN = 140      # however squeezed, a band keeps this much land
CAMP_RING_WILDS = 0.00035  # new trees, rocks and berries per square px of newly claimed land
CAMP_NAMES = ("the Black Boar", "the Red Hand", "the Wolf Clan", "the Ashen Men", "the Iron Crows")
CAMP_COLORS = ((150, 40, 40), (120, 60, 140), (60, 60, 70), (170, 110, 40), (40, 90, 110))
CAMP_GROWTH = 0.07         # strength per second
CAMP_LAND = 0.02           # +2% growth per resource node in the camp's land (they harvest it)
CAMP_LAND_MAX = 0.6
CAMP_LOSS = 0.6            # strength lost per point of enemy "cost" killed
CAMP_ATTACK_NIGHTS = (3, 3, 2, 2, 2)   # nights between attacks, by camp level
CAMP_BAND = 0.35           # share of strength sent at you as a warband...
CAMP_BAND_BASE = 4         # ...plus this...
CAMP_BAND_POP = 0.4        # ...plus this per settler of yours
CAMP_GARRISON_T = 16       # seconds per new defender (faster while the tent burns)
CAMP_HOME_SCALE = 1.2      # defenders are tougher than raiders
CAMP_GUARD_REACH = 110     # defenders attack anyone this far past the camp's land
CAMP_TOWER_RANGE = 200
CAMP_TOWER_DAMAGE = 6
CAMP_TOWER_RATE = 1.6      # seconds between shots (shared by all its towers)
CAMP_POST_LEVELS = (2, 4)  # the camp builds a war post toward you on reaching these levels
CAMP_POST = dict(hp=900, garrison=4, towers=1, radius=100)
CAMP_POST_WAY = 0.4        # how far toward your hall the post goes
# What a camp builds. Its folk gather wood, stone and food from its land, place these as sites and build them.
CAMP_BUILDINGS = {
    "tent":      dict(name="Tent",       size=(26, 22), cost=dict(wood=10),            work=8,  folk=2),
    "hut":       dict(name="Hut",        size=(32, 26), cost=dict(wood=24, stone=6),   work=14, folk=3),
    "longhouse": dict(name="Longhouse",  size=(48, 30), cost=dict(wood=45, stone=20),  work=24, folk=5),
    "pen":       dict(name="Pen",        size=(40, 30), cost=dict(wood=14),            work=10, food=0.12),   # food: per second of daylight
    "field":     dict(name="Field",      size=(44, 32), cost=dict(wood=12),            work=10, food=0.1),
    "tower":     dict(name="Watchtower", size=(20, 20), cost=dict(wood=30, stone=12),  work=16),
    "forge":     dict(name="War forge",  size=(32, 26), cost=dict(wood=20, stone=25),  work=18),
    "palisade":  dict(name="Palisade",   size=(0, 0),   cost=dict(wood=70),            work=40),
}
CAMP_PLAN = [   # per level: what it builds before it can grow, then the bigger great tent's cost and work
    dict(build=["tent", "tent", "pen", "tent"],          up=dict(wood=40, stone=10, food=30),   work=25),
    dict(build=["hut", "field", "tower", "hut", "tent"], up=dict(wood=60, stone=30, food=60),   work=35),
    dict(build=["palisade", "forge", "tower", "hut"],    up=dict(wood=90, stone=60, food=90),   work=45),
    dict(build=["longhouse", "field", "tower", "hut", "pen"], up=dict(wood=120, stone=90, food=120), work=55),
    dict(build=["longhouse", "tower", "hut"],            up=None,                     work=0),
]
CAMP_WILDS = dict(tree=40, rock=14, berry=8)   # resource nodes scattered round a new camp
CAMP_STOCK_CAP = dict(wood=250, stone=150, food=120)   # a camp stops gathering what it has this much of
CAMP_START_STOCK = dict(wood=20, stone=0, food=20)
CAMP_FOLK_START = 3
CAMP_FOLK_T = 20           # seconds per new worker while there's room and food
CAMP_FOLK_FOOD = 4         # food a new worker costs
CAMP_CARRY = 3             # what a worker carries home per trip
CAMP_GATHER_T = 2.5        # seconds per unit gathered
CAMP_BUILD_RATE = 1.0      # work per second per builder
CAMP_FOLK_REACH = 160      # how far past its land a camp's folk go for wood, stone and food
CAMP_POST_COST = dict(wood=40, stone=15)
CAMP_POST_WORK = 30
CAMP_FORGE_SCALE = 1.15    # defenders armed at a war forge
CAMP_RESETTLE_DAYS = 5     # survivors of a burned camp settle somewhere new after this many days
# Free will: each band has a temper that shapes how it lives, and it spreads out on its own,
# founding hamlets on good land when it is crowded, its woods are worked out or its stores are full.
CAMP_MOODS = {
    "warlike":  dict(name="Warlike",  raid=-1, hamlets=-1, posts=(3,), stock=1.0, desc="raids often and pushes war posts toward you"),
    "settlers": dict(name="Settlers", raid=1,  hamlets=1,  posts=(),   stock=1.0, desc="spreads out, settling hamlets on good land"),
    "greedy":   dict(name="Greedy",   raid=0,  hamlets=0,  posts=(),   stock=1.5, desc="hoards wood and stone and claims rich land"),
}
CAMP_HAMLETS = (0, 1, 2, 2, 3)   # hamlets a band wants at each level (plus its temper's)
HAMLET = dict(hp=700, garrison=2, radius=110, radius_per=10, radius_max=170, cost=dict(wood=50, stone=10), work=30,
              dist=(330, 700), min_nodes=4, cooldown=150)
HAMLET_PLAN = ["tent", "field", "pen", "tent", "hut", "tower", "hut", "field"]   # a hamlet builds 2 + its band's level of these
HAMLET_THIN = 14                # a band whose land holds fewer nodes than this feels its woods are worked out
# Rival camps have to survive: everyone eats at dawn, hunger makes them weak and desperate
CAMP_EAT = 2               # food each worker and defender eats at dawn
CAMP_STARVE = 0.5          # share of the hungry mouths who starve or run off
CAMP_HUNGRY_GROWTH = 0.25  # strength grows this much slower while hungry
CAMP_GUARD_FOOD = 5        # food it costs to raise a defender
CAMP_HUNT_T = 7.0          # seconds a camp hunter spends out in the wilds...
CAMP_HUNT_FOOD = 4         # ...for this much food
RAID_STEAL = dict(food=8, wood=6, gold=4)   # what a raider grabs from your stores before running home
CAMP_LOOT = dict(gold=40, food=25, wood=40, iron=4)   # per camp level + 1, when you burn the tent
DEFENSE_SHARE_WAR = 0.45   # steward's fighter share while at war with a camp
WAR_MARGIN = 1.8           # steward attacks when its fighters reach this many times a camp's defence

SETTLER_NAMES = (
    "Alda Ashby Bennet Brom Cedric Cora Dunstan Edith Elric Elsa Emma Finn Gareth Gwen Hal Hilda Ivo "
    "Joan Kay Leofric Lyra Mabel Merrin Nell Osric Percy Quinn Rowan Sabine Tamsin Ulric Wat Wynn Yara "
    "Agnes Bors Ector Isolde Lamorak Lionel Lynet Maud Orla Piers Rhys Tristan Una Wulf"
).split()

FEMININE_NAMES = set("Alda Cora Edith Elsa Emma Gwen Hilda Joan Lyra Mabel Nell Sabine Tamsin Yara Agnes Isolde Lynet Maud Orla Una "
                     "Wynn Rowan".split())   # only for royal titles (queen / princess)

# ---- Royal family ----------------------------------------------------------------
# The hero weds a citizen (pick one on their person card, or he chooses at dawn), and they have princes and
# princesses. Royals live in the Palace once it stands. The hero ages too: when he dies of old age the eldest
# grown heir takes the crown and keeps part of his levels; without an heir someone else does, from level 1.
HERO_NAME = "Arthur"
HERO_AGE = 24              # the hero's age on day 1 (he ages YEARS_PER_DAY like everyone)
HERO_OLD_AGE = 72          # ...and dies of old age at this age
ROYAL_FROM_TIER = 1        # he takes a spouse on his own from Township...
ROYAL_WED_DAY = 3          # ...and not before this day (time for you to choose on a person card)
ROYAL_BIRTH = 0.45         # each dawn chance of a royal baby (needs BIRTH_FOOD days of food)
PALACE_BIRTH = 0.25        # more while the royal family lives in the palace
ROYAL_GAP = 2              # days between royal babies
ROYAL_KIDS = 4             # most royal children per ruler
HEIR_LEVELS = 0.5          # an heir keeps this share of the ruler's levels
ROYAL_MOOD = 10            # royals' own mood (being royal)
PALACE_MOOD = 4            # everyone's mood while the royal family has a palace
PALACE_ROOM = 6            # royals the palace holds at level 1 (+3 a level)

# ---- Personality & relationships (background simulation, see camelot/social.py) ----
TRAITS = ("bravery", "diligence", "sociability", "temper", "loyalty", "curiosity")
QUIRKS = ("early riser", "storyteller", "glutton", "pious", "greedy", "gentle", "stubborn", "homesick",
          "jester", "worrier", "dreamer", "stern")
SOCIAL_TICK = 1.0          # seconds between social updates
SOCIAL_RANGE = 70          # settlers closer than this can interact
KIN_CHANCE = 0.25          # chance a newcomer is kin of someone already here
FRIEND_AT = 40             # affinity thresholds (-100..100)
CLOSE_FRIEND_AT = 70
PARTNER_AT = 75
RIVAL_AT = -40
GRIEF_DECAY = 0.5          # grief points lost per second
MEMORY_LEN = 8             # remembered events per settler

# ---- Steward: automatic jobs and building from the colony's needs (camelot/steward.py) ----
STEWARD_JOBS_EVERY = 4.0   # seconds between job reviews
STEWARD_BUILD_EVERY = 5.0  # seconds between building reviews
# Town plan (Steward.plan_lots): two main streets cross at the hall. Homes (and gardens, wells) stand in
# tidy rows along the east-west street, the craft quarter lines the street north, fields the street south,
# a square of civic buildings sits just north and south of the hall, and towers ring the border evenly.
# defences: spike pits, the bell tower, catapults and the hall's own archers
SPIKE_EVERY = 0.7          # seconds between one raider's hits from the same pit
SPIKE_WEAR = 6             # pit health lost per hit; it stops working below this (builders mend it)
SPIKE_SLOW = 0.5           # raiders cross pits at this share of their speed
BELL_BONUS = 0.15          # fighter and tower damage with a bell tower (+0.1 a level)
BELL_ALARM = 300           # with a bell, civilians take cover from raiders this close (else 130)
HALL_SHOTS = dict(tier=2, range=240, damage=8, rate=1.2)   # from Village the hall's archers shoot too (+3 damage a tier)
PLAN_ZONE = dict(hut="homes", garden="homes", well="homes", farm="fields", storehouse="crafts", mine="crafts", bakery="crafts", school="square", lodge="crafts",
                 scoutcamp="crafts", forge="crafts", range="crafts", barracks="crafts", tavern="square",
                 market="square", chapel="square", statue="square", tower="ring", palace="crafts",
                 sawmill="crafts", pasture="fields", brickworks="crafts", weavery="crafts", brewery="crafts", workshop="crafts",
                 fletchery="crafts", weaponsmith="crafts", armorsmith="crafts",
                 belltower="square", catapult="square")
STREET_HALF = 22           # half the width of the main streets
PLAN_HALL = (90, 75)       # room kept around the hall (its biggest size, half width and height)
HOME_ROWS = (48, 92, 172, 216, 296, 340)   # house rows either side of the street: pairs back to back, lanes between
HOME_STEP = 54             # spacing of houses along a row
STEWARD_MAX_SITES = 2      # don't start a new building while this many sites wait
DEFENSE_SHARE = 0.25       # share of settlers kept as guards/archers by day...
DEFENSE_SHARE_RAID = 0.45  # ...and when a raid is coming or under way

# ---- Stuck failsafe (World.watchdog) ----
# ---- people and enemies: healing, nerve, mood
REST_HEAL = 2.0            # hp per second while asleep, sheltering, on a break or recovering at the hall
IDLE_HEAL = 0.25           # hp per second for anyone else who hasn't been hurt for a while
CALM_T = 6.0               # seconds since the last wound before natural healing starts
FALL_BACK = 0.3            # guards and archers below this share of health fall back to the hall...
RALLY_BACK = 0.8           # ...and go back out at this share
MOOD_WORK = 0.3            # work speed from mood: x0.85 when miserable .. x1.15 when happy
BRAVE_ALARM = 0.4          # the bravest civilians wait until raiders are 40% closer before they run
MUSTER_SHARE = 0.7         # at war, fighters wait at the muster point until this share has arrived...
MUSTER_MAX = 25.0          # ...or this many seconds have passed, then march together
FLEE_HP = 0.25             # raiders this badly hurt break and run for home
FOLK_SCARE = 120           # camp workers run for their tents when armed people come this close
ENEMY_HEAL = 0.02          # share of health a resting camp guard or worker gets back each second
STUCK_CHECK = 3.0          # seconds between checks
STUCK_WALK = 200           # walked at least this far since the last check (most of the time)...
STUCK_NET = 12             # ...but ended up less than this from where it started = stuck
LEADER_HOME_COOLDOWN = 20  # seconds between uses of "return to the hall" (X)

# ---- Trade with neighbouring communities (camelot/trade.py) ----
# Crowns are the shared currency of the realm: every community takes them. Sell goods for crowns,
# buy goods with crowns. Caravans visit by day; a finished Market lets you trade any time.
TRADE_GOODS = ("wood", "stone", "food", "gold", "clay", "iron", "herbs", "planks", "bricks", "tools", "wool", "cloth", "ale", "weapons", "bows", "armor")
BASE_PRICE = dict(wood=1.0, stone=1.6, food=1.2, gold=5.0, clay=1.4, iron=3.0, herbs=2.0,
                  planks=2.6, bricks=3.4, tools=9.0, wool=2.2, cloth=7.0, ale=3.6, weapons=12.0, bows=8.0, armor=16.0)   # crowns per unit, before demand
BUY_MARKUP = 1.3           # buying costs this much more than selling earns
TRADE_LOT = 10             # units per trade
SATURATION = 0.05          # each lot sold lowers that town's demand by this share (buying raises it)
DEMAND_RECOVERY = 0.5      # each dawn, demand moves this share of the way back to normal
NEIGHBOUR_COUNT = 3
NEIGHBOUR_NAMES = ("Ashford", "Brackenmoor", "Cairnwick", "Dunmere", "Elmstead", "Fernhollow",
                   "Greywater", "Harrowgate", "Ivybridge", "Kestrel Hill")
STANDINGS = ((0, "Wary"), (30, "Neutral"), (50, "Friendly"), (75, "Trusted"), (90, "Allied"))   # by relations 0-100
NEGLECT_DAYS = 3           # days without trade before relations slip...
NEGLECT_LOSS = 1           # ...by this much each dawn (never below NEGLECT_FLOOR)
NEGLECT_FLOOR = 15
STOCK_REFILL = 0.4         # each dawn a neighbour's stock of a good recovers this share of the way to its full shelf
STOCK_PER_SIZE = 1.0       # full shelf = size x this x how plentiful the good is there
TRADER_RELATION = 60       # caravans from friends this warm bring a settler (two from ALLIED_RELATION)
ALLIED_RELATION = 85
CONTRACT_CHANCE = 0.35     # per dawn, per neighbour with no standing order (from Village)
CONTRACT_DAYS = 4          # days to fill an order
CONTRACT_MARGIN = (1.4, 1.9)   # reward = goods' base value x this
CONTRACT_REL = 8           # relations gained for filling an order, lost (x0.5) for letting it lapse
CONTRACT_GOODS = ("wood", "stone", "food", "clay", "iron", "planks", "bricks", "tools", "wool", "cloth", "ale", "bows", "weapons", "armor")
CARAVAN_STAY = 50          # seconds a caravan waits at your hall
CARAVAN_CHANCE = 0.7       # chance a caravan comes on a given day (from day 2)

# ---- Tech tree -------------------------------------------------------------------
# Research one at a time: pay up front, then it takes `time` seconds of game time.
# branch/col place it on the tree screen; req lists techs that must be known first.
TECH_BRANCHES = ("Industry", "Farming", "Warfare", "Civics", "Crafts")
TECHS = {
    # Industry
    "axes":       dict(name="Sharpened Axes",   branch=0, col=0, tier=0, req=(),                       cost=dict(wood=30, food=10),            time=25, desc="Wood is cut 30% faster"),
    "quarry":     dict(name="Quarrying",        branch=0, col=1, tier=1, req=("axes",),                cost=dict(wood=50, stone=20),           time=35, desc="Stone is quarried 30% faster"),
    "baskets":    dict(name="Carts & Baskets",  branch=0, col=2, tier=1, req=("axes",),                cost=dict(wood=60),                     time=30, desc="Gatherers carry 8 instead of 5"),
    "deep_mines": dict(name="Deep Mines",       branch=0, col=3, tier=2, req=("quarry",),              cost=dict(wood=80, stone=60, gold=30),  time=45, desc="Clay, iron and gold are dug 35% faster"),
    "guilds":     dict(name="Craft Guilds",     branch=0, col=4, tier=3, req=("quarry", "baskets"),    cost=dict(wood=120, stone=120, gold=60, clay=30), time=60, desc="Buildings cost 20% less and go up 50% faster"),
    "engineering": dict(name="Engineering",     branch=0, col=5, tier=4, req=("guilds", "deep_mines"), cost=dict(planks=40, bricks=30, gold=80, iron=20), time=70, desc="Building 40% faster again, towers and walls get 50% more health"),
    # Farming
    "rotation":   dict(name="Crop Rotation",    branch=1, col=0, tier=0, req=(),                       cost=dict(wood=20, food=20),            time=25, desc="Farms grow food 40% faster"),
    "herb_gardens": dict(name="Herb Gardens",   branch=1, col=1, tier=1, req=("rotation",),            cost=dict(wood=30, food=20, herbs=5),   time=30, desc="Healers heal 50% faster, herbs regrow twice as fast"),
    "snares":     dict(name="Snares & Trails",  branch=1, col=2, tier=1, req=("rotation",),            cost=dict(wood=40, food=20),            time=30, desc="Hunters bring back 6 food, berries regrow twice as fast"),
    "smoking":    dict(name="Smoking & Salting", branch=1, col=3, tier=2, req=("rotation",),           cost=dict(wood=80, stone=40, gold=20),  time=45, desc="Settlers eat 25% less at dawn"),
    "plough":     dict(name="Heavy Plough",     branch=1, col=4, tier=3, req=("smoking",),             cost=dict(wood=120, stone=60, gold=50), time=60, desc="Each farm takes 3 farmers"),
    "windmills":  dict(name="Windmills",        branch=1, col=5, tier=4, req=("plough",),              cost=dict(planks=40, stone=100, gold=60, cloth=6), time=65, desc="Every farm harvest gives 2 food"),
    # Warfare
    "spears":     dict(name="Spears & Shields", branch=2, col=0, tier=1, req=(),                       cost=dict(wood=50, stone=20),           time=30, desc="Guards deal 30% more damage"),
    "fletching":  dict(name="Fletching",        branch=2, col=1, tier=1, req=(),                       cost=dict(wood=60, food=10),            time=30, desc="Archers and towers deal 30% more damage and reach 40 further"),
    "siegecraft": dict(name="Siegecraft",       branch=2, col=2, tier=2, req=("spears",),              cost=dict(wood=100, stone=40, iron=10), time=45, desc="Triple damage to rival camps' great tents"),
    "drills":     dict(name="Militia Drills",   branch=2, col=3, tier=2, req=("spears",),              cost=dict(wood=60, stone=40, gold=30, iron=10), time=45, desc="Guards and archers get 40% more health, +2 guard slots"),
    "watchfires": dict(name="Watchfires",       branch=2, col=4, tier=3, req=("fletching",),           cost=dict(wood=120, stone=80, gold=40), time=55, desc="Towers and outposts shoot 35% faster"),
    "chivalry":   dict(name="Chivalry",         branch=2, col=5, tier=4, req=("drills", "fletching"),  cost=dict(stone=120, gold=120, iron=30), time=70, desc="You hit 50% harder, have 200 health and return in 5s"),
    # Civics
    "tales":      dict(name="Hearth Tales",     branch=3, col=0, tier=0, req=(),                       cost=dict(food=15),                     time=20, desc="Settlers arrive 25% faster"),
    "masonry":    dict(name="Masonry",          branch=3, col=1, tier=1, req=(),                       cost=dict(wood=20, stone=40),           time=35, desc="Buildings and walls get 50% more health, the hall 25%"),
    "schooling":  dict(name="Apprentices",      branch=3, col=2, tier=1, req=("tales",),               cost=dict(wood=40, food=30),            time=35, desc="People learn their jobs 50% faster"),
    "coinage":    dict(name="Coinage",          branch=3, col=3, tier=2, req=("tales",),               cost=dict(stone=30, gold=30),           time=40, desc="+1 gold per settler each dawn"),
    "festivals":  dict(name="Feast Days",       branch=3, col=4, tier=3, req=("coinage",),             cost=dict(food=120, gold=60, ale=10),   time=50, desc="+1 cozy for every 6 settlers, and everyone's mood +8"),
    "charter":    dict(name="Royal Charter",    branch=3, col=5, tier=4, req=("coinage", "masonry"),   cost=dict(stone=100, gold=200, clay=40), time=70, desc="Settlement upgrades cost 25% less, +4 housing"),
    # Crafts
    "sawpits":    dict(name="Saw Pits & Kilns", branch=4, col=0, tier=1, req=(),                       cost=dict(wood=60, clay=10),            time=30, desc="Sawmills and brickworks work 35% faster"),
    "trade_routes": dict(name="Trade Routes",   branch=4, col=1, tier=1, req=(),                       cost=dict(wood=40, gold=25),            time=30, desc="Caravans pay 15% more and charge 15% less"),
    "weaving":    dict(name="Looms",            branch=4, col=2, tier=2, req=("sawpits",),             cost=dict(planks=15, wool=10),          time=40, desc="Pastures and weaveries work 35% faster"),
    "brewing":    dict(name="Brewing",          branch=4, col=3, tier=2, req=("sawpits",),             cost=dict(planks=15, food=60),          time=40, desc="Breweries make 3 ale a batch instead of 2"),
    "toolmaking": dict(name="Fine Tools",       branch=4, col=4, tier=3, req=("weaving",),             cost=dict(iron=25, planks=20, tools=4), time=55, desc="Tools wear out half as fast and speed work by 30%, not 20%"),
    "banking":    dict(name="Banking",          branch=4, col=5, tier=4, req=("trade_routes", "coinage"), cost=dict(gold=250, cloth=10, bricks=20), time=70, desc="Markets and merchants bring in double gold"),
}

# children are not a job you can give out, but they have a colour and a name
JOB_COLORS["child"] = (250, 200, 215)
JOB_NAMES["child"] = "Child"

# ---------------------------------------------------------------- the hero's own skill tree
# One skill point per hero level after the first. Each skill needs the one before it in its
# branch and a hero level. "me" buffs the hero himself, "town" is a passive for the whole colony.
#   me:   dmg (x), hp (+), work (x), speed (x), regen (+hp/s)
#   town: fight (fighter damage x), tower (tower/hall shots x), reach (+tower range), build (x),
#         gather (x), farm (x), mood (+), arrive (arrivals x faster), gold (dawn gold x),
#         xp (job xp x), heal (healing x), research (x), trade (x)
HERO_BRANCHES = ["Warlord", "Steward", "Sovereign"]
HERO_BRANCH_COLORS = [(220, 90, 80), (190, 150, 90), (235, 200, 90)]
HERO_SKILLS = {
    # Warlord
    "sword_arm":   dict(name="Sword Arm",     branch=0, tier=1, cost=1, lvl=2,  me=dict(dmg=0.20),            town=dict(fight=0.05)),
    "iron_hide":   dict(name="Iron Hide",     branch=0, tier=2, cost=1, lvl=4,  me=dict(hp=60),               town=dict(heal=0.15)),
    "rally":       dict(name="Rallying Cry",  branch=0, tier=3, cost=1, lvl=6,  me=dict(speed=0.10),          town=dict(fight=0.08)),
    "eagle_eye":   dict(name="Eagle Eye",     branch=0, tier=4, cost=2, lvl=9,  me=dict(dmg=0.10),            town=dict(tower=0.15, reach=25)),
    "battle_scar": dict(name="Battle-Hardened", branch=0, tier=5, cost=2, lvl=13, me=dict(hp=80, regen=2.0),  town=dict(heal=0.25)),
    "dragonslayer":dict(name="Dragonslayer",  branch=0, tier=6, cost=3, lvl=17, me=dict(dmg=0.40),            town=dict(fight=0.12, tower=0.10)),
    # Steward
    "strong_back": dict(name="Strong Back",   branch=1, tier=1, cost=1, lvl=2,  me=dict(work=0.20),           town=dict(build=0.10)),
    "woodsman":    dict(name="Woodsman",      branch=1, tier=2, cost=1, lvl=4,  me=dict(speed=0.05),          town=dict(gather=0.08)),
    "foreman":     dict(name="Foreman",       branch=1, tier=3, cost=1, lvl=6,  me=dict(work=0.15),           town=dict(build=0.15)),
    "harvest":     dict(name="Harvest Lord",  branch=1, tier=4, cost=2, lvl=9,  me=dict(),                    town=dict(farm=0.15, gather=0.05)),
    "mason":       dict(name="Master Mason",  branch=1, tier=5, cost=2, lvl=13, me=dict(work=0.30),           town=dict(build=0.20)),
    "golden_age":  dict(name="Golden Age",    branch=1, tier=6, cost=3, lvl=17, me=dict(work=0.20),           town=dict(gather=0.10, farm=0.10, build=0.10)),
    # Sovereign
    "charm":       dict(name="Charm",         branch=2, tier=1, cost=1, lvl=2,  me=dict(regen=0.5),           town=dict(mood=4)),
    "patron":      dict(name="Patron",        branch=2, tier=2, cost=1, lvl=4,  me=dict(),                    town=dict(xp=0.20)),
    "open_gates":  dict(name="Open Gates",    branch=2, tier=3, cost=1, lvl=6,  me=dict(),                    town=dict(arrive=0.15)),
    "treasurer":   dict(name="Treasurer",     branch=2, tier=4, cost=2, lvl=9,  me=dict(),                    town=dict(gold=0.25, trade=0.10)),
    "scholar_king":dict(name="Scholar King",  branch=2, tier=5, cost=2, lvl=13, me=dict(),                    town=dict(research=0.25, xp=0.15)),
    "beloved":     dict(name="Beloved",       branch=2, tier=6, cost=3, lvl=17, me=dict(hp=40),               town=dict(mood=8, arrive=0.10)),
}
HERO_ME_TEXT = dict(dmg="+{:.0%} damage", hp="+{:.0f} health", work="+{:.0%} work speed", speed="+{:.0%} speed", regen="+{:.1f} health/s")
HERO_TOWN_TEXT = dict(fight="fighters +{:.0%} dmg", tower="towers +{:.0%} dmg", reach="towers +{:.0f} range",
                      build="building +{:.0%}", gather="gathering +{:.0%}", farm="farms +{:.0%}", mood="+{:.0f} mood for all",
                      arrive="arrivals +{:.0%} faster", gold="+{:.0%} dawn gold", xp="job xp +{:.0%}",
                      heal="healing +{:.0%}", research="research +{:.0%}", trade="trade prices +{:.0%}")

# ---------------------------------------------------------------- rebuilding in better places
# The steward tears down buildings it put in poor spots (off the town plan because the plan's lots
# were full, or towers left deep inside after the border grew) and rebuilds them on a free planned lot.
# The new one goes up first; the old one comes down (half refunded) once it's finished.
RENOVATE_EVERY = 40.0      # seconds between the steward's reviews
RENOVATE_FROM_TIER = 1     # from Township
RENOVATE_GAIN = 60         # the new lot must be at least this much closer to the hall (or fix a tower)
RENOVATE_TOWER_IN = 0.6    # a tower closer to the hall than this share of the border radius is moved out
# Rival bands do the same with their towers once their land has grown past them.
CAMP_RENOVATE_EVERY = 60.0
CAMP_TOWER_IN = 0.55       # a camp tower inside this share of its land's radius is moved out to the edge

# ---------------------------------------------------------------- walled kingdoms
# From Village the steward rings the town with a palisade and gates on the four main streets; from Town it digs
# a moat outside the wall with drawbridges on the streets; from Stronghold it rebuilds the palisade in stone.
# The ring stays where it is as the border grows past it: the old town sits inside, an outer town grows round it.
WALL_RING = 414            # the wall's radius round the hall (the Village border less room for the moat)
MOAT_RING = 444            # the moat's
WALLS_FROM_TIER = 2
MOAT_FROM_TIER = 3
STONE_FROM_TIER = 4
WALL_BATCH = 8             # wall sites the steward keeps going at once
WALL_GATE_W = 15           # ring cells this close to a main street's middle (or a diagonal) are gates (drawbridges on the moat)
MOAT_SLOW = 0.3            # raiders wading a moat move at this share of their speed
BRIDGE_RAISE = 320         # drawbridges go up when raiders come this close
