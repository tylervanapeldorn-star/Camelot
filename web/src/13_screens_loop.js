// ---- tech tree screen
const TECH_RECT=[Math.round((S.SCREEN_W-1264)/2),40+Math.round((S.SCREEN_H-720)/2),1264,672];
const BRANCH_COL=[[150,110,60],[150,160,60],[170,70,60],[90,110,170],[150,90,160]];
function techReady(w){ return !w.tech.current && Object.keys(S.TECHS).some(id=>w.tech.error(id)===null); }
function techBox(id){ const t=S.TECHS[id], [rx,ry]=TECH_RECT; return [rx+118+t.col*188, ry+58+t.branch*118, 176, 106]; }
function wrapTo(msg,maxw,font){ ctx.font=font; const out=[]; let ln=""; for(const wd of msg.split(" ")){ if(ctx.measureText(ln+" "+wd).width>maxw){ out.push(ln); ln=wd; } else ln=(ln+" "+wd).trim(); } out.push(ln); return out; }
function drawTech(){
  const w=G.w, T=w.tech, [rx,ry,rw,rh]=TECH_RECT;
  rrect(rx,ry,rw,rh,8); ctx.fillStyle="rgba(22,20,26,.97)"; ctx.fill(); ctx.strokeStyle="#786e5a"; ctx.lineWidth=2; ctx.stroke();
  text("Tech tree",rx+18,ry+14,F.fb,COL.gold);
  text(T.current?`Researching ${S.TECHS[T.current].name}: ${Math.ceil(S.TECHS[T.current].time-T.t)}s left. Right-click it to cancel (full refund).`
    :"Pick one thing to research. You pay up front and it takes game time. The game is paused while this is open.",rx+150,ry+20,F.fs,COL.dim);
  button([rx+rw-46,ry+12,30,26],"x",()=>{G.teching=false;},true,"Close (K)");
  // branch labels and lanes
  S.TECH_BRANCHES.forEach((name,i)=>{ const y=ry+58+i*118;
    rect(rx+12,y-4,rw-24,114,`rgba(${BRANCH_COL[i].join(",")},.10)`);
    text(name,rx+20,y+44,F.f,shade(BRANCH_COL[i],1.4)); });
  // links
  for(const [id,t] of Object.entries(S.TECHS)) for(const r of t.req){
    const a=techBox(r), b=techBox(id), x1=a[0]+a[2], y1=a[1]+a[3]/2, x2=b[0], y2=b[1]+b[3]/2;
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.bezierCurveTo(x1+14,y1,x2-14,y2,x2,y2);
    ctx.strokeStyle=T.has(r)?"rgba(240,205,80,.9)":"rgba(160,155,145,.45)"; ctx.lineWidth=T.has(r)?3:2; ctx.stroke();
  }
  let hovered=null;
  for(const [id,t] of Object.entries(S.TECHS)){
    const [x,y,bw,bh]=techBox(id), err=T.error(id), done=T.has(id), cur=T.current===id;
    const hover=mouse.x>=x&&mouse.x<x+bw&&mouse.y>=y&&mouse.y<y+bh; if(hover) hovered=id;
    const avail=err===null, gated=!done&&!cur&&(t.tier>w.tier||t.req.some(r=>!T.has(r)));
    rrect(x,y,bw,bh,6);
    ctx.fillStyle=done?"rgba(90,75,30,.95)":cur?"rgba(40,60,90,.95)":(hover&&avail?"rgba(70,80,60,.95)":"rgba(40,37,46,.95)"); ctx.fill();
    ctx.strokeStyle=done?"#f0cd50":cur?"#78a8e8":avail?"#78d278":(gated?"#4a4652":"#8a8070"); ctx.lineWidth=done||cur||avail?2:1; ctx.stroke();
    techIcon(id,x+20,y+22,gated);
    ctx.font=`bold 14px ${FONT}`; const nf=ctx.measureText(t.name).width<=bw-44?`bold 14px ${FONT}`:`bold 12px ${FONT}`;
    text(t.name,x+40,y+10,nf,gated?COL.dim:COL.text);
    wrapTo(t.desc,bw-14,F.fs).slice(0,3).forEach((l,i)=>text(l,x+7,y+33+i*14,F.fs,gated?[120,116,110]:[210,205,190]));
    let st, sc;
    if(done){ st="Known"; sc=COL.gold; }
    else if(cur){ st=`Researching ${Math.floor(T.frac*100)}%`; sc=[150,190,240]; rect(x+8,y+bh-10,Math.floor((bw-16)*T.frac),4,[120,170,230]); }
    else if(t.tier>w.tier){ st=`Needs ${S.TIERS[t.tier].name}`; sc=COL.bad; }
    else if(t.req.some(r=>!T.has(r))){ st="Needs "+t.req.filter(r=>!T.has(r)).map(r=>S.TECHS[r].name).join(", "); sc=COL.bad; }
    else { st=costStr(t.cost)+`   ${t.time}s`; sc=w.canAfford(t.cost)?COL.good:COL.bad; }
    ctx.font=F.fs; while(ctx.measureText(st).width>bw-12&&st.length>4) st=st.slice(0,st.endsWith("…")?-2:-1).trimEnd()+"…";
    text(st,x+8,y+bh-(cur?26:21),F.fs,sc);
    if(!done&&!cur) G.buttons.push([[x,y,bw,bh],()=>{ const e=T.start(id); flash(e||`Researching ${t.name}`); }]);
  }
  if(hovered){ const t=S.TECHS[hovered]; G.tooltip=`${t.name}: ${t.desc}. Costs ${costStr(t.cost)}, takes ${t.time}s`+(t.req.length?`, after ${t.req.map(r=>S.TECHS[r].name).join(" and ")}`:"")+"."; }
  text(`Known ${T.done.size} of ${Object.keys(S.TECHS).length}.  Later techs open up as your settlement grows.`,rx+18,ry+rh-22,F.fs,COL.dim);
}
function techIcon(id,x,y,dim){
  ctx.save(); if(dim) ctx.globalAlpha=0.45;
  const b=S.TECHS[id].branch; fillC(x,y,13,shade(BRANCH_COL[b],0.6)); ctx.beginPath(); ctx.arc(x,y,13,0,TAU); ctx.strokeStyle=css(shade(BRANCH_COL[b],1.3)); ctx.lineWidth=1.5; ctx.stroke();
  const st="#e8e0c8";
  if(id==="axes") tool("axe",x,y+6,0.4,1.1);
  else if(id==="quarry") tool("pick",x,y+6,0.3,1.1);
  else if(id==="baskets"){ ell(x,y+2,7,5,"#b08850"); ln(x-6,y,x+6,y,"#7a5a30",1); ln(x-5,y+3,x+5,y+3,"#7a5a30",1); ctx.beginPath(); ctx.arc(x,y,6,Math.PI,TAU); ctx.strokeStyle="#7a5a30"; ctx.lineWidth=1.5; ctx.stroke(); }
  else if(id==="guilds"){ pg([[x-7,y+6],[x-7,y-2],[x,y-8],[x+7,y-2],[x+7,y+6]],"#c8a060","#5a3a1a"); ctx.fillStyle="#5a3a1a"; ctx.fillRect(x-2,y+1,4,5); }
  else if(id==="rotation"){ for(let i=-1;i<=1;i++) ln(x+i*4,y+7,x+i*4+1,y-5,"#d8c050",2); }
  else if(id==="snares"){ ell(x,y+2,6,4,"#a08868"); fillC(x+5,y-1,2.5,"#a08868"); ln(x+4,y-3,x+3,y-8,"#a08868",1.4); }
  else if(id==="smoking"){ ell(x,y+3,6,4,"#b05040"); ln(x-2,y-2,x-3,y-8,"rgba(220,220,220,.8)",1.5); ln(x+2,y-2,x+3,y-8,"rgba(220,220,220,.8)",1.5); }
  else if(id==="plough"){ ln(x-7,y-5,x+3,y+3,"#7a5530",2); pg([[x+1,y+2],[x+8,y+6],[x+3,y+7]],"#c8ccd4"); }
  else if(id==="spears"){ tool("spear",x-3,y+8,0.25,0.85); shieldAt(x+4,y+1,"round"); }
  else if(id==="fletching"){ ctx.save(); ctx.translate(x,y); ctx.rotate(-0.7); ln(-8,0,6,0,st,1.6); pg([[9,0],[5,-2.5],[5,2.5]],"#c8ccd4"); ln(-8,0,-10,-3,"#e04040",1.4); ln(-8,0,-10,3,"#e04040",1.4); ctx.restore(); }
  else if(id==="drills"){ shieldAt(x,y,"heater"); }
  else if(id==="chivalry"){ ctx.beginPath(); ctx.roundRect(x-5,y-6,10,11,2); ctx.fillStyle="#c8ccd4"; ctx.fill(); ln(x-3,y-1,x+3,y-1,"#202028",1.4); ctx.beginPath(); ctx.moveTo(x,y-6); ctx.quadraticCurveTo(x-8,y-10,x-9,y-3); ctx.strokeStyle="#c02828"; ctx.lineWidth=2; ctx.stroke(); }
  else if(id==="tales"){ fillC(x,y+4,4,"#ff8a20"); fillC(x,y+3,2,"#ffe070"); ln(x-6,y+8,x+6,y+6,"#5a3a20",2); }
  else if(id==="masonry"){ ctx.fillStyle="#a4a4ae"; ctx.fillRect(x-7,y-5,14,11); ctx.strokeStyle="#5a5a64"; ctx.lineWidth=1; ln(x-7,y,x+7,y,"#5a5a64",1); ln(x,y-5,x,y,"#5a5a64",1); ln(x-3,y,x-3,y+6,"#5a5a64",1); ln(x+4,y,x+4,y+6,"#5a5a64",1); }
  else if(id==="coinage"){ fillC(x-2,y+1,6,"#e8c040"); fillC(x+3,y-2,6,"#f8dc70"); }
  else if(id==="deep_mines"){ pg([[x-8,y+7],[x-8,y-1],[x,y-7],[x+8,y-1],[x+8,y+7]],"#5a4a3a"); ctx.beginPath(); ctx.arc(x,y+7,5,Math.PI,TAU); ctx.fillStyle="#1a1410"; ctx.fill(); fillC(x-4,y-1,1.6,"#e8a060"); fillC(x+3,y+1,1.6,"#e8c040"); }
  else if(id==="engineering"){ ln(x-7,y+7,x,y-7,"#a07850",2); ln(x+7,y+7,x,y-7,"#a07850",2); ln(x-4,y+1,x+4,y+1,"#a07850",1.6); ln(x,y-7,x+8,y-3,"#8a8a90",1.2); ctx.fillStyle="#a4a4ae"; ctx.fillRect(x+6,y-3,4,4); }
  else if(id==="herb_gardens"){ ln(x,y+7,x,y-2,"#4a8a3a",1.6); ell(x-3,y-2,3,2,"#6ab04a"); ell(x+3,y-4,3,2,"#6ab04a"); ell(x-2,y-6,2.5,1.8,"#8ad06a"); ln(x-7,y+7,x+7,y+7,"#6a4a2a",2); }
  else if(id==="windmills"){ ctx.fillStyle="#c8b090"; ctx.fillRect(x-3,y-1,6,9); for(let i=0;i<4;i++){ const a=i*Math.PI/2+0.4; ln(x,y-2,x+Math.cos(a)*9,y-2+Math.sin(a)*9,"#e8e0c8",2); } fillC(x,y-2,1.6,"#5a3a1a"); }
  else if(id==="siegecraft"){ ln(x-7,y+5,x+5,y-5,"#7a5530",3); fillC(x+5,y-5,3,"#8a8a90"); fillC(x-4,y+7,2.5,"#4a3a2a"); fillC(x+3,y+7,2.5,"#4a3a2a"); }
  else if(id==="watchfires"){ ln(x-5,y+8,x-3,y-1,"#7a5530",2); ln(x+5,y+8,x+3,y-1,"#7a5530",2); ctx.fillStyle="#6a4a2a"; ctx.fillRect(x-5,y-2,10,3); fillC(x,y-5,4,"#ff8a20"); fillC(x,y-6,2,"#ffe070"); }
  else if(id==="schooling"){ ctx.fillStyle="#d8ccb0"; ctx.fillRect(x-7,y-3,6,9); ctx.fillRect(x+1,y-3,6,9); ln(x,y-3,x,y+6,"#6a5a40",1.2); fillC(x,y-7,2.5,"#e8d0a0"); }
  else if(id==="festivals"){ ctx.beginPath(); ctx.roundRect(x-6,y-4,7,10,1); ctx.fillStyle="#b08850"; ctx.fill(); fillC(x-2.5,y-4,3.2,"#f4ecd8"); ctx.beginPath(); ctx.roundRect(x+1,y-2,6,8,1); ctx.fillStyle="#a07840"; ctx.fill(); fillC(x+4,y-2,2.8,"#f4ecd8"); }
  else if(id==="sawpits"){ ctx.fillStyle="#b08850"; ctx.fillRect(x-8,y,16,4); ln(x-6,y-6,x+6,y+6,"#c8ccd4",2); for(let i=-5;i<=5;i+=3) ln(x+i-1,y+i-1,x+i+1,y+i-2,"#8a8a90",1); }
  else if(id==="trade_routes"){ ln(x-8,y+5,x+8,y-5,"#c8a060",2); fillC(x-6,y+4,2.5,"#e8c040"); fillC(x+6,y-4,2.5,"#e8c040"); ctx.beginPath(); ctx.arc(x,y,4,0,TAU); ctx.strokeStyle="#e8e0c8"; ctx.lineWidth=1.2; ctx.stroke(); }
  else if(id==="weaving"){ ctx.strokeStyle="#e8dcc0"; ctx.lineWidth=1.3; ctx.strokeRect(x-7,y-6,14,12); for(let i=-4;i<=4;i+=4) ln(x+i,y-6,x+i,y+6,"#c8a0c8",1.2); for(let j=-3;j<=3;j+=3) ln(x-7,y+j,x+7,y+j,"#a080b0",1.2); }
  else if(id==="brewing"){ ell(x,y+1,6,7,"#8a5a30"); ln(x-6,y-2,x+6,y-2,"#4a3a2a",1.4); ln(x-6,y+4,x+6,y+4,"#4a3a2a",1.4); fillC(x,y-7,2,"#f0e0a0"); }
  else if(id==="toolmaking"){ tool("hammer",x-2,y+6,0.4,1.0); fillC(x+6,y-5,2,"#ffe070"); fillC(x+4,y-8,1.2,"#ffb040"); }
  else if(id==="banking"){ ctx.fillStyle="#6a5a4a"; ctx.fillRect(x-7,y-3,14,10); ctx.strokeStyle="#e8c040"; ctx.lineWidth=1.2; ctx.strokeRect(x-7,y-3,14,10); fillC(x,y+2,2,"#e8c040"); pg([[x-8,y-3],[x,y-9],[x+8,y-3]],"#8a7a6a"); }
  else if(id==="charter"){ ctx.fillStyle="#e8dcb8"; ctx.fillRect(x-6,y-7,12,14); ln(x-4,y-3,x+4,y-3,"#7a6a50",1); ln(x-4,y,x+4,y,"#7a6a50",1); fillC(x+3,y+5,3,"#b02a2a"); }
  ctx.restore();
}
function overlay(lines,y0=90,lh=26){
  rect(0,0,S.SCREEN_W,S.SCREEN_H,"rgba(10,10,15,.84)");
  let y=y0;
  lines.forEach((ln,i)=>{
    if(i===0){ text(ln,S.SCREEN_W/2,y,F.fh,COL.gold,true); y+=50; }
    else { text(ln,S.SCREEN_W/2,y,F.f,COL.text,true); y+=lh; }
  });
}

let last=performance.now();
let slowT=0, slowN=0;
function frame(now){
  const raw=(now-last)/1000, dt=Math.min(0.05,raw); last=now;
  if(!R.lowDetail && raw<0.5 && !G.help){ slowT+=raw; slowN++; if(slowN>=180){ if(slowT/slowN>1/34) R.lowDetail=true; slowT=0; slowN=0; } }   // under ~34 fps: simpler surfaces
  update(dt); const w=G.w; updateRender(dt,(G.paused||G.help||G.teching||w.state!=="playing")?0:dt*SPEEDS[G.speed_i]); drawWorld(); drawUI();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
cv.focus();
window.__camelot={G,S,World,R,describe};
