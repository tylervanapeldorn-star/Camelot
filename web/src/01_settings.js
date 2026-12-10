// ============================================================ settings (from camelot/settings.py)
const S = {
  SCREEN_W:1280, SCREEN_H:720, WORLD_W:9000, WORLD_H:6750,
  TOP_BAR:34, BOTTOM_BAR:30, SIDE_PANEL:230,
  DAY_LEN:110.0, NIGHT_LEN:40.0,
  RESOURCES:["wood","stone","food","gold","crowns","clay","iron","herbs","planks","bricks","tools","wool","cloth","ale","weapons","bows","armor"],
  RAW:["wood","stone","food","gold","crowns","clay","iron","herbs"],   // shown in the top bar; the rest are made goods (E opens the economy)   // crowns: the coin every community accepts (trade)
  START_RESOURCES:{wood:0,stone:0,food:10,gold:0,crowns:0,clay:0,iron:0,herbs:0,planks:0,bricks:0,tools:0,wool:0,cloth:0,ale:0,weapons:0,bows:0,armor:0},
  TIERS:[
    {name:"Camp",       radius:260, housing:2,  pop:0,  hall_hp:400,  cost:{}},
    {name:"Township",   radius:360, housing:4,  pop:4,  hall_hp:700,  cost:{wood:60,stone:15,food:20}},
    {name:"Village",    radius:460, housing:6,  pop:9,  hall_hp:1100, cost:{wood:220,stone:100,food:80,gold:40}},
    {name:"Town",       radius:560, housing:8,  pop:15, hall_hp:1600, cost:{wood:380,stone:260,food:150,gold:120,planks:20}},
    {name:"Stronghold", radius:660, housing:10, pop:22, hall_hp:2400, cost:{wood:450,stone:420,food:220,gold:260,planks:30,bricks:25,tools:6}},
    {name:"Castle",     radius:760, housing:14, pop:30, hall_hp:3500, cost:{wood:600,stone:700,food:300,gold:500,bricks:40,tools:12,cloth:15}},
  ],
  BUILDINGS:{
    hut:       {name:"Hut",        key:"1", build:8, size:[46,40], cost:{wood:15},                   hp:150, tier:0, housing:3, color:[150,110,70], desc:"Houses 3 settlers"},
    farm:      {name:"Farm",       key:"2", build:10, size:[84,60], cost:{wood:20},                   hp:120, tier:0, workers:2, color:[170,150,60], desc:"2 farmers grow food"},
    palisade:  {name:"Palisade",   key:"3", build:1.5, size:[28,28], cost:{wood:3},                    hp:220, tier:0, wall:true, color:[120,85,50], desc:"Wooden wall. Drag to paint"},
    tower:     {name:"Tower",      key:"4", build:16, size:[36,36], cost:{wood:40,stone:20},          hp:320, tier:1, color:[110,100,90], range:270, damage:14, rate:1.1, desc:"Shoots raiders"},
    storehouse:{name:"Storehouse", key:"5", build:12, size:[56,44], cost:{wood:40,stone:10},          hp:200, tier:1, color:[130,95,60], desc:"Drop-off point for gatherers"},
    tavern:    {name:"Tavern",     key:"6", build:18, size:[60,48], cost:{wood:70,stone:30,gold:10},  hp:200, tier:1, workers:1, color:[160,80,50], desc:"Word spreads: settlers arrive faster"},
    barracks:  {name:"Barracks",   key:"7", build:22, size:[72,50], cost:{wood:80,stone:40,gold:20,iron:10}, hp:300, tier:2, color:[120,60,60], desc:"+4 guard slots, tougher guards"},
    market:    {name:"Market",     key:"8", build:18, size:[64,50], cost:{wood:60,stone:30},          hp:200, tier:2, workers:1, color:[180,140,40], desc:"+1 gold per settler each dawn"},
    stonewall: {name:"Stone Wall", key:"9", build:3, size:[28,28], cost:{stone:6},                   hp:700, tier:3, wall:true, color:[140,140,150], desc:"Strong wall. Drag to paint"},
    lodge:     {name:"Hunting Lodge", key:"0", build:10, size:[52,42], cost:{wood:25},              hp:140, tier:0, workers:2, color:[115,90,55], desc:"2 hunters bring back game for food"},
    scoutcamp: {name:"Scout Camp", key:"L", build:10, size:[44,40], cost:{wood:30,food:10},       hp:140, tier:0, workers:2, color:[150,120,70], desc:"2 scouts explore the wilds for supplies and lost people"},
    range:     {name:"Archery Range", key:"B", build:16, size:[70,46], cost:{wood:60,stone:10},     hp:220, tier:1, color:[140,120,70], desc:"+3 archer slots. Archers shoot from range"},
    forge:     {name:"Forge",      key:"F", build:20, size:[56,46], cost:{wood:60,stone:60,gold:20,iron:15}, hp:260, tier:2, workers:2, color:[90,80,80], desc:"2 smiths: each gives +15% damage to guards, archers, towers"},
    garden:    {name:"Garden",     key:"V", build:4, size:[44,34], cost:{wood:10,food:10},          hp:60,  tier:0, deco:true, color:[110,160,80], desc:"Flowers, herbs and a bench. +3 cozy"},
    well:      {name:"Well",       key:"N", build:8, size:[30,30], cost:{wood:10,stone:25},          hp:200, tier:1, deco:true, color:[120,130,140], desc:"A place to meet and gossip. +4 cozy"},
    palace:    {name:"Palace",     key:"", build:40, size:[84,64], cost:{wood:140,stone:80,gold:50,planks:10}, hp:900, tier:2, deco:true, unique:true, color:[170,150,200], desc:"Home and court of the royal family (only one). +10 cozy, everyone is happier, more royal babies"},
    statue:    {name:"Statue",     key:"M", build:20, size:[32,32], cost:{stone:80,gold:40},         hp:400, tier:3, deco:true, color:[200,200,190], desc:"A monument to your people. +8 cozy"},
    outpost:   {name:"Outpost",    key:"Z", build:22, size:[44,44], cost:{wood:70,stone:40,food:20}, hp:360, tier:1, color:[120,90,60], range:210, damage:8, rate:1.4, desc:"Claims land away from the hall: build inside its ring, drop off goods there, it shoots raiders"},
    mine:      {name:"Mine",       key:"Q", build:18, size:[50,44], cost:{wood:60,stone:40},          hp:240, tier:2, workers:3, color:[110,95,85], desc:"3 miners dig iron (and gold from veins, from Town)"},
    bakery:    {name:"Bakery",     key:"O", build:14, size:[50,42], cost:{wood:40,stone:20,clay:15},  hp:180, tier:1, workers:2, color:[190,130,80], desc:"2 bakers: bread makes the food eaten at dawn go further"},
    school:    {name:"School",     key:"I", build:20, size:[60,46], cost:{wood:60,stone:50,gold:20,clay:20}, hp:220, tier:2, workers:2, color:[150,120,150], desc:"2 scholars: research goes faster"},
    chapel:    {name:"Chapel",     key:"C", build:24, size:[54,62], cost:{wood:80,stone:120,gold:60,bricks:20}, hp:300, tier:3, color:[200,195,175], desc:"+2 healer slots. Healers mend the wounded"},
    // more defences (no hotkey: pick them in the Build menu's Military tab)
    gate:      {name:"Gate",       key:"", build:6, size:[28,28], cost:{wood:12,stone:6}, hp:900, tier:1, wall:true, gate:true, color:[110,80,50], desc:"A door in your wall: your people walk through, raiders have to break it. Put it in a wall"},
    moat:      {name:"Moat",       key:"", build:2.5, size:[28,28], cost:{stone:1}, hp:9999, tier:2, wall:true, ground:true, moat:true, color:[60,110,150], desc:"Water ditch: raiders wade it at a crawl under your towers' fire. Your people cross at drawbridges. Drag to paint"},
    drawbridge:{name:"Drawbridge", key:"", build:8, size:[28,28], cost:{wood:16,planks:3}, hp:1000, tier:2, wall:true, bridge:true, color:[140,100,60], desc:"Crosses a moat. Raised by itself when raiders come near, and then it bars the way like a gate"},
    spikes:    {name:"Spike Pit",  key:"", build:2, size:[22,22], cost:{wood:6}, hp:60, tier:1, wall:true, ground:true, color:[110,90,60], damage:12, desc:"Sharpened stakes: hurt and slow raiders who cross them. Drag to paint. Wears down; builders mend it"},
    belltower: {name:"Bell Tower", key:"", build:18, size:[30,30], cost:{wood:60,stone:40,iron:6}, hp:260, tier:2, color:[150,130,100], desc:"Rings when raiders cross the border: people take cover sooner and fighters hit 15% harder"},
    catapult:  {name:"Catapult",   key:"", build:26, size:[40,40], cost:{wood:120,stone:60,iron:20,planks:10}, hp:300, tier:3, color:[130,100,70], range:420, damage:30, rate:4.0, splash:60, desc:"Hurls stones far: hits every raider near where they land"},
    // the economy: workshops that turn raw goods into made goods (see RECIPES). No hotkey: pick them in the build bar.
    sawmill:   {name:"Sawmill",    key:"", build:14, size:[54,42], cost:{wood:50,stone:15}, hp:200, tier:1, workers:2, color:[150,110,70], desc:"2 sawyers: 3 wood into 2 planks"},
    pasture:   {name:"Pasture",    key:"", build:10, size:[64,48], cost:{wood:35}, hp:120, tier:1, workers:2, color:[120,160,80], desc:"2 shepherds: sheep give wool"},
    brickworks:{name:"Brickworks", key:"", build:16, size:[52,44], cost:{wood:30,stone:30,clay:10}, hp:240, tier:1, workers:2, color:[170,90,60], desc:"2 brickmakers: 2 clay and 1 wood into 2 bricks"},
    weavery:   {name:"Weavery",    key:"", build:16, size:[50,42], cost:{wood:50,planks:10}, hp:180, tier:2, workers:2, color:[180,160,200], desc:"2 weavers: 2 wool into 1 cloth"},
    brewery:   {name:"Brewery",    key:"", build:16, size:[54,44], cost:{wood:50,stone:20,planks:10}, hp:200, tier:2, workers:2, color:[160,120,60], desc:"2 brewers: 3 food into 2 ale (only with food to spare)"},
    workshop:  {name:"Workshop",   key:"", build:18, size:[54,44], cost:{wood:40,stone:40,planks:15,iron:10}, hp:240, tier:2, workers:2, color:[120,110,100], desc:"2 toolmakers: 1 iron and 1 plank into 1 tools"},
    // arms for your fighters: guards and archers take them from the stores (see GEAR)
    fletchery: {name:"Fletcher",   key:"", build:14, size:[50,40], cost:{wood:40,planks:10}, hp:180, tier:1, workers:2, color:[140,120,70], desc:"2 bowyers: 2 planks and 1 wool into 1 bow"},
    weaponsmith:{name:"Weaponsmith",key:"", build:18, size:[52,44], cost:{wood:40,stone:40,iron:15}, hp:260, tier:2, workers:2, color:[110,100,105], desc:"2 bladesmiths: 2 iron and 1 plank into 1 weapon"},
    armorsmith:{name:"Armorsmith", key:"", build:20, size:[54,44], cost:{wood:40,stone:50,iron:20,planks:10}, hp:280, tier:2, workers:2, color:[130,130,140], desc:"2 armorers: 2 iron and 1 cloth into 1 suit of armor"},
  },
  WALL_GRID:28,
  /* walled kingdoms: from Village the steward rings the town with a palisade and gates on the main streets, from Town a moat with drawbridges,
     from Stronghold the palisade is rebuilt in stone. The ring stays put as the border grows: an outer town grows round the old one. */
  WALL_RING:414, MOAT_RING:444, WALLS_FROM_TIER:2, MOAT_FROM_TIER:3, STONE_FROM_TIER:4, WALL_BATCH:8, WALL_GATE_W:15, MOAT_SLOW:0.3, BRIDGE_RAISE:320,
  // building upgrades: every building can go to level 3. Level 2 needs a Township, level 3 a Town.
  // Cost = building cost x1.5 for level 2, x2.5 plus some gold for level 3. Health +25% a level (walls +50%).
  UPGRADE_TIER:[0,0,1,3], UPGRADE_COST_MULT:[0,0,1.5,2.5],
  UPGRADE_DESC:{
    hut:"+1 housing and +1 cozy a level", farm:"Farmers here work 25% faster a level", palisade:"+50% health a level",
    stonewall:"+50% health a level", spikes:"+50% damage a level", belltower:"+10% more fighter damage a level", catapult:"+30% damage a level", tower:"+30% damage and +30 range a level", storehouse:"Each load dropped here brings +1 a level",
    tavern:"Settlers arrive 4s sooner, +3 cozy and +1 innkeeper a level", barracks:"+2 guard slots a level", market:"+1 gold per 2 settlers each dawn and +1 merchant a level",
    lodge:"+1 hunter slot a level", scoutcamp:"+1 scout slot and scouts see 25% further a level", range:"+2 archer slots a level", forge:"+1 smith slot a level (and +1 to the smith cap)",
    chapel:"+1 healer slot, healing 30% faster and +3 cozy a level", bakery:"+1 baker slot a level", school:"+1 scholar slot a level", mine:"+1 miner slot a level", garden:"+3 cozy a level", well:"+4 cozy a level", statue:"+8 cozy a level", palace:"+3 royal rooms and +10 cozy a level", outpost:"+60 to its ring and +30% damage a level",
    sawmill:"+1 sawyer a level", pasture:"+1 shepherd a level", brickworks:"+1 brickmaker a level", weavery:"+1 weaver a level", brewery:"+1 brewer a level", workshop:"+1 toolmaker a level", fletchery:"+1 bowyer a level", weaponsmith:"+1 bladesmith a level", armorsmith:"+1 armorer a level"},
  OUTPOST_RADIUS:210, OUTPOST_RADIUS_LEVEL:60, OUTPOST_REACH:500, OUTPOST_MAX:3, OUTPOST_TOWERS:[1,2],   // outposts: the ring you can build in, more per level, how far past your land a new one may go
  JOB_EXTRA:{lodge:1,forge:1,range:2,chapel:1,scoutcamp:1,bakery:1,school:1,tavern:1,market:1,mine:1,sawmill:1,pasture:1,brickworks:1,weavery:1,brewery:1,workshop:1,fletchery:1,weaponsmith:1,armorsmith:1},
  // what each workshop makes per cycle of "time" seconds of work
  RECIPES:{sawmill:{job:"sawyer",inp:{wood:3},out:{planks:2},time:5}, pasture:{job:"shepherd",inp:{},out:{wool:1},time:7},
    brickworks:{job:"brickmaker",inp:{clay:2,wood:1},out:{bricks:2},time:6}, weavery:{job:"weaver",inp:{wool:2},out:{cloth:1},time:7},
    brewery:{job:"brewer",inp:{food:3},out:{ale:2},time:7}, workshop:{job:"toolmaker",inp:{iron:1,planks:1},out:{tools:1},time:8},
    fletchery:{job:"bowyer",inp:{planks:2,wool:1},out:{bows:1},time:8}, weaponsmith:{job:"bladesmith",inp:{iron:2,planks:1},out:{weapons:1},time:10},
    armorsmith:{job:"armorer",inp:{iron:2,cloth:1},out:{armor:1},time:12}},
  // arms and armor: each guard takes a weapon and armor from the stores, each archer a bow and armor. Handed back on a job change, lost when they fall
  GEAR:{guard:["weapons","armor"],archer:["bows","armor"]}, GEAR_GOODS:["weapons","bows","armor"], WEAPON_DAMAGE:1.5, BOW_DAMAGE:1.4, BOW_RANGE:30, ARMOR_HP:1.5,
  // what made goods do while in store, and how fast they are used (each dawn)
  TOOL_BOOST:1.2, TOOL_WEAR:12, CLOTH_COZY:8, CLOTH_USE:20, ALE_COZY:3, ALE_USE:2, FOOD_SPARE:3,
  // cozy: comfort points from homes, gathering places and decorations, compared with the population
  COZY_POINTS:{hut:1,bakery:1,tavern:3,chapel:3,market:2,garden:3,well:4,statue:8,palace:10},
  COZY_LEVELS:[{name:"Bleak",at:-99,work:0.9,arrive:1.15,mood:-8},{name:"Plain",at:0.3,work:1.0,arrive:1.0,mood:0},
    {name:"Homely",at:0.6,work:1.05,arrive:0.95,mood:4},{name:"Cozy",at:1.2,work:1.1,arrive:0.9,mood:8},
    {name:"Snug",at:1.8,work:1.15,arrive:0.85,mood:12},{name:"Idyllic",at:2.6,work:1.2,arrive:0.8,mood:16}],
  JOBS:["woodcutter","builder","mason","miner","farmer","hunter","scout","sawyer","shepherd","brickmaker","weaver","brewer","toolmaker","bowyer","bladesmith","armorer","baker","innkeeper","merchant","scholar","smith","guard","archer","healer"],
  JOB_COLORS:{idle:[220,220,200],woodcutter:[90,170,70],mason:[150,150,170],miner:[120,95,75],farmer:[230,200,80],guard:[70,120,220],builder:[225,130,55],hunter:[120,150,60],scout:[215,165,95],baker:[235,215,170],innkeeper:[170,90,60],merchant:[200,160,60],scholar:[140,110,170],smith:[120,110,120],archer:[60,160,170],healer:[235,235,245],sawyer:[190,140,80],shepherd:[230,230,210],brickmaker:[190,90,60],weaver:[190,150,210],brewer:[170,120,40],toolmaker:[140,140,150],bowyer:[160,130,70],bladesmith:[170,170,185],armorer:[110,120,140],child:[250,200,215]},
  JOB_RESOURCE:{woodcutter:"wood",mason:"stone",farmer:"food"},
  GATHER_TIME:{wood:0.7,stone:0.9,food:0.6,clay:0.8,iron:1.1,herbs:0.7,gold:1.4},
  CARRY:5, FARM_TIME:5.0, SETTLER_SPEED:95, SETTLER_HP:40,
  GUARD_HP:90, GUARD_DAMAGE:10, GUARD_COOLDOWN:0.8, GUARD_BASE_SLOTS:2, BARRACKS_SLOTS:4, BARRACKS_BONUS:1.5,
  FOOD_PER_SETTLER:2, TAX_PER_SETTLER:1,
  BUILDER_RATE:1.0, LEADER_BUILD_RATE:1.5, SITE_START_HP:0.2, REPAIR_RATE:10, BUILD_REACH:14,
  JOB_SLOTS:{hunter:["lodge",2],miner:["mine",3],scout:["scoutcamp",2],baker:["bakery",2],innkeeper:["tavern",1],merchant:["market",1],scholar:["school",2],smith:["forge",2],archer:["range",3],healer:["chapel",2],sawyer:["sawmill",2],shepherd:["pasture",2],brickmaker:["brickworks",2],weaver:["weavery",2],brewer:["brewery",2],toolmaker:["workshop",2],bowyer:["fletchery",2],bladesmith:["weaponsmith",2],armorer:["armorsmith",2]},
  HUNT_TIME:3.0, HUNT_FOOD:4, SMITH_BONUS:0.15, SMITH_MAX:4,
  // townsfolk at their stations (World.updateStation)
  BAKER_SAVE:0.08, BAKER_MAX:5, SCHOLAR_BOOST:0.3, INNKEEPER_COZY:2, MERCHANT_PRICE:0.05, MERCHANT_MAX:3, MERCHANT_GOLD:2,
  // everyday life: sleep at home at night, short breaks by day at the tavern, well, market or garden
  SLEEPERS:["idle","woodcutter","mason","miner","farmer","hunter","scout","baker","merchant","scholar","smith","sawyer","shepherd","brickmaker","weaver","brewer","toolmaker","bowyer","bladesmith","armorer","child"],
  BREAK_EVERY:[50,110], BREAK_LEN:6.0, BREAK_CHEER:6, CHEER_MAX:15, CHEER_DECAY:0.08, SPOTS:["tavern","well","market","garden","statue"],
  // scouts range far past the border, spot finds and bring them home (World.updateScout)
  SCOUT_SPEED:135, SCOUT_HP:50, SCOUT_SIGHT:260, LEADER_SIGHT:180, SCOUT_SEARCH:4.0, SCOUT_RANGE:[380,1700],
  FINDS_START:24, FINDS_MAX:40, FINDS_PER_DAWN:1, FIND_MIN_DIST:850,
  FINDS:{
    cache:    {name:"abandoned cache", weight:4, supplies:{wood:[25,50],stone:[10,30]}, people:[0,0]},
    ruins:    {name:"old ruins",       weight:3, supplies:{stone:[35,70],gold:[10,30]}, people:[0,0]},
    orchard:  {name:"wild orchard",    weight:3, supplies:{food:[30,60]}, people:[0,0]},
    wreck:    {name:"wrecked cart",    weight:2, supplies:{gold:[20,45],crowns:[5,15]}, people:[0,0]},
    survivors:{name:"lost travellers", weight:3, supplies:{}, people:[1,3]},
    hermit:   {name:"hermit's hut",    weight:1, supplies:{food:[10,25]}, people:[1,1]},
  },
  ARCHER_HP:60, ARCHER_DAMAGE:8, ARCHER_RANGE:175, ARCHER_COOLDOWN:1.0, HEAL_RATE:8, HEAL_REACH:30, HERB_HEAL:1.5, HERB_HP:20,
  // job skill: better at a job by doing it, levels 1-10, then prestige stars (each +40% for good, then a fresh, longer climb)
  SKILL_MAX:10, SKILL_XP:25.0, SKILL_PER_LEVEL:0.04, SKILL_STAR:0.4, SKILL_STARS_MAX:3, SKILL_STAR_XP:0.5, SKILL_FIT:0.3, CLAY_KEEP:60,
  LEADER_SPEED:190, LEADER_HP:140, LEADER_DAMAGE:22, LEADER_COOLDOWN:0.45, LEADER_GATHER_TIME:0.45, LEADER_RESPAWN:10.0,
  HERO_MAX:20, HERO_XP:30, HERO_HP_PER:12, HERO_DMG_PER:0.08, HERO_WORK_PER:0.06, HERO_SPEED_PER:0.012,
  HERO_XP_KILL:3, HERO_XP_TENT:0.04, HERO_XP_BUILD:0.5, HERO_XP_GATHER:0.6, HERO_XP_FIND:10,
  HERO_REST:0.35, HERO_READY:0.9, HERO_PATROL:180, HERO_FIND_REACH:700,
  // homes: every family (kin, plus partners) lives together in one house, a hut or the hall. A house takes as
  // many as the family needs, but each person over its room costs comfort
  CROWD_COZY:3, CROWD_MOOD:10, KIN_OVERFLOW:0.25,
  // ages: everyone grows older, YEARS_PER_DAY years each game day (day + night); frail people die of old age near 50, hardy ones near 60
  YEARS_PER_DAY:4, CHILD_DAYS:4, ADULT_AGE:18,   // grown-ups age YEARS_PER_DAY a day; babies stay 0 for their "year" (CHILD_DAYS days), then jump to ADULT_AGE
  ARRIVE_AGE:[18,30], OLD_AGE:[50,60], FERTILE_AGE:45, ELDER_AGE:50,
  WOUND_YEARS:1, FAMINE_YEARS:1, HEALER_YEARS:2,   // life lost when badly hurt at dawn / in a famine; longer lives with a healer at work
  // children: partners who share a home have babies at dawn; a child eats and needs room but can't work until ADULT_AGE
  // courting: extra liking per meeting between single grown-ups close in age
  COURTING:2, BIRTH_CHANCE:0.4, BIRTH_GAP:2, BIRTH_FOOD:2, CHILD_MAX:3, CHILD_FOOD:1, CHILD_HP:25, CHILD_SPEED:0.8,
  ARRIVAL_BASE:40.0, ARRIVAL_MIN:10.0,
  NODE_SPECS:{tree:{resource:"wood",amount:30,radius:16}, rock:{resource:"stone",amount:45,radius:18}, berry:{resource:"food",amount:12,radius:11,regrow:7.0},
    // more of the land's riches; "tier" is the settlement stage needed before anyone can harvest them
    herbs:{resource:"herbs",amount:8,radius:10,regrow:10.0,name:"Herb patch"}, clay:{resource:"clay",amount:40,radius:15,tier:1,name:"Clay pit"},
    iron:{resource:"iron",amount:50,radius:17,tier:2,name:"Iron deposit"}, goldvein:{resource:"gold",amount:30,radius:15,tier:3,name:"Gold vein"}},
  ENEMIES:{
    looter: {name:"Looter",      hp:30,  damage:4,  speed:75, cooldown:1.0, radius:9,  cost:2,  color:[150,120,90]},
    rebel:  {name:"Rebel",       hp:50,  damage:7,  speed:70, cooldown:1.0, radius:10, cost:3,  color:[170,70,60]},
    raider: {name:"Warband",     hp:90,  damage:12, speed:80, cooldown:0.9, radius:11, cost:5,  color:[120,40,40]},
    soldier:{name:"Man-at-arms", hp:140, damage:16, speed:65, cooldown:1.0, radius:11, cost:7,  color:[90,90,110]},
    folk:   {name:"Camp worker", hp:25,  damage:2,  speed:55, cooldown:1.2, radius:8,  cost:1,  color:[140,120,95]},
    knight: {name:"Knight",      hp:260, damage:25, speed:95, cooldown:1.1, radius:13, cost:12, color:[60,60,80]},
  },
  RAID_STAGES:[
    {title:"Looters", pool:["looter"]},
    {title:"Rebels", pool:["looter","rebel"]},
    {title:"A warband", pool:["rebel","raider"]},
    {title:"An army", pool:["raider","soldier"]},
    {title:"The royal army", pool:["soldier","knight"]},
  ],
  FIRST_RAID_NIGHT:4, RAID_SPAWN_DIST:1300,
  // rival camps (camelot/camps.py): bands that settle far out, grow like you and send warbands every few nights
  CAMP_COUNT:2, CAMP_SECOND_DAY:4, CAMP_DIST:[2900,3300], CAMP_CORE:40,
  CAMP_LEVELS:[
    {name:"Camp",     need:0,   hp:1500, garrison:4,  towers:0, radius:170},
    {name:"Village",  need:30,  hp:2500, garrison:7,  towers:1, radius:245},
    {name:"Stockade", need:70,  hp:3600, garrison:10, towers:2, radius:320},
    {name:"Keep",     need:120, hp:5000, garrison:14, towers:3, radius:395},
    {name:"Fortress", need:185, hp:7000, garrison:18, towers:4, radius:470},
  ],
  CAMP_BORDER_SPEED:12, CAMP_BORDER_GAP:120, CAMP_BORDER_MIN:140, CAMP_RING_WILDS:0.00035,
  CAMP_NAMES:["the Black Boar","the Red Hand","the Wolf Clan","the Ashen Men","the Iron Crows"],
  CAMP_COLORS:[[150,40,40],[120,60,140],[60,60,70],[170,110,40],[40,90,110]],
  CAMP_GROWTH:0.07, CAMP_LAND:0.02, CAMP_LAND_MAX:0.6, CAMP_LOSS:0.6, CAMP_ATTACK_NIGHTS:[3,3,2,2,2],
  CAMP_BAND:0.35, CAMP_BAND_BASE:4, CAMP_BAND_POP:0.4, CAMP_GARRISON_T:16, CAMP_HOME_SCALE:1.2, CAMP_GUARD_REACH:110,
  CAMP_TOWER_RANGE:200, CAMP_TOWER_DAMAGE:6, CAMP_TOWER_RATE:1.6, CAMP_POST_LEVELS:[2,4],
  CAMP_POST:{hp:900, garrison:4, towers:1, radius:100}, CAMP_POST_WAY:0.4, CAMP_RESETTLE_DAYS:5,
  // what a camp builds: its folk gather wood, stone and food from its land, place these as sites and build them
  CAMP_BUILDINGS:{
    tent:     {name:"Tent",       size:[26,22], cost:{wood:10},           work:8,  folk:2},
    hut:      {name:"Hut",        size:[32,26], cost:{wood:24,stone:6},   work:14, folk:3},
    longhouse:{name:"Longhouse",  size:[48,30], cost:{wood:45,stone:20},  work:24, folk:5},
    pen:      {name:"Pen",        size:[40,30], cost:{wood:14},           work:10, food:0.12},   // food: per second of daylight
    field:    {name:"Field",      size:[44,32], cost:{wood:12},           work:10, food:0.1},
    tower:    {name:"Watchtower", size:[20,20], cost:{wood:30,stone:12},  work:16},
    forge:    {name:"War forge",  size:[32,26], cost:{wood:20,stone:25},  work:18},
    palisade: {name:"Palisade",   size:[0,0],   cost:{wood:70},           work:40},
  },
  CAMP_PLAN:[   // per level: what it builds before it can grow, then the bigger great tent's cost and work
    {build:["tent","tent","pen","tent"],        up:{wood:40,stone:10,food:30},  work:25},
    {build:["hut","field","tower","hut","tent"], up:{wood:60,stone:30,food:60},  work:35},
    {build:["palisade","forge","tower","hut"],  up:{wood:90,stone:60,food:90},  work:45},
    {build:["longhouse","field","tower","hut","pen"], up:{wood:120,stone:90,food:120}, work:55},
    {build:["longhouse","tower","hut"],         up:null,                work:0},
  ],
  CAMP_WILDS:{tree:40,rock:14,berry:8}, CAMP_STOCK_CAP:{wood:250,stone:150,food:120}, CAMP_START_STOCK:{wood:20,stone:0,food:20},
  CAMP_FOLK_START:3, CAMP_FOLK_T:20, CAMP_FOLK_FOOD:4, CAMP_CARRY:3, CAMP_GATHER_T:2.5, CAMP_BUILD_RATE:1.0, CAMP_FOLK_REACH:160,
  CAMP_POST_COST:{wood:40,stone:15}, CAMP_POST_WORK:30, CAMP_FORGE_SCALE:1.15,
  // free will: each band has a temper, and it spreads out into hamlets when crowded, its woods are worked out or its stores are full
  CAMP_MOODS:{warlike:{name:"Warlike",raid:-1,hamlets:-1,posts:[3],stock:1.0,desc:"raids often and pushes war posts toward you"},
              settlers:{name:"Settlers",raid:1,hamlets:1,posts:[],stock:1.0,desc:"spreads out, settling hamlets on good land"},
              greedy:{name:"Greedy",raid:0,hamlets:0,posts:[],stock:1.5,desc:"hoards wood and stone and claims rich land"}},
  CAMP_HAMLETS:[0,1,2,2,3],
  HAMLET:{hp:700,garrison:2,radius:110,radius_per:10,radius_max:170,cost:{wood:50,stone:10},work:30,dist:[330,700],min_nodes:4,cooldown:150},
  HAMLET_PLAN:["tent","field","pen","tent","hut","tower","hut","field"], HAMLET_THIN:14,
  // rival camps have to survive: everyone eats at dawn; hunger makes them weak and desperate
  CAMP_EAT:2, CAMP_STARVE:0.5, CAMP_HUNGRY_GROWTH:0.25, CAMP_GUARD_FOOD:5, CAMP_HUNT_T:7, CAMP_HUNT_FOOD:4,
  RAID_STEAL:{food:8,wood:6,gold:4},   // what a raider grabs from your stores before running home
  CAMP_LOOT:{gold:40, food:25, wood:40, iron:4}, DEFENSE_SHARE_WAR:0.45, WAR_MARGIN:1.8,
  // personality & relationships (background simulation, see Society)
  TRAITS:["bravery","diligence","sociability","temper","loyalty","curiosity"],
  QUIRKS:["early riser","storyteller","glutton","pious","greedy","gentle","stubborn","homesick","jester","worrier","dreamer","stern"],
  SOCIAL_TICK:1.0, SOCIAL_RANGE:70, KIN_CHANCE:0.25, FRIEND_AT:40, CLOSE_FRIEND_AT:70, PARTNER_AT:75, RIVAL_AT:-40,
  GRIEF_DECAY:0.5, MEMORY_LEN:8,
  // steward: automatic jobs and building from the colony's needs
  // stuck failsafe
  REST_HEAL:2.0, IDLE_HEAL:0.25, CALM_T:6.0, FALL_BACK:0.3, RALLY_BACK:0.8, MOOD_WORK:0.3, BRAVE_ALARM:0.4,
  MUSTER_SHARE:0.7, MUSTER_MAX:25.0, FLEE_HP:0.25, FOLK_SCARE:120, ENEMY_HEAL:0.02,
  STUCK_CHECK:3.0, STUCK_WALK:200, STUCK_NET:12, LEADER_HOME_COOLDOWN:20,
  // trade with neighbouring communities: sell goods for crowns, buy goods with crowns
  TRADE_GOODS:["wood","stone","food","gold","clay","iron","herbs","planks","bricks","tools","wool","cloth","ale","weapons","bows","armor"], BASE_PRICE:{wood:1.0,stone:1.6,food:1.2,gold:5.0,clay:1.4,iron:3.0,herbs:2.0,planks:2.6,bricks:3.4,tools:9.0,wool:2.2,cloth:7.0,ale:3.6,weapons:12.0,bows:8.0,armor:16.0},
  BUY_MARKUP:1.3, TRADE_LOT:10, SATURATION:0.05, DEMAND_RECOVERY:0.5, NEIGHBOUR_COUNT:3,
  NEIGHBOUR_NAMES:["Ashford","Brackenmoor","Cairnwick","Dunmere","Elmstead","Fernhollow","Greywater","Harrowgate","Ivybridge","Kestrel Hill"],
  CARAVAN_STAY:50, CARAVAN_CHANCE:0.7,
  STANDINGS:[[0,"Wary"],[30,"Neutral"],[50,"Friendly"],[75,"Trusted"],[90,"Allied"]],   // by relations 0-100
  NEGLECT_DAYS:3, NEGLECT_LOSS:1, NEGLECT_FLOOR:15,   // friends you ignore for this many days slip away each dawn
  STOCK_REFILL:0.4, STOCK_PER_SIZE:1.0,               // a neighbour's shelf refills this share a dawn; full shelf = size x this x plenty
  TRADER_RELATION:60, ALLIED_RELATION:85,             // warm caravans bring a settler (two when allied)
  CONTRACT_CHANCE:0.35, CONTRACT_DAYS:4, CONTRACT_MARGIN:[1.4,1.9], CONTRACT_REL:8,   // standing orders
  CONTRACT_GOODS:["wood","stone","food","clay","iron","planks","bricks","tools","wool","cloth","ale","bows","weapons","armor"],
  // town plan (Steward.planLots): two main streets cross at the hall. Homes (and gardens, wells) stand in tidy rows
  // along the east-west street, the craft quarter lines the street north, fields the street south, a square of
  // civic buildings flanks the hall, and towers ring the border evenly
  PLAN_ZONE:{hut:"homes",garden:"homes",well:"homes",farm:"fields",storehouse:"crafts",mine:"crafts",bakery:"crafts",school:"square",lodge:"crafts",scoutcamp:"crafts",forge:"crafts",
    range:"crafts",barracks:"crafts",tavern:"square",market:"square",chapel:"square",statue:"square",tower:"ring",palace:"crafts",
    sawmill:"crafts",pasture:"fields",brickworks:"crafts",weavery:"crafts",brewery:"crafts",workshop:"crafts",fletchery:"crafts",weaponsmith:"crafts",armorsmith:"crafts",belltower:"square",catapult:"square"},
  // defences: spike pits, the bell tower, catapults and the hall's own archers
  SPIKE_EVERY:0.7, SPIKE_WEAR:6, SPIKE_SLOW:0.5, BELL_BONUS:0.15, BELL_ALARM:300, HALL_SHOTS:{tier:2,range:240,damage:8,rate:1.2},
  STREET_HALF:22, PLAN_HALL:[90,75], HOME_ROWS:[48,92,172,216,296,340], HOME_STEP:54, PLAN_LANES:[132,256],
  /* rebuilding in better places: the steward moves its own off-plan buildings (and towers left deep inside) onto a free planned lot;
     the new one goes up first, the old comes down (half refunded) when it's finished. Bands move inner towers out to their edge. */
  RENOVATE_EVERY:40.0, RENOVATE_FROM_TIER:1, RENOVATE_GAIN:60, RENOVATE_TOWER_IN:0.6, CAMP_RENOVATE_EVERY:60.0, CAMP_TOWER_IN:0.55,
  STEWARD_JOBS_EVERY:4.0, STEWARD_BUILD_EVERY:5.0, STEWARD_MAX_SITES:2, DEFENSE_SHARE:0.25, DEFENSE_SHARE_RAID:0.45,
  // tech tree: research one at a time; pay up front, takes game time. col = position along its branch
  TECH_BRANCHES:["Industry","Farming","Warfare","Civics","Crafts"],
  TECHS:{
    axes:        {name:"Sharpened Axes",   branch:0,col:0,tier:0,req:[],                        cost:{wood:30,food:10},             time:25, desc:"Wood is cut 30% faster"},
    quarry:      {name:"Quarrying",        branch:0,col:1,tier:1,req:["axes"],                  cost:{wood:50,stone:20},            time:35, desc:"Stone is quarried 30% faster"},
    baskets:     {name:"Carts & Baskets",  branch:0,col:2,tier:1,req:["axes"],                  cost:{wood:60},                     time:30, desc:"Gatherers carry 8 instead of 5"},
    deep_mines:  {name:"Deep Mines",       branch:0,col:3,tier:2,req:["quarry"],                cost:{wood:80,stone:60,gold:30},    time:45, desc:"Clay, iron and gold are dug 35% faster"},
    guilds:      {name:"Craft Guilds",     branch:0,col:4,tier:3,req:["quarry","baskets"],      cost:{wood:120,stone:120,gold:60,clay:30}, time:60, desc:"Buildings cost 20% less and go up 50% faster"},
    engineering: {name:"Engineering",      branch:0,col:5,tier:4,req:["guilds","deep_mines"],   cost:{planks:40,bricks:30,gold:80,iron:20}, time:70, desc:"Building 40% faster again, towers and walls get 50% more health"},
    rotation:    {name:"Crop Rotation",    branch:1,col:0,tier:0,req:[],                        cost:{wood:20,food:20},             time:25, desc:"Farms grow food 40% faster"},
    herb_gardens:{name:"Herb Gardens",     branch:1,col:1,tier:1,req:["rotation"],              cost:{wood:30,food:20,herbs:5},     time:30, desc:"Healers heal 50% faster, herbs regrow twice as fast"},
    snares:      {name:"Snares & Trails",  branch:1,col:2,tier:1,req:["rotation"],              cost:{wood:40,food:20},             time:30, desc:"Hunters bring back 6 food, berries regrow twice as fast"},
    smoking:     {name:"Smoking & Salting",branch:1,col:3,tier:2,req:["rotation"],              cost:{wood:80,stone:40,gold:20},    time:45, desc:"Settlers eat 25% less at dawn"},
    plough:      {name:"Heavy Plough",     branch:1,col:4,tier:3,req:["smoking"],               cost:{wood:120,stone:60,gold:50},   time:60, desc:"Each farm takes 3 farmers"},
    windmills:   {name:"Windmills",        branch:1,col:5,tier:4,req:["plough"],                cost:{planks:40,stone:100,gold:60,cloth:6}, time:65, desc:"Every farm harvest gives 2 food"},
    spears:      {name:"Spears & Shields", branch:2,col:0,tier:1,req:[],                        cost:{wood:50,stone:20},            time:30, desc:"Guards deal 30% more damage"},
    fletching:   {name:"Fletching",        branch:2,col:1,tier:1,req:[],                        cost:{wood:60,food:10},             time:30, desc:"Archers and towers deal 30% more damage and reach 40 further"},
    siegecraft:  {name:"Siegecraft",       branch:2,col:2,tier:2,req:["spears"],                cost:{wood:100,stone:40,iron:10},   time:45, desc:"Triple damage to rival camps' great tents"},
    drills:      {name:"Militia Drills",   branch:2,col:3,tier:2,req:["spears"],                cost:{wood:60,stone:40,gold:30,iron:10}, time:45, desc:"Guards and archers get 40% more health, +2 guard slots"},
    watchfires:  {name:"Watchfires",       branch:2,col:4,tier:3,req:["fletching"],             cost:{wood:120,stone:80,gold:40},   time:55, desc:"Towers and outposts shoot 35% faster"},
    chivalry:    {name:"Chivalry",         branch:2,col:5,tier:4,req:["drills","fletching"],    cost:{stone:120,gold:120,iron:30},  time:70, desc:"You hit 50% harder, have 200 health and return in 5s"},
    tales:       {name:"Hearth Tales",     branch:3,col:0,tier:0,req:[],                        cost:{food:15},                     time:20, desc:"Settlers arrive 25% faster"},
    masonry:     {name:"Masonry",          branch:3,col:1,tier:1,req:[],                        cost:{wood:20,stone:40},            time:35, desc:"Buildings and walls get 50% more health, the hall 25%"},
    schooling:   {name:"Apprentices",      branch:3,col:2,tier:1,req:["tales"],                 cost:{wood:40,food:30},             time:35, desc:"People learn their jobs 50% faster"},
    coinage:     {name:"Coinage",          branch:3,col:3,tier:2,req:["tales"],                 cost:{stone:30,gold:30},            time:40, desc:"+1 gold per settler each dawn"},
    festivals:   {name:"Feast Days",       branch:3,col:4,tier:3,req:["coinage"],               cost:{food:120,gold:60,ale:10},     time:50, desc:"+1 cozy for every 6 settlers, and everyone's mood +8"},
    charter:     {name:"Royal Charter",    branch:3,col:5,tier:4,req:["coinage","masonry"],     cost:{stone:100,gold:200,clay:40},  time:70, desc:"Settlement upgrades cost 25% less, +4 housing"},
    sawpits:     {name:"Saw Pits & Kilns", branch:4,col:0,tier:1,req:[],                        cost:{wood:60,clay:10},             time:30, desc:"Sawmills and brickworks work 35% faster"},
    trade_routes:{name:"Trade Routes",     branch:4,col:1,tier:1,req:[],                        cost:{wood:40,gold:25},             time:30, desc:"Caravans pay 15% more and charge 15% less"},
    weaving:     {name:"Looms",            branch:4,col:2,tier:2,req:["sawpits"],               cost:{planks:15,wool:10},           time:40, desc:"Pastures and weaveries work 35% faster"},
    brewing:     {name:"Brewing",          branch:4,col:3,tier:2,req:["sawpits"],               cost:{planks:15,food:60},           time:40, desc:"Breweries make 3 ale a batch instead of 2"},
    toolmaking:  {name:"Fine Tools",       branch:4,col:4,tier:3,req:["weaving"],               cost:{iron:25,planks:20,tools:4},   time:55, desc:"Tools wear out half as fast and speed work by 30%, not 20%"},
    banking:     {name:"Banking",          branch:4,col:5,tier:4,req:["trade_routes","coinage"],cost:{gold:250,cloth:10,bricks:20}, time:70, desc:"Markets and merchants bring in double gold"},
  },
  SETTLER_NAMES:("Alda Ashby Bennet Brom Cedric Cora Dunstan Edith Elric Elsa Emma Finn Gareth Gwen Hal Hilda Ivo "+
    "Joan Kay Leofric Lyra Mabel Merrin Nell Osric Percy Quinn Rowan Sabine Tamsin Ulric Wat Wynn Yara "+
    "Agnes Bors Ector Isolde Lamorak Lionel Lynet Maud Orla Piers Rhys Tristan Una Wulf").split(" "),
  // only for royal titles (queen / princess)
  FEMININE_NAMES:new Set("Alda Cora Edith Elsa Emma Gwen Hilda Joan Lyra Mabel Nell Sabine Tamsin Yara Agnes Isolde Lynet Maud Orla Una Wynn Rowan".split(" ")),
  // royal family: the hero weds a citizen (Wed button on a person card, or he chooses at dawn) and they have princes and princesses.
  // Royals live in the Palace once it stands. The hero ages: at HERO_OLD_AGE the eldest grown heir takes the crown with HEIR_LEVELS of his levels.
  /* the hero's own skill tree: one point per level after the first; each skill needs the one above it and a hero level.
     me: dmg x, hp +, work x, speed x, regen +hp/s.  town: fight, tower, reach, build, gather, farm, mood, arrive, gold, xp, heal, research, trade */
  HERO_BRANCHES:["Warlord","Steward","Sovereign"], HERO_BRANCH_COLORS:[[220,90,80],[190,150,90],[235,200,90]],
  HERO_SKILLS:{
    sword_arm:{name:"Sword Arm",branch:0,tier:1,cost:1,lvl:2,me:{dmg:0.20},town:{fight:0.05}},
    iron_hide:{name:"Iron Hide",branch:0,tier:2,cost:1,lvl:4,me:{hp:60},town:{heal:0.15}},
    rally:{name:"Rallying Cry",branch:0,tier:3,cost:1,lvl:6,me:{speed:0.10},town:{fight:0.08}},
    eagle_eye:{name:"Eagle Eye",branch:0,tier:4,cost:2,lvl:9,me:{dmg:0.10},town:{tower:0.15,reach:25}},
    battle_scar:{name:"Battle-Hardened",branch:0,tier:5,cost:2,lvl:13,me:{hp:80,regen:2.0},town:{heal:0.25}},
    dragonslayer:{name:"Dragonslayer",branch:0,tier:6,cost:3,lvl:17,me:{dmg:0.40},town:{fight:0.12,tower:0.10}},
    strong_back:{name:"Strong Back",branch:1,tier:1,cost:1,lvl:2,me:{work:0.20},town:{build:0.10}},
    woodsman:{name:"Woodsman",branch:1,tier:2,cost:1,lvl:4,me:{speed:0.05},town:{gather:0.08}},
    foreman:{name:"Foreman",branch:1,tier:3,cost:1,lvl:6,me:{work:0.15},town:{build:0.15}},
    harvest:{name:"Harvest Lord",branch:1,tier:4,cost:2,lvl:9,me:{},town:{farm:0.15,gather:0.05}},
    mason:{name:"Master Mason",branch:1,tier:5,cost:2,lvl:13,me:{work:0.30},town:{build:0.20}},
    golden_age:{name:"Golden Age",branch:1,tier:6,cost:3,lvl:17,me:{work:0.20},town:{gather:0.10,farm:0.10,build:0.10}},
    charm:{name:"Charm",branch:2,tier:1,cost:1,lvl:2,me:{regen:0.5},town:{mood:4}},
    patron:{name:"Patron",branch:2,tier:2,cost:1,lvl:4,me:{},town:{xp:0.20}},
    open_gates:{name:"Open Gates",branch:2,tier:3,cost:1,lvl:6,me:{},town:{arrive:0.15}},
    treasurer:{name:"Treasurer",branch:2,tier:4,cost:2,lvl:9,me:{},town:{gold:0.25,trade:0.10}},
    scholar_king:{name:"Scholar King",branch:2,tier:5,cost:2,lvl:13,me:{},town:{research:0.25,xp:0.15}},
    beloved:{name:"Beloved",branch:2,tier:6,cost:3,lvl:17,me:{hp:40},town:{mood:8,arrive:0.10}},
  },
  HERO_NAME:"Arthur", HERO_AGE:24, HERO_OLD_AGE:72, ROYAL_FROM_TIER:1, ROYAL_WED_DAY:3, ROYAL_BIRTH:0.45, PALACE_BIRTH:0.25,
  ROYAL_GAP:2, ROYAL_KIDS:4, HEIR_LEVELS:0.5, ROYAL_MOOD:10, PALACE_MOOD:4, PALACE_ROOM:6,
};
// the game screen fills the browser window (at least 1280x720, scaled down below that), so a big window shows more of the map
{ const vw=window.innerWidth||1280, vh=window.innerHeight||720;
  S.SCREEN_W=Math.max(1280,Math.min(2560,Math.floor(vw-16))); S.SCREEN_H=Math.max(720,Math.min(1440,Math.floor(vh-16-26))); }
const TAU = Math.PI*2;
const CRAFTERS=Object.values(S.RECIPES).map(r=>r.job);

