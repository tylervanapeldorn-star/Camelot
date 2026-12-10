class World{
  constructor(){
    const cx=S.WORLD_W/2, cy=S.WORLD_H/2;
    this.hall=new Building("hall",cx,cy,S.TIERS[0].hall_hp);
    this.buildings=[this.hall]; this.settlers=[]; this.enemies=[]; this.nodes=[];
    this.leader=new Leader(cx,cy+90); this.watch_t=S.STUCK_CHECK; this.home_t=0;
    this.res={...S.START_RESOURCES}; this.tier=0;
    this.quota={}; for(const j of S.JOBS) this.quota[j]=0; this.quota.woodcutter=1; this.quota.builder=1;
    this.builders=new Builder(this);
    this.society=new Society(this); this.alert=null; this.stolen={};   // stolen: what raiders carried off tonight (told at dawn)   // alert: set when something needs the player's eye (the UI drops the speed to x1)
    this.folk=new Map();   // settler id -> record kept for the family tree, also after they leave or die
    this.folk.set(0,{name:`King ${S.HERO_NAME}`,parents:[],kids:[],gone:null,born:null,kin_of:null,hero:true});   // the hero (later rulers use their own id)
    this.steward=new Steward(this);
    this.trade=new Trade(this);
    this.tech=new Tech(this);
    this.time=0; this.phase="day"; this.phase_t=0; this.day=1; this.night=0;
    this.arrival_t=6; this.assign_t=0; this.spawn_queue=[]; this.spawn_t=0;
    this.raid_info=null; this.log=[]; this.effects=[]; this.state="playing";
    this.made={}; this.used={}; this.made_last={}; this.used_last={};   // goods made and used today / yesterday (economy)
    this.stats={kills:0,raids:0,settlers:0,lost:0,finds:0,camps:0}; this.finds=[];
    this.name_pool=shuffle([...S.SETTLER_NAMES]);
    this.genNodes(); this.hero_auto=true; this.hero_skills=new Set(); this.hb={}; this.war=null; this.war_by=null; this.rivals=new Rivals(this);   // war: the rival camp your fighters are sent against
    for(let i=0;i<S.FINDS_START;i++) this.addFind(); this.cozy=null; this.updateCozy();
    this.say("You arrive with nothing. Stand next to trees to gather wood.","info");
  }
  genNodes(){
    const cx=this.hall.x, cy=this.hall.y;
    const scatter=(kind,n,rmin,rmax)=>{
      for(let i=0;i<n;i++) for(let k=0;k<40;k++){
        const a=rnd()*TAU, r=uniform(rmin,rmax), x=cx+Math.cos(a)*r, y=cy+Math.sin(a)*r;
        const onStreet=(Math.abs(x-cx)<S.STREET_HALF+20 || Math.abs(y-cy)<S.STREET_HALF+20) && r<900;
        if(x>40 && x<S.WORLD_W-40 && y>40 && y<S.WORLD_H-40 && !onStreet){ this.nodes.push(new Node(kind,x,y)); break; }
      }
    };
    scatter("berry",7,110,230); scatter("tree",26,110,420); scatter("tree",80,300,950);
    scatter("rock",8,200,450); scatter("rock",26,400,950); scatter("berry",14,350,900);
    // the wider wilds
    scatter("tree",150,900,2400); scatter("rock",40,900,2400); scatter("berry",24,900,2400);
    // the land's other riches, mostly further out (some can't be harvested until the settlement grows)
    scatter("herbs",30,250,1800); scatter("clay",18,350,1500); scatter("iron",22,700,2300); scatter("goldvein",10,1200,2400);
    // the middle wilds, between home and the rival camps
    scatter("tree",160,1100,2300); scatter("rock",45,1100,2300);
    // the far wilds of the bigger map
    scatter("tree",220,2400,3800); scatter("rock",60,2400,3800); scatter("berry",30,2400,3800); scatter("herbs",20,1800,3400); scatter("iron",14,2300,3600); scatter("goldvein",8,2400,3700);
    // the outer wilds, out where the rival bands settle on the larger map
    scatter("tree",240,3800,5400); scatter("rock",60,3800,5400); scatter("berry",30,3800,5400); scatter("herbs",15,3400,5000); scatter("iron",12,3600,5200); scatter("goldvein",8,3700,5400);
  }
  // scatter one new find out in the wilds, away from the hall and other finds
  addFind(){
    if(this.finds.filter(f=>!f.taken).length>=S.FINDS_MAX) return null;
    const kinds=Object.keys(S.FINDS), tot=kinds.reduce((a,k)=>a+S.FINDS[k].weight,0);
    let roll=rnd()*tot, kind=kinds[0]; for(const k of kinds){ roll-=S.FINDS[k].weight; if(roll<0){ kind=k; break; } }
    for(let i=0;i<60;i++){
      const x=uniform(80,S.WORLD_W-80), y=uniform(80,S.WORLD_H-80);
      if(dist(x,y,this.hall.x,this.hall.y)<Math.max(S.FIND_MIN_DIST,this.radius+200)) continue;
      if(this.finds.some(f=>!f.taken && dist(x,y,f.x,f.y)<220)) continue;
      const f=new Find(kind,x,y); this.finds.push(f); return f;
    }
    return null;
  }
  say(text,kind="info"){ this.log.push([this.time,text,kind]); this.log=this.log.slice(-40); }
  fx(kind,kw){ kw.kind=kind; kw.ttl=kw.ttl??0.35; kw.t=0; this.effects.push(kw); }
  get tier_spec(){ return S.TIERS[this.tier]; }
  get radius(){ return this.tier_spec.radius; }
  // finished buildings of a kind (sites=true includes ones still being built)
  count(kind,sites=false){ let n=0; for(const b of this.buildings) if(b.kind===kind && (b.built||sites)) n++; return n; }
  sites(){ return this.buildings.filter(b=>!b.built); }
  get housing(){ let n=this.tier_spec.housing+(this.has("charter")?4:0); for(const b of this.buildings) if((b.kind==="hut"||b.kind==="palace")&&b.built) n+=this.room(b); return n; }
  // sum over finished buildings of a kind of f(extra levels)
  levels(kind,f=x=>x){ let n=0; for(const b of this.buildings) if(b.kind===kind&&b.built) n+=f(b.level-1); return n; }
  // ---- cozy level (recomputed once a second)
  cozyPoints(){
    let pts=2+2*this.tier;
    for(const b of this.buildings){ if(!b.built) continue; const p=S.COZY_POINTS[b.kind]; if(p) pts+=p*b.level; if(b!==this.hall && b.hp<b.max_hp*0.5 && !(S.BUILDINGS[b.kind]||{}).wall) pts-=2; }
    pts-=S.CROWD_COZY*this.crowding(); pts+=Math.round(S.INNKEEPER_COZY*this.skilled("innkeeper"));
    if(this.res.cloth>0) pts+=Math.floor(this.pop/S.CLOTH_COZY);   // well dressed
    if(this.has("festivals")) pts+=Math.floor(this.pop/6);   // feast days
    if(this.res.ale>0) pts+=S.ALE_COZY*this.count("tavern");      // ale on tap
    if(this.res.food<this.upkeep) pts-=Math.ceil(this.pop*0.5);
    return pts;
  }
  // ---- homes and families
  houses(){ return this.buildings.filter(b=>b.built && (b.kind==="hut"||b===this.hall)); }
  room(b){ return b===this.hall?this.tier_spec.housing+(this.has("charter")?4:0):b.kind==="palace"?S.PALACE_ROOM+3*(b.level-1):2+b.level; }
  // families who live together: kin share a family id, and partners join each other's family
  households(){
    const parent=new Map(), root=f=>{ while(parent.has(f)&&parent.get(f)!==f) f=parent.get(f); return f; };
    const byId=new Map(this.settlers.map(s=>[s.id,s]));
    for(const s of this.settlers) for(const [oid,bd] of s.mind.bonds){ if(!bd.partner||!byId.has(oid)) continue;
      const a=root(s.mind.family), b=root(byId.get(oid).mind.family); if(a!==b) parent.set(Math.max(a,b),Math.min(a,b)); }
    const groups=new Map(); for(const s of this.settlers){ const r=root(s.mind.family); if(!groups.has(r)) groups.set(r,[]); groups.get(r).push(s); }
    return [...groups.values()];
  }
  familyName(m){ const first=m.reduce((a,b)=>a.id<b.id?a:b); return m.length===1?first.name:`${first.name}'s family`; }
  occupants(b){ return this.settlers.filter(s=>s.home===b); }
  crowded(b){ return this.occupants(b).length>this.room(b); }
  crowding(){ const n=new Map(); for(const s of this.settlers) if(s.home) n.set(s.home,(n.get(s.home)||0)+1); let c=0; for(const [b,k] of n) c+=Math.max(0,k-this.room(b)); return c; }
  // every family gets one house: they stay put while it stands and fits them, else move to the house with the most room
  updateHomes(){
    const houses=this.houses(); if(!houses.length) return;
    const free=new Map(houses.map(b=>[b,this.room(b)]));
    const pal=this.palace; if(pal) for(const s of this.settlers) if(s.royal) s.home=pal;   // the royal family lives at court
    const fams=this.households().map(f=>f.filter(s=>!(pal&&s.royal))).filter(f=>f.length).sort((a,b)=>b.length-a.length), placed=[];
    for(const fam of fams){
      const old=fam.every(s=>s.home===fam[0].home)?fam[0].home:null;
      const hutFits=houses.some(b=>b!==this.hall && free.get(b)>=fam.length);
      let home;
      if(old && free.has(old) && free.get(old)>=fam.length && !(old===this.hall && hutFits)) home=old;
      else {
        const fits=houses.filter(b=>free.get(b)>=fam.length);
        if(fits.length) home=fits.reduce((a,b)=>((b!==this.hall)-(a!==this.hall)||free.get(a)-free.get(b))>0?b:a);
        else home=(old&&free.has(old))?old:houses.reduce((a,b)=>free.get(b)>free.get(a)?b:a);
      }
      free.set(home,free.get(home)-fam.length); placed.push([fam,home]);
    }
    for(const [fam,home] of placed){
      const moved=fam[0].home===this.hall && home!==this.hall;
      for(const s of fam) s.home=home;
      if(moved) this.say(`${this.familyName(fam)} moved into a hut.`,"info");
    }
    const now=new Set(houses.filter(b=>free.get(b)<0));
    for(const b of now) if(!(this._crowded||new Set()).has(b))
      this.say(`${this.occupants(b).length} people are crammed into ${b===this.hall?"the hall":"a hut"} built for ${this.room(b)}. Build more huts.`,"bad");
    this._crowded=now;
  }
  updateCozy(){
    const pts=this.cozyPoints(), r=pts/Math.max(4,this.pop); let lv=0;
    S.COZY_LEVELS.forEach((c,i)=>{ if(r>=c.at) lv=i; });
    const old=this.cozy?this.cozy.level:null;
    this.cozy={points:pts,ratio:r,level:lv};
    if(old!==null && lv>old) this.say(`Your people feel ${S.COZY_LEVELS[lv].name.toLowerCase()}. Cozy level ${lv}.`,"good");
    else if(old!==null && lv<old) this.say(`Comfort slips: ${S.COZY_LEVELS[lv].name.toLowerCase()}.`,"bad");
  }
  get cozy_spec(){ return S.COZY_LEVELS[this.cozy?this.cozy.level:1]; }
  get work_mult(){ return this.cozy_spec.work*(this.res.tools>0?(this.has("toolmaking")?1.3:S.TOOL_BOOST):1); }
  // ---- building upgrades
  buildingUpgradeCost(b){
    if(b.level>=3) return null;
    const m=S.UPGRADE_COST_MULT[b.level+1], o={}; let tot=0;
    for(const [k,v] of Object.entries(this.buildCost(b.kind))){ o[k]=Math.max(1,Math.round(v*m)); tot+=o[k]; }
    if(b.level+1===3){ o.gold=(o.gold||0)+10+Math.round(tot/12); o.iron=(o.iron||0)+3+Math.round(tot/30); }
    o.clay=(o.clay||0)+4+Math.round(tot/20);
    return o;
  }
  buildingUpgradeError(b){
    if(b===this.hall) return "Upgrade the hall with U";
    if(!b.built) return "Still being built";
    if(b.level>=3) return "Fully upgraded";
    const need=S.UPGRADE_TIER[b.level+1]; if(need>this.tier) return "Needs "+S.TIERS[need].name;
    if(!this.canAfford(this.buildingUpgradeCost(b))) return "Not enough resources";
    return null;
  }
  upgradeBuilding(b){
    const e=this.buildingUpgradeError(b); if(e) return e;
    this.pay(this.buildingUpgradeCost(b)); b.level++;
    const m=S.BUILDINGS[b.kind].wall?1.5:1.25; b.max_hp*=m; b.hp*=m;
    this.fx("puff",{x:b.x,y:b.y}); this.fx("ring",{x:b.x,y:b.y,r:40,ttl:0.5});
    if(!S.BUILDINGS[b.kind].wall) this.say(`The ${S.BUILDINGS[b.kind].name.toLowerCase()} is now level ${b.level}.`,"good");
    this.assign_t=0; return null;
  }
  slotsOf(b){ return this.slots(b.kind)+(S.JOB_EXTRA[b.kind]||0)*(b.level-1); }
  // ---- tech effects
  has(id){ return this.tech.has(id); }
  hbv(side,k){ return this.hb[side+":"+k]||0; }
  gatherTime(res){ return S.GATHER_TIME[res]/this.work_mult/(1+this.hbv("town","gather"))*((res==="wood"&&this.has("axes"))||(res==="stone"&&this.has("quarry"))?0.7:1)*((res==="clay"||res==="iron"||res==="gold")&&this.has("deep_mines")?0.65:1); }
  get carry_max(){ return this.has("baskets")?8:S.CARRY; }
  buildCost(kind){ const c=S.BUILDINGS[kind].cost; if(!this.has("guilds")) return c; const o={}; for(const [k,v] of Object.entries(c)) o[k]=Math.max(1,Math.round(v*0.8)); return o; }
  get farm_time(){ return S.FARM_TIME*(this.has("rotation")?0.6:1)/this.work_mult/(1+this.hbv("town","farm")); }
  slots(kind){ return kind==="farm"&&this.has("plough")?3:(S.BUILDINGS[kind].workers||2); }
  // ---- job skill
  skill(s,job){ const k=s.skills&&s.skills[job||s.job]; return (k?1+S.SKILL_PER_LEVEL*(k[0]-1)+S.SKILL_STAR*k[1]:1)*this.moodMult(s); }   // work multiplier (skill and mood)
  moodMult(s){ return s.mind?1+S.MOOD_WORK*(s.mind.mood-50)/100:1; }   // happy people work faster, miserable ones drag their feet
  skillNeed(lv,st){ return S.SKILL_XP*lv*(1+S.SKILL_STAR_XP*st); }
  train(s,dt){   // doing a job makes you better at it: levels 1-10, then a prestige star and a fresh climb
    if(s.job==="idle"||s.job==="child") return;
    const k=s.skills[s.job]||(s.skills[s.job]=[1,0,0]);
    if(k[0]>=S.SKILL_MAX && k[1]>=S.SKILL_STARS_MAX) return;
    k[2]+=dt*(this.has("schooling")?1.5:1)*(1+this.hbv("town","xp")); const need=this.skillNeed(k[0],k[1]); if(k[2]<need) return;
    k[2]-=need; const name=JOB_NAME[s.job].toLowerCase();
    if(k[0]<S.SKILL_MAX){
      k[0]++;
      if(k[0]===S.SKILL_MAX){ this.say(`${s.name} has mastered the ${name}'s craft (level ${S.SKILL_MAX}).`,"good"); this.fx("ring",{x:s.x,y:s.y,r:22,ttl:0.6}); if(s.mind) s.mind.remember(this.time,`mastered the ${name}'s craft`); }
      else this.fx("text",{x:s.x,y:s.y-18,text:`${name} lvl ${k[0]}`,color:[150,220,255],ttl:1.0});
    } else {
      k[0]=1; k[1]++; this.say(`${s.name} earns prestige star ${k[1]} as ${/^[aeiou]/.test(name)?"an":"a"} ${name}!`,"good"); this.fx("ring",{x:s.x,y:s.y,r:30,ttl:0.8});
      if(s.mind) s.mind.remember(this.time,`earned a prestige star as ${/^[aeiou]/.test(name)?"an":"a"} ${name}`);
    }
  }
  skilled(job){ let n=0; for(const s of this.settlers) if(s.job===job && s.working) n+=this.skill(s); return n; }   // working settlers, counted by skill
  working(job){ let n=0; for(const s of this.settlers) if(s.job===job && s.working) n++; return n; }
  get upkeep(){ const n=(S.FOOD_PER_SETTLER*this.adults+S.CHILD_FOOD*this.children.length)*(1-S.BAKER_SAVE*Math.min(S.BAKER_MAX,this.skilled("baker"))); return Math.ceil(this.has("smoking")?n*0.75:n); }
  get research_mult(){ return (1+S.SCHOLAR_BOOST*this.skilled("scholar"))*(1+this.hbv("town","research")); }
  get merchant_mult(){ return S.MERCHANT_PRICE*Math.min(S.MERCHANT_MAX,this.skilled("merchant"))+(this.has("trade_routes")?0.15:0)+this.hbv("town","trade"); }
  get guard_mult(){ return this.has("spears")?1.3:1; }
  get shot_mult(){ return (this.has("fletching")?1.3:1)*(1+this.hbv("town","tower")); }
  get shot_reach(){ return (this.has("fletching")?40:0)+this.hbv("town","reach"); }
  get drill_hp(){ return this.has("drills")?1.4:1; }
  get hall_mult(){ return this.has("masonry")?1.25:1; }
  onTech(id){
    if(id==="masonry"){ for(const b of this.buildings){ const m=b===this.hall?1.25:1.5; b.max_hp*=m; b.hp*=m; } }
else if(id==="engineering"){ for(const b of this.buildings) if(b.kind==="tower"||b.kind==="outpost"||S.BUILDINGS[b.kind]?.wall){ b.max_hp*=1.5; b.hp*=1.5; } }
    else if(id==="chivalry"){ const L=this.leader, f=L.hp/L.max_hp; L.max_hp=this.heroBaseHp(); L.hp=L.alive?L.max_hp*f:L.hp; }
    this.fx("ring",{x:this.hall.x,y:this.hall.y,r:120,ttl:0.8});
  }
  get pop(){ return this.settlers.length; }
  get adults(){ let n=0; for(const s of this.settlers) if(!s.child) n++; return n; }
  get children(){ return this.settlers.filter(s=>s.child); }
  get guard_slots(){ return S.GUARD_BASE_SLOTS + this.levels("barracks",x=>S.BARRACKS_SLOTS+2*x) + 2*this.tier + (this.has("drills")?2:0); }
  // most settlers a job can take: guards by guard slots, building jobs by their buildings
  jobCap(job){ if(job==="guard") return this.guard_slots; const sl=S.JOB_SLOTS[job]; return sl?this.levels(sl[0],x=>sl[1]+(S.JOB_EXTRA[sl[0]]||0)*x):99; }
  get arms_bonus(){ const n=this.skilled("smith"); return (1+S.SMITH_BONUS*Math.min(S.SMITH_MAX+this.levels("forge"),n))*(1+this.bellBonus())*(1+this.hbv("town","fight")); }
  bellLevel(){ let lv=0; for(const b of this.buildings) if(b.kind==="belltower"&&b.built) lv=Math.max(lv,b.level); return lv; }
  bellBonus(){ const lv=this.bellLevel(); return lv?S.BELL_BONUS+0.1*(lv-1):0; }
  canAfford(cost){ return Object.entries(cost).every(([k,v])=>this.res[k]>=v); }
  pay(cost){ for(const [k,v] of Object.entries(cost)) this.res[k]-=v; }
  dropoffs(){ return this.buildings.filter(b=>(b.kind==="hall"||b.kind==="storehouse"||b.kind==="outpost")&&b.built); }
  // ---- outposts: land to build on away from the hall
  outposts(){ return this.buildings.filter(b=>b.kind==="outpost"&&b.built); }
  outpostRadius(b){ return S.OUTPOST_RADIUS+S.OUTPOST_RADIUS_LEVEL*(b.level-1); }
  inZone(x,y){ return dist(x,y,this.hall.x,this.hall.y)<=this.radius || this.outposts().some(b=>dist(x,y,b.x,b.y)<=this.outpostRadius(b)); }
  outpostReach(x,y){ return dist(x,y,this.hall.x,this.hall.y)<=this.radius+S.OUTPOST_REACH || this.outposts().some(b=>dist(x,y,b.x,b.y)<=this.outpostRadius(b)+S.OUTPOST_REACH); }
  nearestDropoff(x,y){ let best=null,bd=Infinity; for(const b of this.dropoffs()){const d=dist(x,y,b.x,b.y); if(d<bd){best=b;bd=d;}} return best; }
  nodeOpen(n){ return (S.NODE_SPECS[n.kind].tier||0)<=this.tier; }   // far enough along to harvest it
  nearestNode(x,y,res,maxd=1e9){ let best=null,bd=maxd; for(const n of this.nodes){ if(n.resource===res&&n.alive&&this.nodeOpen(n)&&!n.held){const d=dist(x,y,n.x,n.y); if(d<bd){best=n;bd=d;}}} return best; }
  nearestEnemy(x,y,maxd,armed=false){ let best=null,bd=maxd; for(const e of this.enemies){ if(armed&&e.role==="folk") continue; const d=dist(x,y,e.x,e.y); if(e.alive&&d<bd){best=e;bd=d;}} return best; }

  placementError(kind,x,y){
    const spec=S.BUILDINGS[kind];
    if(spec.tier>this.tier) return "Needs "+S.TIERS[spec.tier].name;
    if(!this.canAfford(this.buildCost(kind))) return "Not enough resources";
    if(spec.unique && this.count(kind,true)) return `You can only have one ${spec.name.toLowerCase()}`;
    if(kind==="outpost"){ if(!this.outpostReach(x,y)) return `Too far: outposts go up to ${S.OUTPOST_REACH} past your land`; }
    else if(!this.inZone(x,y)) return "Outside your land (an outpost lets you build further out)";
    const held=this.rivals.heldBy(x,y,30); if(held) return `That land is held by ${held.name}`;
    const [w,h]=spec.size, r=[x-w/2,y-h/2,w,h];
    for(const b of this.buildings){ const br=b.rect;
      if(r[0]<br[0]+br[2] && r[0]+r[2]>br[0] && r[1]<br[1]+br[3] && r[1]+r[3]>br[1]) return "Blocked"; }
    for(const n of this.nodes) if(n.alive && rectCircleDist(r,n.x,n.y)<n.radius) return "Blocked by resource";
    const L=this.leader; if(L.alive && rectCircleDist(r,L.x,L.y)<12) return "You're standing there";
    for(const e of this.enemies) if(rectCircleDist(r,e.x,e.y)<e.radius+2) return "Someone is in the way";
    return null;
  }
  snap(kind,x,y){ if(S.BUILDINGS[kind].wall){const g=S.WALL_GRID; return [Math.round(x/g)*g, Math.round(y/g)*g];} return [x,y]; }
  build(kind,x,y){
    [x,y]=this.snap(kind,x,y);
    const err=this.placementError(kind,x,y); if(err) return err;
    const cost=this.buildCost(kind); this.pay(cost);
    const b=new Building(kind,x,y,undefined,true); b.paid=cost;
    if(this.has("masonry")){ b.max_hp*=1.5; b.hp*=1.5; }
    if(this.has("engineering")&&(kind==="tower"||kind==="outpost"||S.BUILDINGS[kind].wall)){ b.max_hp*=1.5; b.hp*=1.5; }
    this.buildings.push(b); this.fx("puff",{x,y});
    return null;
  }
  addBuildWork(b,amount){
    if(b.built) return;
    const step=Math.min(amount*(this.has("guilds")?1.5:1)*(this.has("engineering")?1.4:1)*this.work_mult*(1+this.hbv("town","build")),b.work-b.progress);
    b.progress+=step; b.hp=Math.min(b.max_hp,b.hp+b.max_hp*(1-S.SITE_START_HP)*step/b.work);
    if(b.progress>=b.work-1e-6) this.finishBuilding(b);
  }
  finishBuilding(b){
    b.built=true; b.progress=b.work; this.fx("puff",{x:b.x,y:b.y});
    const spec=S.BUILDINGS[b.kind];
    const old=this.buildings.find(o=>o.moving_to===b);
    if(old){   // a move: the old building comes down now
      this.demolish(old); this.stats.moved=(this.stats.moved||0)+1;
      this.say(`The new ${spec.name.toLowerCase()} is up and the old one has been torn down (half its cost back).`,"good");
      if(b.kind==="hut"||b.kind==="palace") this.updateHomes();
      return;
    }
    if(b.kind==="hut") this.say("A hut is finished. Room for 3 more settlers.");
    else if(!spec.wall) this.say(`The ${spec.name.toLowerCase()} is finished.`,"good");
  }
  demolish(b){
    if(b===this.hall || !this.buildings.includes(b)) return;
    // cancelling an unfinished site gives everything back
    for(const [k,v] of Object.entries(b.paid||S.BUILDINGS[b.kind].cost)) this.res[k]+=b.built?Math.floor(v/2):v;
    this.removeBuilding(b);
  }
  removeBuilding(b){
    const i=this.buildings.indexOf(b); if(i>=0) this.buildings.splice(i,1);
    for(const o of this.buildings) if(o.moving_to===b) o.moving_to=null;   // a move whose new site is gone is called off
    for(const s of this.settlers) if(s.target===b) s.target=null;
    this.fx("puff",{x:b.x,y:b.y});
  }
  buildingAt(x,y){ for(let i=this.buildings.length-1;i>=0;i--){const b=this.buildings[i],r=b.rect; if(r[0]<=x&&x<=r[0]+r[2]&&r[1]<=y&&y<=r[1]+r[3]) return b;} return null; }
  upgradeCost(){ if(this.tier+1>=S.TIERS.length) return null; const c=S.TIERS[this.tier+1].cost; if(!this.has("charter")) return c;
    const o={}; for(const [k,v] of Object.entries(c)) o[k]=Math.round(v*0.75); return o; }
  upgradeError(){
    const nxt=this.upgradeCost(); if(nxt===null) return "Already a castle";
    const spec=S.TIERS[this.tier+1];
    if(this.adults<spec.pop) return `Needs ${spec.pop} grown settlers`;
    if(!this.canAfford(nxt)) return "Not enough resources";
    return null;
  }
  upgrade(){
    const err=this.upgradeError(); if(err) return err;
    this.pay(this.upgradeCost()); this.tier++;
    const spec=this.tier_spec;
    this.hall.max_hp=spec.hall_hp*this.hall_mult; this.hall.hp=this.hall.max_hp;
    this.hall.w=96+14*this.tier; this.hall.h=80+12*this.tier;
    this.say(`Your settlement is now a ${spec.name}!`,"good");
    this.fx("ring",{x:this.hall.x,y:this.hall.y,r:spec.radius,ttl:1.2});
    return null;
  }
  setQuota(job,delta){ this.steward.auto_jobs=false; const cap=this.jobCap(job); this.quota[job]=Math.max(0,Math.min(cap,this.quota[job]+delta)); this.assign_t=0; }

  addSettler(x,y,kin=false){
    const name=this.name_pool.length?this.name_pool.pop():"Villager";
    if(!this.name_pool.length) this.name_pool=[...S.SETTLER_NAMES];
    const s=new Settler(x,y,name); s.age=uniform(...S.ARRIVE_AGE); s.vigor=Math.round(rnd()*100)/100; this.settlers.push(s); this.stats.settlers++; s.kin_of=this.society.onJoin(s,kin); this.rememberPerson(s,[],s.kin_of); this.updateHomes(); return s;
  }
  birth(a,b){   // a couple has a baby: it joins their family and home, and needs a few days to grow up
    const name=this.name_pool.length?this.name_pool.pop():"Villager";
    if(!this.name_pool.length) this.name_pool=[...S.SETTLER_NAMES];
    const home=this.buildings.includes(a.home)?a.home:this.hall, [x,y]=this.door(home);
    const s=new Settler(x,y,name); s.child=true; s.born=this.day; s.job="child"; s.hp=s.max_hp=S.CHILD_HP;
    s.vigor=Math.round(Math.max(0,Math.min(1,(a.vigor+b.vigor)/2+uniform(-0.2,0.2)))*100)/100;
    this.settlers.push(s); this.stats.births=(this.stats.births||0)+1;
    this.society.onBirth(s,a,b); this.rememberPerson(s,[a,b]); this.updateHomes();
    this.fx("ring",{x,y,r:18,ttl:0.6});
    this.say(`${a.name} and ${b.name} had a baby, ${s.name}.`,"good");
    return s;
  }
  couples(){   // partner pairs of grown-ups
    const byId=new Map(this.settlers.map(o=>[o.id,o])), out=[];
    for(const s of this.settlers) for(const [id,bd] of s.mind.bonds){ const o=byId.get(id); if(bd.partner && o && s.id<id && !s.child && !o.child && s.age<S.FERTILE_AGE && o.age<S.FERTILE_AGE) out.push([s,o,bd]); }
    return out;
  }
  births(){   // at dawn, couples with room and food may have a baby
    if(this.res.food<this.upkeep*S.BIRTH_FOOD) return;
    const room=this.housing+Math.max(2,Math.floor(this.housing*S.KIN_OVERFLOW));
    for(const [a,b,bd] of this.couples()){
      if(this.pop>=room) return;
      const kids=bd.kids||0;
      if(kids>=S.CHILD_MAX || this.day-(bd.last_birth??-99)<S.BIRTH_GAP) continue;
      if(rnd()<S.BIRTH_CHANCE){ bd.kids=kids+1; bd.last_birth=this.day; this.birth(a,b); }
    }
  }
  lifespan(s){ const [lo,hi]=S.OLD_AGE; return lo+(hi-lo)*s.vigor-s.wear+(this.settlers.some(o=>o.job==="healer")?S.HEALER_YEARS:0); }   // the age they die of old age
  healthWord(s){ const v=s.vigor-s.wear/10; return v>=0.7?"hardy":v>=0.35?"sound":"frail"; }
  yearsToDays(y){ return y/S.YEARS_PER_DAY; }
  ageTick(){   // once a second: children come of age, the old pass away
    for(const s of [...this.settlers]){
      if(s.child && this.day-s.born>=S.CHILD_DAYS) this.growUp(s);
      else if(!s.child && s.age>=this.lifespan(s)) this.dieOfAge(s);
    }
    if(this.leader.age>=S.HERO_OLD_AGE) this.succession();
  }
  // ---- the royal family
  get palace(){ return this.buildings.find(b=>b.kind==="palace"&&b.built)||null; }
  get consort(){ const id=this.leader.spouse; return id===null?null:(this.settlers.find(s=>s.id===id)||null); }
  heirs(){ return this.settlers.filter(s=>s.royal==="heir").sort((a,b)=>(a.child-b.child)||(b.age-a.age)||(a.id-b.id)); }
  plainName(s){ return s.royal?s.name.split(" ").slice(1).join(" "):s.name; }
  canWed(s){   // single grown-ups who are not royal can marry the hero while he has no living spouse
    if(this.consort||s.child||s.royal||s.age>=S.FERTILE_AGE-5) return false;
    return ![...s.mind.bonds.values()].some(b=>b.partner);
  }
  wed(s){
    if(!this.canWed(s)) return false;
    const L=this.leader, base=s.name, title=S.FEMININE_NAMES.has(base)?"Queen":"Consort";
    s.royal="consort"; s.name=`${title} ${base}`; L.spouse=s.id; L.wed_day=this.day; L.kids=0; L.last_birth=-99;
    const r=this.folk.get(s.id); if(r){ r.name=s.name; r.wed=L.folk_id; }
    s.mind.remember(this.time,`married ${L.title} ${L.name}`); s.mind.grief=0; this.society.note(`${base} married ${L.title} ${L.name}`);
    this.fx("ring",{x:s.x,y:s.y,r:30,ttl:0.9}); this.say(`${L.title} ${L.name} has married ${base}! Long live the ${title.toLowerCase()}.`,"good");
    this.updateHomes(); return true;
  }
  royalDawn(){   // the hero picks a spouse if you haven't, and the royal couple may have a baby
    const L=this.leader, c=this.consort;
    if(L.spouse!==null && !c) L.spouse=null;   // the consort died or left: he may wed again
    if(!c && this.tier>=S.ROYAL_FROM_TIER && this.day>=S.ROYAL_WED_DAY){
      const cands=this.settlers.filter(s=>this.canWed(s));
      if(cands.length){ const score=s=>s.mind.mood+20*s.vigor-Math.abs(s.age-22)+uniform(0,10); let best=cands[0],bs=-1e9; for(const s of cands){ const v=score(s); if(v>bs){ bs=v; best=s; } } this.wed(best); }
      return;
    }
    if(!c||c.child||c.age>=S.FERTILE_AGE||L.kids>=S.ROYAL_KIDS||this.day-L.last_birth<S.ROYAL_GAP||this.res.food<this.upkeep*S.BIRTH_FOOD) return;
    if(rnd()<S.ROYAL_BIRTH+(this.palace?S.PALACE_BIRTH:0)) this.royalBirth(c);
  }
  royalBirth(c){
    const L=this.leader, girl=rnd()<0.5, fem=n=>S.FEMININE_NAMES.has(n)===girl;
    let pool=this.name_pool.filter(fem); if(!pool.length) pool=S.SETTLER_NAMES.filter(fem);
    const base=pool[Math.floor(rnd()*pool.length)], pi=this.name_pool.indexOf(base); if(pi>=0) this.name_pool.splice(pi,1);
    const home=this.buildings.includes(c.home)?c.home:this.hall, [x,y]=this.door(home);
    const s=new Settler(x,y,`${girl?"Princess":"Prince"} ${base}`); s.child=true; s.born=this.day; s.job="child"; s.royal="heir"; s.hp=s.max_hp=S.CHILD_HP;
    s.vigor=Math.round(Math.max(0,Math.min(1,(c.vigor+0.7)/2+uniform(-0.2,0.2)))*100)/100;
    this.settlers.push(s); this.stats.births=(this.stats.births||0)+1; this.stats.royals=(this.stats.royals||0)+1;
    this.society.onBirth(s,c,c,`${L.title} ${L.name}`); this.rememberPerson(s,[c]);
    this.folk.get(s.id).parents.push(L.folk_id); const hr=this.folk.get(L.folk_id); if(hr) hr.kids.push(s.id);
    L.kids++; L.last_birth=this.day; this.updateHomes();
    this.fx("ring",{x,y,r:24,ttl:0.8}); this.say(`A royal baby! ${s.name} is born to ${L.title} ${L.name} and ${c.name}.`,"good");
    return s;
  }
  succession(){   // the ruler dies of old age: the eldest grown heir is crowned, else the consort, else the ablest settler
    const L=this.leader, old=`${L.title} ${L.name}`, rec=this.folk.get(L.folk_id);
    if(rec){ rec.gone="old age"; rec.age=Math.floor(L.age); }
    const heir=this.heirs().find(s=>!s.child)||null, c=this.consort;
    let nw=heir||(c&&!c.child?c:null);
    if(!nw){ const ad=this.settlers.filter(s=>!s.child); if(ad.length){ const sc=s=>s.mind.mood+10*Object.values(s.skills).reduce((a,k)=>a+k[0],0); nw=ad.reduce((a,b)=>sc(b)>sc(a)?b:a); } }
    const keep=(heir&&nw===heir)?Math.max(1,Math.floor(L.level*S.HEIR_LEVELS)):1;
    if(c && c!==nw) c.royal="dowager";
    L.spouse=null; L.wed_day=null; L.kids=0; L.last_birth=-99;
    if(nw){
      const base=nw.royal?nw.name.split(" ").slice(1).join(" "):nw.name;
      L.name=base; L.age=Math.max(S.ADULT_AGE,nw.age); L.folk_id=nw.id; L.x=nw.x; L.y=nw.y;
      for(const g of nw.gear) this.res[g]++; nw.gear.clear();
      this.settlers.splice(this.settlers.indexOf(nw),1); this.freeSettler(nw); this.society.onLeave(nw);
      const r=this.folk.get(nw.id); if(r) r.name=`${S.FEMININE_NAMES.has(base)?"Queen":"King"} ${base}`;
    } else { L.name=`${S.HERO_NAME} the Younger`; L.age=25; L.folk_id=-L.reign; this.folk.set(L.folk_id,{name:`King ${L.name}`,parents:[],kids:[],gone:null,born:null,kin_of:null,hero:true}); }
    L.title=S.FEMININE_NAMES.has(L.name)?"Queen":"King"; L.reign++;
    L.level=keep; L.xp=0; this.hero_skills.clear(); this.heroRecalc(); L.max_hp=this.heroBaseHp(); L.hp=L.max_hp; L.respawn=0; L.goal=null;
    this.stats.reigns=L.reign; this.fx("ring",{x:L.x,y:L.y,r:34,ttl:1});
    const how=(heir&&nw===heir)?"the heir":(c&&nw===c)?"the consort":"chosen by the people";
    this.say(`${old} has died of old age. Long live ${L.title} ${L.name}, ${how} (level ${keep})!`,"good");
    this.updateHomes();
  }
  dieOfAge(s){
    for(const g of s.gear) this.res[g]++; s.gear.clear();
    this.settlers.splice(this.settlers.indexOf(s),1); this.freeSettler(s); this.society.onLeave(s,true); this.personGone(s,"died");
    this.stats.old_age=(this.stats.old_age||0)+1; this.fx("ring",{x:s.x,y:s.y,r:20,ttl:0.8});
    this.say(`${s.name} died of old age at ${Math.floor(s.age)}.`,"info"); this.updateHomes();
  }
  growUp(s){
    {
      s.child=false; s.job="idle"; s.age=S.ADULT_AGE; const frac=s.hp/s.max_hp; s.max_hp=S.SETTLER_HP; s.hp=s.max_hp*frac;
      if(s.mind) s.mind.remember(this.time,"grew up");
      this.fx("ring",{x:s.x,y:s.y,r:22,ttl:0.6}); this.say(`${s.name} has come of age (${S.ADULT_AGE}) and is ready to work.`,"good");
    }
  }
  wanderSpot(h,lo,hi){   // a free point round building h (not inside a building or on a blocked path cell)
    const cells=this.blockedCells(), C=20;
    for(let i=0;i<8;i++){ const a=rnd()*TAU, r=uniform(lo,hi), x=h.x+Math.cos(a)*r, y=h.y+Math.sin(a)*r;
      if(this.blocking(x,y,9)===null && !cells.has(Math.floor(x/C)*100000+Math.floor(y/C))) return [x,y]; }
    return [this.hall.x,this.hall.y+this.hall.h/2+30];
  }
  updateChild(s,dt){   // children play near home (or the hall) and do no work
    if(dist(s.x,s.y,s.wander[0],s.wander[1])<6 || rnd()<dt*0.15){
      const h=(s.home && this.buildings.includes(s.home))?s.home:this.hall, lo=h===this.hall?40:20, hi=h===this.hall?90:60;
      s.wander=this.wanderSpot(h,lo+h.w/2,hi+h.w/2);
    }
    this.move(s,s.wander[0],s.wander[1],S.SETTLER_SPEED*S.CHILD_SPEED,dt);
  }
  rememberPerson(s,parents=[],kinOf=null){
    this.folk.set(s.id,{name:s.name,parents:parents.map(p=>p.id),kids:[],gone:null,born:parents.length?this.day:null,kin_of:kinOf?kinOf.id:null});
    for(const p of parents){ const r=this.folk.get(p.id); if(r) r.kids.push(s.id); }
  }
  personGone(s,how){ const r=this.folk.get(s.id); if(r){ r.gone=how; r.age=Math.floor(s.age); } }
  familyTree(s){   // generations around a settler, as rows of ids (oldest first), plus links parent -> child
    const f=this.folk, rec=i=>f.get(i)||{parents:[],kids:[]}, uniq=xs=>[...new Set(xs.filter(x=>f.has(x)))];
    const me=rec(s.id), parents=uniq(me.parents), grand=uniq(parents.flatMap(p=>rec(p).parents));
    const sibs=uniq(parents.flatMap(p=>rec(p).kids).filter(k=>k!==s.id)), kids=uniq(me.kids), grandkids=uniq(kids.flatMap(k=>rec(k).kids));
    let partner=null; if(s.mind) for(const [id,bd] of s.mind.bonds) if(bd.partner){ partner=id; break; }
    if(partner===null) for(const k of kids){ const o=rec(k).parents.find(p=>p!==s.id); if(o!==undefined){ partner=o; break; } }   // the other parent, even if gone
    const mid=[...sibs,s.id]; if(partner!==null && f.has(partner) && !sibs.includes(partner)) mid.push(partner);
    const rows=[["Grandparents",grand],["Parents",parents],["",mid],["Children",kids],["Grandchildren",grandkids]].filter(r=>r[1].length);
    const shown=new Set(rows.flatMap(r=>r[1])), alive=new Map(this.settlers.map(o=>[o.id,o]));
    const other=[]; if(s.mind) for(const [id,bd] of s.mind.bonds) if(bd.kin && alive.has(id) && !shown.has(id)) other.push(alive.get(id));
    return {rows,partner:shown.has(partner)?partner:null,other};
  }
  arrivalInterval(){ return Math.max(S.ARRIVAL_MIN, S.ARRIVAL_BASE-3*this.tier-this.levels("tavern",x=>5+4*x))*(this.has("tales")?0.75:1)*this.cozy_spec.arrive/(1+this.hbv("town","arrive")); }
  // how well a settler suits a job, from their personality
  jobFit(s,job){
    const m=s.mind; if(!m) return 0; const t=m.traits;
    let fit=job===m.likes?2:(job===m.dislikes?-2:0);
    const k=s.skills[job]; if(k) fit+=S.SKILL_FIT*(k[0]-1+S.SKILL_MAX*k[1]);   // people stay with what they are good at
    if(job==="guard"||job==="archer") fit+=2*t.bravery+0.5*t.loyalty;
    else if(["builder","mason","woodcutter","smith"].includes(job)||CRAFTERS.includes(job)) fit+=1.5*t.diligence;
    else if(job==="miner") fit+=t.diligence+0.5*t.bravery;
    else if(job==="innkeeper"||job==="merchant") fit+=1.5*t.sociability;
    else if(job==="scholar") fit+=t.curiosity+0.5*t.diligence;
    else if(job==="baker") fit+=t.diligence+0.5*(1-t.temper);
    else if(job==="hunter"||job==="scout") fit+=t.curiosity+0.5*t.bravery;
    else if(job==="healer") fit+=t.sociability+(1-t.temper);
    else if(job==="farmer") fit+=t.diligence+0.5*(1-t.curiosity);
    return fit;
  }
  assignJobs(){
    const by={}; for(const j of S.JOBS) by[j]=this.settlers.filter(s=>s.job===j);
    for(const j of S.JOBS){ const cap=this.jobCap(j), want=Math.min(this.quota[j],cap);
      if(by[j].length>want) by[j].sort((a,b)=>this.jobFit(b,j)-this.jobFit(a,j));   // least suited go first
      while(by[j].length>want){ const s=by[j].pop(); this.freeSettler(s);
        if(s.loot){ this.bringHome(s.loot,s.x,s.y,"Scout "+s.name); s.loot=null; }   // a scout taken off the job hands in what they carry
        s.job="idle"; } }
    const idle=this.settlers.filter(s=>s.job==="idle");
    for(const j of S.JOBS){ const cap=this.jobCap(j), want=Math.min(this.quota[j],cap);
      while(by[j].length<want && idle.length){
        let bi=0; for(let i=1;i<idle.length;i++) if(this.jobFit(idle[i],j)>this.jobFit(idle[bi],j)) bi=i;   // best suited first
        const s=idle.splice(bi,1)[0]; s.job=j; s.target=null; s.timer=0; by[j].push(s); } }
  }
  freeSettler(s){ for(const b of this.buildings){const i=b.workers.indexOf(s); if(i>=0) b.workers.splice(i,1);} s.target=null; s.carry=0; s.phase=null; s.working=false; s.on_break=null;
    if(s.goal && s.goal.claimed===s) s.goal.claimed=null; s.goal=null; }
  move(e,tx,ty,speed,dt){
    const d=dist(e.x,e.y,tx,ty); if(d<3) return true;
    if(d>14 && e instanceof Settler){
      const wp=this.waypoint(e,tx,ty);
      if(wp){   // round the buildings in the way
        const dw=dist(e.x,e.y,wp[0],wp[1])||1, st=Math.min(dw,speed*dt);
        e.x+=(wp[0]-e.x)/dw*st; e.y+=(wp[1]-e.y)/dw*st; e.walked=(e.walked||0)+st;
        if(dw-st<4) e.path.shift();
        return false;
      }
    }
    const step=Math.min(d,speed*dt); e.x+=(tx-e.x)/d*step; e.y+=(ty-e.y)/d*step; e.walked=(e.walked||0)+step; return step>=d-0.01;
  }
  blockedCells(){   // grid cells (20px) that buildings stand on (not walls or pits); rebuilt when the town changes
    const C=20;
    if(!this._cells || this.time>=this._cells_t || this.buildings.length!==this._cells_n){
      const cells=new Set(), moat=new Set(), G=S.WALL_GRID;
      for(const b of this.buildings){ const sp=S.BUILDINGS[b.kind]||{};
        if(sp.moat && b.built) moat.add(Math.round(b.x/G)*100000+Math.round(b.y/G));
        if(b.passable || (b.ground && !sp.moat)) continue;
        const m=b.is_wall?1:7;   // walls: only what they cover, so a gate between two stays open
        for(let cx=Math.floor((b.x-b.w/2-m)/C); cx<=Math.floor((b.x+b.w/2+m)/C); cx++)
          for(let cy=Math.floor((b.y-b.h/2-m)/C); cy<=Math.floor((b.y+b.h/2+m)/C); cy++){
            const px=(cx+0.5)*C, py=(cy+0.5)*C;
            if(Math.abs(px-b.x)<b.w/2+m && Math.abs(py-b.y)<b.h/2+m) cells.add(cx*100000+cy); } }
      this._moat=moat;
      let same=this._cells && this._cells.size===cells.size; if(same) for(const k of cells) if(!this._cells.has(k)){ same=false; break; }
      this._cells=cells; this._cells_t=this.time+1; this._cells_n=this.buildings.length;
      if(!same) this._cells_v=(this._cells_v||0)+1;
    }
    return this._cells;
  }
  clearLine(x0,y0,x1,y1,cells){   // straight walk crosses no building (first and last 12px don't count)
    const C=20, d=dist(x0,y0,x1,y1), n=Math.floor(d/8);
    for(let i=1;i<n;i++){ const f=i/n; if(f*d<12||(1-f)*d<12) continue;
      if(cells.has(Math.floor((x0+(x1-x0)*f)/C)*100000+Math.floor((y0+(y1-y0)*f)/C))) return false; }
    return true;
  }
  waypoint(e,tx,ty){   // next point on the way to tx,ty, or null to walk straight
    const cells=this.blockedCells(), goal=Math.round(tx)+","+Math.round(ty);
    if(e.path_goal!==goal || e.path_v!==this._cells_v){ e.path_goal=goal; e.path_v=this._cells_v; e.path=this.findPath(e.x,e.y,tx,ty,cells); }
    return e.path&&e.path.length?e.path[0]:null;
  }
  findPath(x0,y0,x1,y1,cells){   // A* over the grid round the buildings, smoothed to a few corners; [] = go straight
    if(this.clearLine(x0,y0,x1,y1,cells)) return [];
    const C=20, sx=Math.floor(x0/C), sy=Math.floor(y0/C), gx=Math.floor(x1/C), gy=Math.floor(y1/C), pad=8;
    const lx=Math.min(sx,gx)-pad, ly=Math.min(sy,gy)-pad, hx=Math.max(sx,gx)+pad, hy=Math.max(sy,gy)+pad;
    const key=(x,y)=>x*100000+y;
    const free=(x,y)=>!cells.has(key(x,y)) || (Math.abs(x-sx)<=1&&Math.abs(y-sy)<=1) || (Math.abs(x-gx)<=1&&Math.abs(y-gy)<=1);
    const h=(x,y)=>Math.hypot(x-gx,y-gy);
    const heap=[[h(sx,sy),0,sx,sy]], came=new Map([[key(sx,sy),null]]), cost=new Map([[key(sx,sy),0]]);
    const push=n=>{ heap.push(n); let i=heap.length-1; while(i>0){ const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } };
    const pop=()=>{ const top=heap[0], last=heap.pop(); if(heap.length){ heap[0]=last; let i=0; for(;;){ const l=2*i+1, r=l+1; let m=i;
        if(l<heap.length&&heap[l][0]<heap[m][0]) m=l; if(r<heap.length&&heap[r][0]<heap[m][0]) m=r; if(m===i) break; [heap[m],heap[i]]=[heap[i],heap[m]]; i=m; } } return top; };
    const D=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
    let steps=0, found=false;
    while(heap.length){
      const [f,gc,px,py]=pop();
      if(px===gx&&py===gy){ found=true; break; }
      if(gc>(cost.get(key(px,py))??1e9)) continue;
      if(++steps>5000) return [];
      for(const [dx,dy,wt] of D){
        const qx=px+dx, qy=py+dy;
        if(qx<lx||qx>hx||qy<ly||qy>hy||!free(qx,qy)) continue;
        if(dx&&dy&&!(free(px+dx,py)&&free(px,py+dy))) continue;   // no cutting corners
        const nc=gc+wt, k=key(qx,qy);
        if(nc<(cost.get(k)??1e9)){ cost.set(k,nc); came.set(k,[px,py]); push([nc+h(qx,qy),nc,qx,qy]); }
      }
    }
    if(!found) return [];
    const pts=[]; let p=[gx,gy];
    while(p){ pts.push([(p[0]+0.5)*C,(p[1]+0.5)*C]); p=came.get(key(p[0],p[1])); }
    pts.reverse(); pts[0]=[x0,y0]; pts[pts.length-1]=[x1,y1];
    const out=[]; let cur=pts[0], i=0;   // string-pull: skip points we can see past
    while(i<pts.length-1){ let j=pts.length-1; while(j>i+1 && !this.clearLine(cur[0],cur[1],pts[j][0],pts[j][1],cells)) j--; cur=pts[j]; out.push(cur); i=j; }
    return out.slice(0,-1);   // the goal itself is walked to straight
  }
  healRest(s,dt){   // wounds heal on their own: quickly at rest, slowly otherwise, not in the thick of a fight
    if(s.hp>=s.max_hp) return;
    const rest=s.asleep||s.hidden||s.on_break||(s.falling_back&&dist(s.x,s.y,this.hall.x,this.hall.y)<110);
    const k=1+this.hbv("town","heal");
    if(rest) s.hp=Math.min(s.max_hp,s.hp+S.REST_HEAL*k*dt);
    else if(this.time-(s.hurt_t??-99)>S.CALM_T) s.hp=Math.min(s.max_hp,s.hp+S.IDLE_HEAL*k*dt);
  }
  fallBack(s,dt){   // badly hurt guards and archers mend at the hall, then go back out
    if(s.hp<s.max_hp*S.FALL_BACK){ if(!s.falling_back) this.fx("text",{x:s.x,y:s.y-16,text:"falls back",color:[240,200,120],ttl:0.9}); s.falling_back=true; }
    else if(s.hp>=s.max_hp*S.RALLY_BACK) s.falling_back=false;
    if(!s.falling_back) return false;
    const h=this.hall;
    if(dist(s.x,s.y,h.x,h.y)<110 && this.nearestEnemy(s.x,s.y,24,true)) return false;   // cornered at the hall: fight
    this.move(s,h.x+Math.cos(s.post_angle)*h.w*0.4,h.y+h.h/2+16,S.SETTLER_SPEED*1.1,dt);
    return true;
  }
  updateMuster(dt){   // at war, fighters gather on the border, then march out together
    const war=this.war; if(!war){ this.muster=null; return; }
    let m=this.muster;
    if(!m || m.camp!==war){ const h=this.hall, a=Math.atan2(war.y-h.y,war.x-h.x), r=this.radius+70; m=this.muster={camp:war,x:h.x+Math.cos(a)*r,y:h.y+Math.sin(a)*r,t:0,go:false}; }
    if(m.go) return;
    m.t+=dt;
    const ready=this.settlers.filter(s=>(s.job==="guard"||s.job==="archer")&&!s.falling_back);
    const there=ready.filter(s=>dist(s.x,s.y,m.x,m.y)<70).length;
    if(ready.length && (there>=S.MUSTER_SHARE*ready.length || m.t>=S.MUSTER_MAX)){ m.go=true; this.say(`${there} fighters march out together for ${war.name}!`,"info"); }
  }
  marching(s,dt){   // waiting at the muster point; true while the army is still gathering
    const m=this.muster; if(!m||m.go) return false;
    this.move(s,m.x+Math.cos(s.post_angle)*26,m.y+Math.sin(s.post_angle)*26,S.SETTLER_SPEED*1.1,dt); return true;
  }
  updateSettler(s,dt){
    s.cooldown=Math.max(0,s.cooldown-dt);
    this.healRest(s,dt);
    const nerve=s.mind?s.mind.traits.bravery:0.5;
    const hall=this.hall, near=this.nearestEnemy(s.x,s.y,(this._alarm||130)*(1-S.BRAVE_ALARM*nerve),true);
    if(s.asleep && (near || !this.buildings.includes(s.home))) s.asleep=false;   // woken by raiders, or the house is gone
    if(s.job!=="guard" && s.job!=="archer"){
      if(s.hidden){ if(!this.nearestEnemy(hall.x,hall.y,260)) s.hidden=false; return; }
      if(near){
        if(dist(s.x,s.y,hall.x,hall.y)<55){ s.hidden=true; this.freeSettler(s); }
        else this.move(s,hall.x,hall.y,S.SETTLER_SPEED*1.25,dt);
        return;
      }
    }
    s.cheer=Math.max(0,(s.cheer||0)-S.CHEER_DECAY*dt);
    if(this.dailyLife(s,dt)) return;
    this.train(s,dt);
    if(s.job==="guard") this.updateGuard(s,dt);
    else if(["baker","innkeeper","merchant","scholar"].includes(s.job)) this.updateStation(s,dt);
    else if(CRAFTERS.includes(s.job)) this.updateCrafter(s,dt);
    else if(s.job==="builder") this.builders.update(s,dt);
    else if(s.job==="woodcutter"||s.job==="mason") this.updateGatherer(s,s.job==="mason"?this.masonRes(s):"wood",dt);
    else if(s.job==="miner") this.updateMiner(s,dt);
    else if(s.job==="farmer") this.updateFarmer(s,dt);
    else if(s.job==="hunter") this.updateHunter(s,dt);
    else if(s.job==="scout") this.updateScout(s,dt);
    else if(s.job==="smith") this.updateSmith(s,dt);
    else if(s.job==="archer") this.updateArcher(s,dt);
    else if(s.job==="healer") this.updateHealer(s,dt);
    else if(s.job==="child") this.updateChild(s,dt);
    else this.updateIdle(s,dt);
  }
  // ---- everyday life: sleep at home at night, short breaks by day. True when that took the settler's turn
  dailyLife(s,dt){
    if(this.phase==="night"){
      s.on_break=null;
      if(!S.SLEEPERS.includes(s.job) || s.carry || s.loot || ((s.job==="hunter"||s.job==="scout") && s.phase!==null)) return false;
      const home=(s.home && this.buildings.includes(s.home))?s.home:null; if(!home) return false;
      if(s.asleep) return true;
      const [dx,dy]=this.door(home);
      if(this.move(s,dx,dy,S.SETTLER_SPEED,dt)){ s.asleep=true; s.working=false; }
      return true;
    }
    if(s.asleep){ s.asleep=false; s.break_t=uniform(S.BREAK_EVERY[0],S.BREAK_EVERY[1]); }   // morning: out of the door
    if(s.on_break){
      const br=s.on_break;
      if(dist(s.x,s.y,br.x,br.y)>6) this.move(s,br.x,br.y,S.SETTLER_SPEED,dt);
      else { br.left-=dt; if(br.left<=0){ s.on_break=null; s.break_t=uniform(S.BREAK_EVERY[0],S.BREAK_EVERY[1]); return false; } }
      return true;
    }
    if(["guard","archer","healer","innkeeper"].includes(s.job) || s.carry || s.loot || s.phase!==null) return false;
    s.break_t-=dt; if(s.break_t>0) return false;
    const spots=this.buildings.filter(b=>b.built && S.SPOTS.includes(b.kind));
    const b=spots.length?spots.reduce((a,o)=>dist(s.x,s.y,o.x,o.y)<dist(s.x,s.y,a.x,a.y)?o:a):this.hall;
    const a=rnd()*TAU, x=b.x+Math.cos(a)*(b.w/2+14), y=b.y+b.h/2+10+uniform(-6,6);
    const staffed=b.kind==="tavern" && this.settlers.some(o=>o.job==="innkeeper" && o.working && o.target===b);
    s.cheer=Math.min(S.CHEER_MAX,(s.cheer||0)+S.BREAK_CHEER*(staffed?1.5:1));
    s.working=false; s.on_break={x,y,left:S.BREAK_LEN,where:b.kind};
    return true;
  }
  // the free side of a building to walk up to (houses stand back to back in the town plan)
  door(b){
    for(const [x,y] of [[b.x,b.y+b.h/2+6],[b.x,b.y-b.h/2-6],[b.x+b.w/2+6,b.y],[b.x-b.w/2-6,b.y]]) if(this.blocking(x,y,5)===null) return [x,y];
    return [b.x,b.y+b.h/2+6];
  }
  // bakers, innkeepers, merchants and scholars work at their building
  // ---- the economy
  noteMade(g,v){ this.made[g]=(this.made[g]||0)+v; }
  canCraft(rec){ return Object.entries(rec.inp).every(([g,v])=>this.res[g]>=v+(g==="food"?this.upkeep*S.FOOD_SPARE:0)); }
  updateCrafter(s,dt){   // sawyers, shepherds, brickmakers, weavers, brewers and toolmakers turn goods into better goods
    const kind=S.JOB_SLOTS[s.job][0], b=this.workplace(s,kind); s.working=false;
    if(b===null){ this.updateIdle(s,dt); return; }
    const [tx,ty]=this.workSpot(b,s); if(!this.move(s,tx,ty,S.SETTLER_SPEED,dt)) return;
    const rec=S.RECIPES[kind];
    if(!this.canCraft(rec)){ s.timer=0; s.short=true; return; }
    s.short=false; s.working=true;
    s.timer+=dt*this.work_mult*this.skill(s)*(1+0.25*(b.level-1))*this.craftMult(kind);
    if(s.timer>=rec.time){ s.timer=0;
      for(const [g,v] of Object.entries(rec.inp)){ this.res[g]-=v; this.used[g]=(this.used[g]||0)+v; }
      for(let [g,v] of Object.entries(rec.out)){ v+=(kind==="brewery"&&this.has("brewing"))?1:0; this.res[g]+=v; this.noteMade(g,v); }
      const [g,v]=Object.entries(rec.out)[0]; this.fx("text",{x:b.x,y:b.y-b.h/2-6,text:`+${v} ${g}`,color:[230,210,160],ttl:0.9}); }
  }
  craftMult(kind){ if((kind==="sawmill"||kind==="brickworks")&&this.has("sawpits")) return 1.35; if((kind==="pasture"||kind==="weavery")&&this.has("weaving")) return 1.35; return 1; }
  wearGoods(){   // dawn: tools wear out, cloth is worn, taverns pour ale
    const use={tools:Math.ceil(this.settlers.filter(s=>s.job!=="idle"&&s.job!=="child").length/S.TOOL_WEAR/(this.has("toolmaking")?2:1)), cloth:Math.ceil(this.pop/S.CLOTH_USE), ale:S.ALE_USE*this.count("tavern")};
    for(let [g,v] of Object.entries(use)){ v=Math.min(v,this.res[g]); this.res[g]-=v; if(v) this.used[g]=(this.used[g]||0)+v; }
  }
  updateStation(s,dt){
    const b=this.workplace(s,S.JOB_SLOTS[s.job][0]); s.working=false;
    if(b===null){ this.updateIdle(s,dt); return; }
    const [tx,ty]=this.workSpot(b,s);
    if(this.move(s,tx,ty,S.SETTLER_SPEED,dt)){ s.working=true; s.timer+=dt;
      if(s.timer>=4){ s.timer=0; if(s.job==="baker") this.fx("text",{x:b.x,y:b.y-b.h/2-6,text:"bread",color:[235,205,150],ttl:0.9}); } }
  }
  updateIdle(s,dt){
    if(dist(s.x,s.y,s.wander[0],s.wander[1])<6 || rnd()<dt*0.05){
      const h=(s.home && this.buildings.includes(s.home))?s.home:this.hall, lo=h===this.hall?40:26, hi=h===this.hall?120:50;
      s.wander=this.wanderSpot(h,lo+h.w/2,hi+h.w/2);   // idle settlers hang around their home
    }
    this.move(s,s.wander[0],s.wander[1],S.SETTLER_SPEED*0.5,dt);
  }
  updateGatherer(s,res,dt){
    if(s.carry>=this.carry_max || (s.carry>0 && s.target===null && s.timer<0)){
      const drop=this.nearestDropoff(s.x,s.y);
      if(this.move(s,drop.x,drop.y+drop.h/2+6,S.SETTLER_SPEED,dt)){ { const got=s.carry+(drop.kind==="storehouse"?drop.level-1:0); this.res[s.carry_res||res]+=got; this.noteMade(s.carry_res||res,got); } s.carry=0; s.target=null; s.timer=0; }
      return;
    }
    let node=(s.target instanceof Node && s.target.alive)?s.target:null;
    if(node===null){
      node=this.nearestNode(s.x,s.y,res,1100); s.target=node;
      if(node===null){ if(s.carry) s.timer=-1; else this.updateIdle(s,dt); return; }
    }
    if(this.move(s,node.x,node.y,S.SETTLER_SPEED,dt) || dist(s.x,s.y,node.x,node.y)<node.radius+6){
      s.timer+=dt;
      if(s.timer>=this.gatherTime(res)/this.skill(s)){
        s.timer=0; node.amount--; s.carry++; s.carry_res=res;
        if(node.amount<=0){ this.deplete(node); s.target=null; }
      }
    }
  }
  // masons quarry stone; one in three digs clay while stores are low (from Township)
  masonRes(s){ if(s.carry && (s.carry_res==="stone"||s.carry_res==="clay")) return s.carry_res; return (this.tier>=1 && this.res.clay<S.CLAY_KEEP && s.id%3===0)?"clay":"stone"; }
  updateMiner(s,dt){
    let mine=this.buildings.find(b=>b.kind==="mine" && b.workers.includes(s));   // keep the slot while the target is the rock being dug
    if(!mine){ const saved=s.target; mine=this.workplace(s,"mine"); s.target=(saved instanceof Node)?saved:null; }
    if(!mine){ this.updateIdle(s,dt); return; }
    this.updateGatherer(s,s.carry?s.carry_res:(this.tier>=3 && mine.workers.indexOf(s)===1?"gold":"iron"),dt);
  }
  deplete(node){
    if(node.kind==="berry"||node.kind==="herbs") node.regrow=S.NODE_SPECS[node.kind].regrow*node.max_amount*(this.has(node.kind==="berry"?"snares":"herb_gardens")?0.5:1);
    else { const i=this.nodes.indexOf(node); if(i>=0) this.nodes.splice(i,1); this.fx("puff",{x:node.x,y:node.y}); }
  }
  // the finished building of this kind the settler works at, claiming a free slot if needed
  workplace(s,kind){
    let b=(s.target instanceof Building && this.buildings.includes(s.target))?s.target:null;
    if(b===null){
      for(const c of this.buildings) if(c.kind===kind && c.built && c.workers.length<this.slotsOf(c)){ c.workers.push(s); b=s.target=c; break; } }
    return b;
  }
  workSpot(b,s){ const i=Math.max(0,b.workers.indexOf(s)), n=Math.max(2,b.workers.length); return [b.x+(i-(n-1)/2)*(28/(n-1)), b.y+b.h/2+8]; }
  updateHunter(s,dt){
    const lodge=this.workplace(s,"lodge");
    if(lodge===null){ this.updateGatherer(s,"food",dt); return; }
    if(s.phase===null){
      const a=rnd()*TAU, r=this.radius+uniform(80,260);
      s.wander=[Math.max(40,Math.min(S.WORLD_W-40,this.hall.x+Math.cos(a)*r)), Math.max(40,Math.min(S.WORLD_H-40,this.hall.y+Math.sin(a)*r))];
      s.phase="out"; s.timer=0;
    }
    if(s.phase==="out"){ if(this.move(s,s.wander[0],s.wander[1],S.SETTLER_SPEED,dt)) s.phase="hunt"; }
    else if(s.phase==="hunt"){ s.timer+=dt; if(s.timer>=S.HUNT_TIME/this.work_mult/this.skill(s)){ s.timer=0; s.carry=S.HUNT_FOOD+(this.has("snares")?2:0); s.carry_res="food"; s.phase="back"; } }
    else if(s.phase==="back"){
      const [tx,ty]=this.workSpot(lodge,s);
      if(this.move(s,tx,ty,S.SETTLER_SPEED,dt)){ this.res.food+=s.carry; this.noteMade("food",s.carry); this.fx("text",{x:s.x,y:s.y-14,text:`+${s.carry} food`,color:[230,200,80],ttl:0.8}); s.carry=0; s.phase=null; }
    }
  }
  // ---- scouting
  scoutSight(s){ const camp=s?this.workplace(s,"scoutcamp"):null; return S.SCOUT_SIGHT*(1+0.25*((camp?camp.level:1)-1)); }
  spotFinds(x,y,sight,who){
    for(const f of this.finds) if(!f.found && !f.taken && dist(x,y,f.x,f.y)<sight){
      f.found=true; this.say(`${who} spotted ${S.FINDS[f.kind].name} to the ${World.compass(Math.atan2(f.y-this.hall.y,f.x-this.hall.x))}.`,"good"); }
  }
  rollLoot(f){
    const sp=S.FINDS[f.kind], res={}, ri=(lo,hi)=>lo+Math.floor(rnd()*(hi-lo+1));
    for(const [k,[lo,hi]] of Object.entries(sp.supplies)) res[k]=ri(lo,hi);
    return {res, people:sp.people[1]?ri(sp.people[0],sp.people[1]):0, kind:f.kind};
  }
  lootText(l){ const parts=Object.entries(l.res).map(([k,v])=>`${v} ${k}`); if(l.people) parts.push(`${l.people} ${l.people===1?"person":"people"}`); return parts.join(", ")||"nothing"; }
  bringHome(l,x,y,who){
    for(const [k,v] of Object.entries(l.res)) this.res[k]+=v;
    const names=[]; for(let i=0;i<l.people;i++) names.push(this.addSettler(x+uniform(-12,12),y+uniform(-12,12)).name);
    this.stats.finds++;
    let msg=`${who} brought home ${this.lootText(l)}`;
    if(names.length) msg+=`. ${names.join(", ")} ${names.length===1?"joins":"join"} you`;
    this.say(msg+".","good");
    this.fx("text",{x,y:y-16,text:this.lootText(l),color:[240,210,120],ttl:1.4});
  }
  claimNearest(s){
    const known=this.finds.filter(f=>f.found && !f.taken && f.claimed===null); if(!known.length) return false;
    let f=known[0]; for(const o of known) if(dist(s.x,s.y,o.x,o.y)<dist(s.x,s.y,f.x,f.y)) f=o;
    f.claimed=s; s.goal=f; s.wander=[f.x,f.y]; return true;
  }
  updateScout(s,dt){
    const camp=this.workplace(s,"scoutcamp");
    if(camp===null){ this.updateIdle(s,dt); return; }
    if(s.max_hp!==S.SCOUT_HP){ s.hp=S.SCOUT_HP*s.hp/s.max_hp; s.max_hp=S.SCOUT_HP; }
    const home=this.workSpot(camp,s), speed=S.SCOUT_SPEED;
    if(s.loot && s.phase!=="back") s.phase="back";
    if(s.phase===null){
      if(this.phase==="night"){ this.move(s,home[0],home[1],S.SETTLER_SPEED*0.5,dt); return; }   // no scouting in the dark
      if(!this.claimNearest(s)){
        const a=rnd()*TAU, r=this.radius+uniform(S.SCOUT_RANGE[0],S.SCOUT_RANGE[1]);
        s.wander=[Math.max(60,Math.min(S.WORLD_W-60,this.hall.x+Math.cos(a)*r)), Math.max(60,Math.min(S.WORLD_H-60,this.hall.y+Math.sin(a)*r))];
      }
      s.phase="out"; s.timer=0;
    }
    if(s.phase==="out"){
      this.spotFinds(s.x,s.y,this.scoutSight(s),"Scout "+s.name);
      const g=s.goal;
      if(g && (g.taken || g.claimed!==s)){ s.goal=null; s.phase=null; return; }
      if(!g) this.claimNearest(s);   // exploring: switch to a find as soon as one is spotted
      if(this.move(s,s.wander[0],s.wander[1],speed,dt)){
        if(s.goal){ s.phase="search"; s.timer=0; }
        else s.phase=(this.phase==="night"||rnd()<0.5)?"back":null;
      }
    } else if(s.phase==="search"){
      s.timer+=dt;
      if(s.timer>=S.SCOUT_SEARCH/this.work_mult/this.skill(s)){
        const f=s.goal; f.taken=true; s.goal=null; s.loot=this.rollLoot(f); s.phase="back";
        this.say(`Scout ${s.name} found ${S.FINDS[f.kind].name}: ${this.lootText(s.loot)}. Heading home.`,"info");
      }
    } else if(s.phase==="back"){
      if(this.move(s,home[0],home[1],speed*(s.loot&&s.loot.people?0.8:1),dt)){
        if(s.loot){ this.bringHome(s.loot,s.x,s.y,"Scout "+s.name); s.loot=null; }
        s.phase=null;
      }
    }
  }
  updateSmith(s,dt){
    const forge=this.workplace(s,"forge"); s.working=false;
    if(forge===null){ this.updateIdle(s,dt); return; }
    const [tx,ty]=this.workSpot(forge,s);
    if(this.move(s,tx,ty,S.SETTLER_SPEED,dt)){ s.working=true; s.timer+=dt; if(s.timer>=0.7){ s.timer=0; this.fx("hammer",{x:s.x,y:s.y-8,ttl:0.2}); } }
  }
  updateArcher(s,dt){
    const ahp=S.ARCHER_HP*this.drill_hp*(s.gear.has("armor")?S.ARMOR_HP:1), bow=s.gear.has("bows")?[S.BOW_DAMAGE,S.BOW_RANGE]:[1,0]; if(s.max_hp!==ahp){ s.hp=ahp*s.hp/s.max_hp; s.max_hp=ahp; }
    if(this.fallBack(s,dt)) return;
    const foe=this.nearestEnemy(s.x,s.y,320);
    if(foe){
      if(dist(s.x,s.y,foe.x,foe.y)<=S.ARCHER_RANGE+this.shot_reach+bow[1]){
        if(s.cooldown<=0){ s.cooldown=S.ARCHER_COOLDOWN; this.fx("shot",{x:s.x,y:s.y-8,x2:foe.x,y2:foe.y,ttl:0.12}); this.hitEnemy(foe,S.ARCHER_DAMAGE*bow[0]*this.arms_bonus*this.shot_mult*this.skill(s)); }
      } else this.move(s,foe.x,foe.y,S.SETTLER_SPEED,dt);
      return;
    }
    const war=this.war;
    if(war && this.marching(s,dt)) return;
    if(war){
      if(dist(s.x,s.y,war.x,war.y)<=S.CAMP_CORE+S.ARCHER_RANGE*0.7){
        if(s.cooldown<=0){ s.cooldown=S.ARCHER_COOLDOWN; this.fx("shot",{x:s.x,y:s.y-8,x2:war.x,y2:war.y,ttl:0.12}); this.rivals.hit(war,S.ARCHER_DAMAGE*bow[0]*this.arms_bonus*this.shot_mult*this.skill(s),s.x,s.y); }
      } else this.move(s,war.x,war.y,S.SETTLER_SPEED,dt);
      return;
    }
    const r=70+30*this.tier;
    this.move(s,this.hall.x+Math.cos(s.post_angle)*r,this.hall.y+Math.sin(s.post_angle)*r,S.SETTLER_SPEED*0.8,dt);
  }
  updateHealer(s,dt){
    const hall=this.hall; let best=null, bd=this.radius+60;
    const cands=this.settlers.filter(o=>o!==s && o.alive && !o.indoors && o.hp<o.max_hp);
    if(this.leader.alive && this.leader.hp<this.leader.max_hp) cands.push(this.leader);
    for(const o of cands) if(dist(o.x,o.y,hall.x,hall.y)<this.radius+60){ const d=dist(s.x,s.y,o.x,o.y); if(d<bd){best=o;bd=d;} }
    if(best===null){
      const ch=this.buildings.find(b=>b.kind==="chapel"&&b.built);
      if(s.carry || (this.res.herbs<20 && this.nearestNode(s.x,s.y,"herbs",this.radius+200))){ this.updateGatherer(s,"herbs",dt); return; }   // nobody hurt: gather herbs
      if(!ch) this.updateIdle(s,dt); else this.move(s,ch.x,ch.y+ch.h/2+10,S.SETTLER_SPEED*0.6,dt);
      return;
    }
    if(bd>S.HEAL_REACH){ this.move(s,best.x,best.y,S.SETTLER_SPEED,dt); return; }
    let cl=1; for(const b of this.buildings) if(b.kind==="chapel"&&b.built) cl=Math.max(cl,b.level);
    const herbs=this.res.herbs>0?S.HERB_HEAL:1, before=best.hp;
    best.hp=Math.min(best.max_hp,best.hp+S.HEAL_RATE*(1+0.3*(cl-1))*herbs*this.skill(s)*(this.has("herb_gardens")?1.5:1)*dt);
    if(herbs>1){ this.herb_hp=(this.herb_hp||0)+best.hp-before; if(this.herb_hp>=S.HERB_HP){ this.herb_hp-=S.HERB_HP; this.res.herbs--; } }
    s.timer+=dt; if(s.timer>=0.5){ s.timer=0; this.fx("heal",{x:best.x,y:best.y-12,ttl:0.5}); }
  }
  updateFarmer(s,dt){
    const farm=this.workplace(s,"farm");
    if(farm===null){ this.updateGatherer(s,"food",dt); return; }
    const fi=Math.max(0,farm.workers.indexOf(s)), fn=Math.max(2,farm.workers.length);
    if(this.move(s,farm.x+(fi-(fn-1)/2)*(28/(fn-1))*(fn>2?1.4:1),farm.y,S.SETTLER_SPEED,dt)){
      s.timer+=dt;
      if(s.timer>=this.farm_time/(1+0.25*(farm.level-1))/this.skill(s)){ s.timer=0; const crop=this.has("windmills")?2:1; this.res.food+=crop; this.noteMade("food",crop); this.fx("text",{x:s.x,y:s.y-14,text:`+${crop} food`,color:[230,200,80],ttl:0.8}); }
    }
  }
  updateGuard(s,dt){
    let bonus=this.count("barracks")?S.BARRACKS_BONUS:1;
    const ghp=S.GUARD_HP*bonus*this.drill_hp*(s.gear.has("armor")?S.ARMOR_HP:1); bonus*=s.gear.has("weapons")?S.WEAPON_DAMAGE:1; if(s.max_hp!==ghp){ const f=s.hp/s.max_hp; s.max_hp=ghp; s.hp=s.max_hp*f; }
    if(this.fallBack(s,dt)) return;
    const foe=this.nearestEnemy(s.x,s.y,230);
    if(foe){
      if(dist(s.x,s.y,foe.x,foe.y)<=foe.radius+16){
        if(s.cooldown<=0){ s.cooldown=S.GUARD_COOLDOWN; this.hitEnemy(foe,S.GUARD_DAMAGE*bonus*this.arms_bonus*this.guard_mult*this.skill(s)); }
      } else this.move(s,foe.x,foe.y,S.SETTLER_SPEED*1.1,dt);
      return;
    }
    const war=this.war;
    if(war && this.marching(s,dt)) return;
    if(war){
      if(dist(s.x,s.y,war.x,war.y)<=S.CAMP_CORE+16){
        if(s.cooldown<=0){ s.cooldown=S.GUARD_COOLDOWN; this.rivals.hit(war,S.GUARD_DAMAGE*bonus*this.arms_bonus*this.guard_mult*this.skill(s),s.x,s.y); }
      } else this.move(s,war.x,war.y,S.SETTLER_SPEED*1.1,dt);
      return;
    }
    const r=100+30*this.tier;
    this.move(s,this.hall.x+Math.cos(s.post_angle)*r,this.hall.y+Math.sin(s.post_angle)*r,S.SETTLER_SPEED*0.8,dt);
  }
  hitEnemy(e,dmg){
    e.hp-=dmg; e.hurt_t=this.time; this.fx("slash",{x:e.x,y:e.y,ttl:0.15});
    if(e.hp<=0){
      this.stats.kills++; this.rivals.onKill(e);
      if(e.loot && Object.keys(e.loot).length){ for(const [k,v] of Object.entries(e.loot)){ this.res[k]+=v; this.stolen[k]=Math.max(0,(this.stolen[k]||0)-v); } this.fx("text",{x:e.x,y:e.y-22,text:"recovered",color:[150,230,150],ttl:0.9}); e.loot=null; }   // stolen goods dropped
      const loot={looter:1,rebel:1,raider:2,soldier:3,knight:5}[e.kind]||1;
      if(rnd()<0.5){ this.res.gold+=loot; this.fx("text",{x:e.x,y:e.y-10,text:`+${loot} gold`,color:[240,210,80],ttl:0.9}); }
    }
  }
  steal(e){   // a raider at your stores grabs what it can carry and runs for home
    const got={}; for(const [k,v] of Object.entries(S.RAID_STEAL)){ const n=Math.min(v,Math.floor(this.res[k])); if(n>0) got[k]=n; }
    if(!Object.keys(got).length) return false;
    for(const [k,v] of Object.entries(got)){ this.res[k]-=v; this.stolen[k]=(this.stolen[k]||0)+v; }
    e.loot=got; e.role="loot"; e.target=null;
    this.fx("text",{x:e.x,y:e.y-16,text:"-"+Object.entries(got).map(([k,v])=>`${v} ${k}`).join(" "),color:[240,120,100],ttl:1});
    return true;
  }
  damageFriendly(t,dmg){ t.hp-=dmg; t.hurt_t=this.time; this.fx("slash",{x:t.x,y:t.y,ttl:0.15}); }
  updateEnemy(e,dt){
    e.cooldown=Math.max(0,e.cooldown-dt); e.retarget-=dt;
    const spec=S.ENEMIES[e.kind];
    if((e.role==="folk"||e.role==="guard") && e.hp<e.max_hp && this.time-(e.hurt_t??-99)>S.CALM_T) e.hp=Math.min(e.max_hp,e.hp+e.max_hp*S.ENEMY_HEAL*dt);   // resting at home
    if(e.role==="folk"){ this.rivals.updateFolk(e,dt); return; }
    if(e.role==="raid" && e.camp && e.hp<e.max_hp*S.FLEE_HP){ e.role="loot"; e.loot={}; e.target=null; this.fx("text",{x:e.x,y:e.y-16,text:"flees!",color:[240,200,120],ttl:0.9}); return; }   // its nerve breaks: run for home
    if(e.role==="loot"){ this.rivals.bringLoot(e,dt); return; }
    if(e.role==="guard"){
      if(!e.camp.alive) e.role="raid";   // its camp burned: fight on
      else if(e.retarget<=0 || !this.targetOk(e.target)){ e.retarget=0.5; e.target=this.rivals.guardTarget(e); }
      if(e.role==="guard" && !e.target){ this.rivals.guardHome(e,dt); return; }
    }
    if(e.role!=="guard" && (e.retarget<=0 || !this.targetOk(e.target))){ e.retarget=0.5; e.target=this.pickTarget(e); }
    const t=e.target; if(!t) return;
    const d = t instanceof Building ? rectCircleDist(t.rect,e.x,e.y)-e.radius : dist(e.x,e.y,t.x,t.y)-e.radius-6;
    if(d<=6){ if(e.role==="raid" && t instanceof Building && ["hall","storehouse","farm","bakery","market"].includes(t.kind) && this.steal(e)) return;
      if(e.cooldown<=0){ e.cooldown=spec.cooldown; this.damageFriendly(t,e.damage); } return; }
    const dx=t.x-e.x, dy=t.y-e.y, L=Math.hypot(dx,dy)||1, step=e.speed*dt*((e.slow_t||0)>0?S.SPIKE_SLOW:1)*(this.inMoat(e.x,e.y)?S.MOAT_SLOW:1);
    const nx=e.x+dx/L*step, ny=e.y+dy/L*step;
    const blocker=this.blocking(nx,ny,e.radius);
    if(blocker===null){ e.x=nx; e.y=ny; e.walked=(e.walked||0)+step; return; }
    if(blocker.is_wall && blocker!==t){ if(e.cooldown<=0){ e.cooldown=spec.cooldown; this.damageFriendly(blocker,e.damage); } return; }   // a wall, gate or raised drawbridge: break through it
    for(const [ax,ay] of [[e.x+dx/L*step,e.y],[e.x,e.y+dy/L*step]]){
      if(this.blocking(ax,ay,e.radius)===null){ e.x=ax; e.y=ay; e.walked=(e.walked||0)+step; return; }
    }
    if(blocker!==t && e.cooldown<=0){ e.cooldown=spec.cooldown; this.damageFriendly(blocker,e.damage); }
  }
  // ---- stuck failsafe
  // nearest point to (x,y) where something of this radius isn't inside a building (pull: prefer that side)
  freeSpot(x,y,radius,pull){
    if(this.blocking(x,y,radius+2)===null) return [x,y];
    for(let r=8;r<260;r+=8){ let best=null,bd=1e9;
      for(let i=0;i<16;i++){ const a=i*TAU/16, px=x+Math.cos(a)*r, py=y+Math.sin(a)*r;
        if(px<=10||px>=S.WORLD_W-10||py<=10||py>=S.WORLD_H-10) continue;
        if(this.blocking(px,py,radius+2)===null){ const d=r+(pull?0.3*dist(px,py,pull[0],pull[1]):0); if(d<bd){best=[px,py];bd=d;} } }
      if(best) return best; }
    return [this.hall.x,this.hall.y+this.hall.h/2+20];
  }
  // move something out of a jam and make it rethink what it was doing
  unstick(e){
    const radius=e.radius||9, pull=(e instanceof Enemy)?null:[this.hall.x,this.hall.y];
    [e.x,e.y]=this.freeSpot(e.x,e.y,radius,pull); e.walked=0;
    if(e instanceof Settler) this.freeSettler(e);
    else if(e instanceof Enemy){ e.retarget=0; const bs=this.buildings.filter(b=>b!==this.hall);
      if(bs.length){ let best=bs[0],bd=1e9; for(const b of bs){ const d=rectCircleDist(b.rect,e.x,e.y); if(d<bd){best=b;bd=d;} } e.target=best; e.retarget=4; } }
    this.stats.unstuck=(this.stats.unstuck||0)+1;
  }
  // every few seconds, free anyone who has been walking without getting anywhere
  watchdog(dt){
    this.home_t=Math.max(0,this.home_t-dt); this.watch_t-=dt; if(this.watch_t>0) return; this.watch_t=S.STUCK_CHECK;
    for(const e of [...this.settlers,...this.enemies]){
      if(e.indoors || e.child || e.on_break){ e.anchor=[e.x,e.y]; e.walked=0; continue; }   // playing and breaks wander in circles: not a jam
      if(e.anchor && (e.walked||0)>S.STUCK_WALK && dist(e.x,e.y,e.anchor[0],e.anchor[1])<S.STUCK_NET) this.unstick(e);
      e.anchor=[e.x,e.y]; e.walked=0;
    }
  }
  // player failsafe: return to the hall if you've boxed yourself in
  leaderHome(){
    const L=this.leader; if(!L.alive) return "You are being carried home";
    if(this.home_t>0) return `Wait ${Math.floor(this.home_t)+1}s`;
    this.home_t=S.LEADER_HOME_COOLDOWN; [L.x,L.y]=this.freeSpot(this.hall.x,this.hall.y+this.hall.h/2+24,9); this.fx("puff",{x:L.x,y:L.y});
    return null;
  }
  blocking(x,y,radius,friend=false){ for(const b of this.buildings) if(rectCircleDist(b.rect,x,y)<radius-1 && !b.ground && !(friend&&b.is_wall)) return b; return null; }   // pits, moats and lowered bridges lie flat; friend: your hero uses his own walls' gates
  inMoat(x,y){ this.blockedCells(); const G=S.WALL_GRID; return !!this._moat && this._moat.has(Math.round(x/G)*100000+Math.round(y/G)); }
  updateBridges(dt){   // drawbridges go up when raiders come near and down again when they're gone
    this.bridge_t=(this.bridge_t||0)-dt; if(this.bridge_t>0) return; this.bridge_t=0.5;
    let raised=0;
    for(const b of this.buildings){ if(b.kind!=="drawbridge"||!b.built) continue;
      const up=this.enemies.some(e=>(e.role==="raid"||e.role==="loot")&&dist(e.x,e.y,b.x,b.y)<S.BRIDGE_RAISE);
      if(up&&!b.raised) raised++; b.raised=up; }
    for(const b of this.buildings) if(b.kind==="gate") b.raised=this.enemies.some(e=>(e.role==="raid"||e.role==="loot")&&dist(e.x,e.y,b.x,b.y)<S.BRIDGE_RAISE);   // gates shut too (looks only)
    if(raised) this.say("Raiders near: the drawbridges are up!","bad");
  }
  targetOk(t){
    if(!t) return false;
    if(t instanceof Building) return this.buildings.includes(t);
    if(t instanceof Settler) return t.alive && !t.indoors && this.settlers.includes(t);
    return t.hp>0;
  }
  pickTarget(e){
    let best=null, bd=170;
    const cands=this.settlers.filter(s=>s.alive&&!s.indoors);
    if(this.leader.alive) cands.push(this.leader);
    for(const c of cands){ const d=dist(e.x,e.y,c.x,c.y); if(d<bd){best=c;bd=d;} }
    for(const b of this.buildings){
      if(b.is_wall && b!==this.hall) continue;
      const d=rectCircleDist(b.rect,e.x,e.y); if(d<bd-20){best=b;bd=d;}
    }
    return best||this.hall;
  }
  // ---- the hero: runs himself unless you take control; levels up from whatever he does
  heroNeed(lv){ return S.HERO_XP*Math.pow(lv,1.4); }
  heroXp(v){
    const L=this.leader; if(L.level>=S.HERO_MAX) return;
    L.xp+=v; if(this.hero_auto) L.xp_self+=v; else L.xp_you+=v;
    while(L.level<S.HERO_MAX && L.xp>=this.heroNeed(L.level)){ L.xp-=this.heroNeed(L.level); L.level++; L.max_hp+=S.HERO_HP_PER; L.hp=Math.min(L.max_hp,L.hp+S.HERO_HP_PER*2);
      this.say(`Your hero reaches level ${L.level}!`,"good"); this.fx("ring",{x:L.x,y:L.y,r:26,ttl:0.7}); }
  }
  get hero_dmg(){ return S.LEADER_DAMAGE*(this.has("chivalry")?1.5:1)*(1+S.HERO_DMG_PER*(this.leader.level-1))*(1+this.hbv("me","dmg")); }
  get hero_work(){ return (1+S.HERO_WORK_PER*(this.leader.level-1))*(1+this.hbv("me","work")); }
  // ---- the hero's own skill tree
  heroBaseHp(){ const L=this.leader; return (this.has("chivalry")?200:S.LEADER_HP)+S.HERO_HP_PER*(L.level-1)+this.hbv("me","hp"); }
  heroPoints(){ let n=0; for(const k of this.hero_skills) n+=S.HERO_SKILLS[k].cost; return this.leader.level-1-n; }
  heroRecalc(){ this.hb={}; for(const k of this.hero_skills){ const sp=S.HERO_SKILLS[k]; for(const side of ["me","town"]) for(const [key,v] of Object.entries(sp[side])) this.hb[side+":"+key]=(this.hb[side+":"+key]||0)+v; } }
  heroSkillState(id){   // have | ready (can learn now) | locked (needs the skill above or a higher level) | poor (not enough points)
    if(this.hero_skills.has(id)) return "have";
    const sp=S.HERO_SKILLS[id], prev=Object.keys(S.HERO_SKILLS).find(k=>S.HERO_SKILLS[k].branch===sp.branch&&S.HERO_SKILLS[k].tier===sp.tier-1);
    if((prev&&!this.hero_skills.has(prev))||this.leader.level<sp.lvl) return "locked";
    return this.heroPoints()>=sp.cost?"ready":"poor";
  }
  heroLearn(id){
    if(this.heroSkillState(id)!=="ready") return false;
    const L=this.leader, old=this.hbv("me","hp"); this.hero_skills.add(id); this.heroRecalc();
    const gain=this.hbv("me","hp")-old; L.max_hp+=gain; if(L.alive) L.hp=Math.min(L.max_hp,L.hp+gain);
    this.say(`${L.title} ${L.name} learns ${S.HERO_SKILLS[id].name}.`,"good"); this.fx("ring",{x:L.x,y:L.y,r:30,ttl:0.8}); return true;
  }
  heroAutoLearn(){   // on his own, the hero spends his points at dawn: cheapest first, spreading across the branches
    for(;;){
      const ready=Object.keys(S.HERO_SKILLS).filter(k=>this.heroSkillState(k)==="ready"); if(!ready.length) return;
      const have=S.HERO_BRANCHES.map((_,b)=>[...this.hero_skills].filter(h=>S.HERO_SKILLS[h].branch===b).length);
      const key=k=>{ const sp=S.HERO_SKILLS[k]; return sp.cost*100+have[sp.branch]*10+sp.branch; };
      this.heroLearn(ready.reduce((a,b)=>key(b)<key(a)?b:a));
    }
  }
  heroGoalOk(g){
    if(!g) return false; const [what,o]=g;
    if(what==="foe") return o.alive && this.enemies.includes(o);
    if(what==="site") return this.buildings.includes(o) && !o.built;
    if(what==="node") return o.alive && o.amount>0;
    if(what==="find") return !o.taken;
    if(what==="tent"||what==="rally") return !!this.war;
    return true;
  }
  heroChoose(){   // mend when hurt, fight raiders, march with the army, fetch finds, build, else gather what's short
    const L=this.leader, h=this.hall;
    if(L.hp<L.max_hp*S.HERO_REST) L.resting=true; else if(L.hp>=L.max_hp*S.HERO_READY) L.resting=false;
    if(L.resting) return [["rest",null,h.x,h.y+h.h/2+22],"Mending at the hall"];
    const reach=this.radius+S.HERO_PATROL;
    const foes=this.enemies.filter(e=>e.alive&&(e.role==="raid"||e.role==="loot")&&(dist(e.x,e.y,h.x,h.y)<reach||dist(e.x,e.y,L.x,L.y)<150));
    if(foes.length){ const e=foes.reduce((a,b)=>dist(a.x,a.y,L.x,L.y)<=dist(b.x,b.y,L.x,L.y)?a:b); return [["foe",e,e.x,e.y],"Fighting off raiders"]; }
    const war=this.war;
    if(war){ const m=this.muster;
      if(m&&!m.go) return [["rally",null,m.x,m.y],`Mustering to march on ${war.name}`];
      const near=this.nearestEnemy(L.x,L.y,140,true); if(near) return [["foe",near,near.x,near.y],`Fighting at ${war.name}`];
      return [["tent",war,war.x,war.y],`Leading the attack on ${war.name}`]; }
    const finds=this.finds.filter(f=>f.found&&!f.taken&&dist(f.x,f.y,h.x,h.y)<this.radius+S.HERO_FIND_REACH&&!this.rivals.heldBy(f.x,f.y,60));
    if(finds.length){ const f=finds.reduce((a,b)=>dist(a.x,a.y,L.x,L.y)<=dist(b.x,b.y,L.x,L.y)?a:b); return [["find",f,f.x,f.y],`Fetching ${S.FINDS[f.kind].name}`]; }
    const sites=this.sites();
    if(sites.length){ const b=sites.reduce((a,c)=>dist(a.x,a.y,L.x,L.y)<=dist(c.x,c.y,L.x,L.y)?a:c); return [["site",b,b.x,b.y],`Building the ${S.BUILDINGS[b.kind].name.toLowerCase()}`]; }
    const target={wood:150,stone:90,food:Math.max(60,6*this.upkeep)};
    const want=Object.keys(target).reduce((a,b)=>this.res[a]/target[a]<=this.res[b]/target[b]?a:b);   // what the town is shortest of
    for(const res of [want,"wood"]){
      const nodes=this.nodes.filter(n=>n.alive&&n.amount>0&&n.resource===res&&this.nodeOpen(n)&&!n.held&&dist(n.x,n.y,h.x,h.y)<this.radius+150);
      if(nodes.length){ const n=nodes.reduce((a,b)=>dist(a.x,a.y,L.x,L.y)<=dist(b.x,b.y,L.x,L.y)?a:b); return [["node",n,n.x,n.y],`Gathering ${res}`]; }
    }
    return [null,"Looking for something to do"];
  }
  heroBrain(dt){   // what the hero does when you're not steering him: a direction to walk and whether to work
    const L=this.leader; L.think_t-=dt;
    if(L.think_t<=0 || !this.heroGoalOk(L.goal)){ L.think_t=1; [L.goal,L.doing]=this.heroChoose(); }
    const g=L.goal; if(!g) return [[0,0],true];
    let [what,o,x,y]=g, d, reach;
    if(what==="foe"){ x=o.x; y=o.y; d=dist(L.x,L.y,x,y); reach=34; }
    else if(what==="site"){ d=rectCircleDist(o.rect,L.x,L.y); reach=22; }
    else if(what==="node"){ d=dist(L.x,L.y,x,y)-o.radius; reach=28; }
    else if(what==="tent"){ d=dist(L.x,L.y,x,y); reach=S.CAMP_CORE+12; }
    else { d=dist(L.x,L.y,x,y); reach=16; }
    if(d<=reach) return [[0,0],what==="site"||what==="node"];
    let wp=d>40?this.waypoint(L,x,y):null;
    if(wp && dist(L.x,L.y,wp[0],wp[1])<10){ L.path.shift(); wp=L.path.length?L.path[0]:null; }
    const [tx,ty]=wp||[x,y];
    return [[tx-L.x,ty-L.y],false];
  }
  updateLeader(dt,mv,act){
    const L=this.leader;
    if(this.hero_auto && L.alive) [mv,act]=this.heroBrain(dt);
    if(!L.alive){
      L.respawn-=dt;
      if(L.respawn<=0){ L.hp=L.max_hp; L.x=this.hall.x; L.y=this.hall.y+70; this.say("You return to your people.","good"); }
      return;
    }
    L.cooldown=Math.max(0,L.cooldown-dt);
    if(L.hp<L.max_hp && this.time-(L.hurt_t??-99)>S.CALM_T) L.hp=Math.min(L.max_hp,L.hp+(dist(L.x,L.y,this.hall.x,this.hall.y)<110?S.REST_HEAL:S.IDLE_HEAL)*dt);
    if(L.hp<L.max_hp && this.hbv("me","regen")) L.hp=Math.min(L.max_hp,L.hp+this.hbv("me","regen")*dt);
    const [dx,dy]=mv, n=Math.hypot(dx,dy);
    if(n){
      L.facing=Math.atan2(dy,dx);
      const sp=S.LEADER_SPEED*(1+S.HERO_SPEED_PER*(L.level-1))*(1+this.hbv("me","speed")), nx=L.x+dx/n*sp*dt, ny=L.y+dy/n*sp*dt;
      if(this.blocking(L.x,L.y,9,true)!==null) this.unstick(L);   // something got built on top of us
      else if(this.blocking(nx,ny,9,true)===null){L.x=nx;L.y=ny;}
      else if(this.blocking(nx,L.y,9,true)===null) L.x=nx;
      else if(this.blocking(L.x,ny,9,true)===null) L.y=ny;
      L.x=Math.max(10,Math.min(S.WORLD_W-10,L.x)); L.y=Math.max(10,Math.min(S.WORLD_H-10,L.y));
    }
    this.spotFinds(L.x,L.y,S.LEADER_SIGHT,"You");
    for(const f of this.finds) if(!f.taken && dist(L.x,L.y,f.x,f.y)<34){
      f.taken=true; if(f.claimed){ f.claimed.goal=null; f.claimed.phase=null; }
      this.bringHome(this.rollLoot(f),L.x,L.y,"You"); this.heroXp(S.HERO_XP_FIND);
    }
    const foe=this.nearestEnemy(L.x,L.y,52), tent=foe?null:this.rivals.at(L.x,L.y,20);
    if(foe && L.cooldown<=0){ L.cooldown=S.LEADER_COOLDOWN; this.hitEnemy(foe,this.hero_dmg); if(foe.hp<=0) this.heroXp(S.HERO_XP_KILL+S.ENEMIES[foe.kind].cost); }
    else if(tent && L.cooldown<=0){ L.cooldown=S.LEADER_COOLDOWN; this.rivals.hit(tent,this.hero_dmg,L.x,L.y); this.heroXp(S.HERO_XP_TENT*this.hero_dmg); }
    else if(act && !foe && !tent){
      let site=null;
      for(const b of this.sites()) if(rectCircleDist(b.rect,L.x,L.y)<30){ site=b; break; }
      if(site){
        this.addBuildWork(site,S.LEADER_BUILD_RATE*this.hero_work*dt); L.busy=this.time; this.heroXp(S.HERO_XP_BUILD*dt);
        L.gather_t+=dt; if(L.gather_t>=0.5){ L.gather_t=0; this.fx("hammer",{x:L.x,y:L.y-10,ttl:0.2}); }
        return;
      }
      let node=null, bd=46;
      for(const nd of this.nodes) if(nd.alive){ const d=dist(L.x,L.y,nd.x,nd.y)-nd.radius;
        if(!this.nodeOpen(nd)){ if(d<30 && this.time-(L.lock_said??-9)>1.2){ L.lock_said=this.time; this.fx("text",{x:nd.x,y:nd.y-18,text:`Needs ${S.TIERS[S.NODE_SPECS[nd.kind].tier].name}`,color:[240,140,120],ttl:0.9}); } continue; }
        if(d<bd){node=nd;bd=d;} }
      if(node){
        L.gather_t+=dt; L.busy=this.time;
        if(L.gather_t>=S.LEADER_GATHER_TIME*((node.resource==="wood"&&this.has("axes"))||(node.resource==="stone"&&this.has("quarry"))?0.7:1)/this.hero_work){
          L.gather_t=0; node.amount--; this.res[node.resource]++; this.heroXp(S.HERO_XP_GATHER);
          this.fx("text",{x:node.x,y:node.y-18,text:`+1 ${node.resource}`,color:[255,255,255],ttl:0.6});
          if(node.amount<=0) this.deplete(node);
        }
      }
    }
  }
  raidStage(){ return this.rivals.stage(); }   // strength of the strongest rival band (0-4), -1 when none
  raiders(){ return this.enemies.filter(e=>e.role==="raid"); }
  declareWar(c,by="you"){   // send every guard and archer against a rival camp (or war post)
    if(!c || !c.alive) return "That camp is gone";
    if(!this.settlers.some(s=>s.job==="guard"||s.job==="archer")) return "You have no guards or archers to send";
    this.war=c; this.war_by=by; this.say(`Your fighters march on the ${c.title.toLowerCase()} of ${c.name}!`,"info"); return null;
  }
  callOff(why=null){ if(this.war){ this.war=null; this.war_by=null; this.say(why||"Your fighters come home.","info"); } }
  static compass(a){
    const names=["east","south-east","south","south-west","west","north-west","north","north-east"];
    const m=((a+Math.PI/8)%TAU+TAU)%TAU; return names[Math.floor(m/(Math.PI/4))];
  }
  spawnOne(){
    const [kind,x,y,scale,camp]=this.spawn_queue.pop();
    const e=new Enemy(kind,x+uniform(-30,30),y+uniform(-30,30),scale); e.camp=camp; this.enemies.push(e);
  }
  updateSpikes(dt){   // raiders crossing a spike pit get hurt and slowed; the pit wears down
    const pits=this.buildings.filter(b=>b.kind==="spikes"&&b.built&&b.hp>=S.SPIKE_WEAR);
    for(const e of this.enemies){
      e.spike_cd=(e.spike_cd||0)-dt; e.slow_t=(e.slow_t||0)-dt;
      if(e.role==="folk"||!pits.length) continue;
      for(const b of pits) if(rectCircleDist(b.rect,e.x,e.y)<e.radius){
        e.slow_t=0.4;
        if(e.spike_cd<=0 && b.hp>=S.SPIKE_WEAR){ e.spike_cd=S.SPIKE_EVERY; b.hp-=S.SPIKE_WEAR; this.hitEnemy(e,S.BUILDINGS.spikes.damage*(1+0.5*(b.level-1))); }
        break;
      }
    }
  }
  updateHallShots(dt){   // from Village the hall's own archers shoot
    const h=this.hall, sp=S.HALL_SHOTS; if(this.tier<sp.tier) return;
    h.cooldown=Math.max(0,(h.cooldown||0)-dt); if(h.cooldown>0) return;
    const foe=this.nearestEnemy(h.x,h.y,sp.range+this.shot_reach);
    if(foe){ h.cooldown=sp.rate; this.fx("shot",{x:h.x,y:h.y-30,x2:foe.x,y2:foe.y,ttl:0.12}); this.hitEnemy(foe,(sp.damage+3*(this.tier-sp.tier))*this.arms_bonus*this.shot_mult); }
  }
  updateCatapult(b){
    const sp=S.BUILDINGS.catapult, foe=this.nearestEnemy(b.x,b.y,sp.range+this.shot_reach+30*(b.level-1)); if(!foe) return;
    b.cooldown=sp.rate; const dmg=sp.damage*this.arms_bonus*(1+0.3*(b.level-1));
    this.fx("stone",{x:b.x,y:b.y-14,x2:foe.x,y2:foe.y,ttl:0.45}); this.fx("ring",{x:foe.x,y:foe.y,r:sp.splash,ttl:0.35});
    for(const e of this.enemies.filter(e=>dist(e.x,e.y,foe.x,foe.y)<sp.splash+e.radius)) this.hitEnemy(e,dmg);
  }
  updateTowers(dt){
    this.updateHallShots(dt);
    for(const b of this.buildings){
      if(b.kind==="catapult" && b.built){ b.cooldown=Math.max(0,b.cooldown-dt); if(b.cooldown<=0) this.updateCatapult(b); continue; }
      if((b.kind!=="tower"&&b.kind!=="outpost") || !b.built) continue;
      const spec=S.BUILDINGS[b.kind];
      b.cooldown=Math.max(0,b.cooldown-dt); if(b.cooldown>0) continue;
      const foe=this.nearestEnemy(b.x,b.y,spec.range+this.shot_reach+30*(b.level-1));
      if(foe){ b.cooldown=spec.rate*(this.has("watchfires")?0.65:1); this.fx("shot",{x:b.x,y:b.y-14,x2:foe.x,y2:foe.y,ttl:0.12}); this.hitEnemy(foe,spec.damage*this.arms_bonus*this.shot_mult*(1+0.3*(b.level-1))); }
    }
  }
  dawn(){
    this.day++; this.phase="day"; this.phase_t=0; this.trade.dawn(); this.rivals.dawn();
    this.finds=this.finds.filter(f=>!f.taken); for(let i=0;i<S.FINDS_PER_DAWN;i++) this.addFind();
    this.wearGoods(); this.made_last=this.made; this.used_last=this.used; this.made={}; this.used={};   // yesterday's figures, for the economy window
    { const took=Object.entries(this.stolen).filter(([k,v])=>v>0); if(took.length) this.say("Raiders carried off "+took.map(([k,v])=>`${v} ${k}`).join(", ")+" in the night.","bad"); this.stolen={}; }
    for(const s of this.settlers) if(s.hp<s.max_hp/3) s.wear+=S.WOUND_YEARS;   // bad wounds shorten a life
    const eaten=this.upkeep, gold0=S.TAX_PER_SETTLER*this.adults+(this.has("banking")?2:1)*this.levels("market",x=>Math.floor(this.pop*(1+0.5*x)))+(this.has("coinage")?this.pop:0)+Math.round(S.MERCHANT_GOLD*this.skilled("merchant")*(this.has("banking")?2:1));
    const gold=Math.round(gold0*(1+this.hbv("town","gold")));
    this.res.gold+=gold; this.noteMade("gold",gold); this.used.food=(this.used.food||0)+Math.min(eaten,this.res.food);
    if(this.res.food>=eaten){ this.res.food-=eaten; this.say(`Dawn of day ${this.day}. Ate ${eaten} food, collected ${gold} gold.`,"info"); }
    else{
      const short=eaten-this.res.food; this.res.food=0; for(const s of this.settlers) s.wear+=S.FAMINE_YEARS;
      const leave=Math.max(1,Math.floor(short/S.FOOD_PER_SETTLER));
      // the unhappiest leave first
      const order=this.settlers.map(o=>[(o.child||o.royal?1000:0)+o.mind.mood+uniform(0,15),o]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);   // children stay with family
      for(const s of order.slice(0,Math.min(leave,this.settlers.length))){
        for(const g of s.gear) this.res[g]++; s.gear.clear();   // leavers hand their gear back
        this.settlers.splice(this.settlers.indexOf(s),1); this.freeSettler(s); this.society.onLeave(s); this.personGone(s,"left"); this.stats.lost++;
      }
      this.say(`Famine! ${leave} settler(s) left in the night.`,"bad");
    }
    this.births(); this.royalDawn(); if(this.hero_auto) this.heroAutoLearn();
    if(this.tier===S.TIERS.length-1 && this.stats.raids>0){ this.state="won"; this.say("Camelot stands. Your people have built a castle.","good"); }
  }
  equip(){   // fighters take arms and armor from the stores; anyone who changed job hands theirs back
    for(const s of this.settlers){
      const want=S.GEAR[s.job]||[];
      for(const g of [...s.gear]) if(!want.includes(g)){ s.gear.delete(g); this.res[g]++; }
      for(const g of want) if(!s.gear.has(g) && this.res[g]>=1){ this.res[g]--; this.used[g]=(this.used[g]||0)+1; s.gear.add(g);
        this.fx("text",{x:s.x,y:s.y-18,text:"+"+{weapons:"a weapon",bows:"a bow",armor:"armor"}[g],color:[200,210,230],ttl:0.9}); }
    }
  }
  gearShort(g){ return this.settlers.filter(s=>(S.GEAR[s.job]||[]).includes(g)&&!s.gear.has(g)).length; }   // fighters still without it
  update(dt,mv=[0,0],act=false){
    if(this.state!=="playing") return;
    this.time+=dt; this.phase_t+=dt;
    this.equip_t=(this.equip_t||0)-dt; if(this.equip_t<=0){ this.equip_t=1; this.equip(); this.ageTick(); }
    if(this.phase==="day" && this.phase_t>=S.DAY_LEN){
      this.phase="night"; this.phase_t=0; this.night++;
      if(this.rivals.nightfall()) this.alert="A warband is coming!";   // the game slows down to x1 for it
      else this.say("Night falls. All is quiet.","info");
    } else if(this.phase==="night"){
      if(this.spawn_queue.length){ this.spawn_t-=dt; if(this.spawn_t<=0){ this.spawn_t=0.45; this.spawnOne(); } }
      else if(!this.raiders().length && this.phase_t>=S.NIGHT_LEN){
        if(this.raid_info) this.say("The raid is beaten back.","good");
        this.raid_info=null; this.dawn();
      }
    }
    const grown=this.adults, full=grown>=this.housing, overflow=grown>0 && grown<this.housing+Math.max(2,Math.floor(this.housing*S.KIN_OVERFLOW));   // children don't keep newcomers away (they do crowd the houses)
    if((!full||overflow) && this.res.food>0){   // kin keep coming past full housing, slower
      this.arrival_t-=dt*(full?0.5:1);
      if(this.arrival_t<=0){
        this.arrival_t=this.arrivalInterval();
        const a=rnd()*TAU, s=this.addSettler(this.hall.x+Math.cos(a)*(this.radius+160), this.hall.y+Math.sin(a)*(this.radius+160), full);
        this.say(`${s.name} has come to join you`+(s.kin_of?`, kin of ${s.kin_of.name}.`:"."),"good");
      }
    }
    this.assign_t-=dt; if(this.assign_t<=0){ this.assign_t=1; this.assignJobs(); }
    this.updateLeader(dt,mv,act);
    const yrs=dt*S.YEARS_PER_DAY/(S.DAY_LEN+S.NIGHT_LEN); for(const s of this.settlers) if(!s.child) s.age+=yrs;   // babies stay 0 until they jump to ADULT_AGE
    this.leader.age+=yrs;
    this._alarm=this.bellLevel()?S.BELL_ALARM:130;   // how close raiders get before civilians run
    for(const s of [...this.settlers]) this.updateSettler(s,dt);
    for(const e of [...this.enemies]) this.updateEnemy(e,dt);
    this.updateTowers(dt); this.updateSpikes(dt);
    this.rivals.update(dt);
    this.updateMuster(dt);
    if(this.war && (this.spawn_queue.length || this.raiders().length)) this.callOff("A warband is coming! Your fighters hurry home.");
    this.society.update(dt);
    this.steward.update(dt);
    this.watchdog(dt); this.updateBridges(dt);
    this.cozy_t=(this.cozy_t||0)-dt; if(this.cozy_t<=0){ this.cozy_t=1; this.updateHomes(); this.updateCozy(); }
    this.trade.update(dt);
    this.tech.update(dt);
    for(const n of this.nodes) if(n.kind==="berry" && n.amount<=0){ n.regrow-=dt; if(n.regrow<=0) n.amount=n.max_amount; }
    for(const s of this.settlers.filter(s=>!s.alive)){
      this.settlers.splice(this.settlers.indexOf(s),1); this.freeSettler(s); this.society.onLeave(s,true); this.personGone(s,"died"); this.stats.lost++; this.say(`${s.name} has fallen.`,"bad");
    }
    this.enemies=this.enemies.filter(e=>e.alive);
    for(const b of this.buildings.filter(b=>b.hp<=0)){
      if(b===this.hall){ this.state="lost"; this.say("The hall has fallen. Camelot is lost.","bad"); }
      else this.removeBuilding(b);
    }
    if(!this.leader.alive && this.leader.respawn<=0 && this.leader.hp<=0){
      this.leader.respawn=this.has("chivalry")?5:S.LEADER_RESPAWN; this.say("You have fallen! Your people carry you home...","bad");
    }
    for(const f of this.effects) f.t+=dt;
    this.effects=this.effects.filter(f=>f.t<f.ttl);
  }
}

