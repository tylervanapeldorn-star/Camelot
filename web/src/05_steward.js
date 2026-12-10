// ---- the steward (from camelot/steward.py): runs the colony on its own, based on what it needs.
// auto_jobs sets job quotas from needs (raids, wounded, sites, food, wood/stone shortfall);
// auto_build places the building the colony is short of. Walls and hall upgrades stay with the player.
class Steward{
  constructor(world){ this.w=world; this.auto_jobs=true; this.auto_build=true; this.jobs_t=0; this.build_t=2; this.war_t=5; this.renovate_t=S.RENOVATE_EVERY; this.wall_t=3; this.rings={}; this.wallsSaid={}; this.reason=""; }
  update(dt){
    this.jobs_t-=dt; this.build_t-=dt; this.war_t-=dt;
    if(this.auto_jobs && this.jobs_t<=0){ this.jobs_t=S.STEWARD_JOBS_EVERY; this.planJobs(); }
    if(this.auto_build && this.build_t<=0){ this.build_t=S.STEWARD_BUILD_EVERY; this.planBuild(); this.planTrade(); }
    if(this.auto_jobs && this.war_t<=0){ this.war_t=2; this.planWar(); }
    this.renovate_t-=dt; if(this.auto_build && this.renovate_t<=0){ this.renovate_t=S.RENOVATE_EVERY; this.planRenovate(); }
    this.wall_t-=dt; if(this.auto_build && this.wall_t<=0){ this.wall_t=S.STEWARD_BUILD_EVERY; this.planWalls(); }
  }
  // ---- rebuilding in better places
  // ---- walled kingdoms
  ring(r){   // snapped wall-grid cells round the hall at radius r: [x, y, a main street runs through it]
    if(!this.rings[r]){ const w=this.w, g=S.WALL_GRID, hx=w.hall.x, hy=w.hall.y, seen=new Set(), out=[], n=Math.floor(TAU*r/9);
      for(let i=0;i<n;i++){ const a=i*TAU/n, x=Math.round((hx+Math.cos(a)*r)/g)*g, y=Math.round((hy+Math.sin(a)*r)/g)*g, k=x+","+y;
        if(seen.has(k)) continue; seen.add(k); const dx=Math.abs(x-hx), dy=Math.abs(y-hy); out.push([x,y,dx<S.WALL_GATE_W||dy<S.WALL_GATE_W||Math.abs(dx-dy)<S.WALL_GATE_W*1.1]); }   // gates on the main streets and the diagonals
      this.rings[r]=out; }
    return this.rings[r];
  }
  ringDone(r){ const have=new Set(this.w.buildings.filter(b=>b.is_wall&&b.built).map(b=>b.x+","+b.y)), cells=this.ring(r);
    return cells.filter(([x,y])=>have.has(x+","+y)).length/Math.max(1,cells.length); }
  clearForWall(x,y){   // spike pits and trees in the wall's way are cleared (pits refunded)
    const w=this.w, g=S.WALL_GRID/2+2;
    for(const b of [...w.buildings]) if(b.kind==="spikes"&&Math.abs(b.x-x)<g+b.w/2&&Math.abs(b.y-y)<g+b.h/2) w.demolish(b);
    for(let i=w.nodes.length-1;i>=0;i--){ const n=w.nodes[i]; if(Math.abs(n.x-x)<g+n.radius&&Math.abs(n.y-y)<g+n.radius){ n.amount=0; w.nodes.splice(i,1); } }
  }
  planWalls(){   // ring the town: palisade and gates from Village, a moat and drawbridges from Town, stone from Stronghold
    const w=this.w; if(w.tier<S.WALLS_FROM_TIER || this.raidSoon()) return;
    const room=S.WALL_BATCH-w.sites().filter(b=>b.is_wall).length; if(room<=0) return;
    const keep=this.keep(false), full=this.keep(), spare=(cost,k2=keep)=>Object.entries(cost).every(([k,v])=>w.res[k]>=v+(k2[k]||0));   // stone walls only from what's left after saving for the hall
    const at=new Map(w.buildings.filter(b=>b.is_wall).map(b=>[b.x+","+b.y,b])), jobs=[];
    for(const [x,y,street] of this.ring(S.WALL_RING)){ const b=at.get(x+","+y);
      if(!b) jobs.push([street?"gate":(w.tier>=S.STONE_FROM_TIER?"stonewall":"palisade"),x,y,null]);
      else if(w.tier>=S.STONE_FROM_TIER && b.kind==="palisade" && b.built) jobs.push(["stonewall",x,y,b]); }
    if(w.tier>=S.MOAT_FROM_TIER && this.ringDone(S.WALL_RING)>=0.85)
      for(const [x,y,street] of this.ring(S.MOAT_RING)) if(!at.has(x+","+y)) jobs.push([street?"drawbridge":"moat",x,y,null]);
    const rank=j=>(j[0]==="gate"||j[0]==="drawbridge"?0:2)+(j[3]?1:0);
    jobs.sort((a,b)=>rank(a)-rank(b));   // gates first, swaps last
    let placed=0;
    for(const [kind,x,y,old] of jobs){ if(placed>=room) break;
      const cost=w.buildCost(kind); if(S.BUILDINGS[kind].tier>w.tier || !spare(cost,kind==="stonewall"?full:keep)) continue;
      if(old) w.demolish(old); else this.clearForWall(x,y);   // a palisade comes down, stone goes up in its place
      if(w.build(kind,x,y)===null){ w.buildings[w.buildings.length-1].by_steward=true; placed++; } }
    const key=(w.tier>=S.MOAT_FROM_TIER)+","+(w.tier>=S.STONE_FROM_TIER);
    if(placed && !this.wallsSaid[key]){ this.wallsSaid[key]=true;
      w.say("Your steward is "+(w.tier>=S.STONE_FROM_TIER?"rebuilding the town wall in stone":w.tier>=S.MOAT_FROM_TIER?"digging a moat round the town wall, with drawbridges on the streets":"raising a wall round the town, with gates on the main streets")+".","info"); }
  }
  misplaced(b){   // why one of the steward's own buildings would be better elsewhere, and where; or null
    const w=this.w, hx=w.hall.x, hy=w.hall.y, d=Math.hypot(b.x-hx,b.y-hy);
    if(d>w.radius) return null;   // out in an outpost's ring: that's on purpose
    const lots=this.planLots(b.kind);
    if(lots.some(([x,y])=>Math.abs(b.x-x)<3&&Math.abs(b.y-y)<3)) return null;   // already on the plan
    let why;
    if(b.kind==="tower"){ if(d>=w.radius*S.RENOVATE_TOWER_IN) return null; why="out to the border, which has grown past it"; }
    else why="onto the town plan, nearer the streets";
    for(const [x,y] of lots) if(w.placementError(b.kind,x,y)===null){
      if(b.kind!=="tower" && Math.hypot(x-hx,y-hy)>d-S.RENOVATE_GAIN) return null;   // the free lots are no better
      return [why,[x,y]];
    }
    return null;
  }
  planRenovate(){   // tear down a badly placed building and rebuild it on the plan, when there's peace, room and spare goods
    const w=this.w;
    if(w.tier<S.RENOVATE_FROM_TIER || this.raidSoon() || w.raiders().length) return;
    if(w.buildings.some(b=>b.moving_to)) return;   // one move at a time
    if(w.sites().filter(b=>!b.is_wall).length>=S.STEWARD_MAX_SITES) return;
    const keep=this.keep();
    for(const b of w.buildings){
      if(!b.by_steward || !b.built || b.level>1 || !S.PLAN_ZONE[b.kind] || S.BUILDINGS[b.kind].unique || b.kind==="mine") continue;
      const cost=w.buildCost(b.kind);
      if(Object.entries(cost).some(([k,v])=>w.res[k]<v+(keep[k]||0))) continue;
      const m=this.misplaced(b); if(!m) continue;
      const [why,spot]=m;
      if(w.build(b.kind,spot[0],spot[1])===null){
        const site=w.buildings[w.buildings.length-1]; site.by_steward=true; b.moving_to=site;
        w.say(`Your steward is moving the ${S.BUILDINGS[b.kind].name.toLowerCase()} ${why}. The old one comes down when the new one is up.`,"info");
        return;
      }
    }
  }
  // burn a rival camp when there are fighters enough; bring them home before dark
  planWar(){
    const w=this.w;
    if(w.war){
      if(w.war_by==="steward"){
        const fighters=w.settlers.filter(s=>s.job==="guard"||s.job==="archer").length;
        if(w.phase==="night" || w.phase_t>S.DAY_LEN*0.85) w.callOff("Your fighters come home before dark.");
        else if(fighters<w.rivals.threat(w.war)*0.8) w.callOff(`Your fighters fall back from ${w.war.name}.`);
      }
      return;
    }
    if(w.phase!=="day" || w.phase_t>S.DAY_LEN*0.3 || w.tier<2 || this.raidSoon()) return;
    const could=Math.min(Math.ceil(w.adults*(S.DEFENSE_SHARE_WAR+0.03*Math.max(0,w.raidStage()))), w.jobCap("guard")+w.jobCap("archer"));
    const targets=w.rivals.camps.filter(c=>c.alive&&(!c.is_hamlet||dist(c.x,c.y,w.hall.x,w.hall.y)<w.radius+900)); if(!targets.length) return;   // hamlets only matter once they creep close
    const score=o=>w.rivals.threat(o)+dist(o.x,o.y,w.hall.x,w.hall.y)/400;
    const c=targets.reduce((p,q)=>score(q)<score(p)?q:p);
    if(could>=w.rivals.threat(c)*S.WAR_MARGIN) w.declareWar(c,"steward");
  }
  raidSoon(){ const w=this.w; if(w.phase==="night") return !!(w.raid_info||w.raiders().length||w.spawn_queue.length);
    const nx=w.rivals.nextAttack(); return !!nx && nx[0]<=1 && w.night+1>=S.FIRST_RAID_NIGHT && w.phase_t>S.DAY_LEN*0.7; }
  foodDays(){ return this.w.res.food/Math.max(1,this.w.upkeep); }
  siteWork(){ let n=0; for(const b of this.w.sites()) n+=b.work-b.progress; return n; }
  wounded(){ return this.w.settlers.filter(s=>s.hp<s.max_hp*0.8).length; }
  // wood and stone still missing for the next upgrade, the next wanted building and a small float
  shortfall(){
    const w=this.w, need={wood:80,stone:30};
    for(const [k,v] of Object.entries(w.upgradeCost()||{})) if(k in need) need[k]+=v;
    const wants=this.wants(); if(wants.length) for(const [k,v] of Object.entries(w.buildCost(wants[0][0]))) if(k in need) need[k]+=v;
    return [Math.max(0,need.wood-w.res.wood), Math.max(0,need.stone-w.res.stone)];
  }
  planJobs(){
    const w=this.w, pop=w.adults, q={}; let left=pop; for(const j of S.JOBS) q[j]=0;   // pop: grown-ups only, children can't work
    const give=(job,n)=>{ n=Math.floor(Math.max(0,Math.min(n,left,w.jobCap(job)))); q[job]+=n; left-=n; };
    const stage=w.night+1>=S.FIRST_RAID_NIGHT?w.raidStage():-1;
    let share=this.raidSoon()?S.DEFENSE_SHARE_RAID:S.DEFENSE_SHARE;
    if(w.war) share=Math.max(share,S.DEFENSE_SHARE_WAR);
    const fighters=(stage<0 && !w.raiders().length)?0:Math.ceil(pop*(share+0.03*Math.max(0,stage)));
    give("archer",Math.min(w.jobCap("archer"),Math.floor(fighters/2)));
    give("guard",fighters-q.archer);
    if(w.jobCap("healer")) give("healer",this.wounded()>=3?2:1);
    give("smith",pop>=12?w.jobCap("smith"):0);
    give("miner",pop>=10?Math.min(w.jobCap("miner"),1+Math.floor(pop/12)):0);
    give("innkeeper",pop>=8?w.jobCap("innkeeper"):0); give("baker",pop>=8&&this.foodDays()<8?w.jobCap("baker"):0);   // no bakers while the stores overflow
    give("merchant",pop>=12?w.jobCap("merchant"):0); give("scholar",(pop>=14&&w.tech.current)?w.jobCap("scholar"):0);
    give("woodcutter",Math.floor(pop/10));   // a floor of woodcutters, so jobs in town never take every hand
    this.planCrafters(give);
    const work=this.siteWork();
    give("builder",work<=0?0:Math.min(Math.max(1,Math.floor(pop/4)),1+Math.floor(work/25)));
    if(!q.builder && pop>=6) give("builder",1);   // one on standby: repairs and wood
    const days=this.foodDays(), fs=days<1?0.45:(days<3?0.33:(days<6?0.22:(days<10?0.12:0.06))), food=Math.ceil(pop*fs);
    give("farmer",Math.min(food,w.slots("farm")*w.count("farm")));
    give("hunter",food-q.farmer);
    if(pop>=6 && !this.raidSoon()) give("scout",1+(pop>=18)+(pop>=35));
    if(food>q.farmer+q.hunter) give("farmer",food-q.farmer-q.hunter);   // berry pickers
    const [dw,ds]=this.shortfall(), stoneShare=dw+ds>0?ds/(dw+ds):0.3;
    let masons=pop>=3?Math.round(left*stoneShare):0;
    if(left>=2) masons=Math.max(0,Math.min(masons,left-1));   // always keep a woodcutter
    give("mason",masons); give("woodcutter",left);
    Object.assign(w.quota,q);
  }
  // buildings the colony needs now, most urgent first, each with a reason
  wants(){
    const w=this.w, n=k=>w.count(k,true), out=[];
    if(w.pop>=w.housing-1 && n("hut")===w.count("hut")) out.push(["hut","more housing"]);
    else if(n("hut")===w.count("hut") && w.crowding()>=2 && w.households().some(f=>f.length<=3 && f[0].home && w.crowded(f[0].home))) out.push(["hut","a crowded home"]);
    if(this.foodDays()<2 && n("farm")*2<Math.max(2,Math.floor(w.pop/3))) out.push(["farm","food is short"]);
    if(w.pop>=4 && n("lodge")<1+Math.floor(w.pop/20)) out.push(["lodge","more food"]);
    if(w.pop>=7 && n("scoutcamp")<1) out.push(["scoutcamp","explore the wilds"]);
    if(w.tier>=1){
      const homeTowers=w.buildings.filter(b=>b.kind==="tower"&&dist(b.x,b.y,w.hall.x,w.hall.y)<=w.radius).length;
      if(homeTowers<2+2*w.tier) out.push(["tower","defence"]);
      if(n("spikes")<4*w.tier) out.push(["spikes","slow raiders at the border"]);
      if(w.tier>=2 && n("belltower")<1) out.push(["belltower","warn everyone when raiders come"]);
      if(w.tier>=3 && n("catapult")<w.tier-2) out.push(["catapult","hit raiders from afar"]);
      if(n("storehouse")<1) out.push(["storehouse","shorter trips for gatherers"]);
      if(n("range")<1+Math.floor(w.tier/2)) out.push(["range","archers"]);
      if(n("tavern")<1+Math.floor(w.tier/2)) out.push(["tavern","more settlers"]);
    }
    if(w.tier>=1 && w.pop>=10 && n("bakery")<1+Math.floor(w.pop/30)) out.push(["bakery","bread to stretch the food"]);
    if(w.tier>=2){
      if(w.pop>=12 && n("mine")<1) out.push(["mine","iron for tools and arms"]);
      if(n("school")<1) out.push(["school","faster research"]);
      if(n("barracks")<1) out.push(["barracks","more guards"]);
      if(n("forge")<1) out.push(["forge","better weapons"]);
      if(n("market")<1) out.push(["market","gold"]);
    }
    if(w.tier>=1 && w.pop>=10 && n("outpost")<Math.min(S.OUTPOST_MAX,1+Math.floor(w.tier/2)) && this.outpostTarget()) out.push(["outpost","reach far-off riches"]);
    out.push(...this.outpostWants());
    // the economy: workshops for made goods
    if(w.tier>=1){
      if(w.pop>=8 && n("sawmill")<1+Math.floor(w.pop/40)) out.push(["sawmill","planks"]);
      if(w.pop>=10 && n("pasture")<1) out.push(["pasture","wool"]);
      if(w.pop>=12 && n("brickworks")<1) out.push(["brickworks","bricks"]); }
    if(w.tier>=2){
      if(w.pop>=14 && n("workshop")<1) out.push(["workshop","tools for every trade"]);
      if(w.pop>=14 && n("weavery")<1 && w.count("pasture")) out.push(["weavery","cloth"]);
      if(w.pop>=18 && n("brewery")<1 && w.count("tavern")) out.push(["brewery","ale for the tavern"]); }
    // arms and armor for the fighters
    const fighters=w.settlers.filter(s=>s.job==="guard"||s.job==="archer").length;
    if(w.tier>=1 && fighters>=4 && w.count("range") && w.count("pasture") && w.count("sawmill") && n("fletchery")<1) out.push(["fletchery","bows for the archers"]);
    if(w.tier>=2 && fighters>=6 && w.count("mine") && n("weaponsmith")<1) out.push(["weaponsmith","weapons for the guards"]);
    if(w.tier>=2 && fighters>=8 && w.count("mine") && w.count("weavery") && n("armorsmith")<1) out.push(["armorsmith","armor for the fighters"]);
    if(w.tier>=2 && w.leader.spouse!==null && n("palace")<1) out.push(["palace","a home for the royal family"]);
    if(w.tier>=3 && n("chapel")<1) out.push(["chapel","healers"]);
    if(n("farm")*2<Math.floor(w.pop/3) && this.foodDays()<10) out.push(["farm","food for a growing colony"]);
    const cz=w.cozy?w.cozy.level:1;
    if(w.pop>=5 && cz<3 && n("garden")<1+Math.floor(w.pop/8)) out.push(["garden","your people need comfort"]);
    if(w.tier>=1 && cz<3 && n("well")<1+Math.floor(w.pop/20)) out.push(["well","a place to gather"]);
    return out;
  }
  planBuild(){
    const w=this.w; if(w.sites().filter(b=>!b.is_wall).length>=S.STEWARD_MAX_SITES) return;
    for(const [kind,why,op] of this.wants()){
      const spec=S.BUILDINGS[kind]; if(spec.tier>w.tier || !w.canAfford(w.buildCost(kind))) continue;
      const spot=this.findSpot(kind,op);
      if(spot && w.build(kind,spot[0],spot[1])===null){ w.buildings[w.buildings.length-1].by_steward=true; this.reason=`${spec.name}: ${why}`; w.say(`Your steward orders ${/^[AEIOU]/.test(spec.name)?"an":"a"} ${spec.name.toLowerCase()} (${why}).`,"info"); return; }
    }
  }
  // how much of each good to hold on to before selling the rest
  // staff the workshops whose goods the colony needs and whose inputs are in store
  planCrafters(give){
    const w=this.w, keep=this.keep();
    for(const [kind,rec] of Object.entries(S.RECIPES)){
      const cap=w.jobCap(rec.job); if(!cap) continue;
      const out=Object.keys(rec.out)[0];
      if(w.res[out]>=(keep[out]||0)+(S.GEAR_GOODS.includes(out)?2:20)) continue;   // plenty in store (the rest is sold)
      const spare=Object.entries(rec.inp).every(([g,v])=>w.res[g]-(g==="food"?w.upkeep*S.FOOD_SPARE:(keep[g]||0))>=v*3);
      if(spare) give(rec.job,cap);
      else if(w.res[out]<(keep[out]||0) && w.canCraft(rec)) give(rec.job,1);
    }
  }
  keep(withUp=true){ const w=this.w, need={wood:150,stone:80,food:Math.max(2,w.upkeep)*4,gold:20,clay:w.tier>=1?40:0,iron:w.tier>=2?30:0,herbs:w.count("chapel")?15:0,
      planks:w.tier>=1?30:0,bricks:w.tier>=2?20:0,tools:w.tier>=2?10:0,wool:w.count("weavery")?10:0,cloth:w.tier>=2?10:0,ale:w.count("tavern")?10:0};
    for(const g of S.GEAR_GOODS) need[g]=w.gearShort(g)+2;   // arms for every fighter still without, and a couple spare
    if(w.count("armorsmith")) need.cloth+=4; if(w.count("weaponsmith")||w.count("armorsmith")) need.iron+=10;
    for(const [k,v] of Object.entries(withUp?(w.upgradeCost()||{}):{})) if(k in need) need[k]+=v; return need; }
  // sell one lot of the biggest surplus, or buy one lot of the worst shortage, at the best price
  planTrade(){
    const w=this.w, partners=w.trade.partners(); if(!partners.length) return;
    const keep=this.keep(); let sur=null, sh=null;
    for(const c of partners){ const k=c.contract;   // standing orders first, when the stores can spare them
      if(k && w.res[k.good]-k.qty>=(keep[k.good]||0) && w.trade.fill(c)===null) return; }
    for(const g of S.TRADE_GOODS){ const x=w.res[g]-keep[g]; if(x>=S.TRADE_LOT && (!sur||x>sur[0])) sur=[x,g]; if(x<0 && (!sh||-x>sh[0])) sh=[-x,g]; }
    if(sh){ const g=sh[1]; let c=partners[0]; for(const p of partners) if(p.buyPrice(g)<c.buyPrice(g)) c=p;
      if(w.res.crowns>=c.lotBuy(g) && w.trade.buy(c,g)===null) return; }
    if(sur){ const g=sur[1]; let c=partners[0]; for(const p of partners) if(p.sellPrice(g)>c.sellPrice(g)) c=p; w.trade.sell(c,g); }
  }
  // a free spot inside the border: towers out near the edge, everything else close in
  // the planned spots for a kind of building, best first (see PLAN_ZONE)
  planLots(kind){
    const w=this.w, hx=w.hall.x, hy=w.hall.y, [HX,HY]=S.PLAN_HALL, st=S.STREET_HALF, zone=S.PLAN_ZONE[kind];
    const [sw,sh]=S.BUILDINGS[kind].size, x0=HX+st+8+23, lots=[], Q=[[1,-1],[-1,1],[-1,-1],[1,1]];
    if(zone==="homes") for(let i=0;i<14;i++) S.HOME_ROWS.forEach((dy,ri)=>{ if(i===0&&dy<120) return;   // kept for the square
      Q.forEach(([sx,sy],k)=>lots.push([i+2.2*ri+0.01*k, hx+sx*(x0+i*S.HOME_STEP), hy+sy*dy])); });
    if(zone==="square"){ const near=st+sh/2+6; Q.forEach(([sx,sy],k)=>{ lots.push([k,hx+sx*x0,hy+sy*near]); lots.push([4+k,hx+sx*x0,hy+sy*(near+sh+6)]); }); }
    if(zone==="crafts"||zone==="square") for(let k=0;k<10;k++) for(const sx of [1,-1]) lots.push([10+k,hx+sx*(st+46),hy-(HY+40+70*k)]);
    if(zone==="fields") for(let k=0;k<10;k++) for(const sx of [1,-1]){ lots.push([k,hx+sx*(st+48),hy+(HY+38+66*k)]);
      if(k>=4) lots.push([k+0.5,hx+sx*(st+48+92),hy+(HY+38+66*k)]); }   // past the house rows the fields spread wider
    if(zone==="ring"){ const r=w.radius*0.8, order=[0,4,2,6,1,5,3,7]; [...order,...order.map(o=>o+0.5)].forEach((a,j)=>{ const ang=Math.PI/8+a*Math.PI/4; lots.push([j,hx+Math.cos(ang)*r,hy+Math.sin(ang)*r]); }); }
    lots.sort((a,b)=>a[0]-b[0]);
    const big=Math.max(sw,sh)/2;
    return lots.filter(([_,x,y])=>{ const d=Math.hypot(x-hx,y-hy);
      return d+big<=w.radius-6 && !(Math.abs(x-hx)<st+sw/2 || Math.abs(y-hy)<st+sh/2)
        && !(d+big>S.WALL_RING-22 && d-big<S.MOAT_RING+22); }).map(([_,x,y])=>[x,y]);   // off the streets, clear of the wall and moat ring
  }
  // the first free planned lot; failing that, any free spot inside the border off the main streets
  // the richest patch of open iron, gold, clay or stone outside your land that an outpost could claim
  outpostTarget(){
    const w=this.w, far=w.nodes.filter(n=>n.alive&&w.nodeOpen(n)&&!n.held&&["iron","gold","clay","stone"].includes(n.resource)&&!w.inZone(n.x,n.y)&&w.outpostReach(n.x,n.y)&&!w.rivals.heldBy(n.x,n.y,320));
    let best=null, score=0;
    for(const n of far){ let sc=0; for(const o of far) if(dist(n.x,n.y,o.x,o.y)<S.OUTPOST_RADIUS*0.8) sc+=(o.resource==="iron"||o.resource==="gold")?3:1;
      sc-=dist(n.x,n.y,w.hall.x,w.hall.y)/400; if(sc>score){ best=n; score=sc; } }
    return score>=2?best:null;
  }
  // buildings and sites inside an outpost's ring, and open nodes there
  inRing(op){ const r=this.w.outpostRadius(op); return this.w.buildings.filter(b=>b!==op&&dist(b.x,b.y,op.x,op.y)<=r); }
  ringNodes(op,res){ const w=this.w, r=w.outpostRadius(op); return w.nodes.filter(n=>n.alive&&res.includes(n.resource)&&w.nodeOpen(n)&&dist(n.x,n.y,op.x,op.y)<=r); }
  // what each finished outpost's ring needs: towers to hold it, a mine by its iron, a hut or two, a farm, a well
  outpostWants(){
    const w=this.w, out=[];
    for(const op of w.outposts()){
      const here=this.inRing(op), kinds=here.map(b=>b.kind), cnt=k=>kinds.filter(x=>x===k).length;
      if(w.tier>=1 && cnt("tower")<S.OUTPOST_TOWERS[w.tier>=3?1:0]) out.push(["tower","guard the outpost",op]);
      if(w.tier>=2 && !cnt("mine") && this.ringNodes(op,["iron","gold"]).length) out.push(["mine","dig at the outpost",op]);
      if(w.tier>=2 && cnt("hut")<(w.tier<3?1:2)) out.push(["hut","homes at the outpost",op]);
      if(!cnt("farm") && (this.foodDays()<4||w.pop>=25) && w.pop>=20) out.push(["farm","fields at the outpost",op]);
      if(w.tier>=2 && !cnt("well") && here.length>=3) out.push(["well","water for the outpost",op]);
    }
    return out;
  }
  // a free spot in an outpost's ring, as close to focus (or the outpost) as it gets; towers stand out on the ring
  ringSpot(kind,op,focus){
    const w=this.w, [fx,fy]=focus||[op.x,op.y], R=w.outpostRadius(op);
    for(let r=focus?30:55;r<R;r+=24){
      const steps=Math.max(8,Math.floor(TAU*r/36));
      for(let i=0;i<steps;i++){ const a=i*TAU/steps; let x=fx+Math.cos(a)*r, y=fy+Math.sin(a)*r;
        if(kind==="tower"&&!focus){ x=op.x+Math.cos(a)*R*0.7; y=op.y+Math.sin(a)*R*0.7; }
        if(dist(x,y,op.x,op.y)>R-12) continue;
        if(w.placementError(kind,x,y)===null) return [x,y]; }
      if(kind==="tower"&&!focus) break;
    }
    return null;
  }
  // with op, a spot in that outpost's ring (a mine goes by its iron); otherwise home land first, then any outpost ring
  findSpot(kind,op){
    const w=this.w;
    if(kind==="spikes" && !op){   // on the border, in front of the towers
      const hx=w.hall.x, hy=w.hall.y;
      for(const f of [0.92,0.88,0.96,0.84]){ const r=w.radius*f, steps=Math.floor(TAU*r/30), st=rnd()*TAU;
        if(w.tier>=S.WALLS_FROM_TIER && r>S.WALL_RING-40 && r<S.MOAT_RING+40) continue;   // that's where the wall and moat go
        for(let i=0;i<steps;i++){ const a=st+i*TAU/steps, x=hx+Math.cos(a)*r, y=hy+Math.sin(a)*r; if(w.placementError(kind,x,y)===null) return [x,y]; } }
      return null;
    }
    if(op){ let focus=null; if(kind==="mine"){ const ores=this.ringNodes(op,["iron","gold"]); if(ores.length){ const nd=ores.reduce((a,b)=>dist(a.x,a.y,op.x,op.y)<dist(b.x,b.y,op.x,op.y)?a:b); focus=[nd.x,nd.y]; } }
      return this.ringSpot(kind,op,focus); }
    let spot=this.homeSpot(kind);
    if(!spot && kind!=="outpost" && kind!=="tower") for(const o of w.outposts()){ spot=this.ringSpot(kind,o,null); if(spot) break; }
    return spot;
  }
  homeSpot(kind){
    if(kind==="outpost"){ const n=this.outpostTarget(); if(!n) return null;
      for(const r of [50,75,100,130]) for(let i=0;i<12;i++){ const a=i*TAU/12, x=n.x+Math.cos(a)*r, y=n.y+Math.sin(a)*r; if(this.w.placementError(kind,x,y)===null) return [x,y]; }
      return null; }
    for(const [x,y] of this.planLots(kind)) if(this.w.placementError(kind,x,y)===null) return [x,y];
    const w=this.w, hx=w.hall.x, hy=w.hall.y, [sw,sh]=S.BUILDINGS[kind].size; let rings=[];
    if(kind==="tower") rings=[0.78,0.7,0.86,0.62].map(f=>w.radius*f);
    else for(let r=95+10*w.tier;r<w.radius-40;r+=26) rings.push(r);
    for(const r of rings){
      const steps=Math.max(8,Math.floor(TAU*r/40)), start=rnd()*TAU;
      for(let i=0;i<steps;i++){ const a=start+i*TAU/steps, x=hx+Math.cos(a)*r, y=hy+Math.sin(a)*r;
        if(Math.abs(x-hx)<S.STREET_HALF+sw/2 || Math.abs(y-hy)<S.STREET_HALF+sh/2) continue;
        if(w.placementError(kind,x,y)===null) return [x,y]; }
    }
    return null;
  }
}
