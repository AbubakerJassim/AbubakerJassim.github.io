/* Figure 6-1: illustrative thermal-drift simulation. Everything here is synthetic except the
   +/-0.325% tolerance band and the 15 V divided level, which come from the real work.
   It demonstrates the method: total RMS is dominated by DC, so AC RMS = sqrt(RMS^2 - mean^2)
   is tracked separately from the offset drift. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var canvas = document.getElementById('driftCanvas');
  if (!canvas) return;

  var V_NOM = 15, TOL = 0.00325, N = 420;
  var slider = document.getElementById('driftTemp');
  var out = { temp: document.getElementById('driftTempOut'), mean: document.getElementById('driftMean'),
    rms: document.getElementById('driftRms'), ac: document.getElementById('driftAc'), pct: document.getElementById('driftPct') };
  var viewBtns = document.querySelectorAll('[data-drift-view]');
  var s = { temp: 25, view: 'dc', phase: 0, samples: new Float64Array(N), stats: null };

  /* Synthetic model: offset creeps up with temperature (staying inside tolerance), noise grows slightly. */
  function driftFraction(t) { return 0.0026 * Math.pow((t - 25) / 20, 1.25); }
  function noiseSigma(t) { return 0.005 + 0.0025 * (t - 25) / 20; }
  var RIPPLE = 0.010;
  var BASE_AC = Math.sqrt(RIPPLE * RIPPLE / 2 + noiseSigma(25) * noiseSigma(25));

  function capture(random) {
    var mean = V_NOM * (1 + driftFraction(s.temp)), sigma = noiseSigma(s.temp);
    var sum = 0, sumSq = 0;
    for (var i = 0; i < N; i++) {
      var gauss = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
      var v = mean + RIPPLE * Math.sin(2 * Math.PI * 5 * i / N + s.phase) + sigma * gauss;
      s.samples[i] = v; sum += v; sumSq += v * v;
    }
    var m = sum / N, rms = Math.sqrt(sumSq / N);
    s.stats = { mean: m, rms: rms, ac: Math.sqrt(Math.max(0, rms * rms - m * m)), pct: (m - V_NOM) / V_NOM * 100 };
  }

  function syncText() {
    var st = s.stats, ok = Math.abs(st.pct) <= TOL * 100;
    out.temp.textContent = s.temp + ' °C';
    out.mean.textContent = st.mean.toFixed(4) + ' V';
    out.rms.textContent = st.rms.toFixed(4) + ' V';
    out.ac.textContent = (st.ac * 1000).toFixed(1) + ' mV';
    out.pct.textContent = (st.pct >= 0 ? '+' : '') + st.pct.toFixed(3) + '% ' + (ok ? 'PASS' : 'FAIL');
  }
  function describe() {
    var st = s.stats;
    return s.temp + ' degrees Celsius. Simulated drift ' + st.pct.toFixed(2) + ' percent of 15 volts, ' +
      (Math.abs(st.pct) <= TOL * 100 ? 'inside' : 'outside') + ' the 0.325 percent tolerance. AC RMS ' + (st.ac * 1000).toFixed(1) + ' millivolts.';
  }

  function hline(ctx, y, w, color, dash) {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 1.25; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    ctx.restore();
  }
  function tag(ctx, text, y, w, color, p) {
    ctx.font = '600 10px ' + p.mono;
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = p.screen; ctx.fillRect(w - tw - 12, y - 7, tw + 8, 14);
    ctx.fillStyle = color; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w - 8, y);
  }

  function draw(ctx, w, h) {
    if (!s.stats) return;
    var p = AJ.palette();
    var divs = 6, div = h / divs;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = p.screen; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = p.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = (w / 2) % div; gx < w; gx += div) { ctx.moveTo(Math.round(gx) + 0.5, 0); ctx.lineTo(Math.round(gx) + 0.5, h); }
    for (var gy = div; gy < h - 1; gy += div) { ctx.moveTo(0, Math.round(gy) + 0.5); ctx.lineTo(w, Math.round(gy) + 0.5); }
    ctx.stroke();

    var dc = s.view === 'dc';
    var perDiv = dc ? 0.025 : 0.010;                    // volts per division
    var centre = dc ? V_NOM : s.stats.mean;
    function y(v) { return h / 2 - (v - centre) / perDiv * div; }

    // reference lines first, then the trace, then labels on top
    if (dc) {
      hline(ctx, y(V_NOM * (1 + TOL)), w, p.ink, [6, 4]);
      hline(ctx, y(V_NOM * (1 - TOL)), w, p.ink, [6, 4]);
      hline(ctx, y(V_NOM), w, p.ink3, [2, 4]);
    } else {
      hline(ctx, y(centre + BASE_AC), w, p.ink3, [2, 4]);
      hline(ctx, y(centre - BASE_AC), w, p.ink3, [2, 4]);
    }

    ctx.strokeStyle = p.trace1; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
    if (p.glow) { ctx.shadowBlur = 6; ctx.shadowColor = p.trace1; }
    ctx.beginPath();
    for (var i = 0; i < N; i++) {
      var px = i / (N - 1) * w, py = y(s.samples[i]);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    if (dc) {
      hline(ctx, y(s.stats.mean), w, p.trace2, []);
      tag(ctx, '+0.325% limit', y(V_NOM * (1 + TOL)), w, p.ink, p);
      tag(ctx, '-0.325% limit', y(V_NOM * (1 - TOL)), w, p.ink, p);
    } else {
      hline(ctx, y(centre + s.stats.ac), w, p.trace2, []);
      hline(ctx, y(centre - s.stats.ac), w, p.trace2, []);
      tag(ctx, 'dotted: AC RMS at 25 °C', y(centre + BASE_AC) - 12, w, p.ink2, p);
    }

    // corner labels sit on a patch of screen colour so the trace never hides them
    function label(text, x, yTop, color) {
      ctx.font = '600 10px ' + p.mono; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = p.screen; ctx.fillRect(x - 4, yTop - 2, ctx.measureText(text).width + 8, 14);
      ctx.fillStyle = color; ctx.fillText(text, x, yTop);
    }
    label('SIMULATED', 8, 7, p.trace1);
    label(dc ? '25 mV/div about 15.000 V' : '10 mV/div, mean removed', 8, 22, p.ink2);
    label(dc ? 'solid: mean (DC level)   dotted: 25 °C baseline' : 'solid: +/- AC RMS now', 8, h - 18, p.trace2);
  }

  var view = AJ.fitCanvas(canvas, draw);
  function still() {            // deterministic capture for reduced motion and for discrete changes
    capture(AJ.rng(1000 + s.temp));
    syncText(); view.redraw();
  }
  var loop = AJ.loop(canvas, function (dt) {
    s.phase += dt * 2.2;
    capture(Math.random);
    syncText(); view.redraw();
  }, { fps: 12 });

  slider.addEventListener('input', function () {
    s.temp = Number(slider.value);
    if (!loop.isActive()) still(); else { capture(Math.random); syncText(); }
    slider.setAttribute('aria-valuetext', describe());
  });
  viewBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      s.view = btn.getAttribute('data-drift-view');
      viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      if (!loop.isActive()) still(); else view.redraw();
    });
  });

  AJ.onTheme(view.redraw);
  AJ.onReducedChange(still);
  still();
  slider.setAttribute('aria-valuetext', describe());
  loop.start();
})();
