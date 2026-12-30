/* Figure 6-2: Dijkstra on a synthetic street grid. With turn penalties on, the search runs over
   (intersection, heading) states, the way a turn-aware router must, and each turn costs time. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var canvas = document.getElementById('djCanvas');
  if (!canvas) return;

  var COLS = 14, ROWS = 9, N = COLS * ROWS;
  var TURN_COST = 12, UTURN_COST = 30;            // seconds
  var DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];     // headings: E, S, W, N
  var status = document.getElementById('djStatus');
  var turnsBox = document.getElementById('djTurns');

  var g = null;                                   // current graph
  // Default map and endpoints are chosen so that the turn-penalty toggle visibly changes the route.
  var DEFAULT_START = 6 * COLS + 2, DEFAULT_END = 3 * COLS + 11;
  var s = { seed: 31, start: DEFAULT_START, end: DEFAULT_END, cursor: DEFAULT_START, result: null, revealed: 0, autoRan: false };

  /* ---------- graph ---------- */
  function makeGraph(seed) {
    var rand = AJ.rng(seed), nodes = [], adj = [], edges = [];
    var fastRows = [1 + Math.floor(rand() * 3), 5 + Math.floor(rand() * 3)];
    var fastCols = [2 + Math.floor(rand() * 3), 8 + Math.floor(rand() * 4)];
    for (var i = 0; i < N; i++) {
      nodes.push({ c: i % COLS, r: Math.floor(i / COLS), jx: (rand() - 0.5) * 0.3, jy: (rand() - 0.5) * 0.3 });
      adj.push([]);
    }
    var parent = nodes.map(function (_, k) { return k; });
    function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
    function add(a, b, dir, fast, cost) {
      adj[a].push({ to: b, dir: dir, cost: cost });
      adj[b].push({ to: a, dir: (dir + 2) % 4, cost: cost });
      edges.push({ a: a, b: b, fast: fast });
      parent[find(a)] = find(b);
    }
    var dropped = [];
    for (var n = 0; n < N; n++) {
      var c = n % COLS, r = Math.floor(n / COLS);
      [[1, 0, 0], [0, 1, 1]].forEach(function (d) {
        if (c + d[0] >= COLS || r + d[1] >= ROWS) return;
        var m = n + d[0] + d[1] * COLS;
        var fast = d[2] === 0 ? fastRows.indexOf(r) !== -1 : fastCols.indexOf(c) !== -1;
        var cost = fast ? 5 : 9 + Math.floor(rand() * 6);
        if (!fast && rand() < 0.16) dropped.push([n, m, d[2], cost]); else add(n, m, d[2], fast, cost);
      });
    }
    // put back any dropped street that is needed to keep the city connected
    dropped.forEach(function (e) { if (find(e[0]) !== find(e[1])) add(e[0], e[1], e[2], false, e[3]); });
    return { nodes: nodes, adj: adj, edges: edges };
  }

  /* ---------- search ---------- */
  /* State = node * 5 + (heading + 1); heading -1 means "just started". Without penalties every
     state of a node collapses to heading -1, which makes this plain node-based Dijkstra. */
  function search(start, end, penalties) {
    var dist = new Float64Array(N * 5).fill(Infinity), prev = new Int32Array(N * 5).fill(-1);
    var done = new Uint8Array(N * 5), seen = new Uint8Array(N), order = [];
    dist[start * 5] = 0;
    var goal = -1;
    for (;;) {
      var u = -1, best = Infinity;
      for (var k = 0; k < N * 5; k++) if (!done[k] && dist[k] < best) { best = dist[k]; u = k; }
      if (u === -1) break;
      done[u] = 1;
      var node = Math.floor(u / 5), heading = u % 5 - 1;
      if (!seen[node]) { seen[node] = 1; order.push(node); }
      if (node === end) { goal = u; break; }
      g.adj[node].forEach(function (e) {
        var extra = 0;
        if (penalties && heading !== -1 && e.dir !== heading) extra = e.dir === (heading + 2) % 4 ? UTURN_COST : TURN_COST;
        var v = e.to * 5 + (penalties ? e.dir + 1 : 0);
        if (dist[u] + e.cost + extra < dist[v]) { dist[v] = dist[u] + e.cost + extra; prev[v] = u; }
      });
    }
    if (goal === -1) return null;
    var path = [];
    for (var at = goal; at !== -1; at = prev[at]) path.unshift(Math.floor(at / 5));
    var turns = 0;
    for (var i = 2; i < path.length; i++) {
      if (path[i] - path[i - 1] !== path[i - 1] - path[i - 2]) turns++;
    }
    return { order: order, path: path, time: dist[goal], turns: turns };
  }

  function fmt(sec) { var m = Math.floor(sec / 60), r = Math.round(sec % 60); return (m ? m + ' min ' : '') + r + ' s'; }

  /* ---------- drawing ---------- */
  function pos(i, w, h) {
    var n = g.nodes[i];
    return [(n.c + 0.5 + n.jx) / COLS * w, (n.r + 0.5 + n.jy) / ROWS * h];
  }
  function draw(ctx, w, h) {
    var p = AJ.palette(), i, a, b;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = p.screen; ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    [false, true].forEach(function (fast) {
      ctx.strokeStyle = fast ? p.ink2 : p.gridStrong; ctx.lineWidth = fast ? 3.5 : 1.5;
      ctx.beginPath();
      g.edges.forEach(function (e) {
        if (e.fast !== fast) return;
        a = pos(e.a, w, h); b = pos(e.b, w, h);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      });
      ctx.stroke();
    });

    var res = s.result, shown = res ? Math.min(s.revealed, res.order.length) : 0;
    for (i = 0; i < shown; i++) {
      a = pos(res.order[i], w, h);
      var fresh = shown - i <= 5 && shown < res.order.length;
      ctx.globalAlpha = fresh ? 1 : 0.3 + 0.5 * (i / res.order.length);
      ctx.fillStyle = p.trace1;
      ctx.beginPath(); ctx.arc(a[0], a[1], fresh ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (res && shown >= res.order.length) {
      [[p.screen, 9], [p.trace1, 4.5]].forEach(function (style) {
        ctx.strokeStyle = style[0]; ctx.lineWidth = style[1];
        ctx.beginPath();
        res.path.forEach(function (n, k) { a = pos(n, w, h); if (k) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]); });
        ctx.stroke();
      });
    }

    function marker(node, letter, square) {
      if (node == null) return;
      a = pos(node, w, h);
      ctx.fillStyle = p.ink; ctx.strokeStyle = p.screen; ctx.lineWidth = 2;
      ctx.beginPath();
      if (square) ctx.rect(a[0] - 8.5, a[1] - 8.5, 17, 17); else ctx.arc(a[0], a[1], 9.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.screen; ctx.font = '600 11px ' + p.mono; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(letter, a[0], a[1] + 0.5);
    }
    marker(s.start, 'S', false);
    marker(s.end, 'E', true);

    if (document.activeElement === canvas) {
      a = pos(s.cursor, w, h);
      ctx.strokeStyle = p.ink; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(a[0], a[1], 14, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  var view = AJ.fitCanvas(canvas, draw);
  var loop = AJ.loop(canvas, function (dt) {
    if (!s.result) { loop.stop(); return; }
    s.revealed += Math.max(1, dt * 70);
    view.redraw();
    if (s.revealed >= s.result.order.length) { loop.stop(); announce(); }
  }, { fps: 60 });

  function announce() {
    var res = s.result, on = turnsBox.checked;
    var other = search(s.start, s.end, !on);
    status.textContent = 'Route found: ' + fmt(res.time) + ', ' + res.turns + (res.turns === 1 ? ' turn, ' : ' turns, ') +
      res.order.length + ' of ' + N + ' intersections settled. Turn penalties ' + (on ? 'on' : 'off') + '; with them ' +
      (on ? 'off' : 'on') + ' the route would have ' + other.turns + (other.turns === 1 ? ' turn.' : ' turns.');
  }

  function run(instant) {
    if (s.start == null || s.end == null) { status.textContent = 'Set a start and an end first.'; return; }
    s.result = search(s.start, s.end, turnsBox.checked);
    if (!s.result) { status.textContent = 'No route between those intersections.'; view.redraw(); return; }
    if (instant || AJ.reduced()) { s.revealed = s.result.order.length; view.redraw(); announce(); }
    else { s.revealed = 0; status.textContent = 'Searching outward from the start...'; loop.start(); }
  }
  function stepOnce() {
    if (!s.result || s.revealed >= s.result.order.length) {
      if (s.start == null || s.end == null) { status.textContent = 'Set a start and an end first.'; return; }
      s.result = search(s.start, s.end, turnsBox.checked); s.revealed = 0;
    }
    loop.stop();
    s.revealed = Math.floor(s.revealed) + 1;
    view.redraw();
    if (s.revealed >= s.result.order.length) announce();
    else status.textContent = 'Step ' + s.revealed + ': settled the closest unsettled intersection. ' + (s.result.order.length - s.revealed) + ' to go before the end is reached.';
  }

  /* Clicks alternate: first sets a new start, second sets the end and runs. */
  function place(node) {
    if (s.end != null && s.start != null) {
      s.start = node; s.end = null; s.result = null; loop.stop();
      status.textContent = 'Start set. Now choose the end.';
      view.redraw();
    } else if (s.start == null) {
      s.start = node; status.textContent = 'Start set. Now choose the end.'; view.redraw();
    } else if (node !== s.start) {
      s.end = node; run(false);
    }
  }
  function nearest(clientX, clientY) {
    var rect = canvas.getBoundingClientRect(), bestD = Infinity, bestI = 0;
    for (var i = 0; i < N; i++) {
      var q = pos(i, rect.width, rect.height);
      var d = Math.pow(q[0] - (clientX - rect.left), 2) + Math.pow(q[1] - (clientY - rect.top), 2);
      if (d < bestD) { bestD = d; bestI = i; }
    }
    return bestI;
  }
  canvas.addEventListener('click', function (e) { s.cursor = nearest(e.clientX, e.clientY); place(s.cursor); });
  canvas.addEventListener('keydown', function (e) {
    var c = s.cursor % COLS, r = Math.floor(s.cursor / COLS), handled = true;
    if (e.key === 'ArrowRight') c = Math.min(COLS - 1, c + 1);
    else if (e.key === 'ArrowLeft') c = Math.max(0, c - 1);
    else if (e.key === 'ArrowDown') r = Math.min(ROWS - 1, r + 1);
    else if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
    else if (e.key === 's' || e.key === 'S') { s.start = s.cursor; s.result = null; if (s.end === s.start) s.end = null; status.textContent = 'Start set at column ' + (c + 1) + ', row ' + (r + 1) + '.'; }
    else if (e.key === 'e' || e.key === 'E') { if (s.cursor !== s.start) { s.end = s.cursor; run(false); } }
    else if (e.key === 'Enter' || e.key === ' ') { if (s.cursor === s.end) run(false); else place(s.cursor); }
    else handled = false;
    if (handled) { e.preventDefault(); s.cursor = r * COLS + c; view.redraw(); }
  });
  canvas.addEventListener('focus', view.redraw);
  canvas.addEventListener('blur', view.redraw);

  document.getElementById('djRun').addEventListener('click', function () { run(false); });
  document.getElementById('djStep').addEventListener('click', stepOnce);
  document.getElementById('djNew').addEventListener('click', function () {
    s.seed += 1; g = makeGraph(s.seed); loop.stop();
    if (s.end == null) s.end = DEFAULT_END;
    run(false);
  });
  turnsBox.addEventListener('change', function () { if (s.start != null && s.end != null) run(true); });

  g = makeGraph(s.seed);
  AJ.onTheme(view.redraw);
  status.textContent = 'Start (S) and end (E) are preset. Press Run, or click any intersection to choose your own.';

  /* Run once, the first time the figure scrolls into view. */
  var once = new IntersectionObserver(function (entries) {
    if (!entries[0].isIntersecting || s.autoRan) return;
    s.autoRan = true; once.disconnect();
    if (!s.result) run(false);
  }, { threshold: 0.6 });
  once.observe(canvas);

  AJ.dijkstra = { state: function () { return { start: s.start, end: s.end, done: !!s.result && s.revealed >= s.result.order.length, turns: s.result ? s.result.turns : null, time: s.result ? s.result.time : null }; } };
})();
