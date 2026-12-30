/* Figure 6-3: playable Flappy Bird re-creation. The game is drawn into a 160x120 buffer and
   scaled up without smoothing; the score goes to a six-digit seven-segment display, like the
   HEX displays on a DE1-SoC board. Runs only while playing, on screen and in a visible tab. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var canvas = document.getElementById('fbCanvas');
  if (!canvas) return;

  var W = 160, H = 120, GROUND = 106, BIRD_X = 36, PIPE_W = 18, GAP = 42, SPACING = 74, TICK = 1 / 60;
  var COLORS = { sky: '#4ec0ca', cloud: '#e8f8f8', pipe: '#5fb336', pipeDark: '#2f6b1c', ground: '#ded895', dirt: '#b89a48', bird: '#f8d020', beak: '#f04818', ink: '#101010', white: '#ffffff' };
  // 9x7 sprite: . empty, k outline, y body, w eye, o beak
  var SPRITE = ['..kkkk...', '.kyyykwk.', 'kyyyykwwk', 'kyyyyykkk', 'kyyyykooo', '.kyyykok.', '..kkkk...'];
  var SPRITE_COLORS = { k: COLORS.ink, y: COLORS.bird, w: COLORS.white, o: COLORS.beak };
  var FONT = { A: '010101111101101', C: '011100100100011', D: '110101101101110', E: '111100110100111', G: '011100101101011',
    M: '101111111101101', O: '010101101101010', P: '110101110100100', R: '110101110101101', S: '011100010001110',
    T: '111010010010010', U: '101101101101111', V: '101101101101010' };
  var SEGMENTS = { a: [4, 1, 14, 4], b: [17, 4, 4, 14], c: [17, 20, 4, 14], d: [4, 33, 14, 4], e: [1, 20, 4, 14], f: [1, 4, 4, 14], g: [4, 17, 14, 4] };
  var DIGITS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];

  var buffer = document.createElement('canvas');
  buffer.width = W; buffer.height = H;
  var b = buffer.getContext('2d');
  var status = document.getElementById('fbStatus');
  var pauseBtn = document.getElementById('fbPause');
  var hex = document.getElementById('fbHex');
  var rand = AJ.rng(243);

  var s = { mode: 'ready', y: 52, vy: 0, pipes: [], score: 0, best: 0, scroll: 0, acc: 0, overAt: 0 };

  /* ---------- seven-segment display ---------- */
  var digitNodes = [];
  for (var d = 0; d < 6; d++) {
    var svg = AJ.svgEl('svg', { viewBox: '0 0 22 38', 'aria-hidden': 'true' }), segs = {};
    Object.keys(SEGMENTS).forEach(function (k) {
      var r = SEGMENTS[k];
      segs[k] = AJ.svgEl('rect', { x: r[0], y: r[1], width: r[2], height: r[3], rx: 1.5, 'class': 'seg-off' });
      svg.appendChild(segs[k]);
    });
    hex.appendChild(svg); digitNodes.push(segs);
  }
  function showScore() {
    var text = String(Math.min(s.score, 999999));
    while (text.length < 6) text = '0' + text;
    digitNodes.forEach(function (segs, i) {
      var lit = DIGITS[Number(text[i])];
      Object.keys(segs).forEach(function (k) { segs[k].setAttribute('class', lit.indexOf(k) !== -1 ? 'seg-on' : 'seg-off'); });
    });
    hex.setAttribute('aria-label', 'Seven-segment score display showing ' + s.score);
  }

  /* ---------- game ---------- */
  function reset() {
    s.mode = 'ready'; s.y = 52; s.vy = 0; s.score = 0; s.scroll = 0; s.acc = 0; s.pipes = [];
    for (var i = 0; i < 3; i++) s.pipes.push({ x: W + 30 + i * SPACING, gap: 18 + Math.floor(rand() * 44), passed: false });
    showScore(); setStatus('Ready. Press Space or tap the screen to start.');
    pauseBtn.setAttribute('aria-pressed', 'false');
    render();
  }
  function setStatus(text) { if (status.textContent !== text) status.textContent = text; }

  function flap() {
    if (s.mode === 'over') { if (performance.now() - s.overAt < 450) return; reset(); }
    if (s.mode === 'ready' || s.mode === 'paused') {
      s.mode = 'play'; pauseBtn.setAttribute('aria-pressed', 'false');
      setStatus('Playing. Space, up arrow or tap to flap. P pauses.');
      loop.start();
    }
    s.vy = -2.45;
  }
  function togglePause() {
    if (s.mode === 'play') { s.mode = 'paused'; loop.stop(); pauseBtn.setAttribute('aria-pressed', 'true'); setStatus('Paused. Flap to resume.'); render(); }
    else if (s.mode === 'paused') flap();
  }
  function gameOver() {
    s.mode = 'over'; s.overAt = performance.now(); s.best = Math.max(s.best, s.score); loop.stop();
    setStatus('Game over. Score ' + s.score + ', best ' + s.best + '. Flap to try again.');
  }

  function tick() {
    s.vy += 0.155; s.y += s.vy; s.scroll = (s.scroll + 1) % 8;
    if (s.y < 0) { s.y = 0; s.vy = Math.abs(s.vy) * 0.5; }                 // bounce off the top wall
    if (s.y + 7 >= GROUND) { s.y = GROUND - 7; gameOver(); return; }
    for (var i = 0; i < s.pipes.length; i++) {
      var p = s.pipes[i];
      p.x -= 1;
      if (p.x + PIPE_W < 0) {
        var far = Math.max.apply(null, s.pipes.map(function (q) { return q.x; }));
        p.x = far + SPACING; p.gap = 18 + Math.floor(rand() * 44); p.passed = false;
      }
      if (!p.passed && p.x + PIPE_W < BIRD_X) { p.passed = true; s.score++; showScore(); }
      var overlapX = BIRD_X + 8 > p.x && BIRD_X + 1 < p.x + PIPE_W;
      if (overlapX && (s.y + 1 < p.gap || s.y + 6 > p.gap + GAP)) { gameOver(); return; }
    }
  }

  function text(str, x, y, scale, color) {
    b.fillStyle = color;
    for (var i = 0; i < str.length; i++) {
      var glyph = FONT[str[i]];
      if (glyph) for (var k = 0; k < 15; k++) if (glyph[k] === '1') b.fillRect(x + (k % 3) * scale, y + Math.floor(k / 3) * scale, scale, scale);
      x += 4 * scale;
    }
  }
  function centred(str, y, scale, color) {
    var width = str.length * 4 * scale - scale, x = Math.round((W - width) / 2);
    b.fillStyle = COLORS.ink; b.fillRect(x - 3, y - 3, width + 6, 5 * scale + 6);
    text(str, x, y, scale, color);
  }

  function render() {
    b.fillStyle = COLORS.sky; b.fillRect(0, 0, W, H);
    b.fillStyle = COLORS.cloud;
    [[18, 22, 22], [84, 12, 30], [128, 30, 18]].forEach(function (c) { b.fillRect(c[0], c[1], c[2], 5); b.fillRect(c[0] + 4, c[1] - 3, c[2] - 10, 3); });
    s.pipes.forEach(function (p) {
      var x = Math.round(p.x);
      b.fillStyle = COLORS.pipeDark; b.fillRect(x, 0, PIPE_W, p.gap); b.fillRect(x, p.gap + GAP, PIPE_W, GROUND - p.gap - GAP);
      b.fillStyle = COLORS.pipe; b.fillRect(x + 2, 0, PIPE_W - 6, p.gap - 2); b.fillRect(x + 2, p.gap + GAP + 2, PIPE_W - 6, GROUND - p.gap - GAP - 2);
      b.fillStyle = COLORS.pipeDark; b.fillRect(x - 2, p.gap - 6, PIPE_W + 4, 6); b.fillRect(x - 2, p.gap + GAP, PIPE_W + 4, 6);
      b.fillStyle = COLORS.pipe; b.fillRect(x, p.gap - 5, PIPE_W - 4, 4); b.fillRect(x, p.gap + GAP + 1, PIPE_W - 4, 4);
    });
    b.fillStyle = COLORS.ground; b.fillRect(0, GROUND, W, H - GROUND);
    b.fillStyle = COLORS.dirt; b.fillRect(0, GROUND, W, 2);
    for (var gx = -s.scroll; gx < W; gx += 8) b.fillRect(gx, GROUND + 4, 4, 2);
    var by = Math.round(s.y);
    SPRITE.forEach(function (row, ry) {
      for (var rx = 0; rx < row.length; rx++) if (row[rx] !== '.') { b.fillStyle = SPRITE_COLORS[row[rx]]; b.fillRect(BIRD_X + rx, by + ry, 1, 1); }
    });
    if (s.mode === 'ready') { centred('PRESS SPACE', 34, 2, COLORS.white); centred('OR TAP', 52, 2, COLORS.bird); }
    if (s.mode === 'paused') centred('PAUSED', 44, 2, COLORS.white);
    if (s.mode === 'over') { centred('GAME OVER', 38, 2, COLORS.beak); centred('TAP OR SPACE', 58, 1, COLORS.white); }
    view.redraw();
  }

  /* Scale the buffer onto the visible canvas, letterboxed to 4:3, nearest-neighbour. */
  var view = AJ.fitCanvas(canvas, function (ctx, w, h) {
    var scale = Math.min(w / W, h / H), dw = W * scale, dh = H * scale;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buffer, (w - dw) / 2, (h - dh) / 2, dw, dh);
  });

  /* Essential animation: it only ever runs after the visitor starts a game. */
  var loop = AJ.loop(canvas, function (dt) {
    s.acc += dt;
    while (s.acc >= TICK && s.mode === 'play') { s.acc -= TICK; tick(); }
    render();
  }, { fps: 60, essential: true, onActive: function (active) {
    if (!active && s.mode === 'play') { s.mode = 'paused'; pauseBtn.setAttribute('aria-pressed', 'true'); setStatus('Paused while off screen. Flap to resume.'); render(); }
  } });

  canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); canvas.focus({ preventScroll: true }); flap(); });
  canvas.addEventListener('keydown', function (e) {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) flap(); }
    else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); togglePause(); }
  });
  document.getElementById('fbFlap').addEventListener('click', flap);
  pauseBtn.addEventListener('click', togglePause);
  document.getElementById('fbReset').addEventListener('click', function () { loop.stop(); reset(); });

  reset();
  AJ.flappy = { state: function () { return { mode: s.mode, score: s.score, y: s.y }; } };
})();
