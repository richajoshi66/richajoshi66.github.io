/* Core behaviour: theme, reveals, counters, navigation, lightbox.
   Everything here is progressive: without it the page still reads top to bottom. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Configuration ───────────────────────────────────────────────────
     The repositories are private today. When one goes public, put its URL
     here and a "Source" link appears beside that project. */
  var REPOS = {
    driftline: '',
    portcullis: '',
    fieldwise: '',
    switchboard: '',
    plimsoll: ''
  };

  var GALLERY = {
    driftline: [
      ['assets/img/driftline/case-dark.png', 'Driftline. A case waiting for a coordinator: the options the agent proposed, what each costs, who may approve it, and every step it took.'],
      ['assets/img/driftline/queue-dark.png', 'Driftline. The review queue: open shipments ranked by risk, each with the factors that moved its score.'],
      ['assets/img/driftline/replay-hostile-dark.png', 'Driftline. A recorded hostile run: the options the policy refused, how the run was graded, and every step.'],
      ['assets/img/driftline/model-dark.png', 'Driftline. The Model page: calibration on the holdout, month by month, and the drift study.']
    ],
    portcullis: [
      ['assets/img/portcullis/02-live-feed.png', 'Portcullis. The live feed: every tool call with its decision and the rule that made it.'],
      ['assets/img/portcullis/03-approvals-inbox.png', 'Portcullis. The approvals inbox: a held call, its arguments, and why it was held.'],
      ['assets/img/portcullis/05-tool-rug-pull-diff.png', 'Portcullis. A tool whose description turned hostile after it was pinned: quarantined, with the diff.']
    ],
    fieldwise: [
      ['assets/img/fieldwise/workbench.png', 'Fieldwise. The review workbench: the doubtful field spotlit on the page, with the evidence behind its score.'],
      ['assets/img/fieldwise/workbench-dark.png', 'Fieldwise. The same workbench in its dark theme.'],
      ['assets/img/fieldwise/automation.png', 'Fieldwise. The accuracy target: moving the pointer previews how many waiting fields would be automated.'],
      ['assets/img/fieldwise/queue.png', 'Fieldwise. The queue: least confident document first, with the straight-through rate.']
    ],
    switchboard: [
      ['assets/img/switchboard/2-a-booking.png', 'Switchboard. A call as a transcript: a time is found, read back, confirmed, and only then booked. The bars show where the wait went.'],
      ['assets/img/switchboard/3-a-yes-too-early.png', 'Switchboard. The caller says yes too early, so the details are read again before anything is booked.'],
      ['assets/img/switchboard/4-staff-follow-it-live.png', 'Switchboard. The staff console following the same call live.']
    ],
    plimsoll: [
      ['assets/img/plimsoll/time-travel.png', 'Plimsoll. The ledger as it stood on an earlier date. With factors missing for 120 legs, it reports no total at all.'],
      ['assets/img/plimsoll/lineage.png', 'Plimsoll. One shipment: the calculation written out, with the source of every factor.']
    ]
  };

  /* ── Small helpers, shared with the demo scripts ─────────────────── */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === false || v == null) return;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  function wait(ms) {
    return new Promise(function (res) { setTimeout(res, reduce ? Math.min(ms, 30) : ms); });
  }

  /* Runs fn once, the first time el is on screen. */
  function onVisible(el, fn, margin) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.disconnect(); fn(); }
      });
    }, { rootMargin: margin || '0px 0px -18% 0px', threshold: 0.05 });
    io.observe(el);
  }

  /* Calls fn(true/false) as el enters and leaves the screen. */
  function whileVisible(el, fn) {
    if (!el || !('IntersectionObserver' in window)) { fn(true); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { fn(e.isIntersecting); });
    }, { threshold: 0 }).observe(el);
  }

  function fmt(n, decimals, sep) {
    var s = n.toFixed(decimals || 0);
    if (!sep) return s;
    var p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return p.join('.');
  }

  function say(el, html, tone) {
    if (!el) return;
    el.innerHTML = html;
    el.classList.remove('is-ok', 'is-stop', 'is-hold', 'flash');
    if (tone) el.classList.add('is-' + tone);
    void el.offsetWidth;
    el.classList.add('flash');
  }

  function cssVar(name) {
    return getComputedStyle(root).getPropertyValue(name).trim();
  }

  var themeListeners = [];
  window.RJ = {
    h: h, wait: wait, onVisible: onVisible, whileVisible: whileVisible, fmt: fmt, say: say,
    cssVar: cssVar, reduce: reduce,
    onTheme: function (fn) { themeListeners.push(fn); }
  };

  /* ── Theme ───────────────────────────────────────────────────────── */
  var themeBtn = document.getElementById('theme');
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('rj-theme', t); } catch (e) {}
    if (themeBtn) themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme');
    if (themeMeta) themeMeta.setAttribute('content', t === 'dark' ? '#070b13' : '#f1efe8');
    themeListeners.forEach(function (fn) { fn(t); });
  }

  if (themeBtn) {
    applyTheme(root.getAttribute('data-theme') || 'dark');
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      if (!document.startViewTransition || reduce) { applyTheme(next); return; }
      var r = themeBtn.getBoundingClientRect();
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      var far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      var vt = document.startViewTransition(function () { applyTheme(next); });
      vt.ready.then(function () {
        root.animate(
          { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + far + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 850, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(function () {});
    });
  }

  /* ── Hero entrance ───────────────────────────────────────────────── */
  function ready() { root.classList.add('is-ready'); }
  if (document.fonts && document.fonts.ready) {
    var done = false;
    var go = function () { if (!done) { done = true; requestAnimationFrame(ready); } };
    document.fonts.ready.then(go);
    setTimeout(go, 900);
  } else {
    ready();
  }

  /* ── Reveals ─────────────────────────────────────────────────────── */
  var reveals = [].slice.call(document.querySelectorAll('[data-reveal]'));
  function show(el) {
    el.classList.add('in');
    [].forEach.call(el.querySelectorAll('[data-count]'), count);
    if (el.hasAttribute('data-count')) count(el);
  }
  if ('IntersectionObserver' in window) {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { rio.unobserve(e.target); show(e.target); }
      });
    }, { rootMargin: '0px 0px -9% 0px', threshold: 0.06 });
    /* The hero is on screen from the start: show it without waiting for a scroll. */
    reveals.forEach(function (el) { if (el.closest('.hero')) show(el); else rio.observe(el); });
  } else {
    reveals.forEach(show);
  }

  /* ── Counters ────────────────────────────────────────────────────── */
  function count(el) {
    if (el._counted) return;
    el._counted = true;
    var to = parseFloat(el.getAttribute('data-count'));
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var sep = el.hasAttribute('data-sep');
    if (reduce || !isFinite(to) || to === 0) { el.textContent = fmt(to || 0, dec, sep); return; }
    var t0 = null, dur = 1500 + Math.min(700, to);
    el.textContent = fmt(0, dec, sep);
    function tick(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(to * e, dec, sep);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = fmt(to, dec, sep);
    }
    requestAnimationFrame(tick);
  }

  /* ── Scroll: header, progress, marquee ───────────────────────────── */
  var top = document.getElementById('top');
  var bar = document.getElementById('progress');
  var marquee = document.getElementById('marquee');
  var marqueeW = 0, drift = 0, lastY = window.scrollY, ticking = false, lastT = 0;

  function measure() { if (marquee) marqueeW = marquee.scrollWidth / 2; }
  measure();
  window.addEventListener('resize', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  function onScroll() {
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - innerHeight;
    if (top) top.classList.toggle('is-stuck', y > 24);
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  if (marquee && !reduce) {
    var mOn = false;
    whileVisible(marquee, function (v) { mOn = v; if (v) requestAnimationFrame(mloop); });
    var mloop = function (t) {
      if (!mOn) { lastT = 0; return; }
      var dt = lastT ? Math.min(50, t - lastT) : 16;
      lastT = t;
      var y = window.scrollY;
      drift += dt * 0.045 + Math.abs(y - lastY) * 0.9;
      lastY = y;
      if (marqueeW > 0) marquee.style.transform = 'translate3d(' + (-(drift % marqueeW)) + 'px,0,0)';
      requestAnimationFrame(mloop);
    };
  }

  /* ── Nav and project rail highlighting ───────────────────────────── */
  var navLinks = [].slice.call(document.querySelectorAll('.nav a'));
  var rail = document.getElementById('rail');
  var railLinks = rail ? [].slice.call(rail.querySelectorAll('a')) : [];
  if ('IntersectionObserver' in window) {
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['work', 'method', 'evidence', 'experience', 'contact'].forEach(function (id) {
      var s = document.getElementById(id); if (s) sio.observe(s);
    });
    var pio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        railLinks.forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('data-rail') === e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    [].forEach.call(document.querySelectorAll('.project'), function (p) { pio.observe(p); });
    var work = document.getElementById('work');
    if (work && rail) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { rail.classList.toggle('is-on', e.isIntersecting); });
      }, { rootMargin: '-40% 0px -40% 0px' }).observe(work);
    }
  }

  /* ── Pointer flourishes ──────────────────────────────────────────── */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && !reduce) {
    [].forEach.call(document.querySelectorAll('.magnetic'), function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        el.style.transform = 'translate(' + (dx * 10).toFixed(1) + 'px,' + (dy * 8).toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
    [].forEach.call(document.querySelectorAll('.instrument, .cell'), function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ── Range inputs paint their own progress ───────────────────────── */
  function paintRange(r) {
    var p = (r.value - r.min) / (r.max - r.min) * 100;
    r.style.setProperty('--p', p + '%');
  }
  [].forEach.call(document.querySelectorAll('input[type="range"]'), function (r) {
    paintRange(r);
    r.addEventListener('input', function () { paintRange(r); });
  });
  window.RJ.paintRange = paintRange;

  /* ── Source links ────────────────────────────────────────────────── */
  [].forEach.call(document.querySelectorAll('[data-repo]'), function (a) {
    var url = REPOS[a.getAttribute('data-repo')];
    if (url) { a.href = url; a.hidden = false; }
  });

  /* ── Lightbox ────────────────────────────────────────────────────── */
  var lb = document.getElementById('lightbox');
  if (lb && lb.showModal) {
    var img = document.getElementById('lb-img');
    var cap = document.getElementById('lb-cap');
    var cnt = document.getElementById('lb-count');
    var frame = document.getElementById('lb-frame');
    var set = [], at = 0;
    var paint = function () {
      var it = set[at];
      img.src = it[0];
      img.alt = it[1];
      cap.textContent = it[1];
      cnt.textContent = (at + 1) + ' / ' + set.length;
      frame.scrollTop = 0;
    };
    var step = function (d) { at = (at + d + set.length) % set.length; paint(); };
    [].forEach.call(document.querySelectorAll('[data-gallery]'), function (b) {
      b.addEventListener('click', function () {
        set = GALLERY[b.getAttribute('data-gallery')] || [];
        if (!set.length) return;
        at = 0; paint(); lb.showModal();
      });
    });
    document.getElementById('lb-prev').addEventListener('click', function () { step(-1); });
    document.getElementById('lb-next').addEventListener('click', function () { step(1); });
    document.getElementById('lb-close').addEventListener('click', function () { lb.close(); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    });
  } else {
    [].forEach.call(document.querySelectorAll('[data-gallery]'), function (b) { b.hidden = true; });
  }

  /* ── Copy the email address ──────────────────────────────────────── */
  var copy = document.getElementById('copy-mail');
  if (copy) {
    copy.addEventListener('click', function () {
      var addr = 'richajoshi66@gmail.com';
      var ok = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy address'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(ok, function () {});
      else {
        var ta = h('textarea', { class: 'vh' }); ta.value = addr; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); ok(); } catch (e) {}
        ta.remove();
      }
    });
  }

  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
