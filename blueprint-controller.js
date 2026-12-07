/* Studio 08 / Anime.js architectural film
   The last pinned chapter now has one reversible scroll clock for geometry,
   ink, camera, caption choreography and the outgoing dark handoff.
   Native scrolling remains untouched; no wheel interception or smooth-scroll polyfill.
*/
(() => {
  'use strict';
  const chapter=document.querySelector('#architecture-study');
  if(!chapter)return;
  const pin=chapter.querySelector('.exploded-sticky');
  const phases=[...chapter.querySelectorAll('[data-cad-phase]')];
  const buttons=[...chapter.querySelectorAll('[data-cad-jump]')];
  const paths=[...chapter.querySelectorAll('.architecture-draw')];
  const root=document.documentElement;
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const ramp=(x,a,b)=>ease((x-a)/(b-a));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const values=[.075,.345,.605,.86];
  const status=window.blueprintState={progress:0,phase:0,assembly:1,source:'native'};
  let phaseIndex=-1, drawn=[], running=false, engine=false, request=0;
  let lastP=-1;
  let motionButton=document.querySelector('.motion-toggle');
  const motionOff=()=>reduce.matches||root.classList.contains('motion-off');

  function position(){
    const rect=chapter.getBoundingClientRect();
    const travel=Math.max(1,chapter.offsetHeight-pin.getBoundingClientRect().height);
    return clamp(-rect.top/travel);
  }
  function phaseWeight(x,i){
    // Exit fully before the next long headline becomes legible.
    // Overlapping full-size type looked jumbled, especially on phones.
    if(i===0)return 1-ramp(x,.214,.251);
    if(i===1)return ramp(x,.246,.290)*(1-ramp(x,.465,.503));
    if(i===2)return ramp(x,.500,.548)*(1-ramp(x,.733,.771));
    return ramp(x,.766,.811);
  }
  function render(x,force=false){
    if(!Number.isFinite(x))return;
    const p=reduce.matches?.86:clamp(x);
    if(!force && Math.abs(p-lastP)<.0007)return;
    lastP=p;
    status.progress=p;
    status.assembly=p<=.21 ? lerp(.98,.035,ramp(p,.005,.21)) : lerp(.035,1,ramp(p,.21,.965));
    const reveal=ramp(p,0,.16);
    const modelAlpha=lerp(.36,1,reveal)*(1-ramp(p,.942,1));
    const irisA=1-ramp(p,.035,.215);
    const cameraY=lerp(-68,0,reveal)-ramp(p,.57,.88)*20;
    const cameraX=lerp(34,18,reveal)+ramp(p,.45,.86)*5;
    const modelScale=lerp(1.06,.91,reveal)*(1-.065*ramp(p,.49,.91));
    const phase=p<.245?0:p<.505?1:p<.755?2:3;
    status.phase=phase;
    pin.style.setProperty('--blueprint-progress',p.toFixed(4));
    pin.style.setProperty('--portal-open',reveal.toFixed(4));
    pin.style.setProperty('--arch-iris-a',(1-reveal).toFixed(4));
    pin.style.setProperty('--arch-model-a',modelAlpha.toFixed(4));
    pin.style.setProperty('--arch-model-x',cameraX.toFixed(1)+'px');
    pin.style.setProperty('--arch-model-y',cameraY.toFixed(1)+'px');
    pin.style.setProperty('--arch-model-scale',modelScale.toFixed(4));
    pin.style.setProperty('--arch-rotate',lerp(15,-12,ramp(p,.08,.9)).toFixed(2)+'deg');
    pin.style.setProperty('--arch-focus',ramp(p,.1,.64).toFixed(4));
    pin.style.setProperty('--arch-path-a',(ramp(p,.06,.23)*(1-ramp(p,.92,1))).toFixed(4));
    pin.style.setProperty('--copy-parallax',(lerp(14,-8,ramp(p,.04,.9))).toFixed(2)+'px');
    const exit=reduce.matches?0:ramp(p,.928,1);
    pin.style.setProperty('--arch-exit',exit.toFixed(4));
    pin.style.setProperty('--blueprint-blackout',exit.toFixed(4));
    if(phaseIndex!==phase||force){
      phaseIndex=phase;
      phases.forEach((panel,i)=>{
        panel.classList.toggle('active',i===phase);
        panel.setAttribute('aria-hidden',String(i!==phase));
      });
      buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===phase)));
    }
    for(let i=0;i<phases.length;i++){
      const alpha=phaseWeight(p,i)*(1-ramp(p,.962,1));
      phases[i].style.setProperty('--phase-a',alpha.toFixed(4));
      phases[i].style.setProperty('--phase-y',((1-alpha)*29).toFixed(1)+'px');
    }
    if(drawn.length){
      const d=ramp(p,.08,.80);
      drawn.forEach((v,i)=>v.draw='0 '+clamp((d-i*.052)/.85).toFixed(4));
    }else {
      // Readable progressively traced lines if the CDN is unavailable.
      paths.forEach((path,i)=>{
        const draw=clamp((ramp(p,.09,.8)-i*.06)/.85);
        path.style.opacity=draw.toFixed(3);
      });
    }
    window.dispatchEvent(new CustomEvent('blueprint:scroll',{detail:status}));
  }
  function nativeUpdate(){
    request=0;
    if(engine&&!reduce.matches)return;
    render(position());
  }
  function queue(){
    if(!request)request=requestAnimationFrame(nativeUpdate);
  }
  // The 2D architectural renderer is not loaded on the initial viewport.
  // A generous prefetch margin lets deep links and fast scrolling render in time.
  function loadDrawing(){
    if(chapter.dataset.drawingReady)return;
    chapter.dataset.drawingReady='requested';
    const script=document.createElement('script');
    script.src='machine-blueprint.js';
    script.async=true;
    script.onload=()=>{chapter.dataset.drawingReady='loaded';window.dispatchEvent(new CustomEvent('blueprint:scroll',{detail:status}));};
    script.onerror=()=>{chapter.dataset.drawingReady='unavailable';};
    document.head.appendChild(script);
  }
  if('IntersectionObserver'in window){
    const io=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        io.disconnect();loadDrawing();
      }
    },{rootMargin:'1100px 0px 1100px 0px'});
    io.observe(chapter);
  } else loadDrawing();

  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',()=>{
    render(position(),true);
    queue();
  },{passive:true});
  addEventListener('pageshow',()=>{render(position(),true);queue()});
  reduce.addEventListener('change',()=>render(reduce.matches?.86:position(),true));
  motionButton?.addEventListener('click',()=>render(position(),true));
  for(const btn of buttons){
    btn.addEventListener('click',()=>{
      const idx=Number(btn.dataset.cadJump);
      if(!Number.isInteger(idx)||idx<0||idx>3)return;
      const start=chapter.getBoundingClientRect().top+scrollY;
      const travel=Math.max(1,chapter.offsetHeight-pin.getBoundingClientRect().height);
      scrollTo({top:start+travel*values[idx],behavior:motionOff()?'instant':'smooth'});
    });
  }
  render(position(),true);

  async function connectAnime(){
    if(reduce.matches)return;
    try{
      const {animate,onScroll,svg}=await import('https://cdn.jsdelivr.net/npm/animejs@4.5.0/+esm');
      drawn=svg.createDrawable('.architecture-film .architecture-draw');
      const value={p:position()};
      // This is the actual Anime.js ScrollObserver clock, not a CSS approximation.
      // Pausing or reversing the scroll scrubs the same visual timeline backward.
      const observer=onScroll({target:chapter,enter:'top top',leave:'bottom bottom',sync:true});
      animate(value,{
        p:1,
        duration:1000,
        ease:'linear',
        autoplay:observer,
        onUpdate:()=>render(value.p)
      });
      status.source='animejs';
      engine=true;
      root.classList.add('architecture-anime-ready');
      render(position(),true);
    }catch(err){
      status.source='native';
      console.warn('Architectural Anime.js fallback active.',err);
      queue();
    }
  }
  connectAnime();
})();