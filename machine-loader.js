/* Progressive enhancement: use hardware-accelerated 3D when available.
   Preserve the original lightweight canvas technical illustration as fallback. */
(() => {
  'use strict';
  const root=document.documentElement;
  const fallback=()=>{
    if(root.classList.contains('machine-fallback'))return;
    root.classList.add('machine-fallback');
    const script=document.createElement('script');
    script.src='machine.js';
    script.defer=true;
    document.head.appendChild(script);
  };
  let gl;
  try {
    const c=document.createElement('canvas');
    gl=c.getContext('webgl2',{failIfMajorPerformanceCaveat:true});
  } catch (_) { gl=null; }
  if(!gl){fallback();return;}
  // A CPU-emulated WebGL driver can turn a 3D portfolio into a resource hog.
  // Keep the lighter 2D animation for software GPUs and remote-desktop browsers.
  try {
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
    if(/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(String(gpu))){
      try{gl.getExtension('WEBGL_lose_context')?.loseContext();}catch(_){}
      fallback();return;
    }
  } catch (_) { /* Renderer identification is optional. */ }
  import('https://cdn.jsdelivr.net/npm/three@0.187.0/+esm')
    .then(THREE=>import('./machine-real.js').then(({start})=>start(THREE)))
    .then(()=>root.classList.add('machine-real'))
    .catch(err=>{
      console.warn('Enhanced 3D unavailable; using the lightweight technical view.');
      fallback();
    });
})();