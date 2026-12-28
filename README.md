# Portfolio site

Live at <https://richajoshi66.github.io/>.

A single static page: `index.html`, one stylesheet, eight small scripts, self-hosted fonts.
No framework, no build step, no third-party requests.

## Look at it

Double-click `index.html`, or serve the folder:

```sh
python -m http.server 8080      # then open http://localhost:8080
```

## How it is published

GitHub Pages serves the `main` branch of this repository as it is; there is nothing to build.
Pushing to `main` updates the site within a minute or two.

The résumé at `assets/docs/Richa_Joshi_Resume.pdf` is the public copy, without a phone number.
When the résumé changes, export a new public copy; do not drop the full one in.

## Change things

| To change | Edit |
|---|---|
| Any wording, the order of sections | `index.html` |
| Colours, type, spacing (tokens are at the top) | `assets/css/site.css` |
| "Source" links: the repositories are private, so the links are hidden. Paste a URL to show one | `REPOS` at the top of `assets/js/site.js` |
| Screenshots in the "See the real console" galleries | `GALLERY` in `assets/js/site.js`, images in `assets/img/` |
| The capability matrix and its evidence sentences | `assets/js/matrix.js` |
| A demo's data | the matching `assets/js/demo-*.js`; each file names its source at the top |

## Where the numbers come from

Every figure on the page is copied from a project's README or committed evaluation results.
If a result changes in a repository, change it here too.

| Number | Source |
|---|---|
| 44.6% against 33.5%, 23,920 orders, 348 hours | `driftline/ml/reports/holdout.json` |
| 80 hostile scenarios, the options and refusals in the Driftline demo | `driftline/README.md`, `docs/screenshots/replay-hostile-*.png` |
| 4 of 4 attacks, 52 ms and 79 ms, the rule names in the Portcullis demo | `portcullis/README.md`, `harness/policies/lab.yaml` |
| 98.4%, and the review curve in the Fieldwise demo | `fieldwise/README.md`, `apps/api/evals/results/confidence-cord-mild.json` |
| 200 callers, 31 of 31 calls, 4.1 s to 0.8 s | `switchboard/README.md` |
| The Plimsoll calculation, 486 factors, 112,000 legs a minute, 61 ms | `plimsoll/README.md`, `packages/factors/data/uk-ghg-202{5,6}.json` |
| NDCG@10 of 0.281 | `trialsieve/README.md` |
| 155 rules, 55 decision records, 1,400+ tests | counted from each repository's `AGENTS.md`, `docs/adr/` and test files on 28 Dec 2026 |
| Experience figures | the résumé |

Order data in the Driftline panel: Brazilian E-Commerce Public Dataset by Olist, CC BY-NC-SA 4.0.
Emission factors in the Plimsoll panel: contains public sector information licensed under the
Open Government Licence v3.0.

## Fonts

Archivo, Newsreader and JetBrains Mono, each under the SIL Open Font Licence
(`assets/fonts/LICENSE-*.txt`).
