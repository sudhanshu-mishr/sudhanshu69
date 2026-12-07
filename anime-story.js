/* Sudhanshu / Studio 06
   A director-driven story, not five disconnected scroll sections.
   Animation: Anime.js 4.5.0 ScrollObserver + timeline + SVG drawable.
   Hardware artwork: existing progressive WebGL implementation / canvas fallback.
 */
const doc=document.documentElement;
const $=(q,root=document)=>root.querySelector(q);
const $$=(q,root=document)=>Array.from(root.querySelectorAll(q));
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const lerp=(a,b,p)=>a+(b-a)*p;
const ramp=(p,a,b)=>smooth((p-a)/(b-a));
const story=$('.narrative-scroll');
const pin=$('.narrative-pin');
const intro=$('.studio-intro');
const panels=$$('.narrative-panel');
const dots=$$('.narrative-steps span');
const nav=$('.navbar');
const progress=$('.progress');
const motionButton=$('.motion-toggle');
const introLines=$$('.intro-name-line');
const heroCanvas=$('#hero-machine');
const cadCanvas=$('#cad-machine');
const baseState={p:0,phase:-1,active:false};
const machineState=window.studioScroll={hero:0,cad:0};
window.studioStoryboard=baseState;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let animateFn=null, drawableFn=null, timelineFn=null, staggerFn=null, animeObserver=null;
let movingIntro=false, animeInstalled=false, observer=null;
let motionUserOff=false;
try { motionUserOff=localStorage.getItem('studio-motion-off')==='true'; } catch(_) {}
const motionOff=()=>motionUserOff||reduced.matches;
function updateMotion(){
  const off=motionOff();
  doc.classList.toggle('motion-off',off);
  motionButton.textContent=off?'MOTION OFF':'MOTION ON';
  motionButton.setAttribute('aria-pressed',String(off));
  motionButton.setAttribute('aria-label',off?'Resume animations':'Pause animations');
  motionButton.disabled=reduced.matches;
}
motionButton.addEventListener('click',()=>{
  motionUserOff=!motionUserOff;
  try{localStorage.setItem('studio-motion-off',String(motionUserOff))}catch(_){}
  updateMotion();
  if(reduced.matches)render(.84);
});
reduced.addEventListener('change',()=>{
  updateMotion();render(reduced.matches?.88:nativeProgress());
  if(reduced.matches)showRevealTargets();
});
updateMotion();

const sceneCopy=['PART 01 / THE BEGINNING','PART 02 / THE SPARK','PART 03 / THE STRUCTURE','PART 04 / A CLOSER LOOK','PART 05 / THE CUTAWAY','PART 06 / THE WORK'];
const sceneNotes=[
  'FOLLOW THE IDEA / KEEP SCROLLING',
  'PATTERN / SIGNAL / MEANING',
  'A FORM EMERGES / WATCH CLOSELY',
  'WHAT IS UNDER THE SURFACE?',
  'SCROLL BACK TO REASSEMBLE',
  'NEXT / EXPLORE THE ENGINEERING'
];
function stageFor(p){
  if(p<.16)return 0;
  if(p<.31)return 1;
  if(p<.48)return 2;
  if(p<.66)return 3;
  if(p<.83)return 4;
  return 5;
}
function activate(idx){
  if(baseState.phase===idx)return;
  baseState.phase=idx;
  panels.forEach((panel,i)=>{
    panel.classList.toggle('active',i===idx);
    panel.setAttribute('aria-hidden',String(i!==idx));
  });
  dots.forEach((dot,i)=>dot.classList.toggle('lit',i===idx));
  $('#scene-index').textContent=String(idx+1).padStart(2,'0');
  $('#narrative-kicker').textContent=sceneCopy[idx];
  $('#narrative-footnote').textContent=sceneNotes[idx];
  // We animate the changing caption rather than blinking between static paragraphs.
  if(animateFn&&!reduced.matches&&idx>=0){
    const panel=panels[idx];
    const nodes=[...panel.querySelectorAll('.narrative-small,h2,.narrative-desc')];
    animateFn(nodes,{
      opacity:[0,1],y:[28,0],duration:750,delay:staggerFn(75),
      ease:'out(3)'
    });
  }
}
function render(p){
  if(!Number.isFinite(p))return;
  const x=clamp(reduced.matches?.87:p);
  baseState.p=x;
  baseState.active=x>.08&&x<.995;
  const paper=ramp(x,.54,.72); // hold the white page and hand off seamlessly to the restored CAD chapter
  const ringIn=ramp(x,0,.105);
  const ringOut=1-ramp(x,.25,.37);
  const ringA=ringIn*ringOut;
  const tilt=lerp(0,71,ramp(x,.16,.37));
  const turn=lerp(-7,-40,ramp(x,.10,.36));
  const ringScale=lerp(.62,1.04,ramp(x,.015,.25))*(1- .16*ramp(x,.29,.42));
  const heroIn=ramp(x,.28,.36);
  const heroOut=1-ramp(x,.52,.635);
  const cadIn=ramp(x,.565,.68);
  const cadOut=1; // Keep the physical assembly visible until the next architectural film begins.
  const heroA=heroIn*heroOut;
  const cadA=cadIn*cadOut;
  const traces=ramp(x,.63,.79); // Technical linework persists across the handoff.
  pin.style.setProperty('--paper-a',paper.toFixed(4));
  pin.style.setProperty('--ring-a',ringA.toFixed(4));
  pin.style.setProperty('--ring-scale',ringScale.toFixed(4));
  pin.style.setProperty('--ring-spin',turn.toFixed(2)+'deg');
  pin.style.setProperty('--ring-tilt',tilt.toFixed(2)+'deg');
  pin.style.setProperty('--ring-y',(ramp(x,.18,.38)*-22).toFixed(1)+'px');
  pin.style.setProperty('--hero-a',heroA.toFixed(4));
  pin.style.setProperty('--cad-a',cadA.toFixed(4));
  pin.style.setProperty('--cad-zoom',lerp(1,.80,ramp(x,.67,.91)).toFixed(4));
  pin.style.setProperty('--trace-a',traces.toFixed(4));
  pin.style.setProperty('--story-progress',x.toFixed(4));
  pin.classList.toggle('paper-mode',paper>.68);
  const heroActive=x>.245&&x<.67;
  const cadActive=x>.535; // No blank white frame at the chapter seam.
  // Hide unused 3D contexts outright, not just via opacity: this makes the
  // hardware-accelerated scenes lazy and prevents simultaneous GPU work.
  if(heroCanvas.style.display!==(heroActive?'block':'none')){
    heroCanvas.style.display=heroActive?'block':'none';
  }
  if(cadCanvas.style.display!==(cadActive?'block':'none')){
    cadCanvas.style.display=cadActive?'block':'none';
  }
  machineState.hero=clamp((x-.245)/.32);
  machineState.cad=clamp((x-.53)/.425);
  window.dispatchEvent(new CustomEvent('studio:scroll',{detail:machineState}));
  // Drawable proxies are created by Anime.js and can be scrubbed in either direction.
  if(drawableFn&&drawables.length){
    const alpha=ramp(x,.64,.90);
    drawables.forEach((d,i)=>{
      d.draw='0 '+clamp((alpha-i*.075)/.80).toFixed(3);
    });
  }
  activate(stageFor(x));
  updateTheme();
}
const drawables=[];
function generateScope(){
  const ticks=$('#scope-ticks'),pix=$('#scope-pixels');
  if(!ticks||!pix||ticks.childNodes.length)return;
  const ns='http://www.w3.org/2000/svg';
  const frag=document.createDocumentFragment();
  for(let i=0;i<180;i++){
    const t=i*Math.PI*2/180;
    const strong=i%15===0;
    const r1=strong?268:278,r2=strong?289:285;
    const line=document.createElementNS(ns,'line');
    line.setAttribute('x1',(360+r1*Math.cos(t)).toFixed(2));
    line.setAttribute('y1',(360+r1*Math.sin(t)).toFixed(2));
    line.setAttribute('x2',(360+r2*Math.cos(t)).toFixed(2));
    line.setAttribute('y2',(360+r2*Math.sin(t)).toFixed(2));
    line.setAttribute('opacity',strong?'.72':'.3');
    line.setAttribute('stroke-width',strong?'1.8':'.75');
    frag.appendChild(line);
  }
  ticks.appendChild(frag);
  const pfrag=document.createDocumentFragment();
  let idx=0;
  for(let i=-17;i<=17;i++){
    const xx=i*10.9;
    const wave=Math.sin(i*.21)*38+Math.sin(i*.56)*15;
    const amp=15+55*Math.pow(Math.max(0,1-Math.abs(i)/19),1.2);
    for(let j=-9;j<=9;j++){
      const yy=j*11.5;
      if(Math.abs(yy-wave)>amp || Math.hypot(xx,yy)>188)continue;
      if((i+j)%3===0&&Math.abs(yy-wave)>amp*.6)continue;
      const c=document.createElementNS(ns,'circle');
      c.setAttribute('cx',(360+xx).toFixed(2));
      c.setAttribute('cy',(360+yy).toFixed(2));
      c.setAttribute('r',(Math.abs(yy-wave)<15?3.1:2).toFixed(1));
      c.setAttribute('opacity',(0.22+0.62*(1-Math.abs(yy-wave)/amp)).toFixed(2));
      c.style.setProperty('--tick-delay',(-idx*17%1500)+'ms');
      pfrag.appendChild(c);idx++;
    }
  }
  pix.appendChild(pfrag);
}
generateScope();

function nativeProgress(){
  const r=story.getBoundingClientRect();
  const travel=Math.max(1,story.offsetHeight-innerHeight);
  return clamp(-r.top/travel);
}
function updateTheme(){
  const anchor=innerHeight*.35;
  const areas=$$('[data-light-section],[data-dark-section]');
  let light=true;
  for(const area of areas){
    const r=area.getBoundingClientRect();
    if(r.top<=anchor&&r.bottom>anchor){
      light=area===story?baseState.p>.62:area.hasAttribute('data-light-section');
      break;
    }
  }
  nav.classList.toggle('on-light',light);
}
let rAF=0;
function globalScroll(){
  rAF=0;
  const total=Math.max(1,document.documentElement.scrollHeight-innerHeight);
  progress.style.transform='scaleX('+clamp(scrollY/total).toFixed(4)+')';
  if(!animeInstalled||reduced.matches)render(reduced.matches?.87:nativeProgress());
  else updateTheme();
  // Rail is driven by the same progressive scene as the artwork.
  const rail=$$('.nav-index i');
  const markers=['#top','#architecture','#aura','#speech','#work','#research','#about','#life'];
  let index=0;
  markers.forEach((selector,i)=>{
    const el=$(selector);
    if(el&&el.getBoundingClientRect().top<=innerHeight*.38)index=i;
  });
  const active=Math.min(rail.length-1,Math.round(index*(rail.length-1)/(markers.length-1)));
  rail.forEach((node,i)=>node.classList.toggle('active',i===active));
}
function globalRequest(){if(!rAF)rAF=requestAnimationFrame(globalScroll)}
addEventListener('scroll',globalRequest,{passive:true});
addEventListener('resize',globalRequest,{passive:true});
addEventListener('pageshow',globalRequest);
showRevealTargets();
function showRevealTargets(){
  const targets=$$('[data-reveal]');
  if(reduced.matches||!('IntersectionObserver'in window)){
    targets.forEach(el=>el.classList.add('is-visible'));
  } else {
    if(observer)observer.disconnect();
    observer=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){
        e.target.classList.add('is-visible');
        observer.unobserve(e.target);
      }
    },{rootMargin:'0px 0px -35px 0px',threshold:.09});
    targets.forEach(el=>observer.observe(el));
  }
  doc.classList.add('motion-ready');
}
function waveSetup(){
  const host=$('.voice-wave');
  if(!host||host.children.length)return;
  const frag=document.createDocumentFragment();
  for(let i=0;i<39;i++){
    const bar=document.createElement('i');
    const height=10+Math.abs(Math.sin(i*.63)*Math.cos((i+5)*.21))*72+Math.abs(Math.sin(i*.17))*12;
    bar.style.setProperty('--h',height.toFixed(2)+'%');
    bar.style.setProperty('--d',(-i*.041).toFixed(3)+'s');
    frag.appendChild(bar);
  }
  host.appendChild(frag);
}
waveSetup();
// The intro always remains intelligible even if Anime.js is offline.
render(reduced.matches?.87:nativeProgress());
globalRequest();

async function initializeAnime(){
  if(reduced.matches)return;
  try {
    // This is the last v4 release, deliberately pinned: Anime.js v5 has
    // API-breaking changes. Use only documented v4 modules.
    const {animate,onScroll,createTimeline,stagger,svg}=await import('https://cdn.jsdelivr.net/npm/animejs@4.5.0/+esm');
    animateFn=animate;timelineFn=createTimeline;staggerFn=stagger;drawableFn=svg.createDrawable;
    // Drawables are real Anime.js SVG proxies; their line draw is advanced by
    // the same normalized scroll score that controls the 3D mechanism.
    drawables.push(...svg.createDrawable('.technical-trace'));
    const introTimeline=createTimeline({defaults:{duration:1180,ease:'out(4)'}});
    introTimeline
      .add('.intro-name-line',{opacity:[0,1],y:[72,0],delay:stagger(115)},0)
      .add('.intro-photo',{opacity:[0,1],y:[55,0],rotate:[-2,2],duration:1550},170)
      .add('.intro-manifesto',{opacity:[0,1],y:[25,0],duration:1100},300)
      .add('.intro-links',{opacity:[0,1],y:[18,0],duration:1100},420);
    // Exact scroll-linked playback makes direction, velocity and reverse-scrubbing immediate.\n    // The whole section has one synchronized onScroll master value. That
    // drives the ring perspective, DOM storytelling, and both 3D scene states.
    const scrub={p:baseState.p};
    animeObserver=onScroll({
      target:story,
      enter:'top top',
      leave:'bottom bottom',
      sync:true,
      onUpdate:()=>{},
    });
    animeInstalled=true;
    animate(scrub,{
      p:1,
      duration:1000,
      ease:'linear',
      autoplay:animeObserver,
      onUpdate:()=>render(scrub.p)
    });
    // For platforms that initialize a ScrollObserver at the current scroll
    // position, synchronize immediately without waiting for user wheel input.
    render(nativeProgress());
    doc.classList.add('animejs-loaded');
  }catch(err){
    animeInstalled=false;
    console.warn('Anime.js unavailable. Native-scroll motion remains active.',err);
    globalRequest();
  }
}
initializeAnime();
