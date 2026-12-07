/* Optional physical model / progressive load.
   Do not download Three.js or construct a GPU context until the cinematic
   architecture section is approaching the viewport. The 2D technical
   renderer is the safe fallback on software GPUs and restricted browsers.
*/
(() => {
  'use strict';
  const root=document.documentElement;
  const chapter=document.getElementById('architecture');
  let started=false;
  const fallback=()=>{
    if(root.classList.contains('machine-fallback'))return;
    root.classList.add('machine-fallback');
    const script=document.createElement('script');
    script.src='machine.js';script.async=true;
    document.head.appendChild(script);
  };
  function initialize(){
    if(started)return;
    started=true;
    let gl=null;
    try{
      const canvas=document.createElement('canvas');
      gl=canvas.getContext('webgl2',{failIfMajorPerformanceCaveat:true});
    }catch(_){gl=null;}
    if(!gl){fallback();return;}
    try{
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
      if(/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(String(gpu))){
        try{gl.getExtension('WEBGL_lose_context')?.loseContext();}catch(_){}
        fallback();return;
      }
    }catch(_){/* GPU identification is optional. */}
    import('https://cdn.jsdelivr.net/npm/three@0.187.0/+esm')
      .then(T=>import('./machine-real.js').then(({start})=>start(T)))
      .then(()=>root.classList.add('machine-real'))
      .catch(()=>{
        console.warn('Physical rendering unavailable; using procedural technical illustration.');
        fallback();
      });
  }
  if(chapter&&'IntersectionObserver'in window){
    const watcher=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){
        watcher.disconnect();initialize();
      }
    },{rootMargin:'950px 0px 950px 0px'});
    watcher.observe(chapter);
  } else initialize();
})();