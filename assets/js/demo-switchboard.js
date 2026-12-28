/* Switchboard, in miniature. Two hundred callers ask for one slot at once.
   A row lock makes them queue; an exclusion constraint lets exactly one in.
   The canary drops the constraint, and a second booking lands. */
(function () {
  'use strict';
  var RJ = window.RJ;
  var box = document.getElementById('demo-switchboard');
  var stage = document.getElementById('sb-stage');
  var canvas = document.getElementById('sb-canvas');
  if (!RJ || !box || !canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var say = RJ.say;

  var CALLERS = 200, COLS = 20, ROWS = 10;
  var slotEl = document.getElementById('sb-slot');
  var slotState = document.getElementById('sb-slot-state');
  var goBtn = document.getElementById('sb-go');
  var canary = document.getElementById('sb-canary');
  var outEl = document.getElementById('sb-out');
  var refusedLbl = document.getElementById('sb-refused-lbl');
  var nBooked = document.getElementById('sb-booked');
  var nRefused = document.getElementById('sb-refused');
  var nDouble = document.getElementById('sb-double');

  var W = 0, H = 0, dpr = 1, lock = { x: 0, y: 0 }, dock = { x: 0, y: 0 }, cells = [], dots = [];
  var phase = 'idle', t0 = 0, queue = [], booked = 0, refused = 0, capacity = 1, nextAt = 0, interval = 40;
  var visible = false, raf = 0, last = 0, col = {};

  function theme() {
    col = { idle: RJ.cssVar('--ink-2'), go: RJ.cssVar('--ice'), ref: RJ.cssVar('--ink-3'), ok: RJ.cssVar('--ok'), stop: RJ.cssVar('--stop'), line: RJ.cssVar('--line-2'), sig: RJ.cssVar('--signal') };
  }

  function layout() {
    var r = stage.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var s = slotEl.getBoundingClientRect();
    var sl = s.left - r.left, st = s.top - r.top, sw = s.width, sh = s.height;
    lock.x = Math.max(W * 0.46, sl - Math.max(34, W * 0.075)); lock.y = st + sh / 2;
    dock.x = sl + 2; dock.y = st + sh / 2;
    var lockLbl = stage.querySelector('.sb__lbl--lock');
    if (lockLbl) { lockLbl.style.left = (lock.x + 12) + 'px'; lockLbl.style.top = Math.max(6, lock.y - 44) + 'px'; }

    /* where the refused callers line up: a block under the slot */
    var top = st + sh + 20, bottom = H - 30;
    var gap = Math.max(4.5, Math.min(sw / COLS, (bottom - top) / ROWS));
    var gx = sl + (sw - gap * (COLS - 1)) / 2, gy = top + Math.max(0, (bottom - top - gap * (ROWS - 1)) / 2);
    cells = [];
    for (var j = 0; j < ROWS; j++) for (var i = 0; i < COLS; i++) cells.push({ x: gx + i * gap, y: gy + j * gap });

    /* where the callers wait: a loose cloud on the left */
    var cx0 = W * 0.045, cx1 = lock.x - Math.max(40, W * 0.1), cy0 = H * 0.2, cy1 = H * 0.9;
    var fresh = dots.length !== CALLERS;
    if (fresh) dots = [];
    for (var k = 0; k < CALLERS; k++) {
      var cc = k % COLS, rr = Math.floor(k / COLS);
      var d = fresh ? { ph: Math.random() * 6.283, jx: Math.random() - 0.5, jy: Math.random() - 0.5, state: 'idle', vx: 0, vy: 0, delay: 0 } : dots[k];
      d.hx = cx0 + (cc + 0.5 + d.jx * 0.8) / COLS * (cx1 - cx0);
      d.hy = cy0 + (rr + 0.5 + d.jy * 0.8) / ROWS * (cy1 - cy0);
      if (fresh) { d.x = d.hx; d.y = d.hy; dots.push(d); }
      if (d.cell != null) { d.tx = cells[d.cell].x; d.ty = cells[d.cell].y; }
      if (phase === 'idle') { d.x = d.hx; d.y = d.hy; }
      if (phase === 'done' && d.cell != null) { d.x = d.tx; d.y = d.ty; }
    }
  }

  function counters() {
    nBooked.textContent = booked;
    nRefused.textContent = refused;
    var dbl = Math.max(0, booked - 1);
    nDouble.textContent = dbl;
    nDouble.parentNode.classList.toggle('is-bad', dbl > 0);
  }

  function reset() {
    phase = 'idle'; queue = []; booked = 0; refused = 0;
    dots.forEach(function (d) { d.state = 'idle'; d.cell = null; d.vx = d.vy = 0; d.x = d.hx; d.y = d.hy; });
    slotEl.classList.remove('is-booked', 'is-double');
    slotState.textContent = 'Free';
    refusedLbl.classList.remove('is-on');
    counters();
  }

  function finish() {
    phase = 'done';
    goBtn.disabled = false;
    goBtn.textContent = 'Run it again';
    if (capacity > 1) {
      say(outEl, '<b>A double booking.</b> With the constraint dropped, two writers both got Thursday at two. This run exists to fail: it proves the constraint is what protects the slot, and CI keeps it failing.', 'stop');
    } else {
      say(outEl, '<b>One booking, 199 clean refusals, zero double-bookings.</b> The database guarantees it, not the prompt. Each refused caller is told the time is taken and offered the next free ones.', 'ok');
    }
  }

  function release() {
    if (phase === 'running') return;
    reset();
    capacity = canary.checked ? 2 : 1;
    refusedLbl.classList.add('is-on');
    goBtn.disabled = true;
    say(outEl, capacity > 1 ? 'Canary run: the exclusion constraint is dropped and writers go around the lock.' : 'All 200 ask at the same moment. The row lock makes them take turns.', capacity > 1 ? 'hold' : null);

    if (RJ.reduce) {
      booked = capacity; refused = CALLERS - capacity;
      dots.forEach(function (d, i) {
        if (i < capacity) { d.state = 'booked'; d.x = dock.x; d.y = dock.y + (capacity > 1 ? (i === 0 ? -8 : 8) : 0); }
        else { d.state = 'ref'; d.cell = i - capacity; d.x = d.tx = cells[d.cell].x; d.y = d.ty = cells[d.cell].y; }
      });
      slotEl.classList.add(capacity > 1 ? 'is-double' : 'is-booked');
      slotState.textContent = capacity > 1 ? 'Double-booked' : 'Booked';
      counters(); finish(); draw(performance.now());
      return;
    }
    phase = 'running'; t0 = performance.now(); nextAt = t0 + 650; interval = 44;
    dots.forEach(function (d) { d.delay = Math.pow(Math.random(), 1.4) * 900; d.state = 'idle'; });
    start();
  }

  function update(now, dt) {
    var k = dt / 16.67, i, d;
    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      if (d.state === 'idle') {
        if (phase === 'running' && now - t0 > d.delay) { d.state = 'go'; }
        else { d.x = d.hx + Math.sin(now * 0.0011 + d.ph) * 2.2; d.y = d.hy + Math.cos(now * 0.0014 + d.ph) * 2.2; }
      }
      if (d.state === 'go') {
        var dx = lock.x - d.x, dy = lock.y - d.y, dist = Math.hypot(dx, dy) || 1;
        var sp = Math.min(7.5, 1.6 + dist * 0.035);
        var wob = Math.sin(now * 0.006 + d.ph) * 0.9;
        d.vx += ((dx / dist) * sp - (dy / dist) * wob - d.vx) * 0.09 * k;
        d.vy += ((dy / dist) * sp + (dx / dist) * wob - d.vy) * 0.09 * k;
        d.x += d.vx * k; d.y += d.vy * k;
        if (dist < 13) { d.state = 'wait'; d.qa = Math.random() * 6.283; d.qr = 4 + Math.random() * 13; queue.push(d); }
      } else if (d.state === 'wait') {
        d.qa += 0.02 * k;
        var wx = lock.x - 9 + Math.cos(d.qa) * d.qr * 0.8, wy = lock.y + Math.sin(d.qa) * d.qr;
        d.x += (wx - d.x) * 0.16 * k; d.y += (wy - d.y) * 0.16 * k;
      } else if (d.state === 'book' || d.state === 'ref') {
        var e = 1 - Math.pow(1 - (d.state === 'book' ? 0.1 : 0.13), k);
        d.x += (d.tx - d.x) * e; d.y += (d.ty - d.y) * e;
        if (d.state === 'book' && Math.abs(d.tx - d.x) < 1.2) {
          d.state = 'booked';
          var doubled = booked > 1;
          slotEl.classList.remove('is-booked', 'is-double');
          void slotEl.offsetWidth;
          slotEl.classList.add(doubled ? 'is-double' : 'is-booked');
          slotState.textContent = doubled ? 'Double-booked' : 'Booked';
        }
      }
    }
    /* the lock lets one caller through at a time */
    if (phase === 'running') {
      while (queue.length && now >= nextAt) {
        d = queue.shift();
        if (booked < capacity) { booked++; d.state = 'book'; d.tx = dock.x; d.ty = dock.y + (capacity > 1 ? (booked === 1 ? -8 : 8) : 0); }
        else { d.state = 'ref'; d.cell = refused; d.tx = cells[refused].x; d.ty = cells[refused].y; refused++; }
        counters();
        interval = Math.max(7, interval * 0.93);
        nextAt = Math.max(nextAt, now - 60) + (booked <= capacity && refused === 0 ? 260 : interval);
      }
      if (booked + refused === CALLERS) {
        var settled = dots.every(function (q) { return q.state === 'booked' || (q.state === 'ref' && Math.abs(q.tx - q.x) < 0.8); });
        if (settled) finish();
      }
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    /* the lock, and the way in */
    ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.moveTo(lock.x + 6, lock.y); ctx.lineTo(dock.x, dock.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = capacity > 1 && phase !== 'idle' ? col.stop : col.sig; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lock.x + 6, lock.y - 20); ctx.lineTo(lock.x + 6, lock.y - 7); ctx.moveTo(lock.x + 6, lock.y + 7); ctx.lineTo(lock.x + 6, lock.y + 20); ctx.stroke();

    var r = Math.max(1.9, Math.min(3, W / 190));
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i], c = col.idle, a = 0.7, rr = r;
      if (d.state === 'go' || d.state === 'wait') { c = col.go; a = 0.95; }
      else if (d.state === 'ref') { c = col.ref; a = 0.85; rr = r * 0.82; }
      else if (d.state === 'book' || d.state === 'booked') { c = booked > 1 ? col.stop : col.ok; a = 1; rr = r * 1.9; }
      ctx.globalAlpha = a; ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(d.x, d.y, rr, 0, 6.2832); ctx.fill();
      if (d.state === 'book' || d.state === 'booked') {
        ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.arc(d.x, d.y, rr * 2.6 + Math.sin(now * 0.005) * 1.2, 0, 6.2832); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    if (!visible) { raf = 0; return; }
    var dt = last ? Math.min(40, now - last) : 16.67; last = now;
    update(now, dt); draw(now);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && visible && !RJ.reduce) { last = 0; raf = requestAnimationFrame(frame); } }

  goBtn.addEventListener('click', release);
  canary.addEventListener('change', function () {
    if (phase === 'running') return;
    reset(); capacity = canary.checked ? 2 : 1;
    goBtn.textContent = 'Release 200 callers';
    say(outEl, canary.checked
      ? '<b>Canary armed.</b> A test drops the constraint on purpose. If the double booking ever stops landing, the test that guards the slot has stopped testing anything.'
      : 'Constraint back in place. Let all 200 ask at once.', canary.checked ? 'hold' : null);
    if (RJ.reduce) draw(performance.now());
  });

  theme();
  layout();
  counters();
  if (RJ.onTheme) RJ.onTheme(function () { theme(); if (RJ.reduce) draw(performance.now()); });
  var rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { layout(); if (RJ.reduce) draw(performance.now()); }, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); if (RJ.reduce) draw(performance.now()); });
  RJ.whileVisible(stage, function (v) { visible = v; if (v) start(); });
  if (RJ.reduce) draw(performance.now());
})();
