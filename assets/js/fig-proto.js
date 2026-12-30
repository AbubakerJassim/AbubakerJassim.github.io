/* Figure 6-7: a small simulator of the conferencing protocol's control packets.
   Two clients and a server; each command sends a typed packet and the server answers
   with an ACK or NAK depending on its state. Drawn as a sequence diagram at 1:1 scale. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var host = document.getElementById('protoDiagram');
  var log = document.getElementById('protoLog');
  if (!host) return;
  var S = AJ.svgEl;
  var ROWS = 7, ROW_H = 30, TOP = 58;
  var LANES = { alice: 0.14, server: 0.5, bob: 0.86 };

  var who = 'alice', msgs = [], fresh = 0, width = 0;
  var st;
  function resetState() {
    st = { alice: { online: false, inSession: false }, bob: { online: false, inSession: false }, session: false };
    msgs = []; fresh = 0; log.textContent = '';
  }

  function send(from, to, label, kind, note) {
    msgs.push({ from: from, to: to, label: label, kind: kind });
    fresh++;
    var line = AJ.el('p');
    line.appendChild(AJ.el('b', null, from + ' -> ' + to + ': ' + label));
    if (note) line.appendChild(document.createTextNode('  ' + note));
    log.appendChild(line);
  }
  function say(text) { log.appendChild(AJ.el('p', null, text)); }

  var ACTIONS = {
    login: function (u) {
      send(u, 'server', 'LOGIN', 'req');
      if (st[u].online) send('server', u, 'LO_NAK', 'nak', 'already logged in');
      else { st[u].online = true; send('server', u, 'LO_ACK', 'ack', 'login accepted'); }
    },
    badlogin: function (u) {
      send(u, 'server', 'LOGIN', 'req', 'wrong password');
      send('server', u, 'LO_NAK', 'nak', 'login refused');
    },
    create: function (u) {
      send(u, 'server', 'NEW_SESS lab', 'req');
      st.session = true; st[u].inSession = true;
      send('server', u, 'NS_ACK', 'ack', 'session created and joined');
    },
    join: function (u) {
      send(u, 'server', 'JOIN lab', 'req');
      if (st.session) { st[u].inSession = true; send('server', u, 'JN_ACK lab', 'ack', 'joined'); }
      else send('server', u, 'JN_NAK lab', 'nak', 'no such session');
    },
    msg: function (u) {
      var other = u === 'alice' ? 'bob' : 'alice';
      send(u, 'server', 'MESSAGE', 'req', '"hello"');
      if (st[other].inSession) send('server', other, 'MESSAGE', 'ack', 'multicast to the session');
      else say('server: no other members in the session, nothing to multicast.');
    },
    list: function (u) {
      send(u, 'server', 'QUERY', 'req');
      var online = ['alice', 'bob'].filter(function (n) { return st[n].online; }).join(', ');
      send('server', u, 'QU_ACK', 'ack', 'users: ' + online + '; sessions: ' + (st.session ? 'lab' : 'none'));
    },
    leave: function (u) {
      st[u].inSession = false;
      send(u, 'server', 'LEAVE_SESS', 'req', 'no reply defined for this packet');
      if (!st.alice.inSession && !st.bob.inSession) { st.session = false; say('server: session lab is empty and is closed.'); }
    }
  };
  /* Which commands make sense for the acting client right now. */
  function allowed(action) {
    var u = st[who];
    if (action === 'reset') return true;
    if (action === 'login' || action === 'badlogin') return !u.online;
    if (action === 'create') return u.online && !u.inSession && !st.session;
    if (action === 'join') return u.online && !u.inSession;
    if (action === 'msg' || action === 'leave') return u.inSession;
    return u.online;                                        // list
  }

  function stateText(name) {
    if (name === 'server') return st.session ? 'session: lab' : 'no sessions';
    return st[name].inSession ? 'in session lab' : st[name].online ? 'logged in' : 'offline';
  }

  function build() {
    if (width < 50) return;
    var W = Math.floor(width), H = TOP + ROWS * ROW_H + 8;
    var svg = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'aria-hidden': 'true' });
    Object.keys(LANES).forEach(function (name) {
      var x = Math.round(LANES[name] * W);
      svg.appendChild(S('line', { 'class': 'pd-life', x1: x, y1: 30, x2: x, y2: H - 4 }));
      var head = S('g', { 'class': 'pd-head' });
      head.appendChild(S('rect', { x: x - 32, y: 6, width: 64, height: 22 }));
      head.appendChild(S('text', { x: x, y: 21, 'text-anchor': 'middle' }, name));
      svg.appendChild(head);
      svg.appendChild(S('text', { 'class': 'pd-state', x: x, y: 42, 'text-anchor': name === 'alice' ? 'start' : name === 'bob' ? 'end' : 'middle',
        dx: name === 'alice' ? -32 : name === 'bob' ? 32 : 0 }, stateText(name)));
    });
    var visible = msgs.slice(-ROWS), firstFresh = visible.length - Math.min(fresh, visible.length);
    if (!visible.length) {
      svg.appendChild(S('text', { 'class': 'pd-empty', x: W / 2, y: TOP + 40, 'text-anchor': 'middle' }, 'Start with /login.'));
    }
    visible.forEach(function (m, i) {
      var x1 = LANES[m.from] * W, x2 = LANES[m.to] * W, y = TOP + i * ROW_H + 18, dir = x2 > x1 ? 1 : -1;
      var g = S('g', { 'class': 'pd-msg pd-msg--' + m.kind + (i >= firstFresh ? ' is-new' : '') });
      g.style.setProperty('--len', Math.abs(x2 - x1).toFixed(0));
      g.style.setProperty('--d', ((i - firstFresh) * 0.5).toFixed(1) + 's');
      g.appendChild(S('line', { x1: x1, y1: y, x2: x2 - dir * 7, y2: y }));
      g.appendChild(S('polygon', { points: [x2, y, x2 - dir * 9, y - 4.5, x2 - dir * 9, y + 4.5].join(' ') }));
      g.appendChild(S('text', { x: (x1 + x2) / 2, y: y - 6, 'text-anchor': 'middle' }, m.label));
      svg.appendChild(g);
    });
    host.textContent = '';
    host.appendChild(svg);
    fresh = 0;
  }

  function syncButtons() {
    document.querySelectorAll('[data-proto]').forEach(function (btn) { btn.disabled = !allowed(btn.getAttribute('data-proto')); });
    document.querySelectorAll('[data-proto-who]').forEach(function (btn) { btn.setAttribute('aria-pressed', String(btn.getAttribute('data-proto-who') === who)); });
  }

  document.querySelectorAll('[data-proto]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var action = btn.getAttribute('data-proto');
      if (action === 'reset') resetState(); else if (allowed(action)) ACTIONS[action](who);
      build(); syncButtons();
      log.scrollTop = log.scrollHeight;
      // a command button may have just become disabled; keep keyboard focus inside the figure
      if (btn.disabled) { var next = document.querySelector('[data-proto]:not(:disabled)'); if (next) next.focus(); }
    });
  });
  document.querySelectorAll('[data-proto-who]').forEach(function (btn) {
    btn.addEventListener('click', function () { who = btn.getAttribute('data-proto-who'); syncButtons(); });
  });

  new ResizeObserver(function (entries) {
    var w = entries[0].contentRect.width;
    if (Math.abs(w - width) < 1) return;
    width = w; build();
  }).observe(host);

  resetState();
  syncButtons();

  /* Opening exchange, played once when the figure is first seen, so the diagram is not empty. */
  var intro = new IntersectionObserver(function (entries) {
    if (!entries[0].isIntersecting) return;
    intro.disconnect();
    if (msgs.length) return;
    ACTIONS.login('alice'); ACTIONS.create('alice');
    build(); syncButtons();
  }, { threshold: 0.5 });
  intro.observe(host);
  AJ.proto = { state: function () { return { st: JSON.parse(JSON.stringify(st)), count: msgs.length, last: msgs.length ? msgs[msgs.length - 1].label : null }; } };
})();
