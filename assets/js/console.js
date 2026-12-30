/* The console: a keyboard-first command palette in a native <dialog>.
   Opens with "/" (or Ctrl/Cmd+K, or the Console button). Tab completes, arrows recall history. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var dialog = document.getElementById('term');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  var log = document.getElementById('termLog'), form = document.getElementById('termForm'), input = document.getElementById('termInput');
  var opener = document.getElementById('termOpen');

  var RESUME = 'assets/Abubaker_Jassim_Resume.pdf';
  var EMAIL = 'a.jassim@mail.utoronto.ca';
  var SECTIONS = { features: 'features', block: 'block', specs: 'specs', applications: 'applications', projects: 'applications', more: 'more', history: 'history', skills: 'support', contact: 'ordering', ordering: 'ordering', top: 'top' };
  var PROJECTS = [
    ['zebra', 'app-zebra', 'Thermal-drift validation, Zebra Technologies'],
    ['city', 'app-city', '15-Minute City (C++ routing)'],
    ['flappy', 'app-flappy', 'Flappy Bird on FPGA (playable)'],
    ['rccar', 'app-rccar', 'Wi-Fi Controlled FPV RC Car'],
    ['retina', 'app-dr', 'Diabetic Retinopathy Neural Network'],
    ['opportune', 'app-opportune', 'Opportune research-funding recommender'],
    ['chat', 'app-conf', 'Multithreaded Text Conferencing System'],
    ['groundtruth', 'more-groundtruth', 'Ground Truth Hackathon, 4th of 125'],
    ['leaddesk', 'more-leaddesk', 'Lead Desk'],
    ['camera', 'more-camera', 'Camera (STM32 + OV7670)'],
    ['bank', 'more-bank', 'Bank Account Simulator (Verilog)'],
    ['libwut', 'more-libwut', 'User-Level Thread Library']
  ];
  var past = [], cursor = 0, greeted = false, restoreFocus = true;

  /* ---------- output helpers ---------- */
  function line(text, cls) { var p = AJ.el('p', cls ? { 'class': cls } : null, text); log.appendChild(p); return p; }
  function kv(key, value) {
    var p = AJ.el('p'); p.appendChild(AJ.el('span', { 'class': 't-k' }, key)); p.appendChild(document.createTextNode(value)); log.appendChild(p); return p;
  }
  function link(label, href, external) {
    var p = AJ.el('p'), attrs = { href: href };
    if (external) { attrs.target = '_blank'; attrs.rel = 'noopener'; }
    p.appendChild(document.createTextNode(label));
    p.appendChild(AJ.el('a', attrs, href.replace(/^mailto:/, '')));
    log.appendChild(p);
  }
  function pad(text, n) { while (text.length < n) text += ' '; return text; }
  /* Close, scroll to a section and move keyboard focus there (not back to the Console button). */
  function jump(id) {
    var t = document.getElementById(id);
    restoreFocus = false; close(); AJ.goTo(id);
    if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
  }

  /* ---------- commands ---------- */
  var COMMANDS = {
    help: { hint: 'list commands', run: function () {
      Object.keys(COMMANDS).forEach(function (name) { if (!COMMANDS[name].hidden) kv(pad(name, 10), COMMANDS[name].hint); });
      line('One more command is not listed. It is two letters long and belongs on an oscilloscope.');
    } },
    projects: { hint: 'list projects; "open <name|number>" jumps to one', run: function () {
      PROJECTS.forEach(function (p, i) { kv(pad(String(i + 1), 3) + pad(p[0], 13), p[2]); });
      line('Type "open 3" or "open flappy".');
    } },
    open: { hint: 'open <name|number>: jump to a project', run: function (arg) {
      var n = parseInt(arg, 10);
      var hit = PROJECTS.filter(function (p, i) { return (n === i + 1) || (arg && p[0].indexOf(arg.toLowerCase()) === 0); })[0];
      if (!hit) return line('open: no project matches "' + arg + '". Try "projects".', 't-err');
      line('Opening ' + hit[2] + '.'); jump(hit[1]);
    } },
    'goto': { hint: 'goto <features|block|specs|applications|history|skills|contact>', run: function (arg) {
      var id = SECTIONS[(arg || '').toLowerCase()];
      if (!id) return line('goto: unknown section "' + arg + '".', 't-err');
      jump(id);
    } },
    skills: { hint: 'print the skills table', run: function () {
      document.querySelectorAll('#support .spec--kv:first-of-type tbody tr').forEach(function (tr) {
        kv(pad(tr.querySelector('th').textContent, 20), tr.querySelector('td').textContent);
      });
    } },
    resume: { hint: 'open the one-page resume (PDF)', run: function () {
      link('Resume: ', RESUME, true);
      window.open(RESUME, '_blank', 'noopener');
    } },
    contact: { hint: 'how to reach me', run: function () {
      link('Email:    ', 'mailto:' + EMAIL);
      link('LinkedIn: ', 'https://www.linkedin.com/in/abubaker-jassim/', true);
      link('GitHub:   ', 'https://github.com/AbubakerJassim', true);
      line('Available May 2027. Authorized to work in Canada. Open to relocation.');
    } },
    theme: { hint: 'theme [light|dark]: switch the look', run: function (arg) {
      if (arg === 'light' || arg === 'dark') AJ.setTheme(arg, true); else AJ.toggleTheme();
      line('Theme: ' + (AJ.getTheme() === 'dark' ? 'lab at night.' : 'printed datasheet.'));
    } },
    whoami: { hint: 'who is this page about', run: function () {
      line('guest, reading the datasheet for AJ-2027.');
      line('Abubaker Jassim: final-year Computer Engineering, University of Toronto, minor in AI Engineering.');
    } },
    clear: { hint: 'clear the screen', run: function () { log.textContent = ''; } },
    exit: { hint: 'close the console', run: function () { close(); } },
    xy: { hidden: true, run: function () {
      AJ.scope.setMode('xy');
      line('XY mode engaged: the scope at the top is now drawing Lissajous figures.');
      line('Move the pointer to change the frequency ratio. Type "yt" to go back.');
      jump('top');
    } },
    yt: { hidden: true, run: function () { AJ.scope.setMode('yt'); line('Back to time-base mode.'); } },
    sudo: { hidden: true, run: function () { line('guest is not in the sudoers file. This incident will be reported to ' + EMAIL + '.', 't-err'); } }
  };
  var ALIASES = { ls: 'projects', '?': 'help', cv: 'resume', email: 'contact', quit: 'exit', cd: 'goto' };

  function execute(raw) {
    var text = raw.trim();
    if (!text) return;
    line(text, 't-cmd');
    past.push(text); cursor = past.length;
    var parts = text.split(/\s+/), name = parts[0].toLowerCase().replace(/^\//, ''), arg = parts.slice(1).join(' ');
    name = ALIASES[name] || name;
    if (COMMANDS[name]) COMMANDS[name].run(arg);
    else {
      var near = Object.keys(COMMANDS).filter(function (c) { return !COMMANDS[c].hidden && c[0] === name[0]; })[0];
      line('command not found: ' + name + (near ? '. Did you mean "' + near + '"?' : '. Try "help".'), 't-err');
    }
    log.scrollTop = log.scrollHeight;
  }

  function complete() {
    var value = input.value.toLowerCase(), parts = value.split(/\s+/);
    var pool = parts.length > 1
      ? (parts[0] === 'open' ? PROJECTS.map(function (p) { return p[0]; }) : parts[0] === 'goto' ? Object.keys(SECTIONS) : parts[0] === 'theme' ? ['light', 'dark'] : [])
      : Object.keys(COMMANDS).filter(function (c) { return !COMMANDS[c].hidden; });
    var stem = parts[parts.length - 1];
    var hits = pool.filter(function (c) { return c.indexOf(stem) === 0; });
    if (hits.length === 1) { parts[parts.length - 1] = hits[0]; input.value = parts.join(' ') + (parts.length === 1 && /^(open|goto|theme)$/.test(hits[0]) ? ' ' : ''); }
    else if (hits.length > 1) { line(hits.join('   ')); log.scrollTop = log.scrollHeight; }
  }

  /* ---------- open / close ---------- */
  function open() {
    if (dialog.open) return;
    dialog.showModal();
    if (!greeted) {
      greeted = true;
      line('AJ-2027 serial console. Type "help", or pick a command below.');
    }
    input.focus();
  }
  function close() { if (dialog.open) dialog.close(); }

  opener.addEventListener('click', open);
  document.getElementById('termClose').addEventListener('click', close);
  dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });   // click on the backdrop
  dialog.addEventListener('close', function () {
    // hand focus back to the opener, unless a command (or the visitor) has already moved it elsewhere
    var active = document.activeElement;
    if (restoreFocus && (!active || active === document.body || dialog.contains(active))) opener.focus({ preventScroll: true });
    restoreFocus = true;
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value; input.value = ''; execute(v); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Tab' && input.value) { e.preventDefault(); complete(); }
    else if (e.key === 'ArrowUp' && past.length) { e.preventDefault(); cursor = Math.max(0, cursor - 1); input.value = past[cursor]; }
    else if (e.key === 'ArrowDown' && past.length) { e.preventDefault(); cursor = Math.min(past.length, cursor + 1); input.value = past[cursor] || ''; }
  });
  dialog.querySelectorAll('[data-cmd]').forEach(function (btn) {
    btn.addEventListener('click', function () { execute(btn.getAttribute('data-cmd')); if (dialog.open) input.focus(); });
  });

  /* "/" opens the console unless the visitor is typing or driving a figure with the keyboard. */
  document.addEventListener('keydown', function (e) {
    var t = e.target, typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.getAttribute('role') === 'application';
    if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault(); open();
    }
  });

  AJ.console = { open: open, close: close, run: execute };
})();
