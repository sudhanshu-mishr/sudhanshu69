/* Portfolio V10 / THE ORIGINAL CIRCUIT
   This reuses the first portfolio's actual SVG board, animates its original
   CPU / SoC / physical-design routes and scrubs a cinematic four-part story.
   No hardware shaders or mechanical model required in chapter two.
*/
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const root=document.documentElement;
const chapter=$('.pcb-scroll');
const pin=$('.pcb-sticky');
const boardShell=$('.pcb-board-shell');
const panels=$$('[data-pcb-panel]');
const steps=$$('.pcb-chapter-dots i');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(p)=>{p=clamp(p);return p*p*(3-2*p);};
const ramp=(p,a,b)=>smooth((p-a)/(b-a));
const lerp=(a,b,t)=>a+(b-a)*t;
const storyState=window.studioStoryboard={p:0,phase:0};
let loadedBoard=false, activePhase=-1, boardRoutes=[], boardParts=[];
let animate=null,onScroll=null,createTimeline=null,stagger=null;
let animeConnected=false, request=0, lastP=-1;

function boardMode(i){return i===0||i===1?'cpu':i===2?'soc':'silicon';}
function activatePhase(i){
  if(i===activePhase)return;
  activePhase=i;storyState.phase=i;
  const mode=boardMode(i);
  chapter.dataset.pcbMode=mode;
  $('#pcb-scene-index').textContent=String(i+1).padStart(2,'0');
  steps.forEach((s,j)=>s.classList.toggle('lit',j===i));
  panels.forEach((panel,j)=>{
    panel.classList.toggle('active',j===i);
    panel.setAttribute('aria-hidden',String(j!==i));
  });
  boardParts.forEach(part=>part.classList.toggle('hot',part.dataset.part===mode));
  boardRoutes.forEach(route=>route.classList.toggle('hot',route.dataset.route===mode));
}
function phaseWeight(p,i){
  if(i===0)return 1-ramp(p,.198,.245);
  if(i===1)return ramp(p,.237,.282)*(1-ramp(p,.456,.505));
  if(i===2)return ramp(p,.496,.546)*(1-ramp(p,.696,.748));
  return ramp(p,.738,.791)*(1-ramp(p,.926,.985));
}
function nativeProgress(){
  const r=chapter.getBoundingClientRect();
  const travel=Math.max(1,chapter.offsetHeight-pin.getBoundingClientRect().height);
  return clamp(-r.top/travel);
}
function render(p,force=false){
  if(!Number.isFinite(p))return;
  const x=clamp(reduced.matches?.42:p);
  if(!force&&Math.abs(x-lastP)<.00065)return;
  lastP=x;storyState.p=x;
  const reveal=ramp(x,0,.16);
  const exploration=ramp(x,.15,.79);
  const exit=reduced.matches?0:ramp(x,.908,.99);
  const paper=reduced.matches?0:ramp(x,.938,1);
  const phase=x<.246?0:x<.506?1:x<.749?2:3;
  pin.style.setProperty('--pcb-p',x.toFixed(4));
  pin.style.setProperty('--pcb-out',exit.toFixed(4));
  pin.style.setProperty('--pcb-paper',paper.toFixed(4));
  pin.style.setProperty('--pcb-entry',(reduced.matches?0:1-ramp(x,0,.070)).toFixed(4));
  pin.style.setProperty('--pcb-a',(lerp(.40,1,reveal)*(1-exit)).toFixed(4));
  pin.style.setProperty('--pcb-board-scale',(lerp(.80,1.03,reveal)*(1-.055*ramp(x,.75,.92))).toFixed(4));
  pin.style.setProperty('--pcb-board-x',lerp(35,-28,exploration).toFixed(2)+'px');
  pin.style.setProperty('--pcb-board-y',lerp(34,-15,exploration).toFixed(2)+'px');
  pin.style.setProperty('--pcb-rotate-x',lerp(11,2.8,exploration).toFixed(2)+'deg');
  pin.style.setProperty('--pcb-rotate-y',lerp(-9,2.5,exploration).toFixed(2)+'deg');
  pin.style.setProperty('--pcb-rotate-z',lerp(-3,1.1,exploration).toFixed(2)+'deg');
  pin.style.setProperty('--pcb-bloom',ramp(x,.08,.64).toFixed(4));
  pin.classList.toggle('paper-mode',paper>.55);
  panels.forEach((el,i)=>{
    const alpha=phaseWeight(x,i);
    el.style.setProperty('--pcb-panel-a',alpha.toFixed(4));
    el.style.setProperty('--pcb-panel-y',((1-alpha)*27).toFixed(2)+'px');
  });
  activatePhase(phase);
  dispatchEvent(new CustomEvent('studio:scroll',{detail:storyState}));
}
function drawFrame(){
  request=0;
  if(!animeConnected||reduced.matches)render(nativeProgress());
  const progress=$('.progress');
  if(progress){
    const total=Math.max(1,document.documentElement.scrollHeight-innerHeight);
    progress.style.transform='scaleX('+clamp(scrollY/total).toFixed(4)+')';
  }
}
function schedule(){if(!request)request=requestAnimationFrame(drawFrame);}
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule,{passive:true});
addEventListener('pageshow',schedule);
reduced.addEventListener('change',()=>{
  render(nativeProgress(),true);
  showRevealTargets();
});

/* Restore the actual original board, including 11 labelled component groups
   and 14 CPU / SoC / physical design trace paths. The static image remains
   available if the browser cannot fetch or parse the interactive SVG. */
function loadBoard(){
  if(loadedBoard)return;
  loadedBoard=true;
  fetch('assets/aura-original-board.svg')
    .then(response=>{if(!response.ok)throw Error('Original PCB asset unavailable');return response.text();})
    .then(source=>{
      const doc=new DOMParser().parseFromString(source,'image/svg+xml');
      const node=doc.documentElement;
      if(node.localName!=='svg'||doc.querySelector('parsererror'))throw Error('Invalid SVG');
      node.setAttribute('class','pcb-inline-svg');
      node.setAttribute('aria-hidden','true');
      node.removeAttribute('role');node.removeAttribute('aria-label');
      boardShell.replaceChildren(document.importNode(node,true));
      boardRoutes=$$('.hw-signal',boardShell);
      boardParts=$$('.hw-component',boardShell);
      activatePhase(-1);
      activatePhase(storyState.phase);
    })
    .catch(err=>console.warn('Using original static board illustration.',err));
}
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){io.disconnect();loadBoard();}
  },{rootMargin:'850px 0px'});
  io.observe(chapter);
  const presence=new IntersectionObserver(entries=>{
    chapter.classList.toggle('is-visible',entries.some(e=>e.isIntersecting));
  },{threshold:0});
  presence.observe(chapter);
}else{loadBoard();chapter.classList.add('is-visible')}

/* Retain editorial reveal behavior across the rest of the original site. */
let reveals=null;
function showRevealTargets(){
  const targets=$$('[data-reveal]');
  if(reveals)reveals.disconnect();
  if(reduced.matches||!('IntersectionObserver'in window)){
    targets.forEach(t=>t.classList.add('is-visible'));
  }else{
    reveals=new IntersectionObserver(entries=>{
      entries.forEach(e=>{
        if(e.isIntersecting){e.target.classList.add('is-visible');reveals.unobserve(e.target);}
      });
    },{rootMargin:'0px 0px -35px 0px',threshold:.08});
    targets.forEach(t=>reveals.observe(t));
  }
  root.classList.toggle('motion-off',reduced.matches);
  root.classList.add('motion-ready');
}
showRevealTargets();

/* Original SARA visualization, kept lightweight and independent of audio. */
const waves=$('.voice-wave');
if(waves&&!waves.children.length){
  const fragment=document.createDocumentFragment();
  for(let i=0;i<39;i++){
    const bar=document.createElement('i');
    const height=10+Math.abs(Math.sin(i*.63)*Math.cos((i+5)*.21))*72+Math.abs(Math.sin(i*.17))*12;
    bar.style.setProperty('--h',height.toFixed(2)+'%');
    bar.style.setProperty('--d',(-i*.041).toFixed(3)+'s');
    fragment.appendChild(bar);
  }
  waves.appendChild(fragment);
}
render(nativeProgress(),true);
schedule();

/* Anime.js 4 ScrollObserver scrubs the real SVG experience. A complete
   native-scroll fallback is available if the CDN is unavailable. */
async function initializeAnime(){
  if(reduced.matches)return;
  try{
    ({animate,onScroll,createTimeline,stagger}=await import('https://cdn.jsdelivr.net/npm/animejs@4.5.0/+esm'));
    const timeline=createTimeline({defaults:{duration:1150,ease:'out(4)'}});
    timeline
      .add('.intro-name-line',{opacity:[0,1],y:[65,0],delay:stagger(110)},0)
      .add('.intro-photo',{opacity:[0,1],y:[42,0],rotate:[-2,2],duration:1500},155)
      .add('.intro-manifesto',{opacity:[0,1],y:[22,0],duration:1050},290)
      .add('.intro-links',{opacity:[0,1],y:[14,0],duration:1000},420);
    const scrub={p:nativeProgress()};
    const observer=onScroll({target:chapter,enter:'top top',leave:'bottom bottom',sync:true});
    animate(scrub,{p:1,duration:1000,ease:'linear',autoplay:observer,onUpdate:()=>render(scrub.p)});
    animeConnected=true;
    root.classList.add('animejs-loaded');
    render(nativeProgress(),true);
  }catch(err){
    animeConnected=false;
    console.warn('Anime.js unavailable; original PCB follows native scrolling.',err);
    schedule();
  }
}
initializeAnime();
