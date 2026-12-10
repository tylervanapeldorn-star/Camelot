// ============================================================ detailed renderer
const R={world:null,bg:null,mini:null,parts:[],arrows:[],seen:new WeakSet(),critters:[],fireflyT:0,smokeT:0,logN:0,banner:null,time:0};
const LC=document.createElement("canvas"); LC.width=VIEW_W; LC.height=VIEW_H; const lx=LC.getContext("2d");
const css=c=>typeof c==="string"?c:rgb(c);
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const shade=(c,f)=>{ if(typeof c==="string") c=hexRgb(c); return [Math.min(255,c[0]*f|0),Math.min(255,c[1]*f|0),Math.min(255,c[2]*f|0)]; };
function hash(a,b){ const x=Math.sin(a*127.1+b*311.7)*43758.5453; return x-Math.floor(x); }
function fillC(x,y,r,c){ ctx.beginPath(); ctx.arc(x,y,Math.max(0,r),0,TAU); ctx.fillStyle=css(c); ctx.fill(); }
function ell(x,y,rx,ry,c){ ctx.beginPath(); ctx.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,TAU); ctx.fillStyle=css(c); ctx.fill(); }
function ln(x1,y1,x2,y2,c,w){ ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.strokeStyle=css(c); ctx.lineWidth=w; ctx.lineCap="round"; ctx.stroke(); ctx.lineCap="butt"; }
function pg(pts,c,stroke){ ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]); ctx.closePath(); ctx.fillStyle=css(c); ctx.fill(); if(stroke){ctx.strokeStyle=css(stroke);ctx.lineWidth=1;ctx.stroke();} }
function shadow(x,y,rx,ry){ ell(x,y,rx,ry,"rgba(0,0,0,.24)"); }
// ---- textures: grey patterns (made once) laid over flat colours with the "overlay" blend, anchored to what they cover
const TEX=(()=>{
  const mk=(w,h,f)=>{ const c=document.createElement("canvas"); c.width=w; c.height=h; const g=c.getContext("2d"); g.fillStyle="#808080"; g.fillRect(0,0,w,h); f(g,w,h); return c; };
  let st=987654321; const rr=()=>{ st=(Math.imul(st,1664525)+1013904223)>>>0; return st/4294967296; };
  const grey=(v,a=1)=>`rgba(${v},${v},${v},${a})`;
  const T={};
  T.noise=mk(256,256,(g,w,h)=>{   // soft value noise (three octaves) plus fine speckle; wraps seamlessly
    const id=g.createImageData(w,h), oct=n=>{ const a=new Float32Array(n*n); for(let i=0;i<a.length;i++) a[i]=rr(); return [a,n]; };
    const O=[oct(4),oct(16),oct(64)], W=[0.4,0.35,0.25], sm=x=>x*x*(3-2*x);
    const smp=([a,n],x,y)=>{ const fx=x*n/w, fy=y*n/h, x0=Math.floor(fx), y0=Math.floor(fy), tx=sm(fx-x0), ty=sm(fy-y0);
      const q=(i,j)=>a[(j%n)*n+(i%n)], a0=q(x0,y0)+(q(x0+1,y0)-q(x0,y0))*tx, a1=q(x0,y0+1)+(q(x0+1,y0+1)-q(x0,y0+1))*tx; return a0+(a1-a0)*ty; };
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){ let v=0; for(let k=0;k<3;k++) v+=W[k]*smp(O[k],x,y); v=v*0.75+rr()*0.25;
      const c=Math.round(40+v*176), i=(y*w+x)*4; id.data[i]=id.data[i+1]=id.data[i+2]=c; id.data[i+3]=255; }
    g.putImageData(id,0,0); });
  T.plank=mk(64,32,(g,w,h)=>{   // boards 8 high: seams, grain, knots, staggered ends
    for(let r=0;r<4;r++){ const y=r*8;
      g.fillStyle=grey(118+rr()*24|0); g.fillRect(0,y,w,8);
      for(let k=0;k<3;k++){ g.strokeStyle=grey(90+rr()*20|0,.7); g.lineWidth=0.6; g.beginPath(); const yy=y+1.5+rr()*5; g.moveTo(0,yy); for(let x=0;x<=w;x+=8) g.lineTo(x,yy+Math.sin(x*0.3+r)*0.6); g.stroke(); }
      g.fillStyle=grey(175,.6); g.fillRect(0,y,w,1); g.fillStyle=grey(45,.9); g.fillRect(0,y+7,w,1);
      const sx=(r*23)%w; g.fillStyle=grey(50,.85); g.fillRect(sx,y,1,8);
      if(rr()<0.6){ g.fillStyle=grey(70,.8); g.beginPath(); g.ellipse((sx+20+rr()*20)%w,y+4,1.6,1,0,0,TAU); g.fill(); }
    } });
  T.thatch=mk(48,24,(g,w,h)=>{   // straw in bundled rows
    for(let i=0;i<260;i++){ const x=rr()*w, y=rr()*h, l=3+rr()*4, v=rr()<0.5?150+rr()*50:70+rr()*40;
      g.strokeStyle=grey(v|0,.8); g.lineWidth=0.7; g.beginPath(); g.moveTo(x,y); g.lineTo(x+(rr()-.5)*1.5,y+l); g.stroke(); }
    for(let y=5;y<h;y+=6){ g.fillStyle=grey(55,.55); g.fillRect(0,y,w,1.2); g.fillStyle=grey(170,.35); g.fillRect(0,y-1,w,0.8); } });
  T.shingle=mk(24,16,(g,w,h)=>{   // overlapping rounded roof tiles
    for(let r=0;r<3;r++) for(let c=-1;c<4;c++){ const x=c*8+(r%2)*4, y=r*6-2;
      g.fillStyle=grey(110+rr()*40|0); g.beginPath(); g.moveTo(x,y); g.lineTo(x+8,y); g.lineTo(x+8,y+5); g.arc(x+4,y+5,4,0,Math.PI); g.closePath(); g.fill();
      g.strokeStyle=grey(40,.8); g.lineWidth=0.8; g.beginPath(); g.arc(x+4,y+5,4,0,Math.PI); g.stroke();
      g.fillStyle=grey(185,.45); g.fillRect(x+1,y+1,3,1); } });
  T.stone=mk(64,48,(g,w,h)=>{   // coursed stone blocks with mortar, chips and speckle
    g.fillStyle=grey(70); g.fillRect(0,0,w,h);
    for(let r=0;r<4;r++){ let x=-(r%2)*9; const y=r*12;
      while(x<w){ const bw=12+rr()*12|0; const v=105+rr()*55|0;
        const bx=Math.max(0,x)+1, ex=Math.min(w,x+bw)-1; if(ex>bx){ g.fillStyle=grey(v); g.fillRect(bx,y+1,ex-bx,10);
          g.fillStyle=grey(Math.min(230,v+40),.6); g.fillRect(bx,y+1,ex-bx,1.2); g.fillStyle=grey(Math.max(30,v-45),.6); g.fillRect(bx,y+9.5,ex-bx,1.5); }
        x+=bw; } }
    for(let i=0;i<220;i++){ g.fillStyle=grey(rr()<0.5?60:190,.35); g.fillRect(rr()*w,rr()*h,1,1); } });
  T.cobble=mk(48,48,(g,w,h)=>{   // rounded cobbles set in dirt
    g.fillStyle=grey(80); g.fillRect(0,0,w,h);
    for(let i=0;i<40;i++){ const x=rr()*w, y=rr()*h, r=3+rr()*3, v=110+rr()*60|0;
      for(const [ox,oy] of [[0,0],[w,0],[-w,0],[0,h],[0,-h]]){ g.fillStyle=grey(v); g.beginPath(); g.ellipse(x+ox,y+oy,r,r*0.8,rr(),0,TAU); g.fill();
        g.fillStyle=grey(Math.min(235,v+45),.55); g.beginPath(); g.ellipse(x+ox-r*0.3,y+oy-r*0.3,r*0.45,r*0.3,0,0,TAU); g.fill(); } } });
  T.bark=mk(16,32,(g,w,h)=>{ for(let i=0;i<22;i++){ const x=rr()*w; g.strokeStyle=grey(rr()<0.6?55:165,.7); g.lineWidth=0.8; g.beginPath(); g.moveTo(x,0); g.bezierCurveTo(x+2,h*0.3,x-2,h*0.7,x,h); g.stroke(); } });
  T.canvas=mk(16,16,(g,w,h)=>{ for(let y=0;y<h;y+=2){ g.fillStyle=grey(100,.5); g.fillRect(0,y,w,1); } for(let x=0;x<w;x+=2){ g.fillStyle=grey(150,.3); g.fillRect(x,0,1,h); } });
  // a light/dark version of each for normal blending (much cheaper to draw every frame than "overlay")
  T.lit={}; for(const k of Object.keys(T)){ if(k==="lit") continue; const src=T[k], c=document.createElement("canvas"); c.width=src.width; c.height=src.height;
    const g=c.getContext("2d"), d=src.getContext("2d").getImageData(0,0,c.width,c.height), o=g.createImageData(c.width,c.height);
    for(let i=0;i<d.data.length;i+=4){ const v=d.data[i]-128; if(v<0){ o.data[i]=o.data[i+1]=o.data[i+2]=0; o.data[i+3]=Math.min(255,-v*2.2); } else { o.data[i]=o.data[i+1]=o.data[i+2]=255; o.data[i+3]=Math.min(255,v*1.6); } }
    g.putImageData(o,0,0); T.lit[k]=c; }
  return T;
})();
const PAT={}, PATL={};
function pat(name){ return PAT[name]||(PAT[name]=ctx.createPattern(TEX[name],"repeat")); }
function patLit(name){ return PATL[name]||(PATL[name]=ctx.createPattern(TEX.lit[name],"repeat")); }
// lay texture `name` over what fn() fills, with the pattern's origin at (x0,y0) so it moves with the thing it covers
function texture(name,x0,y0,alpha,fn,sc=1){
  if(R.lowDetail) return;   // a slow computer drops the surface textures to keep the game smooth
  const p=patLit(name); if(p.setTransform) p.setTransform(new DOMMatrix([sc,0,0,sc,x0,y0]));
  const a=ctx.globalAlpha; ctx.globalAlpha=a*alpha*0.6; ctx.fillStyle=p; fn(); ctx.globalAlpha=a;
}
function texRect(name,x,y,w,h,alpha=0.6,sc=1){ texture(name,x,y,alpha,()=>ctx.fillRect(x,y,w,h),sc); }
function texPg(name,pts,x0,y0,alpha=0.6,sc=1){ texture(name,x0,y0,alpha,()=>{ ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]); ctx.closePath(); ctx.fill(); },sc); }
const isNight=()=>G.w.phase==="night";

// ---- static terrain, drawn once per world
const MINI_H=Math.round(170*S.WORLD_H/S.WORLD_W);
function buildBackground(w){
  const AREA=S.WORLD_W*S.WORLD_H/(2600*2000);
  // the world is big, so the ground is painted into tiles (one huge canvas is too much for some browsers);
  // a seeded generator replays the same marks into each tile
  // only a few tiles are kept at a time (the map is too big to hold it all); one is repainted when the camera comes back to it
  const TX=3, TY=3, tw=Math.ceil(S.WORLD_W/TX), th=Math.ceil(S.WORLD_H/TY), seed=(Math.random()*4294967296)>>>0;
  const tiles=[];
  const paint=(tx,ty)=>{
    const c=document.createElement("canvas"); c.width=tw; c.height=th; const g=c.getContext("2d");
    const ox=tx*tw, oy=ty*th, near=(x,y,m)=>x>ox-m&&x<ox+tw+m&&y>oy-m&&y<oy+th+m;
    let st=seed; const rr=()=>{ st=(st+0x6D2B79F5)>>>0; let t=st; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
    g.translate(-ox,-oy);
    g.fillStyle="#4b6f3f"; g.fillRect(ox,oy,tw,th);
    const gpat=g.createPattern(TEX.noise,"repeat");   // the same pattern in every tile, anchored to the world so tiles meet seamlessly
    const grain=(sc,a)=>{ gpat.setTransform(new DOMMatrix([sc,0,0,sc,0,0])); g.save(); g.globalCompositeOperation="overlay"; g.globalAlpha=a; g.fillStyle=gpat; g.fillRect(ox,oy,tw,th); g.restore(); };
    grain(6,0.4); grain(2,0.28);
    for(let i=0;i<320*AREA;i++){
      const x=rr()*S.WORLD_W,y=rr()*S.WORLD_H,r=60+rr()*200,light=rr()<0.5;
      const gr=g.createRadialGradient(x,y,0,x,y,r);
      gr.addColorStop(0,light?"rgba(120,155,80,.25)":"rgba(35,65,38,.25)"); gr.addColorStop(1,"rgba(0,0,0,0)");
      g.fillStyle=gr; g.fillRect(x-r,y-r,2*r,2*r);
    }
    // dry and lush patches, bare earth and clover
    // (every random number is drawn whether or not it lands in this tile, so all tiles replay the same marks)
    for(let i=0;i<220*AREA;i++){ const x=rr()*S.WORLD_W, y=rr()*S.WORLD_H, r=40+rr()*110, k=rr(), rot=rr()*3; if(!near(x,y,r)) continue;
      const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,k<0.5?"rgba(170,160,80,.2)":"rgba(30,70,35,.22)"); gr.addColorStop(1,"rgba(0,0,0,0)");
      g.fillStyle=gr; g.beginPath(); g.ellipse(x,y,r,r*0.7,rot,0,TAU); g.fill(); }
    for(let i=0;i<90*AREA;i++){ const x=rr()*S.WORLD_W, y=rr()*S.WORLD_H, r=10+rr()*22, ok=near(x,y,r+10);
      for(let k=0;k<5;k++){ const a=rr(),b=rr(),c=rr(),d=rr(),e=rr(); if(ok){ g.fillStyle="rgba(105,82,52,.35)"; g.beginPath(); g.ellipse(x+(a-.5)*r,y+(b-.5)*r*0.6,r*(0.5+c*0.5),r*(0.3+d*0.3),e*3,0,TAU); g.fill(); } }
      for(let k=0;k<6;k++){ const a=rr(),b=rr(),c=rr(),d=rr(),e=rr(); if(ok){ g.fillStyle=a<0.5?"rgba(160,150,135,.8)":"rgba(120,112,100,.8)"; g.beginPath(); g.ellipse(x+(b-.5)*r*1.4,y+(c-.5)*r*0.8,1.2+d*1.4,0.8+e,0,0,TAU); g.fill(); } } }
    for(let i=0;i<1400*AREA;i++){ const x=rr()*S.WORLD_W, y=rr()*S.WORLD_H, c=rr()<0.5?"#3c6a34":"#4e7e3e"; if(!near(x,y,6)) continue;
      for(let k=0;k<3;k++){ const a=k*2.1+x; g.fillStyle=c; g.beginPath(); g.arc(x+Math.cos(a)*1.6,y+Math.sin(a)*1.4,1.5,0,TAU); g.fill(); } }
    // dirt roads from the map edges toward the hall (the raiders' old tracks)
    const cx=S.WORLD_W/2, cy=S.WORLD_H/2;
    for(let i=0;i<4;i++){
      const a=i*TAU/4, ex=cx+Math.cos(a)*4600, ey=cy+Math.sin(a)*4600;   // the main streets run on out to the map edge
      const mx=(cx+ex)/2, my=(cy+ey)/2;
      for(const [wd,col] of [[30,"rgba(95,78,52,.55)"],[20,"rgba(140,115,78,.55)"],[6,"rgba(170,145,100,.35)"]]){
        g.beginPath(); g.moveTo(cx,cy); g.quadraticCurveTo(mx,my,ex,ey); g.strokeStyle=col; g.lineWidth=wd; g.lineCap="round"; g.stroke();
      }
      const nx=-Math.sin(a), ny=Math.cos(a);   // wheel ruts, stones and grass along the edges
      for(const d of [-5,5]){ g.beginPath(); g.moveTo(cx+nx*d,cy+ny*d); g.lineTo(ex+nx*d,ey+ny*d); g.strokeStyle="rgba(75,58,38,.45)"; g.lineWidth=2.2; g.stroke(); }
      for(let k=0;k<4600/9;k++){ const f=rr(), px=cx+(ex-cx)*f, py=cy+(ey-cy)*f, side=(rr()-.5)*2, ok=near(px,py,20);
        const sg=rr()<.5?-1:1, off=15+rr()*3, qx=px+nx*side*13, qy=py+ny*side*13, edge=rr()<0.5, ex2=px+nx*sg*off, ey2=py+ny*sg*off, c=rr(), e1=rr(), e2=rr();
        if(!ok) continue;
        g.fillStyle=c<0.5?"rgba(170,155,130,.8)":"rgba(110,95,75,.8)"; g.beginPath(); g.ellipse(qx,qy,1.2+e1*1.3,0.9+e2*0.6,0,0,TAU); g.fill();
        if(edge){ g.strokeStyle="rgba(70,110,50,.85)"; g.lineWidth=1; g.beginPath(); g.moveTo(ex2,ey2); g.lineTo(ex2-1,ey2-4); g.moveTo(ex2+1.5,ey2); g.lineTo(ex2+2.5,ey2-3.5); g.stroke(); } }
    }
    // a pond or two
    for(let i=0;i<26;i++){
      let px,py; do{ px=200+rr()*(S.WORLD_W-400); py=200+rr()*(S.WORLD_H-400);}while(Math.hypot(px-cx,py-cy)<600);
      const rx=50+rr()*60, ry=30+rr()*35;
      g.fillStyle="#3c5a34"; g.beginPath(); g.ellipse(px,py,rx+12,ry+10,0,0,TAU); g.fill();
      g.fillStyle="#9a8a62"; g.beginPath(); g.ellipse(px,py+2,rx+5,ry+4,0,0,TAU); g.fill();   // muddy shore
      g.fillStyle="rgba(70,58,40,.6)"; g.beginPath(); g.ellipse(px,py+1,rx+2,ry+1.5,0,0,TAU); g.fill();
      const wg=g.createRadialGradient(px-rx*.3,py-ry*.3,4,px,py,rx); wg.addColorStop(0,"#7aaac0"); wg.addColorStop(0.6,"#4a7a94"); wg.addColorStop(1,"#2c5068");
      g.fillStyle=wg; g.beginPath(); g.ellipse(px,py,rx,ry,0,0,TAU); g.fill();
      g.fillStyle="rgba(20,40,55,.35)"; g.beginPath(); g.ellipse(px+rx*0.1,py+ry*0.12,rx*0.55,ry*0.5,0,0,TAU); g.fill();   // deep water
      const pads=3+Math.floor(rr()*5);
      for(let k=0;k<pads;k++){ const a=rr()*TAU, d=0.5+rr()*0.35, lx=px+Math.cos(a)*rx*d, ly=py+Math.sin(a)*ry*d, lr=4+rr()*4;   // lily pads
        g.fillStyle="#4a8a3c"; g.beginPath(); g.moveTo(lx,ly); g.arc(lx,ly,lr,a+0.3,a+TAU-0.3); g.closePath(); g.fill();
        g.strokeStyle="rgba(30,70,30,.6)"; g.lineWidth=0.6; g.stroke();
        if(rr()<0.35){ g.fillStyle="#f4c0d8"; g.beginPath(); g.arc(lx,ly-1,2,0,TAU); g.fill(); g.fillStyle="#f8e070"; g.beginPath(); g.arc(lx,ly-1,0.8,0,TAU); g.fill(); } }
      g.strokeStyle="rgba(255,255,255,.25)"; g.lineWidth=1.5;
      for(let k=0;k<4;k++){ g.beginPath(); g.ellipse(px+(rr()-.5)*rx,py+(rr()-.5)*ry,8+rr()*10,2,0,0,Math.PI); g.stroke(); }
      for(let k=0;k<14;k++){ const a=rr()*TAU; const qx=px+Math.cos(a)*(rx+4), qy=py+Math.sin(a)*(ry+3);
        g.strokeStyle="#2f5a2a"; g.lineWidth=1.5; g.beginPath(); g.moveTo(qx,qy); g.lineTo(qx+(rr()-.5)*4,qy-8-rr()*6); g.stroke(); }
    }
    for(let i=0;i<16000*AREA;i++){
      const x=rr()*S.WORLD_W,y=rr()*S.WORLD_H, c1=30+rr()*45|0, c2=85+rr()*65|0, c3=30+rr()*30|0, h1=rr()*3, h2=rr()*3;
      if(!near(x,y,10)) continue;
      g.strokeStyle=`rgba(${c1},${c2},${c3},.75)`; g.lineWidth=1;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x-1.5,y-4-h1); g.moveTo(x+2,y); g.lineTo(x+3,y-3-h2); if(h1>2.2){ g.moveTo(x+0.5,y); g.lineTo(x+0.8,y-6-h2); } g.stroke();
    }
    const fc=["#f2e9a0","#e8a0c8","#ffffff","#b8a0f0","#f0b060"];
    for(let i=0;i<260*AREA;i++){ // flower meadows
      const x=rr()*S.WORLD_W,y=rr()*S.WORLD_H, f=fc[i%5];
      const ok=near(x,y,40); for(let k=0;k<12;k++){ const fx=x+(rr()-.5)*50, fy=y+(rr()-.5)*36; if(ok){ g.fillStyle=f; g.fillRect(fx,fy,2,2); } }
    }
    for(let i=0;i<700*AREA;i++){ const x=rr()*S.WORLD_W,y=rr()*S.WORLD_H, ex=1.5+rr()*2.5, ey=1+rr()*1.5; if(!near(x,y,6)) continue; g.fillStyle="rgba(150,145,130,.65)"; g.beginPath(); g.ellipse(x,y,ex,ey,0,0,TAU); g.fill(); }
    // dark forest edge
    const e=160;
    for(const [x0,y0,x1,y1,w,h] of [[0,0,0,e,S.WORLD_W,e],[0,S.WORLD_H,0,S.WORLD_H-e,S.WORLD_W,e],[0,0,e,0,e,S.WORLD_H],[S.WORLD_W,0,S.WORLD_W-e,0,e,S.WORLD_H]]){
      const gr=g.createLinearGradient(x0,y0,x1,y1); gr.addColorStop(0,"rgba(15,30,18,.75)"); gr.addColorStop(1,"rgba(15,30,18,0)");
      g.fillStyle=gr; g.fillRect(Math.min(x0,x1),Math.min(y0,y1),w,h);
    }
    return c;
  };
  const m=document.createElement("canvas"); m.width=170; m.height=MINI_H; const mg=m.getContext("2d");
  for(let ty=0;ty<TY;ty++) for(let tx=0;tx<TX;tx++){
    const c=paint(tx,ty), x=tx*tw, y=ty*th;
    mg.drawImage(c,x*170/S.WORLD_W,y*MINI_H/S.WORLD_H,tw*170/S.WORLD_W,th*MINI_H/S.WORLD_H);
    tiles.push({c:null,x,y,tx,ty,used:0});
  }
  R.bg={tiles,tw,th,paint,kept:[]};
  R.mini=m;
}
// draw the part of the ground the camera sees, from whichever tiles it overlaps
function drawGround(sx,sy,sw,sh,dx,dy){
  const bg=R.bg;
  for(const t of bg.tiles){
    const x0=Math.max(sx,t.x), y0=Math.max(sy,t.y), x1=Math.min(sx+sw,t.x+bg.tw), y1=Math.min(sy+sh,t.y+bg.th);
    if(x1<=x0||y1<=y0) continue;
    t.used=R.time;
    if(!t.c){ t.c=bg.paint(t.tx,t.ty); bg.kept.push(t);   // keep at most 5 painted tiles
      if(bg.kept.length>5){ bg.kept.sort((a,b)=>a.used-b.used); const old=bg.kept.shift(); old.c=null; } }
    ctx.drawImage(t.c,x0-t.x,y0-t.y,x1-x0,y1-y0,dx+x0-sx,dy+y0-sy,x1-x0,y1-y0);
  }
}
function spawnCritters(w){
  R.critters=[];
  for(let i=0;i<70;i++){
    let x,y; do{ x=80+rnd()*(S.WORLD_W-160); y=80+rnd()*(S.WORLD_H-160);}while(dist(x,y,w.hall.x,w.hall.y)<380);
    const kind=i<26?"rabbit":"deer";
    R.critters.push({kind,x,y,tx:x,ty:y,dir:1,walk:0,t:rnd()*4,spd:kind==="rabbit"?120:150});
  }
}

// ---- particles
function part(x,y,o){ R.parts.push(Object.assign({x,y,vx:0,vy:0,g:0,life:0.6,t:0,size:2,col:"#fff",fade:true,glow:false,shrink:false},o)); }
function burst(x,y,n,col,spd,o={}){ for(let i=0;i<n;i++){ const a=rnd()*TAU, s=spd*(0.4+rnd()*0.6); part(x,y,Object.assign({vx:Math.cos(a)*s,vy:Math.sin(a)*s-20,g:120,life:0.4+rnd()*0.4,col,size:1.5+rnd()*1.5},o)); } }
function watchEffects(w){
  for(const f of w.effects){
    if(R.seen.has(f)) continue; R.seen.add(f);
    if(f.kind==="slash"){ burst(f.x,f.y-8,6,"#e8e0d0",70); burst(f.x,f.y-8,4,"#a02a24",60); }
    else if(f.kind==="puff") for(let i=0;i<14;i++){ const a=rnd()*TAU; part(f.x+Math.cos(a)*10,f.y+Math.sin(a)*6,{vx:Math.cos(a)*40,vy:Math.sin(a)*20-15,life:0.8+rnd()*0.4,col:"rgba(200,190,170,.7)",size:4+rnd()*4,shrink:true}); }
    else if(f.kind==="ring") for(let i=0;i<Math.min(60,f.r);i++){ const a=rnd()*TAU, r=rnd()*f.r; part(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r,{vy:-30-rnd()*30,life:1+rnd(),col:"#ffe8a0",size:2,glow:true}); }
    else if(f.kind==="heal") for(let i=0;i<4;i++) part(f.x+(rnd()-.5)*12,f.y+(rnd()-.5)*8,{vy:-25-rnd()*15,life:0.7,col:"#90f0a0",size:2,glow:true,shrink:true});
    else if(f.kind==="hammer") for(let i=0;i<3;i++){ const a=-Math.PI/2+(rnd()-.5)*2; part(f.x,f.y,{vx:Math.cos(a)*50,vy:Math.sin(a)*50,g:120,life:0.3,col:"#ffe8a0",size:1.5,glow:true,shrink:true}); }
    else if(f.kind==="shot"){ R.arrows.push({x:f.x,y:f.y-12,x2:f.x2,y2:f.y2-8,t:0,ttl:0.22}); }
    else if(f.kind==="stone"){ R.arrows.push({x:f.x,y:f.y-12,x2:f.x2,y2:f.y2,t:0,ttl:f.ttl,stone:true}); }
    else if(f.kind==="text"){
      const m=/\+1 (wood|stone|food)/.exec(f.text);
      if(m) burst(f.x,f.y+10,4,{wood:"#c8a070",stone:"#c0c0c8",food:"#d84a6a"}[m[1]],50);
    }
  }
}
function updateRender(dt,simDt){
  const w=G.w;
  if(R.world!==w){ R.world=w; buildBackground(w); spawnCritters(w); R.parts=[]; R.arrows=[]; R.logN=w.log.length; R.banner=null; }
  R.time+=dt;
  watchEffects(w);
  for(const p of R.parts){ p.t+=dt; p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; }
  R.parts=R.parts.filter(p=>p.t<p.life);
  if(R.parts.length>900) R.parts.splice(0,R.parts.length-900);
  for(const a of R.arrows) a.t+=dt; R.arrows=R.arrows.filter(a=>a.t<a.ttl);
  if(simDt>0){
    // chimney smoke and burning buildings
    R.smokeT-=simDt;
    if(R.smokeT<=0){
      R.smokeT=0.25;
      for(const b of w.buildings){
        const chim=b.built&&(b.kind==="hut"||b.kind==="tavern"||(b===w.hall&&w.tier>=1&&w.tier<=3));
        if(chim && rnd()<0.5) part(b.x+b.w*0.25,b.y-b.h/2-14,{vx:6+rnd()*6,vy:-18-rnd()*8,life:2.2,col:"rgba(190,190,190,.35)",size:3,shrink:false,grow:true});
        if(b===w.hall&&w.tier===0&&rnd()<0.7) part(b.x+b.w/2+16,b.y+b.h/2-4,{vx:rnd()*6-3,vy:-22,life:1.6,col:"rgba(170,170,170,.35)",size:3,grow:true});
      }
    }
    for(const b of w.buildings){
      const f=b.hp/b.max_hp;
      if(b.built && f<0.35 && rnd()<simDt*14){
        part(b.x+(rnd()-.5)*b.w*0.7,b.y-b.h/2+rnd()*b.h*0.4,{vy:-40-rnd()*30,vx:(rnd()-.5)*10,life:0.6,col:rnd()<0.5?"#ffb030":"#ff6020",size:3,glow:true,shrink:true});
        if(rnd()<0.3) part(b.x,b.y-b.h/2-10,{vy:-25,vx:5,life:2,col:"rgba(60,55,55,.4)",size:5,grow:true});
      }
    }
    // fireflies at night
    if(isNight()){
      R.fireflyT-=simDt;
      if(R.fireflyT<=0){ R.fireflyT=0.08; part(G.cam[0]+rnd()*viewW(),G.cam[1]+rnd()*viewH(),{vx:(rnd()-.5)*14,vy:(rnd()-.5)*14,life:2.5+rnd()*2,col:"#e8ff90",size:1.6,glow:true,twinkle:true}); }
    }
    // wildlife wanders and flees from people
    const threats=[w.leader,...w.enemies,...w.settlers.filter(s=>!s.indoors)];
    for(const c of R.critters){
      let fleeing=false;
      for(const t of threats){ if(t.hp>0 && Math.abs(t.x-c.x)<140 && Math.abs(t.y-c.y)<140 && dist(t.x,t.y,c.x,c.y)<130){
        const a=Math.atan2(c.y-t.y,c.x-t.x); c.tx=c.x+Math.cos(a)*160; c.ty=c.y+Math.sin(a)*160; fleeing=true; break; } }
      c.t-=simDt;
      if(!fleeing && c.t<=0){ c.t=2+rnd()*5; const a=rnd()*TAU, r=rnd()*90; c.tx=c.x+Math.cos(a)*r; c.ty=c.y+Math.sin(a)*r; }
      c.tx=Math.max(40,Math.min(S.WORLD_W-40,c.tx)); c.ty=Math.max(40,Math.min(S.WORLD_H-40,c.ty));
      const d=dist(c.x,c.y,c.tx,c.ty), sp=(fleeing?c.spd:c.spd*0.25)*simDt;
      if(d>2){ const st=Math.min(d,sp); c.x+=(c.tx-c.x)/d*st; c.y+=(c.ty-c.y)/d*st; c.walk+=st; if(Math.abs(c.tx-c.x)>1) c.dir=c.tx>c.x?1:-1; c.moving=true; } else c.moving=false;
    }
  }
  // banners for raids and new stages
  for(let i=R.logN;i<w.log.length;i++){
    const [,msg,kind]=w.log[i];
    if(kind==="bad" && msg.includes("march on you")) R.banner={text:msg.split(" march on you")[0],sub:"march on you from the "+msg.split(" from the ")[1].split("!")[0],col:COL.bad,t:0};
    else if(msg.startsWith("You burned the")) R.banner={text:msg.split("!")[0]+"!",sub:"Their land is free",col:COL.good,t:0};
    else if(kind==="bad" && (msg.includes("have grown into") || msg.startsWith("A new band") || msg.includes("are raising a war post"))) R.banner={text:msg.split(" to the ")[0].replace(/ has made camp$/,""),sub:"A rival grows stronger",col:[230,150,120],t:0};
    else if(msg.startsWith("Your settlement is now")) R.banner={text:S.TIERS[w.tier].name,sub:"Your settlement has grown",col:COL.gold,t:0};
    else if(msg.startsWith("Your people feel")) R.banner={text:S.COZY_LEVELS[w.cozy.level].name,sub:"Cozy level "+w.cozy.level,col:[245,170,190],t:0};
    else if(msg.startsWith("Research complete")) R.banner={text:msg.replace("Research complete: ",""),sub:"Research complete",col:[150,190,240],t:0};
    else if(msg.startsWith("The raid is beaten")) R.banner={text:"The raid is beaten back",sub:"Dawn breaks",col:COL.good,t:0};
  }
  R.logN=w.log.length;
  if(R.banner){ R.banner.t+=dt; if(R.banner.t>3.2) R.banner=null; }
}

// ---- motion tracking for walk cycles
function motion(e){
  const v=e._m||(e._m={px:e.x,py:e.y,walk:0,dir:1,moving:false,still:0});
  const dx=e.x-v.px, dy=e.y-v.py, d=Math.hypot(dx,dy);
  if(d>0.05){ v.walk+=d; v.moving=true; v.still=0; if(Math.abs(dx)>0.05) v.dir=dx>0?1:-1; }
  else if(++v.still>4) v.moving=false;
  v.px=e.x; v.py=e.y; return v;
}
const SKINS=["#f1c9a5","#e0ac84","#c68c60","#9a6440","#f5d6bc","#7a4a2e"];
const HAIRS=["#2a1d14","#5a3a1e","#8a5a2a","#c89a50","#d8c8a0","#3a3030","#a04020"];
function looks(e){ return e._v||(e._v={skin:SKINS[rnd()*SKINS.length|0],hair:HAIRS[rnd()*HAIRS.length|0],tint:0.85+rnd()*0.3,torch:rnd()<0.4,beard:rnd()<0.35}); }

// ---- tools held in hand, drawn pointing up from the grip
function tool(kind,x,y,ang,s){
  ctx.save(); ctx.translate(x,y); ctx.rotate(ang); ctx.scale(s,s);
  const wood="#7a5530", steel="#c8ccd4";
  if(kind==="axe"){ ln(0,2,0,-10,wood,1.6); pg([[0,-10],[4,-12],[5,-7],[0,-7]],steel); }
  else if(kind==="bow"){ ctx.beginPath(); ctx.arc(0,-6,7,-Math.PI/2-1.1,-Math.PI/2+1.1); ctx.strokeStyle=wood; ctx.lineWidth=1.8; ctx.stroke(); ln(-6.2,-9.3,6.2,-9.3,"#e8e0d0",0.8); }
  else if(kind==="staff"){ ln(0,3,0,-16,wood,1.6); fillC(0,-17,2.2,"#e8d070"); }
  else if(kind==="hammer"){ ln(0,2,0,-9,wood,1.6); ctx.fillStyle="#9aa0aa"; ctx.fillRect(-3.5,-12,7,3.5); }
  else if(kind==="pick"){ ln(0,2,0,-10,wood,1.6); ctx.beginPath(); ctx.moveTo(-5,-8); ctx.quadraticCurveTo(0,-12,5,-8); ctx.strokeStyle=steel; ctx.lineWidth=1.8; ctx.stroke(); }
  else if(kind==="hoe"){ ln(0,2,0,-12,wood,1.4); ln(0,-12,4,-11,steel,2); }
  else if(kind==="spear"){ ln(0,3,0,-15,wood,1.4); pg([[0,-20],[2,-15],[-2,-15]],steel); }
  else if(kind==="sword"){ ln(0,-1,0,-12,"#e8ecf2",2); ln(-3,-1,3,-1,"#b09040",1.6); ln(0,0,0,2,"#5a3a20",1.6); }
  else if(kind==="pitchfork"){ ln(0,3,0,-12,wood,1.4); ln(-3,-12,3,-12,steel,1.2); for(const k of [-3,0,3]) ln(k,-12,k,-16,steel,1); }
  else if(kind==="club"){ ln(0,2,0,-9,"#6a4a2a",2.4); fillC(0,-9,2.2,"#6a4a2a"); }
  else if(kind==="bigaxe"){ ln(0,3,0,-12,wood,1.8); ctx.beginPath(); ctx.moveTo(0,-13); ctx.quadraticCurveTo(7,-10,0,-5); ctx.fillStyle=steel; ctx.fill(); ctx.beginPath(); ctx.moveTo(0,-13); ctx.quadraticCurveTo(-7,-10,0,-5); ctx.fill(); }
  else if(kind==="lance"){ ln(0,4,0,-24,"#d8d0c0",2); pg([[0,-28],[1.8,-23],[-1.8,-23]],steel); }
  else if(kind==="torch"){ ln(0,2,0,-9,"#5a3a20",1.8); const fl=1+0.25*Math.sin(R.time*22+x); fillC(0,-11,3*fl,"#ff8a20"); fillC(0,-11.5,1.8*fl,"#ffe070"); }
  ctx.restore();
}
function shieldAt(x,y,kind){
  if(kind==="round"){ fillC(x,y,4.5,"#7a4a24"); fillC(x,y,1.5,"#c8ccd4"); ctx.beginPath(); ctx.arc(x,y,4.5,0,TAU); ctx.strokeStyle="#3a2414"; ctx.lineWidth=1; ctx.stroke(); }
  else if(kind==="kite"){ pg([[x-4,y-5],[x+4,y-5],[x+4,y],[x,y+6],[x-4,y]],"#3a4a8a","#1a2040"); ln(x,y-4,x,y+4,"#e8d070",1.2); }
  else if(kind==="heater"){ pg([[x-4,y-5],[x+4,y-5],[x+4,y],[x,y+5],[x-4,y]],"#a02a2a","#401010"); ln(x-3,y-1,x+3,y-1,"#f0d060",1.2); }
}
// a little figure standing at (x,y) = its feet
function person(x,y,o){
  const s=o.scale||1, mv=o.moving, ph=o.walk*0.22, dir=o.dir||1;
  const bob=mv?Math.abs(Math.sin(ph))*1.2*s:0, leg=mv?Math.sin(ph)*2.4*s:0;
  if(!o.mounted){
    shadow(x,y,6*s,2.4*s);
    ln(x-1.8*s,y-6*s-bob,x-1.8*s+leg,y-0.5,o.legs||"#3a2e26",2*s);
    ln(x+1.8*s,y-6*s-bob,x+1.8*s-leg,y-0.5,o.legs||"#3a2e26",2*s);
  }
  const hip=y-(o.mounted?2:6)*s-bob, top=hip-9*s, hy=top-3.6*s;
  if(o.cape){ pg([[x-3*s,top+1*s],[x+3*s,top+1*s],[x+5*s-dir*2*s,hip+2*s],[x-5*s-dir*2*s,hip+2*s]],o.cape); }
  if(o.shield&&dir>0) shieldAt(x-dir*5*s,hip-4*s,o.shield);
  ctx.beginPath(); ctx.roundRect(x-4*s,top,8*s,10*s,[3*s,3*s,2*s,2*s]); ctx.fillStyle=css(o.body); ctx.fill();
  ctx.fillStyle="rgba(0,0,0,.2)"; ctx.beginPath(); ctx.roundRect(x+(dir>0?0.5:-4)*s,top+1*s,3.5*s,9*s,[0,2*s,2*s,0]); ctx.fill();   // the side away from the light
  ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(x-3.2*s,top+1.2*s,1.4*s,6*s);
  ctx.beginPath(); ctx.roundRect(x-4*s,top,8*s,10*s,[3*s,3*s,2*s,2*s]); ctx.strokeStyle="rgba(0,0,0,.45)"; ctx.lineWidth=1; ctx.stroke();
  ln(x-2.4*s,top+0.8*s,x+2.4*s,top+0.8*s,"rgba(0,0,0,.25)",0.9*s);   // collar
  if(o.belt) ln(x-4*s,hip-2*s,x+4*s,hip-2*s,o.belt,1.4*s);
  if(o.tabard) pg([[x-2*s,top+1*s],[x+2*s,top+1*s],[x+2*s,hip],[x-2*s,hip]],o.tabard);
  fillC(x,hy,3.5*s,o.skin); fillC(x+dir*1.2*s,hy+0.6*s,2.6*s,"rgba(0,0,0,.1)"); fillC(x-dir*1.1*s,hy-1*s,1.1*s,"rgba(255,255,255,.18)");
  const hat=o.hat||"hair";
  if(hat==="hair"){ ctx.beginPath(); ctx.arc(x,hy-0.4*s,3.7*s,Math.PI*1.05,Math.PI*1.95); ctx.fillStyle=o.hair; ctx.fill(); }
  else if(hat==="straw"){ ell(x,hy-2*s,6*s,1.8*s,"#d8b860"); ell(x,hy-3*s,3*s,1.8*s,"#c8a850"); }
  else if(hat==="cap"){ ctx.beginPath(); ctx.arc(x,hy-0.5*s,3.8*s,Math.PI,TAU); ctx.fillStyle=o.capCol||"#7a7a88"; ctx.fill(); }
  else if(hat==="helm"){ ctx.beginPath(); ctx.arc(x,hy-0.3*s,3.9*s,Math.PI,TAU); ctx.fillStyle="#9aa0ac"; ctx.fill(); ln(x+dir*1.2*s,hy-1*s,x+dir*1.2*s,hy+2*s,"#7a808c",1.2*s); }
  else if(hat==="hood"){ ctx.beginPath(); ctx.arc(x,hy,4.4*s,Math.PI*0.85,Math.PI*2.15); ctx.fillStyle=o.hoodCol; ctx.fill(); fillC(x+dir*0.8*s,hy+0.6*s,2.4*s,"rgba(30,20,15,.7)"); }
  else if(hat==="horns"){ ctx.beginPath(); ctx.arc(x,hy-0.3*s,3.9*s,Math.PI,TAU); ctx.fillStyle="#6a6a70"; ctx.fill(); ln(x-3.5*s,hy-1*s,x-5.5*s,hy-5.5*s,"#e8e0c8",1.4*s); ln(x+3.5*s,hy-1*s,x+5.5*s,hy-5.5*s,"#e8e0c8",1.4*s); ell(x,hy+0.5*s,4.2*s,1.2*s,"#6a4a30"); }
  else if(hat==="kettle"){ ell(x,hy-1*s,5.6*s,1.6*s,"#8a909c"); ctx.beginPath(); ctx.arc(x,hy-1*s,3.5*s,Math.PI,TAU); ctx.fillStyle="#9aa0ac"; ctx.fill(); }
  else if(hat==="greathelm"){ ctx.beginPath(); ctx.roundRect(x-3.8*s,hy-4*s,7.6*s,7.6*s,1.5*s); ctx.fillStyle="#c8ccd4"; ctx.fill(); ln(x-2.5*s,hy-0.5*s,x+2.5*s,hy-0.5*s,"#202028",1.2*s); ctx.beginPath(); ctx.moveTo(x,hy-4*s); ctx.quadraticCurveTo(x-dir*7*s,hy-8*s,x-dir*8*s,hy-2*s); ctx.strokeStyle="#c02828"; ctx.lineWidth=2*s; ctx.stroke(); }
  else if(hat==="crown"){ ctx.beginPath(); ctx.arc(x,hy-0.4*s,3.7*s,Math.PI*1.05,Math.PI*1.95); ctx.fillStyle=o.hair; ctx.fill(); pg([[x-3.2*s,hy-2.5*s],[x-3.2*s,hy-5.5*s],[x-1.6*s,hy-4*s],[x,hy-6.2*s],[x+1.6*s,hy-4*s],[x+3.2*s,hy-5.5*s],[x+3.2*s,hy-2.5*s]],"#f0c840","#8a6a10"); }
  if(o.beard&&hat!=="greathelm") ell(x+dir*0.5*s,hy+2.6*s,2.4*s,1.4*s,o.hair);
  if(o.tool){ const ang=dir*(-0.35+(o.swing||0)*1.3); tool(o.tool,x+dir*4.5*s,hip-4*s,ang,s); }
  if(o.offhand) tool(o.offhand,x-dir*4.5*s,hip-4*s,-dir*0.2,s);
  if(o.shield&&dir<0) shieldAt(x-dir*5*s,hip-4*s,o.shield);
}
// a merchant's covered wagon pulled by a horse, with the merchant walking alongside
function drawCaravan(cv,sx,sy){
  const m=motion(cv), dir=m.dir;
  horse(sx+dir*20,sy,dir,m.walk,m.moving,"#8a5a3a");
  shadow(sx,sy,18,4);
  ctx.fillStyle="#6a4a2a"; ctx.fillRect(sx-14,sy-12,28,8);
  ctx.beginPath(); ctx.moveTo(sx-14,sy-12); ctx.quadraticCurveTo(sx,sy-30,sx+14,sy-12); ctx.closePath(); ctx.fillStyle="#e8dcc0"; ctx.fill(); ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=1; ctx.stroke();
  for(const k of [-6,0,6]) ln(sx+k,sy-12,sx+k*1.1,sy-25+Math.abs(k)*0.4,"#c8b890",1);
  for(const wx of [sx-9,sx+9]){ fillC(wx,sy-2,4.5,"#3a2a1a"); fillC(wx,sy-2,1.6,"#8a6a40"); }
  person(sx-dir*20,sy+2,{body:"#7a3a5a",skin:"#e0ac84",hair:"#5a3a1e",dir,walk:m.walk,moving:m.moving,hat:"hood",hoodCol:"#5a2a4a",belt:"#c8a040"});
  if(cv.state==="trading"){ const nb=cv.community.name; ctx.font=`bold 11px ${FONT}`; const nw=ctx.measureText(nb).width+12;
    ctx.beginPath(); ctx.roundRect(sx-nw/2,sy-46,nw,15,7); ctx.fillStyle="rgba(30,24,18,.75)"; ctx.fill(); text(nb,sx,sy-38,`bold 11px ${FONT}`,[230,230,240],true); }
}
function horse(x,y,dir,walk,moving,col){
  shadow(x,y,11,3.5);
  const ph=walk*0.25, k=moving?Math.sin(ph)*3:0;
  for(const [lx2,off] of [[-6,k],[-3,-k],[4,-k],[7,k]]) ln(x+lx2*dir,y-7,x+lx2*dir+off,y-0.5,shade(col,0.7),2);
  ell(x,y-9,10,5,col);
  ln(x+dir*8,y-11,x+dir*12,y-17,col,4); ell(x+dir*13.5,y-17.5,3.5,2.2,col);
  ln(x-dir*10,y-10,x-dir*13,y-5,"#2a1a10",2);
  pg([[x-5,y-13],[x+5,y-13],[x+5,y-7],[x-5,y-7]],"#8a1e1e");
}

// ---- resource nodes
// ---- detailed sprites for trees and rocks, painted once at 2x and reused (variants by position)
const SPR={};
function sprite(key,w,h,paint){
  let s=SPR[key]; if(s) return s;
  const c=document.createElement("canvas"), K=2; c.width=w*K; c.height=h*K; const g=c.getContext("2d"); g.scale(K,K); paint(g);
  return SPR[key]=c;
}
function seeded(n){ let st=(n*2654435761)>>>0||1; return ()=>{ st=(Math.imul(st,1664525)+1013904223)>>>0; return st/4294967296; }; }
const C2=(g,x,y,r,c)=>{ g.beginPath(); g.arc(x,y,r,0,TAU); g.fillStyle=c; g.fill(); };
// a tree is a trunk sprite and a canopy sprite (48x60, base at 24,54) so the canopy can sway on its own
function treeSprites(pine,v,fruit){
  const key=`t${pine?1:0}${v}${fruit?1:0}`;
  const trunk=sprite(key+"k",48,60,g=>{
    const r=seeded(v*7+1), tw=pine?3.2:4.2;
    g.fillStyle="#5a3a22"; g.beginPath(); g.moveTo(24-tw-2.5,55); g.quadraticCurveTo(24-tw,50,24-tw*0.7,36); g.lineTo(24+tw*0.7,36); g.quadraticCurveTo(24+tw,50,24+tw+2.5,55); g.closePath(); g.fill();
    g.fillStyle="rgba(0,0,0,.28)"; g.beginPath(); g.moveTo(24,36); g.lineTo(24+tw*0.7,36); g.quadraticCurveTo(24+tw,50,24+tw+2.5,55); g.lineTo(24,55); g.fill();
    for(let i=0;i<6;i++){ const x=24-tw+r()*tw*2; g.strokeStyle=r()<0.5?"rgba(30,18,10,.6)":"rgba(140,100,60,.5)"; g.lineWidth=0.5; g.beginPath(); g.moveTo(x,54); g.lineTo(x+(r()-.5),38); g.stroke(); }
    g.fillStyle="#4a3a22"; for(const d of [-1,1]){ g.beginPath(); g.ellipse(24+d*(tw+2),54.5,2.4,1,0,0,TAU); g.fill(); }
  });
  const canopy=sprite(key+"c",48,60,g=>{
    const r=seeded(v*13+5);
    if(pine){
      const tiers=4;
      for(let i=0;i<tiers;i++){ const yb=44-i*8.5, wd=17-i*3.6, top=yb-13;
        const pts=[]; const n=9; for(let k=0;k<=n;k++){ const f=k/n; pts.push([24-wd+2*wd*f, yb+(k%2?2.2:0)+Math.sin(f*Math.PI)*1.2]); }
        g.beginPath(); g.moveTo(24,top); for(const [x,y] of pts) g.lineTo(x,y); g.closePath();
        const gr=g.createLinearGradient(24-wd,0,24+wd,0); gr.addColorStop(0,"#3e7e46"); gr.addColorStop(0.45,"#2c6838"); gr.addColorStop(1,"#1a4626"); g.fillStyle=gr; g.fill();
        for(let k=0;k<16;k++){ const f=r(), x=24+(f-.5)*2*wd*0.85, y=top+4+r()*(yb-top-4); if(Math.abs(x-24)>(y-top)/(yb-top)*wd) continue;
          g.strokeStyle=x<24?"rgba(120,180,110,.55)":"rgba(10,40,20,.5)"; g.lineWidth=0.6; g.beginPath(); g.moveTo(x,y); g.lineTo(x+(x<24?-2:2),y+2.5); g.stroke(); }
        g.fillStyle="rgba(0,0,0,.18)"; g.beginPath(); g.moveTo(24-wd,yb); g.lineTo(24+wd,yb); g.lineTo(24+wd*0.8,yb+1.6); g.lineTo(24-wd*0.8,yb+1.6); g.fill();
      }
      C2(g,24,10,1.4,"#4a8a50");
    } else {
      const cx=24, cy=36, R=15;
      C2(g,cx+1.5,cy+2.5,R*1.02,"#173e1e");                       // shade under the crown
      const clumps=[]; for(let i=0;i<15;i++){ const a=r()*TAU, d=r()*R*0.62; clumps.push([cx+Math.cos(a)*d, cy+Math.sin(a)*d*0.85-2, R*(0.38+r()*0.22)]); }
      clumps.sort((a,b)=>a[1]-b[1]);
      for(const [x,y,rad] of clumps){ const gr=g.createRadialGradient(x-rad*0.35,y-rad*0.45,rad*0.1,x,y,rad);
        gr.addColorStop(0,"#5a9e54"); gr.addColorStop(0.55,"#35753a"); gr.addColorStop(1,"#21522a"); g.fillStyle=gr; g.beginPath(); g.arc(x,y,rad,0,TAU); g.fill(); }
      for(let i=0;i<80;i++){ const a=r()*TAU, d=Math.sqrt(r())*R*0.95, x=cx+Math.cos(a)*d, y=cy+Math.sin(a)*d*0.85-2, up=(x-cx)*0.6+(y-cy)<1;
        g.fillStyle=up?`rgba(160,210,125,${0.3+r()*0.35})`:`rgba(20,55,28,${0.15+r()*0.2})`; g.beginPath(); g.ellipse(x,y,1.3,0.9,r()*3,0,TAU); g.fill(); }
      const hl=g.createRadialGradient(cx-6,cy-9,1,cx-4,cy-6,R*0.8); hl.addColorStop(0,"rgba(220,240,160,.28)"); hl.addColorStop(1,"rgba(220,240,160,0)"); g.fillStyle=hl; g.beginPath(); g.arc(cx,cy-2,R,0,TAU); g.fill();
      if(fruit) for(let i=0;i<7;i++){ const a=r()*TAU, d=r()*R*0.75; C2(g,cx+Math.cos(a)*d,cy+Math.sin(a)*d*0.8,1.3,"#c8302a"); C2(g,cx+Math.cos(a)*d-0.4,cy+Math.sin(a)*d*0.8-0.4,0.45,"#ff9a80"); }
    }
  });
  return [trunk,canopy];
}
// a rock: faceted, lit from the top left, with cracks, lichen and grit (52x40, centre 26,24, radius 20)
function rockSprite(v,kind){
  return sprite(`r${kind}${v}`,52,40,g=>{
    const r=seeded(v*31+(kind==="iron"?7:kind==="goldvein"?11:3)), cx=26, cy=24, R=20;
    const base=kind==="iron"?[92,92,104]:kind==="goldvein"?[108,102,90]:[128,128,138];
    const col=(k)=>`rgb(${base.map(c=>Math.max(0,Math.min(255,Math.round(c*k)))).join(",")})`;
    const pts=[]; const n=9; for(let i=0;i<n;i++){ const a=Math.PI+i/n*TAU, rad=R*(0.78+r()*0.22); pts.push([cx+Math.cos(a)*rad, cy+Math.sin(a)*rad*(Math.sin(a)>0?0.42:0.82)]); }
    g.beginPath(); g.moveTo(pts[0][0],pts[0][1]); for(const p of pts) g.lineTo(p[0],p[1]); g.closePath(); g.fillStyle=col(0.82); g.fill();
    const top=[cx-R*0.15+r()*4,cy-R*0.25];   // facets fan out from a point near the top
    for(let i=0;i<n;i++){ const a=pts[i], b=pts[(i+1)%n], mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
      const lit=Math.max(0,-(mx-cx)/R*0.6-(my-cy)/R*0.9); g.beginPath(); g.moveTo(top[0],top[1]); g.lineTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.closePath();
      g.fillStyle=col(0.7+lit*0.55+r()*0.08); g.fill(); g.strokeStyle="rgba(30,30,40,.25)"; g.lineWidth=0.4; g.stroke(); }
    g.beginPath(); g.moveTo(pts[0][0],pts[0][1]); for(const p of pts) g.lineTo(p[0],p[1]); g.closePath(); g.strokeStyle="rgba(25,25,32,.7)"; g.lineWidth=0.8; g.stroke();
    for(let i=0;i<3;i++){ let x=cx+(r()-.5)*R, y=cy-R*0.3+r()*R*0.4; g.strokeStyle="rgba(25,25,35,.55)"; g.lineWidth=0.6; g.beginPath(); g.moveTo(x,y);
      for(let k=0;k<3;k++){ x+=(r()-.3)*5; y+=r()*3.5; g.lineTo(x,y); } g.stroke(); }
    if(kind==="rock") for(let i=0;i<4+r()*5;i++){ const x=cx+(r()-.5)*R*1.3, y=cy-R*0.2+(r()-.3)*R*0.5; g.fillStyle=r()<0.6?"rgba(110,140,70,.6)":"rgba(200,190,120,.5)"; g.beginPath(); g.ellipse(x,y,1.5+r()*2,0.9+r(),0,0,TAU); g.fill(); }
    for(let i=0;i<60;i++){ const x=cx+(r()-.5)*R*1.6, y=cy+(r()-.5)*R*1.1; g.fillStyle=r()<0.5?"rgba(255,255,255,.2)":"rgba(0,0,0,.22)"; g.fillRect(x,y,0.5,0.5); }
    if(kind!=="rock"){ const fl=kind==="goldvein"?["#f8d860","#c8a030"]:["#d0884a","#8a4a2a"];
      for(let i=0;i<9;i++){ const x=cx+(r()-.5)*R*1.2, y=cy-R*0.2+(r()-.4)*R*0.6; g.fillStyle=fl[1]; g.beginPath(); g.ellipse(x,y,1.6,1.1,r()*3,0,TAU); g.fill(); g.fillStyle=fl[0]; g.beginPath(); g.ellipse(x-0.4,y-0.4,0.9,0.6,0,0,TAU); g.fill(); }
      if(kind==="goldvein"){ g.strokeStyle="#e8b830"; g.lineWidth=1; g.beginPath(); g.moveTo(cx-R*0.5,cy+2); g.quadraticCurveTo(cx,cy-6,cx+R*0.45,cy-R*0.45); g.stroke(); } }
  });
}
function drawNode(n,sx,sy){
  const h=hash(n.x,n.y);
  if(n.kind==="tree"){
    const sway=Math.sin(R.time*1.3+n.x*0.05)*1.2, sc=0.75+0.25*n.amount/n.max_amount;
    const [trunk,canopy]=treeSprites(h<0.4,Math.floor(h*97)%6,h>0.85);
    shadow(sx+5*sc,sy+1,17*sc,5.5*sc);
    const dw=48*sc, dh=60*sc, dx=sx-24*sc, dy=sy-54*sc;
    ctx.drawImage(trunk,dx,dy,dw,dh); ctx.drawImage(canopy,dx+sway,dy,dw,dh);
  } else if(n.kind==="rock"||n.kind==="iron"||n.kind==="goldvein"){
    const sc=0.6+0.4*n.amount/n.max_amount, r=n.radius*sc, k=r/20;
    ell(sx+3,sy+r*0.3,r*1.0,r*0.32,"rgba(0,0,0,.2)");
    ctx.drawImage(rockSprite(Math.floor(h*89)%5,n.kind),sx-26*k,sy-24*k-r*0.15,52*k,40*k);
  } else if(n.kind==="herbs"){
    const k=Math.max(1,Math.ceil(6*n.amount/n.max_amount));
    shadow(sx+1,sy+4,9,3);
    for(let i=0;i<k;i++){ const a=i*1.05+h*6, xx=sx+Math.cos(a)*5, yy=sy+Math.sin(a)*2.5;
      ln(xx,yy+2,xx-2+Math.sin(R.time*2+i)*0.6,yy-6,"#4a8a3a",1.4); ln(xx,yy+2,xx+2,yy-5,"#5aa048",1.4); fillC(xx,yy-6,1.4,i%2?"#e8e0f0":"#b890d8"); }
    if(n.amount<=0){ fillC(sx,sy+1,4,"#5a4a2a"); }
  } else if(n.kind==="clay"){
    const sc=0.6+0.4*n.amount/n.max_amount, r=n.radius*sc;
    ell(sx,sy,r*1.15,r*0.55,"#8a5a3a"); ell(sx,sy-1,r*0.9,r*0.4,"#b87050"); ell(sx-r*0.3,sy-2,r*0.35,r*0.15,"#d09070");
    ln(sx-r*0.5,sy+1,sx+r*0.2,sy-1,"rgba(60,30,20,.5)",1);
  } else {
    shadow(sx+1,sy+5,12,4);
    fillC(sx-5,sy,7,"#2f6a34"); fillC(sx+5,sy,7,"#2f6a34"); fillC(sx,sy-4,8,"#3a7a3e"); fillC(sx-2,sy-6,4,"#4a8a4a");
    const k=Math.ceil(7*n.amount/n.max_amount);
    for(let i=0;i<k;i++){ const a=i*2.4+h*6, r=3+(i%3)*2.2; fillC(sx+Math.cos(a)*r*1.3,sy-3+Math.sin(a)*r,2.1,"#c8305a"); fillC(sx+Math.cos(a)*r*1.3-0.6,sy-3.6+Math.sin(a)*r,0.7,"#ffb0c0"); }
  }
  if(G.w && !G.w.nodeOpen(n)){ fillC(sx+n.radius*0.8,sy-n.radius*0.9,4.5,"rgba(20,18,24,.75)"); ctx.strokeStyle="#e0c080"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.arc(sx+n.radius*0.8,sy-n.radius*0.9-1.5,2,Math.PI,0); ctx.stroke(); ctx.fillStyle="#e0c080"; ctx.fillRect(sx+n.radius*0.8-2.5,sy-n.radius*0.9-1,5,3.5); }
}

