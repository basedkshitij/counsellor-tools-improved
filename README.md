# Counsellor tools

Small browser tools for making personalised learner documents. No server and no build step: GitHub Pages serves the files as they are.

## Folders

- `index.html` – the home page that lists every tool.
- `handout/` – the learner handout builder (7-page guide, saved as a PDF). Course, specialisation, budget and goal are dropdowns (goals change with the specialisation; "Other" lets you type). Picking a university and programme fills the fee, per-semester fee, approvals, EMI and "why it fits" from `data/programmes.json`, or from a Google Sheet when `data/config.json` has a `sheet_csv` link. The first EMI date (5th of next month) prints with an asterisk saying it isn't confirmed. Notes to the learner rotate between 9 versions; edit them in `NOTES` in `handout/index.html`, and the goal lists in `GOALS`, the team in `TEAM`. Under "Pages to include", "Benefits handbook" (off until ticked) adds the 5-page College Vidya benefits handbook after the guide, with the chosen advisor's name and number; its words are in `handout/benefits.js` and its look in `handout/benefits.css`.
- `report/` – the detailed learner report. Section 1 takes the learner's details (WhatsApp reply, form answers, notes or transcript) and copies the transcript prompt and the research prompt with those details already in them. Then paste an intake ([LEARNER], [UNIVERSITY], [OTHERS], [WHY] blocks) and it builds a Herin-style report. `engine.js` reads the intake and makes the pages, `prompts.js` holds the call questions and AI prompts, `samples.js` the blank template and two made-up test profiles.
- `hub/` – the University hub. `hub/data/universities.json` holds one record per university (course-list fields plus the full research for researched ones), and `hub/pdfs/` a counsellor brief PDF for each researched university. The page reads only that file, so updating a university means replacing its record and its PDF.
- `showcase/` – the counsellor decision brief. Set a programme, learner budget, specialisation and top priority; choose from 11 presentation themes; and present the shortlist with cost comparisons, evidence freshness, trade-offs and practical verification steps. It does not save learner details to a server.
- `cadences/` – follow-up cadences. `cadences.js` holds the 13 learner situations and their day-by-day WhatsApp, email and call steps, with {placeholders}; edit messages there. The page remembers the advisor's name and number (in `cvAdvisor`, shared with the handout) and profile and form links (in `cvCadence`). Test it with `node cadences/cadences.test.js`.
- `fee-watch/` – the daily fee check. Every morning at 9:00 India time `.github/workflows/fee-watch.yml` runs `check.mjs`, which reads the official fee pages listed in `watch.json` (9 priority universities) and compares the rupee amounts with the confirmed ones in `baseline.json`. New or missing amounts are flagged in `status.json` and shown on `fee-watch/index.html`; a difference turns red only when it shows on two checks in a row. When one turns red, the workflow opens or comments on the issue "Fee changes to confirm" and mentions the repo owner, so GitHub sends an email; the issue closes by itself once every change is confirmed. It never edits the hub. To confirm a change, run the Fee check workflow by hand from the Actions tab with the university id (or `all`). Add a page or a university in `watch.json`. Test it with `node fee-watch/check.test.mjs`.
- `shared/reply.js` – reads a learner's reply to the 13-question WhatsApp questionnaire (numbered, unnumbered in order, or the AI prompt's labelled output) and turns it into fields. Used by `report/`. Runs only in the browser. Test it with `node shared/reply.test.js`.
- `scholarship/` – the scholarship offer maker. Pick a university and programme, tick the scholarships, and it makes a 2-page College Vidya offer PDF. Offer style: option 1 opens with the scholarship, option 2 with the lowest fee (it picks the payment discount that gets there). `engine.js` does the sums and pages, `offer.css` the look. The offer is always College Vidya's own: no university logos, crests or letterheads.
- `data/scholarships.json` – fees, scholarships, payment discounts and one-time charges for the 9 priority universities, with the date each was checked (`checked`). `till` is the last day of an offer, after which the maker unticks it. `"check": true` marks figures that are not on the university's own site.
- `data/programmes.json` and `data/programmes.csv` – fees per university and programme for the handout, made from the University hub research by `scripts/build_programmes.py` (run `python3 scripts/build_programmes.py hub/data/universities.json data/programmes.json data/programmes.csv`). The CSV has the same columns as the Google Sheet the handout can read.
- `data/config.json` – `sheet_csv`: a Google Sheet published as CSV (File > Share > Publish to web, CSV). When it's set, the handout reads fees from the sheet; if the sheet can't be read it falls back to `data/programmes.json`.
- `data/pathways.txt` – the career pathway library used by the report. Paste each PATHWAY PACK from Gemini Deep Research here. The two blocks in it now are sample text.
- `data/universities.json` – the university guide, shared by every tool. One record per programme:
  `n` university, `p` programme, `t` total fee, `s` per semester, `a` approvals, `e` EMI from, `f` why it fits, `o` fee offer, `x` extra details (not printed), `c` course, `v` 1 = fee needs checking.

## Adding a tool

1. Make a folder, for example `scholarship/`, with its own `index.html`.
2. Add one line to the `TOOLS` list in the home page's `index.html`, with `ready:true`.
3. Reuse what is already here:
   - Load the university guide with `fetch('../data/universities.json')`.
   - Read the advisor's details from `localStorage` key `cvAdvisor` (adv, role, phone, help).
   - Read saved universities, notes, document lists and WhatsApp messages from `localStorage` key `cvLib`.
   - Build PDFs the same way as `handout/`: html2canvas and jsPDF from cdnjs.

## Updating the university guide

Replace `data/universities.json` with a new export in the same format. Fees in the current file are historical and should be checked before they go to a learner.

## Testing and validation

Run `npm test` for the cadences, ranking and learner parsing rules, and fee-page amount reader.

Run `npm run validate:data` to confirm that the repository's maintained JSON files are valid JSON.

## Privacy

GitHub Pages sites are public: anyone with the link can open every file here. Keep internal figures and anything about learners out of this repository. Saved items stay in each person's own browser.
