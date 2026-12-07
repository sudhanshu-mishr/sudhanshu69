/* AURA / STUDIO REALTIME 3D — original procedural mechanical model.
 * Solid physically based geometry, lit machine finishes, brushed metals, glass,
 * actual extruded gear teeth, fasteners, PCB, fan blades, and a color-coded dial.
 * Conceptual design visualization — NOT a manufactured AURA SoC.
 * Three.js pinned and loaded by machine-loader.js; falls back to machine.js.
 */
export function start(T) {
  'use strict';

  const TAU=Math.PI*2;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const small=matchMedia('(max-width:760px)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const stages=[];
  const V=(x,y,z)=>new T.Vector3(x,y,z);

  function makeRoughness() {
    const c=document.createElement('canvas');c.width=128;c.height=256;
    const x=c.getContext('2d');x.fillStyle='#b0b0b0';x.fillRect(0,0,128,256);
    let seed=9123;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<740;i++){
      const py=rnd()*256,shade=Math.floor(80+rnd()*125);
      x.fillStyle='rgba('+shade+','+shade+','+shade+','+(rnd()*.14)+')';
      x.fillRect(0,py,128,.25+rnd()*.95);
    }
    const texture=new T.CanvasTexture(c);
    texture.wrapS=T.RepeatWrapping;texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(2,3);texture.anisotropy=2;
    return texture;
  }

  function materials(light,roughTex) {
    const mk=(hex,metalness,roughness,extra={})=>
      new T.MeshPhysicalMaterial({color:hex,metalness,roughness,envMapIntensity:light?1.55:2.1,clearcoat:.17,clearcoatRoughness:.21,...extra});
    return {
      housing:mk(light?0x424b51:0x242b2f,.85,.26,{roughnessMap:roughTex}),
      titanium:mk(0x778189,.86,.2,{roughnessMap:roughTex,clearcoat:.36}),
      darkSteel:mk(light?0x515e61:0x333b3f,.78,.31,{roughnessMap:roughTex}),
      polished:mk(0xaebbc2,.91,.17,{clearcoat:.26}),
      black:mk(0x101719,.37,.4),
      rubber:mk(0x101416,.06,.72),
      gaskets:mk(0x28302f,.18,.7),
      pcb:mk(0x1c4945,.29,.41),
      solder:mk(0xcfd6d2,.77,.26),
      gold:mk(0xc9a76a,.8,.25),
      copper:mk(0xc2885a,.74,.28),
      ceramics:mk(0xb8bcb5,.18,.42),
      glass:new T.MeshPhysicalMaterial({color:light?0x263739:0x0b1418,metalness:.18,roughness:.12,clearcoat:1,clearcoatRoughness:.07,transparent:false,envMapIntensity:1.8}),
      red:new T.MeshBasicMaterial({color:0xff4f45,toneMapped:false,transparent:true,opacity:.88,depthWrite:false}),
      scale:new T.MeshBasicMaterial({color:light?0x8a9b9d:0xb3bdbb,transparent:true,opacity:light?.66:.54,depthWrite:false}),
      ringGlow:new T.MeshBasicMaterial({color:0xc3ffd1,transparent:true,opacity:.11,depthWrite:false,blending:T.AdditiveBlending})
    };
  }

  function basicMesh(geometry,material,parent,position,rotation){
    const m=new T.Mesh(geometry,material);
    if(position)m.position.set(...position);
    if(rotation)m.rotation.set(...rotation);
    m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  function cylinder(parent,r,depth,z,mat,segments=90,top=r){
    return basicMesh(new T.CylinderGeometry(top,r,depth,segments,1,false),mat,parent,[0,0,z],[Math.PI/2,0,0]);
  }
  function torus(parent,r,tube,z,mat,segments=100,arc=TAU,start=0){
    const m=basicMesh(new T.TorusGeometry(r,tube,10,segments,arc),mat,parent,[0,0,z],[0,0,start]);
    return m;
  }
  function profile(parent,pts,mat,segments=104){
    const geometry=new T.LatheGeometry(pts.map(([r,z])=>new T.Vector2(r,z)),segments);
    geometry.rotateX(Math.PI/2);
    return basicMesh(geometry,mat,parent);
  }
  function gearGeometry(ro,ri,teeth,depth){
    const shape=new T.Shape();
    for(let i=0;i<=teeth*4;i++){
      const a=i*TAU/(teeth*4);
      const segment=i%4;
      const r=ro*(segment===0||segment===3?1:.926);
      const x=r*Math.cos(a),y=r*Math.sin(a);
      i===0?shape.moveTo(x,y):shape.lineTo(x,y);
    }
    shape.closePath();
    const hole=new T.Path();hole.absarc(0,0,ri,0,TAU,true);shape.holes.push(hole);
    const geo=new T.ExtrudeGeometry(shape,{steps:1,depth,bevelEnabled:true,bevelSegments:2,bevelThickness:.02,bevelSize:.014,curveSegments:16});
    geo.translate(0,0,-depth/2);
    geo.computeVertexNormals();
    return geo;
  }
  function rad(a,r,z){return [Math.cos(a)*r,Math.sin(a)*r,z];}
  function makeBoltRing(parent,r,z,quantity,mat,scale=1){
    const outer=new T.CylinderGeometry(.072*scale,.072*scale,.045*scale,6);outer.rotateX(Math.PI/2);
    const inn=new T.CylinderGeometry(.03*scale,.03*scale,.008*scale,6);inn.rotateX(Math.PI/2);
    const bolts=new T.InstancedMesh(outer,mat.polished,quantity);
    const holes=new T.InstancedMesh(inn,mat.black,quantity);
    const temp=new T.Object3D();
    for(let i=0;i<quantity;i++){
      const a=TAU*i/quantity, p=rad(a,r,z);
      temp.position.set(...p);temp.rotation.set(0,0,a);temp.updateMatrix();bolts.setMatrixAt(i,temp.matrix);
      temp.position.z+=.029*scale;temp.updateMatrix();holes.setMatrixAt(i,temp.matrix);
    }
    bolts.instanceMatrix.needsUpdate=true;holes.instanceMatrix.needsUpdate=true;
    parent.add(bolts,holes);
  }
  function makeVents(parent,r,center,mat,columns=30,rows=4){
    const box=new T.BoxGeometry(.09,.10,.28);
    const mesh=new T.InstancedMesh(box,mat.rubber,columns*rows);
    let i=0;const dummy=new T.Object3D();
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
      const a=TAU*x/columns;
      dummy.position.set(r*Math.cos(a),r*Math.sin(a),center+(y-(rows-1)/2)*.24);
      dummy.rotation.set(0,0,a);dummy.updateMatrix();mesh.setMatrixAt(i++,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;parent.add(mesh);
    return mesh;
  }
  function wire(parent,pts,r,mat){
    return basicMesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),Math.max(18,pts.length*9),r,5,false),mat,parent);
  }

  function makeFaceTexture() {
    const c=document.createElement('canvas');c.width=512;c.height=512;const g=c.getContext('2d');
    g.fillStyle='#091216';g.fillRect(0,0,512,512);
    const gr=g.createRadialGradient(260,250,40,256,256,260);
    gr.addColorStop(0,'rgba(29,45,48,.5)');gr.addColorStop(1,'rgba(1,5,9,1)');
    g.fillStyle=gr;g.fillRect(0,0,512,512);
    for(let i=0;i<240;i++){
      let col=i%22,row=Math.floor(i/22),x=120+col*13,y=195+row*12;
      const dx=x-255,dy=y-255;if(dx*dx+dy*dy>140*140)continue;
      const intensity=.25+.4*((i*37)%23)/23;
      g.fillStyle='rgba(237,60,52,'+intensity.toFixed(2)+')';
      g.fillRect(x,y,3.5,3.5);
    }
    g.strokeStyle='rgba(203,234,221,.2)';g.lineWidth=2;g.beginPath();g.arc(256,256,178,0,TAU);g.stroke();
    g.font='bold 42px Arial';g.textAlign='center';g.fillStyle='rgba(214,225,217,.88)';g.fillText('AURA',256,165);
    g.font='14px monospace';g.fillStyle='#a3c5b1';g.fillText('RV32I // ENGINEERING STUDY',256,386);
    g.font='11px monospace';g.fillStyle='#6e8a85';g.fillText('CONCEPTUAL ASSEMBLY',256,411);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }

  function makeCpuLabelTexture() {
    const c=document.createElement('canvas');c.width=512;c.height=512;const g=c.getContext('2d');
    g.fillStyle='#252f30';g.fillRect(0,0,512,512);
    g.strokeStyle='#536264';g.lineWidth=5;g.strokeRect(24,24,464,464);
    g.textAlign='center';
    g.fillStyle='#e8e6db';g.font='bold 94px Arial';g.fillText('AURA',256,260);
    g.fillStyle='#b5cab6';g.font='27px monospace';g.fillText('RV32I / LOGIC CORE',256,315);
    g.fillStyle='#9eb9a7';g.font='16px monospace';g.fillText('ARCHITECTURAL STUDY',256,388);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
  }

  function buildAssembly(parent,mat,light,quality) {
    const all=new T.Group(); parent.add(all);
    const layers=[];
    const newLayer=(name,z,offset)=>{
      const group=new T.Group();group.position.z=z;group.userData={name,z,offset};all.add(group);layers.push(group);return group;
    };
    const detail=quality?88:56;
    // 01. Rear casing: the large precision-machined dark shell is a solid, stepped part.
    const rear=newLayer('REAR HOUSING',-1.12,-2.4);
    profile(rear,[[1.12,-.54],[1.36,-.54],[1.48,-.46],[1.54,-.37],[1.54,.28],[1.64,.33],[1.64,.4],[1.46,.42],[1.43,.5],[1.22,.5],[1.18,.38],[1.12,-.54]],mat.housing,detail);
    for(let j=0;j<15;j++)torus(rear,1.538,.009,-.32+j*.047,mat.darkSteel,72);
    torus(rear,1.59,.026,.32,mat.titanium,detail);
    makeVents(rear,1.548,-.16,mat,quality?40:28,4);
    makeBoltRing(rear,1.40,.46,10,mat);
    cylinder(rear,1.14,.21,-.51,mat.darkSteel,detail);
    torus(rear,1.1,.065,-.4,mat.polished,detail);
    // Small external longitudinal accent strips and registration marks.
    for(let i=0;i<8;i++){
      const a=TAU*i/8;
      const stripe=basicMesh(new T.BoxGeometry(.11,.06,.71),i%2?mat.titanium:mat.darkSteel,rear,[1.65*Math.cos(a),1.65*Math.sin(a),-.04]);
      stripe.rotation.z=a;
    }

    // 02. Separate turbine unit — proper extruded blades and central bearing.
    const rotor=newLayer('ROTOR & BEARING',-.51,-1.23);
    basicMesh(gearGeometry(1.25,.56,28,.15),mat.darkSteel,rotor);
    torus(rotor,1.22,.07,.04,mat.polished,detail);
    cylinder(rotor,.56,.16,.08,mat.housing,detail);
    const bladeGeo=new T.ExtrudeGeometry((()=>{
      const s=new T.Shape();s.moveTo(.35,-.05);s.quadraticCurveTo(.78,.24,1.17,.43);s.lineTo(1.03,.57);s.quadraticCurveTo(.61,.42,.35,.06);s.closePath();return s;
    })(),{depth:.065,steps:1,bevelEnabled:true,bevelThickness:.009,bevelSize:.011,bevelSegments:1});
    bladeGeo.translate(0,0,-.03);
    for(let i=0;i<12;i++){
      const blade=basicMesh(bladeGeo,mat.titanium,rotor,[0,0,.16]);blade.rotation.z=i*TAU/12;
    }
    torus(rotor,.53,.035,.24,mat.polished,detail);
    for(let i=0;i<18;i++){
      const b=basicMesh(new T.SphereGeometry(.052,10,8),mat.polished,rotor,rad(i*TAU/18,.63,.23));
    }

    // 03. Precision controller board. It separates to show RTL inside.
    const logic=newLayer('RV32I / CONTROLLER',-.08,0);
    basicMesh(new T.BoxGeometry(2.24,2.24,.10),mat.pcb,logic,[0,0,0]);
    const padGeo=new T.BoxGeometry(.085,.06,.016),padMat=mat.gold;
    const pads=new T.InstancedMesh(padGeo,padMat,120),d=new T.Object3D();let pi=0;
    for(let i=0;i<30;i++){
      const v=-1.04+i*.072;
      for(const [x,y] of [[v,-1.075],[v,1.075],[-1.075,v],[1.075,v]]){
        d.position.set(x,y,.062);d.rotation.set(0,0,0);d.updateMatrix();pads.setMatrixAt(pi++,d.matrix);
      }
    }
    pads.instanceMatrix.needsUpdate=true;logic.add(pads);
    basicMesh(new T.BoxGeometry(1.34,1.34,.16),mat.black,logic,[0,0,.16]);
    const chip=basicMesh(new T.PlaneGeometry(1.26,1.26),new T.MeshStandardMaterial({map:makeCpuLabelTexture(),roughness:.47,metalness:.32}),logic,[0,0,.245]);
    for(let j=0;j<6;j++){
      const yy=-.85+j*.34;
      wire(logic,[[-1.04,yy,.061],[-.82,yy,.061],[-.58,yy*.56,.061]],.010,j%2?mat.copper:mat.gold);
      wire(logic,[[1.04,yy,.061],[.82,yy,.061],[.58,yy*.56,.061]],.010,j%2?mat.copper:mat.gold);
    }
    for(let i=0;i<8;i++){
      const a=TAU*i/8;
      basicMesh(new T.BoxGeometry(.18,.12,.12),mat.black,logic,[.91*Math.cos(a),.91*Math.sin(a),.12],[0,0,a]);
    }

    // 04. The power / stator stage is framed by a machined ring with copper coils.
    const stator=newLayer('POWER & STATOR',.43,.94);
    basicMesh(gearGeometry(1.53,1.02,42,.18),mat.titanium,stator);
    torus(stator,1.53,.054,.13,mat.housing,detail);
    torus(stator,1.06,.055,.13,mat.polished,detail);
    for(let i=0;i<14;i++){
      const a=TAU*i/14;
      const coil=basicMesh(new T.TorusGeometry(.165,.035,5,16,Math.PI*1.8),mat.copper,stator,rad(a,1.28,.12));
      coil.rotation.z=a+.4;
    }
    makeBoltRing(stator,1.42,.16,14,mat,.85);

    // 05. Outer support ring with accurate contact studs.
    const bearing=newLayer('MICRO BEARINGS',.83,1.63);
    torus(bearing,1.47,.14,0,mat.housing,detail);
    torus(bearing,1.36,.036,.13,mat.polished,detail);
    torus(bearing,1.65,.045,-.11,mat.darkSteel,detail);
    for(let i=0;i<22;i++) {
      basicMesh(new T.SphereGeometry(.075,10,10),mat.polished,bearing,rad(TAU*i/22,1.43,.18));
    }
    makeBoltRing(bearing,1.6,.14,12,mat,.7);

    // 06. Deep outer bezel that encloses the front instrument face.
    const bezel=newLayer('MACHINED BEZEL',1.22,2.31);
    profile(bezel,[[1.34,-.28],[1.69,-.28],[1.77,-.18],[1.84,.04],[1.87,.24],[1.82,.34],[1.65,.36],[1.54,.25],[1.37,.24],[1.34,-.28]],mat.housing,detail);
    for(let j=0;j<19;j++)torus(bezel,1.79,.006,-.16+j*.023,j%4?mat.darkSteel:mat.titanium,detail);
    torus(bezel,1.87,.046,.24,mat.polished,detail);
    torus(bezel,1.67,.027,.326,mat.gold,detail);
    makeBoltRing(bezel,1.72,.34,12,mat,.8);
    const aperture=basicMesh(new T.CylinderGeometry(1.3,1.3,.09,detail),mat.rubber,bezel,[0,0,.27],[Math.PI/2,0,0]);
    // Micro tick ring around its recessed glass face.
    const tickGeo=new T.BoxGeometry(.012,.075,.017),ticks=new T.InstancedMesh(tickGeo,mat.solder,96);
    for(let i=0;i<96;i++){
      const a=TAU*i/96;
      const rr=1.52;
      d.position.set(rr*Math.cos(a),rr*Math.sin(a),.378);
      d.rotation.set(0,0,a-Math.PI/2);
      d.scale.set(i%8===0?1.3:.7,i%8===0?1.35:.85,1);
      d.updateMatrix();ticks.setMatrixAt(i,d.matrix);
    }
    ticks.instanceMatrix.needsUpdate=true;bezel.add(ticks);
    d.scale.set(1,1,1);

    // 07. Recessed glass with a red datapath matrix and illuminated spectral rim.
    const face=newLayer('INSTRUMENT GLASS',1.55,2.74);
    cylinder(face,1.30,.06,-.04,mat.black,detail);
    const faceMat=new T.MeshPhysicalMaterial({
      map:makeFaceTexture(),metalness:.14,roughness:.18,clearcoat:1,clearcoatRoughness:.07,
      envMapIntensity:.9,side:T.DoubleSide
    });
    basicMesh(new T.CircleGeometry(1.255,detail),faceMat,face,[0,0,.035]);
    torus(face,1.30,.025,.04,mat.darkSteel,detail);
    torus(face,1.66,.012,.11,mat.polished,detail);
    const leds=[];
    const bands=[0xc7ff7c,0x4beaeb,0xffcf60,0x54a5ff,0xdcb0ff,0x5ef7ab];
    for(let i=0;i<bands.length;i++){
      const arc=TAU/bands.length-.038,start=i*TAU/bands.length+.03;
      const neon=new T.Mesh(new T.TorusGeometry(1.71,.022,8,40,arc),new T.MeshBasicMaterial({color:bands[i],toneMapped:false,transparent:true,opacity:.96}));
      neon.position.z=.12;neon.rotation.z=start;face.add(neon);leds.push(neon);
      const bloom=new T.Mesh(new T.TorusGeometry(1.71,.069,8,40,arc),new T.MeshBasicMaterial({color:bands[i],toneMapped:false,transparent:true,opacity:.075,depthWrite:false,blending:T.AdditiveBlending}));
      bloom.position.z=.121;bloom.rotation.z=start;face.add(bloom);
    }
    // Physical reflective edge on the front optical assembly.
    torus(face,1.78,.016,-.02,mat.titanium,detail);

    return {all,layers,rotor,face,leds,materials:mat};
  }

  function setupReflections(renderer,light) {
    // Procedural softboxes produce believable metal reflections without downloading HDR images.
    const env=new T.Scene();
    env.background=new T.Color(light?0x9ba6a1:0x111b1d);
    const card=(w,h,color,pos,roll=0)=>{
      const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false}));
      m.position.set(...pos);m.rotation.z=roll;m.lookAt(0,0,0);env.add(m);
    };
    card(4,9,light?0xffffff:0xebfff6,[-4,3,5],-.1);
    card(2.2,8,light?0xc2d9eb:0x60dfe5,[5,0,4],.14);
    card(12,2.5,light?0xffeccd:0xffd6a6,[0,5,-3],.22);
    card(7,2,light?0x5e6b70:0x303d45,[1,-5,4],-.14);
    const generator=new T.PMREMGenerator(renderer);
    const renderTarget=generator.fromScene(env,0.05,.1,100);
    generator.dispose();
    env.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    return renderTarget;
  }

  class Studio {
    constructor(id,hero) {
      this.el=document.getElementById(id);
      this.hero=hero;this.light=!hero;this.visible=false;
      this.mobile=small.matches;
      this.raf=0;this.last=0;this.now=0;this.progress=0;this.target=0;
      this.dead=false;this.dirty=true;this.dragging=false;this.dragX=0;this.dragY=0;
      this.dYaw=0;this.dPitch=0;this.low=small.matches;
      this.el.addEventListener('webglcontextlost',e=>{e.preventDefault();this.dead=true;cancelAnimationFrame(this.raf);});
      this.renderer=new T.WebGLRenderer({canvas:this.el,alpha:true,antialias:!small.matches,powerPreference:'high-performance',stencil:false,depth:true});
      this.renderer.setClearColor(0x000000,0);
      this.renderer.outputColorSpace=T.SRGBColorSpace;
      this.renderer.toneMapping=T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure=this.hero?1.55:1.43;
      const maxPixel=small.matches?1.18:1.52;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,maxPixel));
      this.scene=new T.Scene();
      this.cam=new T.PerspectiveCamera(this.hero?35:36,1,.1,150);
      this.reflections=setupReflections(this.renderer,this.light);
      this.scene.environment=this.reflections.texture;
      this.scene.environmentIntensity=this.hero?1.25:1.6;
      this.scene.add(new T.HemisphereLight(this.light?0xf7fcfa:0xcde7ff,this.light?0x677776:0x0b1519,this.light?2.4:1.2));
      const main=new T.DirectionalLight(this.light?0xffffff:0xe5f4fa,this.light?3.5:4.3);
      main.position.set(-5,7,8);this.scene.add(main);
      const edge=new T.DirectionalLight(this.light?0xb8cce8:0x77def6,this.light?2.1:3);
      edge.position.set(6,-1,-4);this.scene.add(edge);
      const warm=new T.DirectionalLight(0xffbe91,this.light?.85:1.7);
      warm.position.set(4,5,2);this.scene.add(warm);
      const rough=makeRoughness();
      this.model=buildAssembly(this.scene,materials(this.light,rough),this.light,!small.matches);
      this.root=this.model.all;
      this.root.rotation.set(-.12,-.18,.04);
      this.phaseTime=0;
      this.onScroll=()=>{this.updateTarget();this.request();};
      window.addEventListener('studio:scroll',this.onScroll,{passive:true});
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){this.dirty=true;this.request();}});
      this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.el);
      this.watcher=new IntersectionObserver(es=>{
        this.visible=es[0].isIntersecting;
        if(this.visible){this.updateTarget();this.resize();this.request();}
        else {cancelAnimationFrame(this.raf);this.raf=0;}
      },{rootMargin:'110px'});
      this.watcher.observe(this.el);
      if(!this.hero)this.connectInput();
      this.updateTarget();
      this.resize();
    }
    paused(){return reduced.matches||document.documentElement.classList.contains('motion-off')||document.visibilityState==='hidden';}
    resize(){
      if(this.dead)return;
      const r=this.el.getBoundingClientRect();
      if(r.width<=2||r.height<=2)return;
      this.mobile=small.matches;
      const pixel=Math.min(devicePixelRatio||1,this.mobile?1.18:1.52);
      this.renderer.setPixelRatio(pixel);
      this.renderer.setSize(r.width,r.height,false);
      this.cam.aspect=r.width/r.height;this.cam.updateProjectionMatrix();
      this.dirty=true;this.request();
    }
    connectInput(){
      const c=this.el;
      c.addEventListener('pointerdown',e=>{
        if(e.pointerType==='touch')return;
        this.dragging=true;this.dragX=e.clientX;this.dragY=e.clientY;c.setPointerCapture(e.pointerId);
      });
      c.addEventListener('pointermove',e=>{
        if(!this.dragging)return;
        this.dYaw=clamp(this.dYaw+(e.clientX-this.dragX)*.004,-.65,.65);
        this.dPitch=clamp(this.dPitch+(e.clientY-this.dragY)*.004,-.3,.3);
        this.dragX=e.clientX;this.dragY=e.clientY;this.dirty=true;this.request();
      });
      for(const ev of ['pointerup','pointercancel','lostpointercapture'])
        c.addEventListener(ev,()=>{this.dragging=false;});
      c.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();
        if(e.key==='ArrowLeft')this.dYaw-=.11;
        if(e.key==='ArrowRight')this.dYaw+=.11;
        if(e.key==='ArrowUp')this.dPitch-=.08;
        if(e.key==='ArrowDown')this.dPitch+=.08;
        this.dYaw=clamp(this.dYaw,-.65,.65);this.dPitch=clamp(this.dPitch,-.3,.3);
        this.dirty=true;this.request();
      });
    }
    updateTarget(){
      const state=window.studioScroll||{};
      this.target=clamp(this.hero?(state.hero||0):(state.cad||0));
      this.dirty=true;
    }
    apply(t,now){
      const motion=this.paused();
      const eased=smooth(this.hero?clamp(t*.90):clamp((t-.045)/.82));
      const open=this.hero?eased*.28:eased;
      this.model.layers.forEach(l=>{
        const data=l.userData;
        const individual=this.hero?open*.3:open;
        l.position.z=data.z+data.offset*individual*(this.mobile?.76:1);
        l.rotation.z=this.hero?0:((data.offset>0?1:-1)*.018*open);
      });
      const turn=motion?0:Math.sin(now*.00022)*.035;
      if(this.hero){
        this.root.rotation.set(-.055,-.22+eased*.18+turn,.05+eased*.015);
        this.cam.position.set(6.7-eased*.3,3.15,10.4-eased*.7);
        this.root.scale.setScalar(this.mobile?.78:1.12);
      }else{
        this.root.rotation.set(.05+this.dPitch,-.12+this.dYaw+eased*.11, .01);
        this.cam.position.set(7.6,4.6,11.6+eased*.9);
        this.root.scale.setScalar((this.mobile?.69:1.02)*(1-eased*.15));
      }
      this.cam.lookAt(0,0,0);
      this.model.rotor.rotation.z=motion?0:now*.00010;
      this.model.leds.forEach((led,i)=>{led.material.opacity=motion?.9:.80+.14*Math.sin(now*.0018+i*.8);});
    }
    draw(now){
      this.raf=0;if(!this.visible||this.dead||document.visibilityState==='hidden')return;
      const motion=this.paused();
      const desired=motion?this.target:mix(this.progress,this.target,.15);
      const changed=Math.abs(desired-this.progress)>.00035;
      this.progress=changed?desired:this.target;
      const cap=(this.mobile?20:30);
      const dt=now-this.last;
      if(this.dirty||dt>1000/cap){
        this.apply(this.progress,now);
        this.renderer.render(this.scene,this.cam);
        this.last=now;this.dirty=false;
      }
      if(!motion||changed)this.request();
    }
    request(){if(!this.visible||this.dead||this.raf)return;this.raf=requestAnimationFrame(t=>this.draw(t));}
  }
  // Lazy build: never initialize two large PBR scenes on the first paint.
  // Observe the canvases before creating a renderer; warm the second scene only as
  // its chapter approaches. This keeps initial GPU memory and shader cost down.
  const initialized=new Set();
  const watch=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting||initialized.has(entry.target.id))continue;
      const id=entry.target.id,hero=id==='hero-machine';
      initialized.add(id);
      try {
        const stage=new Studio(id,hero);
        stages.push(stage);
      } catch(err) {
        console.warn('Enhanced model setup failed; using the lightweight drawing.',err);
        document.documentElement.classList.add('machine-fallback');
        // A canvas cannot switch context types after obtaining WebGL.
        // Replace it before activating the dependency-free 2D fallback.
        for(const canvasId of ['hero-machine','cad-machine']){
          const original=document.getElementById(canvasId);
          if(original)original.replaceWith(original.cloneNode(false));
        }
        const script=document.createElement('script');
        script.src='machine.js';script.defer=true;document.head.appendChild(script);
        watch.disconnect();
      }
    }
  },{rootMargin:'850px 0px 850px 0px'});
  for(const id of ['hero-machine','cad-machine'])watch.observe(document.getElementById(id));
  return stages;
}
