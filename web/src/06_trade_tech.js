// ---- neighbouring communities and the crown (from camelot/trade.py)
// Each neighbour pays more for what it lacks. Selling floods its market a little, buying drains it;
// demand recovers each dawn. Trade improves relations, which improve prices. Caravans visit by day;
// a finished Market lets you trade with every neighbour any time.
class Community{
  constructor(name,angle){
    this.name=name; this.angle=angle; this.size=20+Math.floor(rnd()*51); this.relation=25+Math.floor(rnd()*26);
    this.home={}; for(const g of S.TRADE_GOODS) this.home[g]=Math.round(uniform(0.6,1.5)*100)/100;
    this.demand={...this.home}; this.traded=0;
  }
  priceFactor(){ return 0.9+0.2*this.relation/100; }
  merchants(){ return this.world?this.world.merchant_mult:0; }
  sellPrice(g){ return S.BASE_PRICE[g]*this.demand[g]*this.priceFactor()*(1+this.merchants()); }
  buyPrice(g){ return S.BASE_PRICE[g]*this.demand[g]*S.BUY_MARKUP*(2-this.priceFactor())*(1-this.merchants()); }
  lotSell(g){ return Math.max(1,Math.round(this.sellPrice(g)*S.TRADE_LOT)); }
  lotBuy(g){ return Math.max(1,Math.round(this.buyPrice(g)*S.TRADE_LOT)); }
}
class Trade{
  constructor(world){
    this.w=world; const names=shuffle([...S.NEIGHBOUR_NAMES]), base=rnd()*TAU;
    this.communities=[]; for(let i=0;i<S.NEIGHBOUR_COUNT;i++) this.communities.push(new Community(names[i],base+i*TAU/S.NEIGHBOUR_COUNT+uniform(-0.4,0.4)));
    for(const c of this.communities) c.world=world;
    this.caravan=null; this.caravan_at=null; this.ledger=[];
  }
  get has_market(){ return this.w.count("market")>0; }
  partners(){ if(this.has_market) return [...this.communities]; if(this.caravan && this.caravan.state==="trading") return [this.caravan.community]; return []; }
  sell(c,g){
    const w=this.w; if(!this.partners().includes(c)) return "No one to trade with";
    const n=Math.min(S.TRADE_LOT,Math.floor(w.res[g])); if(n<=0) return `No ${g} to sell`;
    const crowns=Math.max(1,Math.round(c.sellPrice(g)*n)); w.res[g]-=n; w.res.crowns+=crowns; c.demand[g]*=1-S.SATURATION;
    this.done(c,crowns,`sold ${n} ${g} to ${c.name} for ${crowns} crowns`); return null;
  }
  buy(c,g){
    const w=this.w; if(!this.partners().includes(c)) return "No one to trade with";
    const crowns=c.lotBuy(g); if(w.res.crowns<crowns) return "Not enough crowns";
    w.res.crowns-=crowns; w.res[g]+=S.TRADE_LOT; c.demand[g]*=1+S.SATURATION;
    this.done(c,crowns,`bought ${S.TRADE_LOT} ${g} from ${c.name} for ${crowns} crowns`); return null;
  }
  done(c,crowns,text){ c.traded+=crowns; c.relation=Math.min(100,c.relation+1); this.ledger.push([this.w.time,text]); if(this.ledger.length>60) this.ledger.shift(); }
  dawn(){
    for(const c of this.communities) for(const g of S.TRADE_GOODS) c.demand[g]+=(c.home[g]-c.demand[g])*S.DEMAND_RECOVERY;
    const w=this.w; this.caravan_at=(w.day>=2 && rnd()<S.CARAVAN_CHANCE)?uniform(10,S.DAY_LEN*0.5):null;
  }
  update(dt){
    const w=this.w;
    if(this.caravan_at!==null && w.phase==="day" && w.phase_t>=this.caravan_at){
      this.caravan_at=null; const c=this.communities[Math.floor(rnd()*this.communities.length)], r=w.radius+300;
      this.caravan={type:"caravan",community:c,x:Math.max(30,Math.min(S.WORLD_W-30,w.hall.x+Math.cos(c.angle)*r)),y:Math.max(30,Math.min(S.WORLD_H-30,w.hall.y+Math.sin(c.angle)*r)),stay:S.CARAVAN_STAY,state:"arriving"};
      w.say(`A caravan from ${c.name} is on its way. Trade with crowns (T).`,"good");
    }
    const cv=this.caravan; if(!cv) return;
    const h=w.hall, a=cv.community.angle;
    if(cv.state==="arriving"){ if(w.move(cv,h.x+Math.cos(a)*(h.w/2+50),h.y+Math.sin(a)*(h.h/2+50),70,dt)) cv.state="trading"; }
    else if(cv.state==="trading"){ cv.stay-=dt; if(cv.stay<=0 || w.phase==="night" || w.nearestEnemy(cv.x,cv.y,200)){ cv.state="leaving"; w.say(`The ${cv.community.name} caravan moves on.`,"info"); } }
    else if(w.move(cv,h.x+Math.cos(a)*1600,h.y+Math.sin(a)*1600,90,dt) || cv.x<0||cv.y<0||cv.x>S.WORLD_W||cv.y>S.WORLD_H) this.caravan=null;
  }
}
// ---- tech tree: one research at a time, paid up front, finished by game time
class Tech{
  constructor(world){ this.w=world; this.done=new Set(); this.current=null; this.t=0; }
  has(id){ return this.done.has(id); }
  error(id){
    const t=S.TECHS[id], w=this.w;
    if(this.done.has(id)) return "Already known";
    if(this.current===id) return "Being researched";
    if(this.current) return "Already researching "+S.TECHS[this.current].name;
    if(t.tier>w.tier) return "Needs "+S.TIERS[t.tier].name;
    const miss=t.req.filter(r=>!this.done.has(r)); if(miss.length) return "Needs "+miss.map(r=>S.TECHS[r].name).join(" and ");
    if(!w.canAfford(t.cost)) return "Not enough resources";
    return null;
  }
  start(id){ const e=this.error(id); if(e) return e; this.w.pay(S.TECHS[id].cost); this.current=id; this.t=0; this.w.say(`Your people begin work on ${S.TECHS[id].name}.`,"info"); return null; }
  cancel(){ if(!this.current) return; const t=S.TECHS[this.current]; for(const [k,v] of Object.entries(t.cost)) this.w.res[k]+=v; this.w.say(`${t.name} abandoned (refunded).`,"info"); this.current=null; this.t=0; }
  get frac(){ return this.current?Math.min(1,this.t/S.TECHS[this.current].time):0; }
  update(dt){
    if(!this.current) return;
    this.t+=dt*this.w.research_mult;
    if(this.t>=S.TECHS[this.current].time){ const id=this.current; this.current=null; this.t=0; this.done.add(id); this.w.onTech(id); this.w.say(`Research complete: ${S.TECHS[id].name}!`,"good"); }
  }
}
