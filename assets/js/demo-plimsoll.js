/* Plimsoll, in miniature. One road leg, calculated the way the engine does it:
   whole-number fractions, one rounding (half to even, six decimals of a kilogram),
   and a total that is the sum of its rows. Factors: UK Government, 2025 and 2026. */
(function () {
  'use strict';
  var RJ = window.RJ;
  var box = document.getElementById('demo-plimsoll');
  if (!RJ || !box) return;

  var big = typeof BigInt === 'function' ? BigInt : function (n) { return Number(n); };
  var ZERO = big(0), ONE = big(1), TWO = big(2);

  /* kg CO2e per tonne-km, as integers over 100,000 */
  var EDITIONS = {
    2025: { ttw: 7703, wtt: 1799, name: 'UK 2025' },
    2026: { ttw: 7835, wtt: 1799, name: 'UK 2026' }
  };
  var ROW = { ttw: '27_304_3132_14_1', wtt: '28_907_3132_14_1' };

  /* numerator / denominator, rounded half to even, as a whole number */
  function roundHalfEven(num, den) {
    var q = num / den, r = num % den;
    if (typeof q === 'number') { q = Math.floor(q); r = num - q * den; }
    var twice = r * TWO;
    if (twice > den || (twice === den && q % TWO !== ZERO)) q = q + ONE;
    return q;
  }
  /* mass in tenths of a tonne, distance in km, factor in 1e-5 kg per tonne-km → millionths of a kg */
  function microKg(massTenths, km, factor) {
    var num = big(massTenths) * big(km) * big(105) * big(factor);   /* × 1.05, × factor */
    return roundHalfEven(num, big(100));                            /* ÷ (10 × 100 × 100000) × 1,000,000 */
  }
  function showMicro(v) {
    var s = v.toString();
    while (s.length < 7) s = '0' + s;
    return s.slice(0, -6).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + s.slice(-6);
  }
  function showTenths(n) {
    var whole = Math.floor(n / 10), frac = n % 10;
    return String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac ? '.' + frac : '');
  }
  function showFactor(f) { return '0.' + ('00000' + f).slice(-5); }

  var mass = document.getElementById('pl-mass');
  var dist = document.getElementById('pl-dist');
  var hull = document.getElementById('pl-hull');
  var el = {
    massv: document.getElementById('pl-massv'), distv: document.getElementById('pl-distv'),
    act: document.getElementById('pl-act'), acts: document.getElementById('pl-acts'),
    ttw: document.getElementById('pl-ttw'), ttws: document.getElementById('pl-ttws'),
    wtt: document.getElementById('pl-wtt'), wtts: document.getElementById('pl-wtts'),
    tot: document.getElementById('pl-tot'), out: document.getElementById('pl-out')
  };
  var edition = 2026;

  /* containers on deck: more of them as the load grows */
  var boxesEl = document.getElementById('pl-boxes'), boxes = [];
  (function () {
    var NS = 'http://www.w3.org/2000/svg', COLS = 9, ROWS = 3, bw = 23, bh = 11, x0 = 64, deck = 76;
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('x', x0 + c * (bw + 2)); rect.setAttribute('y', deck - (r + 1) * (bh + 1.5));
      rect.setAttribute('width', bw); rect.setAttribute('height', bh); rect.setAttribute('rx', 1.2);
      var k = (c * 7 + r * 5) % 11;
      rect.setAttribute('class', 'pl-box' + (k === 0 || k === 6 ? ' is-sig' : (k === 3 ? ' is-ice' : '')));
      boxesEl.appendChild(rect); boxes.push(rect);
    }
  })();

  function set(node, text) {
    if (node.textContent === text) return;
    node.textContent = text;
    node.classList.remove('tick'); void node.offsetWidth; node.classList.add('tick');
  }

  function total(m, d, ed) {
    var e = EDITIONS[ed];
    var ttw = microKg(m, d, e.ttw), wtt = microKg(m, d, e.wtt);
    return { ttw: ttw, wtt: wtt, sum: ttw + wtt };
  }

  function update() {
    var m = parseInt(mass.value, 10), d = parseInt(dist.value, 10);
    var e = EDITIONS[edition];
    var now = total(m, d, edition);
    var other = total(m, d, edition === 2026 ? 2025 : 2026);

    el.massv.textContent = showTenths(m) + ' t';
    el.distv.textContent = showTenths(d * 10) + ' km';
    set(el.act, showTenths(m * d) + ' tonne-km');
    el.acts.textContent = showTenths(m) + ' × ' + showTenths(d * 10);
    set(el.ttw, showMicro(now.ttw) + ' kg');
    el.ttws.textContent = showFactor(e.ttw) + ' per tonne-km · ' + e.name + ' · row ' + ROW.ttw;
    set(el.wtt, showMicro(now.wtt) + ' kg');
    el.wtts.textContent = showFactor(e.wtt) + ' per tonne-km · ' + e.name + ' · row ' + ROW.wtt;
    set(el.tot, showMicro(now.sum) + ' kg CO₂e');

    var diff = now.sum > other.sum ? now.sum - other.sum : other.sum - now.sum;
    var golden = m === 185 && d === 640;
    if (edition === 2026 && golden) {
      el.out.innerHTML = '<b>This is Plimsoll’s golden vector.</b> 1,197.698880 kg, matched to the last digit by a second implementation in Python. Drag the load and watch the line.';
    } else if (edition === 2026) {
      el.out.innerHTML = 'Computed in your browser with exact fractions and one rounding. A year earlier the same leg came to <b>' + showMicro(other.sum) + ' kg</b>, and that report still says so.';
    } else {
      el.out.innerHTML = '<b>Dated a year earlier, the 2025 factors apply.</b> The answer differs by ' + showMicro(diff) + ' kg, and it is still the answer that was reported then. A new factor never rewrites an old number.';
    }

    /* the hull sits lower as the load grows; at 26 t the water meets the mark */
    var load = (m - 5) / 255;
    hull.style.transform = 'translateY(' + (-16 + load * 32).toFixed(1) + 'px)';
    var shown = Math.round(2 + load * (boxes.length - 2));
    boxes.forEach(function (b, i) { b.classList.toggle('is-on', i < shown); });
  }

  [].forEach.call(box.querySelectorAll('[data-edition]'), function (b) {
    b.addEventListener('click', function () {
      edition = parseInt(b.getAttribute('data-edition'), 10);
      [].forEach.call(box.querySelectorAll('[data-edition]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      update();
    });
  });
  mass.addEventListener('input', update);
  dist.addEventListener('input', update);
  update();
})();
