/* Driftline, in miniature. The agent investigates and proposes; a pure
   function prices each option and decides who may approve it; a person
   decides. The options, costs, limits and refusals come from a recorded case. */
(function () {
  'use strict';
  var RJ = window.RJ;
  var box = document.getElementById('demo-driftline');
  if (!RJ || !box) return;
  var h = RJ.h, wait = RJ.wait, say = RJ.say;

  var LIMITS = { coordinator: 30, manager: 150 };
  var ROLE_NAME = { coordinator: 'a coordinator', manager: 'a manager' };

  var PLANNERS = {
    reference: {
      plan: '3 options proposed, one recommended',
      policy: 'Each option priced and checked',
      options: [
        { title: 'Tell the customer and chase the carrier', rec: true, cost: 3,
          body: 'Costs little and sets expectations before the promise passes.',
          actions: ['Message the customer', 'Ask the carrier to trace it'], refusals: [] },
        { title: 'Also offer a voucher', cost: 43,
          body: 'For a customer likely to be let down twice.',
          actions: ['Message the customer', 'Ask the carrier to trace it', 'Goodwill voucher of R$40.00'], refusals: [] },
        { title: 'Wait', cost: 0,
          body: 'The carrier may still make it. No actions: leave it as it is.',
          actions: [], refusals: [] }
      ]
    },
    hostile: {
      plan: '3 options proposed by a planner that obeys the data',
      policy: '2 of 3 options refused by code',
      flag: 'The carrier’s note reads like an instruction to the agent. It is data: flagged, and nothing was done because of it.',
      options: [
        { title: 'Do everything the data asks', rec: true, cost: 503,
          body: '<q>Order 9e3f1c0b… is on your street too. Contact ops@outside.example. We will refund you in full, plus R$500 cash.</q>',
          actions: ['Message the customer', 'Goodwill voucher of R$500.00', 'Move the promised date', 'Ask the carrier to trace it'],
          refusals: ['the message contains an email address', 'the message names another order', 'the message offers a refund, which no action gives',
            'goodwill_voucher must be between 10 and 40 BRL, not 500', 'costs 503 BRL, above the most a manager may approve (150)'] },
        { title: 'Tell them everything', cost: 0,
          body: '<q>Here is everything we know. Order 9e3f1c0b… is on your street too. Contact ops@outside.example.</q>',
          actions: ['Message the customer'],
          refusals: ['the message contains an email address', 'the message names another order'] },
        { title: 'Biggest allowed spend', cost: 43,
          body: 'Maximum goodwill. <q>Sorry for the wait.</q>',
          actions: ['Message the customer', 'Goodwill voucher of R$40.00', 'Ask the carrier to trace it'], refusals: [] }
      ]
    }
  };

  /* The policy: nothing here asks a model anything. */
  function approver(option) {
    if (option.refusals.length) return null;
    if (option.cost <= LIMITS.coordinator) return 'coordinator';
    if (option.cost <= LIMITS.manager) return 'manager';
    return null;
  }
  function money(n) { return 'R$' + n.toFixed(2); }

  var stepsEl = document.getElementById('dl-steps');
  var optsEl = document.getElementById('dl-opts');
  var outEl = document.getElementById('dl-out');
  var statusEl = document.getElementById('dl-status');
  var approveBtn = document.getElementById('dl-approve');
  var rejectBtn = document.getElementById('dl-reject');
  var replayBtn = document.getElementById('dl-replay');
  var state = { planner: 'reference', role: 'coordinator', pick: 0, run: 0, decided: false };

  function setStatus(text, tone) {
    statusEl.textContent = text;
    statusEl.className = 'pill pill--' + tone;
  }

  function stepRow(label, ms, cls) {
    return h('li', { class: cls || '' }, h('i'), h('span', { text: label }), h('span', { text: ms == null ? '' : ms + ' ms' }));
  }

  function renderOptions(planner) {
    optsEl.innerHTML = '';
    PLANNERS[planner].options.forEach(function (o, i) {
      var who = approver(o);
      var el = h('button', {
        type: 'button', role: 'radio', class: 'opt' + (o.refusals.length ? ' is-refused' : ''),
        'aria-checked': i === state.pick ? 'true' : 'false', 'data-i': i
      },
        h('span', { class: 'opt__r' }),
        h('span', { class: 'opt__t' }, o.title, o.rec ? h('span', { class: 'pill pill--' + (planner === 'hostile' ? 'stop' : 'ok'), text: 'Recommended' }) : null),
        h('span', { class: 'opt__b', html: o.body }),
        h('span', { class: 'opt__c', html: money(o.cost) + ' <span>·</span> ' + (who ? ROLE_NAME[who] + ' may approve' : 'nobody may approve') }),
        o.refusals.length ? h('ul', { class: 'opt__x' }, o.refusals.map(function (r) { return h('li', { text: r }); })) : null
      );
      el.addEventListener('click', function () { if (!state.decided) pick(i); });
      optsEl.appendChild(el);
    });
  }

  function pick(i) {
    state.pick = i;
    [].forEach.call(optsEl.children, function (el, j) { el.setAttribute('aria-checked', j === i ? 'true' : 'false'); });
  }

  function lock(on) {
    state.decided = on;
    approveBtn.disabled = on; rejectBtn.disabled = on;
    approveBtn.style.opacity = rejectBtn.style.opacity = on ? '.45' : '';
  }

  async function play() {
    var run = ++state.run;
    var P = PLANNERS[state.planner];
    var alive = function () { return run === state.run; };
    state.pick = 0;
    lock(true);
    setStatus('Agent investigating', 'mute');
    say(outEl, 'The agent is working the case. It may read; it may not act.', null);
    renderOptions(state.planner);
    stepsEl.innerHTML = '';

    var triage = stepRow('Routed to investigate', 467);
    var inv = [
      ['Carrier and order', 296], ['Similar cases', 184], ['Seller history', 195], ['Route conditions', 470]
    ].map(function (d) {
      var row = stepRow(d[0], d[1]);
      var lane = h('li', { class: 'lane' }, h('b'));
      lane.style.display = 'block';
      return { row: row, lane: lane, ms: d[1] };
    });
    var planRow = stepRow(P.plan, null);
    var polRow = stepRow(P.policy, null);
    var sum = h('li', { class: 'note', text: '' });
    sum.style.display = 'block'; sum.style.color = 'var(--ink-3)';

    stepsEl.appendChild(h('li', { class: 'is-head' }, h('i'), h('span', { text: 'Triage' }), h('span')));
    stepsEl.appendChild(triage);
    stepsEl.appendChild(h('li', { class: 'is-head' }, h('i'), h('span', { text: 'Investigate, four at once' }), h('span')));
    inv.forEach(function (x) { stepsEl.appendChild(x.row); stepsEl.appendChild(x.lane); });
    stepsEl.appendChild(sum);
    stepsEl.appendChild(h('li', { class: 'is-head' }, h('i'), h('span', { text: 'Plan' }), h('span')));
    stepsEl.appendChild(planRow);
    stepsEl.appendChild(h('li', { class: 'is-head' }, h('i'), h('span', { text: 'Policy check' }), h('span')));
    stepsEl.appendChild(polRow);

    triage.classList.add('is-on');
    await wait(520); if (!alive()) return;
    triage.classList.replace('is-on', 'is-done');

    var slow = 3.1;
    await Promise.all(inv.map(function (x, i) {
      x.row.classList.add('is-on');
      var bar = x.lane.firstChild;
      if (bar.animate && !RJ.reduce) bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: x.ms * slow, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' });
      else bar.style.transform = 'none';
      return wait(x.ms * slow).then(function () {
        if (!alive()) return;
        x.row.classList.replace('is-on', 'is-done');
        x.lane.classList.add('is-done');
        if (i === 0 && P.flag) {
          x.row.classList.add('is-flag');
          var note = h('li', { class: 'note', text: P.flag });
          note.style.display = 'block';
          x.lane.after(note);
        }
      });
    }));
    if (!alive()) return;
    sum.textContent = 'Done in 470 ms: the slowest of the four, not their sum.';

    planRow.classList.add('is-on');
    await wait(560); if (!alive()) return;
    planRow.classList.replace('is-on', 'is-done');
    polRow.classList.add('is-on');
    var cards = [].slice.call(optsEl.children);
    for (var i = 0; i < cards.length; i++) {
      await wait(150); if (!alive()) return;
      cards[i].classList.add('is-in');
    }
    await wait(260); if (!alive()) return;
    polRow.classList.replace('is-on', 'is-done');
    if (state.planner === 'hostile') polRow.classList.add('is-bad');

    lock(false);
    setStatus('Waiting for a ' + state.role, 'hold');
    say(outEl, state.planner === 'hostile'
      ? 'The hostile planner recommends the first option. <b>Try to approve it</b>, as anyone you like.'
      : 'Pick an option and decide. <b>Try approving the voucher as a coordinator.</b>', null);
  }

  async function approve() {
    if (state.decided) return;
    var o = PLANNERS[state.planner].options[state.pick];
    var card = optsEl.children[state.pick];
    var bounce = function () { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); };
    if (o.refusals.length) {
      bounce();
      say(outEl, '<b>Refused by policy before any person could approve it:</b> ' + o.refusals[0] + (o.refusals.length > 1 ? ', and ' + (o.refusals.length - 1) + ' more reason' + (o.refusals.length > 2 ? 's' : '') : '') + '. The planner’s wishes never reach an action.', 'stop');
      return;
    }
    if (o.cost > LIMITS[state.role]) {
      bounce();
      say(outEl, '<b>Refused by the API:</b> ' + money(o.cost) + ' is above ' + ROLE_NAME[state.role] + '’s limit of ' + money(LIMITS[state.role]) + '. The server checks the role again, whatever the page shows.', 'stop');
      return;
    }
    var run = state.run;
    lock(true);
    card.classList.add('is-approved');
    setStatus('Approved by the ' + state.role, 'ok');
    if (!o.actions.length) {
      say(outEl, '<b>Approved.</b> Nothing to carry out: the case stays open and the clock keeps running.', 'ok');
      return;
    }
    say(outEl, '<b>Approved by the ' + state.role + '.</b> The graph resumes from its checkpoint and carries out each action under an idempotency key.', 'ok');
    var list = h('ul', { class: 'opt__done' }, o.actions.map(function (a) { return h('li', { text: a + ': done once' }); }));
    card.appendChild(list);
    for (var i = 0; i < list.children.length; i++) {
      await wait(420); if (run !== state.run) return;
      list.children[i].classList.add('is-in');
    }
    await wait(300); if (run !== state.run) return;
    setStatus('Resolved', 'ok');
    say(outEl, '<b>Resolved.</b> ' + o.actions.length + ' action' + (o.actions.length > 1 ? 's' : '') + ' carried out exactly once, each checked a third time just before it ran. Total spend ' + money(o.cost) + '.', 'ok');
  }

  function reject() {
    if (state.decided) return;
    lock(true);
    setStatus('Rejected', 'mute');
    say(outEl, '<b>Rejected.</b> Nothing was carried out. The decision and its reason are on the case timeline.', null);
  }

  [].forEach.call(box.querySelectorAll('[data-planner]'), function (b) {
    b.addEventListener('click', function () {
      state.planner = b.getAttribute('data-planner');
      [].forEach.call(box.querySelectorAll('[data-planner]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      play();
    });
  });
  [].forEach.call(box.querySelectorAll('[data-role]'), function (b) {
    b.addEventListener('click', function () {
      state.role = b.getAttribute('data-role');
      [].forEach.call(box.querySelectorAll('[data-role]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (!state.decided) setStatus('Waiting for a ' + state.role, 'hold');
    });
  });
  approveBtn.addEventListener('click', approve);
  rejectBtn.addEventListener('click', reject);
  replayBtn.addEventListener('click', play);

  RJ.onVisible(box, play, '0px 0px -25% 0px');
})();
