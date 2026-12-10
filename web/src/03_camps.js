// ---- rival camps (from camelot/camps.py)
// A camp has a great tent (burn it to break the band), a garrison that defends its land, towers that shoot
// trespassers, and at some levels a war post toward your hall. It grows over time and from the land it holds;
// every warrior of theirs you kill sets it back.
const capFirst=t=>t.slice(0,1).toUpperCase()+t.slice(1);
class CampBuilding{
  constructor(kind,x,y,built=false){ const sp=S.CAMP_BUILDINGS[kind]; this.kind=kind; this.x=x; this.y=y; this.w=sp.size[0]; this.h=sp.size[1]; this.work=sp.work; this.progress=built?this.work:0; }
  get built(){ return this.progress>=this.work; }
  get frac(){ return this.work?Math.min(1,this.progress/this.work):1; }
}
class Camp{
  constructor(id,name,color,x,y,postOf=null,level=0,kind=null,mood="warlike"){
    this.id=id; this.name=name; this.color=color; this.x=x; this.y=y; this.post_of=postOf; this.level=level;
    this.kind=kind||(postOf?"post":"band"); this.mood=mood; this.reason=""; this.hamlet_t=0;   // band, post (war post) or hamlet; the band's temper
    this.strength=S.CAMP_LEVELS[level].need; this.max_hp=this.hp=this.kind==="hamlet"?S.HAMLET.hp:postOf?S.CAMP_POST.hp:S.CAMP_LEVELS[level].hp;
    this.alive=true; this.buildings=[]; this.posts=[]; this.stock={...S.CAMP_START_STOCK}; this.nights=S.CAMP_ATTACK_NIGHTS[level];
    this.garrison_t=0; this.folk_t=S.CAMP_FOLK_T; this.shot_t=0; this.plan_t=1; this.upgrading=false; this.up_progress=0;
    this.want_post=false; this.built=true; this.progress=0; this.work=S.CAMP_POST_WORK; this.spots=0; this.renovate_at=0; this.hungry=0; this.starved=0;
    this.land=S.CAMP_LEVELS[level].radius; this.wild_r=this.land;   // land: how far its border reaches now (grows toward the level's size)   // hungry: dawns in a row short of food
  }
  get is_post(){ return this.post_of!==null; }
  get is_hamlet(){ return this.kind==="hamlet"; }
  get radius(){ if(this.is_hamlet) return Math.min(S.HAMLET.radius_max,S.HAMLET.radius+S.HAMLET.radius_per*this.buildings.filter(b=>b.built).length);
    return this.is_post?S.CAMP_POST.radius:this.land; }
  get wall_r(){ const p=this.buildings.find(b=>b.kind==="palisade"); return ((p&&p.ring)||this.radius)*0.88; }   // the palisade stands where the border was when it went up
  get title(){ if(this.is_hamlet) return this.built?"Hamlet":"Hamlet (settling)"; return this.is_post?(this.built?"War post":"War post (building)"):S.CAMP_LEVELS[this.level].name; }
  get garrison_cap(){ if(this.is_hamlet) return S.HAMLET.garrison+this.towers.length; return this.is_post?S.CAMP_POST.garrison:S.CAMP_LEVELS[this.level].garrison; }
  get towers(){ return this.buildings.filter(b=>b.kind==="tower"&&b.built).map(b=>[b.x,b.y]); }
  get stockade(){ return this.buildings.some(b=>b.kind==="palisade"&&b.built); }
  get palisade(){ const p=this.buildings.find(b=>b.kind==="palisade"); return p?p.frac:0; }
  get owner(){ return this.post_of||this; }
  has(kind){ return this.buildings.some(b=>b.kind===kind&&b.built); }
  sites(){ return this.buildings.filter(b=>!b.built); }
  hamlets(built=false){ return this.posts.filter(h=>h.alive&&h.is_hamlet&&(h.built||!built)); }
  homes(){ return [this,...this.hamlets(true)]; }   // the great tent and its settled hamlets: where its folk live and drop off
  housing(){ let n=2; for(const h of this.homes()) for(const b of h.buildings) if(b.built) n+=S.CAMP_BUILDINGS[b.kind].folk||0; return n; }
}
// A camp's folk gather and build like your people: tents, huts, pens, watchtowers, a war forge, a palisade,
// longhouses, then a bigger great tent to grow, then war posts toward you. Every warrior or worker you kill sets it back.
class Rivals{
  constructor(w){
    this.w=w; this.camps=[]; this.next_id=1; this.pending=[]; this.founded=0; this.land_t=0; this.assign_t=0;
    this.names=shuffle([...S.CAMP_NAMES]);
    const first=this.found(); first.nights=Math.max(1,S.FIRST_RAID_NIGHT-1);
  }
  bands(){ return this.camps.filter(c=>c.alive&&!c.is_post); }
  guardsOf(c){ return this.w.enemies.filter(e=>e.camp===c&&e.role==="guard"&&e.alive); }
  folkOf(c){ return this.w.enemies.filter(e=>e.camp===c&&e.role==="folk"&&e.alive); }
  mouths(c){ return this.w.enemies.filter(e=>e.alive&&(e.role==="folk"||e.role==="guard")&&e.camp&&e.camp.owner===c); }   // everyone a band has to feed
  foodDays(c){ return c.stock.food/Math.max(1,this.mouths(c).length*S.CAMP_EAT); }
  heldBy(x,y,pad=0){ for(const c of this.camps) if(c.alive&&dist(x,y,c.x,c.y)<c.radius+pad) return c; return null; }
  at(x,y,pad=0){ for(const c of this.camps) if(c.alive&&dist(x,y,c.x,c.y)<S.CAMP_CORE+pad) return c; return null; }   // the camp whose great tent is here
  stage(){ const b=this.bands(); return b.length?Math.max(...b.map(c=>c.level)):-1; }
  threat(c){ let g=0; for(const e of this.guardsOf(c)) g+=S.ENEMIES[e.kind].cost; return 1+g/3+1.5*c.towers.length+c.max_hp/800; }   // fighters of yours needed to match it
  nextAttack(){ const b=this.bands(); if(!b.length) return null; const c=b.reduce((p,q)=>q.nights<p.nights?q:p); return [Math.max(c.nights,S.FIRST_RAID_NIGHT-this.w.night),c]; }
  doing(c){   // what the camp is working on, for the camp card
    if(!c.built) return `${c.is_hamlet?"Settling this hamlet":"Raising this war post"} (${Math.floor(100*c.progress/c.work)}%)`;
    if(c.upgrading) return `Building a bigger great tent to become a ${S.CAMP_LEVELS[c.level+1].name.toLowerCase()} (${Math.floor(100*c.up_progress/S.CAMP_PLAN[c.level].work)}%)`;
    const site=c.sites()[0]; if(site) return `Building a ${S.CAMP_BUILDINGS[site.kind].name.toLowerCase()} (${Math.floor(100*site.frac)}%)`;
    if(c.is_hamlet) return `Farming and gathering for ${c.owner.name}`;
    if(!c.is_post && c.hungry) return `Hungry: hunting and foraging (${c.hungry} day${c.hungry>1?"s":""} short of food)`;
    if(c.is_post) return "Holding the land toward you";
    const nh=c.hamlets().find(h=>!h.built); if(nh) return `Settling a hamlet to the ${World.compass(Math.atan2(nh.y-c.y,nh.x-c.x))} (${c.reason})`;
    const nx=this.nextBuild(c); if(nx) return `Gathering for a ${S.CAMP_BUILDINGS[nx].name.toLowerCase()}`;
    if(c.level<S.CAMP_LEVELS.length-1){ const need=S.CAMP_LEVELS[c.level+1].need;
      if(this.canPay(c,S.CAMP_PLAN[c.level].up) && c.strength<need) return `Gathering warriors before it grows (${Math.floor(c.strength)}/${need} strength)`;
      return "Gathering wood and stone to grow"; }
    return "Holding its land";
  }
  found(name=null,color=null,level=0,mood=null){
    const w=this.w, hx=w.hall.x, hy=w.hall.y, others=this.camps.filter(c=>c.alive);
    let best=null, bs=-1e9;
    for(let i=0;i<80;i++){
      const a=rnd()*TAU, r=uniform(...S.CAMP_DIST);
      const x=Math.max(170,Math.min(S.WORLD_W-170,hx+Math.cos(a)*r)), y=Math.max(170,Math.min(S.WORLD_H-170,hy+Math.sin(a)*r)), d=dist(x,y,hx,hy);
      if(d<1000 || w.inZone(x,y) || d<w.radius+500) continue;
      const sc=(others.length?Math.min(...others.map(o=>dist(x,y,o.x,o.y))):2000)+uniform(0,200);
      if(sc>bs){ best=[x,y]; bs=sc; }
    }
    const [x,y]=best||[hx+1200,hy];
    if(name===null){ name=this.names.length?this.names.shift():`band ${this.next_id}`; color=S.CAMP_COLORS[(this.next_id-1)%S.CAMP_COLORS.length]; }
    const c=new Camp(this.next_id++,name,color,x,y,null,level,null,mood||choice(Object.keys(S.CAMP_MOODS).sort())); this.founded++;
    this.clearGround(c.x,c.y,S.CAMP_CORE+30); this.wilds(c);
    for(let lv=0;lv<level;lv++) for(const k of S.CAMP_PLAN[lv].build) this.place(c,k,true);   // survivors rebuild what they had, a level lower
    this.camps.push(c);
    for(let i=0;i<c.garrison_cap-1;i++) this.spawnGuard(c);
    for(let i=0;i<S.CAMP_FOLK_START+level;i++) this.spawnFolk(c);
    this.refreshLand(); return c;
  }
  wilds(c){   // the land a band settles has woods, stone and berries of its own
    const w=this.w;
    for(const [kind,r0,r1] of [["tree",0.5,1.6],["rock",0.6,1.5],["berry",0.6,1.3]]) for(let i=0;i<S.CAMP_WILDS[kind];i++) for(let t=0;t<20;t++){
      const a=rnd()*TAU, r=c.radius*r0+uniform(0,c.radius*(r1-r0)), x=c.x+Math.cos(a)*r, y=c.y+Math.sin(a)*r;
      if(x>40&&x<S.WORLD_W-40&&y>40&&y<S.WORLD_H-40&&dist(x,y,w.hall.x,w.hall.y)>w.radius+200){ w.nodes.push(new Node(kind,x,y)); break; }
    }
  }
  clearGround(x,y,r){ this.w.nodes=this.w.nodes.filter(n=>dist(n.x,n.y,x,y)>r+n.radius); }
  borderGoal(c){   // how far a band's land wants to reach: its level's size, short of your border and its neighbours'
    const w=this.w; let goal=Math.min(S.CAMP_LEVELS[c.level].radius, dist(c.x,c.y,w.hall.x,w.hall.y)-w.radius-S.CAMP_BORDER_GAP);
    for(const o of this.camps) if(o!==c&&o.alive&&!o.is_post) goal=Math.min(goal,dist(c.x,c.y,o.x,o.y)-o.radius-S.CAMP_BORDER_GAP*0.5);
    return Math.max(S.CAMP_BORDER_MIN,goal);
  }
  pushBorder(c,dt){   // the border creeps out after the band grows (or back when you crowd it); new land brings new wilds
    const goal=this.borderGoal(c); if(Math.abs(goal-c.land)<0.5) return;
    const step=S.CAMP_BORDER_SPEED*dt; c.land=goal>c.land?Math.min(goal,c.land+step):Math.max(goal,c.land-step);
    if(c.land-c.wild_r>=30){ this.ringWilds(c,c.wild_r,c.land); c.wild_r=c.land; this.land_t=0; }
  }
  ringWilds(c,r0,r1){
    const w=this.w, n=Math.floor(Math.PI*(r1*r1-r0*r0)*S.CAMP_RING_WILDS+rnd());
    for(let i=0;i<n;i++){ const q=rnd()*9, kind=q<6?"tree":q<8?"rock":"berry", a=rnd()*TAU, r=uniform(r0,r1+40), x=c.x+Math.cos(a)*r, y=c.y+Math.sin(a)*r;
      if(x>40&&x<S.WORLD_W-40&&y>40&&y<S.WORLD_H-40&&dist(x,y,w.hall.x,w.hall.y)>w.radius+200&&!c.buildings.some(b=>Math.abs(x-b.x)<b.w/2+20&&Math.abs(y-b.y)<b.h/2+20)) w.nodes.push(new Node(kind,x,y)); }
  }
  lot(c,kind){   // towers round the edge, the rest in a spiral round the great tent
    if(kind==="palisade") return [c.x,c.y];
    if(kind==="tower"){ const n=c.buildings.filter(b=>b.kind==="tower").length, a=c.id*0.9+n*TAU/4+Math.floor(n/4)*0.4, r=c.radius*0.8; return [c.x+Math.cos(a)*r,c.y+Math.sin(a)*r]; }
    const [w_,h_]=S.CAMP_BUILDINGS[kind].size, towers=c.buildings.filter(b=>b.kind==="tower");
    for(let t=0;t<80;t++){
      const k=c.spots++, a=k*2.39996+c.id, r=c.is_hamlet?50+16*Math.sqrt(k):S.CAMP_CORE+40+21*Math.sqrt(k);
      if(r>c.radius*(c.is_hamlet?0.92:0.78)){ c.spots=0; continue; }   // no room further out: go round again, looking for gaps
      const x=c.x+Math.cos(a)*r, y=c.y+Math.sin(a)*r;
      if(c.buildings.every(b=>b.kind==="palisade"||Math.abs(x-b.x)>(w_+b.w)/2+8||Math.abs(y-b.y)>(h_+b.h)/2+8) && towers.every(b=>dist(x,y,b.x,b.y)>30)) return [x,y];
    }
    return null;
  }
  place(c,kind,built=false){
    const spot=this.lot(c,kind); if(!spot) return null;
    const b=new CampBuilding(kind,spot[0],spot[1],built); b.home=c;
    if(kind==="palisade") b.ring=c.radius; else this.clearGround(b.x,b.y,Math.max(b.w,b.h)/2+4);
    c.buildings.push(b); return b;
  }
  nextBuild(c){   // the next building on the camp's plan that it hasn't placed yet
    if(c.is_post) return null;
    const want={};
    for(let lv=0;lv<=c.level;lv++) for(const k of S.CAMP_PLAN[lv].build){ want[k]=(want[k]||0)+1; if(c.buildings.filter(b=>b.kind===k).length<want[k]) return k; }
    return null;
  }
  foundPost(c){   // send folk out to raise a war post partway toward your hall
    const w=this.w, a=Math.atan2(w.hall.y-c.y,w.hall.x-c.x)+uniform(-0.5,0.5), d=dist(c.x,c.y,w.hall.x,w.hall.y)*S.CAMP_POST_WAY;
    const x=c.x+Math.cos(a)*d, y=c.y+Math.sin(a)*d;
    if(w.inZone(x,y) || dist(x,y,w.hall.x,w.hall.y)<w.radius+300 || this.heldBy(x,y,60)) return null;
    const p=new Camp(this.next_id++,c.name,c.color,x,y,c,c.level); p.built=false; p.hp=p.max_hp*0.3;
    this.clearGround(x,y,S.CAMP_CORE+20); this.camps.push(p); c.posts.push(p);
    w.say(`${capFirst(c.name)} are raising a war post to the ${World.compass(Math.atan2(y-w.hall.y,x-w.hall.x))}.`,"bad");
    return p;
  }
  thinLand(c){ let n=0; for(const o of this.w.nodes) if(o.alive&&o.amount>0&&(o.kind==="tree"||o.kind==="rock"||o.kind==="berry")&&dist(o.x,o.y,c.x,c.y)<c.radius+S.CAMP_FOLK_REACH) n++; return n<S.HAMLET_THIN; }
  // free will: a band spreads out when crowded, its woods are worked out or its stores are full. Returns the reason or null.
  wantHamlet(c){
    if(c.is_post) return null;
    const want=S.CAMP_HAMLETS[c.level]+S.CAMP_MOODS[c.mood].hamlets, hs=c.hamlets();
    if(c.hamlet_t>0 || hs.length>=want || hs.some(h=>!h.built)) return null;
    if(this.folkOf(c).length>=c.housing()-1) return "crowded";
    if(this.thinLand(c)) return "woods worked out";
    if(c.stock.wood>=S.CAMP_STOCK_CAP.wood*0.8 && c.stock.food>=S.CAMP_STOCK_CAP.food*0.5) return "rich stores";
    return null;
  }
  hamletSpot(c){   // good land near the band: lots of trees, rock and berries no one else holds, away from you
    const w=this.w; let best=null, bs=-1e9;
    for(let i=0;i<40;i++){
      const a=rnd()*TAU, d=uniform(...S.HAMLET.dist), x=c.x+Math.cos(a)*d, y=c.y+Math.sin(a)*d, dh=dist(x,y,w.hall.x,w.hall.y);
      if(!(x>150&&x<S.WORLD_W-150&&y>150&&y<S.WORLD_H-150) || w.inZone(x,y) || dh<w.radius+600 || this.heldBy(x,y,S.HAMLET.radius+40) || w.buildings.some(b=>dist(x,y,b.x,b.y)<400)) continue;
      let rich=0; for(const n of w.nodes) if(n.alive&&(n.kind==="tree"||n.kind==="rock"||n.kind==="berry")&&!n.held&&dist(n.x,n.y,x,y)<200) rich++;
      if(rich<S.HAMLET.min_nodes) continue;
      let sc=rich*10+uniform(0,25);
      if(c.mood==="warlike") sc+=(4000-dh)/60; else if(c.mood==="settlers") sc+=dh/120; else if(c.mood==="greedy") sc+=rich*5;
      if(sc>bs){ best=[x,y]; bs=sc; }
    }
    return best;
  }
  foundHamlet(c,reason){
    const w=this.w, spot=this.hamletSpot(c); if(!spot) return null;
    const [x,y]=spot, h=new Camp(this.next_id++,c.name,c.color,x,y,c,c.level,"hamlet",c.mood);
    h.built=false; h.hp=h.max_hp*0.3; h.work=S.HAMLET.work;
    this.clearGround(x,y,S.CAMP_CORE+10); this.camps.push(h); c.posts.push(h); c.reason=reason;
    const why={"crowded":"are crowded and","woods worked out":"have worked out their woods and","rich stores":"have full stores and"}[reason]||"";
    w.say(`${capFirst(c.name)} ${why} settle a hamlet to the ${World.compass(Math.atan2(y-w.hall.y,x-w.hall.x))}.`,"bad");
    return h;
  }
  hamletBuild(h){ const n=h.buildings.length; return n>=Math.min(S.HAMLET_PLAN.length,2+h.owner.level)?null:S.HAMLET_PLAN[n]; }
  finishPost(p){ p.built=true; p.hp=p.max_hp; for(const k of (p.is_hamlet?["tent","pen"]:["tent","tent","tower"])) this.place(p,k,true); this.spawnGuard(p); this.refreshLand(); }
  promote(h,old){   // a hamlet becomes the band's new main camp, a level down
    h.kind="band"; h.post_of=null; h.level=Math.max(0,old.level-1); h.land=h.wild_r=S.HAMLET.radius;   // its border grows out from the hamlet's h.strength=S.CAMP_LEVELS[h.level].need;
    h.max_hp=S.CAMP_LEVELS[h.level].hp; h.hp=h.max_hp*0.5; h.nights=S.CAMP_ATTACK_NIGHTS[h.level]+1; h.stock={...S.CAMP_START_STOCK};
    h.posts=old.posts.filter(p=>p.alive&&p.is_hamlet&&p!==h); for(const p of h.posts) p.post_of=h; h.spots=0;
    if(this.w.war===old){ this.w.war=null; this.w.war_by=null; }
  }
  scale(){ return 1+0.04*Math.max(0,this.w.night-S.FIRST_RAID_NIGHT); }
  pool(c){ return S.RAID_STAGES[Math.min(S.RAID_STAGES.length-1,c.owner.level)].pool; }
  spawnGuard(c){
    const a=rnd()*TAU, arms=c.owner.has("forge")?S.CAMP_FORGE_SCALE:1;
    const e=new Enemy(choice(this.pool(c)),c.x+Math.cos(a)*(S.CAMP_CORE+14),c.y+Math.sin(a)*(S.CAMP_CORE+14),this.scale()*S.CAMP_HOME_SCALE*arms);
    e.camp=c; e.role="guard"; e.post=a; this.w.enemies.push(e); return e;
  }
  spawnFolk(c){
    const a=rnd()*TAU, at=choice(c.homes()), e=new Enemy("folk",at.x+Math.cos(a)*(S.CAMP_CORE+10),at.y+Math.sin(a)*(S.CAMP_CORE+10));
    e.camp=c; e.role="folk"; e.post=a; e.task=null; e.want=null; e.carry=0; e.carry_res=null; e.timer=0; e.working=false;
    this.w.enemies.push(e); return e;
  }
  guardTarget(e){   // whoever trespasses on the camp's land, nearest first
    const w=this.w, c=e.camp, reach=c.radius+S.CAMP_GUARD_REACH; let best=null, bd=1e9;
    const cands=w.settlers.filter(s=>s.alive&&!s.indoors); if(w.leader.alive) cands.push(w.leader);
    for(const o of cands) if(dist(o.x,o.y,c.x,c.y)<reach){ const d=dist(e.x,e.y,o.x,o.y); if(d<bd){ best=o; bd=d; } }
    if(!best) for(const b of w.buildings) if(dist(b.x,b.y,c.x,c.y)<reach){ const d=dist(e.x,e.y,b.x,b.y); if(d<bd){ best=b; bd=d; } }
    return best;
  }
  walk(e,x,y,dt,sp=1){   // straight-line walk; true on arrival
    const d=dist(e.x,e.y,x,y), step=e.speed*sp*dt;
    if(d<=step){ e.x=x; e.y=y; return true; }
    e.x+=(x-e.x)/d*step; e.y+=(y-e.y)/d*step; e.walked=(e.walked||0)+step; return false;
  }
  guardHome(e,dt){ const c=e.camp, r=c.radius*0.5, px=c.x+Math.cos(e.post)*r, py=c.y+Math.sin(e.post)*r; if(dist(e.x,e.y,px,py)>4) this.walk(e,px,py,dt,0.6); }
  needs(c){   // the resource the camp is shortest of for what it wants next
    const want={wood:20,stone:0,food:S.CAMP_FOLK_FOOD*2+2*S.CAMP_EAT*this.mouths(c).length}, nx=this.nextBuild(c);
    if(nx) for(const [k,v] of Object.entries(S.CAMP_BUILDINGS[nx].cost)) want[k]+=v;
    const up=S.CAMP_PLAN[c.level].up; if(up && !nx) for(const [k,v] of Object.entries(up)) want[k]+=v;
    if(c.want_post) for(const [k,v] of Object.entries(S.CAMP_POST_COST)) want[k]+=v;
    if(this.wantHamlet(c)) for(const [k,v] of Object.entries(S.HAMLET.cost)) want[k]+=v;
    let k="wood", m=-1e9; for(const r of Object.keys(want)){ const sh=want[r]-c.stock[r]; if(sh>m){ m=sh; k=r; } }
    if(m>0) return k;
    const caps={...S.CAMP_STOCK_CAP, food:Math.max(S.CAMP_STOCK_CAP.food,4*S.CAMP_EAT*this.mouths(c).length)};
    const spare=["wood","stone","food"].filter(r=>c.stock[r]<caps[r]*S.CAMP_MOODS[c.mood].stock);
    if(!spare.length) return null;   // stores are full: rest
    return spare.reduce((p,q)=>c.stock[q]/caps[q]<c.stock[p]/caps[p]?q:p);
  }
  jobs(c){   // builders first (two to a site), everyone else gathers
    const sites=[...c.sites(),...c.posts.filter(p=>p.alive&&!p.built),...c.hamlets(true).flatMap(h=>h.sites())]; if(c.upgrading) sites.unshift(c);
    const folk=this.folkOf(c), days=this.foodDays(c); let hunters=days>=4?0:Math.max(1,Math.floor(folk.length/(days<1.5?2:4)));   // hungry camps send more out hunting
    folk.forEach((e,i)=>{ if(i<2*sites.length){ const st=sites[Math.floor(i/2)]; if(e.task!==st){ e.task=st; e.target=null; } }
      else if(hunters>0){ hunters--; if(e.task!=="hunt"){ e.task="hunt"; e.phase=null; e.timer=0; } }
      else e.task=null; });
  }
  findNode(c,e,res){
    let best=null, bd=1e9; const homes=c.homes().map(h=>[h,h.radius+S.CAMP_FOLK_REACH*(h===c?1+0.5*c.level:1)]);
    for(const o of this.w.nodes) if(o.alive&&o.amount>0&&o.resource===res&&(o.kind==="tree"||o.kind==="rock"||o.kind==="berry")&&homes.some(([h,r])=>dist(o.x,o.y,h.x,h.y)<r)){ const d=dist(e.x,e.y,o.x,o.y); if(d<bd){ best=o; bd=d; } }
    return best;
  }
  updateFolk(e,dt){
    const w=this.w, c=e.camp; e.working=false;
    if(!c.alive){ e.hp=0; return; }   // their home burned: they scatter
    const hm=c.homes().reduce((p,q)=>dist(e.x,e.y,q.x,q.y)<dist(e.x,e.y,p.x,p.y)?q:p);
    const home=[hm.x+Math.cos(e.post)*(S.CAMP_CORE+8),hm.y+Math.sin(e.post)*(S.CAMP_CORE+8)];
    if(this.scared(e,dt)){ e.target=null; if(e.task==="hunt") e.phase=null; this.walk(e,...home,dt,1.25); return; }   // armed strangers about: run for the tents
    if(e.carry && (e.want===null || w.phase==="night")){ if(this.walk(e,...home,dt)){ c.stock[e.carry_res]+=e.carry; e.carry=0; e.carry_res=null; } return; }
    if(w.phase==="night"){ this.walk(e,...home,dt); return; }
    const t=e.task;
    if(t==="hunt"){ this.hunt(e,c,dt); return; }
    if(t){   // building
      let spot;
      if(t===c){ if(!c.upgrading){ e.task=null; return; } spot=home; }   // the tent may already be finished (jobs are handed out every so often)
      else if(t instanceof Camp){ if(!t.alive||t.built){ e.task=null; return; } spot=[t.x+Math.cos(e.post)*S.CAMP_CORE*0.8,t.y+Math.sin(e.post)*S.CAMP_CORE*0.8]; }
      else { const th=t.home||c; if(t.built||!th.alive||!th.buildings.includes(t)){ e.task=null; return; }
        spot=t.kind==="palisade"?[c.x+Math.cos(e.post)*c.wall_r,c.y+Math.sin(e.post)*c.wall_r]:[t.x+Math.cos(e.post)*(t.w/2+6),t.y+Math.sin(e.post)*(t.h/2+6)]; }
      if(this.walk(e,...spot,dt)){
        const rate=S.CAMP_BUILD_RATE*dt; e.working=true; e.timer+=dt;
        if(e.timer>=0.6){ e.timer=0; w.fx("hammer",{x:e.x,y:e.y-10,ttl:0.2}); }
        if(t===c){ c.up_progress+=rate; if(c.up_progress>=S.CAMP_PLAN[c.level].work){ c.upgrading=false; c.up_progress=0; this.levelUp(c); } }
        else if(t instanceof Camp){ t.progress+=rate; if(t.progress>=t.work) this.finishPost(t); }
        else t.progress+=rate;
      }
      return;
    }
    let n=e.target;   // gathering
    if(e.want===null || !n || !w.nodes.includes(n) || n.amount<=0){
      e.want=e.carry?(e.carry_res||"wood"):this.needs(c);
      if(e.want===null){ this.walk(e,c.x+Math.cos(e.post)*c.radius*0.45,c.y+Math.sin(e.post)*c.radius*0.45,dt,0.4); return; }   // nothing needed: loaf about
      n=this.findNode(c,e,e.want);
      if(!n && e.want!=="wood"){ n=this.findNode(c,e,"wood"); if(n) e.want="wood"; }
      e.target=n;
      if(!n){ if(e.carry) e.want=null; else this.walk(e,c.x+Math.cos(e.post)*c.radius*0.4,c.y+Math.sin(e.post)*c.radius*0.4,dt,0.5); return; }
    }
    const a=Math.atan2(e.y-n.y,e.x-n.x);
    if(this.walk(e,n.x+Math.cos(a)*(n.radius+6),n.y+Math.sin(a)*(n.radius+6),dt)){
      e.working=true; e.timer+=dt;
      if(e.timer>=S.CAMP_GATHER_T){ e.timer=0; n.amount--; e.carry_res=n.resource; e.carry++;
        if(n.amount<=0){ w.deplete(n); e.target=null; }
        if(e.carry>=S.CAMP_CARRY) e.want=null; }
    }
  }
  scared(e,dt){   // true while one of your fighters (or you) was seen close by in the last few seconds
    e.scan_t=(e.scan_t||0)-dt; e.scare_t=(e.scare_t||0)-dt;
    if(e.scan_t<=0){
      e.scan_t=0.5; const w=this.w, r=S.FOLK_SCARE;
      const armed=w.settlers.filter(s=>(s.job==="guard"||s.job==="archer")&&!s.indoors); if(w.leader.alive) armed.push(w.leader);
      if(armed.some(s=>Math.abs(s.x-e.x)<r&&Math.abs(s.y-e.y)<r&&dist(s.x,s.y,e.x,e.y)<r)){ if(e.scare_t<=0) w.fx("text",{x:e.x,y:e.y-14,text:"!",color:[250,230,120],ttl:0.6}); e.scare_t=4; }
    }
    return e.scare_t>0;
  }
  hunt(e,c,dt){   // a trip out past the camp's land after game, then home with the meat
    const w=this.w;
    if(!e.phase){ const a=rnd()*TAU, r=c.radius+uniform(90,240); e.wander=[Math.max(40,Math.min(S.WORLD_W-40,c.x+Math.cos(a)*r)),Math.max(40,Math.min(S.WORLD_H-40,c.y+Math.sin(a)*r))]; e.phase="out"; e.timer=0; }
    else if(e.phase==="out"){ if(this.walk(e,...e.wander,dt)) e.phase="hunting"; }
    else if(e.phase==="hunting"){ e.working=true; e.timer+=dt; if(e.timer>=S.CAMP_HUNT_T){ e.carry=S.CAMP_HUNT_FOOD; e.carry_res="food"; e.want=null; e.phase=null; } }
  }
  bringLoot(e,dt){   // a raider running home with what it grabbed from your stores
    let c=e.camp&&e.camp.alive?e.camp.owner:null;
    if(!c||!c.alive){ const bs=this.bands(); c=bs.length?bs.reduce((p,q)=>dist(e.x,e.y,q.x,q.y)<dist(e.x,e.y,p.x,p.y)?q:p):null; }
    if(!c){ e.hp=0; return; }
    if(this.walk(e,c.x,c.y,dt,0.9) || dist(e.x,e.y,c.x,c.y)<S.CAMP_CORE+10){
      for(const [k,v] of Object.entries(e.loot)) c.stock[k]=(c.stock[k]||0)+v;
      e.loot=null; const i=this.w.enemies.indexOf(e); if(i>=0) this.w.enemies.splice(i,1);   // back home, it rests
    }
  }
  eat(c){   // dawn: everyone in the band eats; if the stores run dry, some starve or run off
    const w=this.w, mouths=this.mouths(c), need=mouths.length*S.CAMP_EAT;
    if(c.stock.food>=need){ c.stock.food-=need; c.hungry=0; return; }
    const short=need-c.stock.food; c.stock.food=0; c.hungry++;
    const lose=Math.min(mouths.length,Math.max(1,Math.ceil(short/S.CAMP_EAT*S.CAMP_STARVE)));
    for(let i=mouths.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [mouths[i],mouths[j]]=[mouths[j],mouths[i]]; }
    for(const e of mouths.slice(0,lose)){ const i=w.enemies.indexOf(e); if(i>=0) w.enemies.splice(i,1); }
    c.strength=Math.max(0,c.strength-lose*1.5); c.starved+=lose;
    w.say(`Hunger in the camp of ${c.name}: ${lose} starved or ran off.`,"info");
  }
  onKill(e){ if(e.camp){ const o=e.camp.owner; o.strength=Math.max(0,o.strength-S.ENEMIES[e.kind].cost*S.CAMP_LOSS); } }
  hit(c,dmg,x,y){
    if(!c.alive) return; c.hp-=dmg*(this.w.has("siegecraft")?3:1);
    this.w.fx("slash",{x:c.x+(x-c.x)*0.4,y:c.y+(y-c.y)*0.4,ttl:0.15});
    if(c.hp<=0) this.burn(c);
  }
  burn(c){
    const w=this.w;
    const refuge=c.is_post?null:c.hamlets(true).reduce((p,q)=>!p||q.buildings.length>p.buildings.length?q:p,null);   // the band falls back to its biggest hamlet
    const doomed=[c,...(c.is_post?[]:c.posts.filter(p=>p.alive&&(!p.is_hamlet||!refuge)))];
    for(const d of doomed){ d.alive=false;
      if(refuge) for(const e of w.enemies) if(e.camp===d&&e.role==="folk"){ e.camp=refuge; e.task=null; e.target=null; }   // the workers flee to the hamlet
      w.enemies=w.enemies.filter(e=>!(e.camp===d&&(e.role==="guard"||e.role==="folk"))); w.fx("puff",{x:d.x,y:d.y}); w.fx("burn",{x:d.x,y:d.y,ttl:6}); }
    this.camps=this.camps.filter(o=>o.alive);
    const mult=c.is_post?1:c.level+1, loot={};
    for(const [k,v] of Object.entries(S.CAMP_LOOT)) loot[k]=Math.floor(v*mult*(c.is_post?0.5:1));
    if(c.is_hamlet){ for(const k in loot) delete loot[k]; loot.wood=15; loot.food=10; c.owner.hamlet_t=S.HAMLET.cooldown; }   // a hamlet holds little worth taking
    if(!c.is_post){ loot.wood+=Math.floor(c.stock.wood/2); loot.stone=Math.floor(c.stock.stone/2); loot.food+=Math.floor(c.stock.food/2); }   // and whatever was in their stores
    for(const [k,v] of Object.entries(loot)){ w.res[k]+=v; if(!v) delete loot[k]; }
    const people=c.is_post?0:Math.floor(c.level/2)+1, names=[];
    for(let i=0;i<people;i++) names.push(w.addSettler(c.x+uniform(-20,20),c.y+uniform(-20,20)).name);
    const text=Object.entries(loot).map(([k,v])=>`${v} ${k}`).join(", ");
    if(c.is_post) w.say(`You burned a ${c.is_hamlet?"hamlet":"war post"} of ${c.name}! Took ${text}.`,"good");
    else{
      w.stats.camps++;
      if(refuge) this.promote(refuge,c); else this.pending.push([w.day+S.CAMP_RESETTLE_DAYS,c.name,c.color,Math.max(0,c.level-1),c.mood]);
      w.say(`You burned the ${c.title.toLowerCase()} of ${c.name}! Took ${text}`+(names.length?`. Freed captives join you: ${names.join(", ")}`:"")+".","good");
      if(refuge) w.say(`Survivors of ${c.name} fall back to their hamlet to the ${World.compass(Math.atan2(refuge.y-w.hall.y,refuge.x-w.hall.x))}. It is their camp now.`,"bad");
    }
    w.fx("text",{x:c.x,y:c.y-30,text,color:[240,210,120],ttl:1.8});
    if(w.war && !w.war.alive){ w.war=null; w.war_by=null; }
    this.refreshLand();
  }
  attack(c){   // a warband from the camp (or its war post nearest you) marches on the town
    const w=this.w, n=Math.max(0,w.night-S.FIRST_RAID_NIGHT), pool=this.pool(c), queue=[];
    let budget=S.CAMP_BAND_BASE+c.strength*S.CAMP_BAND+w.pop*S.CAMP_BAND_POP;
    while(budget>0){ const kind=choice(pool), cost=S.ENEMIES[kind].cost; if(cost>budget && queue.length) break; queue.push(kind); budget-=cost; }
    const origin=[c,...c.posts.filter(p=>p.alive&&p.built)].reduce((p,q)=>dist(q.x,q.y,w.hall.x,w.hall.y)<dist(p.x,p.y,w.hall.x,w.hall.y)?q:p);
    const a=Math.atan2(w.hall.y-origin.y,w.hall.x-origin.x), sx=origin.x+Math.cos(a)*origin.radius*0.6, sy=origin.y+Math.sin(a)*origin.radius*0.6;
    const scale=(1+0.04*n)*(c.has("forge")?S.CAMP_FORGE_SCALE:1);
    w.spawn_queue=queue.map(k=>[k,sx,sy,scale,c]);
    const stage=S.RAID_STAGES[Math.min(S.RAID_STAGES.length-1,c.level)], back=Math.atan2(origin.y-w.hall.y,origin.x-w.hall.x);
    w.raid_info={title:stage.title,count:queue.length,angle:back,camp:c.name}; w.stats.raids++;
    w.say(`${stage.title} of ${c.name} march on you from the ${World.compass(back)}! (${queue.length} foes)`,"bad");
  }
  nightfall(){   // true when a camp attacks tonight
    const w=this.w; if(w.night<S.FIRST_RAID_NIGHT) return false;
    let attacked=false;
    for(const c of this.bands().sort((p,q)=>(p.nights-q.nights)||(q.level-p.level))){
      c.nights-=1+(c.hungry&&c.nights>1?1:0); if(c.nights>0) continue;   // hunger drives them out sooner
      if(attacked){ c.nights=1; continue; }   // one band a night: the other waits its turn
      this.attack(c); attacked=true; c.nights=Math.max(1,S.CAMP_ATTACK_NIGHTS[c.level]+S.CAMP_MOODS[c.mood].raid+(rnd()<0.25?1:0));
    }
    return attacked;
  }
  dawn(){
    const w=this.w, dir=c=>World.compass(Math.atan2(c.y-w.hall.y,c.x-w.hall.x));
    for(const c of this.bands()) this.eat(c);
    if(this.founded<S.CAMP_COUNT && w.day>=S.CAMP_SECOND_DAY){ const c=this.found(); c.nights=2; w.say(`A new band, ${c.name}, has made camp to the ${dir(c)}.`,"bad"); }
    for(const item of [...this.pending]){
      const [day,name,color,level,mood]=item;
      if(w.day>=day){ this.pending.splice(this.pending.indexOf(item),1); const c=this.found(name,color,level,mood); c.nights=2; w.say(`Survivors of ${name} have made a new camp to the ${dir(c)}.`,"bad"); }
    }
  }
  refreshLand(){   // nodes inside (or close to) a camp's land: your people won't harvest there
    const live=this.camps.filter(c=>c.alive);
    for(const n of this.w.nodes) n.held=live.some(c=>dist(n.x,n.y,c.x,c.y)<c.radius+S.CAMP_GUARD_REACH+40);
  }
  levelUp(c){
    if(c.level>=S.CAMP_LEVELS.length-1) return;   // already a fortress
    const f=c.hp/c.max_hp; c.level++; c.max_hp=S.CAMP_LEVELS[c.level].hp; c.hp=c.max_hp*f;
    const w=this.w; w.say(`${capFirst(c.name)} have grown into a ${c.title.toLowerCase()} to the ${World.compass(Math.atan2(c.y-w.hall.y,c.x-w.hall.x))} and are pushing their border out.`,"bad");
    if(S.CAMP_POST_LEVELS.includes(c.level)||S.CAMP_MOODS[c.mood].posts.includes(c.level)) c.want_post=true;
    this.refreshLand();
  }
  canPay(c,cost){ return Object.entries(cost).every(([k,v])=>(c.stock[k]||0)>=v); }
  pay(c,cost){ for(const [k,v] of Object.entries(cost)) c.stock[k]-=v; }
  // ---- moving towers out as the land grows
  finishMoves(c){
    for(const b of [...c.buildings]){ const nb=b.moving_to; if(!nb) continue;
      if(!c.buildings.includes(nb)) b.moving_to=null;   // the new one was burned: keep the old
      else if(nb.built){ c.buildings.splice(c.buildings.indexOf(b),1); for(const [k,v] of Object.entries(S.CAMP_BUILDINGS[b.kind].cost)) c.stock[k]=(c.stock[k]||0)+Math.floor(v/2); this.w.fx("puff",{x:b.x,y:b.y}); }
    }
  }
  renovate(c){   // a tower left deep inside after the land grew is torn down and raised again out at the edge
    const w=this.w;
    if(c.is_post || c.is_hamlet || w.time<c.renovate_at || c.buildings.some(b=>b.moving_to)) return false;
    c.renovate_at=w.time+S.CAMP_RENOVATE_EVERY;
    const cost=S.CAMP_BUILDINGS.tower.cost; if(!this.canPay(c,cost)) return false;
    const inner=c.buildings.filter(b=>b.kind==="tower"&&b.built&&dist(b.x,b.y,c.x,c.y)<c.radius*S.CAMP_TOWER_IN); if(!inner.length) return false;
    const old=inner.reduce((a,b)=>dist(b.x,b.y,c.x,c.y)<dist(a.x,a.y,c.x,c.y)?b:a);
    const a0=Math.atan2(old.y-c.y,old.x-c.x), [w_,h_]=S.CAMP_BUILDINGS.tower.size, r=c.radius*0.8;
    for(const da of [0,0.25,-0.25,0.5,-0.5,0.8,-0.8]){
      const x=c.x+Math.cos(a0+da)*r, y=c.y+Math.sin(a0+da)*r;
      if(c.buildings.every(b=>b.kind==="palisade"||Math.abs(x-b.x)>(w_+b.w)/2+8||Math.abs(y-b.y)>(h_+b.h)/2+8)
         && c.buildings.every(b=>b.kind!=="tower"||dist(x,y,b.x,b.y)>30)){
        const nb=new CampBuilding("tower",x,y); nb.home=c; this.clearGround(x,y,Math.max(nb.w,nb.h)/2+4); c.buildings.push(nb);
        old.moving_to=nb; this.pay(c,cost); w.stats.camp_moves=(w.stats.camp_moves||0)+1;
        w.say(`${capFirst(c.name)} are tearing down an old watchtower and raising it again at their new border.`,"info");
        return true;
      }
    }
    return false;
  }
  plan(c){   // like your steward: place the next building, then grow the great tent, then raise a war post
    this.finishMoves(c);
    if(c.want_post && this.canPay(c,S.CAMP_POST_COST)){ c.want_post=false; if(this.foundPost(c)) this.pay(c,S.CAMP_POST_COST); }
    const why=this.wantHamlet(c);
    if(why && this.canPay(c,S.HAMLET.cost) && (!c.sites().length||why==="crowded")){ if(this.foundHamlet(c,why)) this.pay(c,S.HAMLET.cost); }
    if(c.sites().length || c.upgrading) return;
    const nx=this.nextBuild(c);
    if(nx){ const cost=S.CAMP_BUILDINGS[nx].cost; if(this.canPay(c,cost) && this.place(c,nx)) this.pay(c,cost); return; }
    if(this.renovate(c)) return;
    for(const h of c.hamlets(true)){   // the main camp is done for now: grow the hamlets
      const k=this.hamletBuild(h);
      if(k && !h.sites().length){ const cost=S.CAMP_BUILDINGS[k].cost; if(this.canPay(c,cost) && this.place(h,k)){ this.pay(c,cost); return; } }
    }
    const pl=S.CAMP_PLAN[c.level];
    if(pl.up && c.level<S.CAMP_LEVELS.length-1 && c.strength>=S.CAMP_LEVELS[c.level+1].need && this.canPay(c,pl.up)){ this.pay(c,pl.up); c.upgrading=true; c.up_progress=0; }
  }
  update(dt){
    const w=this.w; this.land_t-=dt; if(this.land_t<=0){ this.land_t=2; this.refreshLand(); }
    for(const c of this.camps) c.hamlet_t=Math.max(0,c.hamlet_t-dt);
    this.assign_t-=dt; const assign=this.assign_t<=0; if(assign) this.assign_t=1.5;
    for(const c of [...this.camps]){
      if(!c.alive) continue;
      if(!c.is_post && !c.is_hamlet) this.pushBorder(c,dt);
      if(!c.is_post){
        const homes=c.homes(); let land=0; for(const n of w.nodes) if(n.alive&&homes.some(h=>dist(n.x,n.y,h.x,h.y)<h.radius)) land++;
        c.strength+=dt*S.CAMP_GROWTH*(1+Math.min(S.CAMP_LAND_MAX,S.CAMP_LAND*land))*(c.hungry?S.CAMP_HUNGRY_GROWTH:1);
        c.hp=Math.min(c.max_hp,c.hp+dt*2);   // they mend their tent
        for(const h of homes) for(const b of h.buildings){ const f=S.CAMP_BUILDINGS[b.kind].food; if(f&&b.built&&w.phase==="day") c.stock.food+=f*dt; }   // fields and pens only yield by day
        c.plan_t-=dt; if(c.plan_t<=0){ c.plan_t=3; this.plan(c); }
        if(assign) this.jobs(c);
        if(this.folkOf(c).length<c.housing()){ c.folk_t-=dt;
          if(c.folk_t<=0 && c.stock.food>=S.CAMP_FOLK_FOOD){ c.folk_t=S.CAMP_FOLK_T; c.stock.food-=S.CAMP_FOLK_FOOD; this.spawnFolk(c); } }
      }
      if(!c.built) continue;
      if(this.guardsOf(c).length<c.garrison_cap){
        c.garrison_t-=dt;
        if(c.garrison_t<=0 && c.owner.stock.food>=S.CAMP_GUARD_FOOD){ c.garrison_t=S.CAMP_GARRISON_T*(c.is_post?1.5:1)*(c.hp<c.max_hp-1?0.4:1); c.owner.stock.food-=S.CAMP_GUARD_FOOD; this.spawnGuard(c); }   // a defender has to be fed
      }
      const towers=c.towers;
      if(towers.length){
        c.shot_t-=dt;
        if(c.shot_t<=0){
          c.shot_t=0.3;
          for(const [tx,ty] of towers){ const t=this.towerTarget(c,tx,ty);
            if(t){ c.shot_t=S.CAMP_TOWER_RATE/towers.length; w.fx("shot",{x:tx,y:ty-14,x2:t.x,y2:t.y,ttl:0.12}); w.damageFriendly(t,S.CAMP_TOWER_DAMAGE*(1+0.15*c.owner.level)); break; } }
        }
      }
    }
  }
  towerTarget(c,x,y){   // nearest trespasser in range: only those on (or close to) the camp's land
    const w=this.w, reach=c.radius+S.CAMP_GUARD_REACH; let best=null, bd=S.CAMP_TOWER_RANGE;
    const cands=w.settlers.filter(s=>s.alive&&!s.indoors); if(w.leader.alive) cands.push(w.leader);
    for(const o of cands){ const d=dist(x,y,o.x,o.y); if(d<bd && dist(o.x,o.y,c.x,c.y)<reach){ best=o; bd=d; } }
    return best;
  }
}

