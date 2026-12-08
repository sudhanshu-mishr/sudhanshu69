/* STUDIO 11 — The living circuit and the mechanical cutaway.
 * Anime.js 5: source-editable named timelines, native scroll, explicit
 * from/to values and no editor dependency in the production page.
 */
import { animate, createTimeline, onScroll, stagger, svg, utils, version } from 'animejs';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const root = document.documentElement;
const pcb = $('#architecture');
const cad = $('#architecture-study');
const pcbPin = $('.pcb-sticky', pcb);
const cadPin = $('.exploded-sticky', cad);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = n => Math.min(1, Math.max(0, n));
const pcbPanels = $$('[data-pcb-panel]', pcb);
const cadPanels = $$('[data-cad-phase]', cad);
const cadButtons = $$('[data-cad-jump]', cad);
const boardParts = $$('.hw-component', pcb);
const boardSignals = $$('.hw-signal', pcb);
const dots = $$('.pcb-chapter-dots i', pcb);
const pcbState = window.studioStoryboard = {p: 0, phase: 0};
const rigState = window.blueprintState = {progress: 0, phase: 0, assembly: 0, yaw: -.15, pitch: -.27, wire: 0, zoom: 1, source: 'animejs'};
const info = window.studioMotion = {version, timelines: {}, ready: false};
let paintRequest = 0, progressRequest = 0, cadRequested = false;
let lastPcbPhase = -1, lastCadPhase = -1, lastSolid = null;
let reveals;

function setPCBPhase(i) {
  if (lastPcbPhase === i) return;
  lastPcbPhase = i;
  pcbState.phase = i;
  const mode = i < 2 ? 'cpu' : i === 2 ? 'soc' : 'silicon';
  pcb.dataset.pcbMode = mode;
  $('#pcb-scene-index').textContent = String(i + 1).padStart(2, '0');
  dots.forEach((dot, j) => dot.classList.toggle('lit', j === i));
  pcbPanels.forEach((panel, j) => {
    panel.classList.toggle('active', j === i);
    panel.setAttribute('aria-hidden', String(j !== i));
  });
  boardParts.forEach(part => part.classList.toggle('hot', part.dataset.part === mode));
  boardSignals.forEach(path => path.classList.toggle('hot', path.dataset.route === mode));
}
function setCADPhase(i) {
  if (lastCadPhase === i) return;
  lastCadPhase = i;
  rigState.phase = i;
  cadPanels.forEach((panel, j) => {
    panel.classList.toggle('active', j === i);
    panel.setAttribute('aria-hidden', String(j !== i));
  });
  cadButtons.forEach((button, j) => button.setAttribute('aria-pressed', String(j === i)));
}
function paintCAD() {
  paintRequest = 0;
  window.dispatchEvent(new CustomEvent('blueprint:scroll', {detail: rigState}));
}
function queueCAD() {
  if (!paintRequest) paintRequest = requestAnimationFrame(paintCAD);
}
function setWire(v) {
  rigState.wire = clamp(v);
  const field = $('.cad-solid-field', cad);
  field.style.opacity = String(1 - rigState.wire);
  const solid = rigState.wire < .58;
  if (solid !== lastSolid) {
    cad.classList.toggle('solid-mode', solid);
    lastSolid = solid;
  }
  queueCAD();
}
// Accessors intentionally apply every write, including a muted seek in
// the visual editor. The canvas receives one paint request per frame.
const pcbClock = {
  get progress() { return pcbState.p; },
  set progress(v) {
    pcbState.p = clamp(v);
    setPCBPhase(v < .23 ? 0 : v < .47 ? 1 : v < .72 ? 2 : 3);
    window.dispatchEvent(new CustomEvent('studio:scroll', {detail: pcbState}));
  },
};
const rig = {
  get progress() { return rigState.progress; },
  set progress(v) {
    rigState.progress = clamp(v);
    setCADPhase(v < .24 ? 0 : v < .49 ? 1 : v < .74 ? 2 : 3);
    queueCAD();
  },
  get yaw() { return rigState.yaw; },
  set yaw(v) { rigState.yaw = v; queueCAD(); },
  get pitch() { return rigState.pitch; },
  set pitch(v) { rigState.pitch = v; queueCAD(); },
  get assembly() { return rigState.assembly; },
  set assembly(v) { rigState.assembly = clamp(v); queueCAD(); },
  get wire() { return rigState.wire; },
  set wire(v) { setWire(v); },
  get zoom() { return rigState.zoom; },
  set zoom(v) { rigState.zoom = v; queueCAD(); },
};

// Static SVG paths originate in the user's original board. Additional
// drawings reuse that exact path geometry rather than inventing wiring.
boardSignals.forEach(original => {
  const path = original.cloneNode(false);
  path.removeAttribute('style');
  path.setAttribute('class', 'pcb-route-ink');
  original.after(path);
});
const cpuInk = svg.createDrawable('.pcb-route-ink[data-route="cpu"]');
const socInk = svg.createDrawable('.pcb-route-ink[data-route="soc"]');
const siliconInk = svg.createDrawable('.pcb-route-ink[data-route="silicon"]');
const cadInk = svg.createDrawable('.architecture-draw');

function loadCAD() {
  if (cadRequested) return;
  cadRequested = true;
  cad.dataset.drawingReady = 'requested';
  import('./machine-blueprint.js').then(() => {
    cad.dataset.drawingReady = 'loaded';
    queueCAD();
  }).catch(error => {
    cad.dataset.drawingReady = 'unavailable';
    console.warn('Conceptual canvas unavailable', error);
  });
}
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) { io.disconnect(); loadCAD(); }
  }, {rootMargin: '1100px 0px'});
  io.observe(cad);
  const active = new IntersectionObserver(entries => {
    entries.forEach(e => e.target.classList.toggle('is-visible', e.isIntersecting));
  }, {threshold: 0});
  active.observe(pcb);
} else {
  loadCAD();
  pcb.classList.add('is-visible');
}
function scrollPosition(section, pin) {
  return clamp(-section.getBoundingClientRect().top / Math.max(1, section.offsetHeight - pin.offsetHeight));
}
function pageProgress() {
  progressRequest = 0;
  const bar = $('.progress');
  if (bar) bar.style.transform = 'scaleX(' + clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight)) + ')';
}
function scheduleProgress() {
  if (!progressRequest) progressRequest = requestAnimationFrame(pageProgress);
}
addEventListener('scroll', scheduleProgress, {passive:true});
addEventListener('resize', scheduleProgress, {passive:true});
addEventListener('pageshow', scheduleProgress);
function setupReveals() {
  if (reveals) reveals.disconnect();
  const targets = $$('[data-reveal]');
  if (reduced.matches || !('IntersectionObserver' in window)) {
    targets.forEach(t => t.classList.add('is-visible'));
  } else {
    reveals = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          reveals.unobserve(e.target);
        }
      });
    }, {rootMargin:'0px 0px -25px 0px', threshold:.06});
    targets.forEach(t => reveals.observe(t));
  }
  root.classList.toggle('motion-off', reduced.matches);
  root.classList.add('motion-ready');
}
setupReveals();
const wave = $('.voice-wave');
if (wave && !wave.children.length) {
  const fragment = document.createDocumentFragment();
  for(let i=0;i<39;i++){
    const bar=document.createElement('i');
    const h=10+Math.abs(Math.sin(i*.63)*Math.cos((i+5)*.21))*72+Math.abs(Math.sin(i*.17))*12;
    bar.style.setProperty('--h',h.toFixed(2)+'%');
    bar.style.setProperty('--d',(-i*.041).toFixed(3)+'s');
    fragment.appendChild(bar);
  }
  wave.appendChild(fragment);
}

// Numeric timeline positions are milliseconds on an imaginary 10-second
// film: one complete scroll = one complete timeline, reversible in either
// direction. Every tunable motion is stored in the named source call.
function introTimeline() {
  const intro = createTimeline({id:'Editorial opening', autoplay:true, defaults:{ease:'out(4)'}});
  intro.add('.intro-name-line',{id:'Name in two movements',opacity:{from:0,to:1},y:{from:55,to:0},duration:1200,delay:stagger(115)},0);
  intro.add('.intro-photo',{id:'Portrait settles',opacity:{from:0,to:1},y:{from:42,to:0},rotate:{from:-1,to:2},duration:1550},120);
  intro.add('.intro-manifesto',{id:'Manifesto arrives',opacity:{from:0,to:1},y:{from:20,to:0},duration:1050},340);
  intro.add('.intro-links',{id:'Opening actions',opacity:{from:0,to:1},y:{from:15,to:0},duration:950},470);
  intro.init();
  return intro;
}

function circuitTimeline() {
  utils.set('.pcb-panel',{id:'Circuit captions rest','--phase-opacity':0,'--phase-offset':'26px'});
  utils.set('[data-pcb-panel="0"]',{id:'First circuit caption rest','--phase-opacity':1,'--phase-offset':'0px'});
  utils.set('.pcb-layer',{id:'Layer rest',opacity:0,translateY:0,translateZ:0});
  utils.set('.pcb-route-ink',{id:'Copper ink rest',opacity:.88});
  utils.set(cpuInk,{id:'CPU route rest',draw:'0 0'});
  utils.set(socInk,{id:'Peripheral route rest',draw:'0 0'});
  utils.set(siliconInk,{id:'Physical route rest',draw:'0 0'});
  const tl = createTimeline({
    id:'Circuit board film',
    defaults:{ease:'inOut(2.5)'},
    autoplay:onScroll({id:'Circuit scroll observer',target:'#architecture',enter:'start start',leave:'end end',sync:true}),
  });
  tl.label('Circuit arrives',0);
  tl.add(pcbClock,{id:'Circuit chapter clock',progress:{from:0,to:1},duration:10000,ease:'linear'},0);
  tl.add('.pcb-entry-wash',{id:'Ivory to evergreen',opacity:{from:.62,to:0},duration:750},0);
  tl.add('.pcb-board-rotator',{
    id:'Board orbital camera',
    rotateX:[{from:26,to:7,duration:1900},{to:19,duration:2300},{to:37,duration:2600},{to:7,duration:1800},{to:-8,duration:1400}],
    rotateY:[{from:-24,to:8,duration:1900},{to:-9,duration:2300},{to:-21,duration:2600},{to:8,duration:1800},{to:17,duration:1400}],
    rotateZ:[{from:-8,to:-1,duration:1900},{to:1.5,duration:2300},{to:-8,duration:2600},{to:-1,duration:1800},{to:2,duration:1400}],
    scale:[{from:.68,to:.98,duration:1900},{to:1.02,duration:2300},{to:.78,duration:2600},{to:.91,duration:1800},{to:.67,duration:1400}],
    y:[{from:35,to:0,duration:1900},{to:-12,duration:2300},{to:5,duration:2600},{to:0,duration:3200}],
    opacity:[{from:.4,to:1,duration:1150},{to:1,duration:8000},{to:0,duration:850}]
  },0);
  tl.add('.pcb-board-shell .hw-component',{
    id:'Wake the original components',scale:{from:.87,to:1},opacity:{from:.35,to:1},
    duration:700,delay:stagger(85,{from:'center'}),ease:'out(3)'
  },170);
  tl.add('.pcb-scanline',{id:'Board power sweep',opacity:[0,.78,.6,0],y:{from:0,to:270},duration:1650,ease:'linear'},360);
  tl.add(cpuInk,{id:'Draw the CPU buses',draw:{from:'0 0',to:'0 1'},duration:1150,delay:stagger(135),ease:'inOut(2)'},1000);
  tl.add('[data-pcb-panel="0"]',{id:'Opening caption exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-23px'},duration:400},2050);
  tl.label('Processor focus',2400);
  tl.add('[data-pcb-panel="1"]',{id:'Core caption enters','--phase-opacity':{from:0,to:1},'--phase-offset':{from:'25px',to:'0px'},duration:450},2390);
  tl.add('.hw-component[data-part="cpu"]',{id:'Processor blocks lift',y:[0,-10,0],scale:[1,1.08,1],duration:1550,delay:stagger(85,{from:'center'}),ease:'inOut(2.5)'},2460);
  tl.add('.pcb-scanline',{id:'Core validation sweep',opacity:[0,.6,0],y:{from:80,to:230},duration:1500,ease:'linear'},2500);
  tl.add('.pcb-route-ink[data-route="cpu"]',{id:'CPU ink settles',opacity:{from:.88,to:.22},duration:600},4100);
  tl.add('[data-pcb-panel="1"]',{id:'Core caption exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-23px'},duration:400},4430);
  tl.label('Circuit separates',4800);
  tl.add('[data-pcb-panel="2"]',{id:'Signals caption enters','--phase-opacity':{from:0,to:1},'--phase-offset':{from:'25px',to:'0px'},duration:450},4780);
  tl.add(socInk,{id:'Draw the SoC paths',draw:{from:'0 0',to:'0 1'},duration:1120,delay:stagger(125),ease:'inOut(2)'},4600);
  tl.add('.pcb-substrate',{id:'Substrate separates',opacity:{from:0,to:.94},translateZ:{from:0,to:-140},translateY:{from:0,to:162},duration:1600},4710);
  tl.add('.pcb-copper',{id:'Copper plane separates',opacity:{from:0,to:1},translateZ:{from:0,to:-68},translateY:{from:0,to:66},duration:1480},4830);
  tl.add('.pcb-board-shell',{id:'Populated board lifts',translateZ:{from:0,to:95},translateY:{from:0,to:-112},duration:1700},4770);
  tl.add('.hw-component[data-part="soc"]',{id:'Peripheral blocks lift',scale:[1,1.09,1],y:[0,-13,0],duration:1400,delay:stagger(100),ease:'inOut(2)'},5200);
  tl.add('[data-pcb-panel="2"]',{id:'Signals caption exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-23px'},duration:420},6940);
  tl.label('Physical design',7350);
  tl.add('[data-pcb-panel="3"]',{id:'Physical design caption enters','--phase-opacity':{from:0,to:1},'--phase-offset':{from:'25px',to:'0px'},duration:450},7310);
  tl.add(siliconInk,{id:'Draw physical design connections',draw:{from:'0 0',to:'0 1'},duration:980,delay:stagger(100),ease:'inOut(2)'},7060);
  tl.add('.pcb-route-ink[data-route="soc"]',{id:'SoC ink recedes',opacity:{from:.88,to:.27},duration:670},7270);
  tl.add('.pcb-board-shell',{id:'Board returns to substrate',translateZ:{from:95,to:0},translateY:{from:-112,to:0},duration:1250},7900);
  tl.add('.pcb-copper',{id:'Copper plane closes',opacity:{from:1,to:0},translateZ:{from:-68,to:0},translateY:{from:66,to:0},duration:1200},7970);
  tl.add('.pcb-substrate',{id:'Substrate closes',opacity:{from:.94,to:0},translateZ:{from:-140,to:0},translateY:{from:162,to:0},duration:1200},8070);
  tl.add('[data-pcb-panel="3"]',{id:'Last circuit caption exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-24px'},duration:650},9120);
  tl.add('.pcb-topline, .pcb-bottomline, .pcb-right-rail, .pcb-overline, .pcb-copy-footer, .pcb-annotation, .pcb-bracket',{id:'Circuit instrumentation clears',opacity:{from:1,to:0},duration:750},9230);
  tl.add('.pcb-paper-transition',{id:'Blend into mechanical study',opacity:{from:0,to:1},duration:850},9150);
  tl.add('.pcb-scroll-progress i',{id:'Circuit film progress',scaleX:{from:0,to:1},duration:10000,ease:'linear'},0);
  tl.init();
  return tl;
}

function architectureTimeline() {
  utils.set('.cad-phase',{id:'Architecture captions rest','--phase-opacity':0,'--phase-offset':'22px'});
  utils.set('[data-cad-phase="0"]',{id:'First mechanical caption rest','--phase-opacity':1,'--phase-offset':'0px'});
  utils.set(cadInk,{id:'Drafting path rest',draw:'0 0'});
  utils.set(rig,{id:'Mechanical initial pose',yaw:-.15,pitch:-.27,assembly:0,wire:0,zoom:1.14,progress:0});
  const tl=createTimeline({
    id:'Mechanical architecture film',
    defaults:{ease:'inOut(2.5)'},
    autoplay:onScroll({id:'Mechanical scroll observer',target:'#architecture-study',enter:'start start',leave:'end end',sync:true}),
  });
  tl.label('Solid assembly',0);
  tl.add(rig,{id:'Mechanical chapter clock',progress:{from:0,to:1},duration:10000,ease:'linear'},0);
  tl.add(rig,{
    id:'Continuous mechanical camera',
    yaw:[{from:-.15,to:-.93,duration:2350},{to:-1.12,duration:2500},{to:-.57,duration:2550},{to:-.89,duration:1600},{to:-.28,duration:1000}],
    pitch:[{from:-.27,to:-.46,duration:2350},{to:-.16,duration:2500},{to:-.53,duration:2550},{to:-.25,duration:1600},{to:-.28,duration:1000}],
    zoom:[{from:1.14,to:.98,duration:2350},{to:.84,duration:2500},{to:.97,duration:2550},{to:.90,duration:1600},{to:1.06,duration:1000}],
  },0);
  tl.add(rig,{
    id:'Separate the mechanical layers',
    assembly:[{from:0,to:.18,duration:2350},{to:.78,duration:2500},{to:1,duration:2550},{to:.64,duration:1600},{to:.13,duration:1000}],
  },0);
  tl.add('.cad-canvas',{id:'Mechanical reveal',opacity:{from:.36,to:1},duration:900},0);
  tl.add('[data-cad-phase="0"]',{id:'Core heading exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-22px'},duration:400},2190);
  tl.label('Material dissolves to ink',2500);
  tl.add(rig,{id:'Solid to drafting ink',wire:{from:0,to:1},duration:1800,ease:'inOut(2.5)'},1560);
  tl.add('[data-cad-phase="1"]',{id:'Connections heading enters','--phase-opacity':{from:0,to:1},'--phase-offset':{from:'24px',to:'0px'},duration:450},2510);
  tl.add(cadInk,{id:'Draw the architecture leaders',draw:{from:'0 0',to:'0 1'},duration:2000,delay:stagger(210),ease:'inOut(2)'},2600);
  tl.add('.architecture-orbit',{id:'Precision ring expands',scale:{from:.86,to:1.04},opacity:{from:0,to:.35},duration:1800},2800);
  tl.add('[data-cad-phase="1"]',{id:'Connections heading exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-22px'},duration:400},4690);
  tl.label('Exploded architecture',5000);
  tl.add('[data-cad-phase="2"]',{id:'System heading enters','--phase-opacity':{from:0,to:1},'--phase-offset':{from:'24px',to:'0px'},duration:450},5000);
  tl.add('.architecture-orbit',{id:'Drafting orbit turns',rotate:{from:0,to:24},duration:3000,ease:'linear'},4750);
  tl.add('[data-cad-phase="2"]',{id:'System heading exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-22px'},duration:400},7190);
  tl.label('Reassembly and physical design',7500);
  tl.add('[data-cad-phase="3"]',{id:'Physical heading enters','--phase-opacity':{from:0,to:1},'--phase-offset':{from:'24px',to:'0px'},duration:450},7500);
  tl.add('.architecture-paths',{id:'Drawing leads recede',opacity:{from:1,to:0},duration:1300},8100);
  tl.add('[data-cad-phase="3"]',{id:'Physical heading exits','--phase-opacity':{from:1,to:0},'--phase-offset':{from:'0px',to:'-22px'},duration:600},9160);
  tl.add('.blueprint-outro',{id:'Engineering dark handoff',opacity:{from:0,to:1},duration:850},9150);
  tl.add('.blueprint-outro .outro-copy',{id:'Handoff title lifts',y:{from:36,to:0},duration:850},9150);
  tl.add('.cad-progress i',{id:'Architecture film progress',scaleX:{from:0,to:1},duration:10000,ease:'linear'},0);
  tl.init();
  return tl;
}
function staticMotion() {
  root.classList.remove('motion-director-ready');
  pcbClock.progress=0;
  rig.progress=.86;rig.assembly=.83;rig.yaw=-.65;rig.pitch=-.43;rig.zoom=.9;rig.wire=1;
  loadCAD();
}
function initializeMotion(){
  if (reduced.matches) {
    staticMotion();
    info.ready=true;
    return;
  }
  root.classList.add('motion-director-ready','animejs-loaded','architecture-anime-ready');
  info.timelines.intro=introTimeline();
  info.timelines.circuit=circuitTimeline();
  info.timelines.architecture=architectureTimeline();
  info.ready=true;
  // Correct the starting pose for deep links and browser history restores.
  info.timelines.circuit.seek(scrollPosition(pcb,pcbPin)*info.timelines.circuit.duration);
  info.timelines.architecture.seek(scrollPosition(cad,cadPin)*info.timelines.architecture.duration);
}
cadButtons.forEach(button=>button.addEventListener('click',()=>{
  const idx=Number(button.dataset.cadJump);
  const fraction=[.12,.35,.60,.85][idx];
  const start=cad.getBoundingClientRect().top+scrollY;
  scrollTo({top:start+Math.max(0,cad.offsetHeight-cadPin.offsetHeight)*fraction,behavior:reduced.matches?'instant':'smooth'});
}));
reduced.addEventListener('change',()=>{
  // Rebuild only on a preference change. No live timeline duplicates.
  Object.values(info.timelines).forEach(t=>t.revert());
  info.timelines={};
  setupReveals();
  initializeMotion();
});
initializeMotion();
scheduleProgress();
