/* Header oscilloscope. CH1 is a sine whose frequency and amplitude follow the pointer;
   CH2 is a 1 kHz pulse train whose duty cycle equals scroll progress. Scrolling also
   injects a damped ringing transient on CH1. Timebase and volts/div really rescale the plot. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var canvas = document.getElementById('scopeCanvas');
  if (!canvas) return;

  var TIMES = [50e-6, 100e-6, 200e-6, 500e-6, 1e-3, 2e-3];      // seconds per division
  var VOLTS = [0.5, 1, 2, 5];                                   // volts per division
  var CH2_FREQ = 1000, CH2_HIGH = 3.3, DIVS_Y = 4, TRIG_X = 0.12;

  var s = {
    time: 2, volt: 2, running: true, mode: 'yt',
    f: 1500, a: 1.4, tf: 1500, ta: 1.4,     // current and target CH1 frequency (Hz) / amplitude (V)
    duty: 0, kick: 0, phase: 0, lastY: window.scrollY
  };

  var outTime = document.getElementById('scopeTime');
  var outVolt = document.getElementById('scopeVolt');
  var outM1 = document.getElementById('scopeM1');
  var outM2 = document.getElementById('scopeM2');
  var runBtn = document.getElementById('scopeRun');

  function fmtTime(t) { return t >= 1e-3 ? (t * 1e3) + ' ms' : Math.round(t * 1e6) + ' µs'; }
  function fmtVolt(v) { return v < 1 ? (v * 1000) + ' mV' : v + ' V'; }
  function setText(node, text) { if (node.textContent !== text) node.textContent = text; }

  function syncReadouts() {
    setText(outTime, fmtTime(TIMES[s.time]));
    setText(outVolt, fmtVolt(VOLTS[s.volt]));
    if (s.mode === 'xy') {
      var r = ratio();
      setText(outM1, 'XY mode · ' + r[0] + ':' + r[1]);
    } else {
      setText(outM1, (s.f / 1000).toFixed(2) + ' kHz · ' + (2 * s.a).toFixed(1) + ' Vpp');
    }
    setText(outM2, 'duty ' + Math.round(s.duty * 100) + '%');
  }

  /* Lissajous frequency ratio for the XY easter egg, derived from the same pointer targets. */
  function ratio() {
    var a = 1 + Math.round((s.f - 500) / 4500 * 3), b = 1 + Math.round((s.a - 0.4) / 2 * 3);
    return [a, a === b ? b + 1 : b];        // never 1:1, which would only draw an ellipse
  }

  function draw(ctx, w, h) {
    var p = AJ.palette();
    var div = h / DIVS_Y;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = p.screen;
    ctx.fillRect(0, 0, w, h);

    // graticule, centred horizontally
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    ctx.beginPath();
    var x0 = (w / 2) % div;
    for (var gx = x0; gx < w; gx += div) { ctx.moveTo(Math.round(gx) + 0.5, 0); ctx.lineTo(Math.round(gx) + 0.5, h); }
    for (var gy = div; gy < h; gy += div) { ctx.moveTo(0, Math.round(gy) + 0.5); ctx.lineTo(w, Math.round(gy) + 0.5); }
    ctx.stroke();
    ctx.strokeStyle = p.gridStrong;
    ctx.beginPath();
    for (var tx = x0 % (div / 5); tx < w; tx += div / 5) { ctx.moveTo(tx, h / 2 - 2); ctx.lineTo(tx, h / 2 + 2); }
    ctx.stroke();

    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.75;
    if (p.glow) { ctx.shadowBlur = 8; }

    if (s.mode === 'xy') {
      var r = ratio();
      ctx.strokeStyle = p.trace1; ctx.shadowColor = p.trace1;
      ctx.beginPath();
      for (var i = 0; i <= 600; i++) {
        var th = i / 600 * Math.PI * 2;
        var lx = w / 2 + Math.sin(r[0] * th + s.phase) * Math.min(w * 0.42, h * 2.2);
        var ly = h / 2 - Math.sin(r[1] * th) * h * 0.42;
        if (i) ctx.lineTo(lx, ly); else ctx.moveTo(lx, ly);
      }
      ctx.stroke();
    } else {
      var pxPerV = div / VOLTS[s.volt];
      var secPerPx = TIMES[s.time] / div;
      var xTrig = w * TRIG_X;
      var zero1 = h * 0.4, zero2 = h * 0.93;
      var noise = (s.running && !AJ.reduced()) ? 0.035 : 0;

      // CH2: pulse train
      ctx.strokeStyle = p.trace2; ctx.shadowColor = p.trace2;
      ctx.beginPath();
      var prev = null;
      for (var x = 0; x <= w; x += 1) {
        var t2 = (x - xTrig) * secPerPx * CH2_FREQ;
        var hi = (t2 - Math.floor(t2)) < s.duty ? 1 : 0;
        var y2 = zero2 - hi * CH2_HIGH * pxPerV;
        if (prev === null) ctx.moveTo(x, y2);
        else { if (hi !== prev) ctx.lineTo(x, zero2 - prev * CH2_HIGH * pxPerV); ctx.lineTo(x, y2); }
        prev = hi;
      }
      ctx.stroke();

      // CH1: sine plus the scroll transient
      ctx.strokeStyle = p.trace1; ctx.shadowColor = p.trace1;
      ctx.beginPath();
      for (var x1 = 0; x1 <= w; x1 += 2) {
        var t = (x1 - xTrig) * secPerPx;
        var v = s.a * Math.sin(2 * Math.PI * s.f * t);
        if (s.kick > 0.01 && t > 0) v += s.kick * 1.6 * Math.exp(-t * s.f * 1.2) * Math.sin(2 * Math.PI * s.f * 7 * t);
        if (noise) v += (Math.random() - 0.5) * noise * VOLTS[s.volt];
        var y1 = zero1 - v * pxPerV;
        if (x1) ctx.lineTo(x1, y1); else ctx.moveTo(x1, y1);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // channel zero markers and trigger marker
      ctx.font = '600 10px ' + p.mono;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = p.trace1; ctx.fillText('1', 4, zero1);
      ctx.fillStyle = p.trace2; ctx.fillText('2', 4, zero2 - 6);
      ctx.fillStyle = p.ink3;
      ctx.beginPath(); ctx.moveTo(xTrig - 4, 0); ctx.lineTo(xTrig + 4, 0); ctx.lineTo(xTrig, 6); ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 0;

    // on-screen status line
    ctx.font = '600 10px ' + p.mono;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'right';
    ctx.fillStyle = p.ink2;
    ctx.fillText((s.running ? 'RUN' : 'STOP') + '  M ' + fmtTime(TIMES[s.time]) + '  ' + fmtVolt(VOLTS[s.volt]) + '/div', w - 8, 6);
    ctx.textAlign = 'left';
  }

  var view = AJ.fitCanvas(canvas, draw);
  var redraw = AJ.scheduler(function () { syncReadouts(); view.redraw(); });

  function frame(dt) {
    if (!s.running) return;
    s.f += (s.tf - s.f) * 0.18;
    s.a += (s.ta - s.a) * 0.18;
    s.kick *= Math.pow(0.02, dt);            // transient dies away in about a second
    s.phase += dt * 0.6;
    syncReadouts();
    view.redraw();
  }
  var loop = AJ.loop(canvas, frame, { fps: 30 });
  loop.start();

  /* ---------- inputs ---------- */
  function aim(clientX, clientY) {
    s.tf = 500 + 4500 * Math.min(1, Math.max(0, clientX / window.innerWidth));
    s.ta = 0.4 + 2 * (1 - Math.min(1, Math.max(0, clientY / window.innerHeight)));
  }
  window.addEventListener('pointermove', function (e) {
    if (!s.running) return;
    // With reduced motion the trace only answers direct manipulation of the scope itself.
    if (AJ.reduced()) {
      if (e.target !== canvas) return;
      aim(e.clientX, e.clientY); s.f = s.tf; s.a = s.ta; redraw();
    } else {
      aim(e.clientX, e.clientY);
    }
  }, { passive: true });

  window.addEventListener('scroll', function () {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var y = window.scrollY;
    if (s.running) {
      s.duty = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      if (!AJ.reduced()) s.kick = Math.min(1, s.kick + Math.abs(y - s.lastY) / 240);
    }
    s.lastY = y;
    if (!loop.isActive()) { syncReadouts(); }
  }, { passive: true });

  document.querySelectorAll('[data-scope]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var parts = btn.getAttribute('data-scope').split('-');
      step(parts[0], parts[1] === 'up' ? 1 : -1);
    });
  });
  function step(which, dir) {
    if (which === 'time') s.time = Math.min(TIMES.length - 1, Math.max(0, s.time + dir));
    else s.volt = Math.min(VOLTS.length - 1, Math.max(0, s.volt + dir));
    redraw();
  }
  function setRunning(on) {
    s.running = on;
    runBtn.setAttribute('data-on', String(on));
    runBtn.setAttribute('aria-label', on ? 'Oscilloscope running. Press to stop.' : 'Oscilloscope stopped. Press to run.');
    runBtn.textContent = on ? 'Run' : 'Stop';
    redraw();
  }
  runBtn.addEventListener('click', function () { setRunning(!s.running); });

  AJ.onTheme(redraw);
  AJ.onReducedChange(redraw);
  syncReadouts();

  AJ.scope = {
    setMode: function (mode) { s.mode = mode === 'xy' ? 'xy' : 'yt'; redraw(); return s.mode; },
    state: function () { return { time: TIMES[s.time], volt: VOLTS[s.volt], running: s.running, mode: s.mode, duty: s.duty, f: s.f }; }
  };
})();
