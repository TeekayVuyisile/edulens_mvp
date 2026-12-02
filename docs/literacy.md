# Literacy assessments (EGRA style)

How Edulens records early grade reading assessments: what a form is, how results are scored, and what the client
still needs to confirm. Phase 6 built the data model, the API and the super admin's content screens; phase 7 added the
teacher's screen for running an assessment on a phone or tablet; phase 8 added reading levels, the learner's literacy
profile and what parents see; phase 9 added reading groups; phase 10 added learning pathways and the activity library.
See the [requirements map](requirements.md).

## What is assessed

The first version covers **English**. Every table and screen already takes a language, so another language only needs
its own forms and benchmarks, not code changes.

A teacher picks **one or more subtasks** each time they sit with a learner. A short check might be letter sounds only;
a full term assessment might run all of them.

| Subtask | What the learner does | Score |
|---|---|---|
| First sounds | Hears a word and says its first sound | % correct |
| Letter sounds | Says the sound of each letter in a grid, for 60 seconds | correct letters per minute |
| Familiar words | Reads common words from a grid, for 60 seconds | correct words per minute |
| Made-up words | Sounds out words that aren't real (decoding), for 60 seconds | correct words per minute |
| Oral reading fluency | Reads a short story aloud, for 60 seconds | words correct per minute |
| Reading comprehension | Answers questions on the story they read | % correct |
| Listening comprehension | Hears a story read aloud, then answers questions | % correct |

### Scoring rules (as in EGRA)

The server works out every score from the raw marks the device sends (`services/literacy/subtasks.js`), so all devices
score the same way:

- **Timed subtasks:** correct items ÷ seconds used × 60. A learner who finishes early is scored on the time they
  actually took.
- **Stop rule:** if the first items are all wrong (10 letters, 5 words, 10 story words or 5 first sounds), the teacher
  stops and the score is 0. The server only accepts a stop when the marks show it.
- **Reading comprehension:** each question records the word the learner must reach to answer it. Only questions on the
  part of the story the learner read are asked. The score is out of all the questions, so a learner who read further
  can score higher.
- Marks on items the learner never reached are refused, as is time left over when the learner didn't finish.

## Running an assessment (teachers)

One teacher and one learner, side by side, about 10 minutes. The learner reads from a **printed sheet**; the teacher
marks on their phone or tablet and never on paper.

1. **Start:** from the class's **Reading** tab (who is still to assess this term, with each learner's latest scores),
   or **Assess reading** on a learner's page. The form for the class's grade and language is chosen, with every task
   ticked; untick any to leave them out. Reading comprehension needs oral reading, so they go together.
2. **Print the learner's sheet** once per form (`/teacher/literacy/forms/:formId/sheet`): the letter and word grids and
   the story in large print, one task per page, in the same rows as the teacher's screen. Laminate it and reuse it.
3. **Each task** starts with *What to say*. Timed tasks have a large timer: tap **Start the timer** when the learner
   begins, tap any item read wrongly or skipped (tap again to undo), and either **Learner finished** or wait for the
   time to run out and tap the last item read. If the first items are all wrong, the screen offers **Stop this task**
   (the stop rule). Spoken tasks have *Correct / Wrong / No answer* for each item; comprehension questions about the
   part of the story the learner didn't reach are shown as *not asked*.
4. **Check and save:** each task's score, then optional notes, then **Save the results**. The results page shows the
   scores and the marks behind them (crossed-out mistakes, the last item read, unread items).

**Nothing is lost.** Finished tasks are kept on the device while the assessment is in progress, so a reload or a closed
tab carries on from the next task. The sitting's id is made on the device when it starts, so pressing *Save* again
after a network error never records it twice. Only the teacher who recorded a result can delete it (for mistakes, such
as the wrong learner).

## Forms

A form is one version of the test for a language and grade (for example *English Grade 1 · Form A*). The super admin
manages forms under **Literacy** in the menu:

- **Draft:** add, change or remove subtasks. Teachers can't see drafts.
- **Published:** teachers can use it. It is **locked**, because results point at its items. To change it, make a copy:
  the copy is a new draft.
- **Archived:** hidden from teachers for new assessments. Its results are kept, and it can be published again.

A form with results can't be deleted. Archive it instead.

### Where the content comes from

The three starter forms (English Grades 1–3, Form A) were **written for Edulens**: the stories, questions and word
lists are original, released under CC BY 4.0, so schools may print and adapt them. The made-up words were checked
against English and Afrikaans, so none is a real word a South African child might know. `npm run migrate` loads them
once (`services/literacy/starterContent.js`); a form the super admin deletes stays deleted.

Every form records its **source and licence**. Published EGRA instruments and reading-scheme passages are often
copyrighted, so only add stories you wrote or have permission to use. For other languages, the
[African Storybook](https://africanstorybook.org) publishes openly licensed stories in South African languages (check
each story's licence).

It is good practice to have **two or three equivalent forms per grade** (Form A, B, C), so a learner doesn't read the
same story every term. Copy Form A and change its content to make Form B.

## Benchmarks

A benchmark is set per language, grade, subtask and term:

- at or above **on track**: on track;
- between the two: needs support;
- below **at risk**: needs urgent support.

A result is compared with the benchmark for **the language, grade and term it was recorded in** (all stored on the
sitting), so a Grade 1 score from term 1 is judged against term 1, even when it is read later in the year. A subtask
with no benchmark for that term (for example Grade 1 oral reading in term 1) gets no level.

> **The benchmarks loaded at the start are provisional.** No benchmarks were supplied, so Edulens starts with modest
> placeholder values (for example, Grade 1 oral reading of 25 words correct per minute by the end of the year), with
> "at risk" at half of "on track". They are marked *provisional* on the Benchmarks screen.
>
> **To do before the pilot:** the client or the teacher committee should replace them with confirmed values, such as the
> Department of Basic Education's published reading benchmarks for the Foundation Phase (check the latest DBE release
> for the language and grade), and untick *provisional* on each one.

## Reading levels and the literacy profile

Levels are worked out whenever results are read (`services/literacy/profile.js`), never stored, so changing a
benchmark changes the levels straight away and nothing has to be recalculated.

- **Each skill** (subtask) takes its **latest score in the school year**, with the score before it (which may be from
  an earlier year) to show progress.
- **The learner's overall level is their weakest skill.** One skill needing urgent support is enough to flag them,
  because the profile is there to find who needs help, and the profile shows which skill it is. Skills without a
  benchmark are left out; a learner with no levelled skill has no level ("No level yet").
- Where a level rests on a **provisional** benchmark, the screens say so.
- A **watch list** (`watch` on the profile) is worked out the same way, and not stored. A skill whose latest score is lower than the one before it gets a note. Two or more skills below the aim get one note naming them; if any of those aims is still provisional, the note says the expected levels are not confirmed yet. Teachers and school admins see the notes on the class Reading tab and the learner's Reading panel. Parents do not receive `watch`.

| Who | Where | Sees |
|---|---|---|
| Teacher | Class → *Reading* | Each learner's level and latest score per skill, counts per level with a filter, who is still to assess, and a watch note when a score fell or more than one skill is below the aim |
| | Learner → *Reading* | Overall level; per skill the score, the on-track value, the level and the change since the previous score; the same watch notes; every assessment |
| School admin | Class page, learner record, result page | The same, read only |
| Parent | Child's page → *Reading* | See below |

### What parents see

Parents see their child's **latest score per skill**, the score before it, and, against confirmed benchmarks only,
**the aim for the term** and a plain-language level: **On track** or **Getting extra help**. They never see "needs
support", "needs urgent support" or "at risk", the teacher's notes or the marks per item; the teacher is better placed
to explain a concern in person. While a benchmark is **provisional**, parents see the score alone with a note that the
school is still confirming the expected levels, so a placeholder never tells a family their child is behind. The rule
is in `parentView` (`services/literacy/profile.js`).

A **term report** uses the same parent wording. Parents can download it as a PDF. The file is generated on the school's
server. It includes the term's marks and CAPS levels, the reading scores, and the teacher's comment. It does not
include at-risk wording, the learning pathway, or the teacher's private notes.

## Reading groups

Teachers group a class's learners for guided reading (class *Groups* tab; migration 015). A group has a name, an
optional focus skill and notes, and its learners. A learner is in at most one group per class; adding them to
another group moves them. Any teacher of the class can change the groups while the class is active; past classes
and school admins (class page) see them read only. Parents don't see groups.

**Suggested groups** (`services/literacy/groups.js`), offered while a class has no groups:

- Learners are grouped by level: needs urgent support, needs support, on track. A level with more than 10 learners
  is split into equal groups, those with the closest standing together (standing: the average of score ÷ on-track
  value across their levelled skills).
- Each group's focus is the skill most of its learners are furthest below the benchmark in.
- Learners with no level yet (not assessed, or no benchmark) aren't placed; the teacher adds them.
- Names are neutral (Sunbirds, Springboks, Baobabs…) so a name never tells the class which group is behind. The
  teacher sees the levels; learners hear only the name.

The teacher checks the suggestion before it is saved, and can then change anything. A learner who leaves the class
drops out of the list (the row is kept; it is part of the learner's data export).

Writes follow the conventions: a new group may carry a device-made id (a resend stores it once), creating the
suggested groups again changes nothing, and an edit can send the `updated_at` it started from (409 with the current
group if someone changed it meanwhile).

## Learning pathways

A learning pathway is an ordered list of short, teacher-led activities for one learner, aimed at the reading skills
they find hardest (migration 016). It is planned from the learner's profile and adapts when new results come in.

**The activity library** is platform content, like forms: the super admin manages it (*Literacy → Activities*), and
teachers browse it (*Activities* in the menu) and print any activity. Each activity practises one skill at a stage:

| Stage | For | |
|---|---|---|
| Build | needs urgent support | first steps |
| Practise | needs support | practice |
| Stretch | on track | to go further |

It also has the grades it suits, its language, time, how learners work (small group, pairs, one to one, whole class),
materials, steps, and an optional idea for parents. Edulens starts with 21 original English activities (one per skill
and stage, `services/literacy/starterActivities.js`, CC BY 4.0) that need little more than chalk and paper. An
activity on a pathway can't be deleted, only archived (then it isn't suggested any more).

**Planning** (`services/literacy/pathways.js`):

1. **Skills:** those needing urgent support, then support, furthest below the benchmark first, up to three. A learner on
   track in everything gets one *stretch* skill: the one closest to its benchmark that has a stretch activity for the
   grade.
2. **Order:** foundations first, in the order skills are assessed (sounds, letters, words, decoding, fluency,
   comprehension), because the later skills depend on the earlier ones.
3. **Activities:** up to three per skill, in the class's language and grade, starting at the stage that fits and
   getting harder. If none fits that stage for the grade, the hardest one there is. Activities the learner finished
   on an earlier pathway aren't suggested again.

**Using it:** on the learner's page the teacher sees the suggested pathway and starts it, then marks each activity
done or skipped (with an optional note, which parents never see), adds activities from the library, and closes it to
start afresh. When a newer reading assessment exists than the one the pathway was planned from, the page offers to
**update** it: finished steps stay, the rest are planned again. On the class's *Groups* tab each group shows the
activity that is next on most members' pathways, with **Done with the group**, and can start pathways for members who
have none. School admins see pathways read only on the learner record.

**Parents** see up to two *Try at home* ideas from the next activities on their child's pathway: the idea only, never
the activity's reason, the level or the teacher's notes.

## Worksheet sets

A worksheet set is one idea taught at three levels (migration 017), so a class working on, for example, the /b/ sound
gets a shorter version, the main practice, and a version that asks a little more. The levels are called support, core
and extend for the teacher. A printed page is labelled with the reading group's name (Sunbirds, Springboks…), never
with "easy" or "hard".

Each group is assigned the level closest to its learners: needs urgent support → support, needs support → core, on
track → extend. A mixed group gets the level that needs more help. Several groups can share one level. The teacher
can change the assignment.

The three worksheets are written in one AI call, from the idea, the reading skill, the grade and the language only.
No learner's name, id or results are sent. If that reply doesn't pass the checks, the app asks for the three
worksheets one at a time. A set counts as one toward the teacher's daily limit. The teacher can edit each version,
then save the set to the school library.

A learner can also answer a worksheet on the class device, with the teacher signed in. Multiple choice and true or
false are taps; other questions have a short answer the teacher can help with. The mark is worked out on the server.
Sending the same attempt twice stores it once. The answers are part of the learner's record (included in the data
export) and are cleared when the record is anonymised; the mark stays. Parents don't see these answers.

From a pathway step, *Make a worksheet for this skill* opens the set maker with that skill and class filled in.

## Progress and term reports

Class and school progress (phase 12, migration 018) is worked out when someone opens the screen. Nothing about a
level is stored. A learner's level in a term is their weakest skill that term, the same rule as the profile. The
previous term is the one before it. "Moved up" means that level improved.

The class *Progress* tab (and the school admin's class page) shows, for the chosen term: how many learners were
assessed, each skill's levels and average, the average across the year's terms, who changed level, who is still to
assess, pathway activities done, and each reading group's levels. The term defaults to the latest term that has a
result, so a class assessed in term 3 still shows that term in December.

School *Reports* adds the same picture across classes, with a filter for year, grade and term, and a CSV of every
reading score (learner, class, skill, score, level). A cell that starts with `=`, `+`, `-` or `@` is prefixed with an
apostrophe so a spreadsheet does not treat it as a formula.

The **term report** for one learner is a PDF downloaded from their page. Staff see the bands (including "Needs
support" and "Needs urgent support"), a note when the benchmarks are still provisional, the pathway focus, and can
write one comment for that learner, year and term. Sending the same device id again does not overwrite the comment.
Parents see the parent wording above. The comment is part of the learner's record: it is in the data export, it is
cleared when the record is anonymised, and the activity log stores that a comment was written without storing the
words.

The super admin's dashboard shows how many assessments were recorded and how the levels fall per grade and school.
It does not include learner names.

## Results

A sitting (`literacy_assessments`) is one learner, one form and one moment, with a result per subtask
(`literacy_subtask_results`). It stores the learner's class and grade **at the time**, the term (from the date unless
the teacher gives one), the teacher and an optional note.

- **Teachers** record results for learners in their own active classes. They can read results recorded in their
  classes, and a current learner's earlier results from other classes. Only the teacher who recorded a result can
  delete it (for mistakes), while the class is active.
- **School admins** read every result at their school.
- **Parents** see the latest scores the parent's way (see *What parents see* above).
- **Offline ready:** the device can choose the id, so a result sent twice is stored once (`docs/conventions.md`).

Results are part of the learner's record. A learner with results can't be deleted (mark them as having left instead).
Results are included in the learner's data export. When a learner is anonymised, the notes are cleared and the scores
stay, like marks.

## API

| Who | Endpoint | Does |
|---|---|---|
| Super admin | `GET/POST /api/super-admin/literacy/forms`, `GET/PUT/DELETE …/forms/:formId` | Forms (changes to drafts only) |
| | `PUT/DELETE …/forms/:formId/subtasks/:subtask` | A draft's subtask content |
| | `PATCH …/forms/:formId/status { status }`, `POST …/forms/:formId/copy` | Publish, archive, copy |
| | `GET/PUT /api/super-admin/literacy/benchmarks`, `DELETE …/benchmarks/:benchmarkId` | Benchmarks (PUT adds or replaces) |
| Teacher | `GET /api/teacher/literacy/forms`, `GET …/forms/:formId` | Published forms with their content |
| | `POST /api/teacher/literacy/assessments` | Record a sitting (see below) |
| | `GET …/assessments?class_id=` or `?learner_id=`, `GET/DELETE …/assessments/:id` | Read and delete results |
| | `GET …/literacy/profiles?class_id=`, `GET …/literacy/learners/:learnerId/profile` | Profiles for a class's current learners (with counts per level) or one learner |
| School admin | `GET /api/school-admin/literacy/assessments`, `GET …/assessments/:id`, `GET …/forms/:formId` | Read results and the form behind one |
| | `GET …/literacy/profiles?class_id=`, `GET …/literacy/learners/:learnerId/profile` | As for teachers, any class or learner at the school |
| Parent | `GET /api/parent/children/:learnerId` (`reading`) | The parent's view of the profile |
| Teacher, school admin | `GET /api/teacher/classes/:classId/analytics`, `GET /api/school-admin/classes/:classId/analytics` | A class's progress for a term |
| School admin | `GET /api/school-admin/literacy/analytics`, `GET …/literacy/export` | The school's progress, and the CSV |
| Teacher, school admin | `GET/PUT …/learners/:learnerId/term-report`, `GET …/term-report.pdf` | The term report and its comment; the PDF |
| Parent | `GET /api/parent/children/:learnerId/term-report`, `GET …/term-report.pdf` | The parent's version of the report |
| Super admin | `GET /api/super-admin/literacy/summary` | Assessment and level counts, with no learner names |
| Teacher | `GET/POST /api/teacher/worksheets/sets`, `POST …/sets/generate`, `GET/PUT/DELETE …/sets/:setId` | A three-level set for one idea; generate (one AI call, or three if that fails), save, edit, assign groups |
| | `POST/GET …/worksheets/library/:worksheetId/attempts` | A learner's answers on a device, and the marks for learners the teacher teaches |
| Teacher | `GET/POST /api/teacher/classes/:classId/reading-groups`, `POST …/reading-groups/suggested` | A class's groups (with members' levels, learners in no group, the suggestion, and each group's worksheets) |
| | `PUT/DELETE /api/teacher/reading-groups/:groupId`, `PUT …/:groupId/members { learner_ids }` | Edit, delete, set who is in a group |
| School admin | `GET /api/school-admin/classes/:classId/reading-groups` | Read a class's groups |

The learner profile endpoints also return `group`: the learner's group in their current class, or null.

| Who | Endpoint | Does |
|---|---|---|
| Super admin | `GET/POST /api/super-admin/literacy/activities`, `GET/PUT/DELETE …/activities/:activityId`, `PATCH …/:activityId/status` | The activity library (delete only when unused) |
| Teacher | `GET /api/teacher/activities?skill=&grade=&language=`, `GET …/activities/:activityId` | Browse active activities |
| | `GET/POST /api/teacher/learners/:learnerId/pathway` | The open pathway (and `stale`), or the suggested `plan`; start one (device id) |
| | `POST /api/teacher/pathways/:pathwayId/replan`, `…/close`, `…/steps { activity_id }`, `PUT …/steps/:stepId { status, note }` | Update after new results, close, add an activity, mark a step |
| | `GET/POST /api/teacher/classes/:classId/pathways`, `POST /api/teacher/reading-groups/:groupId/activities/:activityId/done` | Progress per learner; start several; an activity done by a group |
| School admin | `GET /api/school-admin/learners/:learnerId/pathway` | Read a learner's pathway |
| Parent | `GET /api/parent/children/:learnerId` (`reading.at_home`) | Ideas to try at home |

Every result read through the API carries the benchmark that applied (`on_track`, `at_risk`, `provisional`, null
when there is none) and its `band` (`on_track`, `needs_support`, `urgent` or null).

Recording a sitting:

```json
{
  "id": "device-made uuid (optional)",
  "learner_id": "…", "form_id": "…",
  "recorded_at": "2027-02-14T09:30:00+02:00", "notes": "optional",
  "results": [
    { "subtask": "letter_sounds", "seconds_used": 60, "last_attempted": 39, "incorrect": [1, 5, 9] },
    { "subtask": "oral_reading", "seconds_used": 60, "last_attempted": 29, "incorrect": [3, 17] },
    { "subtask": "reading_comprehension", "answers": ["correct", "incorrect", null, null, null] }
  ]
}
```

Item positions start at 0. `answers` holds `correct`, `incorrect`, `no_response`, or `null` for a question that wasn't
asked. Add `"discontinued": true` when the stop rule ended a subtask.
