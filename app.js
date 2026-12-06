/* Independent portfolio. Native scrolling; no animation framework or render loop. */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const shortViewport = matchMedia('(max-height: 550px)');
  const motionButton = document.querySelector('.motion-control');
  const scene = document.querySelector('.assembly-scroll');
  const sticky = scene.querySelector('.assembly-sticky');
  const windowEl = scene.querySelector('.assembly-window');
  const captions = [...scene.querySelectorAll('[data-caption]')];
  const stepButtons = [...scene.querySelectorAll('[data-scene-step]')];
  const progressEl = document.querySelector('.reading-progress');
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  let userPaused = false;
  try { userPaused = localStorage.getItem('sm-motion-paused') === 'true'; } catch (_) { /* Storage is optional. */ }
  let paused = reduced.matches || userPaused;
  let frame = 0;
  let measureFrame = 0;
  let sceneTop = 0;
  let sceneTravel = 1;
  let pageTravel = 1;
  let lastPhase = -1;
  let lastProgress = -1;
  const staticScene = () => paused || shortViewport.matches || !root.classList.contains('motion-ready');

  const partTimings = {
    'board-base': [-.16, .12, 22, -3],
    'board-vias': [.02, .22, 15, 0],
    'board-core': [.07, .3, -95, 8],
    'board-memory': [.28, .49, 55, -10],
    'board-io': [.37, .58, -60, 9],
    'board-usb': [.42, .63, 40, -12],
    'board-capacitors': [.51, .72, -60, 7],
    'board-resistor': [.6, .79, 40, -12],
    'board-clock': [.49, .7, -45, 9],
    'board-headers': [.65, .85, 40, -6],
    'board-led': [.73, .94, -70, 10]
  };
  const parts = [...scene.querySelectorAll('[data-assemble]')].map(el => ({
    el, timing: partTimings[el.id] || [.4, .7, 45, 5]
  }));
  const traces = [...scene.querySelectorAll('.draw-trace')].map((el, i) => {
    el.style.strokeDasharray = '1';
    const start = el.classList.contains('wire-green') ? .81 : el.classList.contains('wire-red') ? .62 : .24 + (i % 6) * .04;
    return {el, start, end: Math.min(start + .23, .98)};
  });

  // Only transforms, opacity and normalized SVG strokes change while scrolling.
  function renderAssembly(p, force = false) {
    if (!force && Math.abs(lastProgress - p) < .0007) return;
    lastProgress = p;
    windowEl.style.setProperty('--assembly-progress', p.toFixed(4));
    for (const {el, timing: [start, end, travel, rotation]} of parts) {
      const t = staticScene() ? 1 : clamp((p - start) / (end - start));
      const eased = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
      el.style.opacity = String(clamp(t * 3));
      el.style.transform = 'translateY(' + ((1 - eased) * travel).toFixed(2) + 'px) rotate(' + ((1 - eased) * rotation).toFixed(2) + 'deg) scale(' + (.77 + .23 * eased).toFixed(4) + ')';
    }
    for (const {el, start, end} of traces) {
      const t = staticScene() ? 1 : clamp((p - start) / (end - start));
      el.style.strokeDashoffset = (1 - t).toFixed(4);
    }
    windowEl.classList.toggle('powered', staticScene() || p > .92);
    if (!staticScene()) setPhase(p < .35 ? 0 : p < .72 ? 1 : 2);
  }

  function setPhase(index) {
    if (index === lastPhase) return;
    lastPhase = index;
    captions.forEach((el, i) => el.classList.toggle('is-active', i === index));
    stepButtons.forEach((el, i) => el.setAttribute('aria-pressed', String(i === index)));
    document.getElementById('assembly-number').textContent = '0' + (index + 1);
  }

  function measure() {
    measureFrame = 0;
    const topInset = parseFloat(getComputedStyle(sticky).top) || 0;
    sceneTop = scene.getBoundingClientRect().top + scrollY - topInset;
    sceneTravel = Math.max(1, scene.offsetHeight - sticky.offsetHeight);
    pageTravel = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    lastProgress = -1;
    update();
  }

  function requestMeasure() {
    if (!measureFrame) measureFrame = requestAnimationFrame(measure);
  }

  function update() {
    frame = 0;
    const y = scrollY;
    progressEl.style.transform = 'scaleX(' + clamp(y / pageTravel).toFixed(4) + ')';
    renderAssembly(staticScene() ? 1 : clamp((y - sceneTop) / sceneTravel));
  }

  function requestUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function applyMotionPreference() {
    paused = reduced.matches || userPaused;
    root.classList.toggle('motion-paused', paused);
    motionButton.setAttribute('aria-pressed', String(paused));
    motionButton.setAttribute('aria-label', reduced.matches ? 'Reduced motion enabled by your device' : paused ? 'Enable animations' : 'Pause animations');
    motionButton.title = reduced.matches ? 'Your device prefers reduced motion' : paused ? 'Enable animations' : 'Pause animations';
    motionButton.disabled = reduced.matches;
    motionButton.querySelector('path').setAttribute('d', paused ? 'M4 2.5 11 7 4 11.5Z' : 'M4 3v8M10 3v8');
    if (paused) { renderAssembly(1, true); setPhase(2); }
    requestMeasure();
  }

  motionButton.addEventListener('click', () => {
    const yBefore = scrollY;
    const rectBefore = scene.getBoundingClientRect();
    const heightBefore = scene.offsetHeight;
    const wasInside = rectBefore.top < 100 && rectBefore.bottom > 100;
    const wasAfter = rectBefore.bottom <= 100;
    userPaused = !userPaused;
    try { localStorage.setItem('sm-motion-paused', String(userPaused)); } catch (_) { /* Optional preference. */ }
    applyMotionPreference();
    requestAnimationFrame(() => {
      if (wasInside) window.scrollTo({top: sceneTop + (staticScene() ? -85 : sceneTravel * .98), behavior: 'instant'});
      else if (wasAfter) window.scrollTo({top: yBefore + scene.offsetHeight - heightBefore, behavior: 'instant'});
    });
  });
  reduced.addEventListener('change', applyMotionPreference);
  shortViewport.addEventListener('change', () => { lastProgress = -1; if (staticScene()) setPhase(2); requestMeasure(); });

  stepButtons.forEach((button, i) => button.addEventListener('click', () => {
    if (staticScene()) { setPhase(i); return; }
    const stops = [.3, .64, .98];
    window.scrollTo({top: sceneTop + sceneTravel * stops[i], behavior: 'smooth'});
  }));

  // Each object has its own entrance, so the page unfolds rather than fading as a block.
  document.querySelectorAll('.stagger-group').forEach(group => {
    group.querySelectorAll('.pop').forEach((el, i) => el.style.setProperty('--delay', Math.min(i * 100, 300) + 'ms'));
  });
  const revealTargets = document.querySelectorAll('.reveal, .pop');
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      }
    }, {threshold: .12, rootMargin: '0px 0px -25px 0px'});
    revealTargets.forEach(el => revealObserver.observe(el));

    const ambientObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('is-in-view', entry.isIntersecting));
    }, {rootMargin: '60px'});
    document.querySelectorAll('.motion-scene, .assembly-window').forEach(el => ambientObserver.observe(el));

    const navLinks = [...document.querySelectorAll('.nav-links a')];
    const navObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        navLinks.forEach(link => {
          if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      }
    }, {rootMargin: '-15% 0px -70% 0px', threshold: 0});
    ['top', 'work', 'projects', 'research', 'about', 'life', 'contact'].forEach(id => navObserver.observe(document.getElementById(id)));
    root.classList.add('motion-ready');
  }

  const waveform = document.querySelector('.waveform');
  const waveFragment = document.createDocumentFragment();
  for (let i = 0; i < 32; i++) {
    const bar = document.createElement('i');
    bar.style.setProperty('--height', (14 + Math.abs(Math.sin(i * .73) * Math.cos(i * .17)) * 65).toFixed(0) + '%');
    bar.style.setProperty('--delay', (-i * .085).toFixed(3) + 's');
    waveFragment.append(bar);
  }
  waveform.append(waveFragment);

  const filterButtons = [...document.querySelectorAll('[data-filter]')];
  const projects = [...document.querySelectorAll('[data-categories]')];
  filterButtons.forEach(button => button.addEventListener('click', () => {
    let shown = 0;
    filterButtons.forEach(el => el.setAttribute('aria-pressed', String(el === button)));
    document.querySelector('.project-grid').classList.toggle('is-filtered', button.dataset.filter !== 'all');
    projects.forEach(project => {
      const visible = button.dataset.filter === 'all' || project.dataset.categories.split(' ').includes(button.dataset.filter);
      project.hidden = !visible;
      if (visible) { project.classList.add('is-visible'); shown++; }
    });
    document.getElementById('filter-status').textContent = 'Showing ' + shown + (shown === 1 ? ' project.' : ' projects.');
    requestMeasure();
  }));

  addEventListener('scroll', requestUpdate, {passive: true});
  addEventListener('resize', requestMeasure, {passive: true});
  addEventListener('pageshow', requestMeasure);
  document.querySelectorAll('details').forEach(el => el.addEventListener('toggle', requestMeasure));
  if ('ResizeObserver' in window) {
    const layoutObserver = new ResizeObserver(requestMeasure);
    layoutObserver.observe(document.querySelector('main'));
  }
  if (document.fonts) document.fonts.ready.then(requestMeasure);
  applyMotionPreference();
  root.classList.add('js-enabled');
  if (staticScene()) setPhase(2);
  measure();
})();
