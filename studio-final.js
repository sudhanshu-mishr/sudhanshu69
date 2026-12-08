/* STUDIO FINAL / Editorial interaction layer.
   Native scrolling, keyboard navigation, gentle pointer art direction,
   a single progress signal and no external dependencies or tracking. */
(() => {
  'use strict';
  const root=document.documentElement;
  const nav=document.querySelector('.navbar');
  const rail=document.querySelector('.nav-index');
  const links=[...document.querySelectorAll('.nav-index a[data-nav-chapter]')];
  const navLinks=[...document.querySelectorAll('.navlinks a[href^="#"]')];
  const chapters=links.map(link=>({link,id:link.dataset.navChapter,section:document.getElementById(link.dataset.navChapter)})).filter(x=>x.section);
  const interlude=document.querySelector('.studio-interlude');
  const menu=document.getElementById('studio-menu');
  const openButton=document.querySelector('.mobile-menu-trigger');
  const closeButton=document.querySelector('.studio-menu-close');
  const metaTheme=document.querySelector('meta[name="theme-color"]');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const finePointer=matchMedia('(hover:hover) and (pointer:fine)');
  const projectWindows=[...document.querySelectorAll('.project-window')];
  const portrait=document.querySelector('.intro-photo');
  const shareButton=document.querySelector('.copy-site-link');
  const shareFeedback=document.querySelector('.copy-site-feedback');
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  let frame=0, activeSection='', lastTheme='';
  const motionOff=()=>reduced.matches||root.classList.contains('motion-off');

  function chooseSection(){
    const marker=innerHeight*.38;
    let active=chapters[0];
    // Avoid IntersectionObserver lag inside long sticky scenes.
    for(const chapter of chapters){
      if(chapter.section.getBoundingClientRect().top<=marker)active=chapter;
    }
    return active;
  }
  function setNavigation(active){
    if(!active||activeSection===active.id)return;
    activeSection=active.id;
    links.forEach(link=>{
      const current=link.dataset.navChapter===active.id;
      link.firstElementChild?.classList.toggle('active',current);
      if(current)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    navLinks.forEach(link=>{
      const id=link.getAttribute('href').slice(1);
      const selected=id===active.id||(id==='architecture'&&active.id==='architecture-study');
      if(selected)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  function setTone(active){
    let light=active?.section?.hasAttribute('data-light-section')??true;
    if(active?.id==='architecture'){
      const p=window.studioStoryboard?.p||0;
      light=p<.025; // Ivory entry wash, then the dark mechanical handoff
    }
    if(active?.id==='architecture-study'){
      const rig=window.blueprintState;
      light=(rig?.wire??1)>.58 && (rig?.progress??0)<.95;
    }
    if(interlude){
      const r=interlude.getBoundingClientRect();
      if(r.top<innerHeight*.38&&r.bottom>innerHeight*.38)light=interludeProgress()>.69;
    }
    const theme=light?'light':'dark';
    if(lastTheme===theme)return;
    lastTheme=theme;
    nav.classList.toggle('on-light',light);
    rail?.classList.toggle('on-dark',!light);
    if(metaTheme)metaTheme.content=light?'#f0eee6':'#111713';
  }
  function interludeProgress(){
    if(!interlude)return 0;
    const rect=interlude.getBoundingClientRect();
    return clamp((innerHeight-rect.top)/(innerHeight+rect.height));
  }
  function paintInterlude(){
    if(!interlude)return;
    const p=motionOff()?.67:interludeProgress();
    interlude.style.setProperty('--interlude-p',p.toFixed(4));
  }
  function update(){
    frame=0;
    const active=chooseSection();
    setNavigation(active);
    setTone(active);
    nav.classList.toggle('is-scrolled',scrollY>24);
    paintInterlude();
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',schedule);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule()});
  reduced.addEventListener('change',schedule);
  document.querySelector('.motion-toggle')?.addEventListener('click',schedule);
  // The anime director can change the scene from dark to light while the section
  // itself stays pinned; respond to those same frames without another scroll loop.
  addEventListener('studio:scroll',()=>{
    if(activeSection==='architecture')setTone({id:'architecture',section:document.getElementById('architecture')});
  },{passive:true});
  addEventListener('blueprint:scroll',()=>{
    if(activeSection==='architecture-study')setTone({id:'architecture-study',section:document.getElementById('architecture-study')});
  },{passive:true});

  /* Mobile native dialog: Focus stays inside automatically, Escape closes it,
     and every chapter link works with keyboard, mouse, or touchscreen. */
  function setMenuState(open){
    if(!menu||!openButton)return;
    if(open&&!menu.open){
      if(typeof menu.showModal==='function')menu.showModal();
      else menu.setAttribute('open','');
    }else if(!open&&menu.open){
      if(typeof menu.close==='function')menu.close();
      else menu.removeAttribute('open');
    }
    document.body.classList.toggle('studio-menu-open',open);
    openButton.setAttribute('aria-expanded',String(open));
    if(open)closeButton?.focus({preventScroll:true});
    else if(document.activeElement===closeButton)openButton.focus({preventScroll:true});
  }
  openButton?.addEventListener('click',()=>setMenuState(!menu.open));
  closeButton?.addEventListener('click',()=>setMenuState(false));
  menu?.addEventListener('close',()=>{
    openButton?.setAttribute('aria-expanded','false');
    document.body.classList.remove('studio-menu-open');
  });
  menu?.addEventListener('click',e=>{
    // Click outside the menu surface (on its backdrop) closes the dialog.
    if(e.target===menu)setMenuState(false);
  });
  menu?.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>setMenuState(false)));
  addEventListener('keydown',e=>{
    if(e.key==='Escape'&&menu?.open)setMenuState(false);
  });

  /* Purely decorative pointer parallax: never required for interaction. */
  const pointerSafe=()=>finePointer.matches&&!motionOff()&&!(navigator.deviceMemory&&navigator.deviceMemory<=2);
  if(portrait){
    let photoFrame=0, targetX=0, targetY=0;
    portrait.addEventListener('pointermove',e=>{
      if(!pointerSafe())return;
      const r=portrait.getBoundingClientRect();
      targetX=((e.clientX-r.left)/r.width-.5)*12;
      targetY=((e.clientY-r.top)/r.height-.5)*12;
      if(!photoFrame)photoFrame=requestAnimationFrame(()=>{
        photoFrame=0;
        portrait.style.setProperty('--portrait-x',targetX.toFixed(2)+'px');
        portrait.style.setProperty('--portrait-y',targetY.toFixed(2)+'px');
      });
    },{passive:true});
    portrait.addEventListener('pointerleave',()=>{
      portrait.style.setProperty('--portrait-x','0px');portrait.style.setProperty('--portrait-y','0px');
    });
  }
  for(const windowEl of projectWindows){
    let request=0,x=50,y=50;
    windowEl.addEventListener('pointermove',e=>{
      if(!pointerSafe())return;
      const r=windowEl.getBoundingClientRect();
      x=clamp((e.clientX-r.left)/r.width*100,0,100);
      y=clamp((e.clientY-r.top)/r.height*100,0,100);
      if(!request)request=requestAnimationFrame(()=>{
        request=0;
        windowEl.style.setProperty('--project-x',x.toFixed(2)+'%');
        windowEl.style.setProperty('--project-y',y.toFixed(2)+'%');
        windowEl.style.setProperty('--ry',((x-50)*.036).toFixed(2)+'deg');
        windowEl.style.setProperty('--rx',((50-y)*.036).toFixed(2)+'deg');
      });
    },{passive:true});
    windowEl.addEventListener('pointerleave',()=>{
      windowEl.style.setProperty('--rx','0deg');
      windowEl.style.setProperty('--ry','0deg');
      windowEl.style.setProperty('--project-x','50%');
      windowEl.style.setProperty('--project-y','50%');
    });
  }

  /* Motion-aware technical trace. The line length is measured once, not
     recalculated on every scroll. */
  interlude?.querySelectorAll('.interlude-circuit path').forEach(path=>{
    try{path.style.setProperty('--path-length',path.getTotalLength().toFixed(2))}catch(_){}
  });
  // Visible feedback only after the browser confirms that it copied the URL.
  shareButton?.addEventListener('click',async()=>{
    const url='https://sudhanshu69.vercel.app/';
    let success=false;
    try{
      if(navigator.clipboard&&window.isSecureContext){
        await navigator.clipboard.writeText(url);success=true;
      }
    }catch(_){success=false}
    if(!success){
      try{
        const field=document.createElement('textarea');
        field.value=url;field.setAttribute('readonly','');
        field.style.position='fixed';field.style.left='-9999px';
        document.body.append(field);field.select();
        success=document.execCommand('copy');field.remove();
      }catch(_){success=false}
    }
    shareFeedback.textContent=success?'LINK COPIED — THANK YOU':'COULD NOT COPY — OPEN THE SITE LINK ABOVE';
    if(success){
      shareButton.classList.add('was-copied');
      setTimeout(()=>{shareButton.classList.remove('was-copied');shareFeedback.textContent=''},3200);
    }
  });

  // Smooth anchor motion respects user preference and the on-page motion toggle.
  // Browser native smooth scrolling avoids third-party scroll hijacking.
  document.querySelectorAll('a[href^="#"]').forEach(a=>{
    a.addEventListener('click',()=>{
      if(motionOff())root.style.scrollBehavior='auto';
      else root.style.scrollBehavior='';
    });
  });
  schedule();
})();
