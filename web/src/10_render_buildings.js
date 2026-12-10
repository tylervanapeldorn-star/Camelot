// ---- buildings
function windows(l,y,w,n,lit){
  for(let i=0;i<n;i++){ const wx=l+w*(i+1)/(n+1)-2.5;
    ctx.fillStyle="#5a3a22"; ctx.fillRect(wx-2.2,y-0.5,1.8,6); ctx.fillRect(wx+5.4,y-0.5,1.8,6);   // shutters
    ctx.fillStyle=lit?"#ffd870":"#2a2018"; ctx.fillRect(wx,y,5,5);
    if(!lit){ ctx.fillStyle="rgba(150,180,210,.35)"; ctx.fillRect(wx+0.5,y+0.5,2,2); }
    ctx.strokeStyle="#3a2a1a"; ctx.lineWidth=0.8; ctx.strokeRect(wx,y,5,5); ln(wx+2.5,y,wx+2.5,y+5,"#3a2a1a",0.6); ln(wx,y+2.5,wx+5,y+2.5,"#3a2a1a",0.6);
    ctx.fillStyle="#7a6a58"; ctx.fillRect(wx-1,y+5,7,1.2); }
}
function house(l,t,w,h,o){
  const lit=isNight();
  const wallH=Math.max(12,h*0.5), wy=t+h-wallH, lift=o.lift||8;
  shadow(l+w/2+4,t+h,w*0.58,5);
  ctx.fillStyle=css(o.wall); ctx.fillRect(l+2,wy,w-4,wallH);
  texRect(o.stone?"stone":"plank",l+2,wy,w-4,wallH,o.stone?0.75:0.6,o.stone?0.5:0.55);
  ctx.fillStyle="rgba(0,0,0,.14)"; ctx.fillRect(l+w/2,wy,w/2-2,wallH);   // the shaded side
  ctx.fillStyle="#6a6258"; ctx.fillRect(l+1,t+h-3,w-2,3); texRect("stone",l+1,t+h-3,w-2,3,0.8,0.35);   // stone footing
  if(o.timber){ ctx.strokeStyle="rgba(60,40,25,.85)"; ctx.lineWidth=2; ctx.strokeRect(l+3,wy+1,w-6,wallH-2); for(let i=1;i<4;i++){ const xx=l+3+(w-6)*i/4; ln(xx,wy+1,xx,t+h-1,"rgba(60,40,25,.85)",1.5);} }
  windows(l+2,wy+wallH*0.25,w-4,o.win??2,lit);
  ctx.fillStyle="#3a2414"; ctx.fillRect(l+w/2-4,t+h-11,8,11);
  ln(l+w/2-1.3,t+h-11,l+w/2-1.3,t+h,"#24160c",0.6); ln(l+w/2+1.3,t+h-11,l+w/2+1.3,t+h,"#24160c",0.6);   // door planks and hinges
  ln(l+w/2-4,t+h-8,l+w/2-1,t+h-8,"#5a5a60",0.9); ln(l+w/2-4,t+h-3,l+w/2-1,t+h-3,"#5a5a60",0.9); fillC(l+w/2+2.4,t+h-5,0.8,"#c8a040");
  const rc=o.roof, roof=[[l-3,wy+2],[l+w+3,wy+2],[l+w-5,t-lift],[l+5,t-lift]];
  if(o.chimney){ ctx.fillStyle="#6a6058"; ctx.fillRect(l+w*0.25-3,t-lift-8,6,12); texRect("stone",l+w*0.25-3,t-lift-8,6,12,0.8,0.3); ctx.fillStyle="#3a3430"; ctx.fillRect(l+w*0.25-3.5,t-lift-9,7,2); }
  pg(roof,rc,"rgba(0,0,0,.35)");
  pg([[l+w/2,wy+2],[l+w+3,wy+2],[l+w-5,t-lift],[l+w/2,t-lift]],shade(rc,0.82));
  if(o.thatch) texPg("thatch",roof,l,t-lift,0.85,0.6);
  else if(o.tiles) texPg("shingle",roof,l,t-lift,0.8,0.55);
  else texPg("plank",roof,l,t-lift,0.5,0.5);
  pg([[l+5,t-lift],[l+w-5,t-lift],[l+w-3,t-lift+4],[l+3,t-lift+4]],"rgba(255,245,210,.13)");   // sun on the ridge
  if(o.thatch){ ctx.fillStyle=shade(rc,0.62); for(let xx=l-3;xx<l+w+3;xx+=3) ctx.fillRect(xx,wy+1.5,1.6,1.6+((xx*7)%3)); }   // ragged straw edge
  ln(l+5,t-lift,l+w-5,t-lift,shade(rc,0.55),2.4); ln(l+6,t-lift-0.8,l+w-6,t-lift-0.8,shade(rc,1.15),0.8);
  ctx.fillStyle="rgba(0,0,0,.25)"; ctx.fillRect(l+2,wy+2,w-4,2.5);   // shade under the eaves
}
function flag(x,y,col,h=18){
  ln(x,y,x,y-h,"#4a3a2a",1.5);
  const wv=Math.sin(R.time*4+x)*2;
  pg([[x,y-h],[x+11,y-h+2+wv*0.3],[x+10+wv*0.5,y-h+5],[x+11,y-h+8+wv*0.3],[x,y-h+7]],col);
}
function drawHall(b,sx,sy){
  const w=G.w, l=sx-b.w/2, t=sy-b.h/2, tier=w.tier, lit=isNight();
  ctx.fillStyle="rgba(120,100,70,.35)"; ctx.fillRect(l-4,t-2,b.w+8,b.h+6);
  if(tier===0){ // camp: a tent and a fire
    shadow(sx,t+b.h,b.w*0.5,6);
    pg([[l+8,t+b.h],[sx,t+6],[l+b.w-8,t+b.h]],"#c8b48a","#6a5a40"); pg([[sx,t+6],[l+b.w-8,t+b.h],[sx+6,t+b.h]],"#a89470");
    pg([[sx-7,t+b.h],[sx,t+b.h-22],[sx+7,t+b.h]],"#3a2a1a"); ln(sx,t+6,sx,t-4,"#5a4030",2); flag(sx,t-4,"#b03030",10);
    const fx=l+b.w+6, fy=t+b.h-2;
    for(let i=0;i<6;i++){ const a=i*TAU/6; fillC(fx+Math.cos(a)*7,fy+Math.sin(a)*3,2,"#7a7a80"); }
    ln(fx-5,fy,fx+5,fy-2,"#5a3a20",2); ln(fx-5,fy-2,fx+5,fy,"#5a3a20",2);
    const fl=1+0.2*Math.sin(R.time*18); pg([[fx-4,fy-1],[fx,fy-12*fl],[fx+4,fy-1]],"#ff8a20"); pg([[fx-2,fy-1],[fx,fy-7*fl],[fx+2,fy-1]],"#ffe070");
    for(let i=0;i<3;i++) ell(l+14+i*12,t+b.h+6,5,2.4,["#8a6a4a","#6a5a3a","#9a7a50"][i]);
  } else if(tier<=2){ // wooden longhouse / timber hall
    house(l,t+8,b.w,b.h-8,{wall:tier===1?"#9a7650":"#b08a60",roof:tier===1?"#c8a860":"#9a5a3a",thatch:tier===1,tiles:tier===2,timber:true,win:tier+2,lift:14,chimney:true});
    flag(l+b.w-8,t-4,"#b03030",14);
    if(tier===2) flag(l+8,t-4,"#3050a0",14);
  } else { // stone hall, keep, castle
    const towers=tier===3?0:(tier===4?2:4), stoneC=tier>=5?"#c4c0b8":"#aaa69c";
    shadow(sx+4,t+b.h,b.w*0.62,7);
    const wallH=b.h*0.62, wy=t+b.h-wallH;
    ctx.fillStyle=stoneC; ctx.fillRect(l+6,wy,b.w-12,wallH);
    texRect("stone",l+6,wy,b.w-12,wallH,0.8,0.6); ctx.fillStyle="rgba(0,0,0,.12)"; ctx.fillRect(sx,wy,b.w/2-6,wallH);
    if(tier===3){ pg([[l+2,wy+2],[l+b.w-2,wy+2],[l+b.w-10,t-8],[l+10,t-8]],"#7a4a30","rgba(0,0,0,.3)"); pg([[sx,wy+2],[l+b.w-2,wy+2],[l+b.w-10,t-8],[sx,t-8]],"#653c28"); texPg("shingle",[[l+2,wy+2],[l+b.w-2,wy+2],[l+b.w-10,t-8],[l+10,t-8]],l,t-8,0.8,0.6); }
    else { // crenellated top and a central keep
      ctx.fillStyle=shade([170,166,156],0.95); ctx.fillRect(l+6,wy-6,b.w-12,6);
      for(let xx=l+6;xx<l+b.w-8;xx+=8) ctx.fillRect(xx,wy-11,5,5);
      const kw=b.w*0.42, kl=sx-kw/2, kt=t-22;
      ctx.fillStyle=shade([190,186,176],tier>=5?1.05:0.95); ctx.fillRect(kl,kt,kw,wy-kt); texRect("stone",kl,kt,kw,wy-kt,0.75,0.55); ctx.fillStyle="rgba(0,0,0,.13)"; ctx.fillRect(sx,kt,kw/2,wy-kt); ctx.fillStyle=shade([190,186,176],tier>=5?1.05:0.95);
      for(let xx=kl;xx<kl+kw-3;xx+=7) ctx.fillRect(xx,kt-5,4,5);
      windows(kl,kt+8,kw,2,lit); flag(sx,kt-5,tier>=5?"#e8c040":"#b03030",22);
    }
    windows(l+6,wy+wallH*0.3,b.w-12,tier+1,lit);
    pg([[sx-9,t+b.h],[sx-9,t+b.h-14],[sx,t+b.h-20],[sx+9,t+b.h-14],[sx+9,t+b.h]],"#3a2414");
    ctx.strokeStyle="#1a1008"; ctx.lineWidth=1; for(let k=-6;k<=6;k+=4) ln(sx+k,t+b.h-16,sx+k,t+b.h,"#1a1008",1);
    const tp=[];
    if(towers>=2) tp.push([l+4,t+b.h-4],[l+b.w-4,t+b.h-4]);
    if(towers>=4) tp.unshift([l+4,wy+4],[l+b.w-4,wy+4]);
    for(const [tx,ty] of tp){
      const tr=11, th=34;
      shadow(tx+2,ty+2,tr+2,4);
      ctx.fillStyle=stoneC; ctx.fillRect(tx-tr,ty-th,tr*2,th); texRect("stone",tx-tr,ty-th,tr*2,th,0.8,0.5); ctx.fillStyle=stoneC;
      ctx.fillStyle="rgba(0,0,0,.15)"; ctx.fillRect(tx,ty-th,tr,th);
      if(tier>=5){ pg([[tx-tr-2,ty-th],[tx+tr+2,ty-th],[tx,ty-th-18]],"#3a5aa0"); flag(tx,ty-th-18,"#e8c040",8); }
      else { ctx.fillStyle=stoneC; for(let xx=tx-tr;xx<tx+tr-2;xx+=6) ctx.fillRect(xx,ty-th-4,4,4); }
      ctx.fillStyle=lit?"#ffd870":"#2a2018"; ctx.fillRect(tx-1.5,ty-th+10,3,6);
    }
  }
}
function drawSite(b,sx,sy){
  // construction site: staked-out ground, the finished part rising from the bottom, scaffold poles
  const l=sx-b.w/2, t=sy-b.h/2, spec=S.BUILDINGS[b.kind], f=b.build_frac, wall=spec.wall;
  ctx.fillStyle="rgba(120,90,55,.55)"; ctx.fillRect(l,t,b.w,b.h);
  const done=b.h*f; ctx.fillStyle=css(shade(spec.color,0.9)); ctx.fillRect(l,t+b.h-done,b.w,done);
  ctx.fillStyle="rgba(0,0,0,.18)"; for(let yy=t+b.h-done+4;yy<t+b.h;yy+=6) ctx.fillRect(l,yy,b.w,1);
  if(!wall){
    for(let xx=l+3;xx<=l+b.w-2;xx+=Math.max(10,(b.w-6)/3)) ln(xx,t+b.h,xx,t-10,"#c8a060",2);
    for(let yy=t+b.h-8;yy>t-10;yy-=12) ln(l+2,yy,l+b.w-2,yy,"#b08850",1.5);
    ln(l+2,t+b.h-4,l+b.w-2,t-6,"#a07840",1.2);
  }
  ctx.strokeStyle="rgba(240,215,150,.8)"; ctx.setLineDash([4,3]); ctx.lineWidth=1; ctx.strokeRect(l+.5,t+.5,b.w-1,b.h-1); ctx.setLineDash([]);
  if(!wall){ fillC(l+b.w-6,t+b.h+3,3,"#9a9aa6"); ctx.fillStyle="#8a6038"; ctx.fillRect(l+2,t+b.h,10,3); ctx.fillRect(l+3,t+b.h-3,10,3); }
  bar(sx-20,t-(wall?8:18),40,f,[240,200,80]);
}
function drawWater(b,sx,sy,l,t){   // a moat cell (or the water under a drawbridge), with banks where the water ends
  const w=G.w, g=S.WALL_GRID;
  if(!R.waterKeys){ R.waterKeys=new Set(); for(const o of w.buildings) if((o.kind==="moat"||o.kind==="drawbridge")&&o.built) R.waterKeys.add(Math.round(o.x/g)+","+Math.round(o.y/g)); }
  const gx=Math.round(b.x/g), gy=Math.round(b.y/g), has=(dx,dy)=>R.waterKeys.has((gx+dx)+","+(gy+dy));
  ctx.fillStyle="#2e6a92"; ctx.fillRect(l-0.5,t-0.5,b.w+1,b.h+1);
  ctx.fillStyle="rgba(120,180,215,.35)"; const ph=R.time*1.5+b.x*0.05+b.y*0.03;
  for(let i=0;i<2;i++){ const yy=t+7+i*12+Math.sin(ph+i)*2; ctx.fillRect(l+4+((i*9+gx*5)%12),yy,8,1.3); }
  ctx.fillStyle="#6a5236";   // muddy banks where the water ends
  if(!has(0,-1)) ctx.fillRect(l,t,b.w,3);
  if(!has(0,1)) ctx.fillRect(l,t+b.h-3,b.w,3);
  if(!has(-1,0)) ctx.fillRect(l,t,3,b.h);
  if(!has(1,0)) ctx.fillRect(l+b.w-3,t,3,b.h);
  if(b.kind!=="drawbridge") return;
  const hz=Math.abs(b.x-w.hall.x)>Math.abs(b.y-w.hall.y);   // the bridge runs toward the hall
  if(!b.raised){
    ctx.fillStyle="#9a7046"; if(hz) ctx.fillRect(l-2,t+3,b.w+4,b.h-6); else ctx.fillRect(l+3,t-2,b.w-6,b.h+4);
    ctx.strokeStyle="rgba(60,40,20,.6)"; ctx.lineWidth=1;
    for(let i=1;i<6;i++){ ctx.beginPath(); if(hz){ const xx=l-2+i*(b.w+4)/6; ctx.moveTo(xx,t+3); ctx.lineTo(xx,t+b.h-3); } else { const yy=t-2+i*(b.h+4)/6; ctx.moveTo(l+3,yy); ctx.lineTo(l+b.w-3,yy); } ctx.stroke(); }
    if(hz){ ln(l-2,t+3,l+b.w+2,t+3,"#5a3a20",1.5); ln(l-2,t+b.h-3,l+b.w+2,t+b.h-3,"#5a3a20",1.5); } else { ln(l+3,t-2,l+3,t+b.h+2,"#5a3a20",1.5); ln(l+b.w-3,t-2,l+b.w-3,t+b.h+2,"#5a3a20",1.5); }
  } else {   // hauled up against the gate: a tall plank wall and taut chains, open water below
    const ix=Math.sign(w.hall.x-b.x), iy=Math.sign(w.hall.y-b.y);
    const ex=hz?sx+ix*b.w/2:sx, ey=hz?sy:sy+iy*b.h/2;
    ctx.fillStyle="#7a5430"; if(hz) ctx.fillRect(ex-3,t-16,6,b.h+16); else ctx.fillRect(l+3,ey-22,b.w-6,22);
    ln(ex,t-16,sx-ix*8,sy-4,"#4a4a52",1); ln(ex,t-10,sx-ix*8,sy+4,"#4a4a52",1);
  }
}
function drawBuilding(b,sx,sy){
  const w=G.w, l=sx-b.w/2, t=sy-b.h/2, k=b.kind, spec=S.BUILDINGS[k], lit=isNight();
  if(!b.built){ drawSite(b,sx,sy); return; }
  if(b===w.hall) drawHall(b,sx,sy);
  else if(k==="hut") house(l,t,b.w,b.h,{wall:"#a88058",roof:"#c8a860",thatch:true,win:1,chimney:true});
  else if(k==="farm"){
    const g=b.workers.length?Math.min(1,b.workers.reduce((a,s)=>a+Math.max(0,s.timer),0)/b.workers.length/G.w.farm_time):0.3;
    ctx.fillStyle="#6a4a2c"; ctx.fillRect(l,t,b.w,b.h); texRect("noise",l,t,b.w,b.h,0.6,0.4);
    const crop=[Math.round(90+120*g),Math.round(150+30*g),Math.round(50-10*g)];
    for(let i=0;i<6;i++){ const yy=t+6+i*(b.h-10)/5; ln(l+4,yy,l+b.w-4,yy,"#4e3620",2);
      for(let xx=l+7;xx<l+b.w-4;xx+=7){ const sw=Math.sin(R.time*2+xx*0.2)*1; ln(xx,yy,xx+sw,yy-4-2*g,crop,2); } }
    for(let xx=l;xx<=l+b.w;xx+=12){ ln(xx,t-2,xx,t+3,"#8a6a40",2); ln(xx,t+b.h-2,xx,t+b.h+3,"#8a6a40",2); }
    ln(l,t,l+b.w,t,"#a08050",1.5); ln(l,t+b.h,l+b.w,t+b.h,"#a08050",1.5);
    if(b.workers.length===0 && !lit){ // scarecrow
      ln(l+b.w-12,t+b.h-6,l+b.w-12,t+b.h-26,"#6a4a2a",2); ln(l+b.w-19,t+b.h-20,l+b.w-5,t+b.h-20,"#6a4a2a",2); fillC(l+b.w-12,t+b.h-28,3,"#d8b860");
    }
  }
  else if(k==="palisade"){
    shadow(sx+3,t+b.h,b.w*0.55,4);
    for(let i=0;i<4;i++){ const xx=l+1+i*6.7, c=i%2?"#8a6038":"#7a5430"; ctx.fillStyle=c; ctx.fillRect(xx,t-6,6,b.h+6); pg([[xx,t-6],[xx+6,t-6],[xx+3,t-11]],shade([138,96,56],1.1)); ctx.fillStyle="rgba(0,0,0,.18)"; ctx.fillRect(xx+4,t-6,2,b.h+6); }
    ln(l,t+b.h*0.35,l+b.w,t+b.h*0.35,"#5a3a20",2);
  }
  else if(k==="stonewall"){
    shadow(sx+3,t+b.h,b.w*0.55,4);
    ctx.fillStyle="#9a9aa4"; ctx.fillRect(l,t-8,b.w,b.h+8); ctx.fillStyle="#b4b4be"; ctx.fillRect(l,t-8,b.w,6);
    ctx.fillStyle="#9a9aa4"; ctx.fillRect(l+1,t-13,7,5); ctx.fillRect(l+b.w-8,t-13,7,5); ctx.fillRect(l+11,t-13,6,5);
    for(let yy=t-2;yy<t+b.h;yy+=6){ ln(l,yy,l+b.w,yy,"rgba(50,50,60,.35)",1); for(let xx=l+((yy/6|0)%2)*7;xx<l+b.w;xx+=14) ln(xx,yy,xx,yy+6,"rgba(50,50,60,.35)",1); }
  }
  else if(k==="moat"||k==="drawbridge") drawWater(b,sx,sy,l,t);
  else if(k==="gate"){   // a gatehouse in the wall: open by day, doors shut when raiders come
    const stone=w.tier>=S.STONE_FROM_TIER, shut=b.raised;
    shadow(sx+3,t+b.h,b.w*0.6,4);
    if(stone){ ctx.fillStyle="#9a9aa4"; ctx.fillRect(l-2,t-14,b.w+4,b.h+14); ctx.fillStyle="#b4b4be"; ctx.fillRect(l-2,t-14,b.w+4,5);
      ctx.fillStyle="#9a9aa4"; for(const xx of [l-2,l+8,l+b.w-6]) ctx.fillRect(xx,t-19,6,5);
      for(let yy=t-8;yy<t+b.h;yy+=6) ln(l-2,yy,l+b.w+2,yy,"rgba(50,50,60,.3)",1); }
    else { ctx.fillStyle="#7a5430"; ctx.fillRect(l-2,t-12,b.w+4,b.h+12); for(let xx=l-2;xx<l+b.w+2;xx+=5){ ctx.fillStyle="rgba(0,0,0,.15)"; ctx.fillRect(xx+3,t-12,1.5,b.h+12); }
      pg([[l-4,t-12],[l+b.w+4,t-12],[sx,t-24]],"#5a3a20"); }
    // the arch
    ctx.beginPath(); ctx.moveTo(sx-8,t+b.h); ctx.lineTo(sx-8,t+4); ctx.arc(sx,t+4,8,Math.PI,0); ctx.lineTo(sx+8,t+b.h); ctx.closePath();
    ctx.fillStyle=shut?"#6a4426":"#2a1e14"; ctx.fill();
    if(shut){ ln(sx,t-3,sx,t+b.h,"#3a2614",1.2); for(const yy of [t+6,t+b.h-6]) ln(sx-8,yy,sx+8,yy,"#3a3a40",1.6); fillC(sx-2,t+b.h/2,1,"#c8c8d0"); fillC(sx+2,t+b.h/2,1,"#c8c8d0"); }
    else { for(let xx=sx-6;xx<=sx+6;xx+=3) ln(xx,t-3,xx,t+3,"#4a4a52",1); ln(sx-8,t+3,sx+8,t+3,"#4a4a52",1); }   // portcullis drawn up
    if(lit){ fillC(l+1,t-4,2,"#ffcf60"); fillC(l+b.w-1,t-4,2,"#ffcf60"); }
  }
  else if(k==="spikes"){   // a shallow pit with sharpened stakes; blunted when worn down
    const worn=b.hp<S.SPIKE_WEAR;
    ell(sx,sy+2,b.w/2,b.h/2.6,"rgba(60,42,26,.75)");
    for(let i=0;i<5;i++){ const xx=l+3+i*4, lean=(i%2?1:-1)*2, top=worn?4:8+(i%2)*2;
      ln(xx,sy+5,xx+lean,sy+5-top,worn?"#6a5a48":"#b89a70",2); if(!worn) fillC(xx+lean,sy+5-top,0.9,"#e8dcc0"); }
  }
  else if(k==="belltower"){
    shadow(sx+3,t+b.h,b.w*0.6,5);
    ctx.fillStyle="#8a7258"; ctx.fillRect(l+5,t-30,b.w-10,b.h+30); ctx.fillStyle="#a08868"; ctx.fillRect(l+5,t-30,4,b.h+30);
    ctx.fillStyle="#2a2018"; ctx.fillRect(l+8,t-26,b.w-16,13);
    const ring=w.bellLevel() && w.raiders().some(e=>dist(e.x,e.y,w.hall.x,w.hall.y)<w.radius+60), sw=ring?Math.sin(R.time*9)*3:0;
    pg([[sx-5+sw,t-14],[sx+5+sw,t-14],[sx+3+sw,t-24],[sx-3+sw,t-24]],"#d8b048"); fillC(sx+sw,t-13,1.6,"#8a6a28");
    pg([[l+2,t-30],[l+b.w-2,t-30],[sx,t-44]],"#6a4030"); ln(sx,t-44,sx,t-50,"#4a3020",1.5);
    if(ring && Math.sin(R.time*9)>0.6){ ctx.strokeStyle="rgba(255,230,150,.6)"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(sx,t-18,14+(R.time*30)%10,-2.4,-0.7); ctx.stroke(); }
  }
  else if(k==="catapult"){
    shadow(sx+3,t+b.h,b.w*0.6,5);
    rect(l+4,sy+2,b.w-8,8,"#6a4a2a"); for(const wx of [l+8,l+b.w-8]){ fillC(wx,sy+11,5,"#4a3420"); fillC(wx,sy+11,2,"#8a6a40"); }
    ln(l+10,sy+2,sx,t+4,"#7a5a34",3); ln(l+b.w-10,sy+2,sx,t+4,"#7a5a34",3);
    const cd=b.cooldown/S.BUILDINGS.catapult.rate, a=-0.6-1.6*Math.max(0,cd-0.75)*4;   // the arm snaps up when it throws, then winds back
    const ax=sx+Math.cos(a)*24, ay=t+4+Math.sin(a)*24; ln(sx-Math.cos(a)*8,t+4-Math.sin(a)*8,ax,ay,"#8a6438",3);
    if(cd<0.75) fillC(ax,ay,3.5,"#8a8a90");
  }
  else if(k==="tower"){
    shadow(sx+3,t+b.h,b.w*0.6,5);
    ctx.fillStyle="#8a8278"; ctx.fillRect(l+4,t-24,b.w-8,b.h+24); texRect("stone",l+4,t-24,b.w-8,b.h+24,0.8,0.45);
    ctx.fillStyle="rgba(0,0,0,.15)"; ctx.fillRect(sx,t-24,b.w/2-4,b.h+24);
    ctx.fillStyle="#7a5a38"; ctx.fillRect(l,t-30,b.w,7); texRect("plank",l,t-30,b.w,7,0.6,0.5);
    for(let xx=l;xx<l+b.w-3;xx+=7){ ctx.fillStyle="#6a4a2c"; ctx.fillRect(xx,t-36,4,6); }
    ctx.fillStyle=lit?"#ffd870":"#2a2018"; ctx.fillRect(sx-2,t-10,4,7);
    person(sx,t-28,{body:"#4a6aa0",skin:"#e0ac84",hat:"helm",tool:"spear",dir:1,scale:0.8,swing:b.cooldown>S.BUILDINGS.tower.rate-0.2?-0.6:0});
  }
  else if(k==="sawmill"){
    const busy=b.workers.some(o=>o.working);
    shadow(sx+3,t+b.h,b.w*0.6,5);
    ctx.fillStyle="#5a3a20"; for(const px of [l+3,l+b.w-6]) ctx.fillRect(px,t+6,3,b.h-6);   // open shed
    pg([[l-4,t+10],[l+b.w+4,t+10],[l+b.w-4,t-6],[l+4,t-6]],"#8a5a34","rgba(0,0,0,.35)"); for(let xx=l;xx<l+b.w;xx+=6) ln(xx,t+9,xx+3,t-5,"#6a4428",1);
    ctx.fillStyle="#7a5a38"; ctx.fillRect(l+8,t+b.h-14,b.w-20,5);   // sawbench
    ell(l+b.w*0.42,t+b.h-17,10,3.5,"#9a6a3a"); fillC(l+b.w*0.42-10,t+b.h-17,3.5,"#c89a64");   // log
    const cx=l+b.w*0.62, cy=t+b.h-18, ang=busy?R.time*14:0; fillC(cx,cy,6,"#c0c4cc");
    for(let i=0;i<8;i++){ const a2=ang+i*TAU/8; ln(cx+Math.cos(a2)*5,cy+Math.sin(a2)*5,cx+Math.cos(a2)*7.5,cy+Math.sin(a2)*7.5,"#9aa0aa",1.5); } fillC(cx,cy,1.5,"#5a5a60");
    for(let i=0;i<3;i++){ ctx.fillStyle=i%2?"#d8b07a":"#c8a064"; ctx.fillRect(l+b.w-14,t+b.h-4-i*3.5,16,3); }   // plank pile
    if(busy && rnd()<0.2) part(cx,cy+4,{vy:-6,vx:(rnd()-.5)*20,life:0.6,size:1.6,col:"rgba(230,200,150,.8)"});
  }
  else if(k==="pasture"){
    ell(sx,t+b.h*0.55,b.w*0.52,b.h*0.42,"#7aa850");
    ctx.strokeStyle="#7a5a36"; ctx.lineWidth=2; ctx.strokeRect(l+1,t+4,b.w-2,b.h-6); ctx.lineWidth=1; ctx.strokeRect(l+1,t+10,b.w-2,b.h-18);
    for(let xx=l+1;xx<=l+b.w;xx+=12){ ctx.fillStyle="#6a4a2a"; ctx.fillRect(xx-1.5,t+1,3,7); ctx.fillRect(xx-1.5,t+b.h-6,3,7); }
    const n=2+b.level;
    for(let i=0;i<n;i++){ const h2=hash(b.x+i*7,b.y), ox=l+10+((h2*997)%1)*(b.w-24), oy=t+14+((h2*331)%1)*(b.h-26), bob=Math.sin(R.time*2+i*1.7)*0.8, d=(i%2?1:-1);
      ell(ox+1,oy+5,6,2,"rgba(0,0,0,.18)"); ell(ox,oy+bob,6,4.2,"#f2efe4"); fillC(ox-3,oy-1+bob,2.4,"#f8f6ee"); fillC(ox+2,oy-1.5+bob,2.6,"#f8f6ee"); fillC(ox+d*6,oy-1+bob,2.2,"#3a3430"); }
  }
  else if(k==="brickworks"){
    const busy=b.workers.some(o=>o.working);
    shadow(sx+3,t+b.h,b.w*0.6,5);
    ctx.beginPath(); ctx.ellipse(l+b.w*0.4,t+b.h-2,b.w*0.34,b.h*0.62,0,Math.PI,TAU); ctx.fillStyle="#a85a3c"; ctx.fill(); ctx.strokeStyle="rgba(60,25,15,.6)"; ctx.stroke();   // kiln dome
    for(let i=1;i<4;i++){ ctx.beginPath(); ctx.ellipse(l+b.w*0.4,t+b.h-2,b.w*0.34*(1-i*0.06),b.h*0.62*i/4,0,Math.PI,TAU); ctx.strokeStyle="rgba(80,35,20,.35)"; ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(l+b.w*0.4,t+b.h-2,7,8,0,Math.PI,TAU); ctx.fillStyle=busy?`rgba(255,${150+Math.sin(R.time*9)*40|0},60,1)`:"#2a1a14"; ctx.fill();
    ctx.fillStyle="#7a4a36"; ctx.fillRect(l+b.w*0.4+4,t-8,7,14);   // chimney
    if(busy && rnd()<0.12) part(l+b.w*0.4+7,t-10,{vy:-16,vx:(rnd()-.5)*4,life:1.8,size:3.5,col:"rgba(120,110,105,.5)",shrink:false});
    for(let r2=0;r2<3;r2++) for(let c2=0;c2<3-r2;c2++){ ctx.fillStyle=(r2+c2)%2?"#c05a3e":"#b04e34"; ctx.fillRect(l+b.w-22+c2*7+r2*3.5,t+b.h-5-r2*4,6,3.5); }
  }
  else if(k==="weavery"){
    house(l,t,b.w,b.h,{wall:"#c8b8d8",roof:"#6a4a8a",win:1,timber:true});
    const lx=l+b.w+2, busy=b.workers.some(o=>o.working);   // loom out front
    ln(lx,t+b.h,lx,t+b.h-16,"#6a4a2a",2); ln(lx+12,t+b.h,lx+12,t+b.h-16,"#6a4a2a",2); ln(lx-1,t+b.h-16,lx+13,t+b.h-16,"#6a4a2a",2);
    for(let i=1;i<6;i++) ln(lx+i*2,t+b.h-15,lx+i*2,t+b.h-4,"rgba(240,236,250,.8)",0.8);
    ctx.fillStyle="#a888d0"; ctx.fillRect(lx+1,t+b.h-4-(busy?(R.time*2%6):3),10,3);
    ell(l+6,t+b.h+3,4,2,"#9070c0"); ell(l+14,t+b.h+3,4,2,"#c0a050");   // cloth bolts
  }
  else if(k==="brewery"){
    house(l,t,b.w,b.h,{wall:"#b89060",roof:"#6a3a22",win:1,chimney:true});
    const busy=b.workers.some(o=>o.working);
    if(busy && rnd()<0.08) part(l+b.w*0.25,t-10,{vy:-14,vx:(rnd()-.5)*4,life:1.6,size:3,col:"rgba(230,230,220,.5)",shrink:false});
    for(let i=0;i<3;i++){ const bx2=l+b.w+4+(i%2)*9, by2=t+b.h-4-Math.floor(i/2)*9;   // barrels
      ell(bx2,by2,4.5,5.5,"#8a5a2a"); ln(bx2-4.5,by2-2,bx2+4.5,by2-2,"#4a3a2a",1); ln(bx2-4.5,by2+2,bx2+4.5,by2+2,"#4a3a2a",1); }
    ln(l+3,t+b.h*0.5,l+3,t+b.h,"#4a7a3a",1.5); fillC(l+3,t+b.h*0.55,2,"#8ac060"); fillC(l+4,t+b.h*0.72,2,"#8ac060");   // hops
  }
  else if(k==="workshop"){
    house(l,t,b.w,b.h,{wall:"#9a9a9a",roof:"#4a4a58",win:1,stone:true,chimney:true});
    const busy=b.workers.some(o=>o.working);
    ctx.fillStyle="#5a4a3a"; ctx.fillRect(l+b.w+1,t+b.h-9,14,4); ctx.fillRect(l+b.w+2,t+b.h-5,2,5); ctx.fillRect(l+b.w+12,t+b.h-5,2,5);   // bench
    ln(l+b.w+4,t+b.h-10,l+b.w+9,t+b.h-14,"#8a6a40",1.5); ln(l+b.w+9,t+b.h-14,l+b.w+11,t+b.h-12,"#b0b8c4",2);   // tools on the bench
    ln(l+6,t+b.h*0.6,l+6,t+b.h*0.6+8,"#b0b8c4",1.5); ln(l+10,t+b.h*0.6,l+10,t+b.h*0.6+7,"#8a6a40",1.5);   // tools on the wall
    if(busy && rnd()<0.25) part(l+b.w+9,t+b.h-11,{vy:-20-rnd()*20,vx:(rnd()-.5)*30,life:0.35,size:1.4,col:"#ffd070"});
  }
  else if(k==="fletchery"){
    house(l,t,b.w,b.h,{wall:"#b89a6a",roof:"#6a4a2a",win:1});
    ctx.beginPath(); ctx.arc(l+b.w*0.35,t+b.h*0.62,8,-1.3,1.3); ctx.strokeStyle="#7a4a20"; ctx.lineWidth=2.5; ctx.stroke();   // a bow on the wall
    ln(l+b.w*0.35+2.2,t+b.h*0.62-7.7,l+b.w*0.35+2.2,t+b.h*0.62+7.7,"#e8e0d0",0.8);
    for(let i=0;i<4;i++) ln(l+b.w+3+i*3,t+b.h-2,l+b.w+3+i*3,t+b.h-14,"#c8a070",1.2);   // a sheaf of staves
  }
  else if(k==="weaponsmith"||k==="armorsmith"){
    house(l,t,b.w,b.h,{wall:k==="armorsmith"?"#8a8a96":"#7a7070",roof:"#3a3a44",win:1,stone:true,chimney:true});
    const busy=b.workers.some(o=>o.working);
    ctx.fillStyle="#3a3a40"; ctx.fillRect(l+b.w+2,t+b.h-8,12,5); ctx.fillRect(l+b.w+5,t+b.h-3,6,3);   // anvil
    if(k==="weaponsmith"){ ln(l+5,t+b.h*0.5,l+15,t+b.h*0.5+10,"#e0e4ec",2); ln(l+15,t+b.h*0.5,l+5,t+b.h*0.5+10,"#e0e4ec",2); }   // crossed swords
    else { fillC(l+10,t+b.h*0.6,5,"#b0b6c2"); ctx.fillStyle="#2a2a30"; ctx.fillRect(l+6,t+b.h*0.6-1,8,2); }   // a helm
    if(busy && rnd()<0.3) part(l+b.w+8,t+b.h-9,{vy:-20-rnd()*20,vx:(rnd()-.5)*30,life:0.35,size:1.4,col:"#ffb040"});
  }
  else if(k==="outpost"){
    shadow(sx+3,t+b.h,b.w*0.62,5);
    for(let xx=l-4;xx<=l+b.w+2;xx+=6){ ctx.fillStyle=(xx/6)%2?"#7a5a36":"#6a4c2c"; ctx.fillRect(xx,t+b.h*0.45,5,b.h*0.55); pg([[xx,t+b.h*0.45],[xx+5,t+b.h*0.45],[xx+2.5,t+b.h*0.45-5]],"#8a6a42"); }   // stockade
    ctx.fillStyle="#7a5a38"; ctx.fillRect(sx-9,t-14,18,b.h*0.6+14); ctx.fillStyle="rgba(0,0,0,.18)"; ctx.fillRect(sx,t-14,9,b.h*0.6+14);
    ln(sx-9,t-2,sx+9,t+10,"#5a3a20",1.5); ln(sx+9,t-2,sx-9,t+10,"#5a3a20",1.5);
    ctx.fillStyle="#6a4a2c"; ctx.fillRect(sx-13,t-20,26,6); pg([[sx-14,t-20],[sx+14,t-20],[sx,t-36]],"#8a4a32","rgba(0,0,0,.3)");
    ctx.fillStyle="#3a2414"; ctx.fillRect(sx-5,t+b.h-12,10,12);
    ln(sx,t-36,sx,t-52,"#4a3a2a",1.5); flag(sx,t-36,"#3a70c0",16);
    if(isNight()) fillC(sx+12,t+b.h*0.5,2.5,"#ffc860");
  }
  else if(k==="storehouse"){
    house(l,t,b.w,b.h,{wall:"#8a6440",roof:"#7a5a38",tiles:true,win:0});
    ctx.fillStyle="#6a4a2a"; ctx.fillRect(l+b.w-4,t+b.h-12,10,10); ctx.strokeStyle="#3a2414"; ctx.strokeRect(l+b.w-4,t+b.h-12,10,10); ln(l+b.w-4,t+b.h-12,l+b.w+6,t+b.h-2,"#3a2414",1);
    ell(l-2,t+b.h-5,4,6,"#7a5030"); ln(l-6,t+b.h-7,l+2,t+b.h-7,"#3a2a1a",1); ln(l-6,t+b.h-3,l+2,t+b.h-3,"#3a2a1a",1);
    if(w.res.wood>30){ for(let i=0;i<3;i++) ell(l+b.w/2-8+i*6,t+b.h+5,3,3,"#a07040"); }
  }
  else if(k==="tavern"){
    house(l,t,b.w,b.h,{wall:"#e0d0b0",roof:"#9a3a2a",tiles:true,timber:true,win:3,chimney:true});
    ln(l+b.w-6,t+b.h*0.55,l+b.w+6,t+b.h*0.55,"#4a3020",2);
    const sw=Math.sin(R.time*2)*1.5; ctx.fillStyle="#c89040"; ctx.fillRect(l+b.w+1+sw,t+b.h*0.55+2,9,7); fillC(l+b.w+5.5+sw,t+b.h*0.55+5.5,2,"#6a3a1a");
    ell(l-4,t+b.h-4,4,5,"#7a5030");
  }
  else if(k==="barracks"){
    house(l,t,b.w,b.h,{wall:"#9a9088",roof:"#8a2a2a",tiles:true,stone:true,win:3});
    flag(l+6,t-6,"#b02a2a",20); flag(l+b.w-6,t-6,"#b02a2a",20);
    ln(l-6,t+b.h,l-6,t+b.h-14,"#5a3a20",1.5); for(const dx of [-9,-6,-3]) tool("spear",l+dx,t+b.h,0,0.8);
  }
  else if(k==="bakery"){
    house(l,t,b.w,b.h,{wall:"#c8a070",roof:"#9a4a32",win:1,chimney:true});
    const lit2=b.workers.some(o=>o.working); fillC(sx,t+b.h-9,6,lit2?"#f8a040":"#4a3020"); ctx.fillStyle="#5a3a22"; ctx.fillRect(sx-7,t+b.h-4,14,4);
    if(lit2 && rnd()<0.08) part(l+b.w-9,t-10,{vy:-14,vx:(rnd()-.5)*4,life:1.6,size:3,col:"rgba(220,220,220,.5)",shrink:false});
    ell(l+8,t+b.h+3,5,2,"#d8b070"); ell(l+15,t+b.h+3,4,2,"#c89858");   // loaves on the sill
  }
  else if(k==="mine"){
    shadow(sx+3,t+b.h,b.w*0.58,5);
    pg([[l,t+b.h],[l+6,t+8],[sx-4,t],[sx+8,t+3],[l+b.w-4,t+10],[l+b.w,t+b.h]],"#6a645e","#3a3430");   // hillside
    pg([[sx-4,t],[sx+8,t+3],[sx+2,t+12],[sx-8,t+10]],"#8a827a");
    pg([[sx-11,t+b.h],[sx-11,t+b.h-17],[sx,t+b.h-24],[sx+11,t+b.h-17],[sx+11,t+b.h]],"#1a1410");   // tunnel
    ln(sx-12,t+b.h,sx-12,t+b.h-18,"#7a5530",3); ln(sx+12,t+b.h,sx+12,t+b.h-18,"#7a5530",3); ln(sx-14,t+b.h-19,sx+14,t+b.h-19,"#7a5530",3);
    if(b.workers.some(o=>o.target&&o.target.alive)) fillC(sx+4,t+b.h-10,2,"#f8c050");   // lamp inside
    ln(l+2,t+b.h+3,l+b.w-2,t+b.h+3,"#4a3a2a",1.5);   // rails
    ctx.fillStyle="#5a4a3a"; ctx.fillRect(l+b.w-17,t+b.h-7,12,7); fillC(l+b.w-14,t+b.h+1,1.8,"#2a2420"); fillC(l+b.w-8,t+b.h+1,1.8,"#2a2420");
    fillC(l+b.w-13,t+b.h-8,2.2,"#8a96a8"); fillC(l+b.w-9,t+b.h-8,2.2,"#7a8494");   // ore cart
  }
  else if(k==="school"){
    house(l,t,b.w,b.h,{wall:"#b8a8c0",roof:"#5a4a7a",win:2});
    ln(sx,t-12,sx,t-24,"#5a3a20",1.5); pg([[sx-5,t-24],[sx+5,t-24],[sx+3,t-18],[sx-3,t-18]],"#c8a030");   // bell
    ctx.fillStyle="#3a3040"; ctx.fillRect(sx-8,t+b.h-14,16,14);
  }
  else if(k==="scoutcamp"){
    shadow(sx+3,t+b.h,b.w*0.55,5);
    pg([[l+2,t+b.h],[sx,t+2],[l+b.w-2,t+b.h]],"#c8b080","#6a5030"); pg([[sx-5,t+b.h],[sx,t+b.h-16],[sx+5,t+b.h]],"#3a2a18");
    ln(sx,t+2,sx,t-4,"#5a3a20",2); ln(sx-1,t+5,sx-12,t+b.h-2,"rgba(90,60,30,.5)",1);
    ln(l+b.w-2,t+b.h,l+b.w-2,t-14,"#5a3a20",2); pg([[l+b.w-2,t-14],[l+b.w+12+Math.sin(R.time*4)*2,t-10],[l+b.w-2,t-6]],"#3a70c0");   // pennant
    fillC(l+4,t+b.h-3,3,"#7a5a3a"); ln(l,t+b.h+2,l+9,t+b.h-8,"#8a6a40",1.5);   // pack and staff
  }
  else if(k==="lodge"){
    house(l,t,b.w,b.h,{wall:"#7a5a38",roof:"#5a4a2a",thatch:true,win:1});
    ln(sx-7,t-2,sx-3,t+6,"#e8dcc0",1.6); ln(sx+7,t-2,sx+3,t+6,"#e8dcc0",1.6); ln(sx-9,t+1,sx-6,t+1,"#e8dcc0",1.2); ln(sx+9,t+1,sx+6,t+1,"#e8dcc0",1.2);
    ln(l+b.w+2,t+b.h,l+b.w+2,t+b.h-16,"#5a3a20",1.5); ln(l+b.w-6,t+b.h-16,l+b.w+10,t+b.h-16,"#5a3a20",1.5);
    ell(l+b.w+2,t+b.h-10,3,5,"#8a5a3a");
  }
  else if(k==="range"){
    shadow(sx,t+b.h,b.w*0.55,5);
    ctx.fillStyle="#9a8a5a"; ctx.fillRect(l,t+b.h*0.3,b.w,b.h*0.7);
    for(let xx=l;xx<=l+b.w;xx+=10) ln(xx,t+b.h*0.3,xx,t+b.h,"#7a6a3a",1);
    for(let i=0;i<2;i++){ const cx=l+b.w*0.35+i*b.w*0.35, cy=t+b.h*0.5;
      ln(cx,cy+6,cx-4,t+b.h-2,"#5a3a20",1.5); ln(cx,cy+6,cx+4,t+b.h-2,"#5a3a20",1.5);
      fillC(cx,cy,8,"#f0e8d8"); fillC(cx,cy,5.5,"#c83a3a"); fillC(cx,cy,3,"#f0e8d8"); fillC(cx,cy,1.3,"#c83a3a"); }
    ctx.fillStyle="#6a4a2a"; ctx.fillRect(l+3,t+b.h-10,8,10); for(const dx of [4,7,10]) ln(l+dx,t+b.h-10,l+dx,t+b.h-16,"#d8d0b0",1);
    flag(l+b.w-4,t+b.h*0.3,"#2a6a70",18);
  }
  else if(k==="forge"){
    house(l,t,b.w,b.h,{wall:"#6a6260",roof:"#4a4040",tiles:true,stone:true,win:0,chimney:true});
    const hot=b.workers.some(s=>s.working), fl=hot?0.75+0.25*Math.sin(R.time*13):0.35;
    ctx.fillStyle="#2a2020"; ctx.fillRect(sx-8,t+b.h-16,16,14);
    fillC(sx,t+b.h-7,5*fl+1,"#ff7a20"); fillC(sx,t+b.h-7,3*fl,"#ffe070");
    ctx.fillStyle="#3a3a40"; ctx.fillRect(l+b.w+1,t+b.h-7,11,4); ctx.fillRect(l+b.w+4,t+b.h-3,5,3);
  }
  else if(k==="chapel"){
    house(l,t+14,b.w,b.h-14,{wall:"#d8d0c0",roof:"#6a4a5a",tiles:true,stone:true,win:2});
    ctx.fillStyle="#c8c0b0"; ctx.fillRect(sx-7,t-6,14,22); ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.strokeRect(sx-7,t-6,14,22);
    pg([[sx-9,t-6],[sx+9,t-6],[sx,t-20]],"#6a4a5a");
    ln(sx,t-30,sx,t-19,"#e8c860",2); ln(sx-4,t-26,sx+4,t-26,"#e8c860",2);
    ctx.fillStyle=lit?"#ffd870":"#5a6a8a"; ctx.beginPath(); ctx.arc(sx,t+4,3,Math.PI,TAU); ctx.lineTo(sx+3,t+9); ctx.lineTo(sx-3,t+9); ctx.fill();
  }
  else if(k==="garden"){
    ctx.fillStyle="#5a4a2a"; ctx.fillRect(l,t+4,b.w,b.h-4);
    const fl=["#f07090","#f0d050","#ffffff","#b080f0","#f09040"];
    for(let i=0;i<3;i++) for(let j=0;j<6;j++){ const fx=l+5+j*(b.w-10)/5, fy=t+10+i*9; ln(fx,fy+3,fx,fy-1,"#3a7a30",1.2); fillC(fx,fy-2,2.2,fl[(i*3+j+b.level)%5]); }
    for(let xx=l;xx<=l+b.w;xx+=8){ ln(xx,t+b.h,xx,t+b.h-7,"#c8a870",1.5); } ln(l,t+b.h-5,l+b.w,t+b.h-5,"#c8a870",1.2);
    if(b.level>=2){ ctx.fillStyle="#8a6038"; ctx.fillRect(l+b.w-16,t-2,14,4); ctx.fillRect(l+b.w-15,t+2,2,4); ctx.fillRect(l+b.w-5,t+2,2,4); }
    if(b.level>=3){ fillC(l+6,t+2,5,"#3a7a3e"); fillC(l+6,t+1,2,"#f07090"); }
  }
  else if(k==="well"){
    shadow(sx+2,t+b.h,b.w*0.55,4);
    fillC(sx,sy+4,12,"#8a8a94"); fillC(sx,sy+4,8,"#2a4a6a"); ctx.beginPath(); ctx.arc(sx,sy+4,12,0,TAU); ctx.strokeStyle="#5a5a64"; ctx.lineWidth=1.5; ctx.stroke();
    ln(sx-11,sy+4,sx-11,t-6,"#6a4a2a",2); ln(sx+11,sy+4,sx+11,t-6,"#6a4a2a",2);
    pg([[sx-15,t-4],[sx+15,t-4],[sx,t-16]],b.level>=2?"#9a3a2a":"#8a6a3a"); ln(sx-10,sy-3,sx+10,sy-3,"#5a3a20",1.5); ln(sx+3,sy-3,sx+3,sy+2,"#c8c0a0",1);
    if(b.level>=3){ ctx.fillStyle="#7a5030"; ctx.fillRect(sx+12,sy+6,6,6); }
  }
  else if(k==="palace"){
    shadow(sx+4,t+b.h,b.w*0.62,7);
    const wall=b.level>=2?"#e6dcc8":"#d8ccb4", roof=b.level>=3?"#4a3a9a":"#6a3a8a";
    ctx.fillStyle=wall; ctx.fillRect(l+12,t+20,b.w-24,b.h-20); texRect("stone",l+12,t+20,b.w-24,b.h-20,0.7,0.5);   // main hall
    for(let i=0;i<5;i++){ ctx.fillStyle="#c0b49c"; ctx.fillRect(l+14+i*(b.w-28)/5,t+16,(b.w-28)/10,5); }   // battlements
    pg([[l+16,t+20],[l+b.w-16,t+20],[sx,t+2]],roof); texPg("shingle",[[l+16,t+20],[l+b.w-16,t+20],[sx,t+2]],l,t,0.7,0.5);
    for(const tx of [l,l+b.w-18]){                                                   // corner towers
      ctx.fillStyle=wall; ctx.fillRect(tx,t+8,18,b.h-8); texRect("stone",tx,t+8,18,b.h-8,0.7,0.45); ctx.fillStyle="rgba(0,0,0,.12)"; ctx.fillRect(tx+12,t+8,6,b.h-8);
      pg([[tx-2,t+9],[tx+20,t+9],[tx+9,t-12]],roof);
      ctx.fillStyle=isNight()?"#ffd870":"#3a3a52"; ctx.fillRect(tx+7,t+22,4,7);
    }
    ctx.fillStyle="#5a3a24"; ctx.beginPath(); ctx.moveTo(sx-8,t+b.h); ctx.lineTo(sx-8,t+b.h-14); ctx.arc(sx,t+b.h-14,8,Math.PI,TAU); ctx.lineTo(sx+8,t+b.h); ctx.fill();   // great door
    for(const dx of [-22,22]){ ctx.fillStyle=isNight()?"#ffd870":"#3a3a52"; ctx.fillRect(sx+dx-3,t+30,6,9); }
    ln(sx,t+2,sx,t-16,"#5a3a20",2); pg([[sx,t-16],[sx+13,t-12],[sx,t-8]],"#e8c040");   // royal banner
    ctx.fillStyle="#8a2a3a"; ctx.fillRect(l+20,t+26,6,14); ctx.fillRect(l+b.w-26,t+26,6,14);   // hangings
    if(b.level>=2) for(const dx of [-b.w/2-6,b.w/2+6]){ fillC(sx+dx,t+b.h-4,5,"#3a7a3e"); fillC(sx+dx,t+b.h-7,1.8,"#f07090"); }
  }
  else if(k==="statue"){
    shadow(sx+3,t+b.h,b.w*0.6,5);
    ctx.fillStyle="#9a9aa2"; ctx.fillRect(l+2,t+b.h-12,b.w-4,12); ctx.fillStyle="#b4b4bc"; ctx.fillRect(l+5,t+b.h-18,b.w-10,6);
    person(sx,t+b.h-18,{body:"#c8c8c0",skin:"#d8d8d0",hair:"#c0c0b8",hat:"crown",dir:1,walk:0,moving:false,tool:"sword",swing:-0.4,scale:1.6,cape:"#bcbcb4",legs:"#b8b8b0"});
    if(b.level>=2) for(const dx of [-b.w/2-4,b.w/2+4]){ fillC(sx+dx,t+b.h-4,5,"#3a7a3e"); fillC(sx+dx,t+b.h-6,1.8,"#f0d050"); }
    if(b.level>=3){ ln(l-2,t+b.h+2,l+b.w+2,t+b.h+2,"#c8a040",2); }
  }
  else if(k==="market"){
    shadow(sx+3,t+b.h,b.w*0.6,5);
    ctx.fillStyle="#9a8a6a"; ctx.fillRect(l,t+b.h*0.4,b.w,b.h*0.6);
    const cols=[["#c83a3a","#f0e8d8"],["#3a6ac8","#f0e8d8"],["#e8b830","#7a3a1a"]];
    for(let i=0;i<3;i++){
      const sl=l+i*b.w/3+2, sw=b.w/3-4, st=t+b.h*0.25;
      ln(sl+1,st,sl+1,t+b.h-2,"#5a3a20",1.5); ln(sl+sw-1,st,sl+sw-1,t+b.h-2,"#5a3a20",1.5);
      ctx.fillStyle="#7a5a38"; ctx.fillRect(sl,t+b.h-12,sw,6);
      for(let j=0;j<4;j++){ pg([[sl+j*sw/4,st],[sl+(j+1)*sw/4,st],[sl+(j+1)*sw/4,st-12],[sl+j*sw/4,st-12]],cols[i][j%2]); }
      for(let j=0;j<3;j++) fillC(sl+4+j*(sw-8)/2,t+b.h-14,2.2,["#d84a3a","#e8c040","#7ab040"][(i+j)%3]);
    }
  }
  if(b.level>1 && b!==w.hall){ // level pips
    const n=b.level-1, py=t-(k==="tower"?40:spec&&spec.wall?16:14);
    for(let i=0;i<n;i++){ const px=sx-(n-1)*5+i*10; pg([[px,py-4],[px+4,py],[px,py+4],[px-4,py]],b.level===3?"#f0cd50":"#d8d8e0","rgba(0,0,0,.5)"); }
    if(k==="hut"||k==="tavern"||k==="barracks"||k==="storehouse"){ ctx.fillStyle="#6a4a2a"; ctx.fillRect(l+6,t+b.h*0.62,10,3); fillC(l+8,t+b.h*0.62,1.6,"#f07090"); fillC(l+12,t+b.h*0.62,1.6,"#f0d050"); }
  }
  if(G.pick===b){ ctx.strokeStyle="rgba(255,230,140,.9)"; ctx.lineWidth=2; ctx.setLineDash([5,4]); ctx.strokeRect(l-3,t-3,b.w+6,b.h+6); ctx.setLineDash([]); }
  const f=b.hp/b.max_hp;
  if(f<0.6 && !(spec&&spec.wall)){ ln(l+b.w*0.3,t+b.h*0.4,l+b.w*0.42,t+b.h*0.7,"rgba(20,10,5,.7)",1.5); ln(l+b.w*0.42,t+b.h*0.7,l+b.w*0.36,t+b.h*0.9,"rgba(20,10,5,.7)",1.5); }
  if(b.hp<b.max_hp) bar(sx-20,t-(b===w.hall?40:k==="tower"?44:18),40,f,[210,70,60]);
}

