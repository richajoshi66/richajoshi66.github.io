/* The evidence matrix. Each mark is a capability that one system demonstrates,
   with the sentence that proves it. 2 = central to the system, 1 = present and tested. */
(function () {
  'use strict';
  var RJ = window.RJ;
  var table = document.getElementById('matrix');
  if (!RJ || !table) return;
  var h = RJ.h;

  var COLS = [
    ['driftline', 'Driftline'], ['portcullis', 'Portcullis'], ['fieldwise', 'Fieldwise'],
    ['switchboard', 'Switchboard'], ['plimsoll', 'Plimsoll'], ['trialsieve', 'TrialSieve']
  ];

  var GROUPS = [
    ['AI and machine learning', [
      ['Classical ML, validation, calibration', {
        driftline: [2, 'Gradient boosting behind a leakage audit and chronological folds, calibrated, with a holdout of 23,920 orders that is scored exactly once.'],
        fieldwise: [1, 'A logistic regression turns three checkable signals into a calibrated probability for every extracted field.']
      }],
      ['Evaluation with reproducible numbers', {
        driftline: [2, 'A pre-registered holdout test and 80 graded scenarios. CI re-runs them and fails if a number changes.'],
        portcullis: [2, 'A red-team harness drives a public agent-security benchmark and an attack lab through the real gateway.'],
        fieldwise: [2, 'Model replies are recorded and replayed, so every results table reproduces without an API key.'],
        switchboard: [2, 'Eighty simulated callers, graded by what the database holds afterwards and not by another model’s opinion.'],
        plimsoll: [1, 'Eleven golden vectors, matched digit for digit by a second implementation in Python.'],
        trialsieve: [2, 'Every committed run is rescored against the official TREC relevance judgments on each pull request.']
      }],
      ['Schema-enforced LLM outputs', {
        fieldwise: [2, 'Schema-constrained extraction validated against typed models, with normalisation covered by property tests.'],
        driftline: [1, 'Planner options are structured data, priced and checked by code before a person ever sees them.'],
        switchboard: [1, 'Tool arguments are validated; a name or number the caller never said is refused, whatever the model claims.']
      }],
      ['Retrieval and ranking', {
        trialsieve: [2, 'BM25 and PostgreSQL full-text baselines scored with NDCG@10 on the TREC Clinical Trials tracks, choices made on 2021 and tested on 2022.'],
        driftline: [1, 'Case memory: earlier decisions on similar cases, chosen by structured similarity, each match shown with its reasons.']
      }],
      ['Tracing, cost and latency', {
        driftline: [2, 'OpenTelemetry spans on every node, tool and model call, a cost ledger, and a budget enforced before the call is made.'],
        switchboard: [2, 'Every turn is timed per stage. Encoding only what the caller said cut hearing a turn from 4.1 s to 0.8 s.'],
        fieldwise: [1, 'A leaderboard reports cost per 1,000 pages from published prices, beside accuracy with its interval.'],
        portcullis: [1, 'The latency the gateway adds is measured: 52 ms at p50 and 79 ms at p95 per allowed call.']
      }]
    ]],
    ['Agentic systems', [
      ['Tool calling and orchestration', {
        driftline: [2, 'A LangGraph case graph: parallel investigators, a planner, and checkpoints in PostgreSQL so a run can resume in another process.'],
        portcullis: [2, 'A transparent MCP proxy, tested with the official SDK’s client and server in both protocol eras.'],
        switchboard: [2, 'A voice agent whose tools find slots, hold them, read bookings back and hand emergencies to a person.']
      }],
      ['Human approval by design', {
        driftline: [2, 'The graph pauses for a person and resumes hours later without repeating anything. Nobody can approve above their limit.'],
        portcullis: [2, 'Held calls wait in an approvals inbox. An approval grants exactly one call, once, and nobody approves their own.'],
        fieldwise: [2, 'A review workbench where only the doubtful fields reach a person, with the evidence behind each score.'],
        switchboard: [1, 'No booking is made, moved or cancelled without a clear yes to a read-back spoken by code.']
      }],
      ['Guardrails and agent security', {
        portcullis: [2, 'Session labels, tool pinning, CEL policies that fail closed, and a tamper-evident audit chain.'],
        driftline: [2, 'Every action is checked three times. A planner built to break the rules got nothing through in 80 scenarios.'],
        switchboard: [1, 'Callers can see and change only their own bookings, and the model cannot book at all.'],
        fieldwise: [1, 'Webhooks are signed with HMAC and a timestamp; deployed targets must be https on public addresses.']
      }]
    ]],
    ['Full-stack and platform', [
      ['Product UI in React, accessible', {
        driftline: [2, 'A live console of four screens, with Playwright journeys and axe checks for WCAG 2.2 AA in light and dark.'],
        fieldwise: [2, 'A keyboard-first review workbench, designed in two themes and tested at 1440 and 400 pixels wide.'],
        plimsoll: [2, 'A Next.js app on its own design system, where every number drills down to the row that produced it.'],
        portcullis: [1, 'A React dashboard: live feed, approvals inbox, and a diff view for tools whose definitions changed.'],
        switchboard: [1, 'A call page with a live transcript and stage timings, recorded calls, and a staff console.']
      }],
      ['Database integrity and concurrency', {
        switchboard: [2, 'An exclusion constraint makes double-booking impossible for any writer. Two hundred concurrent callers, one booking.'],
        plimsoll: [2, 'An append-only ledger the database enforces, forced row-level security per tenant, and totals for any point in time.'],
        fieldwise: [1, 'A job queue claimed with SKIP LOCKED and a lease, plus optimistic concurrency between reviewers.'],
        driftline: [1, 'An event log with a transactional outbox, and idempotency keys on every side effect.']
      }],
      ['APIs, contracts and integration', {
        plimsoll: [2, 'An OpenAPI contract generated from code. A test suite tries every operation without a session and as another tenant.'],
        fieldwise: [1, 'Signed webhooks written to an outbox in the same transaction as the change, delivered with retries.'],
        portcullis: [1, 'A command-line tool that verifies audit trails and dry-runs a candidate policy against recorded traffic.'],
        driftline: [1, 'Signed guest sessions with CSRF protection and a live event stream.']
      }],
      ['Real-time and event-driven', {
        driftline: [2, 'Fifty-six days of real orders replayed at 60 times speed through an event log, scored as each event lands.'],
        switchboard: [2, 'A LiveKit voice pipeline with interruptions, local speech models, and timing for every stage.'],
        portcullis: [1, 'A live feed of every tool call with its decision, its rule and the policy version.'],
        fieldwise: [1, 'Uploads are queued, read by a worker and announced to other systems by webhook.']
      }],
      ['Performance and load', {
        plimsoll: [2, 'On 100,000 legs: up to 112,000 legs imported and calculated a minute, and totals by customer in 61 ms at p95.'],
        driftline: [1, 'A load test found a queueing fault. After the fix, readers saw p95 under 120 ms while ingestion ran at 240 times speed.'],
        portcullis: [1, 'The Worker bundle is held under 1 MiB gzipped by a check in CI.']
      }],
      ['Cloud, edge and delivery', {
        portcullis: [2, 'Cloudflare Workers with Durable Objects, D1, Queues and R2, tested locally in the real runtime.'],
        driftline: [1, 'Container images and a compose stack built and exercised in CI, plus an edge Worker.'],
        fieldwise: [1, 'Images are scanned and published with an SBOM and build provenance on every passing commit.'],
        switchboard: [1, 'A single container image with its own smoke test, and limits that keep a public demo from running away.']
      }]
    ]]
  ];

  var card = document.getElementById('proofcard');
  var kEl = document.getElementById('proof-k');
  var tEl = document.getElementById('proof-t');
  var aEl = document.getElementById('proof-a');
  var current = null, n = 0;

  function pick(btn, pin) {
    if (current === btn && !pin) return;
    if (current) current.classList.remove('is-on');
    current = btn; btn.classList.add('is-on');
    kEl.textContent = btn.getAttribute('data-cap') + ' · ' + btn.getAttribute('data-name');
    tEl.textContent = btn.getAttribute('data-proof');
    aEl.hidden = false;
    aEl.href = '#' + btn.getAttribute('data-col');
    aEl.firstChild.textContent = 'Open ' + btn.getAttribute('data-name');
    card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap');
    var col = btn.getAttribute('data-col');
    [].forEach.call(table.querySelectorAll('[data-c]'), function (c) { c.classList.toggle('is-col', c.getAttribute('data-c') === col); });
  }

  var thead = h('thead', null, h('tr', null,
    h('th', { scope: 'col', text: 'Capability' }),
    COLS.map(function (c) { return h('th', { scope: 'col', 'data-c': c[0] }, h('a', { href: '#' + c[0], text: c[1] })); })));
  table.appendChild(thead);

  var tbody = h('tbody');
  GROUPS.forEach(function (g) {
    tbody.appendChild(h('tr', { class: 'grp' }, h('th', { colspan: COLS.length + 1, scope: 'colgroup', text: g[0] })));
    g[1].forEach(function (row) {
      var tr = h('tr', null, h('th', { scope: 'row', text: row[0] }));
      COLS.forEach(function (c) {
        var cell = row[1][c[0]];
        var td = h('td', { 'data-c': c[0] });
        if (cell) {
          var b = h('button', {
            type: 'button', class: 'mk mk--' + cell[0], 'data-col': c[0], 'data-name': c[1], 'data-cap': row[0], 'data-proof': cell[1],
            'aria-label': c[1] + ', ' + row[0] + (cell[0] === 2 ? ', central' : ', present') + '. ' + cell[1]
          }, h('i'));
          b.style.setProperty('--i', n++);
          b.addEventListener('mouseenter', function () { pick(b); });
          b.addEventListener('focus', function () { pick(b); });
          b.addEventListener('click', function () { pick(b, true); });
          td.appendChild(b);
        } else {
          td.appendChild(h('span', { class: 'mk mk--0', 'aria-hidden': 'true' }, h('i')));
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  });
  table.appendChild(tbody);
})();
