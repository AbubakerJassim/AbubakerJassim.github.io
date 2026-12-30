/* AJ-2027 core: theme, shared canvas helpers, visibility-gated animation loops, navigation.
   Classic script (no modules) so the site also works when opened from file://. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- theme ---------- */
  var themeListeners = [];
  function cssVar(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function readPalette() {
    return {                        // the colours canvases need, read from the active theme's CSS variables
      ink: cssVar('--ink'), ink2: cssVar('--ink-2'), ink3: cssVar('--ink-3'),
      screen: cssVar('--screen'), grid: cssVar('--grid'), gridStrong: cssVar('--grid-strong'),
      trace1: cssVar('--trace1'), trace2: cssVar('--trace2'), glow: cssVar('--glow') === '1',
      mono: cssVar('--f-mono')
    };
  }
  var palette = readPalette();

  function getTheme() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function setTheme(next, persist) {
    root.setAttribute('data-theme', next);
    if (persist) { try { window.localStorage.setItem('aj-theme', next); } catch (e) { /* in-memory only */ } }
    palette = readPalette();
    syncThemeButton();
    themeListeners.forEach(function (fn) { fn(palette); });
  }
  function toggleTheme() { setTheme(getTheme() === 'dark' ? 'light' : 'dark', true); return getTheme(); }
  function onTheme(fn) { themeListeners.push(fn); }

  var themeBtn = document.getElementById('themeToggle');
  var themeLabel = document.getElementById('themeLabel');
  function syncThemeButton() {
    if (!themeBtn) return;
    var dark = getTheme() === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'Dark theme on. Switch to the light datasheet theme.' : 'Light theme on. Switch to the dark lab theme.');
    themeLabel.textContent = dark ? 'Light' : 'Dark';
  }
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
  syncThemeButton();

  /* Follow the OS setting until the visitor makes an explicit choice. */
  var schemeMq = window.matchMedia('(prefers-color-scheme: dark)');
  schemeMq.addEventListener('change', function (e) {
    var saved = null;
    try { saved = window.localStorage.getItem('aj-theme'); } catch (err) { /* ignore */ }
    if (!saved) setTheme(e.matches ? 'dark' : 'light', false);
  });

  /* ---------- canvas sizing ---------- */
  /* Keeps the backing store matched to the CSS box and device pixel ratio, then calls draw(ctx, w, h). */
  function fitCanvas(canvas, draw) {
    var ctx = canvas.getContext('2d');
    var state = { w: 0, h: 0, ctx: ctx };
    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var bw = Math.round(rect.width * dpr), bh = Math.round(rect.height * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.w = rect.width; state.h = rect.height;
      draw(ctx, state.w, state.h);
    }
    new ResizeObserver(resize).observe(canvas);
    state.redraw = function () { if (state.w) draw(ctx, state.w, state.h); };
    return state;
  }

  /* ---------- animation loop, gated on visibility ---------- */
  /* frame(dt, now) runs only while: start() was called, el is on screen, the tab is visible,
     and (unless opts.essential) the visitor has not asked for reduced motion. */
  function loop(el, frame, opts) {
    opts = opts || {};
    var minDelta = 1000 / (opts.fps || 60);
    var wanted = false, onscreen = false, raf = 0, last = 0;
    function active() {
      return wanted && onscreen && !document.hidden && (opts.essential || !reducedMq.matches);
    }
    function run(now) {
      raf = 0;
      if (!active()) return;
      var delta = now - last;
      if (delta >= minDelta - 1) { last = now; frame(Math.min(delta, 100) / 1000, now); }
      raf = requestAnimationFrame(run);
    }
    function kick() {
      if (active() && !raf) { last = performance.now(); raf = requestAnimationFrame(run); }
      if (opts.onActive) opts.onActive(active());
    }
    new IntersectionObserver(function (entries) {
      onscreen = entries[entries.length - 1].isIntersecting;
      kick();
    }, { rootMargin: '40px' }).observe(el);
    document.addEventListener('visibilitychange', kick);
    reducedMq.addEventListener('change', kick);
    return {
      start: function () { wanted = true; kick(); },
      stop: function () { wanted = false; if (opts.onActive) opts.onActive(false); },
      isActive: active
    };
  }

  /* Coalesce bursts of input into one redraw per frame. */
  function scheduler(fn) {
    var pending = false;
    return function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; fn(); });
    };
  }

  /* Small deterministic PRNG (mulberry32) so figures are reproducible. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }
  function svgEl(tag, attrs, text) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }

  /* ---------- navigation ---------- */
  var nav = document.getElementById('docnav');
  var navToggle = document.getElementById('navToggle');
  function closeNav() { nav.classList.remove('is-open'); navToggle.setAttribute('aria-expanded', 'false'); }
  if (nav && navToggle) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeNav(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { closeNav(); navToggle.focus(); }
    });
  }

  /* Mark the section currently being read in the nav. */
  var navLinks = nav ? Array.prototype.slice.call(nav.querySelectorAll('a')) : [];
  var sectionIds = navLinks.map(function (a) { return a.getAttribute('href').slice(1); });
  if ('IntersectionObserver' in window && sectionIds.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) {
          if (a.getAttribute('href') === '#' + entry.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    sectionIds.forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  function goTo(id) {
    var target = document.getElementById(id);
    if (!target) return false;
    target.scrollIntoView({ behavior: reducedMq.matches ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// may refuse */ } }
    return true;
  }

  /* Shared namespace. Figure modules also attach a small read-only state() inspector here
     (AJ.scope, AJ.flappy, ...), which the automated checks in tools/test_site.py rely on. */
  window.AJ = {
    palette: function () { return palette; },
    onTheme: onTheme, getTheme: getTheme, setTheme: setTheme, toggleTheme: toggleTheme,
    reduced: function () { return reducedMq.matches; },
    onReducedChange: function (fn) { reducedMq.addEventListener('change', fn); },
    fitCanvas: fitCanvas, loop: loop, scheduler: scheduler, rng: rng, el: el, svgEl: svgEl, goTo: goTo
  };

  /* Canvas text uses the web fonts; repaint once they have loaded. */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { themeListeners.forEach(function (fn) { fn(palette); }); });
  }
})();
