/* Machine Studies / AURA — original procedural technical illustration.
   Restored standalone black-on-white architectural illustration. No third-party models, meshes,
   videos, asset downloads, WebGL packages or external tracking.
   This is conceptual artwork; the real AURA-RV is an ongoing RTL project. */
(() => {
  'use strict';
  const TAU=Math.PI*2;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const P=(x,y,z)=>({x,y,z});
  const dark={back:'#070a0b',ink:'#a7bdb1',fine:'#4a6258',midtone:'#5f8171',accent:'#b5f98e',cool:'#47d2c3',warm:'#deca76',metal:'#222a29',red:'#e35149'};
  const light={ink:'#25362d',fine:'#819186',midtone:'#405e4b',accent:'#4f745b',cool:'#527b8b',warm:'#90805e',metal:'#c1cec3',red:'#a66b66'};
  const PARTS=[
    {id:'rear-cover',z:1.5,push:2.7},
    {id:'power-ring',z:1.05,push:1.85},
    {id:'bearing',z:.55,push:1.15},
    {id:'logic',z:.03,push:.2},
    {id:'rotor',z:-.45,push:-.65},
    {id:'interconnect',z:-.95,push:-1.65},
    {id:'bezel',z:-1.45,push:-2.65}
  ];
  class MachineStage {
    constructor(canvas,kind){
      this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true,desynchronized:true});
      if(!this.ctx)return;
      this.kind=kind;this.isDark=kind==='hero';
      this.W=0;this.H=0;this.dpr=1;this.scale=100;
      this.yaw=-.57;this.pitch=-.39;this.adjustYaw=0;this.adjustPitch=0;
      this.pointer={down:false,x:0,y:0};
      this.target=0;this.progress=0;this.time=0;this.pose={yaw:-.15,pitch:-.27,wire:0,zoom:1.14};this.baseScale=100;this.backCanvas=null;
      this.lastFrame=0;this.frame=0;this.active=false;this.dirty=true;this.lastClock=0;
      this.tone=this.isDark?dark:light;
      this.svgFallback=document.querySelector('.fallback-assembly');
      this.boundDraw=t=>this.drawLoop(t);
      this.attach();
    }
    attach(){
      if('ResizeObserver'in window) new ResizeObserver(()=>this.resize()).observe(this.canvas);
      else addEventListener('resize',()=>this.resize(),{passive:true});
      if('IntersectionObserver'in window){
        new IntersectionObserver(entries=>{
          this.active=entries[0].isIntersecting;
          if(this.active){this.resize();this.targetProgress();this.request();}
          else {cancelAnimationFrame(this.frame);this.frame=0;}
        },{rootMargin:'120px'}).observe(this.canvas);
      } else {this.active=true;}
      addEventListener('blueprint:scroll',()=>{this.targetProgress();this.request()},{passive:true});
      document.addEventListener('visibilitychange',()=>{
        if(document.visibilityState==='visible')this.request();
        else{cancelAnimationFrame(this.frame);this.frame=0;}
      });
      if(!this.isDark){
        this.canvas.addEventListener('pointerdown',e=>{
          if(e.pointerType==='touch')return; // Preserve native mobile page scrolling.
          this.pointer.down=true;this.pointer.x=e.clientX;this.pointer.y=e.clientY;
          this.canvas.setPointerCapture(e.pointerId);this.canvas.style.cursor='grabbing';
        });
        this.canvas.addEventListener('pointermove',e=>{
          if(!this.pointer.down)return;
          const dx=e.clientX-this.pointer.x,dy=e.clientY-this.pointer.y;
          this.adjustYaw=clamp(this.adjustYaw+dx*.004,-.55,.55);
          this.adjustPitch=clamp(this.adjustPitch-dy*.004,-.3,.3);
          this.pointer.x=e.clientX;this.pointer.y=e.clientY;this.dirty=true;this.request();
        });
        for(const n of ['pointerup','pointercancel','lostpointercapture']){
          this.canvas.addEventListener(n,()=>{this.pointer.down=false;this.canvas.style.cursor='grab';});
        }
        this.canvas.addEventListener('keydown',e=>{
          if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
          e.preventDefault();
          this.adjustYaw=clamp(this.adjustYaw+(e.key==='ArrowLeft'?.12:e.key==='ArrowRight'?-.12:0),-.6,.6);
          this.adjustPitch=clamp(this.adjustPitch+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),-.35,.35);
          this.dirty=true;this.request();
        });
      }
      this.resize();
    }
    targetProgress(){
      const sc=window.blueprintState;
      if(sc){
        const next=clamp(sc.assembly ?? .83);
        const pose={yaw:sc.yaw ?? -.58,pitch:sc.pitch ?? -.43,wire:clamp(sc.wire ?? 1),zoom:sc.zoom ?? 1};
        if(Math.abs(this.target-next)>.0001 || Object.keys(pose).some(k=>Math.abs(pose[k]-this.pose[k])>.0001)){
          this.dirty=true;this.target=next;this.pose=pose;
        }
      }
    }
    paused(){return reduced.matches||document.documentElement.classList.contains('motion-off')||document.visibilityState!=='visible';}
    resize(){
      const r=this.canvas.getBoundingClientRect();
      if(r.width<2||r.height<2)return;
      this.W=r.width;this.H=r.height;this.dpr=Math.min(this.W<500?1.35:1.55, Math.max(1, devicePixelRatio||1));
      const cw=Math.round(r.width*this.dpr),ch=Math.round(r.height*this.dpr);
      if(this.canvas.width!==cw||this.canvas.height!==ch){this.canvas.width=cw;this.canvas.height=ch;}
      this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
      const base=Math.min(this.W/(this.isDark?6.55:7.5),this.H/(this.isDark?5.9:6.9));
      this.baseScale=base;this.scale=base;
      this.dirty=true;this.request();
    }
    project(v){
      const {cy,sy,cp,sp}=this.projection;
      const X=v.x*cy+v.z*sy;
      const Z=v.z*cy-v.x*sy;
      const Y=v.y*cp-Z*sp;
      const D=v.y*sp+Z*cp;
      const k=1/(1+D*.016);
      return {x:this.W*.53+X*this.scale*k,
        y:this.H*.53-Y*this.scale*k,z:D};
    }
    path(points,close=false){
      const c=this.ctx;c.beginPath();
      for(let i=0;i<points.length;i++){
        const v=this.project(points[i]);
        if(i===0)c.moveTo(v.x,v.y);else c.lineTo(v.x,v.y);
      }
      if(close)c.closePath();
    }
    circlePoints(r,z,cx=0,cy=0,N=118){
      const pts=[];
      for(let i=0;i<=N;i++){
        const t=TAU*i/N;
        pts.push(P(cx+r*Math.cos(t),cy+r*Math.sin(t),z));
      }
      return pts;
    }
    stroke(points,color,width=1,alpha=1,glow=0,dash){
      const c=this.ctx;c.save();c.strokeStyle=color;c.globalAlpha=alpha;c.lineWidth=width;
      if(dash)c.setLineDash(dash);
      if(glow){c.shadowColor=color;c.shadowBlur=glow;}
      this.path(points);c.stroke();c.restore();
    }
    ring(r,z,color,width=1,alpha=1,glow=0,start=0,end=TAU){
      const pts=[];
      const N=Math.max(22,Math.round(118*(end-start)/TAU));
      for(let i=0;i<=N;i++){
        const t=start+(end-start)*i/N;
        pts.push(P(r*Math.cos(t),r*Math.sin(t),z));
      }
      this.stroke(pts,color,width,alpha,glow);
    }
    disk(r,z,color,alpha=.95){
      const c=this.ctx;c.save();this.path(this.circlePoints(r,z),true);
      c.globalAlpha=alpha;c.fillStyle=color;c.fill();c.restore();
    }
    annulus(ro,ri,z,fill,alpha=1){
      const c=this.ctx;c.save();c.beginPath();
      const add=(r,rev)=>{
        const pts=this.circlePoints(r,z);
        (rev?pts.reverse():pts).forEach((q,i)=>{
          const v=this.project(q);i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y);
        });
        c.closePath();
      };
      add(ro,false);add(ri,true);
      c.globalAlpha=alpha;c.fillStyle=fill;c.fill('evenodd');c.restore();
    }
    cylinder(radius,za,zb,opt={}){
      const {color='#25312b',accent='#60786c',lines=8,opacity=1}=opt;
      if(this.isDark){
        for(let i=0;i<=lines;i++){
          const z=mix(za,zb,i/lines);
          this.annulus(radius,radius-.045,z,color,.9*opacity);
          this.ring(radius,z,accent,.8,.18+.15*Math.sin(i*1.5));
        }
      }
      this.ring(radius,za,accent,this.isDark?2.4:1.1,opacity);
      this.ring(radius,zb,accent,this.isDark?2.4:1.1,opacity);
      for(let j=0;j<32;j++){
        const a=TAU*j/32;
        const x=radius*Math.cos(a),y=radius*Math.sin(a);
        this.stroke([P(x,y,za),P(x,y,zb)],this.isDark?'#627a6a':'#879991',j%4===0?1.3:.7,j%4===0?.72:.33);
      }
    }
    mechanicalRing(ro,ri,z,{heavy=false,detail=40,material}={}){
      const t=this.tone;
      if(this.isDark){
        this.annulus(ro,ri,z,material||'#192321',.98);
        this.annulus(ro-.075,ri+.065,z,heavy?'#293631':'#202a27',.93);
      }else{
        this.annulus(ro,ri,z,'#bfcfc1',.085);
      }
      this.ring(ro,z,heavy?t.midtone:t.ink,heavy?2.3:1.3,heavy?1:.8);
      this.ring(ro-.07,z,t.fine,1,.8);
      this.ring(ri,z,t.ink,heavy?1.8:1.1,.8);
      this.ring(ri+.09,z,t.fine,.7,.57);
      for(let i=0;i<detail;i++){
        const a=TAU*i/detail;
        const r1=ri+.13,r2=ro-.12;
        this.stroke([P(r1*Math.cos(a),r1*Math.sin(a),z),P(r2*Math.cos(a),r2*Math.sin(a),z)],i%3===0?t.ink:t.fine,i%3===0?1.15:.6,i%3===0?.71:.35);
      }
    }
    gear(radius,z,teeth=36,scale=1){
      const pts=[],inner=[],N=teeth*4;
      for(let i=0;i<=N;i++){
        const t=TAU*i/N;const mod=(i%4===0||i%4===1)?1:.928;
        pts.push(P(radius*mod*Math.cos(t),radius*mod*Math.sin(t),z));
      }
      this.isDark&&this.disk(radius*.94,z,'#1a2420',.95);
      this.stroke(pts,this.tone.ink,this.isDark?1.6:1.15,.9);
      this.ring(radius*.74,z,this.tone.fine,.85,.9);
      this.ring(radius*.42,z,this.tone.midtone,1.2,.93);
      this.ring(radius*.28,z,this.tone.ink,1.3,.9);
      for(let i=0;i<teeth/2;i++){
        const t=TAU*i/(teeth/2);
        this.stroke([P(radius*.44*Math.cos(t),radius*.44*Math.sin(t),z),P(radius*.69*Math.cos(t+.1),radius*.69*Math.sin(t+.1),z)],this.tone.fine,.85,.66);
      }
    }
    bolt(x,y,z,r=.07){
      const pts=[];
      for(let i=0;i<=18;i++){
        const t=TAU*i/18;pts.push(P(x+r*Math.cos(t),y+r*Math.sin(t),z));
      }
      this.stroke(pts,this.tone.ink,1,.9);
      this.stroke([P(x-r*.4,y-r*.4,z),P(x+r*.4,y+r*.4,z)],this.tone.fine,.8,.8);
    }
    electronics(z,dim=1){
      const t=this.tone;
      const s=dim;
      const corners=[P(-s,-s,z),P(s,-s,z),P(s,s,z),P(-s,s,z),P(-s,-s,z)];
      if(this.isDark){
        const c=this.ctx;c.save();this.path(corners,true);c.fillStyle='#151e1b';c.fill();c.restore();
      }
      this.stroke(corners,t.ink,this.isDark?2:1.2,1);
      for(let i=-7;i<=7;i++){
        let x=i*s/9;
        this.stroke([P(x,-s,z),P(x,s,z)],t.fine,.65,this.isDark?.55:.43);
        this.stroke([P(-s,x,z),P(s,x,z)],t.fine,.65,this.isDark?.55:.43);
        this.stroke([P(-s*1.15,x,z),P(-s,x,z)],t.warm,.9,.8);
        this.stroke([P(s,x,z),P(s*1.15,x,z)],t.warm,.9,.8);
      }
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        if(Math.abs(i)+Math.abs(j)===0)continue;
        const a=.2,b=.11,cx=i*.43,cy=j*.42;
        this.stroke([P(cx-a,cy-b,z+.015),P(cx+a,cy-b,z+.015),P(cx+a,cy+b,z+.015),P(cx-a,cy+b,z+.015),P(cx-a,cy-b,z+.015)],t.midtone,.8,.6);
      }
      this.stroke([P(-.45,0,z+.025),P(.45,0,z+.025)],t.accent,1.35,.9,this.isDark?5:0);
      const centre=this.project(P(0,-.1,z+.01));
      const c=this.ctx;c.save();c.font=(this.isDark?'600 ':'500 ')+Math.max(10,this.scale*.15)+'px Manrope, sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=this.isDark?'#d8f5c6':'#495e52';
      c.fillText('AURA',centre.x,centre.y);c.restore();
    }
    turbine(z){
      const r=1.37,t=this.tone;
      this.mechanicalRing(r,.9,z,{detail:30,heavy:true});
      this.gear(.9,z-.01,28);
      for(let i=0;i<18;i++){
        const a=TAU*i/18;
        const pts=[];
        for(let j=0;j<=8;j++){
          const r0=.38+.52*j/8;
          pts.push(P(r0*Math.cos(a+j*.07),r0*Math.sin(a+j*.07),z+.035));
        }
        this.stroke(pts,this.isDark?'#8da88e':'#71847b',this.isDark?1.4:1,.83);
      }
      this.ring(.3,z+.04,t.ink,2,.9);
    }
    interconnect(z){
      const t=this.tone;
      this.mechanicalRing(1.66,1.25,z,{detail:60,heavy:true});
      this.ring(1.53,z,t.warm,1.2,.9);
      for(let i=0;i<16;i++){
        const a=TAU*i/16;
        const r=1.45;
        this.bolt(r*Math.cos(a),r*Math.sin(a),z,.047);
      }
      for(let i=0;i<8;i++){
        const a=TAU*i/8;
        const pts=[];
        for(let k=0;k<12;k++){
          const q=a+k*.075,r=1.05+(k%2)*.13;
          pts.push(P(r*Math.cos(q),r*Math.sin(q),z+.015));
        }
        this.stroke(pts,t.warm,1,.7);
      }
    }
    rear(z){
      this.cylinder(1.76,z-.26,z+.28,{color:'#1d2422',accent:this.tone.fine,lines:7});
      this.mechanicalRing(1.83,1.12,z+.29,{heavy:true,detail:48});
      this.gear(1.1,z+.32,48);
      for(let j=0;j<8;j++){
        const a=TAU*j/8;
        this.bolt(1.6*Math.cos(a),1.6*Math.sin(a),z+.3,.09);
      }
    }
    front(z){
      this.cylinder(1.91,z-.23,z+.2,{color:'#222b29',accent:this.tone.fine,lines:7});
      this.mechanicalRing(2.02,1.56,z-.26,{heavy:true,detail:80});
      this.ring(1.93,z-.29,this.tone.warm,1.5,.85);
      this.ring(1.59,z-.33,this.tone.midtone,1.1,.85);
      for(let i=0;i<60;i++){
        const a=TAU*i/60;
        const p1=P(1.91*Math.cos(a),1.91*Math.sin(a),z-.29);
        const p2=P((i%5===0?1.99:1.95)*Math.cos(a), (i%5===0?1.99:1.95)*Math.sin(a),z-.29);
        this.stroke([p1,p2],this.tone.ink,i%5===0?1.1:.75,.6);
      }
    }
    power(z){
      this.mechanicalRing(1.67,.95,z,{detail:48});
      for(let i=0;i<12;i++){
        const a=TAU*i/12;
        const pts=[];
        for(let j=0;j<12;j++){
          const angle=a+(j-6)*.035,r=mix(1,1.53,j/12);
          pts.push(P(Math.cos(angle)*r,Math.sin(angle)*r,z+.03));
        }
        this.stroke(pts,this.tone.warm,1.15,.7);
      }
    }
    sideGear(x,y,z,r=.55){
      const pts=[];for(let i=0;i<=90;i++){
        const a=TAU*i/90,mod=i%5===0?1:.91;
        pts.push(P(x+r*mod*Math.cos(a),y+r*mod*Math.sin(a),z));
      }
      this.stroke(pts,this.tone.ink,1.2,.8);
      for(const f of [.76,.43,.22]){
        const v=[];for(let i=0;i<=70;i++){const a=TAU*i/70;v.push(P(x+r*f*Math.cos(a),y+r*f*Math.sin(a),z))}
        this.stroke(v,this.tone.fine,.8,.75);
      }
      for(let i=0;i<8;i++){
        const a=TAU*i/8;
        this.stroke([P(x+.25*r*Math.cos(a),y+.25*r*Math.sin(a),z),P(x+.7*r*Math.cos(a),y+.7*r*Math.sin(a),z)],this.tone.midtone,.75,.6);
      }
    }
    neon(z,rot=0){
      const colors=['#89e84d','#29cddd','#b8de4b','#dca84d','#45d1ce','#70e6ae','#84adf2'];
      this.ring(2.05,z,'#59776c',2.8,.37,0);
      for(let i=0;i<colors.length;i++){
        const start=rot+i*(TAU/colors.length)+.032;
        const end=start+TAU/colors.length-.065;
        this.ring(2.05,z,colors[i],4.5,.94,12,start,end);
        this.ring(2.05,z,colors[i],1.5,1,0,start,end);
      }
      this.ring(1.83,z-.018,'#b6c1a8',2,.55);
      this.ring(1.68,z-.03,'#92a99a',1,.35);
      // A tiny scan needle around the lit instrumentation ring.
      const theta=(this.time*.00028)%TAU;
      this.ring(2.12,z,'#e5ffc1',2.8,.85,10,theta,theta+.05);
    }
    frontData(z){
      const c=this.ctx;
      this.disk(1.48,z,'#0b1111',.97);
      this.ring(1.43,z,'#3d5750',2,.45);
      const pulse=.82+.18*Math.sin(this.time*.002);
      for(let j=-9;j<=9;j++){
        for(let i=-9;i<=9;i++){
          if(i*i+j*j>78)continue;
          const x=i*.13,y=j*.13,v=this.project(P(x,y,z-.012));
          const intensity=(Math.sin(i*2.17+j*1.21+this.time*.0011)+1)*.5;
          c.save();c.globalAlpha=(.18+intensity*.48)*pulse;
          c.fillStyle=i*i+j*j<24?'#ee5e4f':'#a33638';
          c.fillRect(v.x-1.8,v.y-1.8,3.5,3.5);c.restore();
        }
      }
      const lines=30;
      for(let i=0;i<lines;i++){
        const yy=mix(-.7,.7,i/(lines-1)),len=.38+Math.abs(Math.sin(i*.61))*.6;
        this.stroke([P(-len,yy,z-.016),P(len,yy,z-.016)],'#d74c45',.5,.16);
      }
      this.ring(1.31,z-.02,'#c34a43',.95,.5);
    }
    heroBackground(){
      const c=this.ctx,{W:w,H:h}=this;
      c.clearRect(0,0,w,h);
      const g=c.createRadialGradient(w*.55,h*.49,w*.05,w*.55,h*.49,w*.58);
      g.addColorStop(0,'#294f3b2e');g.addColorStop(.57,'#1832250c');g.addColorStop(1,'#09100d00');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      // 2D registration and orbit markings, deliberately low-contrast.
      c.save();c.translate(w*.54,h*.54);
      for(let r=1;r<=4;r++){
        c.beginPath();c.arc(0,0,Math.min(w,h)*(.14+r*.065),0,TAU);
        c.strokeStyle=r%2?'#b3d5af0a':'#b3d5af12';c.lineWidth=1;c.stroke();
      }
      c.restore();
      for(let i=0;i<48;i++){
        const xx=w*(.12+((i*47)%91)/110),yy=h*(.12+((i*31)%83)/100);
        c.fillStyle=i%3?'#b5e5b10e':'#dcefc41c';c.fillRect(xx,yy,1.3,1.3);
      }
    }
    heroRender(){
      this.heroBackground();
      const p=this.progress;
      this.yaw=-.57+this.adjustYaw+.26*ease(p)+Math.sin(this.time*.00018)*.025;
      this.pitch=-.38+this.adjustPitch+.12*ease(p);
      const drift=ease(clamp((p-.2)/.75));
      const zLayer=(base,push)=>base+drift*push*.46;
      const items=PARTS.map(x=>({...x,z:zLayer(x.z,x.push)}));
      // Far-to-near mechanical envelope, predominantly black/satin metal.
      this.rear(items[0].z);
      this.power(items[1].z);
      this.mechanicalRing(1.51,.64,items[2].z,{detail:35,heavy:true});
      this.electronics(items[3].z,.75);
      this.turbine(items[4].z);
      this.interconnect(items[5].z);
      this.front(items[6].z);
      this.frontData(items[6].z-.35);
      this.neon(items[6].z-.43,this.time*.000052);
      const c=this.ctx,w=this.W,h=this.H;
      // Lens-like guide and scientific labels.
      c.save();c.globalAlpha=.48;c.lineWidth=.7;c.strokeStyle='#79ab8f';
      c.setLineDash([2,9]);c.beginPath();c.moveTo(w*.66,h*.18);c.lineTo(w*.81,h*.08);c.stroke();
      c.setLineDash([]);c.fillStyle='#7fa88e';c.font='9px monospace';
      c.fillText('01  /  THE CORE',w*.81,h*.074);c.restore();
    }
    cadBackground(){
      const c=this.ctx;c.clearRect(0,0,this.W,this.H);
      const cx=this.W*.52,cy=this.H*.55;
      c.save();c.strokeStyle='#73877a2d';c.lineWidth=.7;c.setLineDash([2,7]);
      c.beginPath();c.moveTo(cx,0);c.lineTo(cx,this.H);c.moveTo(0,cy);c.lineTo(this.W,cy);c.stroke();
      c.setLineDash([]);c.fillStyle='#6685744a';for(let i=0;i<10;i++){
        const x=cx+(i-5)*45,y=cy;
        c.fillRect(x,y-2,4,4);
      }
      c.restore();
    }
    cadRender(){
      this.cadBackground();
      const progress=this.progress,ex=clamp(progress);
      this.yaw=this.pose.yaw+this.adjustYaw;
      this.pitch=this.pose.pitch+this.adjustPitch;
      this.projection={cy:Math.cos(this.yaw),sy:Math.sin(this.yaw),cp:Math.cos(this.pitch),sp:Math.sin(this.pitch)};
      const depth=ex*1.62;
      // Fit the rotating assembly, including its separated layers, to the
      // actual canvas. The same pose is used in the solid and line-art passes.
      const span=3.0+depth*5.35;
      const wide=4.6+Math.abs(this.projection.sy)*span+ex*1.5;
      const tall=4.6+Math.abs(this.projection.sp)*span+ex*.9;
      this.scale=Math.min(this.W/wide,this.H/tall)*.89*this.pose.zoom;
      this.time=progress*4000;
      const items=PARTS.map(x=>({...x,z:x.z+depth*x.push*.95}));
      // Long axial reference line and assembly alignment marks.
      const a=this.project(P(0,0,items[6].z-1.4)),b=this.project(P(0,0,items[0].z+1.4));
      const c=this.ctx;
      c.save();c.strokeStyle='#83998b6e';c.setLineDash([4,8]);c.lineWidth=1;
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.restore();
      this.rear(items[0].z);
      this.power(items[1].z);
      this.mechanicalRing(1.56,.78,items[2].z,{detail:45,heavy:true});
      this.electronics(items[3].z,.76);
      this.turbine(items[4].z);
      this.interconnect(items[5].z);
      this.front(items[6].z);
      if(this.isDark && ex<.47){
        this.frontData(items[6].z-.35);
        this.neon(items[6].z-.43,progress*.35);
      }
      // When the assembly is pulled apart, fasteners, rods, gears and pads become legible.
      if(ex>.05){
        for(let j=0;j<6;j++){
          const a=TAU*j/6,x=1.64*Math.cos(a),y=1.64*Math.sin(a);
          this.stroke([P(x,y,items[2].z),P(x,y,items[5].z)],this.tone.fine,.85,ex*.55,0,[3,7]);
        }
        const side=ex*1.82;
        this.sideGear(side,ex*.95,items[2].z+.2,.7);
        this.sideGear(-side*.85,-ex*.9,items[4].z-.2,.49);
        for(let i=0;i<7;i++){
          const a=TAU*i/7+this.time*.0001;
          this.bolt(side+.4*Math.cos(a),ex*.95+.4*Math.sin(a),items[2].z+.22,.058);
        }
        this.stroke([P(0,0,items[0].z),P(side,ex*.95,items[2].z)],'#849c89',.8,ex*.4,0,[3,6]);
        this.stroke([P(0,0,items[5].z),P(-side*.85,-ex*.9,items[4].z)],'#849c89',.8,ex*.4,0,[3,6]);
      }
      // The final phase pulls an additional backplane into the technical drawing.
      if(progress>.68){
        const q=ease((progress-.68)/.27);
        const z=items[0].z+q*.7;
        for(let i=0;i<11;i++){
          const r=.42+i*.13;
          this.ring(r,z+q*.03,this.tone.fine,.65,q*(i%2?.35:.7));
        }
        this.gear(1.6,z,42);
      }
      if(this.W>520&&!this.isDark&&ex>.22){
        const labelData=[
          {txt:'01 / RETAINING BEZEL',at:P(1.8,0,items[6].z),right:true,dy:0},
          {txt:'02 / MICRO-ROTOR',at:P(1.05,.25,items[4].z),right:true,dy:16},
          {txt:'03 / RV32I LOGIC',at:P(-.6,.1,items[3].z),right:false,dy:-22},
          {txt:'04 / POWER STAGE',at:P(.8,.9,items[1].z),right:true,dy:-10},
          {txt:'05 / REAR HOUSING',at:P(-1,.85,items[0].z),right:false,dy:-2}
        ];
        c.save();c.font='8px ui-monospace,monospace';c.lineWidth=.75;
        for(const item of labelData){
          const v=this.project(item.at);
          if(v.x<45||v.x>this.W-50||v.y<70||v.y>this.H-55)continue;
          const dx=item.right?54:-54,dy=item.dy;
          c.globalAlpha=.5+.5*ex;c.strokeStyle='#7f9888';c.fillStyle='#536e5b';
          c.beginPath();c.arc(v.x,v.y,2.5,0,TAU);c.fill();
          c.beginPath();c.moveTo(v.x,v.y);c.lineTo(v.x+dx*.45,v.y+dy);c.lineTo(v.x+dx,v.y+dy);c.stroke();
          c.textAlign=item.right?'left':'right';
          c.fillText(item.txt,v.x+dx+(item.right?6:-6),v.y+dy-6);
        }
        c.restore();
      }
      // A small illustrated coordinate axis in the corner.
      if(this.isDark)return;
      c.save();c.translate(this.W*.89,this.H*.8);c.strokeStyle='#779482';
      c.lineWidth=1.2;c.fillStyle='#728979';c.font='10px monospace';
      c.beginPath();c.moveTo(0,0);c.lineTo(44,0);c.moveTo(0,0);c.lineTo(0,-44);c.moveTo(0,0);c.lineTo(-22,17);c.stroke();
      c.fillText('X',48,4);c.fillText('Y',-3,-48);c.fillText('Z',-31,25);c.restore();
    }
    render(){
      if(!this.W||!this.H)return;
      const main=this.ctx,wire=clamp(this.pose.wire);
      const pass=(ctx,darkMode)=>{
        this.ctx=ctx;this.isDark=darkMode;this.tone=darkMode?dark:light;
        ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
        this.cadRender();
      };
      // Render one geometry in two material modes. During the short crossfade
      // only, composite both passes; no separate WebGL scene, camera or model.
      if(wire<.012||wire>.988){
        pass(main,wire<.5);
      }else{
        if(!this.backCanvas)this.backCanvas=document.createElement('canvas');
        const back=this.backCanvas;
        if(back.width!==this.canvas.width||back.height!==this.canvas.height){
          back.width=this.canvas.width;back.height=this.canvas.height;
        }
        const buffer=back.getContext('2d',{alpha:true});
        main.setTransform(1,0,0,1,0,0);
        main.clearRect(0,0,this.canvas.width,this.canvas.height);
        pass(buffer,true);
        main.globalAlpha=1-wire;main.drawImage(back,0,0);
        pass(buffer,false);
        main.globalAlpha=wire;main.drawImage(back,0,0);
        main.globalAlpha=1;main.setTransform(this.dpr,0,0,this.dpr,0,0);
      }
      this.ctx=main;this.isDark=false;this.tone=light;
    }
    request(){if(!this.active||this.frame)return;this.frame=requestAnimationFrame(this.boundDraw);}
    drawLoop(now=0){
      this.frame=0;if(!this.active||document.visibilityState==='hidden')return;
      // Anime.js already scrubs the assembly with scroll; double-smoothing here
      // added lag and caused dozens of needless canvas redraws after each input.
      const go=this.target;
      const changed=Math.abs(this.progress-go)>.00065;
      this.progress=go;
      const due=now-this.lastFrame>=(this.W<500?32:16);
      if(due&&(this.dirty||changed)){
        this.render();this.lastFrame=now;this.dirty=false;
      }
      if(!due&&(this.dirty||changed))this.request();
    }
  }
  try {
    new MachineStage(document.getElementById('cad-architectural'),'cad');
  } catch(err) {
    // Geometry is decorative: all essential project information remains in HTML.
    console.warn('Technical illustration unavailable:',err);
  }
})();