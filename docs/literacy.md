# Literacy assessments (EGRA style)

How Edulens records early grade reading assessments: what a form is, how results are scored, and what the client
still needs to confirm. Phase 6 built the data model, the API and the super admin's content screens; phase 7 added the
teacher's screen for running an assessment on a phone or tablet. See the [requirements map](requirements.md).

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

Phase 8 uses them to flag learners.

> **The benchmarks loaded at the start are provisional.** No benchmarks were supplied, so Edulens starts with modest
> placeholder values (for example, Grade 1 oral reading of 25 words correct per minute by the end of the year), with
> "at risk" at half of "on track". They are marked *provisional* on the Benchmarks screen.
>
> **To do before the pilot:** the client or the teacher committee should replace them with confirmed values, such as the
> Department of Basic Education's published reading benchmarks for the Foundation Phase (check the latest DBE release
> for the language and grade), and untick *provisional* on each one.

## Results

A sitting (`literacy_assessments`) is one learner, one form and one moment, with a result per subtask
(`literacy_subtask_results`). It stores the learner's class and grade **at the time**, the term (from the date unless
the teacher gives one), the teacher and an optional note.

- **Teachers** record results for learners in their own active classes. They can read results recorded in their
  classes, and a current learner's earlier results from other classes. Only the teacher who recorded a result can
  delete it (for mistakes), while the class is active.
- **School admins** read every result at their school.
- **Parents** don't see results yet. Phase 8 decides what they see.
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
| School admin | `GET /api/school-admin/literacy/assessments`, `GET …/assessments/:id` | Read results |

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
