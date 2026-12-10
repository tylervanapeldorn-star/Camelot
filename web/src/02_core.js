// ============================================================ simulation (from camelot/sim.py)
const rnd = Math.random;
const uniform = (a,b) => a + (b-a)*rnd();
const choice = arr => arr[Math.floor(rnd()*arr.length)];
const dist = (ax,ay,bx,by) => Math.hypot(ax-bx, ay-by);
function rectCircleDist(r,x,y){
  const cx = Math.max(r[0], Math.min(x, r[0]+r[2]));
  const cy = Math.max(r[1], Math.min(y, r[1]+r[3]));
  return dist(cx,cy,x,y);
}
function shuffle(a){ for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }

class Building{
  constructor(kind,x,y,hp,site=false){
    const spec = S.BUILDINGS[kind];
    this.type="building"; this.kind=kind; this.x=x; this.y=y;
    [this.w,this.h] = spec ? spec.size : [96,80];
    this.max_hp = hp!=null ? hp : spec.hp; this.hp=this.max_hp;
    this.cooldown=0; this.workers=[]; this.level=1;
    // construction: a site does nothing until builders finish it
    this.work=(spec&&site)?(spec.build||0):0; this.progress=0; this.built=!this.work;
    if(!this.built) this.hp=this.max_hp*S.SITE_START_HP;
  }
  get build_frac(){ return this.built?1:this.progress/this.work; }
  get rect(){ return [this.x-this.w/2, this.y-this.h/2, this.w, this.h]; }
  get is_wall(){ return !!(S.BUILDINGS[this.kind]||{}).wall; }
  get ground(){ if(this.kind==="drawbridge") return !this.raised; return !!(S.BUILDINGS[this.kind]||{}).ground; }   // lies flat: nobody is blocked by it
  get passable(){ const s=S.BUILDINGS[this.kind]||{}; return !!(s.gate||s.bridge); }   // your people walk through gates and drawbridges
}
class Node{
  constructor(kind,x,y){
    const s=S.NODE_SPECS[kind];
    this.type="node"; this.kind=kind; this.x=x; this.y=y; this.resource=s.resource;
    this.max_amount=s.amount; this.amount=s.amount; this.radius=s.radius; this.regrow=0;
  }
  get alive(){ return this.amount>0; }
}
// something worth fetching out in the wilds: supplies, or people who would join
class Find{ constructor(kind,x,y){ this.type="find"; this.kind=kind; this.x=x; this.y=y; this.found=false; this.claimed=null; this.taken=false; } }
class Settler{
  constructor(x,y,name){
    this.id=Settler.nextId++; this.mind=null; this.kin_of=null;
    this.type="settler"; this.x=x; this.y=y; this.name=name; this.job="idle";
    this.hp=S.SETTLER_HP; this.max_hp=S.SETTLER_HP; this.carry=0; this.carry_res=null;
    this.timer=0; this.target=null; this.retarget=0; this.phase=null; this.working=false; this.hidden=false; this.cooldown=0;
    this.loot=null; this.goal=null; this.home=null; this.royal=null;   // royal: null | consort | heir (prince/princess) | dowager
    this.gear=new Set(); this.child=false; this.born=null; this.age=0; this.vigor=0.5; this.wear=0;   /* age in years; vigor 0 frail..1 hardy; wear: years lost to wounds and famine */ this.asleep=false; this.on_break=null; this.break_t=uniform(50,110); this.cheer=0; this.skills={};   // skills: job -> [level 1-10, stars, xp]. everyday life: sleep, breaks, mood from breaks   // home: the hut or hall this settler's family lives in   // scouts: what they bring home, the find they head for
    this.wander=[x,y]; this.post_angle=rnd()*TAU;
  }
  get alive(){ return this.hp>0; }
  get indoors(){ return this.hidden||this.asleep; }   // out of sight and reach: sheltering in the hall, or asleep at home
}
// Job logic for settlers whose job is "builder": finish construction sites (nearest first,
// spreading builders out), then repair damaged buildings, otherwise help out by cutting wood.
class Builder{
  constructor(world){ this.w=world; }
  pickSite(s){
    const w=this.w, sites=w.sites(); if(!sites.length) return null;
    const crew=new Map();
    for(const o of w.settlers) if(o!==s && o.job==="builder" && o.target instanceof Building) crew.set(o.target,(crew.get(o.target)||0)+1);
    let best=null,bd=Infinity;
    for(const b of sites){ const d=dist(s.x,s.y,b.x,b.y)+220*(crew.get(b)||0); if(d<bd){best=b;bd=d;} }
    return best;
  }
  pickRepair(s){
    let best=null,bd=Infinity;
    for(const b of this.w.buildings) if(b.built && b.hp<b.max_hp){ const d=dist(s.x,s.y,b.x,b.y)*(b.hp/b.max_hp+0.2); if(d<bd){best=b;bd=d;} }
    return best;
  }
  update(s,dt){
    const w=this.w;
    let t=(s.target instanceof Building && w.buildings.includes(s.target))?s.target:null;
    if(t && t.built && t.hp>=t.max_hp) t=null;
    s.retarget-=dt;
    // stick with an unfinished site once chosen; otherwise look again now and then
    if((s.retarget<=0 && (t===null||t.built)) || (t===null && s.target instanceof Building)){
      s.retarget=2.0;
      t=this.pickSite(s)||this.pickRepair(s);
      if(t && s.carry){ s.target=null; s.timer=-1; w.updateGatherer(s,"wood",dt); return; }   // drop off wood first
      s.target=t;
    }
    if(t===null){ w.updateGatherer(s,"wood",dt); return; }
    if(rectCircleDist(t.rect,s.x,s.y)>S.BUILD_REACH){
      const r=t.rect;
      let tx=Math.max(r[0]-6,Math.min(s.x,r[0]+r[2]+6)), ty=Math.max(r[1]-6,Math.min(s.y,r[1]+r[3]+6));
      if(tx===s.x && ty===s.y){ tx=t.x; ty=r[1]+r[3]+6; }
      w.move(s,tx,ty,S.SETTLER_SPEED,dt); return;
    }
    if(!t.built){
      w.addBuildWork(t,S.BUILDER_RATE*dt*w.skill(s));
      s.timer+=dt; if(s.timer>=0.6){ s.timer=0; w.fx("hammer",{x:s.x,y:s.y-8,ttl:0.2}); }
    } else t.hp=Math.min(t.max_hp,t.hp+S.REPAIR_RATE*dt);
  }
}
Settler.nextId=1;
class Leader{
  constructor(x,y){ this.type="leader"; this.x=x; this.y=y; this.hp=S.LEADER_HP; this.max_hp=S.LEADER_HP;
    this.cooldown=0; this.gather_t=0; this.respawn=0; this.facing=0;
    this.level=1; this.xp=0; this.xp_you=0; this.xp_self=0; this.goal=null; this.think_t=0; this.resting=false; this.doing="Looking for something to do";
    this.name=S.HERO_NAME; this.title="King"; this.age=S.HERO_AGE; this.folk_id=0; this.spouse=null; this.wed_day=null; this.kids=0; this.last_birth=-99; this.reign=1; }   // the hero: levels, what he does on his own, his royal family
  get alive(){ return this.hp>0; }
}
class Enemy{
  constructor(kind,x,y,scale=1){
    const s=S.ENEMIES[kind];
    this.type="enemy"; this.kind=kind; this.x=x; this.y=y;
    this.max_hp=Math.floor(s.hp*scale); this.hp=this.max_hp; this.damage=s.damage*scale;
    this.speed=s.speed; this.radius=s.radius; this.cooldown=rnd(); this.target=null; this.retarget=0;
    this.camp=null; this.role="raid"; this.post=0;   // raid: attacks the town | guard: defends its camp
  }
  get alive(){ return this.hp>0; }
}

