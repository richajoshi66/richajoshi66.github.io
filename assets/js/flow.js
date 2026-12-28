/* Fig. 0. The hero field.
   Thousands of streamlines drift through a noise field. The pointer stirs
   them; scrolling takes the turbulence out until every line runs straight.
   Ambiguity in, order out. */
(function () {
  'use strict';
  var canvas = document.getElementById('flow');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var hero = document.getElementById('hero');
  var stateEl = document.getElementById('flow-state');
  var gauge = document.getElementById('flow-gauge');
  var RJ = window.RJ || {};
  var reduce = !!RJ.reduce;

  var w = 0, h = 0, dpr = 1, parts = [], running = false, visible = true, raf = 0;
  var t = 0, order = 0, orderTarget = 0;
  var px = -9999, py = -9999, pvx = 0, pvy = 0, pActive = 0;
  var colors = { ink: '241,235,223', sig: '255,91,36', ice: '155,212,255' };
  var light = false;

  /* Value noise, three octaves folded into one call. */
  var perm = new Uint8Array(512);
  (function () {
    var s = 20261228, p = [];
    for (var i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      var j = s % (i + 1), tmp = p[i]; p[i] = p[j]; p[j] = tmp;
    }
    for (i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  function fade(x) { return x * x * x * (x * (x * 6 - 15) + 10); }
  function lerp(a, b, x) { return a + (b - a) * x; }
  function grad(hash, x, y, z) {
    var g = hash & 15, u = g < 8 ? x : y, v = g < 4 ? y : (g === 12 || g === 14 ? x : z);
    return ((g & 1) ? -u : u) + ((g & 2) ? -v : v);
  }
  function noise(x, y, z) {
    var X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    var u = fade(x), v = fade(y), q = fade(z);
    var A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z;
    var B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z;
    return lerp(
      lerp(lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
           lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
           lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v), q);
  }

  function readTheme() {
    light = document.documentElement.getAttribute('data-theme') === 'light';
    colors = light
      ? { ink: '11,21,36', sig: '226,66,12', ice: '28,98,173' }
      : { ink: '241,235,223', sig: '255,91,36', ice: '155,212,255' };
  }

  function spawn(p, anywhere) {
    p.x = anywhere ? Math.random() * w : -10 - Math.random() * 40;
    p.y = Math.random() * h;
    p.life = 180 + Math.random() * 420;
    p.age = anywhere ? Math.random() * p.life : 0;
    return p;
  }

  function build() {
    var rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, rect.width); h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(2600, Math.max(500, (w * h) / 620)));
    parts = [];
    for (var i = 0; i < n; i++) {
      var r = Math.random();
      parts.push(spawn({
        x: 0, y: 0, life: 0, age: 0,
        sp: 0.55 + Math.random() * 1.25,
        kind: r < 0.085 ? 1 : (r < 0.2 ? 2 : 0),
        lw: r < 0.085 ? 1.5 : (Math.random() < 0.25 ? 1.1 : 0.65),
        lane: Math.random()
      }, true));
    }
    ctx.clearRect(0, 0, w, h);
  }

  function step(dt) {
    var k = dt / 16.67;
    t += 0.0016 * k;
    order += (orderTarget - order) * Math.min(1, 0.06 * k);
    pActive *= Math.pow(0.94, k);
    pvx *= Math.pow(0.9, k); pvy *= Math.pow(0.9, k);

    /* Fade what is already drawn. */
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + (0.055 + order * 0.03) + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';

    var turb = 1 - order;
    var scale = 0.00135, R = 190, R2 = R * R;
    var lastKind = -1, lastLw = -1;
    ctx.lineCap = 'round';

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var n1 = noise(p.x * scale, p.y * scale, t);
      var n2 = noise(p.x * scale * 2.3 + 40, p.y * scale * 2.3, t * 1.6) * 0.5;
      var ang = (n1 + n2) * Math.PI * 1.55 * turb;
      /* In laminar flow each particle settles onto its own lane. */
      var laneY = (Math.floor(p.lane * 46) + 0.5) / 46 * h;
      var pull = order * order * 0.045;
      var vx = Math.cos(ang) * p.sp * (1 + order * 1.4);
      var vy = Math.sin(ang) * p.sp + (laneY - p.y) * pull;

      var dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
      if (d2 < R2 && pActive > 0.02) {
        var d = Math.sqrt(d2) || 1, f = (1 - d / R); f = f * f * pActive;
        vx += (-dy / d) * f * 3.2 + (dx / d) * f * 1.2 + pvx * f * 0.35;
        vy += (dx / d) * f * 3.2 + (dy / d) * f * 1.2 + pvy * f * 0.35;
      }

      var nx = p.x + vx * k, ny = p.y + vy * k;
      p.age += k;
      var a = Math.min(1, p.age / 40) * Math.min(1, (p.life - p.age) / 60);
      if (a > 0.01) {
        if (p.kind !== lastKind || p.lw !== lastLw) {
          lastKind = p.kind; lastLw = p.lw;
          ctx.lineWidth = p.lw;
        }
        var base = p.kind === 1 ? colors.sig : (p.kind === 2 ? colors.ice : colors.ink);
        var alpha = (p.kind === 1 ? 0.85 : (p.kind === 2 ? 0.42 : 0.3)) * a * (light ? 0.8 : 1);
        ctx.strokeStyle = 'rgba(' + base + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx, ny); ctx.stroke();
      }
      p.x = nx; p.y = ny;
      if (p.age > p.life || p.x > w + 20 || p.x < -60 || p.y < -30 || p.y > h + 30) spawn(p, p.age > p.life && Math.random() < 0.55);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  var last = 0;
  function frame(now) {
    if (!running) return;
    var dt = last ? Math.min(48, now - last) : 16.67;
    last = now;
    step(dt);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || reduce) return;
    running = true; last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  function onScroll() {
    var hh = hero ? hero.offsetHeight : innerHeight;
    var p = Math.max(0, Math.min(1, window.scrollY / (hh * 0.62)));
    orderTarget = p * p * (3 - 2 * p);
    if (gauge) gauge.style.transform = 'scaleX(' + orderTarget.toFixed(3) + ')';
    if (stateEl) stateEl.textContent = orderTarget > 0.6 ? 'Settling' : 'Turbulent';
  }

  readTheme();
  build();
  onScroll();

  if (reduce) {
    /* One still frame: let the field develop off-screen, then stop. */
    for (var s = 0; s < 150; s++) step(16.67);
  } else {
    start();
    if (RJ.whileVisible) RJ.whileVisible(canvas, function (v) { visible = v; if (v && !document.hidden) start(); else stop(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (visible) start(); });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      var nx = e.clientX - r.left, ny = e.clientY - r.top;
      if (px > -9000) { pvx = pvx * 0.6 + (nx - px) * 0.4; pvy = pvy * 0.6 + (ny - py) * 0.4; }
      px = nx; py = ny; pActive = 1;
    }, { passive: true });
  }

  var rz = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rz);
    rz = setTimeout(function () {
      var r = canvas.getBoundingClientRect();
      if (Math.abs(r.width - w) > 2 || Math.abs(r.height - h) > 80) {
        build();
        if (reduce) for (var s = 0; s < 150; s++) step(16.67);
      }
    }, 180);
  });
  if (RJ.onTheme) RJ.onTheme(function () { readTheme(); ctx.clearRect(0, 0, w, h); if (reduce) for (var s = 0; s < 150; s++) step(16.67); });
})();
