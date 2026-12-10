// ---- neighbouring communities and the crown (from camelot/trade.py)
// Each neighbour pays more for what it lacks. Selling floods its market a little, buying drains it;
// demand recovers each dawn. Trade improves relations, which improve prices. Caravans visit by day;
// a finished Market lets you trade with every neighbour any time.
class Community{
  constructor(name,angle){
    this.name=name; this.angle=angle; this.size=20+Math.floor(rnd()*51); this.relation=25+Math.floor(rnd()*26);
    this.home={}; for(const g of S.TRADE_GOODS) this.home[g]=Math.round(uniform(0.6,1.5)*100)/100;
    this.demand={...this.home}; this.traded=0; this.last_trade=0; this.contract=null;
    this.cap={}; for(const g of S.TRADE_GOODS) this.cap[g]=Math.max(S.TRADE_LOT,Math.floor(this.size*S.STOCK_PER_SIZE*(1.7-this.home[g])));   // the shelf: more of what they have plenty of
    this.stock={...this.cap};
  }
  standing(){ let n=S.STANDINGS[0][1]; for(const [lo,nm] of S.STANDINGS) if(this.relation>=lo) n=nm; return n; }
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
    const crowns=Math.max(1,Math.round(c.sellPrice(g)*n)); w.res[g]-=n; w.res.crowns+=crowns; c.stock[g]=Math.min(c.cap[g]*2,c.stock[g]+n); c.demand[g]*=1-S.SATURATION;
    this.done(c,crowns,`sold ${n} ${g} to ${c.name} for ${crowns} crowns`); return null;
  }
  buy(c,g){
    const w=this.w; if(!this.partners().includes(c)) return "No one to trade with";
    const crowns=c.lotBuy(g); if(c.stock[g]<S.TRADE_LOT) return `${c.name} has no ${g} to spare`; if(w.res.crowns<crowns) return "Not enough crowns";
    w.res.crowns-=crowns; w.res[g]+=S.TRADE_LOT; c.stock[g]-=S.TRADE_LOT; c.demand[g]*=1+S.SATURATION;
    this.done(c,crowns,`bought ${S.TRADE_LOT} ${g} from ${c.name} for ${crowns} crowns`); return null;
  }
  // standing orders: a neighbour asks for goods by a day; crowns, warmer relations when filled
  contractError(c){ const k=c.contract; if(!k) return "No order"; if(!this.partners().includes(c)) return "No one to trade with"; if(this.w.res[k.good]<k.qty) return `Needs ${k.qty} ${k.good}`; return null; }
  fill(c){
    const e=this.contractError(c); if(e) return e; const w=this.w, k=c.contract;
    w.res[k.good]-=k.qty; w.res.crowns+=k.reward; c.relation=Math.min(100,c.relation+S.CONTRACT_REL); c.last_trade=w.day; c.contract=null;
    c.stock[k.good]=Math.min(c.cap[k.good]*2,c.stock[k.good]+k.qty); w.stats.orders=(w.stats.orders||0)+1;
    w.say(`${c.name}'s order is filled: +${k.reward} crowns.`,"good"); this.ledger.push([w.time,`filled ${c.name}'s order of ${k.qty} ${k.good} for ${k.reward} crowns`]); return null;
  }
  newContract(c){
    const w=this.w, goods=S.CONTRACT_GOODS.filter(g=>c.home[g]>=1.0), pool=goods.length?goods:S.CONTRACT_GOODS, g=pool[Math.floor(rnd()*pool.length)];
    let qty=Math.max(10,Math.round(c.size*uniform(0.3,0.7)/5)*5); if(S.BASE_PRICE[g]>=8) qty=Math.max(5,Math.floor(qty/4));
    const reward=Math.max(10,Math.round(S.BASE_PRICE[g]*qty*uniform(S.CONTRACT_MARGIN[0],S.CONTRACT_MARGIN[1])*c.priceFactor()));
    c.contract={good:g,qty,reward,due:w.day+S.CONTRACT_DAYS}; w.say(`${c.name} wants ${qty} ${g} within ${S.CONTRACT_DAYS} days for ${reward} crowns.`,"info");
  }
  done(c,crowns,text){ c.traded+=crowns; c.last_trade=this.w.day; c.relation=Math.min(100,c.relation+1); this.ledger.push([this.w.time,text]); if(this.ledger.length>60) this.ledger.shift(); }
  dawn(){
    const w=this.w;
    for(const c of this.communities){
      for(const g of S.TRADE_GOODS){ c.demand[g]+=(c.home[g]-c.demand[g])*S.DEMAND_RECOVERY; if(c.stock[g]<c.cap[g]) c.stock[g]+=Math.round((c.cap[g]-c.stock[g])*S.STOCK_REFILL); }
      if(w.day-c.last_trade>S.NEGLECT_DAYS && c.relation>S.NEGLECT_FLOOR) c.relation-=S.NEGLECT_LOSS;   // friends you ignore drift away
      const k=c.contract;
      if(k && w.day>k.due){ c.contract=null; c.relation=Math.max(0,c.relation-Math.floor(S.CONTRACT_REL/2)); w.say(`${c.name}'s order for ${k.qty} ${k.good} lapsed.`,"bad"); }
      else if(!k && w.tier>=1 && rnd()<S.CONTRACT_CHANCE) this.newContract(c);
    }
    const warmth=this.communities.reduce((a,c)=>a+c.relation,0)/(100*this.communities.length), chance=Math.min(0.95,S.CARAVAN_CHANCE+0.3*warmth);   // warm neighbours visit more
    this.caravan_at=(w.day>=2 && rnd()<chance)?uniform(10,S.DAY_LEN*0.5):null;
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
    if(cv.state==="arriving"){ const sx=h.x+Math.cos(a)*(h.w/2+50), sy=h.y+Math.sin(a)*(h.h/2+50);
      if(w.move(cv,sx,sy,70,dt)){ cv.state="trading"; const c=cv.community;
        const n=Math.min(c.relation>=S.ALLIED_RELATION?2:(c.relation>=S.TRADER_RELATION?1:0),Math.max(0,w.housing-w.pop));
        for(let i=0;i<n;i++) w.addSettler(sx,sy);   // friends send people to settle
        if(n) w.say(`${c.name} (${c.standing()}) sends ${n} settler${n>1?"s":""} with the caravan.`,"good"); } }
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
