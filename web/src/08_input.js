// ============================================================ rendering and input (from main.py)
const PANEL_X=S.SCREEN_W-S.SIDE_PANEL, VIEW_W=PANEL_X, VIEW_H=S.SCREEN_H-S.TOP_BAR-S.BOTTOM_BAR;
const COL={grass:[74,110,62],grass2:[68,103,57],ui:[30,28,34],ui2:[46,42,52],text:[235,230,215],dim:[160,155,145],good:[120,210,120],bad:[230,100,90],gold:[240,205,80]};
const RES_COL={wood:[170,120,70],stone:[170,170,185],food:[220,190,80],gold:[240,205,80],clay:[190,120,85],iron:[150,160,175],herbs:[110,180,90],
  planks:[200,160,100],bricks:[180,80,60],tools:[150,160,175],wool:[235,235,220],cloth:[170,140,210],ale:[200,150,50],crowns:[200,215,235],weapons:[200,205,215],bows:[160,120,70],armor:[120,130,150]};
const RES_OPEN={clay:1,iron:2};   // tier before these show in the top bar (unless you hold some)
const JOB_LABEL={woodcutter:"Woodcutters",builder:"Builders",mason:"Masons",miner:"Miners",sawyer:"Sawyers",shepherd:"Shepherds",brickmaker:"Brickmakers",weaver:"Weavers",brewer:"Brewers",toolmaker:"Toolmakers",bowyer:"Bowyers",bladesmith:"Bladesmiths",armorer:"Armorers",farmer:"Farmers",guard:"Guards",
  hunter:"Hunters",scout:"Scouts",baker:"Bakers",innkeeper:"Innkeepers",merchant:"Merchants",scholar:"Scholars",smith:"Smiths",archer:"Archers",healer:"Healers"};
const JOB_TIP={woodcutter:"Cut trees for wood",builder:"Build sites, repair damage, else cut wood",
  mason:"Quarry rocks for stone (and clay pits, from Township)",
  miner:"Dig iron (and gold veins, from Town). Needs a Mine (3 each)",
  sawyer:"Saw 3 wood into 2 planks. Needs a Sawmill (2 each)", shepherd:"Keep sheep for wool. Needs a Pasture (2 each)",
  brickmaker:"Fire 2 clay and 1 wood into 2 bricks. Needs a Brickworks (2 each)", weaver:"Weave 2 wool into 1 cloth. Needs a Weavery (2 each)",
  brewer:"Brew 3 food into 2 ale, only with food to spare. Needs a Brewery (2 each)", toolmaker:"Make tools from 1 iron and 1 plank. Needs a Workshop (2 each)",
  bowyer:"Make bows for archers from 2 planks and 1 wool. Needs a Fletcher (2 each)", bladesmith:"Forge weapons for guards from 2 iron and 1 plank. Needs a Weaponsmith (2 each)",
  armorer:"Make armor for guards and archers from 2 iron and 1 cloth. Needs an Armorsmith (2 each)",farmer:"Work farms (2 each), else pick berries",
  hunter:"Hunt past the border for food. Needs a Hunting Lodge (2 each)",
  baker:"Bake bread: each cuts the food eaten at dawn by 8%. Needs a Bakery (2 each)",
  innkeeper:"Run the tavern: +2 cozy, and breaks there cheer people more. Needs a Tavern (1 each)",
  merchant:"Haggle: 5% better trade prices and +2 gold at dawn. Needs a Market (1 each)",
  scholar:"Study: research 30% faster each. Needs a School (2 each)",
  scout:"Explore the wilds and bring home supplies and lost people. Needs a Scout Camp (2 each)",
  smith:"+15% damage to guards, archers, towers. Needs a Forge (2 each)",
  guard:"Fight raiders up close",archer:"Shoot raiders from range. Needs an Archery Range (3 each)",
  healer:"Mend wounded settlers and you. Needs a Chapel (2 each)"};
const SPEEDS=[1,2,4,8];
const ZOOM_MIN=0.5, ZOOM_MAX=2;
const viewW=()=>VIEW_W/G.zoom, viewH=()=>VIEW_H/G.zoom;   // how much world the view shows at this zoom
function setZoom(z){ const ow=viewW(), oh=viewH(); G.zoom=Math.max(ZOOM_MIN,Math.min(ZOOM_MAX,z)); G.cam[0]+=(ow-viewW())/2; G.cam[1]+=(oh-viewH())/2; }
function setSpeed(i){ G.speed_i=i; G.paused=false; }
// draw in world space: toScreen() coords are scaled about the top-left of the view
function zoomed(fn){ ctx.save(); ctx.translate(0,S.TOP_BAR); ctx.scale(G.zoom,G.zoom); ctx.translate(0,-S.TOP_BAR); fn(); ctx.restore(); }
const FONT="'DejaVu Sans',Arial,sans-serif";
const F={f:`15px ${FONT}`,fs:`12px ${FONT}`,fb:`bold 22px ${FONT}`,fh:`bold 44px ${FONT}`};
const rgb=(c,a)=>a==null?`rgb(${c[0]},${c[1]},${c[2]})`:`rgba(${c[0]},${c[1]},${c[2]},${a})`;
const BKEYS=Object.keys(S.BUILDINGS);   // build bar order
// the Build menu: buildings sorted into groups, opened from the Build button at the bottom
const BUILD_GROUPS=[["Homes & town",["hut","tavern","market","school","chapel","garden","well","statue","palace"]],
  ["Food",["farm","lodge","bakery","pasture","brewery"]],
  ["Industry",["storehouse","mine","sawmill","brickworks","weavery","workshop","scoutcamp","outpost"]],
  ["Military",["palisade","stonewall","gate","moat","drawbridge","spikes","tower","belltower","catapult","barracks","range","forge","fletchery","weaponsmith","armorsmith"]]];
for(const k of BKEYS) if(!BUILD_GROUPS.some(g=>g[1].includes(k))) BUILD_GROUPS[2][1].push(k);   // anything new lands in Industry
const BMENU_W=600, BMENU_COLS=3, BMENU_BW=190, BMENU_BH=46;
function buildMenuRect(){ const n=Math.max(...BUILD_GROUPS.map(g=>g[1].length)), rows=Math.ceil(n/BMENU_COLS), h=44+rows*(BMENU_BH+6)+28;
  return [8,S.SCREEN_H-S.BOTTOM_BAR-h-4,BMENU_W,h]; }

const cv=document.getElementById("c"), ctx=cv.getContext("2d");
// sharp on high-resolution screens: the canvas holds more pixels than its size on the page (capped, for speed)
const DPR=Math.max(1,Math.min(window.devicePixelRatio||1,2,Math.sqrt(4.2e6/(S.SCREEN_W*S.SCREEN_H))));
cv.width=Math.round(S.SCREEN_W*DPR); cv.height=Math.round(S.SCREEN_H*DPR); cv.style.aspectRatio=`${S.SCREEN_W}/${S.SCREEN_H}`;
ctx.setTransform(DPR,0,0,DPR,0,0);
const keys=new Set();
const mouse={x:-1,y:-1,down:false};
const G={};
function newGame(){
  G.w=new World(); G.zoom=G.zoom||0.85; G.cam=[G.w.hall.x-viewW()/2, G.w.hall.y-viewH()/2];   // start a little zoomed out to see more of the land
  G.sel=null; G.person=null; G.hero=false; G.heroTab="about"; G.camp=null; G.follow=false; G.speed_i=0; G.paused=false; G.help=true; G.teching=false; G.msg=["",0]; G.painting=false; G.buttons=[]; G.tooltip="";
}
newGame();
const toScreen=(x,y)=>[Math.round(x-G.cam[0]), Math.round(y-G.cam[1]+S.TOP_BAR)];
const toWorld=(sx,sy)=>[sx/G.zoom+G.cam[0], (sy-S.TOP_BAR)/G.zoom+G.cam[1]];
const flash=t=>{ G.msg=[t,2.2]; };
const inView=(sx,sy)=>sx<PANEL_X && sy>=S.TOP_BAR && sy<S.SCREEN_H-S.BOTTOM_BAR;

function setMouse(ev){
  const r=cv.getBoundingClientRect();
  mouse.x=Math.floor((ev.clientX-r.left)*S.SCREEN_W/r.width);
  mouse.y=Math.floor((ev.clientY-r.top)*S.SCREEN_H/r.height);
}
function keyDown(k){
  const w=G.w;
  if(G.help){ G.help=false; return; }
  if(k==="escape"){ G.buildOpen=false; G.sel=null; G.trading=false; G.teching=false; G.pick=null; G.person=null; G.hero=false; G.camp=null; G.follow=false; G.econ=false; }
  else if(k==="k"){ G.teching=!G.teching; G.trading=false; }
  else if(k==="y" && G.pick && !G.teching){ flash(w.upgradeBuilding(G.pick)||`Upgraded to level ${G.pick.level}`); }
  else if(G.teching && k!=="escape" && k!=="p" && k!==" " && k!=="h") return;
  else if(k==="t"){ if(w.trade.partners().length) G.trading=!G.trading; else { G.trading=false; flash("No one to trade with: wait for a caravan or build a Market"); } }
  else if(k==="x") flash(w.leaderHome()||"You return to the hall");
  else if(k==="enter") toggleHero();
  else if(k==="p"||k===" ") G.paused=!G.paused;
  else if(k==="tab") G.speed_i=(G.speed_i+1)%SPEEDS.length;
  else if(k==="h") G.help=!G.help;
  else if(k==="u"){ const e=w.upgrade(); if(e) flash(e); }
  else if(k==="j"){ w.steward.auto_jobs=!w.steward.auto_jobs; flash("Auto jobs "+(w.steward.auto_jobs?"on":"off")); }
  else if(k==="g"){ w.steward.auto_build=!w.steward.auto_build; flash("Auto build "+(w.steward.auto_build?"on":"off")); }
  else if(k==="r" && w.state!=="playing") newGame();
  else if(k==="="||k==="+") setZoom(G.zoom*1.25);
  else if(k==="-"||k==="_") setZoom(G.zoom/1.25);
  else if(k==="e"){ G.econ=!G.econ; G.trading=false; }
  else { for(const b of BKEYS) if(S.BUILDINGS[b].key && S.BUILDINGS[b].key.toLowerCase()===k) G.sel=G.sel===b?null:b; }
}
window.addEventListener("keydown",ev=>{
  const k=ev.key.toLowerCase();
  if([" ","tab","arrowup","arrowdown","arrowleft","arrowright"].includes(k)) ev.preventDefault();
  if(!ev.repeat) keyDown(k);
  keys.add(k);
});
window.addEventListener("keyup",ev=>keys.delete(ev.key.toLowerCase()));
window.addEventListener("blur",()=>{keys.clear(); mouse.down=false;});
document.addEventListener("visibilitychange",()=>{ if(document.hidden && G.w && G.w.state==="playing" && !G.paused){ G.paused=true; flash("Paused while you were away"); } });
cv.addEventListener("contextmenu",ev=>ev.preventDefault());
cv.addEventListener("mousemove",setMouse);
cv.addEventListener("wheel",ev=>{ ev.preventDefault(); setZoom(G.zoom*Math.pow(1.12,-Math.sign(ev.deltaY))); },{passive:false});
cv.addEventListener("mouseleave",()=>{mouse.x=-1;mouse.y=-1;});
cv.addEventListener("mousedown",ev=>{
  cv.focus(); setMouse(ev); ev.preventDefault();
  const w=G.w, mx=mouse.x, my=mouse.y;
  if(G.help){ G.help=false; return; }
  if(w.state!=="playing" && ev.button===0){ newGame(); G.help=false; return; }
  if(ev.button===0){
    mouse.down=true;
    for(const [r,cb] of G.buttons) if(mx>=r[0]&&mx<r[0]+r[2]&&my>=r[1]&&my<r[1]+r[3]){ cb(); return; }
    if(G.teching) return;
    if(G.trading && mx>=TRADE_RECT[0]&&mx<TRADE_RECT[0]+TRADE_RECT[2]&&my>=TRADE_RECT[1]&&my<TRADE_RECT[1]+TRADE_RECT[3]) return;
    if(G.buildOpen){ const r=buildMenuRect(); if(mx>=r[0]&&mx<r[0]+r[2]&&my>=r[1]&&my<r[1]+r[3]) return; G.buildOpen=false; }   // a click outside closes it
    if(G.econ && mx>=ECON_RECT[0]&&mx<ECON_RECT[0]+ECON_RECT[2]&&my>=ECON_RECT[1]&&my<ECON_RECT[1]+ECON_RECT[3]) return;
    if(G.pick && mx>=8&&mx<298&&my>=S.TOP_BAR+22&&my<S.TOP_BAR+150) return;
    if(G.person && G.personRect){ const r=G.personRect; if(mx>=r[0]&&mx<r[0]+r[2]&&my>=r[1]&&my<r[1]+r[3]) return; }
    if(G.hero && G.heroRect){ const r=G.heroRect; if(mx>=r[0]&&mx<r[0]+r[2]&&my>=r[1]&&my<r[1]+r[3]) return; }
    if(G.camp && G.campRect){ const r=G.campRect; if(mx>=r[0]&&mx<r[0]+r[2]&&my>=r[1]&&my<r[1]+r[3]) return; }
    if(!G.sel && inView(mx,my)){
      G.camp=w.rivals.at(...toWorld(mx,my),14);
      if(G.camp){ G.person=null; G.pick=null; G.follow=false; G.hero=false; return; }
      const [wx,wy]=toWorld(mx,my), L=w.leader;
      if(L.alive && dist(wx,wy,L.x,L.y-8)<18/Math.sqrt(G.zoom)){ openHero(); return; }
      const s=settlerAt(wx,wy);
      if(s){ G.follow=G.follow&&G.person===s; G.person=s; G.pick=null; G.hero=false; return; }
      G.hero=false;
      const b=w.buildingAt(wx,wy); G.pick=b||null; if(b){ G.person=null; G.follow=false; return; } G.person=null; G.follow=false; }
    if(G.sel && inView(mx,my)){
      const err=w.build(G.sel,...toWorld(mx,my)); if(err) flash(err);
      G.painting=!!S.BUILDINGS[G.sel].wall;
    }
  } else if(ev.button===2){
    if(G.teching){ const c=w.tech.current; if(c){ const [x,y,bw,bh]=techBox(c); if(mx>=x&&mx<x+bw&&my>=y&&my<y+bh){ w.tech.cancel(); flash("Research cancelled (refunded)"); } } return; }
    if(G.sel) G.sel=null;
    else if(inView(mx,my)){ const b=w.buildingAt(...toWorld(mx,my)); if(b && b!==w.hall){ const site=!b.built; w.demolish(b); flash(site?"Site cancelled (full refund)":"Demolished (half refunded)"); } }
  }
});
window.addEventListener("mouseup",ev=>{ if(ev.button===0){ mouse.down=false; G.painting=false; } });

function update(dt){
  const k=x=>keys.has(x)?1:0;
  const mv=[k("d")-k("a")+k("arrowright")-k("arrowleft"), k("s")-k("w")+k("arrowdown")-k("arrowup")];
  const act=!(mv[0]||mv[1]);   // standing still next to a tree, rock, berry bush or site: work it
  if(G.painting && G.sel && mouse.down && inView(mouse.x,mouse.y)) G.w.build(G.sel,...toWorld(mouse.x,mouse.y));
  if(!G.paused && !G.help && !G.teching) for(let i=0;i<SPEEDS[G.speed_i];i++) G.w.update(dt,mv,act);
  if(G.w.alert){ if(G.speed_i>0){ G.speed_i=0; flash(G.w.alert+" Speed set to x1"); } G.w.alert=null; }
  const vw=viewW(), vh=viewH();
  if(G.w.hero_auto && !(G.follow&&G.person) && !G.watchHero){ G.cam[0]+=mv[0]*700/G.zoom*dt; G.cam[1]+=mv[1]*700/G.zoom*dt; }   // the hero runs himself: WASD looks around
  else { const L=(G.follow&&G.person)?G.person:G.w.leader, tx=L.x-vw/2, ty=L.y-vh/2;
    G.cam[0]+=(tx-G.cam[0])*Math.min(1,dt*6); G.cam[1]+=(ty-G.cam[1])*Math.min(1,dt*6); }
  G.cam[0]=Math.max(0,Math.min(S.WORLD_W-vw,G.cam[0])); G.cam[1]=Math.max(0,Math.min(S.WORLD_H-vh,G.cam[1]));
  G.msg[1]=Math.max(0,G.msg[1]-dt);
}

// ---- drawing helpers
const pc=v=>`${Math.round(v*100)}%`;
const HERO_ME_TEXT={dmg:v=>`+${pc(v)} damage`,hp:v=>`+${Math.round(v)} health`,work:v=>`+${pc(v)} work speed`,speed:v=>`+${pc(v)} speed`,regen:v=>`+${v.toFixed(1)} health/s`};
const HERO_TOWN_TEXT={fight:v=>`fighters +${pc(v)} dmg`,tower:v=>`towers +${pc(v)} dmg`,reach:v=>`towers +${Math.round(v)} range`,build:v=>`building +${pc(v)}`,
  gather:v=>`gathering +${pc(v)}`,farm:v=>`farms +${pc(v)}`,mood:v=>`+${Math.round(v)} mood for all`,arrive:v=>`arrivals +${pc(v)} faster`,gold:v=>`+${pc(v)} dawn gold`,
  xp:v=>`job xp +${pc(v)}`,heal:v=>`healing +${pc(v)}`,research:v=>`research +${pc(v)}`,trade:v=>`trade prices +${pc(v)}`};
function fitText(s,x,y,maxw,color=COL.text){   // small text, squeezed to fit when it runs long
  ctx.font=F.fs; const wd=ctx.measureText(s).width;
  return text(s,x,y,wd>maxw?`${Math.max(8,Math.floor(12*maxw/wd))}px ${FONT}`:F.fs,color);
}
function text(s,x,y,font=F.f,color=COL.text,center=false){
  ctx.font=font; ctx.fillStyle=rgb(color);
  ctx.textAlign=center?"center":"left"; ctx.textBaseline=center?"middle":"top";
  ctx.fillText(s,x,y);
  const w=ctx.measureText(s).width; return {right:center?x+w/2:x+w, w};
}
function rect(x,y,w,h,c){ ctx.fillStyle=typeof c==="string"?c:rgb(c); ctx.fillRect(x,y,w,h); }
function strokeRect(x,y,w,h,c,lw){ ctx.strokeStyle=rgb(c); ctx.lineWidth=lw; ctx.strokeRect(x+lw/2,y+lw/2,w-lw,h-lw); }
function circle(x,y,r,c,lw=0){ ctx.beginPath(); ctx.arc(x,y,Math.max(0,r),0,TAU); if(lw){ctx.strokeStyle=rgb(c);ctx.lineWidth=lw;ctx.stroke();} else {ctx.fillStyle=rgb(c);ctx.fill();} }
function line(x1,y1,x2,y2,c,lw){ ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.strokeStyle=rgb(c); ctx.lineWidth=lw; ctx.stroke(); }
function poly(pts,c){ ctx.beginPath(); ctx.moveTo(...pts[0]); for(const p of pts.slice(1)) ctx.lineTo(...p); ctx.closePath(); ctx.fillStyle=rgb(c); ctx.fill(); }
function bar(x,y,wd,frac,c){ rect(x-1,y-1,wd+2,5,[20,20,20]); rect(x,y,Math.floor(wd*Math.max(0,Math.min(1,frac))),3,c); }
function rrect(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function button(r,label,cb,enabled=true,tip="",selected=false,font=F.f){
  const hover=mouse.x>=r[0]&&mouse.x<r[0]+r[2]&&mouse.y>=r[1]&&mouse.y<r[1]+r[3];
  const col=selected?[80,110,80]:(hover&&enabled?[70,66,80]:COL.ui2);
  rrect(r[0],r[1],r[2],r[3],4); ctx.fillStyle=rgb(col); ctx.fill();
  rrect(r[0]+0.5,r[1]+0.5,r[2]-1,r[3]-1,4); ctx.strokeStyle=rgb(enabled?[110,105,120]:[60,58,66]); ctx.lineWidth=1; ctx.stroke();
  if(label) text(label,r[0]+r[2]/2,r[1]+r[3]/2,font,enabled?COL.text:COL.dim,true);
  G.buttons.push([r,enabled?cb:()=>{}]);
  if(hover&&tip) G.tooltip=tip;
}
const costStr=c=>Object.entries(c).map(([k,v])=>`${v} ${k}`).join("  ")||"free";

