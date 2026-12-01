# Conventions for new features

Rules every new feature follows, so later phases (offline mode, privacy, literacy) don't mean rewriting earlier ones.
The existing patterns (role routers, school scoping, `validate([...])`, `buildUpdateSet`, `withTransaction`) are
described in the project's architecture notes and still apply.

## 1. Writes are safe to repeat (offline-ready)

Phase 13 lets teachers work offline and sync later. A phone may send the same request twice, or hours late.

- **The device can choose the id.** Create endpoints for records made in the classroom (literacy results, messages,
  notes) accept an optional `id` (a UUID made on the device). The server uses it as the primary key.
- **Repeating a request changes nothing.** Creating with an id that already exists returns the existing record
  (200, not a 409) when it belongs to the same user and school. Otherwise it answers 404, so ids reveal nothing.
  Use `INSERT … ON CONFLICT (id) DO NOTHING` and read the row back.
- **Record when it happened.** Records made in the classroom carry `recorded_at`, the time on the device, as well as
  `created_at`, the time it reached the server. Reports use `recorded_at`.
- **Last write wins per record, and is visible.** Updates send the `updated_at` they started from. If the record has
  changed since, the server answers 409 with the current version, so the app can show the conflict instead of
  silently overwriting it.

## 2. Know how sensitive each piece of data is

| Class | Examples | Who may see it | Sent to the AI? |
|---|---|---|---|
| **Special** (POPIA special personal information, and children's health) | `medical_notes`, `special_needs_notes` | School staff who teach the learner | Never |
| **Learner record** | Names, birthday, admission number, marks, literacy results, home language | School staff; the learner's linked parents see their own child's marks, comments and results | Never with a name or id |
| **Contact** | Guardian name, phone, email; staff emails | School staff | Never |
| **School content** | Worksheets, curricula, reading passages | Staff of that school (worksheets), everyone (curricula) | Yes |

- Consent records (`consents`) are learner records. Honour them: a parent's `messaging` answer stops messages and
  emails to that parent about that child; `ai_materials` must be checked by any feature that gives a learner's work or
  level to the AI (the Learning Buddy, phase 14).
- Anything new that identifies a learner or parent must also be cleared by `anonymiseLearners` in
  `services/retention.js` (records are anonymised 10 years after a learner leaves).
- New columns are put in a class in the migration's header comment.
- Parent endpoints list the columns they return. They never use `SELECT *` on `learners`.
- AI prompts are built from school content and grade/level/language only, never from learner records.
- Data that may leave the platform (exports, emails, notifications) carries the least it needs. A notification says
  "New message about Amahle", not the message itself.

## 3. Languages

- `services/languages.js` (backend) and `src/lib/languages.js` (frontend) hold the 12 official languages, spelt the
  way schools write them (isiZulu, Sepedi, siSwati…). Change both together, along with the database check
  constraints in migration 011.
- `classes.language_of_teaching` is the class's language of learning and teaching. Literacy assessments, passages
  and worksheets for a class default to it.
- `learners.home_language` explains results and may later choose the language of parent messages. It allows "Other".
- Worksheet generation supports fewer languages (`WORKSHEET_LANGUAGES`), the ones the AI writes reliably.

## 4. Every phase ships complete

- A numbered migration that is safe to re-run. Never edit an applied one.
- API tests, including scope tests: another school, another class, another parent's child all answer 404.
- UI tests for the main flow. Layouts work at 390 px, keep WCAG AA contrast, and every input has a label.
- The demo seed shows the feature.
- [requirements.md](requirements.md), the README and the architecture notes are updated.
- `bash scripts/ci-local.sh` passes, and the feature is checked in a browser.
