/* Editorial behavior — native scrolling, no scroll hijacking, no external runtime. */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const nav = document.querySelector('.navbar');
  const motion = document.querySelector('.motion-toggle');
  const page = document.querySelector('.progress');
  const hero = document.getElementById('top');
  const exploded = document.getElementById('architecture');
  const pinned = exploded.querySelector('.exploded-sticky');
  const heroTitle = document.querySelector('.hero-content');
  const phases = [...document.querySelectorAll('[data-cad-phase]')];
  const steps = [...document.querySelectorAll('[data-cad-jump]')];
  const rail = [...document.querySelectorAll('.nav-index i')];
  const sections = [...document.querySelectorAll('[data-light-section],[data-dark-section]')];
  let userMotionOff = false;
  try { userMotionOff = localStorage.getItem('studio-motion-off') === 'true'; } catch (_) {}
  const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(v,b));
  const ease = v=>v*v*(3-2*v);
  const motionOff = ()=>reduce.matches || userMotionOff;
  let raf=0, frame=0, lastPhase=-1, prevTheme='';
  const state = {hero:0,cad:0,off:motionOff(),active:0};
  window.studioScroll = state;

  function setMotion(){
    state.off = motionOff();
    root.classList.toggle('motion-off',state.off);
    motion.setAttribute('aria-pressed',String(state.off));
    motion.setAttribute('aria-label',state.off?'Resume animations':'Pause animations');
    motion.textContent=state.off?'MOTION OFF':'MOTION ON';
    motion.disabled=reduce.matches;
    request();
  }
  motion.addEventListener('click',()=>{
    userMotionOff = !userMotionOff;
    try{localStorage.setItem('studio-motion-off',String(userMotionOff));}catch(_){}
    setMotion();
  });
  reduce.addEventListener('change',setMotion);

  const wave = document.querySelector('.voice-wave');
  const frag = document.createDocumentFragment();
  for(let i=0;i<39;i++){
    const bar=document.createElement('i');
    const val=10+Math.abs(Math.sin(i*.63)*Math.cos((i+5)*.21))*72+Math.abs(Math.sin(i*.17))*12;
    bar.style.setProperty('--h',val.toFixed(2)+'%');
    bar.style.setProperty('--d',(-i*.041).toFixed(3)+'s');
    frag.appendChild(bar);
  }
  wave.appendChild(frag);

  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const e of entries){if(e.isIntersecting){e.target.classList.add('is-visible');observer.unobserve(e.target);}}
    },{threshold:.11,rootMargin:'0px 0px -35px 0px'});
    document.querySelectorAll('[data-reveal]').forEach(el=>observer.observe(el));
    root.classList.add('motion-ready');
  } else {
    document.querySelectorAll('[data-reveal]').forEach(el=>el.classList.add('is-visible'));
  }

  function measurePhase(p){
    const idx = p < .24 ? 0 : p < .49 ? 1 : p < .745 ? 2 : 3;
    if(idx===lastPhase)return;
    lastPhase=idx;
    phases.forEach((el,i)=>el.classList.toggle('active',i===idx));
    steps.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===idx)));
    state.active=idx;
  }

  function getProgress(section,sticky){
    const r=section.getBoundingClientRect();
    const distance=Math.max(1,section.offsetHeight-(sticky?sticky.offsetHeight:innerHeight));
    return clamp(-r.top/distance);
  }

  function tick(){
    raf=0;
    const y=scrollY;
    const length=Math.max(1,document.documentElement.scrollHeight-innerHeight);
    page.style.transform='scaleX('+clamp(y/length).toFixed(4)+')';
    state.hero=getProgress(hero,hero.querySelector('.hero-sticky'));
    state.cad=getProgress(exploded,pinned);
    // Last 14% of the opening fades into the warm CAD canvas, not a hard cut.
    hero.querySelector('.hero-sticky').style.setProperty('--hero-dissolve',
      state.off?'0':ease(clamp((state.hero-.85)/.15)).toFixed(4));
    if(motionOff()){heroTitle.style.transform='none';heroTitle.style.opacity='1';}
    else{
      const h=ease(clamp(state.hero));
      heroTitle.style.transform='translate3d(0,'+(-h*65).toFixed(2)+'px,0)';
      heroTitle.style.opacity=String(clamp(1-h*.8,.2,1));
    }
    document.querySelector('.cad-progress i').style.transform='scaleX('+state.cad.toFixed(4)+')';
    measurePhase(state.cad);

    const marker=innerHeight*.36;
    let active=sections[0],id=0;
    for(let i=0;i<sections.length;i++){
      const r=sections[i].getBoundingClientRect();
      if(r.top<=marker && r.bottom>marker){active=sections[i];id=i;break;}
    }
    const onLight=active?.hasAttribute('data-light-section')||false;
    const theme=onLight?'light':'dark';
    if(theme!==prevTheme){nav.classList.toggle('on-light',onLight);prevTheme=theme;}
    const chapter=Math.min(rail.length-1,Math.floor(id/Math.max(1,sections.length/rail.length)));
    rail.forEach((el,i)=>el.classList.toggle('active',chapter===i));
    window.dispatchEvent(new CustomEvent('studio:scroll',{detail:state}));
  }

  function request(){if(!raf)raf=requestAnimationFrame(tick);}
  addEventListener('scroll',request,{passive:true});
  addEventListener('resize',request,{passive:true});
  addEventListener('pageshow',request);
  document.fonts?.ready.then(request);

  for(const button of steps){
    button.addEventListener('click',()=>{
      const n=Number(button.dataset.cadJump);
      const r=exploded.getBoundingClientRect();
      const travel=Math.max(1,exploded.offsetHeight-pinned.offsetHeight);
      // Coordinates are measured from the document rather than the viewport
      const start=r.top+scrollY;
      const destination=start+travel*([.055,.32,.585,.86][n]);
      scrollTo({top:destination,behavior:reduce.matches?'instant':'smooth'});
    });
  }
  // Model implementations share this scroll state without adding scroll listeners themselves.
  window.studioRequest = request;
  let elapsed=0;
  const clockEl=document.getElementById('hero-clock');
  function updateClock(){
    elapsed+=1;
    const s=Math.floor(elapsed/10);
    clockEl.textContent=String(Math.floor(s/3600)).padStart(2,'0')+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  }
  const clockInterval=setInterval(()=>{
    if(document.visibilityState==='visible'&&!motionOff())updateClock();
  },100);
  document.addEventListener('visibilitychange',request);
  setMotion();
  request();
})();