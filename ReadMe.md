# Edulens LMS

**A learning management system for South African Foundation Phase schools (Grade R – Grade 3).**
Schools organise classes and learners, teachers record marks against the CAPS curriculum, parents follow
their children's progress from their phones, and AI writes printable worksheets.

[![Live demo](https://img.shields.io/badge/live%20demo-edulens--lms--app.onrender.com-4F46E5)](https://edulens-lms-app.onrender.com)
[![CI](https://github.com/TeekayVuyisile/edulens_mvp/actions/workflows/ci.yml/badge.svg)](https://github.com/TeekayVuyisile/edulens_mvp/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-20%2B-339933)
![React](https://img.shields.io/badge/React-19-61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1)

> **Try it live: [edulens-lms-app.onrender.com](https://edulens-lms-app.onrender.com)**
> On the sign-in page, pick **Teacher**, **School Admin** or **Parent** under *Explore the demo*. You're signed in
> with one click, no password needed. The free server sleeps when idle, so the first visit can take up to a minute.

### Watch the demo (1:43)


https://github.com/user-attachments/assets/6d92d799-6328-4ea3-8b6d-dfedd7f2eca4



A captioned walkthrough of the demo school, with no sound needed:

1. **Teacher:** one-click demo sign-in, marks entry with live percentages and CAPS levels, the class marksheet, and an
   AI-written worksheet.
2. **School admin:** the school dashboard, reports, and closing the year.
3. **Parent:** a child's marks with the teacher's comments.

| Marks entry (teacher) | Reports (school admin) |
|---|---|
| ![Marks entry](docs/screenshots/teacher-marks-entry.png) | ![Reports](docs/screenshots/school-admin-reports.png) |
| **Marksheet (teacher)** | **Child progress (parent)** |
| ![Marksheet](docs/screenshots/teacher-marksheet.png) | ![Parent portal](docs/screenshots/parent-child-progress.png) |

---

## Why

Foundation Phase teachers in South Africa track learners against **CAPS** and report on a **7-level achievement
scale**. Much of that still lives in paper registers, spreadsheets and WhatsApp groups. Edulens keeps it in one place,
in the language schools already use: grades R–3, terms 1–4, CAPS levels, admission numbers, guardians reached on WhatsApp,
and each class's language of teaching alongside every learner's home language (all 12 official languages).

## What each role can do

| Role | Highlights |
|---|---|
| **Super admin** | Add schools and invite their administrators · build curricula (subjects → topics) and assign them per grade and year · **literacy assessment forms** (EGRA-style letter, word and story tasks) and the benchmarks results are compared with · the **reading activity library** pathways are built from · platform dashboard, including reading-assessment counts (no learner names) |
| **School admin** | Read every parent conversation and write to a class or the whole school · **POPIA tools**: Information Officer, consent overview and paper forms, a learner's data as a download, anonymising old records · invite teachers · create classes and assign class and support teachers · keep the learner register (or **import it from Excel/CSV** with row-by-row checks) · move learners between classes · school reports by class, subject and CAPS level, plus reading progress and a CSV of reading scores · a learner's term report as a PDF · **close the academic year** (promote, repeat, finish Grade 3) · invite parents |
| **Teacher** | Dashboard of what still needs marking · class marksheets · create assessments from the class's curriculum · **fast marks entry** (Enter → next learner, live % and CAPS level, comments) · attach worksheets and links · learner profiles · **AI worksheet maker** with a shared school library and printing · **worksheet sets**: one idea at three levels, assigned to reading groups, printable or answered on a device · **message parents** and send class announcements · **run reading assessments on a phone** (timer, tap the words read wrongly, printable learner sheet) · **reading levels** per learner and class (who needs support), with a watch note when a score fell or more than one skill is below the aim · **reading groups** suggested from those levels · **learning pathways**: activities for each learner's weakest skills, updated as they progress · **progress** for the class across terms, and a term-report PDF with a comment for the family · **offline classwork**: reading assessments, marks and pathway ticks stay on the device without a signal and sync when it returns · **phonics games** (sound match, first sound, blend it, word builder) a child can play in class, with a short score saved |
| **Parent** | One login for all their children (even across schools) · marks per subject, every mark with the teacher's comment, and what the CAPS levels mean · **reading scores** with the aim for the term · a **term report** to download (scores, CAPS levels, on track or getting extra help, and the teacher's comment) · **message the teacher** and read class announcements · **privacy choices** per child · **phonics games** to play at home, with a short score the teacher can see as practice (not each tap) |

Learners don't have accounts; they're records the school manages. Staff and parents are **invited** and set their own
passwords: admins never see or choose anyone's password. Invitation links can be emailed or shared on WhatsApp.

## Try it

### The demo

Open the [live demo](https://edulens-lms-app.onrender.com) and choose a role under **Explore the demo** on the sign-in
page. A banner shows while you're in a demo account, with a button to try another role.

| Role | Try this |
|---|---|
| Teacher | Assessments → *Reading for meaning* (half marked) · Grade 1A marksheet · Worksheets → *New worksheet* · Messages (a parent is waiting for a reply) |
| School admin | Dashboard → Reports → Year end · open a learner and invite a parent |
| Parent | Amahle (Grade 1A) and Lwazi (Grade 3A) · the bell (a new announcement) · *Message the teacher* · the privacy prompt; try it on your phone |

The demo is **Sunflower Primary (Demo)**, with 4 classes, 25 learners, five assessments per class with marks and comments,
learners who need support, and one learner waiting for a class. It is shared, so other visitors may have changed things.

To get the same buttons locally, run `npm run seed:demo` and set `DEMO_LOGIN=true` in `backend/.env`. One-click
sign-in is off unless that flag is set, and it only opens the demo school's accounts. `npm run migrate` also creates a
development super admin (`superadmin@edulens.com` / `Admin123!`); on the live site the super admin is private.

### Run it locally

You need **Node.js 20+** and **PostgreSQL 17** (or a free [Neon](https://neon.tech) database).

```bash
# 1. API
cd backend
npm install
cp .env.example .env        # set DB_* (or DATABASE_URL) and JWT_SECRET
npm run migrate             # creates the schema and the development super admin
npm run seed:demo           # optional: demo school and accounts
npm run dev                 # http://localhost:5000/api/health

# 2. Web app (another terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to port 5000)
```

If port 5000 is taken, run the API with `PORT=5055 npm run dev` and the web app with
`API_PROXY_TARGET=http://127.0.0.1:5055 npm run dev`.

### AI worksheets (free with Groq)

Worksheet generation works with **[Groq](https://console.groq.com/keys)** (free tier) or OpenAI. Add a key to
`backend/.env` and restart the API:

```env
AI_PROVIDER=groq
GROQ_API_KEY=gsk_...
# optional: GROQ_MODEL=openai/gpt-oss-20b (the default)
```

If Groq retires a model or your key can't use it, the generator moves on to the next model it knows
(`openai/gpt-oss-120b`, then `llama-3.1-8b-instant`). Without a key, teachers see a clear "not set up yet" message and
everything else works.

## How it's built

```mermaid
flowchart LR
  subgraph Browser
    UI[React 19 + Vite<br/>React-Bootstrap · framer-motion]
  end
  subgraph API[Express 5 API]
    R[Role routers<br/>super-admin · school-admin · teacher · parent] --> C[Controllers]
    C --> M[Models<br/>parameterised SQL]
    C --> S[Services<br/>import · year end · worksheets · invites · notifications]
  end
  UI -- "/api + JWT" --> R
  M --> DB[(PostgreSQL 17<br/>Neon in production)]
  S -- "OpenAI-compatible API" --> AI[Groq / OpenAI]
```

| Layer | Choices |
|---|---|
| Frontend | React 19, Vite, React-Bootstrap themed with a custom design system (`docs/design-system.md`), framer-motion, Recharts, Lucide icons |
| Backend | Express 5, raw `pg` (no ORM) with parameterised SQL, express-validator, JWT auth, multer (in-memory uploads), SheetJS for Excel |
| Database | PostgreSQL 17 with numbered, re-runnable SQL migrations (`database/migrations/`) |
| AI | OpenAI SDK against Groq or OpenAI: strict JSON schema output where the model supports it (JSON mode otherwise), every reply validated, with model fallback |
| Hosting | Render static site (the app, on a CDN) + Render web service (the API), and a Neon Postgres database |
| Testing & CI | Vitest + Supertest against a real Postgres, Vitest + Testing Library for the UI; GitHub Actions on every push |

### Engineering decisions worth a look

- **Multi-school by design.** Every query is scoped to the caller's school. Teachers reach classes, learners and marks
  only through their class assignments, and parents reach only linked children. Anything outside that scope answers
  *404*, so ids reveal nothing. Tests in `backend/tests/security/` check that this holds.
- **No admin-set passwords.** Invitations and resets use single-use, hashed tokens. Sessions end when a password changes,
  and deactivated users or schools are locked out on their next request.
- **Hardened since the MVP.** SQL injection through dynamic `UPDATE`s was fixed with column allow-lists
  (`backend/src/db/sql.js`). Plaintext passwords that the old activity logger had saved were scrubbed (migration 003).
  Public file uploads became authenticated downloads stored in the database. AI-written HTML (an XSS risk) was replaced
  by validated JSON rendered as React elements.
- **Data integrity in the database.** Class capacity is enforced with row locks, so two admins can't overfill a class.
  Year end runs in one transaction and only once per school and year. Every placement is kept in class history.
- **Real-world inputs.** The register import accepts `DD/MM/YYYY` dates, common column spellings, and phone numbers that
  Excel stripped of their leading 0. It shows every row's problems before anything is saved.
- **Private messaging by design.** Each parent account has its own conversation with the school, so separated
  parents never read each other's messages. School admins can read every conversation (child protection), and every
  screen says who can read it. Notifications and emails carry a title and a link, never the message, and the activity
  log records that a message was sent but not what it said.
- **POPIA by design.** A public [privacy notice](https://edulens-lms-app.onrender.com/privacy), an Information Officer per
  school, and consent per child and purpose (school record, messages, AI materials), never pre-ticked and kept as a
  history, whether answered in the app or recorded from a paper form. Turning messages off really stops them. A
  school can download everything held about a learner for an access request, and records are anonymised 10 years after
  a learner leaves (a database trigger records when they left; `npm run retention -- --apply` or the Privacy page).
- **Early grade reading assessments (EGRA style).** Seven subtasks (first sounds, letter sounds, familiar and made-up
  words, oral reading fluency, reading and listening comprehension); a teacher picks which to run. The server scores
  every result from the raw marks (per minute, or % correct, with EGRA's stop rule), and comprehension questions are
  only asked about the part of the story a learner reached. Published forms are locked because results point at their
  items. The starter English forms were written for Edulens and are openly licensed ([docs/literacy.md](docs/literacy.md)).
  Each score is compared with the benchmark for its grade and term, which flags learners who need support; parents see
  the scores with "on track" or "getting extra help", never "at risk".
- **Accessible, phone-first UI.** WCAG AA contrast, labelled inputs with inline errors, `aria-invalid` on bad marks,
  keyboard-friendly marks entry, reduced-motion support, and tables that fold into cards at 390px.

## Tests

```bash
cd backend && npm test      # API tests against a throwaway edulens_lms_test database
cd frontend && npm test     # UI tests (jsdom)
bash scripts/ci-local.sh    # everything CI runs: lint, tests and build for both
npm run test:coverage       # in either project: coverage report
```

The API suite creates its own `edulens_lms_test` database (the name must end in `_test`), so it never touches
development or production data. It never calls a paid AI API; a local stub covers the provider code.

The [prototype test report](docs/testing/prototype-test-report.md) records the first cycle: 339 API and 83 UI tests
(91% and 74% line coverage), every API route checked for 401/403, an 18-scenario browser run, a WCAG 2.1 AA audit, and
load times on a throttled phone. The [final test report](docs/testing/final-test-report.md) covers reading, offline
classwork, phonics games and the watch list: 450 API tests and 124 UI tests passing, and says which checks (real email,
a screen reader, a real phone, a load test, a fresh accessibility audit) were not repeated. The browser scripts live in
`scripts/qa/`, and the [manual test scripts](docs/testing/manual-test-scripts.md) list every flow step by step.

## Deploying (Render + Neon)

The repo includes a **Render blueprint** (`render.yaml`) with two free services: a **static site** (`edulens-lms-app`)
that serves the React app from Render's CDN, and a **web service** (`edulens-lms`) that runs the API. The static site
never sleeps, so the app opens at once even when the API is asleep.

1. **Neon:** create a Postgres 17 project (AWS Frankfurt is closest to Render's Frankfurt region) and copy its
   connection string (`postgres://…?sslmode=require`).
2. **Render:** *New → Blueprint*, pick this repository, then fill in `DATABASE_URL`, `FRONTEND_URL` (the static site's
   `https://….onrender.com` URL; it is the CORS origin and the base of emailed links), `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` and, optionally, `GROQ_API_KEY`.
3. Every start runs `npm run start:render`: it applies new migrations, creates the super admin and (with
   `SEED_DEMO=true`) the demo school once, then starts the server. `JWT_SECRET` is generated by Render, and
   `DEMO_LOGIN=true` adds the one-click demo buttons to the sign-in page.
4. Every push to `master` redeploys. Render checks `/api/health` before switching traffic to the new version.

The static site's `VITE_API_URL` must be the API's public URL; update it (and `FRONTEND_URL`) if a service is renamed.

Free web services sleep after 15 minutes without traffic and take up to a minute to wake. The app pings
`/api/health` as soon as it loads, shows a "Waking up the demo server…" notice if the API is slow, and holds API
requests until it answers, so the 15-second request timeout never trips during a cold start.
A migration also sets the database time zone to `Africa/Johannesburg`, so dates match what schools see.

## Project layout

```
backend/
  src/routes/          one router per role (+ auth)
  src/controllers/     superAdmin/ schoolAdmin/ teacher/ parent/
  src/models/          SQL per table (Learner, Class, Assessment, Guardian, Worksheet…)
  src/services/        learner import, year end, invites, AI worksheets, activity feed
  tests/               API tests by role, security and database
frontend/
  src/pages/           pages per role, plus dashboards/
  src/components/      ui/ kit, learners/, worksheets/, charts/, layout/
  src/styles/          theme, UI kit and classroom styles
database/migrations/   001–013, applied in order
docs/                  requirements map, conventions, literacy assessments, test report (docs/testing/), design system, screenshots, demo video
scripts/qa/            browser checks: end-to-end smoke run, accessibility audit, performance
render.yaml            Render blueprint
```

## Roadmap

The full plan, with the status of every requirement, is in [docs/requirements.md](docs/requirements.md). Next up:

- Worksheets differentiated per reading group
- Offline mode for schools with patchy connectivity

---

Built by **Teekay** · [github.com/TeekayVuyisile](https://github.com/TeekayVuyisile)
