# Prototype test report

**Product:** Edulens LMS (prototype: platform, dashboards, teacher–parent messaging, privacy and consent)
**Test cycle:** 1–2 December 2026, on branch `feat/p05-test-report`
**Result:** all automated tests, the end-to-end smoke run and the accessibility audit pass. The one issue found in a
third-party library (L-01) was fixed on 2 December 2026; no known vulnerabilities remain.

## 1. What was tested

The prototype as it stands after phases 1–4 of the [requirements map](../requirements.md):

- Signing in (password and one-click demo), sessions, password reset and change.
- The four roles: super admin, school admin, teacher and parent. Each school's data is kept separate.
- Classes, learners (with languages), spreadsheet import, year end, assessments, marks entry, marksheets, reports and
  AI worksheets.
- The parent portal, teacher–parent messaging, class and school announcements, and notifications.
- POPIA tools: privacy notice, consent, paper forms, data export, retention and anonymisation.

Not in scope for this cycle: the literacy assessment features, offline mode, games and the watch list
(phases 6–13 and 15–16). Those are in the [final test report](final-test-report.md). The Learning Buddy was not built.

## 2. How it was tested

| Level | Tool | What it covers |
|---|---|---|
| API tests | Vitest + Supertest against a real PostgreSQL 17 database | Every endpoint's behaviour, validation, school and role scoping, the database rules |
| UI tests | Vitest + Testing Library (jsdom) | The main flow of each screen, forms, errors and accessibility names |
| Route access check | `backend/tests/security/routeAccess.test.js` | Reads every route from the routers and checks it refuses requests without a token or from the wrong role |
| End-to-end smoke run | Playwright (Chromium), [`scripts/qa/smoke.mjs`](../../scripts/qa/smoke.mjs) | 18 of the [manual test scripts](manual-test-scripts.md), clicked through in a real browser against the production build |
| Accessibility audit | axe-core 4.10 via Playwright, [`scripts/qa/a11y-audit.mjs`](../../scripts/qa/a11y-audit.mjs) | WCAG 2.0 and 2.1, levels A and AA, on every main screen for every role, at desktop and phone widths |
| Performance check | Playwright with Lighthouse's mobile throttling, [`scripts/qa/perf-check.mjs`](../../scripts/qa/perf-check.mjs) | How fast key pages load on a slow phone and network |
| Security review | `npm audit`, response headers, code checks | Known vulnerable dependencies, security headers, CORS, secrets in the repository, unsafe HTML |

Environment: Windows 11, Node.js 22, PostgreSQL 17 (Africa/Johannesburg time), Chromium 140 (Playwright 1.55), the demo
school from `npm run seed:demo`. The same automated tests run in GitHub Actions on every push.

## 3. Results

### 3.1 Automated tests

| Suite | Tests | Passed | Failed | Line coverage |
|---|---|---|---|---|
| Backend (API) | 339 | 339 | 0 | 91.3% (statements 89.5%, branches 81.4%) |
| Frontend (UI) | 83 | 83 | 0 | 73.8% (statements 73.6%, branches 64.1%) |

Backend tests by area: authentication 49, super admin 52, school admin 91, teacher 46, parent 11, messaging 33,
privacy 21, security 14, database 12, middleware 7, app 3.

Coverage is lowest in screens that the UI tests don't open but the smoke run and the accessibility audit do (school
admin *Reports*, super admin *Users*, the teacher's learner page). Run `npm run test:coverage` in either project for
the full report.

### 3.2 Route access

All **129** API routes were checked. Every one except the 6 public routes (sign-in, forgot and reset password, the two
demo sign-in routes and the privacy notice details) answers **401** without a token. Every role-only route answers
**403** to each of the other roles: 312 checks. A forged token is refused. This test runs in CI, so a new route without a
guard fails the build.

### 3.3 End-to-end smoke run: 18 of 18 passed

| ID | Scenario | Result |
|---|---|---|
| A-01 | Sign in with email and password | Pass |
| A-02 | A wrong password is refused with a clear message | Pass |
| A-03 | One-click demo sign-in for each role shows the demo banner | Pass |
| A-04 | Signing out ends the session; protected pages send you to sign in | Pass |
| A-05 | Forgot password gives the same answer for any email | Pass |
| A-06 | Demo accounts can't change their password | Pass |
| S-01 | Super admin adds a school | Pass |
| SA-01 | Create a class with its language of teaching | Pass |
| SA-02 | Add a learner with a home language, placed in a class | Pass |
| SA-05 | Invite a parent from a learner's record and get a link to share | Pass |
| SA-08 | Privacy: record a paper form and download a learner's data | Pass |
| T-02 | Create an assessment from the class's curriculum | Pass |
| T-03 | Enter marks with the keyboard only; marks over the total are refused | Pass |
| T-04 | The class marksheet shows the new marks | Pass |
| T-06 | Reply to a parent and send a class announcement | Pass |
| P-01 | A parent sees marks with comments, but no support notes (phone size) | Pass |
| P-02 | A parent is told about the reply and the announcement, and opens them (phone size) | Pass |
| P-03 | A parent makes their privacy choices (phone size) | Pass |

The other manual test scripts are covered by the API and UI tests listed against each one in
[manual-test-scripts.md](manual-test-scripts.md).

### 3.4 Accessibility

76 checks: 38 screens (35 pages and 3 dialogs, across all four roles and the public pages), each at 1366 px and
390 px. **Final result: no WCAG 2.1 A or AA violations, and no page scrolls sideways on a phone.** The first run found
four kinds of problem, all fixed (D-01 to D-03 below).

Automated checks find only part of all accessibility problems. Already in place and covered by the UI tests:
labelled inputs with inline errors, `aria-invalid` on bad marks, keyboard marks entry, visible focus rings,
reduced-motion support and status shown with words, not colour alone. A check with a screen reader (NVDA or VoiceOver)
on a real phone is planned for the final test report.

### 3.5 Performance on a slow phone

Production build, Lighthouse's mobile throttling (Slow 4G: 150 ms round trip, 1.6 Mbps; CPU 4× slower), phone screen.
The local server didn't compress files, so these are worst-case times. The live site's CDN compresses them, and the
first visit then downloads **224 KB** (835 KB uncompressed).

| Page | First visit: first paint | First visit: usable | Return visit: usable |
|---|---|---|---|
| Sign-in page | 2.6 s | 2.5 s | 0.7 s |
| Teacher dashboard | 1.9 s | 3.0 s | 1.8 s |
| Teacher marks entry | 1.9 s | 3.2 s | 1.7 s |
| Parent child progress | 1.8 s | 3.0 s | 1.7 s |

The API ran locally. On the free hosting, a sleeping API adds up to a minute to the first request; the app says so
("Waking up the demo server…") instead of failing.

### 3.6 Security

| Check | Result |
|---|---|
| Known vulnerabilities, backend | 16 before (2 critical, 8 high), **0 after** (the last one, `xlsx`, fixed later: see L-01) |
| Known vulnerabilities, frontend | 23 before (1 critical, 17 high), **0 after** |
| Security headers | Content-Security-Policy (scripts from the site only), HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy: no-referrer`, cross-origin policies |
| CORS | Only the app's own address may call the API |
| Secrets in the repository | None (only placeholders in `.env.example`); `.env` is not tracked |
| Unsafe HTML | None: no `dangerouslySetInnerHTML`; AI worksheets are JSON shown as React elements |
| Passwords and tokens | bcrypt hashes; reset and invitation tokens stored as SHA-256 hashes; sessions end when a password changes or an account is deactivated |
| Rate limits | Global limit, plus a stricter one on sign-in, password reset and password change; messages 30 an hour, announcements 10 a day |
| SQL injection | Parameterised SQL only; dynamic updates use column allow-lists (tested) |
| School separation | IDs from another school or class answer 404 (tested per role) |

## 4. Defects found and fixed in this cycle

| ID | Found by | Problem | Fix |
|---|---|---|---|
| D-01 | Accessibility audit | The *My profile* page was left from before the redesign: unlabelled inputs and an unnamed button, and its camera button, password form and preference switches did nothing. | Rebuilt the page with working details and password forms. Added `POST /api/auth/change-password`: it checks the current password, signs out other devices, keeps this one signed in and emails the user. Demo accounts can't change it. |
| D-02 | Accessibility audit | Links inside sentences were told apart by colour only (WCAG 1.4.1) on 5 pages. | Links inside running text are underlined. |
| D-03 | Accessibility audit | On phones, the tables on the school *Privacy* page scrolled sideways but couldn't be reached with the keyboard. | They can now be focused and scrolled with the keyboard, and are labelled. |
| D-04 | Smoke run screenshots | The first fix for D-02 also underlined the sidebar menu. | Limited the rule to text containers; checked again by the audit and the smoke run. |
| D-05 | `npm audit` | Dependencies with known vulnerabilities (backend 16, frontend 23). | Updated within compatible versions; `csv-parse` 7 and `nodemailer` 10 upgraded (all tests pass). |
| D-06 | Build review | Unused packages in the app: Bootstrap Icons, Chart.js, react-chartjs-2 and `xlsx`. | Removed; the stylesheet every visitor downloads is 25% smaller (56 KB → 42 KB). |
| D-07 | Coverage review | Dead code: an unused helpers file and two unused email templates. | Removed (one template rewritten for D-01's password-changed email). |

## 5. Known issues and limitations

| ID | Issue | Risk now | Recommendation |
|---|---|---|---|
| L-01 | `xlsx` (SheetJS) on npm has two high-severity advisories (prototype pollution, ReDoS) and no fixed npm release. It reads uploaded class registers. | Low: only signed-in school staff can upload; files are limited to 2 MB and 1,000 rows and are read in memory only. | **Fixed (2 December 2026):** SheetJS 0.20.3 is installed from the vendor's own download site (cdn.sheetjs.com), which fixes both; `npm audit` reports 0 vulnerabilities. The lockfile pins the download's integrity hash. SheetJS no longer publishes to npm, so check [cdn.sheetjs.com](https://cdn.sheetjs.com) for new releases and update the URL in `backend/package.json` by hand. |
| L-02 | The session token is kept in the browser's local storage. | Low: a cross-site scripting bug could read it, but the strict Content-Security-Policy and React's escaping guard against that, and none was found. | Consider HTTP-only cookies before a wider rollout. |
| L-03 | The free hosting sleeps after 15 minutes. | The first visit can take up to a minute; the app explains the wait. | Paid hosting (or a regular ping) for the pilot schools. |
| L-04 | Anonymising old records isn't scheduled. | None today (records are 10 years from being due). | A monthly `npm run retention -- --apply`, or a school admin uses the Privacy page. |
| L-05 | Parents' "AI materials" choice is recorded but not yet used, because no learner data reaches the AI today. | None today. | The Learning Buddy (phase 14) must check it (in `docs/conventions.md`). |
| L-06 | Not covered in this cycle: real email delivery, screen readers, real low-end devices, load testing. | Medium: unknown until tested. | Still open. Recorded again in the [final test report](final-test-report.md); none of the four was run. |

## 6. How to repeat these tests

```bash
bash scripts/ci-local.sh                         # lint, API and UI tests, build (as CI)
cd backend && npm run test:coverage              # coverage reports in backend/coverage
cd frontend && npm run test:coverage
```

The browser checks (`scripts/qa/smoke.mjs`, `a11y-audit.mjs`, `perf-check.mjs`) explain at the top of each file how to
start the app and run them. They change demo data, so reset it afterwards with `npm run seed:demo -- --reset`.

## 7. Sign-off

| Role | Name | Decision | Date |
|---|---|---|---|
| Developer | | Ready for review | |
| Client representative | | | |
| Teacher committee | | | |
