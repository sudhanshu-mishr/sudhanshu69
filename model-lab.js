/* AURA / Procedural 3D System — zero dependencies.
   Original component geometry, camera projection, depth sorting and scroll-linked exploded view.
   Concept visualization, not a fabricated PCB, measured hardware or imported CAD model. */
(() => {
  'use strict';
  const root = document.documentElement;
  const parent = document.getElementById('assembly-scroll');
  const host = document.getElementById('aura-3d');
  if (!parent || !host || !document.createElement('canvas').getContext) return;
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha: true, desynchronized: true});
  if (!ctx) return;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const shortView = matchMedia('(max-height: 550px)');
  const $ = q => host.querySelector(q);
  const clamp = (v, a=0, b=1) => Math.min(b, Math.max(a, v));
  const smooth = t => {t=clamp(t); return t*t*(3-2*t);};
  const mix = (a,b,t) => a+(b-a)*t;
  const palette = {board:'#37544c', metal:'#aab7a5', black:'#212825', die:'#1f3432', copper:'#b8a377', accent:'#d8f7ad', muted:'#7e8d81'};
  const phases = [
    {name:'CORE / RV32I',state:'Architecture',desc:'32-bit · single-cycle datapath'},
    {name:'DATAPATH / RTL',state:'In development',desc:'Register file · ALU · control'},
    {name:'SOC / ROADMAP',state:'Planned',desc:'Memory · peripherals · interconnect'},
    {name:'EXPLODED / SYSTEM',state:'Study view',desc:'Individual functional layers'}
  ];
  let lastFrameMs=0;
  let width=0,height=0,dpr=1, scale=40, yaw=-.53,pitch=.62, zoom=1,
    targetP=0,p=0,lastState=-1,hovered='',visible=false,drag=false,
    lastX=0,lastY=0,dirty=true,clock=0,frame=0;
  const isPaused=()=>root.classList.contains('motion-paused')||media.matches;
  const disableAnimation=()=>isPaused()||shortView.matches;
  const refs=[];
  function resize() {
    const r=host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    width=r.width;height=r.height;
    dpr=Math.min(window.devicePixelRatio||1,1.7);
    const pw=Math.round(width*dpr),ph=Math.round(height*dpr);
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    scale=Math.min(width/11.6,height/8.15)*zoom;
    dirty=true;
  }
  const V=(x,y,z)=>({x,y,z});
  function project(v) {
    const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const x=v.x*c-v.z*s;
    const z=v.x*s+v.z*c;
    const y=v.y*cp-z*sp,dep=v.y*sp+z*cp;
    const persp=7/(7+dep*.16);
    return {x:width*.5+x*scale*persp,y:height*.56-y*scale*persp,z:dep,visible:persp>0};
  }
  const vertices=(x,y,z,w,h,d)=>[
    V(x-w/2,y-h/2,z-d/2),V(x+w/2,y-h/2,z-d/2),
    V(x+w/2,y-h/2,z+d/2),V(x-w/2,y-h/2,z+d/2),
    V(x-w/2,y+h/2,z-d/2),V(x+w/2,y+h/2,z-d/2),
    V(x+w/2,y+h/2,z+d/2),V(x-w/2,y+h/2,z+d/2)
  ];
  function hex(hex,delta) {
    let n=parseInt(hex.replace('#',''),16);
    const add = k=>Math.round(clamp(((n>>k)&255)+delta,0,255));
    return 'rgb('+add(16)+','+add(8)+','+add(0)+')';
  }
  const faces=[], lines=[], overlays=[],sparks=[];
  function face(points,color,edge,alpha=1){
    let t=points.map(project); faces.push({t,color,edge,alpha,z:t.reduce((s,q)=>s+q.z,0)/t.length});
  }
  function box(x,y,z,w,h,d,color,alpha=1,edge='#708577') {
    const a=vertices(x,y,z,w,h,d);
    for(const [ids,shade] of [[[0,3,7,4],-45],[[1,5,6,2],-16],[[0,1,5,4],-26],[[3,2,6,7],-24],[[0,1,2,3],-48],[[4,5,6,7],16]]){
      face(ids.map(i=>a[i]),hex(color,shade),edge,alpha);
    }
  }
  function route(points,color,widthPx=1.2,alpha=.8,glow=false) {lines.push({points,color,widthPx,alpha,glow});}
  function badge(point,text,accent=false){
    overlays.push({point,text,accent});
  }
  function drawPoly(item) {
    ctx.beginPath();const {t}=item;
    t.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));
    ctx.closePath();ctx.globalAlpha=item.alpha;ctx.fillStyle=item.color;ctx.fill();
    if(item.edge){ctx.strokeStyle=item.edge;ctx.lineWidth=.7;ctx.stroke();}
    ctx.globalAlpha=1;
  }
  function drawRoute(points,color,w,alpha=1,glow=false) {
    if(points.length<2)return;
    ctx.save();ctx.globalAlpha=alpha;ctx.lineWidth=w;ctx.strokeStyle=color;
    ctx.lineCap='round';ctx.lineJoin='round';
    if(glow){ctx.shadowColor=color;ctx.shadowBlur=10;}
    ctx.beginPath();points.forEach((q,i)=>{
      const v=project(q); i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y);
    });ctx.stroke();ctx.restore();
  }
  function drawCircle(at,r,color,alpha=1,blur=0){
    const v=project(at);
    ctx.save();ctx.globalAlpha=alpha;ctx.shadowColor=color;ctx.shadowBlur=blur;ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(v.x,v.y,r,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function frameLabels(item) {
    const t=project(item.point);
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='600 '+Math.max(8,Math.min(13,scale*.24))+'px ui-monospace, monospace';
    ctx.fillStyle=item.accent?'#f0ffe2':'#d3dcd1';
    ctx.shadowBlur=item.accent?9:2;ctx.shadowColor='#171c19';
    ctx.fillText(item.text,t.x,t.y);ctx.restore();
  }
  function buildGeometry(phase) {
    faces.length=0;lines.length=0;overlays.length=0;sparks.length=0;refs.length=0;
    const explode=smooth((p-.12)/.82);
    const lift=explode*2.7;
    const boardY=-1.47;
    // The board, grid of pads, channels and routed copper traces.
    box(0,boardY,0,8.6,.17,5.4,palette.board,1,'#6b8377');
    for(let i=-14;i<=14;i++){
      const x=i*.29;
      if(Math.abs(x)>4.0) continue;
      route([V(x,boardY+.09,-2.55),V(x,boardY+.09,2.55)],'#789b79',.43,.20);
    }
    for(let i=-8;i<=8;i++){
      const z=i*.3;
      route([V(-4.02,boardY+.09,z),V(4.02,boardY+.09,z)],'#89a87c',.45,.16);
    }
    for(let i=0;i<7;i++) {
      const z=-2.04+i*.64;
      route([V(-3.65,boardY+.102,z),V(-2.3,boardY+.102,z),V(-1.8,boardY+.102,z*.7)],'#d8ba85',1.25,.63);
      route([V(3.65,boardY+.102,z),V(2.3,boardY+.102,z),V(1.8,boardY+.102,z*.7)],'#d8ba85',1.25,.63);
      for(let end of [-3.64,3.64]) sparks.push({at:V(end,boardY+.11,z),r:2.1,color:'#ccab69',alpha:.8,blur:0});
    }
    // The actual RISC-V processor package: substrate, die, etched core.
    const subY=boardY+.28+lift*.36;
    const coreY=subY+.33+lift*.35;
    const topY=coreY+.33+lift*.29;
    box(0,subY,0,3.22,.32,3.22,'#28342f',1,'#61766b');
    for(let ix=-10;ix<=10;ix++){
      const k=ix*.147;
      box(k,subY-.045,1.69,.078,.11,.21,'#c3ad7f',1,'#d2bb88');
      box(k,subY-.045,-1.69,.078,.11,.21,'#c3ad7f',1,'#d2bb88');
      box(1.69,subY-.045,k,.21,.11,.078,'#c3ad7f',1,'#d2bb88');
      box(-1.69,subY-.045,k,.21,.11,.078,'#c3ad7f',1,'#d2bb88');
    }
    box(0,coreY,0,2.25,.32,2.25,'#273935',1,'#7c9388');
    for(let i=-3;i<=3;i++){
      route([V(-.82,coreY+.17,i*.24),V(.82,coreY+.17,i*.24)],'#668479',.65,.8);
      route([V(i*.24,coreY+.17,-.82),V(i*.24,coreY+.17,.82)],'#668479',.65,.72);
    }
    box(0,topY,0,1.73,.15,1.73,'#4e5c51',1,'#b0baa1');
    // Raised contact metallization, tiny conceptual interconnect grid.
    for(let ix=-6;ix<=6;ix++){
      route([V(ix*.125,topY+.079,-.73),V(ix*.125,topY+.079,.73)],'#bbab80',.65,.63);
    }
    badge(V(0,topY+.084,.04),'AURA',true);
    // Surrounding memory and I/O: planned SoC peripherals shown schematically.
    const memY=boardY+.28+lift*.23;
    for(const side of [-1,1]){
      box(side*2.84,memY,0,1.15,.3,2.75,'#29382f',1,'#819688');
      for(let i=-5;i<=5;i++) {
        route([V(side*2.84-.38,memY+.157,i*.21),V(side*2.84+.38,memY+.157,i*.21)],'#b6ae7e',.9,.72);
      }
      badge(V(side*2.84,memY+.17,0),side===-1?'MEM':'I/O');
    }
    box(-2.75,boardY+.33+lift*.16,1.97,1.32,.42,.5,'#55564a',1,'#988d70');
    box(2.75,boardY+.33+lift*.16,1.97,1.32,.42,.5,'#55564a',1,'#988d70');
    // Bus substrate and physical layer: planned, not a claim of complete SoC integration.
    const busY=boardY+.18+lift*.55;
    const busAlpha=.35+.65*explode;
    box(0,busY,-2.08,3.8,.09,.43,'#8c997e',busAlpha,'#b1ba9c');
    for(let i=-5;i<=5;i++){
      route([V(-1.65,busY+.06,-2.08+i*.014),V(1.65,busY+.06,-2.08+i*.014)],'#d0e5b8',.5,busAlpha);
    }
    // Layered upper architectural schematic/verification plane, appears when exploded.
    const layerY=topY+.4+lift*.65;
    if(explode>.04){
      box(0,layerY,0,3.36,.045,3.36,'#c9eac6',explode*.23,'#a4cbaf');
      for(let i=-5;i<=5;i++){
        route([V(-1.5,layerY+.03,i*.25),V(1.5,layerY+.03,i*.25)],'#6eaa85',.65,explode*.58);
      }
    }
    // Via / interconnect pillars between layers.
    if(explode>.015){
      for(let xx of [-1.2,1.2]) for(let zz of [-1.2,1.2]){
        route([V(xx,subY+.17,zz),V(xx,layerY-.02,zz)],'#b8d4b6',.8,explode*.6);
      }
    }
    // Bright moving signal dots use the same 3D projection as all components.
    const traceProgress=(clock*.21)%1;
    if(!isPaused()&&p>.26){
      for(let j=0;j<4;j++){
        const side=j%2?-1:1;
        const t=(traceProgress+j*.23)%1;
        sparks.push({at:V(side*mix(1.9,3.4,t),boardY+.115,mix(-1.8,1.8,t)),r:2.1,color:'#ddfab1',alpha:.8,blur:7});
      }
    }
    // World-space component hit areas, projected for pointer hover.
    refs.push({name:'RV32I CORE',point:V(0,topY+.05,0),description:'Single-cycle RV32I foundation'});
    refs.push({name:'MEMORY',point:V(-2.84,memY+.15,0),description:'Memory interface and registers'});
    refs.push({name:'I/O',point:V(2.84,memY+.15,0),description:'Planned peripheral integration'});
    return explode;
  }
  function draw() {
    if (!width || !height) return;
    ctx.clearRect(0,0,width,height);
    const radial=ctx.createRadialGradient(width*.47,height*.55,10,width*.5,height*.53,Math.max(width,height)*.7);
    radial.addColorStop(0,'#f5f6f0');radial.addColorStop(1,'#d8ded4');
    ctx.fillStyle=radial;ctx.fillRect(0,0,width,height);
    ctx.save();
    // Cast a soft floor shadow in projected space.
    ctx.translate(width*.51,height*.79);ctx.scale(1,.32);
    const grad=ctx.createRadialGradient(0,0,20,0,0,width*.39);
    grad.addColorStop(0,'#536f6140');grad.addColorStop(1,'#536f6100');
    ctx.beginPath();ctx.ellipse(0,0,width*.39,height*.64,0,0,Math.PI*2);ctx.fillStyle=grad;ctx.fill();
    ctx.restore();
    const explode=buildGeometry(0);
    faces.sort((a,b)=>b.z-a.z); faces.forEach(drawPoly);
    for(let item of lines)drawRoute(item.points,item.color,item.widthPx,item.alpha,item.glow);
    sparks.forEach(s=>drawCircle(s.at,s.r,s.color,s.alpha,s.blur));
    overlays.forEach(frameLabels);
    // Vertical spline measurement beside the exploded layers.
    if(explode>.13) {
      const a=project(V(2.08,-1.45,1.43)),b=project(V(2.08,2.1+explode*.9,1.43));
      ctx.save();ctx.globalAlpha=explode*.75;ctx.strokeStyle='#849883';ctx.setLineDash([3,5]);ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      ctx.setLineDash([]);ctx.font='9px ui-monospace, monospace';ctx.fillStyle='#637567';
      ctx.fillText('LAYER SEPARATION',b.x+8,b.y-5);ctx.restore();
    }
    if(hovered){
      const hit=refs.find(x=>x.name===hovered);
      if(hit) {
        const point=project(hit.point);
        ctx.save();ctx.strokeStyle='#e1f6af';ctx.lineWidth=1.5;
        ctx.beginPath();ctx.arc(point.x,point.y,16,0,Math.PI*2);ctx.stroke();ctx.restore();
      }
    }
  }
  function updateReadout(){
    const phase=p<.22?0:p<.47?1:p<.76?2:3;
    if(phase===lastState)return;
    lastState=phase;
    $('.model-readout strong').textContent=phases[phase].name;
    $('.model-phase').textContent=phases[phase].state;
    $('.model-detail').textContent=phases[phase].desc;
    $('.model-stat strong').textContent=['RV32I','RTL','SoC','LAYERS'][phase];
    [...host.querySelectorAll('.model-bars i')].forEach((e,i)=>e.classList.toggle('on',i<(phase+1)*2));
    const intro=$('.model-intro');
    if(intro)intro.textContent=['A 32-bit processor from first principles','Follow the modular execution datapath','A roadmap for integrated peripherals','Explore the conceptual system layers'][phase];
  }
  function readProgress() {
    if(disableAnimation()){targetP=1;return;}
    const stick=parent.querySelector('.assembly-sticky');
    const topInset=parseFloat(getComputedStyle(stick).top)||0;
    const travel=Math.max(1,parent.offsetHeight-stick.offsetHeight);
    const start=parent.getBoundingClientRect().top+scrollY-topInset;
    targetP=clamp((scrollY-start)/travel);
  }
  function tick(now=0) {
    frame=0;
    if(!visible)return;
    const next=disableAnimation()?1:mix(p,targetP,.13);
    const settling=Math.abs(next-p)>.0004;
    p=settling?next:targetP;
    if(!isPaused()) clock+=1/60;
    if((dirty||settling||!isPaused()) && (dirty || now-lastFrameMs>=32)) {
      draw();updateReadout();dirty=false;lastFrameMs=now;
    }
    if(settling||!isPaused())frame=requestAnimationFrame(tick);
  }
  function request(){if(!visible)return;if(!frame)frame=requestAnimationFrame(tick);}
  function onScroll(){readProgress();request();}
  function clientPoint(evt){const r=canvas.getBoundingClientRect();return{x:evt.clientX-r.left,y:evt.clientY-r.top};}
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'&&e.isPrimary!==true)return;
    drag=true;lastX=e.clientX;lastY=e.clientY;
    if(e.pointerType!=='touch')canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag) {
      const dx=e.clientX-lastX,dy=e.clientY-lastY;
      if(Math.abs(dx)+Math.abs(dy)>1) {
        yaw=clamp(yaw+dx*.006,-1.45,1.45);
        pitch=clamp(pitch-dy*.005,.18,1.24);
        lastX=e.clientX;lastY=e.clientY;dirty=true;request();
      }
    } else {
      const m=clientPoint(e);let pick='',dist=30;
      for(let r of refs){let pt=project(r.point),d=Math.hypot(pt.x-m.x,pt.y-m.y);if(d<dist){dist=d;pick=r.name}}
      if(pick!==hovered){hovered=pick;canvas.title=pick?(refs.find(x=>x.name===pick)?.description||pick):'Drag to orbit the conceptual AURA SoC';dirty=true;request();}
    }
  });
  for(let event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{drag=false;});
  canvas.addEventListener('pointerleave',()=>{drag=false;hovered='';dirty=true;request()});
  canvas.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();yaw+=e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0;
      pitch=clamp(pitch+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),.18,1.24);dirty=true;request();
    }
  });
  $('.model-reset').addEventListener('click',()=>{yaw=-.53;pitch=.62;zoom=1;resize();draw();});
  $('.model-explode').addEventListener('click',e=>{
    const active=e.currentTarget.getAttribute('aria-pressed')==='true';
    e.currentTarget.setAttribute('aria-pressed',String(!active));
    if(active) {
      const s=parent.querySelector('[data-scene-step="0"]'); s&&s.click();
    } else {
      const s=parent.querySelector('[data-scene-step="2"]');s&&s.click();
    }
    targetP=active?.06:.99;dirty=true;request();
  });
  function updatePhaseUI(){const v=p>.8;$('.model-explode').setAttribute('aria-pressed',String(v));}
  const obs = new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible){resize();readProgress();updatePhaseUI();request();}
    else {cancelAnimationFrame(frame);frame=0;}
  },{rootMargin:'80px'});
  obs.observe(host);
  if('ResizeObserver'in window){new ResizeObserver(()=>{resize();request()}).observe(host);}
  else addEventListener('resize',()=>{resize();request()},{passive:true});
  addEventListener('scroll',()=>{onScroll();updatePhaseUI()},{passive:true});
  addEventListener('resize',onScroll,{passive:true});
  document.querySelector('.motion-control')?.addEventListener('click',()=>{readProgress();dirty=true;request()});
  media.addEventListener('change',()=>{readProgress();dirty=true;request()});
  document.fonts?.ready.then(()=>{resize();request()});
  // A working 2D vector fallback remains in the source if Canvas is unavailable.
  root.classList.add('model-ready');
  resize();readProgress();
  // Even when not yet visible, prepare a stable model on the first render.
  p=disableAnimation()?1:targetP;
  updateReadout();draw();
})();