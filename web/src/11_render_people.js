// ---- people
const JOB_TOOL={woodcutter:"axe",builder:"hammer",mason:"pick",miner:"pick",sawyer:"axe",shepherd:"staff",brickmaker:null,weaver:null,brewer:null,toolmaker:"hammer",bowyer:null,bladesmith:"hammer",armorer:"hammer",farmer:"hoe",guard:"sword",hunter:"spear",scout:"staff",baker:null,innkeeper:null,merchant:null,scholar:null,smith:"hammer",archer:"bow",healer:"staff",idle:null};
function drawSettler(s,sx,sy){
  const m=motion(s), v=looks(s), jc=S.JOB_COLORS[s.job], w=G.w;
  let swing=0;
  if(!m.moving){
    if((s.job==="woodcutter"||s.job==="mason"||s.job==="miner") && s.target && s.target.alive && s.carry<S.CARRY) swing=Math.sin(R.time*9+sx)*0.8;
    else if(s.job==="smith" && s.working) swing=Math.max(0,Math.sin(R.time*8+sx))*0.9;
    else if(s.job==="healer" && s.timer>0.25) swing=-0.5;
    else if(s.job==="builder" && s.target instanceof Building) swing=Math.max(0,Math.sin(R.time*10+sx))*0.9;
    else if(s.job==="builder" && s.target && s.target.alive && s.carry<S.CARRY) swing=Math.sin(R.time*9+sx)*0.8;
    else if(s.job==="farmer" && s.target instanceof Building) swing=Math.max(0,Math.sin(R.time*4+sx))*0.7;
  }
  if(s.job==="guard" && s.cooldown>S.GUARD_COOLDOWN-0.25) swing=-1;
  if(s.job==="archer" && s.cooldown>S.ARCHER_COOLDOWN-0.3) swing=-0.6;
  const o={body:shade(jc,v.tint*0.9),skin:v.skin,hair:v.hair,dir:m.dir,walk:m.walk,moving:m.moving,tool:JOB_TOOL[s.job],swing,beard:v.beard,belt:"#4a3020"};
  if(s.job==="farmer") o.hat="straw";
  else if(s.job==="mason") { o.hat="cap"; o.capCol="#8a8a96"; }
  else if(s.job==="hunter") { o.hat="hood"; o.hoodCol="#4a5a2a"; }
  else if(s.job==="scout") { o.hat="hood"; o.hoodCol="#8a6a3a"; o.belt="#5a3a20"; }
  else if(s.job==="baker") { o.hat="cap"; o.capCol="#f4efe4"; o.tabard="#f0e8d8"; }
  else if(s.job==="innkeeper") { o.hat="hair"; o.tabard="#e8dcc0"; o.scale=1.06; }
  else if(s.job==="merchant") { o.hat="cap"; o.capCol="#8a2a3a"; o.tabard="#6a3a7a"; }
  else if(s.job==="scholar") { o.hat="hood"; o.hoodCol="#4a3a6a"; o.body=shade([90,70,120],0.95); }
  else if(s.job==="smith") { o.hat="hair"; o.tabard="#3a2a20"; o.scale=1.05; }
  else if(s.job==="archer") { o.hat="hood"; o.hoodCol="#2a6a70"; }
  else if(s.job==="healer") { o.hat="hood"; o.hoodCol="#d8d8e0"; o.body=shade([235,235,245],0.85); }
  else if(s.job==="sawyer") { o.hat="cap"; o.capCol="#a07040"; o.belt="#6a4a2a"; }
  else if(s.job==="shepherd") { o.hat="straw"; o.tabard="#e8e4d4"; }
  else if(s.job==="brickmaker") { o.hat="cap"; o.capCol="#8a3a2a"; o.tabard="#7a4a3a"; }
  else if(s.job==="weaver") { o.hat="hood"; o.hoodCol="#8a6aa8"; }
  else if(s.job==="brewer") { o.hat="cap"; o.capCol="#6a4a1a"; o.tabard="#c8a060"; o.scale=1.06; }
  else if(s.job==="toolmaker") { o.hat="hair"; o.tabard="#4a4a50"; }
  else if(s.job==="bowyer") { o.hat="cap"; o.capCol="#6a5a2a"; o.tabard="#8a7a4a"; }
  else if(s.job==="bladesmith"||s.job==="armorer") { o.hat="hair"; o.tabard=s.job==="armorer"?"#3a3a48":"#3a2a20"; o.scale=1.05; }
  else if(s.job==="builder") { o.hat="cap"; o.capCol="#c07a38"; o.belt="#8a6a30"; if(!(s.target instanceof Building) && s.target) o.tool="axe"; }
  else if(s.job==="guard"){ o.hat="helm"; o.shield=w.count("barracks")?"heater":"round"; o.tabard="#e8e0c8"; o.scale=1.08; if(!s.gear.has("weapons")) o.tool="club"; }
  if((s.job==="guard"||s.job==="archer") && s.gear.has("armor")){ o.body=[150,156,168]; if(s.job==="guard") o.shield="heater"; else o.hat="helm"; }
  if(s.child){ o.scale=0.66; o.beard=false; o.tool=null; o.hat="hair"; o.tabard=null; }
  if(G.person===s){ ctx.beginPath(); ctx.ellipse(sx,sy+1,11,4.5,0,0,TAU); ctx.strokeStyle=`rgba(255,230,140,${0.6+0.3*Math.sin(R.time*5)})`; ctx.lineWidth=2; ctx.stroke(); }
  if(s.royal){ o.hat="crown"; o.cape=s.royal==="heir"?"#7a3aa0":"#8a2a5a"; }
  s._look=o; person(sx,sy,o);
  if(s.carry){ const c={wood:"#a07040",stone:"#b0b0ba",food:"#d0402a",clay:"#b87050",iron:"#8a96a8",herbs:"#5aa040",gold:"#f0c840"}[s.carry_res||"wood"]; if(s.carry_res==="wood"){ ctx.fillStyle=c; ctx.fillRect(sx-m.dir*6-3,sy-14,7,3); ctx.fillRect(sx-m.dir*6-3,sy-11,7,3);} else fillC(sx-m.dir*6,sy-11,2.6,c); }
  if(s.on_break && dist(s.x,s.y,s.on_break.x,s.on_break.y)<8){   // a little speech bubble: chatting, a pint, a drink of water
    const bx=sx+8, by=sy-30; rrect(bx-7,by-6,14,11,4); ctx.fillStyle="rgba(250,248,240,.92)"; ctx.fill(); pg([[bx-3,by+5],[bx+1,by+5],[bx-4,by+9]],"rgba(250,248,240,.92)");
    const wh=s.on_break.where;
    if(wh==="tavern"){ ctx.fillStyle="#c8902a"; ctx.fillRect(bx-3,by-3,5,6); ctx.fillStyle="#fff"; ctx.fillRect(bx-3,by-4,5,2); }
    else if(wh==="well"){ fillC(bx,by,2.5,"#5a9ad8"); }
    else if(wh==="garden"){ fillC(bx,by,2.5,"#e870a0"); fillC(bx,by,1,"#f8e060"); }
    else { for(let i=-1;i<=1;i++) fillC(bx+i*3.5,by,1.1,"#5a5050"); }
  }
  if(s.loot){
    ctx.fillStyle="#9a7040"; rrect(sx-m.dir*7-4,sy-18,8,9,2); ctx.fill(); ln(sx-m.dir*7-4,sy-15,sx-m.dir*7+4,sy-15,"#5a3a20",1);   // pack
    for(let i=0;i<s.loot.people;i++){   // the people they found walk behind them
      const fx=sx-m.dir*(13+i*11), fy=sy+2+(i%2)*3;
      person(fx,fy,{body:["#8a7a62","#6a7a8a","#9a6a5a"][i%3],skin:"#e0b090",hair:"#5a4030",dir:m.dir,walk:m.walk+i,moving:m.moving,tool:null,swing:0,belt:"#4a3020",hat:"hood",hoodCol:"#6a5a48",scale:0.92});
    }
  }
  if(s.hp<s.max_hp) bar(sx-8,sy-24,16,s.hp/s.max_hp,[210,70,60]);
  const k=s.skills[s.job];
  if(k && (k[1] || k[0]>=S.SKILL_MAX) && !s.asleep){   // masters wear a pale star, prestige a gold star each
    const n=Math.max(1,k[1]), y=sy-(s.hp<s.max_hp?31:27);
    for(let i=0;i<n;i++) star(sx-(n-1)*4.5+i*9,y,4.2,k[1]?"#f8d048":"#d8d0b0");
  }
}
function star(x,y,r,col){ const p=[]; for(let j=0;j<10;j++){ const a=-Math.PI/2+j*Math.PI/5, rr=j%2?r*0.45:r; p.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr]); } pg(p,col,"rgba(40,30,10,.7)"); }
function skillStr(k){ if(!k) return "level 1"; return `level ${k[0]}`+(k[0]>=S.SKILL_MAX?" (master)":"")+(k[1]?`, ${k[1]} star${k[1]>1?"s":""}`:""); }
const FIND_LOOK={cache:"#a87838",ruins:"#9a9aa4",orchard:"#c8405a",wreck:"#8a5e36",survivors:"#e8c898",hermit:"#7a5a3a"};
function drawFind(f,sx,sy){
  const pulse=Math.sin(R.time*3+f.x)*3;
  ctx.beginPath(); ctx.arc(sx,sy,22+pulse,0,TAU); ctx.strokeStyle="rgba(250,220,130,.55)"; ctx.lineWidth=1.5; ctx.setLineDash([4,4]); ctx.stroke(); ctx.setLineDash([]);
  shadow(sx,sy+8,14,4);
  const c=FIND_LOOK[f.kind];
  if(f.kind==="survivors"){
    ell(sx+10,sy+6,7,3,"rgba(60,40,20,.6)"); fillC(sx+10,sy+3,3+Math.sin(R.time*12)*0.8,"#f0a040"); fillC(sx+10,sy+2,1.6,"#fff0a0");   // campfire
    for(let i=0;i<3;i++) person(sx-12+i*8,sy+6,{body:["#8a7a62","#6a7a8a","#9a6a5a"][i],skin:"#e0b090",hair:"#4a3020",dir:1,walk:0,moving:false,tool:null,swing:0,belt:"#4a3020",hat:"hood",hoodCol:"#6a5a48",scale:0.9});
  } else if(f.kind==="ruins"){
    for(const [dx,h] of [[-12,18],[-3,10],[6,24]]){ ctx.fillStyle=c; ctx.fillRect(sx+dx,sy+6-h,7,h); ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(sx+dx+5,sy+6-h,2,h); }
    ell(sx-6,sy+7,5,2,"#7a7a84"); ln(sx-10,sy-4,sx-4,sy-8,"#4a7a3a",1.5);
  } else if(f.kind==="orchard"){
    ln(sx,sy+8,sx,sy-2,"#6a4a2a",3); fillC(sx,sy-8,12,"#3e7a38"); fillC(sx-4,sy-12,6,"#4e8a44");
    for(const [dx,dy] of [[-5,-7],[4,-4],[-1,-1],[6,-11]]) fillC(sx+dx,sy+dy,2.2,c);
  } else if(f.kind==="hermit"){
    house(sx-11,sy-6,22,14,{wall:"#7a5a3a",roof:"#5a4a2a",thatch:true,win:1});
  } else if(f.kind==="wreck"){
    ctx.save(); ctx.translate(sx,sy); ctx.rotate(0.25); ctx.fillStyle=c; ctx.fillRect(-12,-6,24,10); ctx.restore();
    circle(sx-9,sy+6,5,[60,40,20],2); fillC(sx+6,sy-6,3,"#e8c040"); fillC(sx+10,sy-3,2.5,"#e8c040");
  } else {
    ctx.fillStyle=c; ctx.fillRect(sx-11,sy-8,22,15); ctx.fillStyle="#6a4a22"; ctx.fillRect(sx-11,sy-2,22,2); ctx.fillRect(sx-2,sy-8,4,15);
    ctx.fillStyle="#a8a8b0"; ctx.fillRect(sx+6,sy-12,8,6);
  }
  const nm=S.FINDS[f.kind].name; ctx.font=`bold 11px ${FONT}`; const nw=ctx.measureText(nm).width+12;
  ctx.beginPath(); ctx.roundRect(sx-nw/2,sy+14,nw,15,7); ctx.fillStyle="rgba(30,24,18,.72)"; ctx.fill();
  text(nm.charAt(0).toUpperCase()+nm.slice(1),sx,sy+22,`bold 11px ${FONT}`,[245,225,160],true);
}
const ENEMY_LOOK={
  folk:   {body:"#8a7458",hat:"cap",capCol:"#5a4a38",tool:"axe",legs:"#4a3a2a"},
  looter: {body:"#7a6248",hat:"hood",hoodCol:"#5a4a38",tool:"club",legs:"#3a3028"},
  rebel:  {body:"#a8463a",hat:"cap",capCol:"#7a2a22",tool:"pitchfork",belt:"#3a2a1a"},
  raider: {body:"#6a2a28",hat:"horns",tool:"bigaxe",shield:"round",beard:true,belt:"#2a1a10"},
  soldier:{body:"#5a5a6a",hat:"kettle",tool:"spear",shield:"kite",tabard:"#2a3a7a"},
  knight: {body:"#b8bcc8",hat:"greathelm",tool:"lance",shield:"heater",tabard:"#2a2a3a"},
};
// ---- rival camp art: trampled ground, land border, stockade, tents and huts, watchtowers, great tent, campfire
function campTent(x,y,sz,col,stripe){
  shadow(x,y+sz*0.5,sz*1.1,sz*0.35);
  pg([[x-sz,y+sz*0.5],[x,y-sz],[x+sz,y+sz*0.5]],col,"#20150f"); texPg("canvas",[[x-sz,y+sz*0.5],[x,y-sz],[x+sz,y+sz*0.5]],x,y,0.6,0.5);
  pg([[x,y-sz],[x+sz,y+sz*0.5],[x+sz*0.2,y+sz*0.5]],"rgba(0,0,0,.18)");
  for(let i=1;i<3;i++){ const k=i/3; ln(x,y-sz,x-sz+2*sz*k,y+sz*0.5,stripe,1.5); }
  pg([[x-sz*0.22,y+sz*0.5],[x,y-sz*0.05],[x+sz*0.22,y+sz*0.5]],"#1a120c");
  ln(x,y-sz,x,y-sz-5,"#4a3a2a",1.5);
}
function drawCampPiece(c,kind,i,x,y){
  const col=css(c.color), dark=`rgb(${c.color.map(v=>Math.round(v*0.55)).join(",")})`, lit=isNight();
  if(kind==="site"){   // a camp building going up: staked ground, the frame rising, a progress bar
    const b=i, l=x-b.w/2, t=y-b.h/2, f=b.frac;
    ctx.fillStyle="rgba(110,80,50,.55)"; ctx.fillRect(l,t,b.w,b.h);
    ctx.fillStyle="#7a5a38"; ctx.fillRect(l,t+b.h*(1-f),b.w,b.h*f);
    for(let xx=l+2;xx<=l+b.w-1;xx+=Math.max(8,(b.w-4)/3)) ln(xx,t+b.h,xx,t-6-(b.kind==="tower"?14:0),"#b08850",1.8);
    ln(l+2,t+b.h-4,l+b.w-2,t-4,"#9a7040",1.2);
    ctx.strokeStyle=`rgba(${c.color.join(",")},.9)`; ctx.setLineDash([4,3]); ctx.lineWidth=1; ctx.strokeRect(l+.5,t+.5,b.w-1,b.h-1); ctx.setLineDash([]);
    ctx.fillStyle="#8a6038"; ctx.fillRect(l+b.w-10,t+b.h+1,10,3);
    bar(x-16,t-(b.kind==="tower"?26:14),32,f,[240,200,80]);
    return;
  }
  if(kind==="tent") campTent(x,y,12,i%2?"#a08460":"#8a7050",dark);
  else if(kind==="hut"){ house(x-16,y-14,32,26,{wall:"#7a5a3a",roof:i%2?"#6a5030":"#5a4428",thatch:true,win:lit?1:0}); pg([[x-3,y-18],[x+3,y-18],[x,y-14]],col); }
  else if(kind==="longhouse"){ house(x-24,y-16,48,30,{wall:"#6a4a30",roof:dark,win:lit?2:0,chimney:true}); flag(x+18,y-22,col,10); }
  else if(kind==="forge"){ house(x-16,y-13,32,26,{wall:"#5a5258",roof:"#3a3438",win:0,chimney:true});
    const fl=0.7+0.3*Math.sin(R.time*15+x); fillC(x+8,y+8,4*fl,"#ff8a20"); fillC(x+8,y+8,2*fl,"#ffe070"); rect(x-12,y+6,7,5,"#6a6a72"); }
  else if(kind==="field"){ const l=x-22,t=y-16;
    ctx.fillStyle="#6a4a2c"; ctx.fillRect(l,t,44,32);
    for(let k=0;k<4;k++){ const yy=t+5+k*7.5; ln(l+3,yy,l+41,yy,"#4e3620",2); for(let xx=l+5;xx<l+41;xx+=6) ln(xx,yy,xx+Math.sin(R.time*2+xx*0.2),yy-4,"#b8a040",1.5); } }
  else if(kind==="pen"){ const l=x-20,t=y-15;
    ctx.fillStyle="#6a8a46"; ctx.fillRect(l,t,40,30);
    for(let k=0;k<=4;k++) ln(l+k*10,t,l+k*10,t+30,"#6a4a2a",1.5); ln(l,t+2,l+40,t+2,"#7a5a38",1.5); ln(l,t+28,l+40,t+28,"#7a5a38",1.5);
    for(let k=0;k<3;k++){ const px=l+8+k*12+Math.sin(R.time*0.7+k+c.id)*2, py=t+12+(k%2)*8; ell(px,py,4.5,3,"#e8e0d0"); fillC(px+4,py-1,1.8,"#3a3030"); } }
  else if(kind==="tower"){
    shadow(x,y+3,12,4);
    for(const dx of [-7,7]) ln(x+dx,y+2,x+dx*0.6,y-30,"#5a4028",3);
    ln(x-6,y-10,x+6,y-20,"#5a4028",1.5); ln(x+6,y-10,x-6,y-20,"#5a4028",1.5);
    rect(x-10,y-36,20,7,"#7a5a38"); pg([[x-12,y-36],[x,y-46],[x+12,y-36]],dark,"#20150f");
    flag(x,y-46,col,10);
  } else if(kind==="core"){
    const sz=S.CAMP_CORE*(c.is_hamlet?0.55:c.is_post?0.75:1);
    if(!c.built){   // a war post still being raised: frame and staked ground
      ctx.fillStyle="rgba(110,80,50,.55)"; ctx.fillRect(x-sz,y-sz*0.3,sz*2,sz*0.8);
      const f=c.progress/c.work; pg([[x-sz*f,y+sz*0.45],[x,y-sz*0.9*f],[x+sz*f,y+sz*0.45]],col,"#20150f");
      for(const dx of [-sz,0,sz]) ln(x+dx*0.8,y+sz*0.45,x+dx*0.5,y-sz,"#b08850",2);
      bar(x-26,y+sz*0.45+8,52,f,[240,200,80]); return;
    }
    // the great tent, bigger and grander as the band grows
    shadow(x,y+sz*0.45,sz*1.3,sz*0.4);
    pg([[x-sz*1.1,y+sz*0.45],[x-sz*0.55,y-sz*0.55],[x,y-sz*0.95],[x+sz*0.55,y-sz*0.55],[x+sz*1.1,y+sz*0.45]],col,"#20150f");
    for(let k=-2;k<=2;k++) ln(x,y-sz*0.95,x+k*sz*0.45,y+sz*0.45,dark,2);
    pg([[x-sz*0.25,y+sz*0.45],[x,y-sz*0.1],[x+sz*0.25,y+sz*0.45]],"#140c08");
    if(c.level>=3 && !c.is_post){ ln(x,y-sz*0.95,x,y-sz*1.6,"#4a3a2a",2.5); flag(x,y-sz*1.6,col,18); }
    else flag(x,y-sz*0.95,col,16);
    // campfire before the door
    const fx_=x+sz*0.9, fy=y+sz*0.75, fl=0.8+0.2*Math.sin(R.time*13+c.id);
    for(let k=0;k<5;k++){ const a=k*TAU/5; fillC(fx_+Math.cos(a)*6,fy+Math.sin(a)*3,2.4,"#6a6a6a"); }
    pg([[fx_-4,fy],[fx_,fy-11*fl],[fx_+4,fy]],"#ff8a20"); pg([[fx_-2,fy],[fx_,fy-6*fl],[fx_+2,fy]],"#ffe070");
    if(c.upgrading){   // building a bigger great tent: scaffold round it
      for(const dx of [-1.25,-0.6,0.6,1.25]) ln(x+dx*sz,y+sz*0.5,x+dx*sz*0.9,y-sz*1.15,"#c8a060",2);
      for(const yy of [0.2,-0.35,-0.9]) ln(x-sz*1.2,y+sz*yy,x+sz*1.2,y+sz*yy,"#b08850",1.5);
      bar(x-28,y-sz*1.25,56,c.up_progress/S.CAMP_PLAN[c.level].work,[240,200,80]);
    }
    if(c.hp<c.max_hp){ bar(x-28,y+sz*0.45+8,56,c.hp/c.max_hp,[210,70,60]); }
    if(G.camp===c){ ctx.beginPath(); ctx.ellipse(x,y+sz*0.45,sz*1.3,sz*0.45,0,0,TAU); ctx.strokeStyle=`rgba(255,230,140,${0.6+0.3*Math.sin(R.time*5)})`; ctx.lineWidth=2; ctx.stroke(); }
  }
}
function drawCampGround(c){
  const [sx,sy]=toScreen(c.x,c.y), r=c.radius;
  if(c.is_hamlet){ const [ox,oy]=toScreen(c.owner.x,c.owner.y);   // a beaten track back to the band's camp
    for(const [wd,col] of [[9,"rgba(95,78,52,.45)"],[5,"rgba(150,125,85,.45)"]]){ ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(ox,oy); ctx.strokeStyle=col; ctx.lineWidth=wd; ctx.stroke(); } }
  const g=ctx.createRadialGradient(sx,sy,r*0.1,sx,sy,r*0.95); g.addColorStop(0,"rgba(120,95,65,.75)"); g.addColorStop(0.7,"rgba(120,95,65,.35)"); g.addColorStop(1,"rgba(120,95,65,0)");
  ctx.fillStyle=g; ctx.fillRect(sx-r,sy-r,r*2,r*2);
  ctx.setLineDash([6,10]); ctx.beginPath(); ctx.arc(sx,sy,r,0,TAU); ctx.strokeStyle=`rgba(${c.color.join(",")},.75)`; ctx.lineWidth=2.5; ctx.stroke(); ctx.setLineDash([]);
  for(let i=0;i<12;i++){ const a=i*TAU/12+c.id, px=sx+Math.cos(a)*r, py=sy+Math.sin(a)*r; ln(px,py,px,py-9,"#3a2a1a",2); pg([[px,py-9],[px+6,py-7],[px,py-5]],c.color); }   // war banners mark their land
  if(c.palisade>0){   // a palisade ring with a gate toward your hall (stakes go up as it's built)
    const R2=c.wall_r, gate=Math.atan2(G.w.hall.y-c.y,G.w.hall.x-c.x), n=Math.floor(TAU*R2/9), upto=Math.floor(n*c.palisade);
    for(let i=0;i<upto;i++){ const a=gate+0.15+i*TAU/n; let d=((a-gate)%TAU+TAU)%TAU; if(d>Math.PI) d=TAU-d; if(d<0.12) continue;
      const px=sx+Math.cos(a)*R2, py=sy+Math.sin(a)*R2; ln(px,py+2,px,py-12,"#6a4a2a",4); pg([[px-2,py-12],[px,py-16],[px+2,py-12]],"#8a6a40"); }
  }
}
function drawEnemy(e,sx,sy){
  const m=motion(e), v=looks(e), spec=S.ENEMIES[e.kind], base=ENEMY_LOOK[e.kind];
  let swing=(e.cooldown>spec.cooldown-0.25 && !m.moving)?-1:0;
  if(e.role==="folk"){ base.tool=e.task?"hammer":(e.want==="stone"?"pick":(e.want==="food"?null:"axe")); if(e.working&&!m.moving) swing=Math.sin(R.time*9+sx)*0.8; }
  const o=Object.assign({},base,{skin:v.skin,hair:v.hair,dir:m.dir,walk:m.walk,moving:m.moving,swing,scale:e.kind==="knight"?1.1:(e.kind==="raider"||e.kind==="soldier"?1.08:1)});
  if(v.torch && isNight() && e.kind!=="knight") o.offhand="torch", o.shield=null;
  if(e.kind==="knight"){ horse(sx,sy,m.dir,m.walk,m.moving,v.tint>1?"#3a2a20":"#d8d0c0"); o.mounted=true; person(sx-m.dir*1,sy-10,o); }
  else person(sx,sy,o);
  if(e.role==="folk" && e.carry){ const col={wood:"#8a6038",stone:"#a0a0aa",food:"#c8305a"}[e.carry_res]||"#8a6038";
    if(e.carry_res==="wood"){ for(let k=0;k<Math.min(3,e.carry);k++) ln(sx-6,sy-21-k*2.5,sx+6,sy-21-k*2.5,col,2.2); } else fillC(sx,sy-22,2+e.carry,col); }
  if(e.camp && e.role!=="folk"){ const fy=sy-(e.kind==="knight"?44:30); ln(sx+5,fy+8,sx+5,fy-2,"#3a2a1a",1); pg([[sx+5,fy-2],[sx+11,fy],[sx+5,fy+2]],e.camp.color); }   // band pennant
  if(e.loot && Object.keys(e.loot).length){ ell(sx-6,sy-16,6,5,"#a88050"); ln(sx-6,sy-21,sx-6,sy-23,"#6a4a28",2); }   // a sack of your goods
  if(e.hp<e.max_hp) bar(sx-10,sy-(e.kind==="knight"?40:27),20,e.hp/e.max_hp,[210,70,60]);
}
function openHero(tab){ G.hero=true; G.person=null; G.pick=null; G.camp=null; G.follow=false; if(tab) G.heroTab=tab; }
function toggleHero(){ const w=G.w; w.hero_auto=!w.hero_auto; w.leader.goal=null; G.watchHero=false;
  flash(w.hero_auto?"Your hero acts on his own. WASD now looks around":"You take control of your hero"); }
function drawLeader(L,sx,sy){
  const m=motion(L), swing=L.cooldown>S.LEADER_COOLDOWN-0.18?-1.1:0;
  const gathering=G.w.time-(L.busy??-9)<0.25;   // working a tree, rock or site
  person(sx,sy,{body:"#e8c860",tabard:"#3050a0",cape:"#2a3a8a",skin:"#e8b890",hair:"#5a3a1e",hat:"crown",dir:m.dir,walk:m.walk,moving:m.moving,
    tool:"sword",swing:swing||(gathering&&!m.moving?Math.sin(R.time*12)*0.7:0),shield:"kite",scale:1.3,belt:"#5a3a20",offhand:isNight()?"torch":null});
  bar(sx-12,sy-34,24,L.hp/L.max_hp,[90,210,90]);
  text(`${L.level}`,sx+15,sy-38,`bold 10px ${FONT}`,[220,200,255],true);   // hero level
}
function drawCritter(c,sx,sy){
  const ph=c.walk*0.3;
  if(c.kind==="rabbit"){
    const hop=c.moving?Math.abs(Math.sin(ph))*3:0;
    shadow(sx,sy,4,1.5); ell(sx,sy-3-hop,4,3,"#a08868"); fillC(sx+c.dir*3.5,sy-5-hop,2.2,"#a08868");
    ln(sx+c.dir*3,sy-6-hop,sx+c.dir*2,sy-10-hop,"#a08868",1.4); ln(sx+c.dir*4,sy-6-hop,sx+c.dir*4.5,sy-10-hop,"#a08868",1.4); fillC(sx-c.dir*4,sy-3-hop,1.4,"#f0ece0");
  } else {
    const k=c.moving?Math.sin(ph)*2:0;
    shadow(sx,sy,8,2.5);
    for(const [dx,o] of [[-4,k],[-2,-k],[3,-k],[5,k]]) ln(sx+dx*c.dir,sy-6,sx+dx*c.dir+o,sy,"#6a4a2a",1.4);
    ell(sx,sy-8,7,3.5,"#9a6a3a"); ell(sx-c.dir*1,sy-7,4,2,"#b08050");
    ln(sx+c.dir*5,sy-9,sx+c.dir*8,sy-14,"#9a6a3a",2.4); ell(sx+c.dir*9,sy-14.5,2.6,1.6,"#9a6a3a");
    ln(sx+c.dir*8.5,sy-16,sx+c.dir*7,sy-20,"#5a4028",1); ln(sx+c.dir*9.5,sy-16,sx+c.dir*11,sy-20,"#5a4028",1);
    fillC(sx-c.dir*7,sy-9,1.3,"#f0ece0");
  }
}

// ---- lighting
function darkness(){
  const w=G.w;
  if(w.phase==="night") return {d:0.62,dusk:0};
  const t=w.phase_t;
  if(t<8 && w.day>1) return {d:0.62*(1-t/8),dusk:0.10*(1-t/8)};
  if(t>S.DAY_LEN-16){ const k=(t-(S.DAY_LEN-16))/16; return {d:0.62*k*k,dusk:0.16*Math.sin(Math.PI*Math.min(1,k*1.2))}; }
  return {d:0,dusk:0};
}
function drawLighting(){
  const w=G.w, {d,dusk}=darkness();
  if(dusk>0) rect(0,S.TOP_BAR,VIEW_W,VIEW_H,`rgba(255,130,50,${dusk})`);
  if(d<=0.01) return;
  lx.globalCompositeOperation="source-over"; lx.clearRect(0,0,VIEW_W,VIEW_H);
  lx.fillStyle=`rgba(8,12,40,${d})`; lx.fillRect(0,0,VIEW_W,VIEW_H);
  lx.globalCompositeOperation="destination-out";
  const lights=[];
  const hb=w.hall; lights.push([hb.x+(w.tier===0?hb.w/2+6:0),hb.y,150+w.tier*25,0.85]);
  for(const b of w.buildings){
    if(!b.built) continue;
    if(b.kind==="tower") lights.push([b.x,b.y-20,95,0.8]);
    else if(b.kind==="tavern") lights.push([b.x,b.y,110,0.9]);
    else if(b.kind==="hut"||b.kind==="barracks") lights.push([b.x,b.y,55,0.55]);
    else if(b.kind==="market") lights.push([b.x,b.y,50,0.5]);
    else if(b.kind==="forge") lights.push([b.x,b.y,b.workers.some(s=>s.working)?90:45,0.8]);
    else if(b.kind==="chapel") lights.push([b.x,b.y,70,0.6]);
    if(b.hp/b.max_hp<0.35) lights.push([b.x,b.y,70,0.7]);
  }
  if(w.leader.alive) lights.push([w.leader.x,w.leader.y-10,120,0.9]);
  for(const c of w.rivals.camps){ lights.push([c.x+S.CAMP_CORE*0.9,c.y+S.CAMP_CORE*0.75,120,0.85]); for(const [tx,ty] of c.towers) lights.push([tx,ty-30,60,0.6]); }
  for(const e of w.enemies){ const v=looks(e); if(v.torch && e.kind!=="knight") lights.push([e.x,e.y-12,70,0.75]); }
  for(const s of w.settlers) if(s.job==="guard") lights.push([s.x,s.y,38,0.4]);
  let i=0;
  for(const [x,y,r0,a] of lights){
    const z=G.zoom, sx=(x-G.cam[0])*z, sy=(y-G.cam[1])*z, r=r0*z*(1+0.04*Math.sin(R.time*11+i++));
    if(sx<-r||sy<-r||sx>VIEW_W+r||sy>VIEW_H+r) continue;
    const g=lx.createRadialGradient(sx,sy,0,sx,sy,r); g.addColorStop(0,`rgba(0,0,0,${a})`); g.addColorStop(0.6,`rgba(0,0,0,${a*0.5})`); g.addColorStop(1,"rgba(0,0,0,0)");
    lx.fillStyle=g; lx.fillRect(sx-r,sy-r,r*2,r*2);
  }
  ctx.drawImage(LC,0,S.TOP_BAR);
  ctx.globalCompositeOperation="lighter";
  for(const [x,y,r0,a] of lights){
    const z=G.zoom, sx=(x-G.cam[0])*z, sy=(y-G.cam[1])*z+S.TOP_BAR, r=r0*0.6*z;
    if(sx<-r||sy<S.TOP_BAR-r||sx>VIEW_W+r||sy>S.TOP_BAR+VIEW_H+r) continue;
    const g=ctx.createRadialGradient(sx,sy,0,sx,sy,r); g.addColorStop(0,`rgba(255,150,60,${0.16*a*d/0.62})`); g.addColorStop(1,"rgba(255,150,60,0)");
    ctx.fillStyle=g; ctx.fillRect(sx-r,sy-r,r*2,r*2);
  }
  ctx.globalCompositeOperation="source-over";
}

function drawParts(glowOnly){
  for(const p of R.parts){
    if(!!p.glow!==glowOnly) continue;
    const k=p.t/p.life, [sx,sy]=toScreen(p.x,p.y);
    if(sx<-20||sx>VIEW_W+20||sy<S.TOP_BAR-20||sy>S.TOP_BAR+VIEW_H+20) continue;
    let a=p.fade?1-k:1; if(p.twinkle) a*=0.5+0.5*Math.sin(R.time*6+p.x);
    const sz=p.grow?p.size*(1+k*3):(p.shrink?p.size*(1-k*0.7):p.size);
    ctx.globalAlpha=Math.max(0,a);
    if(glowOnly){ fillC(sx,sy,sz*2.2,"rgba(255,220,120,.25)"); }
    fillC(sx,sy,sz,p.col);
  }
  ctx.globalAlpha=1;
}

function drawWorld(){
  const w=G.w;
  ctx.save(); ctx.beginPath(); ctx.rect(0,S.TOP_BAR,VIEW_W,VIEW_H); ctx.clip();
  const VW=viewW(), VH=viewH(), L=w.leader;
  zoomed(()=>{
  drawGround(G.cam[0],G.cam[1],VW,VH,0,S.TOP_BAR);
  const [hx,hy]=toScreen(w.hall.x,w.hall.y);
  // trodden ground: a clearing and paths from the hall to each building
  const cr=70+w.tier*22, gr=ctx.createRadialGradient(hx,hy,cr*0.3,hx,hy,cr*1.6);
  gr.addColorStop(0,"rgba(150,125,85,.75)"); gr.addColorStop(1,"rgba(150,125,85,0)");
  ctx.fillStyle=gr; ctx.fillRect(hx-cr*1.6,hy-cr*1.6,cr*3.2,cr*3.2);
  ctx.lineCap="round";
  { // the town plan: main streets crossing at the hall, back lanes between house rows, footpaths to each door
    const st=S.STREET_HALF, R_=w.radius, x1=S.PLAN_HALL[0]+st+8;
    for(const [wd,col] of [[2*st+6,"rgba(95,78,52,.6)"],[2*st,"rgba(150,124,84,.85)"],[8,"rgba(175,150,105,.35)"]]){
      ctx.strokeStyle=col; ctx.lineWidth=wd; ctx.beginPath(); ctx.moveTo(hx-R_,hy); ctx.lineTo(hx+R_,hy); ctx.moveTo(hx,hy-R_); ctx.lineTo(hx,hy+R_); ctx.stroke(); }
    { const cob=w.tier>=3, p=patLit(cob?"cobble":"noise"); if(p.setTransform) p.setTransform(new DOMMatrix(cob?[0.55,0,0,0.55,hx,hy]:[0.5,0,0,0.5,hx,hy]));   // cobbles from Town, packed dirt before
      ctx.save(); ctx.globalAlpha=cob?0.6:0.35; ctx.strokeStyle=p; ctx.lineWidth=2*st;
      ctx.beginPath(); ctx.moveTo(hx-R_,hy); ctx.lineTo(hx+R_,hy); ctx.moveTo(hx,hy-R_); ctx.lineTo(hx,hy+R_); ctx.stroke(); ctx.restore();
      for(const d of [-1,1]){ ctx.strokeStyle="rgba(70,55,35,.35)"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(hx-R_,hy+d*7); ctx.lineTo(hx+R_,hy+d*7); ctx.moveTo(hx+d*7,hy-R_); ctx.lineTo(hx+d*7,hy+R_); ctx.stroke(); } }
    ctx.strokeStyle="rgba(140,118,80,.7)"; ctx.lineWidth=14; ctx.beginPath();
    for(const lane of S.PLAN_LANES) for(const d of [-1,1]){ const len=Math.sqrt(Math.max(0,R_*R_-lane*lane))-30; if(len<=x1) continue;
      ctx.moveTo(hx+x1,hy+d*lane); ctx.lineTo(hx+len,hy+d*lane); ctx.moveTo(hx-x1,hy+d*lane); ctx.lineTo(hx-len,hy+d*lane); }
    ctx.stroke();
    ctx.strokeStyle="rgba(140,115,78,.5)"; ctx.lineWidth=7; ctx.beginPath();
    for(const b of w.buildings){ if(b===w.hall||(S.BUILDINGS[b.kind]||{}).wall) continue;
      const [bx,by]=toScreen(b.x,b.y), dx=b.x-w.hall.x, dy=b.y-w.hall.y;
      if(Math.abs(dx)<x1){ const sg=Math.sign(dx)||1, ex=hx+sg*st; if(Math.abs(bx-ex)<90){ ctx.moveTo(bx-sg*b.w/2,by+b.h/4); ctx.lineTo(ex,by+b.h/4); } }
      else { let best=0; for(const L of [0,...S.PLAN_LANES,...S.PLAN_LANES.map(v=>-v)]) if(Math.abs(dy-L)<Math.abs(dy-best)) best=L;
        const sg=Math.sign(best-dy)||1, ey=hy+best-sg*(best===0?st:7); if(Math.abs(by-ey)<90){ ctx.moveTo(bx,by+sg*b.h/2); ctx.lineTo(bx,ey); } }
    }
    ctx.stroke();
  }
  ctx.lineCap="butt";
  // settlement border
  ctx.setLineDash([10,8]); ctx.beginPath(); ctx.arc(hx,hy,w.radius,0,TAU); ctx.strokeStyle="rgba(230,220,160,.35)"; ctx.lineWidth=2; ctx.stroke(); ctx.setLineDash([]);
  for(let i=0;i<16;i++){ const a=i*TAU/16, px=hx+Math.cos(a)*w.radius, py=hy+Math.sin(a)*w.radius; ell(px,py+2,3,1.2,"rgba(0,0,0,.25)"); ctx.fillStyle="#d8d0b0"; ctx.fillRect(px-1.5,py-7,3,8); }
  for(const b of w.outposts()){   // outpost rings: more land to build on
    const [ox,oy]=toScreen(b.x,b.y), r=w.outpostRadius(b);
    ctx.setLineDash([8,8]); ctx.beginPath(); ctx.arc(ox,oy,r,0,TAU); ctx.strokeStyle="rgba(200,220,160,.35)"; ctx.lineWidth=2; ctx.stroke(); ctx.setLineDash([]);
    for(let i=0;i<10;i++){ const a=i*TAU/10, px=ox+Math.cos(a)*r, py=oy+Math.sin(a)*r; ctx.fillStyle="#c8c0a0"; ctx.fillRect(px-1.5,py-6,3,7); }
  }
  if(G.sel==="outpost"){   // where a new outpost may go
    ctx.setLineDash([3,7]); ctx.strokeStyle="rgba(240,210,120,.45)"; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(hx,hy,w.radius+S.OUTPOST_REACH,0,TAU); ctx.stroke();
    for(const b of w.outposts()){ const [ox,oy]=toScreen(b.x,b.y); ctx.beginPath(); ctx.arc(ox,oy,w.outpostRadius(b)+S.OUTPOST_REACH,0,TAU); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  for(const c of w.rivals.camps){ const [sx,sy]=toScreen(c.x,c.y); if(sx>-c.radius-40&&sx<VW+c.radius+40&&sy>S.TOP_BAR-c.radius-60&&sy<S.TOP_BAR+VH+c.radius+40) drawCampGround(c); }
  if(w.raid_info && w.phase==="night"){
    const a=w.raid_info.angle, pulse=1+0.15*Math.sin(R.time*6), px=hx+Math.cos(a)*(w.radius+90), py=hy+Math.sin(a)*(w.radius+90);
    pg([[px+Math.cos(a)*24*pulse,py+Math.sin(a)*24*pulse],[px+Math.cos(a+2.4)*16*pulse,py+Math.sin(a+2.4)*16*pulse],[px+Math.cos(a-2.4)*16*pulse,py+Math.sin(a-2.4)*16*pulse]],[230,80,70],"#401010");
  }
  // depth-sorted scene
  const items=[];
  const vis=(sx,sy,m)=>sx>-m&&sx<VW+m&&sy>S.TOP_BAR-m-40&&sy<S.TOP_BAR+VH+m;
  for(const n of w.nodes){ const [sx,sy]=toScreen(n.x,n.y); if(vis(sx,sy,40)) items.push([n.y,()=>drawNode(n,sx,sy)]); }
  for(const f of w.finds){ if(!f.found||f.taken) continue; const [sx,sy]=toScreen(f.x,f.y); if(vis(sx,sy,40)) items.push([f.y+8,()=>drawFind(f,sx,sy)]); }
  R.waterKeys=null;   // moat/drawbridge cells, for the banks
  for(const b of w.buildings){ const [sx,sy]=toScreen(b.x,b.y); if(vis(sx,sy,b.w+40)) items.push([b.y+b.h/2-((b.kind==="moat"||b.kind==="drawbridge")&&b.built?400:0),()=>drawBuilding(b,sx,sy)]); }
  for(const c of w.rivals.camps){
    const pieces=[["core",0,c.x,c.y],...c.buildings.filter(b=>b.kind!=="palisade").map((b,i)=>b.built?[b.kind,i,b.x,b.y]:["site",b,b.x,b.y])];
    for(const [k,i,x,y] of pieces){ const [sx,sy]=toScreen(x,y); if(vis(sx,sy,60)) items.push([y+(k==="core"?S.CAMP_CORE*0.45:8),()=>drawCampPiece(c,k,i,sx,sy)]); }
  }
  for(const f of w.effects) if(f.kind==="burn"){ const [sx,sy]=toScreen(f.x,f.y); if(vis(sx,sy,60)) items.push([f.y+20,()=>{   // a burned camp's embers
    const k=f.t/f.ttl; for(let i=0;i<7;i++){ const a=i*2.1, r=10+i*4; ell(sx+Math.cos(a)*r,sy+Math.sin(a)*r*0.5,9,4,"rgba(30,22,18,.8)"); }
    ctx.globalAlpha=1-k; for(let i=0;i<5;i++){ const ph=(R.time*1.5+i/5)%1; fillC(sx+(i-2)*9,sy-ph*30,4*(1-ph),"#ff8a20"); } ctx.globalAlpha=1; }]); }
  for(const c of R.critters){ const [sx,sy]=toScreen(c.x,c.y); if(vis(sx,sy,20)) items.push([c.y,()=>drawCritter(c,sx,sy)]); }
  for(const s of w.settlers){ if(s.indoors){ s._m=null; continue; } const [sx,sy]=toScreen(s.x,s.y); if(vis(sx,sy,20)) items.push([s.y,()=>drawSettler(s,sx,sy)]); else motion(s); }
  for(const e of w.enemies){ const [sx,sy]=toScreen(e.x,e.y); if(vis(sx,sy,30)) items.push([e.y,()=>drawEnemy(e,sx,sy)]); else motion(e); }
  const cvn=w.trade.caravan; if(cvn){ const [sx,sy]=toScreen(cvn.x,cvn.y); if(vis(sx,sy,40)) items.push([cvn.y,()=>drawCaravan(cvn,sx,sy)]); else motion(cvn); }
  if(L.alive){ const [sx,sy]=toScreen(L.x,L.y); items.push([L.y,()=>drawLeader(L,sx,sy)]); }
  items.sort((a,b)=>a[0]-b[0]);
  for(const it of items) it[1]();

  drawParts(false);
  for(const a of R.arrows){
    const k=a.t/a.ttl, x=a.x+(a.x2-a.x)*k, y=a.y+(a.y2-a.y)*k-Math.sin(Math.PI*k)*(a.stone?90:30);
    if(a.stone){ const [sx,sy]=toScreen(x,y); fillC(sx,sy,4.5,"#7a7a82"); fillC(sx-1.5,sy-1.5,1.8,"#a8a8b0"); if(a.t+0.02>=a.ttl) burst(a.x2,a.y2,10,"#a89878",90); continue; }
    const k2=Math.min(1,k+0.02), ang=Math.atan2((a.y+(a.y2-a.y)*k2-Math.sin(Math.PI*k2)*30)-y,(a.x+(a.x2-a.x)*k2)-x);
    const [sx,sy]=toScreen(x,y);
    ctx.save(); ctx.translate(sx,sy); ctx.rotate(ang); ln(-7,0,5,0,"#e8d8b0",1.5); pg([[7,0],[4,-2],[4,2]],"#c8ccd4"); ln(-7,0,-9,-2,"#e04040",1); ln(-7,0,-9,2,"#e04040",1); ctx.restore();
  }
  for(const f of w.effects){
    if(f.kind==="ring"){ ctx.beginPath(); ctx.arc(...toScreen(f.x,f.y),f.r*f.t/f.ttl,0,TAU); ctx.strokeStyle=`rgba(255,240,160,${1-f.t/f.ttl})`; ctx.lineWidth=4; ctx.stroke(); }
    else if(f.kind==="slash"){ const [sx,sy]=toScreen(f.x,f.y-8); ctx.beginPath(); ctx.arc(sx,sy,10+f.t*30,-1.2,0.6); ctx.strokeStyle=`rgba(255,255,255,${1-f.t/f.ttl})`; ctx.lineWidth=2; ctx.stroke(); }
  }
  // placement ghost
  if(G.sel && inView(mouse.x,mouse.y)){
    const [wx,wy]=w.snap(G.sel,...toWorld(mouse.x,mouse.y)), err=w.placementError(G.sel,wx,wy), spec=S.BUILDINGS[G.sel];
    const [gx,gy]=toScreen(wx,wy);
    ctx.globalAlpha=0.55; drawBuilding({kind:G.sel,x:wx,y:wy,w:spec.size[0],h:spec.size[1],hp:1,max_hp:1,workers:[],cooldown:0},gx,gy); ctx.globalAlpha=1;
    rect(gx-spec.size[0]/2,gy-spec.size[1]/2,spec.size[0],spec.size[1],err?"rgba(230,70,70,.45)":"rgba(90,220,90,.35)");
    if(spec.range){ ctx.setLineDash([6,6]); circle(gx,gy,spec.range+w.shot_reach,[255,255,255],1); ctx.setLineDash([]); }
    if(err) text(err,gx,gy-spec.size[1]/2-22,F.fs,COL.bad,true);
  }
  });
  drawLighting();
  zoomed(()=>{
  ctx.globalCompositeOperation="lighter"; drawParts(true); ctx.globalCompositeOperation="source-over";
  for(const f of w.effects) if(f.kind==="text"){ const [sx,sy]=toScreen(f.x,f.y-f.t*30); ctx.globalAlpha=1-f.t/f.ttl*0.6; text(f.text,sx+1,sy+1,`bold 12px ${FONT}`,[20,15,10],true); text(f.text,sx,sy,`bold 12px ${FONT}`,f.color,true); ctx.globalAlpha=1; }
  // hall name plate
  const [hx,hy]=toScreen(w.hall.x,w.hall.y);
  const nb=`${S.TIERS[w.tier].name}`; ctx.font=`bold 12px ${FONT}`; const nw=ctx.measureText(nb).width+14;
  ctx.beginPath(); ctx.roundRect(hx-nw/2,hy+w.hall.h/2+6,nw,17,8); ctx.fillStyle="rgba(30,24,18,.75)"; ctx.fill();
  text(nb,hx,hy+w.hall.h/2+15,`bold 12px ${FONT}`,COL.gold,true);
  for(const c of w.rivals.camps){ const [cx,cy]=toScreen(c.x,c.y); if(cx<-150||cx>VW+150||cy<S.TOP_BAR-80||cy>S.TOP_BAR+VH+80) continue;
    const lab=`${capFirst(c.name)} · ${c.title}`; ctx.font=`bold 12px ${FONT}`; const lw=ctx.measureText(lab).width+14, ly=cy-S.CAMP_CORE*(c.level>=3&&!c.is_post?1.75:1.35)-14;
    ctx.beginPath(); ctx.roundRect(cx-lw/2,ly-9,lw,17,8); ctx.fillStyle="rgba(40,16,14,.8)"; ctx.fill(); ctx.strokeStyle=css(c.color); ctx.lineWidth=1.5; ctx.stroke();
    text(lab,cx,ly,`bold 12px ${FONT}`,[245,190,170],true); }
  for(const h of w.houses()){ if(!w.settlers.some(o=>o.asleep && o.home===h)) continue;   // sleepers: drifting z's
    const [px,py]=toScreen(h.x,h.y-h.h/2);
    for(let i=0;i<3;i++){ const ph=(R.time*0.6+i/3+h.x*0.01)%1; ctx.globalAlpha=Math.sin(ph*Math.PI)*0.9;
      text("z",px+8+ph*10+Math.sin(ph*6)*3,py-6-ph*22,`bold ${9+i*2}px ${FONT}`,[225,235,255],true); }
    ctx.globalAlpha=1; }
  for(const h of w.houses()){ const occ=w.occupants(h).length, rm=w.room(h); if(occ<=rm) continue;
    const [px,py]=toScreen(h.x,h.y), ly=py+h.h/2+(h===w.hall?32:10), lab=`${occ}/${rm} crowded`; ctx.font=`bold 11px ${FONT}`; const lw=ctx.measureText(lab).width+12;
    ctx.beginPath(); ctx.roundRect(px-lw/2,ly-8,lw,15,7); ctx.fillStyle="rgba(120,30,25,.85)"; ctx.fill(); text(lab,px,ly,`bold 11px ${FONT}`,[255,220,210],true); }
  });
  // hover info
  G.hoverTip="";
  if(!G.sel && inView(mouse.x,mouse.y)){
    const [mx,my]=toWorld(mouse.x,mouse.y); let best=null,bd=16;
    for(const s of w.settlers) if(!s.indoors){ const d=dist(mx,my,s.x,s.y-8); if(d<bd){bd=d;best=s;} }
    for(const e of w.enemies){ const d=dist(mx,my,e.x,e.y-8); if(d<bd){bd=d;best=e;} }
    if(dist(mx,my,L.x,L.y-10)<bd&&L.alive) best=L;
    if(!best){ const c=w.rivals.at(mx,my,14); if(c) best=c; }
    if(!best){ const b=w.buildingAt(mx,my); if(b) best=b; }
    if(!best) for(const f of w.finds){ if(f.found && !f.taken && dist(mx,my,f.x,f.y)<24){ best=f; break; } }
    if(!best) for(const n of w.nodes){ if(dist(mx,my,n.x,n.y-(n.kind==="tree"?14:0))<n.radius+4){ best=n; break; } }
    if(best) G.hoverTip=describe(best);
  }
  minimap();
  ctx.restore();
}
