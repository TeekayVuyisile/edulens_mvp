# Edulens: handover for the next AI assistant

**Written 2 December 2026, after phase 10.** This is everything needed to carry on: what Edulens is and why it is being
built, what is finished, how the owner (Teekay) wants work done and handed over, how it is hosted, and a detailed plan
for every remaining phase with the questions Teekay still has to answer.

Read sections 1–4 before touching any code. Then work through the phases in section 6, one phase per request.

---

## 0. The ten rules (short version)

1. **One phase at a time,** in order (11 → 17), each on its own branch with a PR to `master`. Do a phase completely
   (code, tests, demo data, docs, browser check) so nothing has to be fixed later. That is Teekay's main wish.
2. **Never run `git commit`, `git push` or `git merge`.** Teekay commits, pushes and merges. You create the branch
   (section 3.2) and, at the end, hand over the exact git commands, a commit message and a PR title and description.
3. **Ask the phase's open questions (section 7) before you start that phase.** If Teekay says "you decide", choose
   the recommended answer and say what you chose.
4. **Run `bash scripts/ci-local.sh` from the repo root before handing over.** Trust only its exit code. It must pass.
5. **Check the UI in a real browser** at desktop (1366 px) and phone (390 px) width, and run the accessibility audit
   (section 3.4).
6. **Never use ports 5000, 5173 or 5174** (Teekay's other projects). Run Edulens on **5055** (API) and **5288**
   (frontend), and stop only your own processes afterwards.
7. **Tests must never touch the dev or production database.** They use `edulens_lms_test` automatically.
8. **Never type, print or ask for secrets** (API keys, the production super admin password, database URLs).
   Teekay enters them in `.env` or the Render dashboard.
9. **Never commit** `Edulens Project Scope.pdf` (the client's confidential scope), `AGENTS.md`, `CLAUDE.md`,
   `.agents/`, `.claude/` or `.env`. They are already in `.gitignore`.
10. **Follow `docs/conventions.md`**: writes safe to repeat with ids made on the device, data sensitivity classes, and
    everything a phase must ship.

---

## 1. What Edulens is, and why

**Edulens LMS** is a web app for South African **Foundation Phase** schools (Grade R to Grade 3, ages 5–9). It started as
a school learning management system (classes, learners, CAPS marks, reports) and is being extended into a **digital
literacy support platform** for a client grant project. That project's goal is to help teachers:

- **find children who struggle to read, early,** with EGRA-style reading assessments (EGRA = Early Grade Reading
  Assessment, an internationally used oral reading test);
- **see who needs help** (reading levels and at-risk flags);
- **teach them at the right level** (reading groups, learning pathways, differentiated worksheets);
- **work in schools with poor internet** (offline mode);
- with AI help that is **teacher-led and child-safe**, under South Africa's privacy law (**POPIA**).

The client's scope document (`Edulens Project Scope.pdf`, local only, confidential, never committed; it is scanned
images, so render pages with PyMuPDF to read them) lists seven MVP features:

1. Teacher dashboard
2. EGRA-aligned diagnostic assessment, with machine learning to flag at-risk learners
3. Personalised learning pathways
4. AI-generated learning materials (printable and digital, tailored to needs)
5. Automated teacher support: learner grouping, reporting, choosing interventions
6. Offline-first use, with sync when back online
7. Progress tracking and analytics

**Milestones that matter for the code:**

| Milestone | Due | Deliverables | State |
|---|---|---|---|
| M3 Prototype | 31 Jan 2027 | Secure database, API and sign-in; roles and school separation; teacher and parent dashboards; progress; messaging; **prototype test report** | Done (phases 1–5) |
| M5 Product development | 30 Apr 2027 | Educational content specs reviewed by teachers; **learning hub, educational games, AI Learning Buddy**, the platform; **functionality, AI, safety and security test reports** | Phases 6–10 done; 11–17 remain |

The scope also asks for testing of offline use, curriculum alignment (CAPS / Department of Basic Education),
diagnostic validation, usability, a data ethics and child protection review, and a controlled pilot. Phase 17 collects
the evidence.

**Teekay also uses Edulens as a portfolio project.** There is a public demo, the README is a showcase, and quality,
accessibility and a clean git history matter.

---

## 2. Where things stand

### 2.1 Phases

| Phase | What | State |
|---|---|---|
| 1 | Groundwork: requirements map, conventions, class and learner languages | ✅ on master |
| 2 | Notifications and messaging API | ✅ |
| 3 | Messaging UI | ✅ |
| 4 | Privacy and consent (POPIA) | ✅ |
| 5 | Prototype test report (`docs/testing/prototype-test-report.md`) | ✅ |
| 6 | EGRA data model: forms, benchmarks, results, scoring | ✅ |
| 7 | Teachers run reading assessments on a phone (timer, tap to mark, stop rule) | ✅ |
| 8 | Reading levels and literacy profile; what parents see | ✅ |
| 9 | Reading groups (suggested from levels) | ✅ |
| — | Security fix: SheetJS `xlsx` 0.20.3 from cdn.sheetjs.com (finding L-01) | ✅ |
| 10 | Learning pathways and the activity library | ✅ committed and pushed on `feat/p10-learning-pathways`; **PR to merge** |
| 11 | Differentiated worksheet sets (one concept, three levels, per reading group) | ⬜ next |
| 12 | Literacy analytics and term reports | ⬜ |
| 13 | Offline mode (PWA and sync) | ⬜ |
| 14 | AI Learning Buddy (teacher-led) | ⬜ |
| 15 | Educational phonics games | ⬜ |
| 16 | Machine-learning at-risk model (only once pilot data exists) | ⬜ |
| 17 | Final test reports and handover | ⬜ |

**Before phase 11:** make sure Teekay has merged the phase 10 PR, then branch from the updated `origin/master`.

`docs/requirements.md` maps every client requirement to its status and phase. Keep it up to date.

### 2.2 Decisions already made (don't reopen them)

- **Learners never sign in.** They are records the school manages. **Parents** have accounts, are invited by the school
  admin, and see only their own children.
- **Languages:** literacy content is **English first**; classes carry a language of teaching, and forms, activities and
  benchmarks are per language, so other languages are content to add later, not code to change.
- **EGRA subtasks:** seven (first sounds, letter sounds, familiar words, made-up words, oral reading fluency, reading
  comprehension, listening comprehension). A teacher picks several subtasks per sitting.
- **Starter content is original** (written for Edulens, CC BY 4.0): Grade 1–3 English forms and 21 activities.
- **Benchmarks are provisional placeholders.** The client must confirm real values (for example DBE Foundation Phase
  reading benchmarks). Until then, levels are marked "provisional" for staff, and **parents see scores only**.
- **What parents see of reading:** scores, and (only with confirmed benchmarks) the term's aim plus "On track" or
  "Getting extra help". **Never** "at risk", "needs urgent support", teacher notes, item marks or reading groups.
  They do see "Try at home" ideas from their child's pathway.
- **Overall reading level = the learner's weakest skill.** Levels are computed when read, never stored.
- **Reading group names are neutral** (Sunbirds, Springboks…) so names never rank children.
- **Pathways:** up to three weakest skills, foundations first, stage by level (build, practise, stretch), adaptive
  re-plan after a newer assessment.
- **AI provider:** Groq (OpenAI-compatible) by default, OpenAI as an option. AI prompts are built from school
  content and grade, level or language only, **never from learner records** (names, ids, notes).
- **Git:** one branch and one PR per phase (an earlier single long-lived branch, `edulens-v2`, is history; `AGENTS.md`
  still mentions it and is out of date).

---

## 3. How we work (follow this exactly)

### 3.1 The flow of a phase

1. Teekay says "Start Phase N". Ask that phase's open questions (section 7) first, unless they're already answered.
2. Create the branch (3.2).
3. Build it completely:
   - backend: a numbered migration if needed, model, controller, routes, validation, scope checks;
   - frontend: pages and components, and states for loading, empty, error and read only;
   - tests: API, UI and scope tests;
   - demo seed: the demo shows the feature;
   - docs: `docs/requirements.md`, `docs/literacy.md` (or the relevant doc), `docs/testing/manual-test-scripts.md`
     (new T-numbers), `ReadMe.md`, and the local `CLAUDE.md` architecture notes.
4. Verify (3.4).
5. Hand over (3.3), with a short plain-language summary of what was built, what was checked and anything Teekay should
   know.
6. Teekay commits, pushes, opens the PR, waits for GitHub Actions, merges, and tells you. If CI fails, Teekay pastes
   the log; fix it on the same branch and hand over again.

Write clearly and simply, without jargon. Teekay prefers short explanations of *what* and *why*.

### 3.2 Branches

Always branch from `origin/master` **without tracking it**, or a push can land on master by accident (that happened
once):

```bash
git fetch origin
git switch -c feat/p11-worksheet-sets --no-track origin/master
git status -sb   # must show no upstream
```

Branch names: `feat/pNN-short-name` (e.g. `feat/p12-literacy-analytics`); fixes: `fix/short-name`.

### 3.3 The handover message (the exact format Teekay expects)

At the end of every phase, give:

**1. A summary**: what was built, what was checked (CI numbers, audit, browser checks), anything to decide.

**2. Git commands**, ready to paste (`git add` lists only the project folders; never the confidential files):

```bash
git add ReadMe.md backend database docs frontend scripts
git commit -F- <<'EOF'
feat: short description in the imperative

Phase NN of the scope plan.

- bullet per main change
- ...

Co-Authored-By: <the AI that wrote it>
EOF
git push -u origin feat/pNN-short-name
```

- Conventional Commits (`feat:`, `fix:`, `fix(deps):`, `feat(ui):`, `docs:`).
- Previous commits ended with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Use your own name, or ask
  Teekay what they want.

**3. The PR title**, e.g. `feat: differentiated worksheet sets (phase 11)`.

**4. The PR description** in a code block, with `## Summary` (bullets: data, API, UI, docs) and `## Tests` (what tests
were added, CI numbers, audit, smoke). Previous PRs ended with a "Generated with" line for the AI tool used.

If two independent pieces of work are ready at once (as with the xlsx fix and phase 9), give two branches and two sets
of commands. Put the one on the current branch first, then `git switch -c next-branch --no-track origin/master`. Make
sure the two touch different files.

### 3.4 Verifying before the handover

1. `bash scripts/ci-local.sh` from the repo root. It runs backend lint and tests, then frontend lint, tests and build,
   exactly as GitHub Actions does. **It must exit 0.** Don't judge success by filtering output with `tail` or `grep`.
2. Start the app for browser checks (dev database, demo data):
   ```bash
   cd backend && npm run migrate && npm run seed:demo -- --reset
   cd ../frontend && VITE_API_URL= npm run build
   # API (background):
   cd backend && PORT=5055 DEMO_LOGIN=true AUTH_RATE_LIMIT_MAX=500 RATE_LIMIT_MAX=5000 FRONTEND_URL=http://localhost:5288 node server.js
   # Frontend preview (background), proxies /api to the API:
   cd frontend && API_PROXY_TARGET=http://127.0.0.1:5055 npx vite preview --port 5288 --strictPort
   ```
   `AUTH_RATE_LIMIT_MAX` stops repeated demo sign-ins hitting the login limit (10 per 15 minutes).
3. Browser checks. Playwright scripts run from a scratch folder with `playwright` and `@axe-core/playwright`
   installed; usage is at the top of each script:
   - `scripts/qa/a11y-audit.mjs`: axe WCAG 2.1 AA on every page at 1366 and 390 px. **Add the new pages and dialogs
     to its list each phase.** The current result is 114 page views with 0 violations; keep it at 0.
   - `scripts/qa/smoke.mjs` (needs `BASE_URL=http://localhost:5288`): end-to-end run (currently 18 of 18).
   - Also click through the new feature at phone width and look at screenshots. Earlier phases found real bugs this
     way: contrast, overflow at 390 px, a crashing dialog, a planner gap.
4. Afterwards: reset the demo (`npm run seed:demo -- --reset`) and stop your servers on 5055 and 5288. Check nothing is
   still listening on them (a `vite preview` child process can survive); never touch other ports.

**Gotchas on this machine:**

- **System:** Windows 11. Use Git Bash for scripts and PowerShell for process and port work.
- **Line endings:** source files use **CRLF**, so keep them CRLF. Write new files, then convert them, or use an editor
  that keeps CRLF.
- **Inline scripts:** long inline `node -e "…"` and quoted heredocs in Git Bash can hang or break. Write a small
  `.mjs` script to a scratch folder and run it with `node script.mjs < /dev/null`.
- **Playwright's `page.clock.install()`** stops the page-exit animation, so navigation appears to hang. Open the next
  URL directly.
- **Frontend tests:** recorded request methods are uppercase (`'POST'`). Unmocked API routes answer 404, which is fine
  for panels a test isn't about.

### 3.5 Engineering conventions (summary; details in `docs/conventions.md` and `CLAUDE.md`)

- **Backend:**
  - Express 5 with raw `pg`; no ORM.
  - Role routers under `/api/super-admin`, `/api/school-admin`, `/api/teacher`, `/api/parent`, `/api/messages`,
    `/api/notifications`.
  - Every query is scoped by `school_id`; teachers are also limited to their assigned classes. Anything out of scope
    answers **404** (never 403), so ids reveal nothing.
  - Validation with express-validator inside `validate([...])`. Throw `notFound` / `badRequest` / `conflict`, and
    respond with `ok` / `created`.
  - Writes run inside `withTransaction`; dynamic UPDATEs use `buildUpdateSet` with a column allow-list.
- **Migrations:** a new numbered file (`database/migrations/017_….sql`), safe to re-run (`IF NOT EXISTS`), never
  editing an applied one. A header comment explains the tables and their **data class**.
- **Writes safe to repeat:** create endpoints accept a device-made UUID `id`. A resend returns 200 with the stored
  record; someone else's id returns 404. Updates may send the `updated_at` they started from (409 if stale). This
  matters for phase 13.
- **Privacy:** anything that identifies a learner is in the learner data export (`schoolAdmin/privacyController.js`)
  and cleared by anonymisation (`services/retention.js`). Parents never see notes. The `ai_materials` consent must be
  respected by any feature that sends a learner's work or level to the AI.
- **Frontend:** React 19, Vite and React-Bootstrap; the design system is in `docs/design-system.md`. Also:
  - Lucide icons only (`react-icons/lu`);
  - `useApi` / `useMutation` hooks and the UI kit in `components/ui/`;
  - WCAG AA: labelled inputs, never colour alone, tables fold on phones.
- **Tests:**
  - **Backend:** Vitest and Supertest against a real Postgres test database that is recreated each run. Use the
    helpers in `tests/helpers/` and call `resetDb()` in `beforeEach`. Every new route is automatically checked for
    401/403 by `tests/security/routeAccess.test.js`.
  - **Frontend:** Vitest and Testing Library with `renderApp(path)` and `mockApi({...})` from `src/test/utils.jsx`.
- **Architecture notes:** `CLAUDE.md` (local, gitignored) is the detailed, current architecture map. Read it. If you
  maintain your own notes file, keep it gitignored too.

---

## 4. Hosting and environments

| Where | What |
|---|---|
| **GitHub** | Repo `TeekayVuyisile/edulens_mvp`; default branch `master`. Actions (`.github/workflows/ci.yml`) runs on every push and on PRs to master: backend lint and tests against a `postgres:17` service (timezone Africa/Johannesburg, so date bugs show up), then frontend lint, tests and build. The `gh` CLI isn't set up, so ask Teekay for CI results. |
| **Render**, from `render.yaml` (a blueprint; free plans; region Frankfurt, closest to South Africa) | **`edulens-lms-app`**: a static site (the app people visit, on a CDN that never sleeps), built with `npm run build`, with `VITE_API_URL=https://edulens-lms.onrender.com` baked in and all paths rewritten to `index.html`. **`edulens-lms`**: the API web service. Its start command `npm run start:render` runs migrations, then the demo seed (if `SEED_DEMO=true`), then the server. Free instances **sleep after 15 minutes** and take up to a minute to wake; the app pings `/api/health` on load and explains the wait (`lib/serverStatus.js`). Both **auto-deploy from `master`**, so merging a PR deploys it, and migrations run automatically on deploy. |
| **Neon** | Production Postgres 17 (AWS Frankfurt), connected with `DATABASE_URL` (`?sslmode=require`). |
| **Live demo** | https://edulens-lms-app.onrender.com, with one-click sign-in as Teacher, School Admin or Parent of **Sunflower Primary (Demo)**. Visitors share it, and it is recreated by the seed. |
| **Local dev** | Postgres 17 on localhost:5432 (database `edulens_lms`; tests use `edulens_lms_test`). `backend/.env` holds the settings (never print it). The dev super admin is `superadmin@edulens.com` / `Admin123!` (development only; the production one is private). The demo accounts are `demo.admin@`, `demo.teacher@`, `demo.teacher2@` and `demo.parent@example.com`, password `Demo123!`. |

**Render environment variables** (secrets are entered in the dashboard and never committed):

- **Database and server:** `DATABASE_URL`, `JWT_SECRET` (generated), `JWT_EXPIRE`, `FRONTEND_URL` (CORS and email
  links).
- **Super admin:** `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` (the first super admin).
- **Demo:** `SEED_DEMO=true`, `DEMO_LOGIN=true`.
- **AI:** `AI_PROVIDER=groq` and `GROQ_API_KEY` (AI worksheets show "not set up" without it). Optional: `GROQ_MODEL`,
  `OPENAI_API_KEY`, `OPENAI_MODEL`, `AI_STRUCTURED_OUTPUT`, `WORKSHEET_DAILY_LIMIT`.
- **Email:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL`, `FROM_NAME`. Email is off when
  `SMTP_HOST` is empty; invite and reset links are shown in the app instead.
- **Other:** `DATA_RETENTION_YEARS`, and the rate limits `RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_MAX`.

**Content loading:** migrations load the starter content once per `content_packs` key, so super admin edits are never
overwritten. Starter literacy forms and benchmarks use `literacy-english-starter-v1`; starter activities use
`literacy-activities-english-v1`. A new starter pack needs a new key, loaded in `config/migrate.js` and the demo seed.

**When a phase adds an environment variable:** add it to `backend/.env.example` and `render.yaml` (with `sync: false`
if secret), and tell Teekay to add it in the Render dashboard.

---

## 5. Where things are (quick map)

- `backend/src/`:
  - `routes/` (one file per role), `controllers/<role>/`, `models/`;
  - `services/`:
    - `literacy/subtasks.js`: subtasks and scoring;
    - `literacy/profile.js`: levels, the profile and the parent view;
    - `literacy/groups.js`: suggested reading groups;
    - `literacy/pathways.js`: the pathway planner;
    - `literacy/starterContent.js` and `starterActivities.js`;
    - `pathways.js`, `readingGroups.js`;
    - `worksheets/`: the AI generator, its schema and validation;
    - `privacy.js`, `retention.js`, `notifications.js`;
  - `config/` (`migrate.js`, `seedDemo.js`, `database.js`).
- `frontend/src/`:
  - `pages/<role>/`;
  - `components/literacy/`: the assessment runner, ReadingPanel, ClassReadingTab, ReadingGroups, PathwayPanel,
    ParentReading;
  - `components/worksheets/` (WorksheetDocument: render, edit, print);
  - `components/ui/` (UI kit), `lib/literacy.js`, `config/navigation.js`, `App.jsx` (routes).
- `database/migrations/`: 001–016 (014 literacy, 015 reading groups, 016 pathways).
- `docs/`: `requirements.md` (status map), `conventions.md`, `literacy.md` (the full literacy design: scoring, levels,
  groups, pathways, API), `design-system.md`, `testing/` (prototype test report, manual test scripts T-01 to T-14).
- `scripts/`: `ci-local.sh`, `qa/` (smoke, accessibility audit, performance check).

---

## 6. The remaining phases, in detail

Each phase lists **why** (the scope item it delivers), **what to build** (a proposed design; adjust it with Teekay's
answers), the **questions** (also gathered in section 7), and what **done** means. Every phase also has the standard
ending: tests, demo seed, docs, CI, browser check, handover.

### Phase 11: Differentiated worksheet sets

**Why:** the scope asks for *"printable and digital worksheets based on different learner ability levels while
maintaining the same underlying concept"* and *"AI-generated learning materials tailored to learners' identified
needs"*. A teacher teaching, say, "the /b/ sound" wants one worksheet set: an easier, a core and a harder version, one
per reading group.

**What exists:** the AI worksheet maker (`/teacher/worksheets/new`, `services/worksheets/generator.js`), which makes one
worksheet as validated JSON with typed questions. It renders as React, can be edited and printed, and is saved to a
school library (`worksheet_library`). Requests are logged in `worksheet_requests`, with a daily limit per teacher.

**Proposed build:**

- **Migration 017** `worksheet_sets`: set id (device id), school, class, author, concept or topic, skill (subtask key,
  optional), grade, language, created_at. Each `worksheet_library` row gets an optional `set_id` and `level`
  (`support`, `core` or `extend`), plus an optional `group_id` (the reading group it's meant for).
- **Generation:** one request makes all three levels in one go (one AI call returning three worksheets, or three
  calls). The prompt states the same concept and objective with clear differences between levels: support gets fewer
  items, picture cues, larger text and familiar words; extend gets longer text and more inference. It uses only the
  grade, language, skill and concept, **never learner data**. Count it against the daily limit sensibly (one set = one
  request, or three, depending on Q11.3).
- **UI:**
  - "New worksheet set" (concept, skill, grade, language), then a preview of three tabs;
  - each level can be edited like today's worksheets;
  - assign each level to one of the class's reading groups (the group's level suggests the worksheet level: urgent →
    support, needs support → core, on track → extend);
  - print all levels together (each page labelled with a neutral group name, not "easy" or "hard"), or one at a time;
  - on the Groups tab, show each group's assigned worksheets.
- **Pathways link (optional):** a pathway step's skill can offer "Make a worksheet for this skill".
- **Tests:** mock `generateWorksheet` as the existing worksheet tests do; validate the three-level output; scope
  checks; and the daily limit.

**Done when:** a teacher makes a three-level set for a concept, edits it, assigns levels to groups and prints it, and
the set is in the school library.

### Phase 12: Literacy analytics and term reports

**Why:** scope features 5 and 7: *reporting*, *progress tracking and analytics*, *tools to monitor learner performance
and support instructional decisions*.

**Proposed build:**

- **Class analytics** (teacher, on a class *Analytics* or *Progress* tab):
  - per skill, how many learners are at each level this term compared with last term;
  - average scores per skill per term (trend);
  - who moved up or down a level;
  - pathway completion (activities done per learner);
  - group composition.
- **School analytics** (school admin): the same across classes and grades, plus assessment coverage (who hasn't been
  assessed this term) and the share of learners at each level per grade. Charts use the existing Recharts components
  (`components/charts/Charts.jsx`), each with a screen-reader table.
- **Term report per learner:** printable (HTML print stylesheet; PDF only if asked, Q12.2) with marks per subject and
  CAPS level, reading scores per skill with the change since last term, current pathway focus, and a teacher comment.
  Decide whether parents get it in the portal (Q12.1). If they do, apply the parent rules (no at-risk wording, no
  internal notes).
- **Exports:** CSV of class reading results (school admin), useful for the client's reporting.
- **Super admin:** platform-wide anonymised counts only (number of assessments, levels per grade), never learner
  names across schools.
- Remember the provisional-benchmark rule: label levels "provisional" until confirmed.

**Done when:** teachers and admins can see progress per class, grade and school over terms, print a term report per
learner, and export CSV. All screens pass the audit.

### Phase 13: Offline mode (PWA and sync)

**Why:** scope feature 6, *offline-first functionality* for schools with poor connectivity, and "offline functionality
testing" in the test plan. The API was designed for this: device-made ids, safe resends, `recorded_at`, `updated_at`
conflict checks.

**Proposed build:**

- **PWA:** a web app manifest, icons and a service worker (e.g. `vite-plugin-pwa` / Workbox) caching the app shell and
  static assets. Then "Add to home screen" works on Android.
- **Offline data:** IndexedDB (e.g. `idb` or Dexie) for:
  - the teacher's classes and learners;
  - published literacy forms (needed to run assessments offline);
  - activities;
  - pathways and groups.
  - Refresh this cache when online.
- **Offline writes, in priority order:** (1) reading assessment results (the runner already keeps a sitting in
  localStorage until saved); (2) marks entry; (3) pathway step ticks; (4) messages (optional).
  - Queue each write with its device id and `recorded_at` in an outbox, and replay it when back online.
  - Resends are safe by design.
  - Show a clear "Offline: N changes waiting to sync" banner and a sync status.
  - Handle 409 conflicts by showing both versions.
- **Security:** cached learner data sits on a shared school device. Clear the cache on sign-out, and consider a time
  limit (Q13.3). The privacy notice may need a line about this.
- **Testing:** Playwright offline mode (`context.setOffline(true)`) to record an assessment and marks offline, go online,
  and check they sync once. Add a manual test script and include results in the test report.

**Done when:** a teacher can open the app with no signal, run a reading assessment and enter marks, and everything
syncs once (no duplicates) when the connection returns, with visible status.

### Phase 14: AI Learning Buddy (teacher-led)

**Why:** M5 deliverable *"AI supported Learning Buddy"*. Earlier planning agreed it is **teacher-led on a class device**,
because learners don't have accounts and POPIA requires care with children's data.

**Proposed build (confirm with Q14 first; this phase needs the most decisions):**

- The teacher opens "Learning Buddy" for a group or a learner on a class tablet or phone. The Buddy runs short guided
  reading practice at the learner's level and skill (from the profile and pathway):
  - it reads a short decodable sentence or story aloud (browser speech synthesis, or pre-recorded audio);
  - it asks simple questions;
  - it gives encouraging, safe feedback.
  - The teacher (or the child, with the teacher present) taps answers. There is no free typing by children.
- **AI use:** generate practice texts and questions from **level, skill, grade and language only**. **Never** send
  names, ids or results tied to a child. Check the `ai_materials` consent per learner before using their level for
  generation (`docs/conventions.md`). Cache generated texts as school content so the same text can be reused offline.
- **Safety:**
  - fixed prompts and validated JSON output, as the worksheet generator does;
  - a content filter and blocklist;
  - no open chat, no links and no images from the web;
  - the teacher reviews new texts before learners see them (Q14.4);
  - log usage without content.
- **Results:** optionally record a short practice log (e.g. "read 3 sentences, 2 questions right") against the learner
  as a learner record. It goes in the export and is cleared on anonymisation.
- **Tests:** mock the AI; safety tests (the prompt never contains learner names; output validation rejects unsafe
  content); and an AI safety section for the M5 "AI, safety and security test report".

**Done when:** a teacher can run a short Buddy session at a learner's level on a phone, with no child data sent to the
AI, consent respected, and output checked.

### Phase 15: Educational games (phonics)

**Why:** M5 deliverable *"educational games"* in the *learning hub*.

**Proposed build:**

- A small set of simple, accessible phonics games, teacher-led or played by a learner on a class device, with no
  accounts:
  - **sound match** (hear a sound, tap the letter);
  - **first sound** (tap the picture that starts with /s/);
  - **blend it** (tap three sounds, then the word);
  - **word builder** (drag letters to make a CVC word);
  - **sentence order**.
  - The games use the same skills and stages as activities, so pathways can suggest a game.
- **Content** is data, not code: letter sets, word lists and pictures per language and grade, managed like activities
  (super admin), with an English starter pack. **Audio:** browser speech synthesis is poor at isolated phonemes, so
  recorded audio is much better (Q15.2). **Pictures:** simple original or openly licensed images (Q15.3).
- **Must work offline** (phase 13 caches the game assets) and on cheap Android phones: big touch targets, no heavy
  libraries, reduced motion respected.
- **Optional:** record scores per learner (Q15.4) for analytics.

**Done when:** at least four games work at 390 px, offline, keyboard and screen-reader friendly where possible, with
starter content and a teacher view of results if chosen.

### Phase 16: Machine-learning at-risk model (only after pilot data)

**Why:** scope feature 2, *"assessment information processed through machine learning models to identify learner
literacy gaps and flag learners who may be at risk"*.

**Important:** a model needs real data. Until the pilot produces enough assessments (several hundred learners across
terms), the **rule-based levels (phase 8) are the at-risk flags**, and that is honest. Do not train on demo data or
present a model as validated when it isn't.

**Proposed build when there is data:**

- An anonymised export of features per learner and term (subtask scores, changes, grade, language, attendance if it
  exists) and labels (e.g. below benchmark at year end). The export carries no names.
- Start simple and explainable: logistic regression or a small decision tree predicting "likely below benchmark next
  term". Train offline (Python notebook or Node), and store the model coefficients in the database or a JSON file.
  Score in the API.
- **Show the result as an extra, explained signal** ("likely to need support next term because oral reading fluency
  is low and not improving"), never replacing the teacher's judgement. Keep the benchmark rules as the main flag.
- **Validate** on held-out data (precision and recall, fairness across schools and languages), document it in a model
  card, and include it in the AI test report.
- **If there's no pilot data by the deadline:** ship the export pipeline, the scoring hook and the documentation, with
  the model off. Say so clearly in the final report.

### Phase 17: Final test reports and handover

**Why:** M5 deliverables *"product functionality, AI, safety and security test reports"*. The scope's test plan lists
functional, integration, curriculum alignment, diagnostic validation, usability, offline, teacher and stakeholder
validation, controlled pilot, and data ethics and child protection review.

**Build:**

- `docs/testing/final-test-report.md`, modelled on `prototype-test-report.md`:
  - scope, method and results for each test type;
  - automated test counts;
  - the accessibility audit;
  - performance (`scripts/qa/perf-check.mjs` on a throttled phone);
  - offline tests;
  - security (`npm audit` for both projects, route access tests, headers, rate limits, POPIA controls);
  - AI safety (phases 11 and 14);
  - the ML model card (phase 16);
  - known issues with recommendations;
  - what needs the pilot or teacher committee (curriculum alignment review, usability with real teachers).
- Update the manual test scripts, `docs/requirements.md` (everything ✅ or explained), the README, a short **admin
  guide** (setting up a school, inviting staff, confirming benchmarks, adding content in other languages) and a
  **teacher quick-start**.
- A handover section with:
  - **hosting:** Render and Neon, environment variables, backups (Neon branching or point-in-time restore),
    upgrading off free plans for the pilot (free instances sleep);
  - **operations:** running migrations, rotating secrets, data retention (`npm run retention`).

---

## 7. Questions Teekay still has to answer

Ask the relevant group **before starting that phase**. Each has a recommended answer to use if Teekay says "you
decide".

**Standing items (the client needs to act; not blocking code):**

- **S1. Real reading benchmarks.** The loaded values are placeholders. Will the client supply confirmed benchmarks
  (e.g. DBE Foundation Phase reading benchmarks) per grade and term? Until then parents see scores only. The super
  admin can enter them at *Literacy → Benchmarks* and untick "provisional".
- **S2. Other languages.** Which African languages come first for forms, activities and games (e.g. isiZulu,
  isiXhosa, Sesotho)? Who writes or checks the content (the teacher committee)? The code already supports them as
  content.
- **S3. Teacher committee review.** The scope expects teachers to review content (starter forms, activities, worksheet
  levels). Is there a committee yet, and should the app have a simple "reviewed by" field on content? Recommended:
  add a `reviewed_by` / `reviewed_at` note to forms and activities in phase 17 if the committee exists.

**Phase 11: worksheet sets**

- **Q11.1** Three levels (support, core, extend), or one per reading group whatever the number? *Recommended: three
  levels; each group is assigned the closest level.*
- **Q11.2** Generated together in one AI call (more consistent) or three calls (more reliable)? *Recommended: one call
  with a strict schema, falling back to three calls if validation fails.*
- **Q11.3** Does one set count as one or three against the daily worksheet limit (`WORKSHEET_DAILY_LIMIT`)?
  *Recommended: one.*
- **Q11.4** Should worksheets also be "digital" (completed on a device), or printable only for now? *Recommended:
  printable now; digital fits better with the games (phase 15).*
- **Q11.5** Is a Groq API key set on Render? Without it, generation shows "not set up" on the live demo.

**Phase 12: analytics and term reports**

- **Q12.1** Do parents get the term report in the portal? *Recommended: yes, the parent version (scores, CAPS levels,
  "on track" / "getting extra help" only, the teacher's comment).*
- **Q12.2** Printable HTML (print to PDF in the browser), or a generated PDF file? *Recommended: printable HTML.*
- **Q12.3** Does the client need specific report fields or a format (a school or district template, or the DBE
  report card format)?
- **Q12.4** Should the super admin see cross-school analytics (anonymised counts only)? *Recommended: yes, counts
  only.*

**Phase 13: offline mode**

- **Q13.1** Which screens must work offline? *Recommended: running reading assessments, marks entry, pathway ticks,
  and viewing classes, learners and activities. Messaging stays online-only.*
- **Q13.2** Are school devices shared by several teachers? (This affects caching and sign-out.)
- **Q13.3** How long may learner data stay cached on a device without signing in again? *Recommended: 14 days, cleared
  on sign-out.*
- **Q13.4** When the same mark is changed on two devices: last write wins with a visible conflict notice, or always ask?
  *Recommended: show the conflict and let the teacher choose.*

**Phase 14: Learning Buddy**

- **Q14.1** What should the Buddy do exactly: guided reading practice, phonics drills, comprehension questions,
  storytelling? Who holds the device (the teacher with a group, or a child with the teacher nearby)?
- **Q14.2** Voice: read aloud with the browser's text-to-speech (free, quality varies, weak in African languages) or
  recorded audio? Should children speak to it (speech recognition is unreliable for young children and raises privacy
  questions)? *Recommended: text-to-speech for English, no microphone.*
- **Q14.3** Is AI generation needed live, or can texts be generated ahead of time, reviewed and cached (safer, works
  offline)? *Recommended: generated ahead of time and reviewed.*
- **Q14.4** Must a teacher approve each generated text before learners see it? *Recommended: yes.*
- **Q14.5** Which AI provider and model for the Buddy (Groq is set up)? Is there budget for a paid model?
- **Q14.6** Should Buddy sessions be recorded per learner (for analytics), or kept anonymous? *Recommended: a short
  practice log per learner, subject to consent.*

**Phase 15: games**

- **Q15.1** Which games are must-haves? *Recommended: sound match, first sound, blend it and word builder.*
- **Q15.2** Audio: who records the letter sounds and words (needed for correct phonemes, especially in African
  languages), or is text-to-speech acceptable for the MVP?
- **Q15.3** Pictures: original simple illustrations, an openly licensed set (named licence), or emoji?
- **Q15.4** Record game scores per learner, or practice only? *Recommended: practice only for the MVP, with an optional
  per-session summary.*

**Phase 16: ML model**

- **Q16.1** When does the pilot start, and how many schools and learners? Will there be enough data before April 2027?
- **Q16.2** Is there ethics approval or consent for using (anonymised) pilot data to train a model?
- **Q16.3** If there isn't enough data in time, is it acceptable to ship the pipeline with the model off and the rules
  as the at-risk flags? *Recommended: yes, stated clearly in the report.*

**Phase 17: final report**

- **Q17.1** Is there a required template for the test reports (from the grant funder)?
- **Q17.2** Will there be results from real teacher usability sessions or the pilot to include, and who collects them?
- **Q17.3** Hosting for the pilot: stay on free Render and Neon, or upgrade (no sleeping API, backups)?
  *Recommended: upgrade the API to a paid instance for the pilot.*

---

## 8. Known caveats to keep in mind

- **Free hosting:** the free Render API sleeps after 15 minutes (the first visit can take up to a minute; the app
  explains the wait), and free Neon has limits. Fine for the demo, not for a pilot.
- **Session storage:** the session token is kept in localStorage (finding L-02 in the prototype report): low risk
  given the strict CSP, but consider HTTP-only cookies before a wide rollout. It matters more once offline caching
  arrives.
- **SheetJS updates:** SheetJS is installed from `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, not npm. Check
  that site for updates by hand.
- **The demo is shared:** visitors share it and can change it, and it is recreated when the API redeploys with
  `SEED_DEMO=true`. Don't rely on demo data in production docs.
- **Demo groups:** in the demo every reading group's focus comes out as reading comprehension, because the generated
  demo scores are lowest there. A group's focus is "most common weakest skill", while pathways start with
  foundations, so they can differ (explained in `docs/literacy.md`).
- **English-only content:** the starter forms and activities are English only. The `language` on everything is
  already there for others.

---

## 9. Starting the next session (checklist)

1. Read this file, `CLAUDE.md` (architecture), `docs/conventions.md`, `docs/requirements.md` and `docs/literacy.md`.
2. `git fetch origin` and confirm phase 10 is merged (`git log origin/master --oneline -3`). If not, ask Teekay.
3. When Teekay says "Start Phase 11", ask Q11.1–Q11.5, then branch:
   `git switch -c feat/p11-worksheet-sets --no-track origin/master`.
4. Build, test, update the docs and the demo, run `bash scripts/ci-local.sh` and the browser checks, then hand over in
   the format of section 3.3.
