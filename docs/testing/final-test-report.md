# Final test report and handover

**Product:** Edulens LMS, Grade R – Grade 3, after phases 1–13, 15 and 16
**Test cycle:** 2 December 2026, on `master` after the watch-list merge
**Result:** the automated suite that CI runs passed. After the UI redesign (section 5a, 6 December 2026) the smoke run, the accessibility audit and the slow-phone check were repeated and pass. The Learning Buddy was not built. A machine-learning model was not trained. A few checks that need a real phone, a screen reader, real email or a load test were not run.

The earlier cycle is [prototype-test-report.md](prototype-test-report.md). This report covers what was added after it, and hands the system over.

## 1. What was tested

Everything in the [requirements map](../requirements.md) that is marked done, including the prototype (sign-in, the four roles, classes, learners, marks, messaging, privacy) and the later work:

- Reading assessments (seven tasks, forms, scoring, a teacher running them on a phone).
- Reading levels, the class Reading tab, and the parent’s “on track” / “getting extra help” wording.
- Reading groups, learning pathways and the activity library.
- Worksheet sets at three levels, including answering on a device.
- Class and school reading progress, term-report PDFs, and the reading CSV.
- Offline classwork: a mark or a reading assessment saved with no signal, then synced.
- Phonics games on a parent’s phone and a teacher’s device, including a score saved offline.
- The watch list: a sentence when a score fell, or when more than one skill is below the aim. Parents do not see it.

## 2. Left out on purpose

| Item | Decision |
|---|---|
| AI Learning Buddy (phase 14) | Not built. It needs a decision on what it is allowed to say and which learner details it may see. Parents’ “AI learning materials” choice is stored and is not used yet, because no learner data is sent to an AI. Worksheet generation uses the teacher’s idea, grade and language, not a child’s name or scores. |
| Machine-learning at-risk model (phase 16) | Not trained. The plan waits for a real school’s results and for the reading aims to be confirmed. Teachers and school admins have the benchmark levels and the watch list instead. |

## 3. How it was tested

| Level | What ran |
|---|---|
| API tests | Vitest + Supertest against a real PostgreSQL 17 database (`edulens_lms_test`). Every new route is included in the route-access check. |
| UI tests | Vitest + Testing Library (jsdom), one file at a time when the machine is under load, and all together in GitHub Actions. |
| Build | The production frontend build, including the service worker for the app shell. |
| Browser checks during the later phases | The flows in section 5, clicked through on the demo school at desktop width and at 390 px. |

The Playwright smoke run, the axe accessibility audit and the throttled-phone performance check from the prototype report were **not repeated** for the reading, offline, games and watch-list screens. Playwright was not installed for those checks. The smoke script now also contains scenarios T-15, T-16 and T-17; those lines in the script have not been run as an end-to-end pass in this cycle. The API and UI tests named in [manual-test-scripts.md](manual-test-scripts.md) cover them.

Environment for the browser checks: Windows 11, the API on port 5055, the Vite dev server on port 5288, the demo school from `node src/config/seedDemo.js --reset`. GitHub Actions runs the same lint, tests and build on every push, with PostgreSQL 17 on Africa/Johannesburg time.

## 4. Automated results

On `master` after phase 16, the suite that CI runs is:

| Suite | Tests | Result |
|---|---|---|
| Backend (API) | 450 | Passed |
| Frontend (UI) | 124 | Passed |
| Frontend production build | — | Passed |

Line coverage was last measured in the prototype report (backend 91.3%, frontend 73.8%) and was **not** measured again for this cycle. Run `npm run test:coverage` in `backend/` and in `frontend/` for a new report.

The route-access test still reads every router. A new route without a guard fails CI. Public routes stay the sign-in, password-reset, demo sign-in and privacy-notice endpoints.

## 5. Browser checks in this cycle

These were clicked through as a signed-in demo user. They are not a substitute for the axe audit.

| Flow | What was confirmed |
|---|---|
| Offline classwork | With the signal off, a mark and a reading assessment stayed on the device. Back online, the waiting change synced. The phone-width layout did not scroll sideways. |
| Phonics games | The parent played Sound match and Word builder, including one save with no signal. The parent’s list showed only home scores. The teacher’s list showed home and class scores, as “4 of 5” lines, with no list of wrong taps. Pictures and letter buttons fit a 390 px screen and a 1366 px screen. |
| Watch list | On Grade 1A → Reading, Amahle’s row said familiar words fell from 4 per minute to 1 per minute. The same sentence was on her teacher record. Her parent page showed both scores and did not show the sentence or the words “needs support”. |

## 5a. UI redesign (6 December 2026)

The whole interface except the phonics games was redesigned on branch `feat/ui-redesign` (phases U0–U9): a navy
palette with the open-book-and-sun logo, Fraunces and Figtree type, dashboards that lead with what needs doing, one
summary strip per page, and long pages split into tabs with their own addresses (the parent's child, the teacher's
class, the learner record, the school admin's class, reports, year end and privacy, the super admin's school, and
*My profile*). Messages became one two-pane screen. Every check below ran on that branch against the production build
and the demo school.

| Check | Result |
|---|---|
| API tests | 494 passed |
| UI tests | 194 passed |
| Lint and production build | Passed (`bash scripts/ci-local.sh`) |
| End-to-end smoke run (`scripts/qa/smoke.mjs`) | **21 of 21 passed**, now including T-15 (a worksheet set answered on a device), T-16 (class progress and a term-report comment) and T-17 (a mark entered offline syncs). |
| Accessibility audit (`scripts/qa/a11y-audit.mjs`, axe-core, WCAG 2.0/2.1 A and AA) | **174 page views** (84 distinct pages and dialogs, 7 of them dialogs; every role, the reading, offline, games-map and watch-list screens included) at 1366 px and 390 px: no violations and no sideways scrolling. |

Performance on a slow phone (`scripts/qa/perf-check.mjs`; the same throttling as section 3.5 of the prototype report,
uncompressed local files, second of two runs):

| Page | First visit: first paint | First visit: usable | Return visit: usable |
|---|---|---|---|
| Sign-in page | 2.4 s | 2.4 s | 0.5 s |
| Teacher dashboard | 2.2 s | 3.6 s | 1.4 s |
| Teacher marks entry | 2.1 s | 3.7 s | 1.5 s |
| Parent child progress | 2.1 s | 3.5 s | 1.5 s |

Return visits are faster than in the prototype (1.4–1.5 s against 1.7–1.8 s). First visits are 0.4–0.6 s slower,
because the app now holds every phase's screens and styles: the first visit downloads about **265 KB** compressed
(1,055 KB uncompressed) plus the two web fonts, against 224 KB for the prototype. The charts library (Recharts, 360 KB)
loads only on pages with those charts. On the first run of the check, marks entry once took 6.0 s while the local
server warmed up; the repeat run is the one in the table.

Defects found in this cycle:

| ID | Found by | Problem | Fix |
|---|---|---|---|
| D-08 | Accessibility audit | On the parent *Privacy* page, the "Read the privacy notice" link inside a sentence was told apart by colour only. | Underlined. |
| D-09 | Smoke run | Two scenarios looked for the old account menu and for message text that, on a phone, is also in the hidden list pane. The app was right; the script was out of date. | The script opens the sidebar account menu and looks for text in the open conversation or announcement only. |

## 6. Still not tested

These were listed as L-06 in the prototype report. They are still open.

| Check | Status |
|---|---|
| Real email delivery | Not run. With no SMTP host, the app keeps the invite or reset link on screen so it can be copied. Sending through a real mailbox has not been tried. |
| A screen reader on a phone | Not run. Automated UI tests check names on buttons and fields. NVDA or VoiceOver on a device has not been used. |
| A real low-end phone | Not run. Layout was checked at 390 px in the browser, not on a handset. |
| Load testing | Not run. No measurement of many schools signing in at once. |
| A fresh WCAG audit of the newer screens | **Done** in the UI redesign cycle (section 5a): no violations on 84 pages and dialogs. A manual check with a screen reader is still open (above). |

## 7. Handover

### Where things are

| | |
|---|---|
| Repository | [TeekayVuyisile/edulens_mvp](https://github.com/TeekayVuyisile/edulens_mvp), branch `master` |
| Live demo | [edulens-lms-app.onrender.com](https://edulens-lms-app.onrender.com). The first visit can take up to a minute while the free API wakes. |
| How to run it | [ReadMe](../../ReadMe.md): local setup, demo accounts, and the Render + Neon deploy |
| Requirements and phase list | [requirements.md](../requirements.md) |
| Conventions (ids, privacy, languages) | [conventions.md](../conventions.md) |
| Reading | [literacy.md](../literacy.md) |
| Offline | [offline.md](../offline.md) |
| Phonics games | [phonics-games.md](../phonics-games.md) |
| Step-by-step checks | [manual-test-scripts.md](manual-test-scripts.md) |

### Before a pilot school uses it

1. Replace the placeholder reading benchmarks and untick *provisional* on each one. Until then, parents see scores without a level, and staff see a note that the levels are a guide. See [literacy.md](../literacy.md).
2. Set the school’s Information Officer on the Privacy page.
3. Set SMTP if invitation and reset emails should be sent. Without it, staff copy the link.
4. Schedule `npm run retention -- --apply` (or use the Privacy page) once records start reaching the 10-year limit. None are due now.
5. Decide the Learning Buddy before any build. It must refuse a learner whose parent has not agreed to AI learning materials.
6. Do not train an at-risk model on the demo school. Wait for a real year’s results.

### Repeat the automated tests

```bash
bash scripts/ci-local.sh
```

On a Windows machine that is busy, the frontend tests can stop before a page has loaded when every file runs at once. The same files pass one at a time:

```bash
cd frontend && npx vitest run --no-file-parallelism
```

GitHub Actions is the result that counts for a merge. The browser scripts in `scripts/qa/` still need Playwright installed in a scratch folder; the instructions are at the top of each file. They change demo data, so reset afterwards with `node src/config/seedDemo.js --reset` from `backend/` (on Windows, `npm run seed:demo -- --reset` does not forward `--reset`).

## 8. Sign-off

| Role | Name | Decision | Date |
|---|---|---|---|
| Developer | | Ready for review | 2 December 2026 |
| Client representative | | | |
| Teacher committee | | | |
