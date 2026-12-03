# Requirements map

What the product has to do, where each requirement stands, and which phase delivers it. This page is updated at
the end of every phase. How new code is written is covered in [conventions.md](conventions.md).

**Status:** ✅ done · 🟡 partly done · ⬜ not started

## Platform

| Requirement | Status | Where / phase |
|---|---|---|
| Secure database and API, with sign-in for staff and parents | ✅ | JWT sessions, invite-only accounts, hashed reset tokens |
| Role-based permissions (super admin, school admin, teacher, parent) | ✅ | One router per role, guarded once |
| Each school's data kept separate | ✅ | Every query scoped by school; `tests/security/` |
| School onboarding (schools, administrators, curricula) | ✅ | Super admin |
| CAPS-aligned curriculum: subjects, topics, terms, the 7-level scale | ✅ | Curricula, assessments, marks |
| Learners are records, not accounts | ✅ | Migration 004 |
| Works on low-end phones and slow connections | ✅ | Phone layouts done; offline classwork in phase 13 ([offline.md](offline.md)) |
| South African languages: a class's language of teaching and a learner's home language | ✅ | Phase 1 (migration 011) |

## Teaching and learning

| Requirement | Status | Where / phase |
|---|---|---|
| Teacher dashboard and class progress | ✅ | Teacher dashboard, marksheets |
| Parent dashboard: a child's progress | ✅ | Parent portal |
| Progress tracking and reports | 🟡 | School reports done; literacy growth and term reports in phase 12 |
| Flags for learners who need support | ✅ | Support notes and low averages; phase 8: reading levels from the literacy benchmarks (needs support, needs urgent support) on the class and learner pages |
| Printable AI worksheets in South African languages | ✅ | Worksheet maker (7 languages) |
| Differentiated worksheet sets: one concept at three levels, per group | ✅ | Phase 11: support, core and extend for one idea, each reading group assigned the closest level; printable, and a learner can answer on a class device |
| Teacher–parent messaging and class announcements | ✅ | Phases 2–3: `/api/messages`, Messages pages for parents, teachers and school admins |
| In-app notifications (and email when it is set up) | ✅ | Phases 2–3: `/api/notifications`, the bell in the top bar |

## Literacy

| Requirement | Status | Where / phase |
|---|---|---|
| EGRA-style diagnostic assessments (letter sounds, words, oral reading fluency, comprehension) | ✅ | Phase 6 (migration 014): seven subtasks, forms managed by the super admin, English starter forms for Grades 1–3, server-side scoring, results API. Phase 7: teachers run them on a phone (timer, tap to mark, stop rule, printable learner sheet, a class Reading tab) ([literacy.md](literacy.md)) |
| Benchmarks for each language, grade, subtask and term | 🟡 | Phase 6: editable by the super admin. The values loaded are **provisional** until the client confirms them |
| A literacy profile for each learner, across the year | ✅ | Phase 8: latest score per skill this year, its level and the change since the one before, for teachers and school admins; parents see scores and "on track" / "getting extra help" ([literacy.md](literacy.md)) |
| At-risk identification: clear benchmark rules first, a machine-learning model once pilot data exists | 🟡 | Phase 8: benchmark rules (the weakest skill sets the level). Phase 16: a watch list for teachers and school admins (a score that fell, or more than one skill below the aim), with the reason written out. The model still waits for a real school's results |
| Learner grouping from assessment results | ✅ | Phase 9 (migration 015): reading groups per class, suggested from the reading levels and edited by the teacher; read only for school admins ([literacy.md](literacy.md)) |
| Personalised learning pathways | ✅ | Phase 10 (migration 016): an activity library (build, practise, stretch per skill; 21 original English starter activities) and a pathway per learner planned from their weakest skills, foundations first, updated after new results; group activities on the Groups tab; home ideas for parents ([literacy.md](literacy.md)) |
| Literacy analytics for classes and schools | ✅ | Phase 12 (migration 018): progress per class, grade and school, worked out when read; a term report PDF per learner; a CSV of reading scores; counts only for the super admin ([literacy.md](literacy.md)) |

## Learning hub

| Requirement | Status | Where / phase |
|---|---|---|
| Offline-first use with sync when back online | ✅ | Phase 13: a teacher’s device keeps classes, learners, reading forms, activities and pathways for 14 days (cleared on sign-out). Reading assessments, marks and pathway ticks wait in a queue and sync once; the teacher chooses when the same mark changed on two devices. Messaging stays online ([offline.md](offline.md)) |
| AI Learning Buddy (teacher-led, on a class device) | ⬜ | Phase 14 |
| Educational games (phonics) | ✅ | Phase 15: sound match, first sound, blend it and word builder, on a parent’s phone and a teacher’s device. The browser speaks the sounds. A short score is saved (home for the parent; home and class for the teacher). Games stay on the device until sign-out ([phonics-games.md](phonics-games.md)) |

## Compliance and quality

| Requirement | Status | Where / phase |
|---|---|---|
| Child protection: learners never sign in; support and medical notes never reach parents or the AI | ✅ | Parent portal, worksheet prompts |
| POPIA: privacy notice, guardian consent, data export, retention | ✅ | Phase 4 (migration 013): `/privacy` notice, Information Officer per school, parents' choices per child, paper forms, learner data export, anonymisation 10 years after leaving (`npm run retention`) |
| Prototype test report | ✅ | Phase 5: [testing/prototype-test-report.md](testing/prototype-test-report.md) and [manual test scripts](testing/manual-test-scripts.md) |
| Final test report and handover | ✅ | Phase 17: [testing/final-test-report.md](testing/final-test-report.md). The Learning Buddy and the at-risk model stay unbuilt, as decided |

## Beyond the original scope (kept)

These weren't asked for, but a real school needs them, so they stay:

- **Year end:** promote, repeat or graduate every learner, and copy classes into the next year.
- **Spreadsheet import** of class registers, with a check of every row before anything is saved.
- **Several schools** run by one super admin.
- **One-click demo sign-in** for the public demo.

## Phases

| Phase | Delivers |
|---|---|
| 1 | Groundwork: this map, [conventions](conventions.md), class and learner languages |
| 2 | In-app notifications and the messaging API |
| 3 | Messaging screens and the notification bell |
| 4 | Privacy and consent (POPIA) |
| 5 | Prototype test report |
| 6 | Literacy assessment data model |
| 7 | Running a literacy assessment (timed reading on a phone or tablet) |
| 8 | Literacy profile and at-risk flags |
| 9 | Reading groups |
| 10 | Learning pathways |
| 11 | Differentiated worksheet sets |
| 12 | Literacy analytics and term reports |
| 13 | Offline mode |
| 14 | Learning Buddy |
| 15 | Educational games |
| 16 | Watch list from the scores already stored. The model waits for pilot data |
| 17 | Final test report and handover ([testing/final-test-report.md](testing/final-test-report.md)) |
