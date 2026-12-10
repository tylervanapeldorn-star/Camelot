const JOB_NAME={idle:"Idle",woodcutter:"Woodcutter",builder:"Builder",mason:"Mason",miner:"Miner",sawyer:"Sawyer",shepherd:"Shepherd",brickmaker:"Brickmaker",weaver:"Weaver",brewer:"Brewer",toolmaker:"Toolmaker",bowyer:"Bowyer",bladesmith:"Bladesmith",armorer:"Armorer",farmer:"Farmer",guard:"Guard",hunter:"Hunter",smith:"Smith",archer:"Archer",healer:"Healer",scout:"Scout",baker:"Baker",innkeeper:"Innkeeper",merchant:"Merchant",scholar:"Scholar",child:"Child"};
function describe(o){
  const w=G.w, hp=x=>`${Math.ceil(x.hp)}/${Math.ceil(x.max_hp)} hp`;
  if(o instanceof Camp) return `${capFirst(o.name)}: ${o.title.toLowerCase()} (${hp(o)}). ${w.rivals.guardsOf(o).length} defenders. Click to attack it`;
  if(o instanceof Enemy && o.role==="folk") return `Worker of ${o.camp.name} (${hp(o)}), `+(o.task?"building":o.carry?`carrying ${o.carry} ${o.carry_res} home`:o.want?`gathering ${o.want}`:"resting");
  if(o instanceof Enemy && o.camp) return `${S.ENEMIES[o.kind].name} of ${o.camp.name} (${hp(o)})`+(o.role==="guard"?", defending its camp":"");
  if(o instanceof Settler){
    let f=0; for(const b of o.mind.bonds.values()) if(b.affinity>=S.FRIEND_AT) f++;
    const other=Object.entries(o.skills).filter(([j,k])=>j!==o.job&&(k[0]>1||k[1])).sort((a,b)=>(b[1][1]*10+b[1][0])-(a[1][1]*10+a[1][0])).slice(0,2);
    return `${o.name}, ${JOB_NAME[o.job]}`+(o.child?"":o.job!=="idle"?` ${skillStr(o.skills[o.job])}`:"")+`, age ${Math.floor(o.age)}`+(other.length?` (also ${other.map(([j,k])=>JOB_NAME[j].toLowerCase()+" "+k[0]+(k[1]?"★".repeat(k[1]):"")).join(", ")})`:"")+`, ${hp(o)}`+(o.carry?`, carrying ${o.carry} ${o.carry_res}`:"")+` · ${o.mind.describe()}`+(f?` · ${f} friend${f>1?"s":""}`:"")+(o.home?` · lives in ${o.home===w.hall?"the hall":"a hut"}`+(w.crowded(o.home)?" (crowded)":""):"");
  }
  if(o instanceof Enemy) return `${S.ENEMIES[o.kind].name}, ${hp(o)}`;
  if(o instanceof Leader) return `You, the leader, ${hp(o)}`;
  if(o instanceof Building){
    if(o===w.hall) return `${S.TIERS[w.tier].name} hall, ${hp(o)}. Lose it and it's over`;
    const s=S.BUILDINGS[o.kind];
    if(!o.built) return `${s.name} (being built, ${Math.floor(o.build_frac*100)}%), ${hp(o)}. Builders will finish it. Right-click to cancel`;
    return `${s.name} (level ${o.level}), ${hp(o)}. ${s.desc}`+(o.kind==="farm"?` (${o.workers.length}/${w.slots("farm")} farmers)`:o.kind==="lodge"?` (${o.workers.length}/2 hunters)`:o.kind==="forge"?` (${o.workers.length}/2 smiths, damage x${w.arms_bonus.toFixed(2)})`:"")+". Click for upgrades, right-click to remove";
  }
  if(o instanceof Find){
    const sp=S.FINDS[o.kind], what=[...Object.keys(sp.supplies), ...(sp.people[1]?["people who may join you"]:[])].join(", ");
    return `${sp.name.charAt(0).toUpperCase()+sp.name.slice(1)}: ${what}. `+(o.claimed?`Scout ${o.claimed.name} is on the way`:"A scout will fetch it, or walk up to it yourself");
  }
  if(o instanceof Node){
    if(o.kind==="berry") return o.amount>0?`Berry bush, ${o.amount} food left`:`Berry bush, regrowing (${Math.ceil(o.regrow)}s)`;
    const sp=S.NODE_SPECS[o.kind];
    if(sp.name){ const lock=w.nodeOpen(o)?"":`. Needs ${S.TIERS[sp.tier].name} to harvest`;
      const who={herbs:"Healers pick them (or you)",clay:"Masons dig it (or you)",iron:"Miners dig it (or you)",goldvein:"Miners dig it (or you)"}[o.kind];
      return (o.amount>0||!sp.regrow)?`${sp.name}, ${o.amount} ${o.resource} left${lock||". "+who}`:`${sp.name}, regrowing (${Math.ceil(o.regrow)}s)`; }
    return `${o.kind==="tree"?"Tree":"Rock"}, ${o.amount} ${o.resource} left`;
  }
  return "";
}
function minimap(){
  const w=G.w, mw=170, mh=MINI_H, x0=8, y0=S.SCREEN_H-S.BOTTOM_BAR-mh-8, kx=mw/S.WORLD_W, ky=mh/S.WORLD_H;
  ctx.fillStyle="rgba(20,18,24,.8)"; ctx.fillRect(x0-3,y0-3,mw+6,mh+6);
  ctx.drawImage(R.mini,x0,y0);
  ctx.beginPath(); ctx.arc(x0+w.hall.x*kx,y0+w.hall.y*ky,w.radius*kx,0,TAU); ctx.strokeStyle="rgba(240,230,170,.6)"; ctx.lineWidth=1; ctx.stroke();
  for(const b of w.outposts()){ ctx.beginPath(); ctx.arc(x0+b.x*kx,y0+b.y*ky,w.outpostRadius(b)*kx,0,TAU); ctx.strokeStyle="rgba(200,230,170,.55)"; ctx.stroke(); }
  for(const n of w.nodes){ if(!n.alive) continue; ctx.fillStyle={tree:"#1f4a24",rock:"#9a9aa4",berry:"#c8305a",herbs:"#8ad070",clay:"#c07850",iron:"#6a7a90",goldvein:"#f0c840"}[n.kind]; ctx.fillRect(x0+n.x*kx-0.5,y0+n.y*ky-0.5,1.5,1.5); }
  for(const b of w.buildings){ ctx.fillStyle=b===w.hall?"#f0d060":"#c8a878"; const s=b===w.hall?4:2; ctx.fillRect(x0+b.x*kx-s/2,y0+b.y*ky-s/2,s,s); }
  for(const s of w.settlers) if(!s.indoors){ ctx.fillStyle="#f0f0e0"; ctx.fillRect(x0+s.x*kx-0.5,y0+s.y*ky-0.5,1.5,1.5); }
  for(const f of w.finds) if(f.found && !f.taken){ fillC(x0+f.x*kx,y0+f.y*ky,2.5+Math.sin(R.time*4)*0.6,"#ffd860"); }
  for(const c of w.rivals.camps){ const px=x0+c.x*kx, py=y0+c.y*ky;
    ctx.beginPath(); ctx.arc(px,py,c.radius*kx,0,TAU); ctx.fillStyle=`rgba(${c.color.join(",")},.35)`; ctx.fill(); ctx.strokeStyle=css(c.color); ctx.lineWidth=1; ctx.stroke();
    pg([[px-4,py+3],[px,py-4],[px+4,py+3]],c.is_post?"#d08070":"#ff7060","#200"); }
  for(const e of w.enemies){ ctx.fillStyle=e.role==="guard"?"#b05040":(e.role==="folk"?"#c09070":"#ff4030"); ctx.fillRect(x0+e.x*kx-1,y0+e.y*ky-1,2.5,2.5); }
  if(w.leader.alive){ ctx.fillStyle="#ffe040"; ctx.fillRect(x0+w.leader.x*kx-1.5,y0+w.leader.y*ky-1.5,3,3); }
  ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.strokeRect(x0+G.cam[0]*kx,y0+G.cam[1]*ky,viewW()*kx,viewH()*ky);
  if(w.raid_info && w.phase==="night"){ const a=w.raid_info.angle; fillC(x0+(w.hall.x+Math.cos(a)*(w.radius+250))*kx,y0+(w.hall.y+Math.sin(a)*(w.radius+250))*ky,3+Math.sin(R.time*6),"#ff4030"); }
}
function resIcon(k,x,y){
  if(k==="wood"){ ctx.fillStyle="#a07040"; ctx.fillRect(x,y-4,12,4); ctx.fillRect(x+1,y+1,12,4); fillC(x+12,y-2,2,"#d8b080"); fillC(x+13,y+3,2,"#d8b080"); }
  else if(k==="stone"){ pg([[x,y+4],[x+2,y-3],[x+8,y-5],[x+13,y],[x+11,y+5]],"#a4a4b0"); pg([[x+2,y-3],[x+8,y-5],[x+7,y]],"#c4c4ce"); }
  else if(k==="food"){ fillC(x+6,y+1,5,"#c83a2a"); ln(x+6,y-4,x+7,y-7,"#5a3a1e",1.5); ell(x+9,y-5,2.5,1.2,"#4a9a40"); fillC(x+4,y-1,1.5,"#ff9a80"); }
  else if(k==="clay"){ ell(x+6,y+2,6,3.5,"#8a5a3a"); ell(x+6,y,5,3,"#c07850"); ell(x+4,y-1,1.8,0.9,"#e0a080"); }
  else if(k==="iron"){ pg([[x,y+3],[x+3,y-3],[x+12,y-3],[x+9,y+3]],"#7a8494"); pg([[x+3,y-3],[x+12,y-3],[x+11,y-1],[x+2.5,y-1]],"#b0bac8"); }
  else if(k==="herbs"){ ln(x+6,y+5,x+6,y-3,"#4a8a3a",1.5); ell(x+3,y-1,3,1.6,"#5aa048"); ell(x+9,y-2,3,1.6,"#5aa048"); ell(x+6,y-5,1.8,2.6,"#6ab858"); }
  else if(k==="planks"){ ctx.fillStyle="#c8a064"; ctx.fillRect(x,y-4,13,3.5); ctx.fillRect(x+1,y+0.5,13,3.5); ctx.fillStyle="#a07840"; ctx.fillRect(x,y-4,2,3.5); ctx.fillRect(x+1,y+0.5,2,3.5); }
  else if(k==="bricks"){ ctx.fillStyle="#b45038"; ctx.fillRect(x,y,6,4); ctx.fillRect(x+7,y,6,4); ctx.fillRect(x+3.5,y-4.5,6,4); ctx.strokeStyle="#6a2a1a"; ctx.lineWidth=0.8; ctx.strokeRect(x,y,6,4); ctx.strokeRect(x+7,y,6,4); ctx.strokeRect(x+3.5,y-4.5,6,4); }
  else if(k==="weapons"){ ln(x+1,y+5,x+12,y-5,"#e0e4ec",2); ln(x+3,y+1,x+6,y+4,"#b09040",2); ln(x+1,y-5,x+12,y+5,"#c8ccd4",1.5); }
  else if(k==="bows"){ ctx.beginPath(); ctx.arc(x+2,y,7,-1.2,1.2); ctx.strokeStyle="#8a5a30"; ctx.lineWidth=2; ctx.stroke(); ln(x+4.5,y-6.5,x+4.5,y+6.5,"#e8e0d0",0.8); ln(x+2,y,x+13,y,"#c8a070",1); }
  else if(k==="armor"){ pg([[x+2,y-5],[x+11,y-5],[x+12,y+5],[x+1,y+5]],"#9aa2b0"); pg([[x+4,y-5],[x+9,y-5],[x+6.5,y-1]],"#5a6270"); ln(x+2,y+1,x+11,y+1,"#c8d0dc",1); }
  else if(k==="tools"){ ln(x+2,y+5,x+11,y-4,"#8a6a40",2); pg([[x+8,y-6],[x+13,y-1],[x+11,y+1],[x+6,y-4]],"#a8b0bc"); }
  else if(k==="wool"){ fillC(x+4,y+1,3.5,"#ece8dc"); fillC(x+8,y-1,3.8,"#f4f0e6"); fillC(x+10,y+2,3,"#e0dccf"); }
  else if(k==="cloth"){ pg([[x,y-4],[x+12,y-5],[x+13,y+4],[x+1,y+5]],"#a888d0"); ln(x+1,y-1,x+12,y-2,"#d0b8f0",1); ln(x+1,y+2,x+12,y+1,"#d0b8f0",1); }
  else if(k==="ale"){ ctx.fillStyle="#c8902a"; ctx.fillRect(x+2,y-3,8,9); ctx.fillStyle="#fff8e0"; ctx.fillRect(x+2,y-5,8,3); ln(x+10,y-1,x+13,y,"#c8902a",1.5); ln(x+13,y,x+10,y+4,"#c8902a",1.5); }
  else if(k==="crowns"){ fillC(x+6,y,5.5,"#c8d0dc"); fillC(x+6,y,3.8,"#e8eef6"); pg([[x+3,y+1.5],[x+3,y-2],[x+4.5,y-0.5],[x+6,y-2.5],[x+7.5,y-0.5],[x+9,y-2],[x+9,y+1.5]],"#8a96a8"); }
  else { fillC(x+6,y,5.5,"#e8c040"); fillC(x+6,y,3.5,"#f8dc70"); ctx.font=`bold 8px ${FONT}`; ctx.fillStyle="#a07810"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("G",x+6,y+0.5); }
}
function drawBanner(){
  const b=R.banner; if(!b) return;
  const a=Math.min(1,b.t*3,(3.2-b.t)*2), y=S.TOP_BAR+80;
  ctx.globalAlpha=Math.max(0,a);
  const g=ctx.createLinearGradient(0,0,VIEW_W,0); g.addColorStop(0,"rgba(15,12,18,0)"); g.addColorStop(0.5,"rgba(15,12,18,.8)"); g.addColorStop(1,"rgba(15,12,18,0)");
  ctx.fillStyle=g; ctx.fillRect(0,y-36,VIEW_W,72);
  text(b.text,VIEW_W/2,y-6,`bold 30px Georgia,serif`,b.col,true);
  text(b.sub,VIEW_W/2,y+22,F.f,COL.dim,true);
  ctx.globalAlpha=1;
}

function wrapLines(msg,maxw){
  ctx.font=F.fs; const lines=[]; let ln="";
  for(const wd of msg.split(" ")){ if(ctx.measureText(ln+" "+wd).width>maxw){ lines.push(ln); ln=wd; } else ln=(ln+" "+wd).trim(); }
  lines.push(ln); return lines;
}

function quotaClick(job,d){ if(G.w.steward.auto_jobs) flash("Auto jobs off: you set the jobs now (J to turn back on)"); G.w.setQuota(job,d); }
function drawUI(){
  const w=G.w; G.buttons=[]; G.tooltip="";
  rect(0,0,S.SCREEN_W,S.TOP_BAR,COL.ui);
  let x=10;
  for(const k of S.RAW){ if(RES_OPEN[k]>w.tier && !w.res[k]) continue;
    const x1=x; resIcon(k,x,17); x=text(`${w.res[k]}`,x+16,8).right+10;
    if(mouse.y<S.TOP_BAR && mouse.x>=x1 && mouse.x<x-8) G.tooltip=k.charAt(0).toUpperCase()+k.slice(1)+({clay:": dug by masons from clay pits (Township). Used for bakeries, schools and upgrades",iron:": dug by miners at a Mine (Village). Used for forges, barracks, upgrades and war techs",herbs:": picked by healers. Heals the wounded faster",gold:": from the market, trade and gold veins (Town)",crowns:": the coin every community takes"}[k]||""); }
  const MADE=S.RESOURCES.filter(g=>!S.RAW.includes(g));
  if(w.tier>=1 || MADE.some(g=>w.res[g])){   // made goods: one button; E opens the economy
    let tot=0; for(const g of MADE) tot+=w.res[g];
    button([x,5,74,24],`Goods ${tot}`,()=>{G.econ=!G.econ; G.trading=false;},true,"Made goods: "+MADE.map(g=>`${w.res[g]} ${g}`).join(", ")+". E: the economy",G.econ,F.fs);
    x+=82; }
  x=text(`Pop ${w.pop}/${w.housing}`+(w.children.length?` (${w.children.length} kids)`:""),x+6,8,F.f,w.pop<w.housing?COL.good:COL.dim).right+16;
  const upkeep=w.upkeep, ux=x;
  x=text(`Eats ${upkeep}`,x,8,F.f,w.res.food<upkeep?COL.bad:COL.dim).right+14;
  if(mouse.y<S.TOP_BAR && mouse.x>=ux && mouse.x<x-8) G.tooltip=`Upkeep: your people eat ${upkeep} food at dawn`;
  { const cz=w.cozy, cs=S.COZY_LEVELS[cz.level]; heart(x+7,17,cz.level>=3?"#f07090":cz.level>=1?"#d89aa8":"#8a7a80");
    const r=text(`${cs.name}`,x+18,8,F.f,cz.level>=3?[245,170,190]:cz.level===0?COL.bad:COL.text);
    if(mouse.y<S.TOP_BAR && mouse.x>=x && mouse.x<r.right) G.tooltip=`Cozy level ${cz.level} (${cs.name}): ${cz.points} comfort for ${w.pop} settlers. Work x${cs.work}, arrivals x${cs.arrive}.${w.crowding()?` ${w.crowding()} people over their home's room.`:""} Raise it with huts, taverns, gardens, wells, statues and upgrades`; }
  let frac,label,c;
  if(w.phase==="day"){ frac=w.phase_t/S.DAY_LEN; label=`Day ${w.day}`; c=[240,210,110]; }
  else { frac=Math.min(1,w.phase_t/S.NIGHT_LEN); label=`Night ${w.night}`; c=[120,130,220]; }
  text(label,PANEL_X-190,8,F.f,c);
  rect(PANEL_X-120,11,100,12,[20,20,20]); rect(PANEL_X-120,11,Math.floor(100*frac),12,c);
  // zoom and speed controls
  button([PANEL_X-254,6,22,22],"-",()=>setZoom(G.zoom/1.25),true,`Zoom out (- or mouse wheel). Now ${Math.round(G.zoom*100)}%`);
  button([PANEL_X-229,6,22,22],"+",()=>setZoom(G.zoom*1.25),true,`Zoom in (+ or mouse wheel). Now ${Math.round(G.zoom*100)}%`);
  button([PANEL_X+6,5,38,24],"II",()=>{G.paused=!G.paused;},true,"Pause (SPACE or P)",G.paused,F.fs);
  SPEEDS.forEach((sp,i)=>button([PANEL_X+48+i*44,5,40,24],`x${sp}`,()=>setSpeed(i),true,"Game speed (TAB cycles)",G.speed_i===i&&!G.paused,F.fs));

  // bottom strip: the Build button, and what you're placing
  const by=S.SCREEN_H-S.BOTTOM_BAR;
  rect(0,by,PANEL_X,S.BOTTOM_BAR,COL.ui);
  button([8,by+3,124,S.BOTTOM_BAR-6],G.buildOpen?"Build  ▾":"Build  ▴",()=>{G.buildOpen=!G.buildOpen;},true,"Open the build menu (hotkeys like 1 Hut, 2 Farm still work)",G.buildOpen);
  if(G.sel){ const spec=S.BUILDINGS[G.sel], bc=w.buildCost(G.sel);
    rect(142,by+9,12,12,spec.color);
    fitText(`Placing ${spec.name}: ${costStr(bc)}.  Click the map to place it${spec.wall?" (drag for a line)":""}, right-click or Esc to stop`,160,by+7,PANEL_X-170,w.canAfford(bc)?COL.text:COL.bad); }
  else fitText("Pick a building from the Build menu, or press its hotkey.  Click a building or person to see more.",142,by+7,PANEL_X-150,COL.dim);

  rect(PANEL_X,S.TOP_BAR,S.SIDE_PANEL,S.SCREEN_H-S.TOP_BAR,COL.ui);
  let y=S.TOP_BAR+8;
  text(S.TIERS[w.tier].name,PANEL_X+12,y,F.fb,COL.gold); y+=32;
  const nxt=w.upgradeCost();
  if(nxt!==null){
    const spec=S.TIERS[w.tier+1], err=w.upgradeError();
    button([PANEL_X+10,y,S.SIDE_PANEL-20,30],`[U] Upgrade to ${spec.name}`,()=>flash(w.upgrade()||""),err===null,
      "Needs "+costStr(nxt)+` and ${spec.pop} settlers`);
    y+=34;
    fitText(costStr(nxt),PANEL_X+12,y,S.SIDE_PANEL-24,w.canAfford(nxt)?COL.good:COL.dim); y+=15;
    text(`needs ${spec.pop} grown settlers (have ${w.adults})`,PANEL_X+12,y,F.fs,w.adults>=spec.pop?COL.good:COL.dim); y+=22;
  } else { text(w.state==="won"?"Victory!":"Reach dawn to win!",PANEL_X+12,y,F.f,COL.good); y+=28; }
  const st=w.steward;
  text("Jobs",PANEL_X+12,y,F.f,COL.dim);
  button([PANEL_X+80,y-1,142,21],`[J] Auto jobs: ${st.auto_jobs?"ON":"OFF"}`,()=>{st.auto_jobs=!st.auto_jobs;},true,
    "The steward sets jobs from what the colony needs. Using +/- takes over by hand",st.auto_jobs,F.fs);
  y+=24;
  const counts={}; for(const j of S.JOBS) counts[j]=w.settlers.filter(s=>s.job===j).length;
  const idle=w.settlers.filter(s=>s.job==="idle").length;
  const shown=S.JOBS.filter(j=>w.jobCap(j)>0||counts[j]||w.quota[j]), hiddenJobs=S.JOBS.length-shown.length;   // jobs without their building stay out of the way
  const rh=shown.length<=14?22:18;   // squeeze rows when many jobs are open
  for(const j of shown){
    const locked=w.jobCap(j)===0;
    circle(PANEL_X+18,y+10,5,S.JOB_COLORS[j]);
    text(JOB_LABEL[j],PANEL_X+30,y+2,F.f,locked?COL.dim:COL.text);
    text(`${counts[j]}/${w.quota[j]}`,PANEL_X+135,y+2,F.f,locked?COL.dim:COL.gold);
    button([PANEL_X+175,y,22,rh-2],"-",()=>quotaClick(j,-1),true,JOB_TIP[j]);
    button([PANEL_X+200,y,22,rh-2],"+",()=>quotaClick(j,1),true,JOB_TIP[j]);
    if(mouse.x>=PANEL_X+8&&mouse.x<PANEL_X+173&&mouse.y>=y&&mouse.y<y+20){ const doers=w.settlers.filter(o=>o.job===j);
      let best=null; for(const o of doers) if(!best||w.skill(o)>w.skill(best)) best=o;
      G.tooltip=JOB_TIP[j]+(best?`. Best: ${best.name}, ${skillStr(best.skills[j])}`:""); }
    y+=rh;
  }
  if(hiddenJobs){ text(`+${hiddenJobs} more jobs need their buildings`,PANEL_X+12,y,F.fs,COL.dim);
    if(mouse.x>=PANEL_X+8&&mouse.y>=y&&mouse.y<y+16) G.tooltip="Locked: "+S.JOBS.filter(j=>!shown.includes(j)).map(j=>JOB_LABEL[j]).join(", ")+". Each needs its building"; y+=18; }
  button([PANEL_X+10,y,212,21],`[G] Auto build: ${st.auto_build?"ON":"OFF"}`,()=>{st.auto_build=!st.auto_build;},true,
    "The steward places buildings the colony is short of (not walls or upgrades)",st.auto_build,F.fs);
  y+=25;
  { const L=w.leader;
    button([PANEL_X+10,y,104,21],"Hero: "+(w.hero_auto?"auto":"you lead"),toggleHero,true,"(Enter) Take control of your hero, or let him act on his own. He levels up from what he does either way",!w.hero_auto,F.fs);
    { const pts=w.heroPoints(); button([PANEL_X+172,y,50,21],"Skills"+(pts?" "+pts:""),()=>openHero("skills"),true,"Your hero's card and his own skill tree (or click him)"+(pts?`: ${pts} point${pts>1?"s":""} to spend`:""),G.hero,F.fs);
}
    button([PANEL_X+118,y,50,21],"Watch",()=>{G.watchHero=!G.watchHero;},w.hero_auto,"Keep the camera on your hero while he acts on his own (WASD looks around otherwise)",G.watchHero&&w.hero_auto,F.fs);
    y+=24;
    const pct=L.level>=S.HERO_MAX?100:Math.floor(100*L.xp/w.heroNeed(L.level));
    text(`Lvl ${L.level}`,PANEL_X+12,y,F.fs,[200,190,240]); bar(PANEL_X+52,y+5,40,pct/100,[170,150,240]);
    fitText(w.hero_auto?(L.alive?L.doing:"Fallen, back soon"):"Under your command",PANEL_X+98,y,124,COL.dim);
    if(mouse.x>=PANEL_X+8&&mouse.x<PANEL_X+228&&mouse.y>=y&&mouse.y<y+16) G.tooltip=`Hero level ${L.level}: +${Math.round(S.HERO_DMG_PER*(L.level-1)*100)}% damage, +${Math.round(S.HERO_WORK_PER*(L.level-1)*100)}% work, ${L.max_hp} health. Learned ${Math.round(L.xp_self)} xp on his own, ${Math.round(L.xp_you)} under you`;
    y+=17;
    const c=w.consort, nh=w.heirs().length;
    fitText(`${L.title} ${L.name}, ${Math.floor(L.age)}`+(c?`, wed to ${w.plainName(c)}`:", unwed")+(nh?`, ${nh} heir${nh>1?"s":""}`:""),PANEL_X+12,y,212,[230,200,120]);
    if(mouse.x>=PANEL_X+8&&mouse.x<PANEL_X+228&&mouse.y>=y&&mouse.y<y+16) G.tooltip=`Your ruler ages like everyone and dies of old age at ${S.HERO_OLD_AGE}: the eldest grown prince or princess then takes the crown and keeps half the levels. `+(c?"":"Click a single grown-up and press Wed to choose a spouse, or the hero picks one at dawn.");
    y+=17; }
  text(`Idle: ${idle}   Guard slots: ${w.guard_slots}`,PANEL_X+12,y+2,F.fs,COL.dim); y+=16;
  const nsites=w.sites().length;
  if(nsites) text(`Sites waiting: ${nsites}`+(counts.builder?"":"  (no builders!)"),PANEL_X+12,y+2,F.fs,counts.builder?COL.dim:COL.bad);
  y+=20;
  const raiders=w.raiders();
  if(w.raid_info && w.phase==="night" && (raiders.length||w.spawn_queue.length)){
    fitText(`RAID: ${w.raid_info.title} of ${w.raid_info.camp}`,PANEL_X+12,y,210,COL.bad);
    text(`${raiders.length+w.spawn_queue.length} foes remain`,PANEL_X+12,y+16,F.fs,COL.bad); y+=36;
  } else {
    const nx=w.rivals.nextAttack();
    if(nx){ const [n,c]=nx, st=S.RAID_STAGES[Math.min(S.RAID_STAGES.length-1,c.level)].title;
      const when=n<=1&&w.phase==="day"?"tonight":(n<=1?"tomorrow night":`in ${n} nights`);
      fitText(`${st} of ${c.name}: ${when}`,PANEL_X+12,y,210,n<=1?COL.bad:COL.dim);
    } else text("No rival camps (for now)",PANEL_X+12,y,F.fs,COL.good);
    y+=18;
    if(w.war){ fitText(`At war: ${w.war.name}`,PANEL_X+12,y,140,COL.gold); button([PANEL_X+160,y-2,62,18],"Call off",()=>w.callOff(),true,"Bring your fighters home",false,F.fs); }
    y+=20;
  }
  { const tc=w.tech.current, r=[PANEL_X+10,y,212,22];
    const label=tc?`[K] ${S.TECHS[tc].name} ${Math.floor(w.tech.frac*100)}%`:`[K] Tech tree (${w.tech.done.size}/${Object.keys(S.TECHS).length})`;
    button(r,"",()=>{G.teching=!G.teching; G.trading=false;},true,tc?`Researching ${S.TECHS[tc].name}: ${S.TECHS[tc].desc}`:"Research improvements for your people",G.teching,F.fs);
    if(tc){ rect(r[0]+2,r[1]+r[3]-5,Math.floor((r[2]-4)*w.tech.frac),3,[120,170,230]); }
    text(label,r[0]+r[2]/2,r[1]+r[3]/2-1,F.fs,tc?[170,200,240]:(techReady(w)?COL.good:COL.text),true);
    y+=26; }
  const partners=w.trade.partners();
  if(partners.length){ const who=w.trade.has_market?"Market":partners[0].name+" caravan";
    button([PANEL_X+10,y,212,22],`[T] Trade (${who})`,()=>{G.trading=!G.trading;},true,"Buy and sell goods for crowns",G.trading,F.fs); y+=26; }
  else G.trading=false;
  const kids=w.children;
  if(kids.length){ const soon=Math.max(1,Math.min(...kids.map(c=>S.CHILD_DAYS-(w.day-c.born))));
    text(`Children: ${kids.length} (next comes of age in ${soon} day${soon>1?"s":""})`,PANEL_X+12,y,F.fs,[250,200,215]); y+=18; }
  text(w.pop<w.housing?`New settler in ~${Math.max(0,Math.floor(w.arrival_t))}s`:"Full: only kin come. Build huts",PANEL_X+12,y,F.fs,w.pop<w.housing?COL.dim:COL.bad);
  y+=22;
  let ly=S.SCREEN_H-12;
  outer: for(const [,msg,kind] of w.log.slice(-9).reverse()){
    const c={good:COL.good,bad:COL.bad}[kind]||COL.text;
    for(const ln of wrapLines(msg,S.SIDE_PANEL-24).reverse()){
      if(ly<y+6) break outer;
      text(ln,PANEL_X+12,ly-13,F.fs,c); ly-=14;
    }
    ly-=3;
  }
  const hp=w.hall.hp/w.hall.max_hp;
  text("Hall",12,S.TOP_BAR+6,F.fs);
  bar(42,S.TOP_BAR+9,120,hp,hp<0.4?[210,70,60]:[90,190,90]);
  if(G.msg[1]>0 && G.msg[0]) text(G.msg[0],PANEL_X/2,S.TOP_BAR+40,F.fb,COL.gold,true);
  if(G.paused && !G.help && !G.teching){ rect(0,S.TOP_BAR+70,PANEL_X,44,"rgba(0,0,0,.55)"); text("PAUSED  (SPACE to resume)",PANEL_X/2,S.TOP_BAR+92,F.fb,COL.gold,true); }
  if(!G.tooltip && G.hoverTip && !G.pick) G.tooltip=G.hoverTip;
  drawBanner();
  if(G.pick && !w.buildings.includes(G.pick)) G.pick=null;
  if(G.pick && !G.teching) drawPick();
  if(G.person && !w.settlers.includes(G.person)){ flash(`${G.person.name} is gone`); G.person=null; G.follow=false; }
  G.personRect=null; if(G.person && !G.teching && !G.pick) drawPerson();
  G.heroRect=null; if(G.hero && !G.teching && !G.pick && !G.person) drawHero();
  if(G.camp && !G.camp.alive) G.camp=null;
  G.campRect=null; if(G.camp && !G.teching && !G.pick && !G.person) drawCampCard();
  if(G.trading) drawTrade();
  if(G.econ && !G.teching) drawEcon();
  if(G.buildOpen && !G.teching) drawBuildMenu();
  if(G.teching) drawTech();
  if(G.tooltip){
    ctx.font=F.fs; const tw=ctx.measureText(G.tooltip).width;
    const tx=Math.min(mouse.x,S.SCREEN_W-tw-12), ty=Math.min(mouse.y,S.SCREEN_H-4)-6-15;
    rect(tx-5,ty-4,tw+10,23,[15,15,20]); text(G.tooltip,tx,ty,F.fs);
  }
  if(G.help) overlay(["CAMELOT","",
    "You begin with nothing. Gather, attract settlers, grow from camp to castle.",
    "Rival camps grow out in the wilds and send warbands every few nights. Click a camp to send fighters to burn it.","",
    "WASD / arrows   look around (Enter: take control, then they move your hero)",
    "Stand still   next to trees, rocks or berries to gather (or at a site to build it)",
    "SPACE   pause and resume (P too). The game drops to x1 when a warband is coming; it pauses when you leave the tab",
    "Build (bottom left) or hotkeys 1-9, 0, L, B, F, O, I, Q, Z, C, V, N, M   pick a building, click the map to place a site",
    "Builders   construct sites and repair damage. Stand at a site to build it. Drag walls to paint a line",
    "Economy (E)   workshops make planks, bricks, wool, cloth, ale and tools, and bows, weapons and armor that fighters take",
    "Jobs panel   set how many of each job you want (hover a job to see what it does)",
    "Hunters, scouts, smiths, archers, healers need a lodge, scout camp, forge, range or chapel",
    "Bakers, innkeepers, merchants, scholars   work at a bakery, tavern, market or school. Everyone sleeps at home by night",
    "Resources   clay pits open at Township, iron at Village (Mine, Q), gold veins at Town. Herbs help healers",
    "Scouts   roam the wilds and bring back supplies and lost people. Walk up to a find to take it yourself",
    "Mouse wheel or +/-   zoom     TAB or the x1-x8 buttons   game speed",
    "J / G   auto jobs / auto build on or off (the steward runs the colony by need)",
    "T   trade goods for crowns, the coin every community takes (caravan or Market)",
    "K   tech tree: research better tools, farming, weapons and laws",
    "Skill   people get better at a job by doing it (levels 1-10). Masters go on to earn prestige stars. Hover someone to see",
    "Outpost (Z)   claims land away from the hall: build inside its ring, drop off goods there, it shoots raiders",
    "Click a person   see who they are: job, skill, mood, personality, family, friends. Follow them with the camera",
    "Click a building   see what it does and upgrade it (Y) to level 2 and 3",
    "Cozy level   comfort from homes, taverns, gardens (V), wells (N) and statues (M): faster work, happier people",
    "X   return to the hall if you get boxed in     U upgrade     SPACE pause     H help","",
    "Each family shares one house (hut or hall). Too many in one house lowers cozy. Settlers eat 2 food a dawn.",
    "Reach Castle and survive until dawn to win.  Lose the hall and it's over.","",
    "Click or press any key to begin"],40,21);
  else if(w.state!=="playing"){
    const won=w.state==="won";
    overlay([won?"VICTORY":"CAMELOT HAS FALLEN","",
      `Days survived: ${w.day}   Raids: ${w.stats.raids}   Camps burned: ${w.stats.camps}`,
      `Foes defeated: ${w.stats.kills}   Settlers joined: ${w.stats.settlers}`,"","Press R or click to start again"]);
  }
}
const TRADE_RECT=[170+Math.round((PANEL_X-1050)/2),40+Math.round((S.SCREEN_H-720)/2),560,600], ECON_RECT=[100+Math.round((PANEL_X-1050)/2),40+Math.round((S.SCREEN_H-720)/2),760,600];
const RES_NAME=new Proxy({},{get:(o,g)=>String(g).charAt(0).toUpperCase()+String(g).slice(1)});
function drawTrade(){
  const w=G.w, partners=w.trade.partners(); if(!partners.length) return;
  G.trade_i=((G.trade_i||0)%partners.length+partners.length)%partners.length;
  const c=partners[G.trade_i], [rx,ry,rw,rh]=TRADE_RECT;
  rrect(rx,ry,rw,rh,6); ctx.fillStyle="rgba(24,22,28,.97)"; ctx.fill(); ctx.strokeStyle="#786e5a"; ctx.lineWidth=2; ctx.stroke();
  text(`Trade with ${c.name}`,rx+16,ry+12,F.fb,COL.gold);
  text(`${c.size} people   ${c.standing()} (${c.relation}/100)   you have ${w.res.crowns} crowns`,rx+18,ry+44,F.fs,COL.dim);
  if(partners.length>1){ button([rx+rw-132,ry+12,36,26],"<",()=>{G.trade_i--;},true,"Previous neighbour"); button([rx+rw-92,ry+12,36,26],">",()=>{G.trade_i++;},true,"Next neighbour"); }
  button([rx+rw-46,ry+12,30,26],"x",()=>{G.trading=false;},true,"Close (T)");
  let y=ry+72;
  text("Good",rx+18,y,F.fs,COL.dim); text("You",rx+120,y,F.fs,COL.dim); text("Theirs",rx+166,y,F.fs,COL.dim); text(`Sell ${S.TRADE_LOT}`,rx+230,y,F.fs,COL.dim); text(`Buy ${S.TRADE_LOT}`,rx+390,y,F.fs,COL.dim);
  y+=22;
  for(const g of S.TRADE_GOODS){
    resIcon(g,rx+18,y+11); text(RES_NAME[g],rx+36,y+3,F.fs); text(`${w.res[g]}`,rx+120,y+3,F.fs); text(`${c.stock[g]}`,rx+166,y+3,c.stock[g]<S.TRADE_LOT?"#c06060":COL.dim);
    const sp=c.lotSell(g), bp=c.lotBuy(g);
    button([rx+220,y,140,22],`+${sp} crowns`,()=>flash(w.trade.sell(c,g)||""),w.res[g]>=1,`Sell up to ${S.TRADE_LOT} ${g}`,false,F.fs);
    button([rx+380,y,140,22],`-${bp} crowns`,()=>flash(w.trade.buy(c,g)||""),w.res.crowns>=bp && c.stock[g]>=S.TRADE_LOT,`Buy ${S.TRADE_LOT} ${g}`,false,F.fs);
    y+=25;
  }
  const k=c.contract;
  if(k){ const left=Math.max(0,k.due-w.day+1), have=w.res[k.good]>=k.qty;
    text(`Order: ${k.qty} ${k.good} for ${k.reward} crowns (${left} day${left===1?"":"s"} left)`,rx+18,ry+rh-84,F.fs,have?COL.gold:COL.dim);
    button([rx+rw-146,ry+rh-90,130,24],"Fill order",()=>flash(w.trade.fill(c)||"Order filled"),have,`Hand over ${k.qty} ${k.good}`,false,F.fs); }
  else text(`${c.name} has no order for you right now.`,rx+18,ry+rh-84,F.fs,COL.dim);
  text(w.trade.has_market?"Your Market trades with every neighbour.":`The caravan leaves in ${Math.max(0,Math.floor(w.trade.caravan.stay))}s. A Market lets you trade any time.`,rx+18,ry+rh-44,F.fs,COL.dim);
  text("Prices fall as you flood a market and recover each dawn. Trade improves relations.",rx+18,ry+rh-26,F.fs,COL.dim);
}
// ---- the Build menu: a tab per group, a button per building with its hotkey and cost
function drawBuildMenu(){
  const w=G.w, [rx,ry,rw,rh]=buildMenuRect(), tab=G.buildTab||0;
  rrect(rx,ry,rw,rh,6); ctx.fillStyle="rgba(24,22,28,.97)"; ctx.fill(); ctx.strokeStyle="#786e5a"; ctx.lineWidth=2; ctx.stroke();
  const tw=(rw-60)/BUILD_GROUPS.length;
  BUILD_GROUPS.forEach(([name,ks],i)=>{ const ready=ks.filter(k=>S.BUILDINGS[k].tier<=w.tier).length;
    button([rx+10+i*tw,ry+8,tw-6,26],`${name} (${ready})`,()=>{G.buildTab=i;},true,`${ready} of ${ks.length} open at your tier`,tab===i,F.fs); });
  button([rx+rw-42,ry+8,30,26],"x",()=>{G.buildOpen=false;},true,"Close (Esc)");
  BUILD_GROUPS[tab][1].forEach((k,i)=>{
    const spec=S.BUILDINGS[k], locked=spec.tier>w.tier, bc=w.buildCost(k), afford=w.canAfford(bc);
    const r=[rx+10+(i%BMENU_COLS)*(BMENU_BW+6),ry+44+Math.floor(i/BMENU_COLS)*(BMENU_BH+6),BMENU_BW,BMENU_BH];
    button(r,"",()=>{ G.sel=G.sel===k?null:k; G.buildOpen=false; },!locked,`${spec.name}: ${spec.desc}. Costs ${costStr(bc)}`,G.sel===k);
    rect(r[0]+8,r[1]+8,12,12,spec.color);
    fitText(spec.name+(w.count(k,true)?`  (${w.count(k,true)})`:""),r[0]+26,r[1]+5,r[2]-60,locked?COL.dim:COL.text);
    if(spec.key){ rrect(r[0]+r[2]-26,r[1]+5,20,18,3); ctx.fillStyle="#2a2630"; ctx.fill(); text(spec.key,r[0]+r[2]-16,r[1]+14,F.fs,COL.gold,true); }
    if(locked) text(`needs ${S.TIERS[spec.tier].name}`,r[0]+8,r[1]+26,F.fs,COL.bad);
    else fitText(costStr(bc),r[0]+8,r[1]+26,r[2]-14,afford?COL.good:COL.bad);
  });
  text("Hover a building to see what it does. Esc or a click outside closes this.",rx+12,ry+rh-22,F.fs,COL.dim);
}
// ---- the economy window (E): every good with stock, yesterday's made and used, its price; then each workshop
function drawEcon(){
  const w=G.w, [rx,ry,rw,rh]=ECON_RECT, partners=w.trade.partners().length?w.trade.partners():w.trade.communities;
  rrect(rx,ry,rw,rh,6); ctx.fillStyle="rgba(24,22,28,.97)"; ctx.fill(); ctx.strokeStyle="#786e5a"; ctx.lineWidth=2; ctx.stroke();
  text("Economy",rx+16,ry+10,F.fb,COL.gold);
  button([rx+rw-40,ry+10,26,24],"x",()=>{G.econ=false;},true,"Close (E)");
  let y=ry+48; const cols=[0,104,164,224,284];
  ["Good","Stock","Made","Used","Sells for"].forEach((h,i)=>text(h,rx+18+cols[i],y,F.fs,COL.dim));
  y+=18;
  for(const g of S.RESOURCES){
    resIcon(g,rx+18,y+7); text(RES_NAME[g],rx+36,y,F.fs,COL.text); text(`${w.res[g]}`,rx+122,y,F.fs,COL.text);
    const m=w.made_last[g]||0, u=w.used_last[g]||0;
    text(`${m}`,rx+182,y,F.fs,m?COL.good:COL.dim); text(`${u}`,rx+242,y,F.fs,u?COL.bad:COL.dim);
    if(S.TRADE_GOODS.includes(g) && partners.length) text(Math.max(...partners.map(c=>c.sellPrice(g))).toFixed(1),rx+302,y,F.fs,COL.gold);
    y+=18; }
  text("Made and used are yesterday's.",rx+18,y+6,F.fs,COL.dim); text("Prices: per unit, best neighbour.",rx+18,y+22,F.fs,COL.dim);
  let x=rx+372; y=ry+48;
  text("Workshops",x,y,F.f,COL.gold); y+=22;
  for(const [kind,rec] of Object.entries(S.RECIPES)){
    const spec=S.BUILDINGS[kind], n=w.count(kind), ws=w.settlers.filter(s=>s.job===rec.job);
    const ins=Object.entries(rec.inp).map(([g,v])=>`${v} ${g}`).join(" + ")||"sheep", outs=Object.entries(rec.out).map(([g,v])=>`${v} ${g}`).join(" + ");
    const locked=spec.tier>w.tier;
    rect(x,y+2,10,10,spec.color);
    text(`${spec.name}`+(n?` x${n}: ${ws.length} ${JOB_NAME[rec.job].toLowerCase()}${ws.length===1?"":"s"}`:locked?` (needs ${S.TIERS[spec.tier].name})`:" (none built)"),x+16,y,F.fs,n?COL.text:COL.dim);
    y+=16;
    const waiting=n && ws.length && !ws.some(s=>s.working);
    text(`${ins}  →  ${outs}`+(waiting?"   waiting for goods":""),x+16,y,F.fs,waiting?COL.bad:[170,165,150]);
    y+=20; }
  y+=4; text("What made goods do",x,y,F.f,COL.gold); y+=20;
  for(const [ln2,on] of [[`Tools: all work x${S.TOOL_BOOST} while you have some (worn out daily)`,w.res.tools>0],[`Cloth: +1 cozy per ${S.CLOTH_COZY} people (worn daily)`,w.res.cloth>0],
      [`Ale: +${S.ALE_COZY} cozy per tavern (poured daily)`,w.res.ale>0],["Planks, bricks: buildings, upgrades, Town and beyond",w.res.planks+w.res.bricks>0],
      [`Weapons x${S.WEAPON_DAMAGE} guard damage, bows x${S.BOW_DAMAGE} archer damage`,w.res.weapons+w.res.bows>0],[`Armor: x${S.ARMOR_HP} health for guards and archers`,w.res.armor>0],["Everything sells for crowns (T)",true]]){
    fillC(x+5,y+7,3,on?"#70c070":"#5a5660"); text(ln2,x+14,y,F.fs,on?COL.text:COL.dim); y+=17; }
}
// ---- building card: what the picked building does now, what its next level adds, and an Upgrade button
function heart(x,y,c){ ctx.beginPath(); ctx.moveTo(x,y+5); ctx.bezierCurveTo(x-9,y-1,x-5,y-8,x,y-3); ctx.bezierCurveTo(x+5,y-8,x+9,y-1,x,y+5); ctx.fillStyle=c; ctx.fill(); }
function levelNow(w,b){
  const L=b.level, x=L-1;
  switch(b.kind){
    case "hut": return `Houses ${2+L}, +${L} cozy`;
    case "farm": return `${b.workers.length}/${w.slotsOf(b)} farmers, ${Math.round(100*(1+0.25*x))}% speed`;
    case "outpost": return `Ring ${w.outpostRadius(b)}, ${Math.round(S.BUILDINGS.outpost.damage*(1+0.3*x)*w.shot_mult)} damage, drop-off point`;
    case "tower": return `${Math.round(S.BUILDINGS.tower.damage*(1+0.3*x)*w.shot_mult)} damage, range ${S.BUILDINGS.tower.range+w.shot_reach+30*x}`;
    case "spikes": return `${Math.round(S.BUILDINGS.spikes.damage*(1+0.5*x))} damage a hit, ${b.hp<S.SPIKE_WEAR?"blunt: needs mending":`${Math.floor(b.hp/S.SPIKE_WEAR)} hits left`}`;
    case "belltower": return `Fighters +${Math.round(100*(S.BELL_BONUS+0.1*x))}% damage; people take cover at ${S.BELL_ALARM}`;
    case "catapult": return `${Math.round(S.BUILDINGS.catapult.damage*(1+0.3*x))} damage to all near the hit, range ${S.BUILDINGS.catapult.range+w.shot_reach+30*x}`;
    case "storehouse": return `Drop-off point, +${x} per load`;
    case "tavern": return `Arrivals ${5+4*x}s sooner, +${3*L} cozy, ${b.workers.length}/${w.slotsOf(b)} innkeepers`;
    case "barracks": return `+${S.BARRACKS_SLOTS+2*x} guard slots`;
    case "market": return `+${Math.floor(w.pop*(1+0.5*x))} gold at dawn, ${b.workers.length}/${w.slotsOf(b)} merchants`;
    case "lodge": case "forge": case "range": case "chapel": case "scoutcamp": case "bakery": case "school": case "mine": case "sawmill": case "pasture": case "brickworks": case "weavery": case "brewery": case "workshop": case "fletchery": case "weaponsmith": case "armorsmith": return `${b.workers.length?b.workers.length+"/":""}${w.slotsOf(b)} ${{lodge:"hunter",forge:"smith",range:"archer",chapel:"healer",scoutcamp:"scout",bakery:"baker",school:"scholar",mine:"miner",sawmill:"sawyer",pasture:"shepherd",brickworks:"brickmaker",weavery:"weaver",brewery:"brewer",workshop:"toolmaker"}[b.kind]}`+(S.RECIPES[b.kind]?`, ${Math.round(100*(1+0.25*x))}% speed`:"")+` slots`+(b.kind==="scoutcamp"?`, sight ${Math.round(S.SCOUT_SIGHT*(1+0.25*x))}`:"")+(b.kind==="chapel"?`, +${3*L} cozy`:"");
    case "garden": case "well": case "statue": return `+${S.COZY_POINTS[b.kind]*L} cozy`;
    case "palace": return `Royals ${w.occupants(b).length}/${w.room(b)}, +${S.COZY_POINTS.palace*L} cozy, +${S.PALACE_MOOD} mood for all`;
    default: return S.BUILDINGS[b.kind].desc;
  }
}
// ---- the person card: who someone is, what they're doing, how good they are, who they care about
function settlerAt(x,y){ let best=null, bd=14/Math.sqrt(G.zoom); for(const s of G.w.settlers){ if(s.indoors) continue; const d=dist(x,y,s.x,s.y-6); if(d<bd){ bd=d; best=s; } } return best; }
const DOING={child:"Playing",woodcutter:"Cutting wood",builder:"Building",mason:"Quarrying",miner:"Mining",farmer:"Working the fields",guard:"On guard",hunter:"Hunting",scout:"Scouting the wilds",baker:"Baking bread",innkeeper:"Running the tavern",merchant:"Haggling at the market",scholar:"Studying",smith:"Forging weapons",archer:"Watching for raiders",healer:"Tending the sick",idle:"Wandering, looking for work",bowyer:"Making bows",bladesmith:"Forging weapons",armorer:"Making armor"};
function personDoing(s){
  const w=G.w;
  if(s.asleep) return "Asleep at home";
  if(s.hidden) return "Sheltering in the hall";
  if(s.on_break) return `On a break at the ${s.on_break.where==="hall"?"hall":S.BUILDINGS[s.on_break.where]?S.BUILDINGS[s.on_break.where].name.toLowerCase():s.on_break.where}`;
  if(s.loot) return "Bringing a find home";
  if(s.carry) return `Carrying ${s.carry} ${s.carry_res} home`;
  if((s.job==="guard"||s.job==="archer") && s.falling_back) return "Falling back to the hall to mend";
  if((s.job==="guard"||s.job==="archer") && w.war) return w.muster&&!w.muster.go?`Mustering to march on ${w.war.name}`:`Marching on ${w.war.name}`;
  if(s.job==="builder" && s.target instanceof Building) return `Building the ${S.BUILDINGS[s.target.kind].name.toLowerCase()}`;
  if(s.job==="mason" && s.target && s.target.resource==="clay") return "Digging clay";
  if(s.job==="miner" && s.target && s.target.resource==="gold") return "Digging gold";
  if(s.job==="healer" && s.target instanceof Node) return "Picking herbs";
  return DOING[s.job]||"Busy";
}
function moodWord(m){ return m.mood>=75?"Happy":m.mood>=55?"Content":m.mood>=35?"Uneasy":"Miserable"; }
function drawCampCard(){   // camp card: what you're up against, and the Attack button
  const w=G.w, c=G.camp, rv=w.rivals, x0=8, y0=S.TOP_BAR+22, cw=310;
  const fighters=w.settlers.filter(s=>s.job==="guard"||s.job==="archer").length, need=Math.ceil(rv.threat(c));
  const ch=(c.is_hamlet?264:c.is_post?230:285)+17+(c.is_post?0:17)+(c.is_post?0:17);
  G.campRect=[x0,y0,cw,ch];
  rrect(x0,y0,cw,ch,6); ctx.fillStyle="rgba(24,22,28,.95)"; ctx.fill(); ctx.strokeStyle=css(c.color); ctx.lineWidth=2; ctx.stroke();
  button([x0+cw-26,y0+6,20,20],"x",()=>{G.camp=null;},true,"Close (Esc)",false,F.fs);
  rrect(x0+10,y0+10,58,58,5); ctx.fillStyle="#4a4030"; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(x0+10,y0+10,58,58); ctx.clip(); campTent(x0+39,y0+46,22,css(c.color),`rgb(${c.color.map(v=>Math.round(v*0.55)).join(",")})`); ctx.restore();
  text(capFirst(c.name),x0+78,y0+10,`bold 16px ${FONT}`,COL.gold);
  text(c.is_hamlet?`${c.title} of a level ${c.owner.level+1} band`:c.is_post?`War post (level ${c.level+1} band)`:`${c.title}, level ${c.level+1} of ${S.CAMP_LEVELS.length}`,x0+78,y0+32,F.fs,COL.text);
  const stage=S.RAID_STAGES[Math.min(S.RAID_STAGES.length-1,c.owner.level)];
  text(`Fields ${stage.pool.map(k=>S.ENEMIES[k].name.toLowerCase()+"s").join(" and ")}`,x0+78,y0+50,F.fs,[220,170,150]);
  let y=y0+78; const md=S.CAMP_MOODS[c.owner.mood];
  fitText(`${md.name}: ${md.desc}`,x0+12,y,cw-24,[235,150,120]); y+=17;
  fitText(rv.doing(c),x0+12,y,cw-24,[230,200,150]); y+=17;
  if(!c.is_post||c.is_hamlet){ const o=c.owner; let tx=x0+12; for(const k of ["wood","stone","food"]){ resIcon(k,tx,y+7); text(`${Math.floor(o.stock[k])}`,tx+17,y,F.fs,COL.text); tx+=58; }
    text(`Workers ${rv.folkOf(o).length}/${o.housing()}`,tx+6,y,F.fs,COL.dim); y+=17;
    fitText(`Mouths to feed ${rv.mouths(o).length}, food for ${rv.foodDays(o).toFixed(1)} days`+(o.hungry?`. HUNGRY (${o.starved} lost to hunger)`:o.starved?`, ${o.starved} lost to hunger`:""),x0+12,y,cw-24,o.hungry?COL.bad:COL.dim); y+=17; }
  if(!c.is_post){ const want=Math.max(0,S.CAMP_HAMLETS[c.level]+md.hamlets); text(`Hamlets ${c.hamlets().length}/${want}`+(want?"":" (wants none yet)"),x0+12,y,F.fs,COL.dim); y+=17;
    const goal=rv.borderGoal(c), full=S.CAMP_LEVELS[c.level].radius;
    fitText(`Border reaches ${Math.round(c.radius)}`+(goal>c.radius+1?" and is pushing out":goal<c.radius-1?" and is being pushed back":goal>=full?` (full size ${full})`:" (hemmed in)"),x0+12,y,cw-24,goal>c.radius+1?[230,170,120]:COL.dim); y+=17; }
  text("Great tent",x0+12,y,F.fs,COL.dim); bar(x0+90,y+5,110,c.hp/c.max_hp,[210,70,60]); text(`${Math.ceil(c.hp)}/${c.max_hp}`,x0+208,y,F.fs,COL.dim); y+=17;
  text(`Defenders ${rv.guardsOf(c).length}/${c.garrison_cap}    Towers ${c.towers.length}`,x0+12,y,F.fs,COL.text); y+=17;
  if(!c.is_post){
    const nxt=c.level<S.CAMP_LEVELS.length-1?S.CAMP_LEVELS[c.level+1].need:null;
    text("Strength",x0+12,y,F.fs,COL.dim); bar(x0+90,y+5,110,nxt?c.strength/nxt:1,[230,150,90]); text(nxt?`grows at ${nxt}`:"at its peak",x0+208,y,F.fs,COL.dim); y+=17;
    text(`Next attack: ${c.nights<=1?(w.phase==="day"?"tonight":"tomorrow night"):`in ${c.nights} nights`}`,x0+12,y,F.fs,c.nights<=1?COL.bad:COL.text); y+=17;
  }
  ln(x0+10,y+2,x0+cw-10,y+2,"rgba(120,110,90,.5)",1); y+=8;
  text(`You have ${fighters} fighters. It would take about ${need}.`,x0+12,y,F.fs,fighters>=need?COL.good:COL.gold); y+=16;
  fitText(c.is_hamlet?"Burn it to take their land back.":c.is_post?"Burn it to push them back.":"Kill their warriors to set them back. Burn the tent to break them.",x0+12,y,cw-24,COL.dim); y+=20;
  if(w.war===c) button([x0+12,y,130,24],"Call off",()=>w.callOff(),true,"Bring your fighters home");
  else button([x0+12,y,130,24],"Attack",()=>{ const e=w.declareWar(c); if(e) flash(e); },true,"Send every guard and archer to burn it. They come home if a warband attacks the town");
  if(w.war===c) text("Your fighters are on the way",x0+152,y+5,F.fs,COL.gold);
}
function drawTree(s,tree,x0,y,cw){   // family tree tab: one row per generation, lines from parents to children; click someone to see them
  const w=G.w, alive=new Map(w.settlers.map(o=>[o.id,o])), bw=68, gap=12, pos=new Map();
  ln(x0+10,y-4,x0+cw-10,y-4,"rgba(120,110,90,.5)",1);
  for(const [label,all] of tree.rows){ const ids=all.slice(0,4);
    if(label) text(label+(all.length>4?` (+${all.length-4})`:""),x0+12,y,F.fs,COL.dim);
    const sx=x0+cw/2-(ids.length*(bw+gap)-gap)/2;
    ids.forEach((id,j)=>pos.set(id,[sx+j*(bw+gap),y+14,bw,30])); y+=50; }
  const cx=r=>r[0]+r[2]/2, cy=r=>r[1]+r[3]/2;
  if(tree.partner!==null){ const a=pos.get(s.id), b=pos.get(tree.partner); if(a&&b){ const [l,r]=a[0]<b[0]?[a,b]:[b,a]; ln(l[0]+l[2],cy(l),r[0],cy(r),"#f5aabe",2); } }
  for(const [id,r] of pos){ const ps=w.folk.get(id).parents.map(p=>pos.get(p)).filter(Boolean); if(!ps.length) continue;
    const top=ps.length===2&&ps[0][1]===ps[1][1]?[(cx(ps[0])+cx(ps[1]))/2,cy(ps[0])]:[cx(ps[0]),ps[0][1]+ps[0][3]];
    ln(top[0],top[1],cx(r),r[1],"rgba(150,135,105,.9)",1); }
  for(const [id,r] of pos){ const rec=w.folk.get(id), o=alive.get(id), me=id===s.id;
    if(o && !me) button(r,"",()=>{G.person=o;},true,`Show ${o.name}`,false,F.fs);
    else { rrect(r[0],r[1],r[2],r[3],4); ctx.fillStyle=me?"#3c3428":"#222026"; ctx.fill(); ctx.strokeStyle=me?rgb(COL.gold):"#46424a"; ctx.lineWidth=1; ctx.stroke(); }
    const L=w.leader, ruler=id===L.folk_id, royal=/^(King|Queen|Prince|Princess|Consort) /.test(rec.name);
    const nm=royal?rec.name.split(" ").slice(1).join(" "):rec.name, age=o?o.age:ruler?L.age:null;   // titles are shown by colour and the line below
    text(nm+(age!==null?`, ${Math.floor(age)}`:""),r[0]+r[2]/2,r[1]+9,F.fs,me?COL.gold:royal&&(o||ruler)?[230,200,120]:o||ruler?COL.text:COL.dim,true);
    const sub=ruler?`${L.title}, ruling`:o?(o.child?(royal?rec.name.split(" ")[0]+", child":"Child"):(royal?rec.name.split(" ")[0]:JOB_NAME[o.job])):(rec.gone==="died"||rec.gone==="old age"?`${royal?rec.name.split(" ")[0]+", d.":"died at"} ${rec.age??"?"}`:"left");
    text(sub,r[0]+r[2]/2,r[1]+22,F.fs,o&&o.child?[250,200,215]:royal?[200,175,110]:COL.dim,true); }
  if(tree.other.length) fitText(`Other kin here: ${tree.other.slice(0,5).map(o=>o.name).join(", ")}${tree.other.length>5?` +${tree.other.length-5}`:""}`,x0+12,y+2,cw-24,[245,170,190]);
  if(!tree.rows.some(r=>r[0])) text("No parents or children here yet",x0+12,y+20,F.fs,COL.dim);
}
function drawHero(){   // hero card: About (who he is, his stats and buffs) and Skills (his own tree: personal buffs + colony passives)
  const w=G.w, L=w.leader, x0=8, y0=S.TOP_BAR+22, skills=G.heroTab==="skills", pts=w.heroPoints();
  const tiers=Math.max(...Object.values(S.HERO_SKILLS).map(v=>v.tier));
  const me=[], town=[];
  for(const [k,v] of Object.entries(w.hb)){ const [side,key]=k.split(":"); (side==="me"?me:town).push(side==="me"?HERO_ME_TEXT[key](v):HERO_TOWN_TEXT[key](v)); }
  const hs=w.heirs(), c=w.consort;
  const cw=skills?440:380, ch=skills?104+22+tiers*56:104+17*7+(hs.length?17:0)+17*Math.max(1,Math.ceil(me.length/3))+17*Math.max(1,Math.ceil(town.length/3));
  G.heroRect=[x0,y0,cw,ch];
  rrect(x0,y0,cw,ch,6); ctx.fillStyle="rgba(24,22,28,.95)"; ctx.fill(); ctx.strokeStyle="#786e5a"; ctx.lineWidth=1.5; ctx.stroke();
  button([x0+cw-26,y0+6,20,20],"x",()=>{G.hero=false;},true,"Close (Esc)",false,F.fs);
  button([x0+cw-92,y0+6,60,20],G.watchHero?"Watching":"Watch",()=>{G.watchHero=!G.watchHero;},w.hero_auto,"Keep the camera on your hero while he acts on his own",G.watchHero&&w.hero_auto,F.fs);
  rrect(x0+10,y0+10,58,64,5); ctx.fillStyle="#3a3a5a"; ctx.fill(); ctx.strokeStyle="#8a7a48"; ctx.lineWidth=1; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.rect(x0+10,y0+10,58,64); ctx.clip();
  person(x0+39,y0+84,{body:"#e8c860",tabard:"#3050a0",cape:"#2a3a8a",skin:"#e8b890",hair:"#5a3a1e",hat:"crown",dir:1,walk:0,moving:false,tool:"sword",swing:0,shield:"kite",scale:2.6,belt:"#5a3a20"});
  ctx.restore();
  text(`${L.title} ${L.name}`,x0+78,y0+8,`bold 16px ${FONT}`,COL.gold);
  text(`Your hero · level ${L.level}/${S.HERO_MAX}`+(L.reign>1?` · reign ${L.reign}`:""),x0+78,y0+30,F.fs,COL.text);
  fitText(w.hero_auto?(L.alive?L.doing:"Fallen, back soon"):"Under your command",x0+78,y0+48,cw-90,[170,200,240]);
  [["about","About"],["skills",pts?`Skills (${pts})`:"Skills"]].forEach(([tab,label],i)=>button([x0+78+i*92,y0+66,88,18],label,()=>{G.heroTab=tab;},true,"",(G.heroTab||"about")===tab,F.fs));
  let y=y0+92;
  if(!skills){
    const pct=L.level>=S.HERO_MAX?1:L.xp/w.heroNeed(L.level);
    text("Health",x0+12,y,F.fs,COL.dim); bar(x0+70,y+5,120,Math.max(0,L.hp)/L.max_hp,[210,70,60]); text(`${Math.ceil(Math.max(0,L.hp))}/${Math.ceil(L.max_hp)}`,x0+198,y,F.fs,COL.dim); y+=17;
    text("Level",x0+12,y,F.fs,COL.dim); bar(x0+70,y+5,120,pct,[170,150,240]); text(L.level>=S.HERO_MAX?"max level":`${Math.floor(pct*100)}% to ${L.level+1}`,x0+198,y,F.fs,[200,190,240]); y+=17;
    fitText(`Damage ${Math.round(w.hero_dmg)} · works x${w.hero_work.toFixed(2)} · learned ${Math.round(L.xp_self)} xp on his own, ${Math.round(L.xp_you)} under you`,x0+12,y,cw-24,COL.text); y+=17;
    fitText(`Age ${Math.floor(L.age)}, dies of old age at ${S.HERO_OLD_AGE} · `+(c?`wed to ${w.plainName(c)} on day ${L.wed_day}`:"unwed"),x0+12,y,cw-24,COL.text); y+=17;
    if(hs.length){ fitText("Heirs: "+hs.slice(0,4).map(h=>w.plainName(h)).join(", "),x0+12,y,cw-24,[230,200,120]); y+=17; }
    ln(x0+10,y+2,x0+cw-10,y+2,"rgba(120,110,90,.5)",1); y+=8;
    fitText(`${w.hero_skills.size} skills learned, ${pts} point${pts!==1?"s":""} to spend`+(pts&&w.hero_auto?" (he spends them himself at dawn)":""),x0+12,y,cw-24,pts?COL.gold:COL.dim); y+=17;
    for(let i=0;i<Math.max(1,me.length);i+=3){ fitText((i?"      ":"Himself: ")+(me.length?me.slice(i,i+3).join(", "):"no skills yet"),x0+12,y,cw-24,me.length?[120,210,120]:COL.dim); y+=17; }
    for(let i=0;i<Math.max(1,town.length);i+=3){ fitText((i?"      ":"Colony: ")+(town.length?town.slice(i,i+3).join(", "):"no passives yet"),x0+12,y,cw-24,town.length?[120,210,120]:COL.dim); y+=17; }
    button([x0+12,y+2,140,20],"Open skill tree",()=>{G.heroTab="skills";},true,"",false,F.fs);
    return;
  }
  fitText(`${pts} point${pts!==1?"s":""} to spend (one per level). Every skill buffs him and gives the colony a passive`,x0+12,y,cw-24,pts?COL.gold:COL.dim); y+=18;
  const bw=(cw-20)/S.HERO_BRANCHES.length;
  S.HERO_BRANCHES.forEach((b,i)=>text(b,x0+10+bw*i+bw/2,y+6,`bold 12px ${FONT}`,S.HERO_BRANCH_COLORS[i],true)); y+=16;
  for(const [id,sp] of Object.entries(S.HERO_SKILLS)){
    const col=S.HERO_BRANCH_COLORS[sp.branch], bx=x0+10+bw*sp.branch+4, by=y+(sp.tier-1)*56, w2=bw-8, h2=48, st=w.heroSkillState(id);
    if(sp.tier>1) line(bx+w2/2,by-8,bx+w2/2,by,st==="have"||w.heroSkillState(id)==="ready"?col:[70,66,74],2);
    const fx=Object.entries(sp.me).map(([k,v])=>HERO_ME_TEXT[k](v)), tx=Object.entries(sp.town).map(([k,v])=>HERO_TOWN_TEXT[k](v));
    const tip=`${sp.name} (${S.HERO_BRANCHES[sp.branch]}). Hero: ${fx.join(", ")||"nothing"}. Colony: ${tx.join(", ")}. `+
      ({have:"Learned",ready:`Click to learn (${sp.cost} point${sp.cost>1?"s":""})`,poor:`Needs ${sp.cost} points`,locked:`Needs hero level ${sp.lvl} and the skill above it`})[st];
    const hover=mouse.x>=bx&&mouse.x<bx+w2&&mouse.y>=by&&mouse.y<by+h2;
    rrect(bx,by,w2,h2,5);
    ctx.fillStyle=st==="have"?`rgba(${col.map(v=>Math.round(v*0.4)).join(",")},1)`:st==="ready"?(hover?"#3a3644":"#2c2a34"):"#22202a"; ctx.fill();
    ctx.strokeStyle=rgb(st==="have"||st==="ready"?col:[70,66,74]); ctx.lineWidth=st==="ready"?2:1; ctx.stroke();
    if(st==="ready"){ G.buttons.push([[bx,by,w2,h2],()=>w.heroLearn(id)]); const a=0.35+0.25*Math.sin(R.time*4); rrect(bx-2,by-2,w2+4,h2+4,6); ctx.strokeStyle=`rgba(${col.join(",")},${a})`; ctx.lineWidth=2; ctx.stroke(); }
    if(hover) G.tooltip=tip;
    const tc=st==="have"?COL.gold:st==="locked"?COL.dim:COL.text;
    fitText(sp.name,bx+6,by+5,w2-12,tc);
    fitText(tx.join(", "),bx+6,by+19,w2-12,st==="locked"?[150,140,130]:col);
    text(st==="have"?"learned":`hero lvl ${sp.lvl} · ${sp.cost} point${sp.cost>1?"s":""}`,bx+6,by+33,`10px ${FONT}`,st==="have"?[200,180,120]:st==="ready"?COL.gold:COL.dim);
    if(st==="have") star(bx+w2-10,by+11,4.5,"#f8d048");
  }
}
function drawPerson(){
  const w=G.w, s=G.person, m=s.mind, x0=8, y0=S.TOP_BAR+22, cw=310;
  const byId=new Map(w.settlers.map(o=>[o.id,o]));
  // relationships
  const rel=[]; if(m) for(const [id,b] of m.bonds){ const o=byId.get(id); if(o) rel.push([o,b]); }
  const partner=rel.find(([o,b])=>b.partner), kin=rel.filter(([o,b])=>b.kin&&!b.partner).map(([o])=>o);
  const friends=rel.filter(([o,b])=>!b.partner&&(b.label==="friend"||b.label==="close friend")).sort((a,b)=>b[1].affinity-a[1].affinity);
  const rivals=rel.filter(([o,b])=>b.label==="rival");
  const skills=Object.entries(s.skills).filter(([j,kk])=>j!==s.job&&(kk[0]>1||kk[1])).sort((a,b)=>(b[1][1]*10+b[1][0])-(a[1][1]*10+a[1][0])).slice(0,3);
  const mems=m?m.memories.slice(-3).reverse():[];
  const tree=G.personTab==="family"?w.familyTree(s):null, L=w.leader;
  const royalLine=s.royal==="consort"?`Wed to ${L.title} ${L.name} on day ${L.wed_day}. ${L.kids} royal child${L.kids!==1?"ren":""}`
    :s.royal==="heir"?(()=>{ const i=w.heirs().indexOf(s)+1; return i===1?"Heir to the throne":`Number ${i} in line to the throne`; })()
    :s.royal==="dowager"?"Widowed royal, lives at court":w.canWed(s)?`Single: could marry ${L.title} ${L.name}`:null;
  const ch=tree?104+50*tree.rows.length+(tree.other.length?20:0)+(tree.rows.some(r=>r[0])?0:24):289+(royalLine?16:0)+(skills.length?18:0)+(partner||kin.length?16:0)+(friends.length?16:0)+(rivals.length?16:0)+mems.length*15+(mems.length?18:0);
  G.personRect=[x0,y0,cw,ch];
  rrect(x0,y0,cw,ch,6); ctx.fillStyle="rgba(24,22,28,.95)"; ctx.fill(); ctx.strokeStyle="#786e5a"; ctx.lineWidth=1.5; ctx.stroke();
  button([x0+cw-26,y0+6,20,20],"x",()=>{G.person=null; G.follow=false;},true,"Close (Esc)",false,F.fs);
  button([x0+cw-92,y0+6,60,20],G.follow?"Following":"Follow",()=>{G.follow=!G.follow;},true,"Keep the camera on this person (WASD still moves your hero when you lead him)",G.follow,F.fs);
  if(w.canWed(s)) button([x0+cw-92,y0+30,82,20],"Wed hero",()=>{ if(w.wed(s)) flash(`${L.title} ${L.name} weds ${w.plainName(s)}!`); },true,`Marry ${s.name} to ${L.title} ${L.name}: they become royal and have princes and princesses`,false,F.fs);
  // portrait
  rrect(x0+10,y0+10,58,64,5); ctx.fillStyle="#3a4a36"; ctx.fill(); ctx.strokeStyle="#5a5248"; ctx.lineWidth=1; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.rect(x0+10,y0+10,58,64); ctx.clip();
  if(s._look) person(x0+39,y0+80,{...s._look,moving:false,walk:0,dir:1,swing:0,scale:(s._look.scale||1)*2.4}); else fillC(x0+39,y0+44,14,css(S.JOB_COLORS[s.job]));
  ctx.restore();
  const k=s.skills[s.job];
  text(s.name,x0+78,y0+8,`bold 16px ${FONT}`,COL.gold);
  let tx=x0+78; const r1=text(`${JOB_NAME[s.job]}`+(s.job!=="idle"&&s.job!=="child"&&k?` · level ${k[0]}`+(k[0]>=S.SKILL_MAX?" master":""):""),tx,y0+30,F.fs,COL.text);
  if(k) for(let i=0;i<k[1];i++) star(r1.right+10+i*11,y0+37,4.5,"#f8d048");
  text(personDoing(s),x0+78,y0+48,F.fs,[170,200,240]);
  [["about","About"],["family","Family tree"]].forEach(([tab,label],i)=>button([x0+78+i*92,y0+66,88,18],label,()=>{G.personTab=tab;},true,"",(G.personTab||"about")===tab,F.fs));
  if(tree){ drawTree(s,tree,x0,y0+96,cw); return; }
  // health and mood
  let y=y0+92;
  text("Health",x0+12,y,F.fs,COL.dim); bar(x0+70,y+5,120,s.hp/s.max_hp,[210,70,60]); text(`${Math.ceil(s.hp)}/${Math.ceil(s.max_hp)}`,x0+198,y,F.fs,COL.dim); y+=17;
  if(m){ const mc=m.mood>=55?[120,210,120]:m.mood>=35?[230,190,90]:[230,100,90];
    text("Mood",x0+12,y,F.fs,COL.dim); bar(x0+70,y+5,120,m.mood/100,mc); text(moodWord(m)+(m.grief>5?", grieving":"")+` (x${G.w.moodMult(s).toFixed(2)})`,x0+198,y,F.fs,mc); y+=17; }
  // skill
  { const life=w.lifespan(s), near=!s.child&&life-s.age<4;
    text("Age",x0+12,y,F.fs,COL.dim); text(`${Math.floor(s.age)}`+(s.age>=S.ELDER_AGE?", an elder":"")+` · ${w.healthWord(s)}`+(s.child?"":` · lives to about ${Math.floor(life)}`),x0+70,y,F.fs,near?COL.gold:COL.text); y+=17; }
  if(s.child){ const left=Math.max(1,S.CHILD_DAYS-(w.day-s.born));
    text("Growing",x0+12,y,F.fs,COL.dim); bar(x0+70,y+5,120,Math.min(1,(w.day-s.born+w.phase_t/(S.DAY_LEN+S.NIGHT_LEN))/S.CHILD_DAYS),[250,200,215]);
    text(`18 in ${left} day${left>1?"s":""}`,x0+198,y,F.fs,[250,200,215]); y+=15;
    fitText(`Born on day ${s.born}. Turns ${S.ADULT_AGE} after a year and starts work; eats ${S.CHILD_FOOD} food a day`,x0+12,y,cw-24,COL.dim); y+=17;
  } else if(s.job!=="idle"){
    const kk=k||[1,0,0], maxed=kk[0]>=S.SKILL_MAX&&kk[1]>=S.SKILL_STARS_MAX, frac=maxed?1:kk[2]/w.skillNeed(kk[0],kk[1]);
    text("Skill",x0+12,y,F.fs,COL.dim); bar(x0+70,y+5,120,frac,[150,200,255]);
    text(maxed?"fully prestiged":kk[0]<S.SKILL_MAX?`to level ${kk[0]+1}`:`to star ${kk[1]+1}`,x0+198,y,F.fs,[150,200,255]); y+=15;
    const gw=S.GEAR[s.job], gear=gw?"  ·  gear: "+(gw.filter(g=>s.gear.has(g)).map(g=>({weapons:"weapon",bows:"bow",armor:"armor"})[g]).join(", ")||"none"):"";
    fitText(`Works at x${w.skill(s).toFixed(2)} as a ${JOB_NAME[s.job].toLowerCase()}${gear}`,x0+12,y,cw-24,gw&&gw.some(g=>!s.gear.has(g))?COL.gold:COL.dim); y+=17;
  } else y+=4;
  if(skills.length){ fitText("Also: "+skills.map(([j,kk])=>`${JOB_NAME[j].toLowerCase()} ${kk[0]}`+(kk[1]?"★".repeat(kk[1]):"")).join(", "),x0+12,y,cw-24,COL.dim); y+=18; }
  // personality
  ln(x0+10,y+2,x0+cw-10,y+2,"rgba(120,110,90,.5)",1); y+=8;
  if(m){
    S.TRAITS.forEach((t,i)=>{ const cx=x0+12+(i%2)*148, cy=y+Math.floor(i/2)*17, v=m.traits[t], wd=v>=0.5?TRAIT_WORDS[t][0]:TRAIT_WORDS[t][1];
      text(wd,cx,cy,F.fs,v>=0.75||v<=0.2?COL.text:COL.dim); rect(cx+92,cy+6,44,4,[50,46,56]); rect(cx+92,cy+6,Math.round(44*v),4,[200,170,110]); });
    y+=53;
    fitText(`Loves ${JOB_NAME[m.likes].toLowerCase()} work, dislikes ${JOB_NAME[m.dislikes].toLowerCase()} work. ${m.quirk.charAt(0).toUpperCase()+m.quirk.slice(1)}.`,x0+12,y,cw-24,COL.text); y+=18;
  }
  // home and people
  ln(x0+10,y+2,x0+cw-10,y+2,"rgba(120,110,90,.5)",1); y+=8;
  text(s.home?`Lives in ${s.home===w.hall?"the hall":s.home.kind==="palace"?"the palace":"a hut"}`+(w.crowded(s.home)?" (crowded)":""):"No home yet",x0+12,y,F.fs,s.home&&w.crowded(s.home)?COL.bad:COL.text); y+=16;
  if(royalLine){ fitText(royalLine,x0+12,y,cw-24,[230,200,120]); y+=16; }
  if(partner||kin.length){ fitText((partner?`Partner: ${partner[0].name}`:"")+(partner&&kin.length?". ":"")+(kin.length?`Family: ${kin.slice(0,4).map(o=>o.name).join(", ")}${kin.length>4?` +${kin.length-4}`:""}`:""),x0+12,y,cw-24,[245,170,190]); y+=16; }
  if(friends.length){ fitText(`Friends: ${friends.slice(0,4).map(([o,b])=>o.name+(b.label==="close friend"?" (close)":"")).join(", ")}${friends.length>4?` +${friends.length-4}`:""}`,x0+12,y,cw-24,COL.good); y+=16; }
  if(rivals.length){ fitText(`Rivals: ${rivals.slice(0,4).map(([o])=>o.name).join(", ")}`,x0+12,y,cw-24,COL.bad); y+=16; }
  if(mems.length){ y+=2; text("Lately",x0+12,y,F.fs,COL.dim); y+=16;
    for(const [t,txt] of mems){ const ago=w.time-t, when=ago<60?"just now":ago<S.DAY_LEN+S.NIGHT_LEN?"today":`${Math.floor(ago/(S.DAY_LEN+S.NIGHT_LEN))+1} days ago`;
      fitText(`· ${txt.charAt(0).toUpperCase()+txt.slice(1)} (${when})`,x0+12,y,cw-24,COL.text); y+=15; } }
}
function drawPick(){
  const w=G.w, b=G.pick, x0=8, y0=S.TOP_BAR+22, cw=290, ch=b===w.hall?80:((b.kind==="hut"||b.kind==="palace")&&b.built?146:128), spec=S.BUILDINGS[b.kind];
  const homeLine=h=>{ const occ=w.occupants(h), fams=w.households().filter(f=>f[0].home===h), crowd=occ.length>w.room(h);
    const names=fams.map(f=>w.familyName(f)), who=names.length>2?`${names.slice(0,2).join(", ")} +${names.length-2} more`:(names.join(", ")||"no one yet");
    return [`Home of ${who} (${occ.length}/${w.room(h)})`+(crowd?" crowded":""), crowd?COL.bad:COL.good]; };
  rrect(x0,y0,cw,ch,6); ctx.fillStyle="rgba(24,22,28,.94)"; ctx.fill(); ctx.strokeStyle="#786e5a"; ctx.lineWidth=1.5; ctx.stroke();
  button([x0+cw-26,y0+6,20,20],"x",()=>{G.pick=null;},true,"Close (Esc)",false,F.fs);
  if(b===w.hall){ text(`${S.TIERS[w.tier].name} hall`,x0+12,y0+8,`bold 15px ${FONT}`,COL.gold); text(`${Math.ceil(b.hp)}/${Math.ceil(b.max_hp)} hp. Upgrade the settlement with U.`,x0+12,y0+32,F.fs,COL.dim);
    const [hl,hc]=homeLine(b); ctx.save(); ctx.beginPath(); ctx.rect(x0,y0,cw-6,ch); ctx.clip(); text(hl,x0+12,y0+52,F.fs,hc); ctx.restore(); return; }
  text(`${spec.name}`,x0+12,y0+8,`bold 15px ${FONT}`,COL.gold);
  for(let i=1;i<=3;i++){ const px=x0+150+i*14; pg([[px,y0+9],[px+5,y0+15],[px,y0+21],[px-5,y0+15]],i<=b.level?"#f0cd50":"#4a4652"); }
  text(`Level ${b.level}/3   ${Math.ceil(b.hp)}/${Math.ceil(b.max_hp)} hp`,x0+12,y0+30,F.fs,COL.dim);
  text(b.built?`Now: ${levelNow(w,b)}`:`Being built (${Math.floor(b.build_frac*100)}%)`,x0+12,y0+48,F.fs,COL.text);
  if(b.level<3) text(`Next: ${S.UPGRADE_DESC[b.kind]}`,x0+12,y0+64,F.fs,[170,200,240]);
  if(b.kind==="palace" && b.built){ const occ=w.occupants(b); text(`Home of the royal family (${occ.length}/${w.room(b)})`,x0+12,y0+100,F.fs,COL.gold); }
  if(b.kind==="hut" && b.built){ const [hl,hc]=homeLine(b); ctx.save(); ctx.beginPath(); ctx.rect(x0,y0,cw-6,ch); ctx.clip(); text(hl,x0+12,y0+100,F.fs,hc); ctx.restore(); }
  const err=w.buildingUpgradeError(b), cost=w.buildingUpgradeCost(b);
  if(cost){
    text(costStr(cost),x0+12,y0+82,F.fs,w.canAfford(cost)?COL.good:COL.bad);
    button([x0+10,y0+ch-32,cw-20,24],err&&err!=="Not enough resources"?err:`[Y] Upgrade to level ${b.level+1}`,()=>flash(w.upgradeBuilding(b)||`Upgraded to level ${b.level}`),err===null,
      `Level ${b.level+1}: ${S.UPGRADE_DESC[b.kind]}`,false,F.fs);
  } else text("Fully upgraded",x0+12,y0+ch-26,F.fs,COL.gold);
}
