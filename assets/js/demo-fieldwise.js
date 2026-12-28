/* Fieldwise, in miniature. One threshold decides which fields a person sees.
   The curve is the committed result on 800 held-out fields from degraded
   receipts (evals/results/confidence-cord-mild.json): 99 of them wrong. */
(function () {
  'use strict';
  var RJ = window.RJ;
  var box = document.getElementById('demo-fieldwise');
  if (!RJ || !box) return;
  var h = RJ.h;

  var N = 800, ERRORS = 99;
  /* [confidence threshold, share of fields accepted, error rate among accepted] */
  var CURVE = [
    [0.9832, 0.42625, 0.02053], [0.9794, 0.45625, 0.0274], [0.9786, 0.67, 0.02239], [0.9668, 0.6725, 0.0223],
    [0.9346, 0.78875, 0.03011], [0.8676, 0.7975, 0.03135], [0.8631, 0.9075, 0.04408], [0.8006, 0.91, 0.04396],
    [0.7737, 0.915, 0.04645], [0.7271, 0.91625, 0.04638], [0.4544, 0.9225, 0.05149], [0.2764, 0.935, 0.06283],
    [0.2687, 0.985, 0.11041], [0.1897, 1.0, 0.12375]
  ];
  var POINTS = CURVE.map(function (c) {
    var accepted = Math.round(c[1] * N), wrong = Math.round(c[2] * accepted);
    return { t: c[0], review: 1 - c[1], caught: ERRORS - wrong, acc: 1 - c[2] };
  });

  var FIELDS = [
    { id: 'invoice_number', label: 'Invoice number', value: 'CI-202008279', conf: 84.6, ev: [['y', 'Read the same twice'], ['y', 'Found on the page']] },
    { id: 'invoice_date', label: 'Invoice date', value: '18.08.2020', conf: 94.2, ev: [['y', 'Read the same twice'], ['y', 'Found on the page']] },
    { id: 'bill_of_lading', label: 'Bill of lading', value: 'MOZP76463280', conf: 65.5, ev: [['y', 'Read the same twice'], ['n', 'Not found on the page']] },
    { id: 'container', label: 'Container', value: 'SVNU0840812', conf: 12.6, ev: [['n', 'Two readings disagree'], ['n', 'Not found on the page'], ['n', 'Arithmetic does not add up']] },
    { id: 'port_loading', label: 'Port of loading', value: 'Savannah, United States', conf: 93.6, ev: [['y', 'Read the same twice'], ['y', 'Found on the page']] },
    { id: 'port_discharge', label: 'Port of discharge', value: 'Nhava Sheva, India', conf: 94.0, ev: [['y', 'Read the same twice'], ['y', 'Found on the page']] },
    { id: 'incoterm', label: 'Incoterm', value: 'FCA Savannah', conf: 99.8, ev: [['y', 'Read the same twice'], ['y', 'Found on the page'], ['y', 'Incoterms rule holds']] }
  ];

  var list = document.getElementById('fw-fields');
  var slider = document.getElementById('fw-th');
  var paper = document.getElementById('fw-paper');
  var spot = document.getElementById('fw-spot');
  var chart = document.getElementById('fw-chart');
  var els = {
    thv: document.getElementById('fw-thv'), rev: document.getElementById('fw-rev'),
    caught: document.getElementById('fw-caught'), acc: document.getElementById('fw-acc'),
    count: document.getElementById('fw-count')
  };
  var selected = 'bill_of_lading';
  var rows = {};

  /* ── fields ──────────────────────────────────────────────────────── */
  FIELDS.forEach(function (f) {
    var status = h('span', { class: 'pill' });
    var btn = h('button', { type: 'button', class: 'fld', 'data-id': f.id },
      h('span', { class: 'fld__l', text: f.label }),
      h('span', { class: 'fld__s' },
        h('span', { class: 'fld__n' }, status, f.conf.toFixed(1) + '%'),
        h('span', { class: 'fld__g' }, h('i'), h('u'))),
      h('span', { class: 'fld__v', text: f.value }),
      h('span', { class: 'fld__ev' }, f.ev.map(function (e) { return h('span', { class: 'ev ev--' + e[0], text: (e[0] === 'y' ? '✓ ' : '× ') + e[1] }); })));
    btn.querySelector('.fld__g i').style.width = f.conf + '%';
    btn.addEventListener('click', function () { select(f.id); });
    list.appendChild(h('li', null, btn));
    rows[f.id] = { btn: btn, status: status, field: f };
  });

  function select(id) {
    selected = id;
    Object.keys(rows).forEach(function (k) { rows[k].btn.classList.toggle('is-sel', k === id); });
    var line = paper.querySelector('[data-f="' + id + '"]');
    if (!line) return;
    spot.style.left = (line.offsetLeft - 4) + 'px';
    spot.style.top = (line.offsetTop - 2) + 'px';
    spot.style.width = (line.offsetWidth + 8) + 'px';
    spot.style.height = (line.offsetHeight + 4) + 'px';
    spot.style.opacity = '1';
  }

  /* ── chart ───────────────────────────────────────────────────────── */
  var NS = 'http://www.w3.org/2000/svg';
  var G = { l: 22, r: 314, t: 6, b: 108, xmax: 0.6, ymax: ERRORS };
  function sx(v) { return G.l + (v / G.xmax) * (G.r - G.l); }
  function sy(v) { return G.b - (v / G.ymax) * (G.b - G.t); }
  function s(tag, attrs, text) {
    var el = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (text != null) el.textContent = text;
    chart.appendChild(el);
    return el;
  }
  var line = [{ review: 0, caught: 0 }].concat(POINTS.slice().sort(function (a, b) { return a.review - b.review; }));
  [0, 0.2, 0.4, 0.6].forEach(function (v) {
    s('line', { class: 'grid', x1: sx(v), x2: sx(v), y1: G.t, y2: G.b });
    s('text', { x: sx(v), y: G.b + 11, 'text-anchor': 'middle' }, Math.round(v * 100) + '%');
  });
  [0, 50, 99].forEach(function (v) {
    s('line', { class: 'grid', x1: G.l, x2: G.r, y1: sy(v), y2: sy(v) });
    s('text', { x: G.l - 5, y: sy(v) + 2.5, 'text-anchor': 'end' }, String(v));
  });
  s('text', { x: G.r, y: G.b + 22, 'text-anchor': 'end' }, 'SHARE OF FIELDS REVIEWED');
  s('text', { x: G.l + 5, y: G.t + 9, 'text-anchor': 'start' }, 'ERRORS CAUGHT, OF 99');
  s('path', { class: 'rand', d: 'M' + sx(0) + ' ' + sy(0) + 'L' + sx(0.6) + ' ' + sy(0.6 * ERRORS) });
  s('text', { x: sx(0.6) - 3, y: sy(0.6 * ERRORS) + 16, 'text-anchor': 'end' }, 'REVIEWING AT RANDOM');
  var d = line.map(function (p, i) { return (i ? 'L' : 'M') + sx(p.review).toFixed(1) + ' ' + sy(p.caught).toFixed(1); }).join('');
  s('path', { class: 'area', d: d + 'L' + sx(line[line.length - 1].review).toFixed(1) + ' ' + G.b + 'L' + sx(0) + ' ' + G.b + 'Z' });
  var curve = s('path', { class: 'curve', d: d });
  var gx = s('line', { class: 'guide', x1: 0, x2: 0, y1: G.b, y2: G.b });
  var gy = s('line', { class: 'guide', x1: G.l, x2: G.l, y1: 0, y2: 0 });
  var halo = s('circle', { class: 'halo', r: 9, cx: sx(0), cy: sy(0) });
  var dot = s('circle', { class: 'dot', r: 4.5, cx: sx(0), cy: sy(0) });

  /* ── the threshold ───────────────────────────────────────────────── */
  function pointFor(t) {
    var best = null;
    POINTS.forEach(function (p) { if (p.t * 100 >= t && (!best || p.t < best.t)) best = p; });
    return best || { review: 1, caught: ERRORS, acc: 1 };
  }

  function update() {
    var t = parseFloat(slider.value);
    var need = 0;
    FIELDS.forEach(function (f) {
      var r = rows[f.id], review = f.conf < t;
      if (review) need++;
      r.btn.classList.toggle('is-review', review);
      r.status.className = 'pill pill--' + (review ? 'hold' : 'mute');
      r.status.textContent = review ? 'Needs review' : 'Automated';
      r.btn.querySelector('.fld__g u').style.setProperty('--t', t + '%');
    });
    var p = pointFor(t);
    els.thv.textContent = t.toFixed(1) + '%';
    els.rev.textContent = (p.review * 100).toFixed(1) + '%';
    els.caught.textContent = p.caught + ' / ' + ERRORS;
    els.acc.textContent = (p.acc * 100).toFixed(1) + '%';
    els.count.textContent = need + ' of ' + FIELDS.length + ' fields need you';
    var cx = sx(Math.min(G.xmax, p.review)), cy = sy(p.caught);
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy);
    halo.setAttribute('cx', cx); halo.setAttribute('cy', cy);
    gx.setAttribute('x1', cx); gx.setAttribute('x2', cx); gx.setAttribute('y1', cy);
    gy.setAttribute('x2', cx); gy.setAttribute('y1', cy); gy.setAttribute('y2', cy);
  }

  slider.addEventListener('input', update);
  update();

  /* Draw the curve in once, then show where the page's doubt is. */
  RJ.onVisible(box, function () {
    select(selected);
    if (RJ.reduce || !curve.getTotalLength) return;
    var len = curve.getTotalLength();
    curve.style.strokeDasharray = len;
    curve.style.strokeDashoffset = len;
    curve.getBoundingClientRect();
    curve.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(.19,.82,.2,1)';
    curve.style.strokeDashoffset = '0';
  }, '0px 0px -25% 0px');
  window.addEventListener('resize', function () { select(selected); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (spot.style.opacity === '1') select(selected); });
})();
