/* Figure 6-4: virtual joystick -> ADC counts -> two 20 kHz PWM duty cycles (one per motor).
   The 20 kHz carrier is from the project; the 12-bit ADC scale and the arcade-style steering
   mix are assumptions made for this demo and are labelled as such in the caption. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var canvas = document.getElementById('pwmCanvas');
  var stick = document.getElementById('pwmStick');
  if (!canvas || !stick) return;

  var PERIOD_US = 50, PERIODS = 4, DEADBAND = 0.06;
  var knob = document.getElementById('pwmKnob');
  var out = { adc: document.getElementById('pwmAdc'), l: document.getElementById('pwmL'), r: document.getElementById('pwmR') };
  var s = { x: 0.25, y: 0.55, left: 0, right: 0, dragging: false };   // starts pushed forward-right

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function mix() {
    var x = Math.abs(s.x) < DEADBAND ? 0 : s.x, y = Math.abs(s.y) < DEADBAND ? 0 : s.y;
    s.left = clamp(y + x, -1, 1);
    s.right = clamp(y - x, -1, 1);
  }
  function motorText(v) {
    var duty = Math.round(Math.abs(v) * 100);
    return duty + '% · ' + (duty === 0 ? 'stop' : v > 0 ? 'forward' : 'reverse');
  }
  function sync() {
    mix();
    knob.style.setProperty('--x', s.x.toFixed(3));
    knob.style.setProperty('--y', s.y.toFixed(3));
    out.adc.textContent = Math.round((s.x + 1) / 2 * 4095) + ' / ' + Math.round((s.y + 1) / 2 * 4095);
    out.l.textContent = motorText(s.left);
    out.r.textContent = motorText(s.right);
    redraw();
  }

  function draw(ctx, w, h) {
    var p = AJ.palette();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = p.screen; ctx.fillRect(0, 0, w, h);
    var padL = 12, padR = 12, plotW = w - padL - padR, axisY = h - 20;
    var rowH = (axisY - 12) / 2;

    // time grid: one line per PWM period
    ctx.font = '400 10px ' + p.mono; ctx.textBaseline = 'top';
    for (var k = 0; k <= PERIODS; k++) {
      var gx = Math.round(padL + plotW * k / PERIODS) + 0.5;
      ctx.strokeStyle = p.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx, 8); ctx.lineTo(gx, axisY); ctx.stroke();
      ctx.fillStyle = p.ink2; ctx.textAlign = k === 0 ? 'left' : k === PERIODS ? 'right' : 'center';
      ctx.fillText(k * PERIOD_US + (k === PERIODS ? ' µs' : ''), gx, axisY + 5);
    }

    [['LEFT MOTOR', s.left, p.trace1], ['RIGHT MOTOR', s.right, p.trace2]].forEach(function (row, i) {
      var top = 12 + i * rowH, low = top + rowH - 12, high = top + 20, duty = Math.abs(row[1]);
      ctx.strokeStyle = row[2]; ctx.lineWidth = 2; ctx.lineJoin = 'miter';
      if (p.glow) { ctx.shadowBlur = 6; ctx.shadowColor = row[2]; }
      ctx.beginPath();
      ctx.moveTo(padL, duty > 0 ? high : low);
      for (var n = 0; n < PERIODS; n++) {
        var x0 = padL + plotW * n / PERIODS, xOn = x0 + plotW / PERIODS * duty, x1 = padL + plotW * (n + 1) / PERIODS;
        if (duty <= 0) { ctx.lineTo(x1, low); continue; }
        if (duty >= 1) { ctx.lineTo(x1, high); continue; }
        ctx.lineTo(x0, high); ctx.lineTo(xOn, high); ctx.lineTo(xOn, low); ctx.lineTo(x1, low);
        if (n < PERIODS - 1) ctx.lineTo(x1, high);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = p.ink; ctx.font = '600 10px ' + p.mono; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(row[0] + '  ' + Math.round(duty * 100) + '%  ' + (duty === 0 ? '' : row[1] > 0 ? 'FWD' : 'REV'), padL + 2, top + 3);
      ctx.fillStyle = p.ink2; ctx.textAlign = 'right';
      ctx.fillText('t_on ' + (duty * PERIOD_US).toFixed(1) + ' µs', w - padR - 2, top + 3);
    });
  }
  var view = AJ.fitCanvas(canvas, draw);
  var redraw = AJ.scheduler(view.redraw);

  /* ---------- pointer: drag the stick, spring back on release ---------- */
  function fromPointer(e) {
    var r = stick.getBoundingClientRect(), radius = r.width / 2 - 26;
    var dx = (e.clientX - (r.left + r.width / 2)) / radius, dy = -(e.clientY - (r.top + r.height / 2)) / radius;
    var len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    s.x = dx; s.y = dy; sync();
  }
  stick.addEventListener('pointerdown', function (e) { s.dragging = true; stick.setPointerCapture(e.pointerId); fromPointer(e); });
  stick.addEventListener('pointermove', function (e) { if (s.dragging) fromPointer(e); });
  function release() { if (!s.dragging) return; s.dragging = false; s.x = 0; s.y = 0; sync(); }
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  /* ---------- keyboard: arrows move in 10% steps and hold position ---------- */
  stick.addEventListener('keydown', function (e) {
    var step = e.shiftKey ? 0.25 : 0.1, handled = true;
    if (e.key === 'ArrowUp') s.y = clamp(s.y + step, -1, 1);
    else if (e.key === 'ArrowDown') s.y = clamp(s.y - step, -1, 1);
    else if (e.key === 'ArrowRight') s.x = clamp(s.x + step, -1, 1);
    else if (e.key === 'ArrowLeft') s.x = clamp(s.x - step, -1, 1);
    else if (e.key === ' ' || e.key === 'Home' || e.key === 'Escape') { s.x = 0; s.y = 0; }
    else handled = false;
    if (handled) { e.preventDefault(); s.x = Math.round(s.x * 100) / 100; s.y = Math.round(s.y * 100) / 100; sync(); }
  });
  document.getElementById('pwmCenter').addEventListener('click', function () { s.x = 0; s.y = 0; sync(); });

  AJ.onTheme(view.redraw);
  sync();
  AJ.pwm = { state: function () { return { x: s.x, y: s.y, left: s.left, right: s.right }; } };
})();
