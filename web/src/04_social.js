// ---- personality and relationships (from camelot/social.py)
// Background only: traits, liked/disliked job, quirk, mood, memories and a bond with each settler met.
// Bonds drift as people meet and become friendships, rivalries and partnerships; deaths cause grief.
// Only gameplay hook so far: in a famine the unhappiest leave first.
const BOND_RANK={acquaintance:0,rival:0,friend:1,"close friend":2,partner:2};
class Bond{
  constructor(kin=false){ this.affinity=0; this.kin=kin; this.partner=false; this.met=0; this.label="acquaintance"; }
  get status(){ return this.label; }
  // a bond has to fall 10 points past a line before it is lost (no flicker)
  relabel(){
    const a=this.affinity, cur=this.label; let nw;
    if(this.partner) nw="partner";
    else if(a<=S.RIVAL_AT || (cur==="rival" && a<=S.RIVAL_AT+10)) nw="rival";
    else { nw="acquaintance";
      for(const [name,at] of [["close friend",S.CLOSE_FRIEND_AT],["friend",S.FRIEND_AT]]){
        const held=BOND_RANK[cur]>=BOND_RANK[name];
        if(a>=at || (held && a>=at-10)){ nw=name; break; } } }
    return this.label=nw;
  }
}
const TRAIT_WORDS={bravery:["brave","timid"],diligence:["hard-working","lazy"],sociability:["outgoing","shy"],temper:["hot-headed","calm"],loyalty:["loyal","fickle"],curiosity:["curious","set in their ways"]};
class Mind{
  constructor(family){
    this.traits={}; for(const t of S.TRAITS) this.traits[t]=Math.round(rnd()*100)/100;
    const jobs=[...S.JOBS]; this.likes=jobs.splice(Math.floor(rnd()*jobs.length),1)[0]; this.dislikes=jobs[Math.floor(rnd()*jobs.length)];
    this.quirk=S.QUIRKS[Math.floor(rnd()*S.QUIRKS.length)]; this.family=family;
    this.bonds=new Map(); this.memories=[]; this.grief=0; this.mood=50;
  }
  remember(t,text){ this.memories.push([t,text]); if(this.memories.length>S.MEMORY_LEN) this.memories.shift(); }
  describe(){
    const hi=S.TRAITS.filter(t=>this.traits[t]>=0.75).map(t=>TRAIT_WORDS[t][0]), lo=S.TRAITS.filter(t=>this.traits[t]<=0.2).map(t=>TRAIT_WORDS[t][1]);
    return [...hi,...lo].slice(0,3).concat([this.quirk]).join(", ");
  }
}
class Society{
  constructor(world){ this.w=world; this.t=0; this.next_family=1; this.log=[]; }
  note(text){ this.log.push([this.w.time,text]); if(this.log.length>60) this.log.shift(); }
  onJoin(s,kin=false){
    const w=this.w, others=w.settlers.filter(o=>o!==s);
    const kinOf=(others.length && (kin||rnd()<S.KIN_CHANCE))?others[Math.floor(rnd()*others.length)]:null;
    const family=kinOf?kinOf.mind.family:this.next_family++;
    s.mind=new Mind(family);
    if(kinOf){
      for(const o of others) if(o.mind.family===family){ const bd=this.bond(s,o,true); bd.affinity=50; bd.relabel(); }
      s.mind.remember(w.time,`came to join ${kinOf.name}`); this.note(`${s.name} arrives, kin of ${kinOf.name}`);
    }
    return kinOf;
  }
  onBirth(s,a,b,other=null){   // a baby of partners a and b: their family, a blend of their natures, close to its kin (royal: a=b=consort, other=the ruler)
    const w=this.w; s.mind=new Mind(a.mind.family);
    for(const t of S.TRAITS) s.mind.traits[t]=Math.round(Math.max(0,Math.min(1,(a.mind.traits[t]+b.mind.traits[t])/2+uniform(-0.2,0.2)))*100)/100;
    const fams=new Set([a.mind.family,b.mind.family]);
    for(const o of w.settlers) if(o!==s && fams.has(o.mind.family)){ const bd=this.bond(s,o,true); bd.affinity=(o===a||o===b)?70:55; bd.relabel(); }
    const bname=other||b.name;
    s.mind.remember(w.time,`born to ${a.name} and ${bname}`);
    for(const [p,q] of (other?[[a,bname]]:[[a,b.name],[b,a.name]])){ p.mind.remember(w.time,`had a baby, ${s.name}, with ${q}`); p.mind.grief=Math.max(0,p.mind.grief-20); }
    this.note(`${s.name} born to ${a.name} and ${bname}`);
  }
  bond(a,b,kin=false){ let bd=a.mind.bonds.get(b.id); if(!bd){ bd=new Bond(kin); a.mind.bonds.set(b.id,bd); b.mind.bonds.set(a.id,bd); } return bd; }
  onLeave(s,died=false){
    const w=this.w;
    for(const o of w.settlers){ if(o===s) continue;
      const bd=o.mind.bonds.get(s.id); if(!bd) continue; o.mind.bonds.delete(s.id);
      if(died && (bd.kin||bd.partner||bd.affinity>=S.FRIEND_AT)){ o.mind.grief+=bd.partner?60:(bd.kin?40:25+bd.affinity*0.2); o.mind.remember(w.time,`lost ${s.name}`); }
      else if(bd.partner){ o.mind.remember(w.time,`${s.name} left`); o.mind.grief+=20; }
    }
    if(died) this.note(`${s.name} is mourned`);
  }
  // -1..1: similar people with matching jobs get on; two tempers clash
  compatibility(a,b){
    const ta=a.mind.traits, tb=b.mind.traits; let diff=0; for(const t of S.TRAITS) diff+=Math.abs(ta[t]-tb[t]); diff/=S.TRAITS.length;
    let c=1-3*diff; if(a.job===b.job && a.job!=="idle") c+=0.25; if(ta.temper>0.75 && tb.temper>0.75) c-=0.5;
    c+=0.3*(ta.sociability+tb.sociability-1); return Math.max(-1,Math.min(1,c));
  }
  computeMood(s){
    const w=this.w, m=s.mind; let mood=50;
    mood+=w.res.food>=w.upkeep?10:-15; if(s.home && w.crowded(s.home)) mood-=S.CROWD_MOOD; mood+=s.cheer||0; mood+=w.hbv("town","mood"); if(w.has("festivals")) mood+=8; mood+=w.cozy_spec.mood;
    mood+=s.job===m.likes?10:(s.job===m.dislikes?-10:0);
    let nf=0,nr=0,partner=false; for(const b of m.bonds.values()){ if(b.affinity>=S.FRIEND_AT) nf++; if(b.affinity<=S.RIVAL_AT) nr++; if(b.partner) partner=true; }
    mood+=Math.min(20,5*nf)-5*nr+(partner?10:0)-m.grief*0.5;
    if(s.royal) mood+=S.ROYAL_MOOD; if(w.palace && w.settlers.some(o=>o.royal)) mood+=S.PALACE_MOOD;
    if(w.phase==="night" && w.raid_info) mood-=10*(1-m.traits.bravery);
    return Math.max(0,Math.min(100,mood));
  }
  update(dt){
    const w=this.w;
    for(const s of w.settlers) s.mind.grief=Math.max(0,s.mind.grief-S.GRIEF_DECAY*dt);
    this.t-=dt; if(this.t>0) return; this.t=S.SOCIAL_TICK;
    const people=w.settlers.filter(s=>!s.indoors);
    for(let i=0;i<people.length;i++) for(let j=i+1;j<people.length;j++){
      const a=people[i], b=people[j];
      if(Math.abs(a.x-b.x)>S.SOCIAL_RANGE || Math.abs(a.y-b.y)>S.SOCIAL_RANGE) continue;
      if(rnd()<0.25+0.5*(a.mind.traits.sociability+b.mind.traits.sociability)/2) this.interact(a,b);
    }
    for(const s of w.settlers) s.mind.mood=this.computeMood(s);
  }
  courting(a,b){   // single grown-ups close in age take a shine to each other faster
    if(a.child||b.child||a.age>=S.FERTILE_AGE||b.age>=S.FERTILE_AGE||Math.abs(a.age-b.age)>12) return false;
    const single=m=>![...m.bonds.values()].some(x=>x.partner); return single(a.mind)&&single(b.mind);
  }
  interact(a,b){
    const w=this.w, bd=this.bond(a,b), before=bd.status; bd.met++;
    let delta=3*this.compatibility(a,b)+uniform(-1.5,1.5); if(bd.kin) delta+=0.5; else if(this.courting(a,b)) delta+=S.COURTING;
    if(rnd()<0.04*(a.mind.traits.temper+b.mind.traits.temper)) delta-=8;   // a quarrel
    bd.affinity=Math.max(-100,Math.min(100,bd.affinity+delta));
    const hasPartner=m=>[...m.bonds.values()].some(x=>x.partner);
    const wedded=o=>o.royal==="consort"||o.royal==="dowager";
    if(bd.affinity>=S.PARTNER_AT && !bd.kin && !bd.partner && !a.child && !b.child && !wedded(a) && !wedded(b) && !hasPartner(a.mind) && !hasPartner(b.mind)) bd.partner=true;
    else if(bd.partner && bd.affinity<S.FRIEND_AT) bd.partner=false;
    const after=bd.relabel();
    if(after!==before){
      const text={partner:"became partners with","close friend":"became close friends with",friend:"became friends with",rival:"became rivals with",acquaintance:"drifted apart from"}[after];
      a.mind.remember(w.time,`${text} ${b.name}`); b.mind.remember(w.time,`${text} ${a.name}`); this.note(`${a.name} ${text} ${b.name}`);
    }
  }
}
