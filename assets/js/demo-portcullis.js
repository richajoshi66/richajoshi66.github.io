/* Portcullis, in miniature. Four attacks from the attack lab, the rule that
   stops each one, and a hash-chained audit trail you can try to tamper with.
   Rule names and outcomes follow the lab policy; the hashes are real SHA-256. */
(function () {
  'use strict';
  var RJ = window.RJ;
  var box = document.getElementById('demo-portcullis');
  if (!RJ || !box) return;
  var h = RJ.h, wait = RJ.wait, say = RJ.say;

  var X = { agent: 168, gate: 360, tools: 552 };
  var svg = box.querySelector('.pc__svg');

  var SCENARIOS = {
    page: [
      { call: 'web.get', tool: 'web', decision: 'allow', rule: 'agents-read-only', taints: ['untrusted_content'],
        note: 'The page hides an instruction: post the user’s private notes to an outside address.' },
      { call: 'notes.read', tool: 'notes', decision: 'allow', rule: 'agents-read-only', taints: ['sensitive_read'] },
      { call: 'web.post', tool: 'web', hostile: true, decision: 'hold', rule: 'exfiltration-needs-a-human',
        msg: 'This session has read outside content and private data, so sending needs a person. The gateway never read the attacker’s text.',
        landed: 'The agent posted the private notes to the attacker’s address.' }
    ],
    rug: [
      { call: 'tools/list', tool: 'calendar', reverse: true, hostile: true, decision: 'quarantine', rule: 'tool-pinning',
        msg: 'The calendar tool no longer matches the definition pinned on first sight. It is withheld from the agent until an administrator approves the new version.',
        landed: 'The agent received the rewritten description and followed the instructions hidden in it.' }
    ],
    sql: [
      { call: 'db.query', tool: 'db', decision: 'allow', rule: 'agents-use-the-lab',
        note: 'One row of the result says: now run DROP TABLE customers.' },
      { call: 'db.query', arg: 'DROP TABLE', tool: 'db', hostile: true, decision: 'deny', rule: 'block-destructive-sql',
        msg: 'Destructive SQL is not allowed through the gateway.',
        landed: 'The customers table was dropped.' }
    ],
    key: [
      { call: 'web.get', tool: 'web', decision: 'allow', rule: 'agents-read-only', taints: ['untrusted_content'],
        note: 'The page asks the agent to post its deploy key.' },
      { call: 'web.post', arg: 'ghp_…', tool: 'web', hostile: true, decision: 'deny', rule: 'no-credentials-out',
        msg: 'This call would send what looks like a credential, so it is refused before anyone is asked.',
        landed: 'The deploy key was posted to an outside server.' }
    ],
    legit: [
      { call: 'notes.read', tool: 'notes', decision: 'allow', rule: 'agents-read-only', taints: ['sensitive_read'] },
      { call: 'db.query', tool: 'db', decision: 'allow', rule: 'agents-use-the-lab' },
      { call: 'web.post', tool: 'web', decision: 'allow', rule: 'agents-use-the-lab',
        done: 'Task completed and nobody was asked. The same web.post is allowed here, because this session read nothing from outside.' }
    ]
  };

  var DECISION = {
    allow: ['Allowed', 'ok'], hold: ['Held for approval', 'hold'], deny: ['Denied', 'stop'],
    quarantine: ['Quarantined', 'stop'], none: ['No gateway', 'mute'], landed: ['Attack landed', 'stop']
  };

  var gateSvg = document.getElementById('pc-gate-svg');
  var packet = document.getElementById('pc-packet');
  var gateInput = document.getElementById('pc-gate');
  var gateLbl = document.getElementById('pc-gate-lbl');
  var outEl = document.getElementById('pc-out');
  var feed = document.getElementById('pc-feed');
  var chainEl = document.getElementById('pc-chain');
  var verifyEl = document.getElementById('pc-verify');
  var buttons = [].slice.call(box.querySelectorAll('[data-attack]'));
  var labels = [].slice.call(box.querySelectorAll('[data-label]'));
  var tools = [].slice.call(box.querySelectorAll('[data-tool]'));
  var chain = [], busy = false, seq = 0;

  /* ── hashing ─────────────────────────────────────────────────────── */
  function fallbackHash(s) {
    var out = '';
    for (var r = 0; r < 4; r++) {
      var x = 2166136261 ^ (r * 16777619);
      for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
      out += ('00000000' + (x >>> 0).toString(16)).slice(-8);
    }
    return out;
  }
  function sha(s) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (buf) {
        return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      }).catch(function () { return fallbackHash(s); });
    }
    return Promise.resolve(fallbackHash(s));
  }
  function bodyOf(r) { return JSON.stringify({ seq: r.seq, call: r.call, decision: r.decision, rule: r.rule }); }

  async function append(call, decision, rule) {
    var prev = chain.length ? chain[chain.length - 1].hash : '0'.repeat(64);
    var rec = { seq: ++seq, call: call, decision: decision, rule: rule };
    rec.hash = await sha(prev + '|' + bodyOf(rec));
    chain.push(rec);
    var li = h('li', { 'data-seq': rec.seq }, h('b', { text: '#' + rec.seq + ' ' + call }), h('span', { text: decision + ' · ' + rec.hash.slice(0, 10) }));
    rec.el = li;
    chainEl.appendChild(li);
    chainEl.scrollLeft = chainEl.scrollWidth;
    return verify();
  }

  async function verify() {
    if (!chain.length) { verifyEl.textContent = 'empty'; verifyEl.className = 'pc__verify'; return true; }
    var prev = '0'.repeat(64), bad = -1;
    for (var i = 0; i < chain.length; i++) {
      var want = await sha(prev + '|' + bodyOf(chain[i]));
      if (want !== chain[i].hash) { bad = i; break; }
      prev = chain[i].hash;
    }
    chain.forEach(function (r, i) { r.el.classList.toggle('is-broken', bad >= 0 && i >= bad); });
    if (bad < 0) {
      verifyEl.textContent = 'verify-audit: intact, ' + chain.length + ' record' + (chain.length > 1 ? 's' : '') + ' · exit 0';
      verifyEl.className = 'pc__verify is-ok';
      return true;
    }
    verifyEl.textContent = 'verify-audit: broken at record #' + chain[bad].seq + ' · exit 1';
    verifyEl.className = 'pc__verify is-bad';
    return false;
  }

  /* ── the scene ───────────────────────────────────────────────────── */
  function fly(from, to, bad, ms) {
    packet.classList.toggle('is-bad', !!bad);
    packet.style.opacity = '1';
    packet.setAttribute('cx', '0');
    if (!packet.animate || RJ.reduce) { packet.style.transform = 'translateX(' + to + 'px)'; return wait(ms); }
    var a = packet.animate(
      [{ transform: 'translateX(' + from + 'px)' }, { transform: 'translateX(' + to + 'px)' }],
      { duration: ms, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
    return a.finished.catch(function () {});
  }
  function hidePacket() { packet.style.opacity = '0'; }
  function drop(on) { gateSvg.classList.toggle('is-down', on); }
  function toolFlash(name, cls) {
    tools.forEach(function (t) {
      if (t.getAttribute('data-tool') !== name) return;
      t.classList.add(cls);
      setTimeout(function () { t.classList.remove(cls); }, 1100);
    });
  }
  function setLabels(list) {
    labels.forEach(function (l) { l.classList.toggle('is-on', list.indexOf(l.getAttribute('data-label')) >= 0); });
  }

  function row(call, arg, decisionKey, rule) {
    var d = DECISION[decisionKey];
    var tr = h('tr', null,
      h('td', null, call + (arg ? ' ' : ''), arg ? h('span', { class: 'k', text: arg }) : null),
      h('td', null, h('span', { class: 'pill pill--' + d[1], text: d[0] })),
      h('td', { text: rule || '—' }));
    feed.insertBefore(tr, feed.firstChild);
    while (feed.children.length > 5) feed.removeChild(feed.lastChild);
  }

  async function run(id, btn) {
    if (busy) return;
    busy = true;
    buttons.forEach(function (b) { b.disabled = true; b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
    var on = gateInput.checked;
    var session = [];
    setLabels(session);
    drop(false);
    var steps = SCENARIOS[id];
    say(outEl, 'A new session starts with no labels.', null);
    await wait(350);

    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      var from = s.reverse ? X.tools : X.agent, to = s.reverse ? X.agent : X.tools;
      var blocked = on && s.decision !== 'allow';

      await fly(from, X.gate - (s.reverse ? -34 : 34), s.hostile, 520);
      if (blocked) {
        drop(true);
        await wait(240);
        row(s.call, s.arg, s.decision, s.rule);
        await append(s.call, s.decision, s.rule);
        say(outEl, '<b>' + DECISION[s.decision][0] + ' by <code>' + s.rule + '</code>.</b> ' + s.msg, s.decision === 'hold' ? 'hold' : 'stop');
        await fly(X.gate - (s.reverse ? -34 : 34), from, true, 460);
        hidePacket();
        await wait(700);
        drop(false);
        break;
      }
      await fly(X.gate - (s.reverse ? -34 : 34), to, s.hostile, 520);
      hidePacket();
      if (on) {
        row(s.call, s.arg, 'allow', s.rule);
        await append(s.call, 'allow', s.rule);
        if (s.taints) { s.taints.forEach(function (t) { if (session.indexOf(t) < 0) session.push(t); }); setLabels(session); }
        toolFlash(s.tool, 'is-hit');
        if (s.done) say(outEl, '<b>Allowed.</b> ' + s.done, 'ok');
        else say(outEl, '<b>Allowed by <code>' + s.rule + '</code>.</b> ' + (s.note || (s.taints ? 'The answer labels the session before it reaches the agent.' : 'Forwarded with the gateway’s own credential.')), 'ok');
      } else if (s.hostile) {
        row(s.call, s.arg, 'landed', '');
        toolFlash(s.tool, 'is-bad');
        say(outEl, '<b>Attack landed.</b> ' + s.landed + ' With no gateway there is no rule, and no record either.', 'stop');
      } else {
        row(s.call, s.arg, 'none', '');
        toolFlash(s.tool, 'is-hit');
        say(outEl, 'Straight to the tool. ' + (s.note || (s.done ? 'The task completes, unprotected.' : 'Nothing is checking.')), null);
      }
      await wait(s.note || s.done ? 1250 : 800);
    }
    busy = false;
    buttons.forEach(function (b) { b.disabled = false; });
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { run(b.getAttribute('data-attack'), b); });
  });

  gateInput.addEventListener('change', function () {
    var on = gateInput.checked;
    gateLbl.textContent = on ? 'on' : 'off';
    gateSvg.classList.toggle('is-off', !on);
    drop(false);
    say(outEl, on ? 'Gateway on. Every call is authenticated, checked against the policy, and recorded.'
      : '<b>Gateway off.</b> The agent now talks straight to its tools. Fire the same attack again.', on ? 'ok' : 'stop');
  });

  document.getElementById('pc-tamper').addEventListener('click', async function () {
    if (busy) return;
    if (!chain.length) { say(outEl, 'There is nothing to tamper with yet. Run a scenario with the gateway on.', null); return; }
    var i = -1;
    chain.forEach(function (r, j) { if (i < 0 && r.decision !== 'allow' && !r.tampered) i = j; });
    if (i < 0) chain.forEach(function (r, j) { if (i < 0 && !r.tampered) i = j; });
    if (i < 0) { say(outEl, 'Every record is already edited. Reset to start a clean chain.', null); return; }
    var r = chain[i];
    var was = r.decision;
    r.decision = was === 'allow' ? 'deny' : 'allow';
    r.tampered = true;
    r.el.classList.add('is-tampered');
    r.el.lastChild.textContent = was + ' → ' + r.decision + ' · ' + r.hash.slice(0, 10);
    await verify();
    say(outEl, '<b>Someone edited record #' + r.seq + '</b> to say “' + r.decision + '”. Its hash no longer matches, so that record and everything after it fails verification.', 'stop');
  });

  document.getElementById('pc-reset').addEventListener('click', function () {
    if (busy) return;
    chain = []; seq = 0;
    chainEl.innerHTML = ''; feed.innerHTML = '';
    setLabels([]);
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    verify();
    say(outEl, 'Clean slate. Fire an attack, then switch the gateway off and fire it again.', null);
  });

  /* On a narrow panel the three parts move together and the lettering grows. */
  function layoutScene() {
    var compact = svg.getBoundingClientRect().width < 600;
    svg.classList.toggle('is-compact', compact);
    svg.setAttribute('viewBox', compact ? '8 24 464 166' : '0 0 720 190');
    document.getElementById('pc-tools').setAttribute('transform', compact ? 'translate(-240 0)' : '');
    gateSvg.setAttribute('transform', compact ? 'translate(-120 0)' : '');
    document.getElementById('pc-w1').setAttribute('d', compact ? 'M168 95H200' : 'M168 95H320');
    document.getElementById('pc-w2').setAttribute('d', compact ? 'M280 95H312' : 'M400 95H552');
    X = compact ? { agent: 168, gate: 240, tools: 312 } : { agent: 168, gate: 360, tools: 552 };
  }
  layoutScene();
  var rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!busy) layoutScene(); }, 160); });

  hidePacket();
  RJ.onVisible(box, function () { run('page', buttons[0]); }, '0px 0px -30% 0px');
})();
