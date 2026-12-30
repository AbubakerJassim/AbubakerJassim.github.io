/* Figure 6-5 (reported results chart) and Figure 6-6 (TF-IDF matching demo). */
(function () {
  'use strict';
  var AJ = window.AJ;

  /* ---------- 6-5: results chart ---------- */
  (function () {
    var fig = document.getElementById('fig-dr');
    if (!fig) return;
    var tip = document.getElementById('drTip'), base = document.getElementById('drBaseline'), box = document.getElementById('drBase');
    var idle = tip.textContent;
    fig.querySelectorAll('.dr__row[data-tip]').forEach(function (row) {
      function show() { tip.textContent = row.getAttribute('data-tip'); }
      function hide() { tip.textContent = idle; }
      row.addEventListener('pointerenter', show); row.addEventListener('pointerleave', hide);
      row.addEventListener('focus', show); row.addEventListener('blur', hide);
    });
    box.addEventListener('change', function () { base.hidden = !box.checked; });
    // bars grow once, the first time the chart is seen (CSS skips this under reduced motion)
    var seen = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { fig.classList.add('is-seen'); seen.disconnect(); }
    }, { threshold: 0.4 });
    seen.observe(fig);
  })();

  /* ---------- 6-6: TF-IDF + cosine similarity over invented sample text ---------- */
  (function () {
    var list = document.getElementById('tfList');
    if (!list) return;
    var input = document.getElementById('tfQuery'), slider = document.getElementById('tfThresh');
    var sliderOut = document.getElementById('tfThreshOut'), status = document.getElementById('tfStatus');

    // Invented for this demo. Not real programs, not project data.
    var DOCS = [
      { title: 'Sample A: Low-Power Sensing Seed Grant', text: 'Funding for embedded wireless sensor networks, low-power microcontroller firmware and energy harvesting for remote monitoring.' },
      { title: 'Sample B: Medical Imaging AI Fellowship', text: 'Supports deep learning for medical imaging, retinal image classification, convolutional neural networks and clinical screening tools.' },
      { title: 'Sample C: Smart City Mobility Award', text: 'Research on urban transit routing, shortest path algorithms, traffic simulation and map data for city planning.' },
      { title: 'Sample D: Robotics and Vision Equipment Fund', text: 'Equipment support for machine vision cameras, robot perception, real-time image processing and embedded FPGA acceleration.' },
      { title: 'Sample E: Health Monitoring Devices Partnership', text: 'Partnership funding for wearable health monitoring devices, biomedical sensors, signal processing and wireless data links.' },
      { title: 'Sample F: Open Data Systems Grant', text: 'Backs distributed databases, data pipelines, web scraping and recommendation systems for open research data.' }
    ];
    var STOP = { a: 1, an: 1, and: 1, the: 1, of: 1, 'for': 1, 'in': 1, on: 1, to: 1, 'with': 1, by: 1, from: 1, at: 1, as: 1, is: 1, are: 1, or: 1 };

    function tokens(text) {
      return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(function (t) { return t && !STOP[t]; }).map(function (t) {
        return t.length > 3 && /s$/.test(t) && !/(ss|us|is)$/.test(t) ? t.slice(0, -1) : t;   // crude plural stemming
      });
    }
    function counts(list) { var c = {}; list.forEach(function (t) { c[t] = (c[t] || 0) + 1; }); return c; }

    // document frequencies and smoothed IDF (the same form scikit-learn's TfidfVectorizer uses by default)
    var docCounts = DOCS.map(function (d) { return counts(tokens(d.title.replace(/^Sample \w:/, '') + ' ' + d.text)); });
    var df = {};
    docCounts.forEach(function (c) { Object.keys(c).forEach(function (t) { df[t] = (df[t] || 0) + 1; }); });
    function idf(t) { return Math.log((1 + DOCS.length) / (1 + (df[t] || 0))) + 1; }
    function vector(c) {
      var v = {}, norm = 0;
      Object.keys(c).forEach(function (t) { if (df[t]) { v[t] = c[t] * idf(t); norm += v[t] * v[t]; } });
      norm = Math.sqrt(norm) || 1;
      Object.keys(v).forEach(function (t) { v[t] /= norm; });
      return v;
    }
    var docVectors = docCounts.map(vector);

    function rank(query) {
      var q = vector(counts(tokens(query)));
      return DOCS.map(function (d, i) {
        var score = 0, shared = [];
        Object.keys(q).forEach(function (t) {
          var part = q[t] * (docVectors[i][t] || 0);
          if (part > 0) { score += part; shared.push([t, part]); }
        });
        shared.sort(function (a, b) { return b[1] - a[1]; });
        return { doc: d, score: score, terms: shared.slice(0, 4).map(function (x) { return x[0]; }) };
      }).sort(function (a, b) { return b.score - a.score; });
    }

    function render() {
      var threshold = Number(slider.value), results = rank(input.value), kept = 0;
      sliderOut.textContent = threshold.toFixed(2);
      list.textContent = '';
      results.forEach(function (r, i) {
        var pass = r.score >= threshold && r.score > 0;
        if (pass) kept++;
        var li = AJ.el('li', pass ? null : { 'class': 'is-cut' });
        li.appendChild(AJ.el('span', { 'class': 'tf-rank' }, String(i + 1).padStart(2, '0')));
        li.appendChild(AJ.el('span', { 'class': 'tf-title' }, r.doc.title));
        li.appendChild(AJ.el('span', { 'class': 'tf-score' }, r.score.toFixed(2)));
        var bar = AJ.el('span', { 'class': 'tf-bar' });
        var fill = AJ.el('i');
        fill.style.setProperty('--v', Math.min(1, r.score / 0.6).toFixed(3));
        bar.appendChild(fill); li.appendChild(bar);
        li.appendChild(AJ.el('span', { 'class': 'tf-terms' },
          r.terms.length ? (pass ? 'matched: ' : 'filtered as a weak match: ') + r.terms.join(', ') : 'no shared terms'));
        list.appendChild(li);
      });
      status.textContent = kept + ' of ' + DOCS.length + ' sample opportunities pass the ' + threshold.toFixed(2) + ' threshold.' +
        (kept ? ' Best match: ' + results[0].doc.title.split(':')[0] + ' at ' + results[0].score.toFixed(2) + '.' : ' Try different words or lower the threshold.');
    }

    input.addEventListener('input', render);
    slider.addEventListener('input', render);
    document.querySelectorAll('[data-tf]').forEach(function (btn) {
      btn.addEventListener('click', function () { input.value = btn.getAttribute('data-tf'); render(); });
    });
    render();
    AJ.tfidf = { rank: rank };
  })();
})();
