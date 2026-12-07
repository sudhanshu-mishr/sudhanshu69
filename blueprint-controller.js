/* V7 / Architectural study scroll director.
   Restores the earlier white CAD scene as a separate, fully reversible chapter.
   Reads native scroll; the renderer listens for blueprint:scroll, not page wheel.
*/
(() => {
  'use strict';
  const section=document.getElementById('architecture-study');
  if(!section)return;
  const pin=section.querySelector('.exploded-sticky');
  const phases=[...section.querySelectorAll('[data-cad-phase]')];
  const buttons=[...section.querySelectorAll('[data-cad-jump]')];
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const clamp=(p,a=0,b=1)=>Math.max(a,Math.min(b,p));
  const smooth=(p)=>{p=clamp(p);return p*p*(3-2*p)};
  const state=window.blueprintState={progress:0,phase:0};
  let currentPhase=-1;
  let raf=0;

  function viewportPosition(){
    const rect=section.getBoundingClientRect();
    const pinHeight=pin.getBoundingClientRect().height||innerHeight;
    const travel=Math.max(1,section.offsetHeight-pinHeight);
    return clamp(-rect.top/travel);
  }
  function changePhase(idx){
    if(idx===currentPhase)return;
    currentPhase=idx;
    state.phase=idx;
    phases.forEach((el,i)=>{
      el.classList.toggle('active',i===idx);
      el.setAttribute('aria-hidden',String(i!==idx));
    });
    buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===idx)));
  }
  function update(){
    raf=0;
    const p=reduce.matches?.82:viewportPosition();
    state.progress=p;
    pin.style.setProperty('--blueprint-progress',p.toFixed(4));
    const outro=reduce.matches?0:smooth((p-.965)/.035);
    pin.style.setProperty('--blueprint-blackout',outro.toFixed(4));
    const idx=p<.22?0:p<.47?1:p<.72?2:3;
    changePhase(idx);
    window.dispatchEvent(new CustomEvent('blueprint:scroll',{detail:state}));
  }
  function request(){if(!raf)raf=requestAnimationFrame(update);}
  addEventListener('scroll',request,{passive:true});
  addEventListener('resize',request,{passive:true});
  addEventListener('pageshow',request);
  reduce.addEventListener('change',request);
  const motionButton=document.querySelector('.motion-toggle');
  motionButton?.addEventListener('click',request);

  const targets=[.085,.34,.59,.86];
  for(const button of buttons){
    button.addEventListener('click',()=>{
      const index=Number(button.getAttribute('data-cad-jump'));
      if(!Number.isInteger(index)||index<0||index>=targets.length)return;
      const start=section.getBoundingClientRect().top+scrollY;
      const travel=Math.max(1,section.offsetHeight-pin.getBoundingClientRect().height);
      scrollTo({top:start+travel*targets[index],behavior:reduce.matches?'instant':'smooth'});
    });
  }
  update();
})();