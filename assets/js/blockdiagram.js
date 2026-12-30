/* Figure 4-1: functional block diagram. An SVG is generated at 1:1 pixel scale for the
   current width (five columns when wide, stacked when narrow) so text never shrinks.
   Blocks are toggle buttons; designs are links to their sections. */
(function () {
  'use strict';
  var AJ = window.AJ;
  var host = document.getElementById('bdSvg');
  var wrap = document.getElementById('bd');
  var readout = document.getElementById('bdReadout');
  if (!host) return;
  var S = AJ.svgEl;

  var BLOCKS = [
    { id: 'val', title: 'Validation & test', lines: ['Scope, multimeter', 'AC/DC supplies', 'LTspice, Multisim'],
      skills: ['Oscilloscope', 'Multimeter', 'AC/DC supplies', 'LTspice', 'Multisim'] },
    { id: 'fw', title: 'Firmware & FPGA', lines: ['C, Verilog, Nios II', 'STM32, ESP32, DE1-SoC', 'UART I2C PWM ADC DMA'],
      skills: ['C', 'Verilog', 'Assembly (Nios II)', 'STM32', 'ESP32/ESP8266', 'FPGA (DE1-SoC)', 'UART', 'I2C/SCCB', 'PWM', 'ADC', 'DMA', 'Interrupts', 'STM32CubeMX', 'Quartus Prime', 'ModelSim'] },
    { id: 'sys', title: 'Systems C/C++', lines: ['C, C++, Linux/UNIX', 'Pthreads, TCP sockets', 'gdb, Valgrind'],
      skills: ['C', 'C++', 'Linux/UNIX', 'Pthreads', 'TCP sockets', 'gdb', 'Valgrind', 'Git'] },
    { id: 'ml', title: 'ML & data', lines: ['Python, PyTorch', 'scikit-learn, NumPy', 'SciPy, Pandas'],
      skills: ['Python', 'PyTorch', 'scikit-learn', 'NumPy', 'SciPy', 'Pandas', 'Matplotlib', 'OpenAI API', 'Gemma (Google GenAI API)'] },
    { id: 'web', title: 'Full-stack', lines: ['FastAPI, React', 'TypeScript, SQL', 'Playwright, Streamlit'],
      skills: ['FastAPI', 'React', 'TypeScript', 'SQL', 'REST APIs', 'SQLModel', 'SQLite', 'Playwright', 'Streamlit', 'BeautifulSoup'] }
  ];
  var ITEMS = [
    { id: 'zebra', label: 'Zebra validation', full: 'Thermal-drift validation, Zebra Technologies', href: '#app-zebra', on: ['val'] },
    { id: 'pmu', label: 'PMU internship', full: 'Electrical Engineering Intern, Prince Mohammad Bin Fahd University', href: '#history', on: ['val'] },
    { id: 'rccar', label: 'Wi-Fi FPV RC car', full: 'Wi-Fi Controlled FPV RC Car', href: '#app-rccar', on: ['fw'] },
    { id: 'flappy', label: 'Flappy Bird FPGA', full: 'Flappy Bird on FPGA', href: '#app-flappy', on: ['fw'] },
    { id: 'camera', label: 'STM32 camera', full: 'Camera (STM32 + OV7670)', href: '#more-camera', on: ['fw'] },
    { id: 'bank', label: 'Bank simulator', full: 'Bank Account Simulator', href: '#more-bank', on: ['fw'] },
    { id: 'city', label: '15-Minute City', full: '15-Minute City', href: '#app-city', on: ['sys'] },
    { id: 'conf', label: 'Text conferencing', full: 'Multithreaded Text Conferencing System', href: '#app-conf', on: ['sys'] },
    { id: 'libwut', label: 'Thread library', full: 'User-Level Thread Library (libwut)', href: '#more-libwut', on: ['sys'] },
    { id: 'dr', label: 'Retinopathy model', full: 'Diabetic Retinopathy Neural Network', href: '#app-dr', on: ['ml'] },
    { id: 'gt', label: 'Ground Truth', full: 'Ground Truth Hackathon', href: '#more-groundtruth', on: ['ml'] },
    { id: 'opp', label: 'Opportune', full: 'Opportune: Research Opportunity Recommendation System', href: '#app-opportune', on: ['web', 'ml'] },
    { id: 'lead', label: 'Lead Desk', full: 'Lead Desk', href: '#more-leaddesk', on: ['web', 'ml'] }
  ];
  var BUS_LABEL = 'SHARED TOOLING: GIT / GITLAB / LINUX / DOCKER / AWS / JIRA / CONFLUENCE';

  var sticky = null;      // block or item id pinned by click / keyboard
  var hover = null;       // transient hover / focus
  var nodes = {};         // id -> svg element
  var nets = [];          // { el, block, item }
  var lastWidth = 0;

  function itemsOf(blockId) { return ITEMS.filter(function (it) { return it.on.indexOf(blockId) !== -1; }); }
  function byId(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }

  function blockNode(b, x, y, w, h, index) {
    var g = S('g', { 'class': 'bd-block', tabindex: '0', role: 'button', 'aria-pressed': 'false', 'data-id': b.id,
      'aria-label': b.title + '. ' + itemsOf(b.id).length + ' related designs. Press to pin.' });
    g.appendChild(S('rect', { x: x, y: y, width: w, height: h }));
    g.appendChild(S('text', { x: x + 12, y: y + 17, 'class': 'bd-n' }, 'B' + (index + 1)));
    g.appendChild(S('text', { x: x + 12, y: y + 36, 'class': 'bd-t' }, b.title));
    b.lines.forEach(function (line, i) { g.appendChild(S('text', { x: x + 12, y: y + 53 + i * 14, 'class': 'bd-s' }, line)); });
    nodes[b.id] = g;
    return g;
  }
  function termNode(it, x, y, w) {
    var a = S('a', { 'class': 'bd-term', href: it.href, 'data-id': it.id, 'aria-label': it.full + '. Go to section.' });
    a.appendChild(S('rect', { x: x, y: y, width: w, height: 26 }));
    a.appendChild(S('circle', { cx: x, cy: y + 13, r: 3.5 }));
    a.appendChild(S('text', { x: x + 11, y: y + 17 }, it.label));
    nodes[it.id] = a;
    return a;
  }
  function net(svg, d, blockId, itemId, secondary) {
    var p = S('path', { d: d, 'class': 'bd-net' + (secondary ? ' bd-net--2' : '') });
    svg.appendChild(p);
    nets.push({ el: p, block: blockId, item: itemId });
  }

  function build(width) {
    nodes = {}; nets = [];
    var wide = width >= 940;
    var svg, W = Math.floor(width), H;
    var netLayer = S('g'), topLayer = S('g');

    if (wide) {
      var gap = 26, bw = (W - gap * 4) / 5, bh = 100, by = 42, busY = 22, ty = by + bh + 26;
      H = ty + 4 * 36 + 6;
      svg = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'group', 'aria-label': 'Functional block diagram' });
      svg.appendChild(S('path', { 'class': 'bd-bus', d: 'M0 ' + busY + 'H' + W }));
      svg.appendChild(netLayer); svg.appendChild(topLayer);
      BLOCKS.forEach(function (b, i) {
        var bx = i * (bw + gap);
        svg.insertBefore(S('path', { 'class': 'bd-bus', d: 'M' + (bx + bw / 2) + ' ' + busY + 'V' + by }), netLayer);
        if (i < 4) {
          var ax = bx + bw, ay = by + bh / 2;
          svg.insertBefore(S('path', { 'class': 'bd-bus', d: 'M' + ax + ' ' + ay + 'H' + (ax + gap - 6) }), netLayer);
          svg.insertBefore(S('path', { 'class': 'bd-arrow', d: 'M' + (ax + gap) + ' ' + ay + 'l-8 -4.5v9z' }), netLayer);
        }
        topLayer.appendChild(blockNode(b, bx, by, bw, bh, i));
        ITEMS.filter(function (it) { return it.on[0] === b.id; }).forEach(function (it, row) {
          var y = ty + row * 36;
          net(netLayer, 'M' + (bx + 16) + ' ' + (by + bh) + 'V' + (y + 13) + 'H' + (bx + 32), b.id, it.id, false);
          topLayer.appendChild(termNode(it, bx + 32, y, bw - 32));
          // secondary (dashed) nets run down the gap to the left of the column
          it.on.slice(1).forEach(function (otherId) {
            var j = BLOCKS.indexOf(byId(BLOCKS, otherId));
            var ox = j * (bw + gap) + bw - 14, channel = j * (bw + gap) + bw + gap / 2;
            net(netLayer, 'M' + ox + ' ' + (by + bh) + 'V' + (by + bh + 12) + 'H' + channel + 'V' + (y + 20) + 'H' + (bx + 32), otherId, it.id, true);
          });
        });
      });
      var label = S('text', { x: 0, y: 12, 'class': 'bd-buslabel' }, BUS_LABEL);
      svg.insertBefore(label, netLayer);
    } else {
      var perRow = Math.max(1, Math.floor((W - 26) / 168));
      var tw = (W - 26 - (perRow - 1) * 8) / perRow, y0 = 0, bhN = 96;
      svg = S('svg', { role: 'group', 'aria-label': 'Functional block diagram' });
      svg.appendChild(netLayer); svg.appendChild(topLayer);
      BLOCKS.forEach(function (b, i) {
        topLayer.appendChild(blockNode({ id: b.id, title: b.title, lines: b.lines.slice(0, 3) }, 0, y0, W, bhN, i));
        var own = ITEMS.filter(function (it) { return it.on.indexOf(b.id) !== -1; });
        var yy = y0 + bhN + 10;
        own.forEach(function (it, k) {
          var col = k % perRow, row = Math.floor(k / perRow);
          var x = 26 + col * (tw + 8), y = yy + row * 34;
          var primary = it.on[0] === b.id;
          if (primary) {
            net(netLayer, 'M10 ' + (y0 + bhN) + 'V' + (y + 13) + 'H' + x, b.id, it.id, false);
            topLayer.appendChild(termNode(it, x, y, tw));
          } else {
            // a design that also uses this block: draw a dashed stub to a compact reference tag
            net(netLayer, 'M10 ' + (y0 + bhN) + 'V' + (y + 13) + 'H' + x, b.id, it.id, true);
            var ref = S('text', { x: x + 6, y: y + 17, 'class': 'bd-buslabel' }, 'also: ' + it.label);
            topLayer.appendChild(ref);
          }
        });
        y0 = yy + Math.ceil(own.length / perRow) * 34 + 12;
      });
      H = y0 - 8;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('width', W); svg.setAttribute('height', H);
    }

    host.textContent = '';
    host.appendChild(svg);
    host.style.minHeight = H + 'px';
    paint();
  }

  /* Which ids are highlighted for a given selection (block -> its designs; design -> its blocks). */
  function related(id) {
    var block = byId(BLOCKS, id);
    if (block) return { on: [id].concat(itemsOf(id).map(function (it) { return it.id; })), lit: [] };
    var item = byId(ITEMS, id);
    return item ? { on: [id], lit: item.on } : { on: [], lit: [] };
  }

  function paint() {
    var current = hover || sticky;
    var rel = current ? related(current) : { on: [], lit: [] };
    wrap.classList.toggle('has-sel', !!current);
    Object.keys(nodes).forEach(function (id) {
      nodes[id].classList.toggle('is-on', rel.on.indexOf(id) !== -1);
      nodes[id].classList.toggle('is-lit', rel.lit.indexOf(id) !== -1);
      if (nodes[id].getAttribute('role') === 'button') nodes[id].setAttribute('aria-pressed', String(sticky === id));
    });
    nets.forEach(function (n) {
      var on = current && ((current === n.block && rel.on.indexOf(n.item) !== -1) || current === n.item);
      n.el.classList.toggle('is-on', !!on);
    });
    renderReadout(current);
  }

  var shown;
  function renderReadout(id) {
    if (shown === id) return;
    shown = id;
    readout.textContent = '';
    var block = byId(BLOCKS, id), item = byId(ITEMS, id);
    if (block) {
      readout.appendChild(AJ.el('h3', null, block.title));
      var chips = AJ.el('ul', { 'class': 'chips' });
      block.skills.forEach(function (sk) { chips.appendChild(AJ.el('li', null, sk)); });
      readout.appendChild(chips);
      var p = AJ.el('p', null, 'Used in: ');
      itemsOf(block.id).forEach(function (it, i) {
        if (i) p.appendChild(document.createTextNode(', '));
        p.appendChild(AJ.el('a', { href: it.href }, it.full));
      });
      readout.appendChild(p);
    } else if (item) {
      readout.appendChild(AJ.el('h3', null, item.full));
      readout.appendChild(AJ.el('p', null, 'Blocks: ' + item.on.map(function (b) { return byId(BLOCKS, b).title; }).join(', ') + '. Select to jump to it.'));
    } else {
      readout.appendChild(AJ.el('p', { 'class': 'bd__hint' }, 'No block selected. Hover, focus or tap a block.'));
    }
  }

  function idOf(target) {
    var node = target.closest ? target.closest('[data-id]') : null;
    return node && host.contains(node) ? node.getAttribute('data-id') : null;
  }
  host.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') { hover = idOf(e.target); paint(); } });
  host.addEventListener('pointerleave', function () { hover = null; paint(); });
  host.addEventListener('focusin', function (e) { hover = idOf(e.target); paint(); });
  host.addEventListener('focusout', function () { hover = null; paint(); });
  host.addEventListener('click', function (e) {
    var id = idOf(e.target);
    if (id && byId(BLOCKS, id)) { sticky = sticky === id ? null : id; paint(); }
  });
  host.addEventListener('keydown', function (e) {
    var id = idOf(e.target);
    if (!id || !byId(BLOCKS, id)) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sticky = sticky === id ? null : id; paint(); }
    if (e.key === 'Escape') { sticky = null; paint(); }
  });

  new ResizeObserver(function (entries) {
    var w = entries[0].contentRect.width;
    if (w < 50 || Math.abs(w - lastWidth) < 1) return;
    var hadFocus = host.contains(document.activeElement) ? document.activeElement.getAttribute('data-id') : null;
    lastWidth = w;
    shown = undefined;
    build(w);
    if (hadFocus && nodes[hadFocus]) nodes[hadFocus].focus();
  }).observe(host);

  AJ.blockDiagram = { select: function (id) { sticky = id; paint(); }, selected: function () { return sticky; } };
})();
