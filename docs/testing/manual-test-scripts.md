# Manual test scripts

Step-by-step checks a tester (or the client's teacher committee) can follow in the app. Each script lists where it is
also checked automatically:

- **Smoke**: `scripts/qa/smoke.mjs` runs it in a real browser against the demo school.
- **API**: a backend test in `backend/tests/…`.
- **UI**: a frontend test in `frontend/src/test/…`.

Use the [live demo](https://edulens-lms-app.onrender.com) or a local copy with `npm run seed:demo`. The demo
accounts are on the sign-in page under *Explore the demo*; the super admin uses the account in `backend/.env`.

Results from the latest run are in the [prototype test report](prototype-test-report.md).

## Signing in

| ID | What to do | What should happen | Also checked by |
|---|---|---|---|
| A-01 | Sign in with an email and password. | The dashboard for that role opens. | Smoke; API `auth/login.test.js`; UI `auth.test.jsx` |
| A-02 | Sign in with a wrong password. | "Invalid credentials"; you stay on the sign-in page. | Smoke; API `auth/login.test.js` |
| A-03 | Click each *Explore the demo* button. | You're signed in as that role, with a "Demo account" banner. | Smoke; API `auth/demoLogin.test.js`; UI `demoLogin.test.jsx` |
| A-04 | Sign out, then open `/teacher/classes`. | You're sent to the sign-in page. | Smoke; UI `auth.test.jsx` |
| A-05 | *Forgot password?* with a real and a made-up email. | The same message both times, so nobody can tell which emails have accounts. | Smoke; API `auth/passwordReset.test.js` |
| A-06 | *My profile* → *Password* tab → change your password (not on a demo account). | Wrong current password is explained; after a change you stay signed in, other devices are signed out, and an email says the password changed. Demo accounts explain they can't change it. | Smoke (demo); API `auth/changePassword.test.js`; UI `profile.test.jsx` |
| A-07 | Leave the app open, deactivate the account from another admin session, then click anything. | You're signed out with a message. | API `auth/authMiddleware.test.js`; UI `auth.test.jsx` |

## Super admin

| ID | What to do | What should happen | Also checked by |
|---|---|---|---|
| S-01 | *Schools* → add a school. | It appears in the list. | Smoke; API `superAdmin/schools.test.js`; UI `superAdmin.test.jsx` |
| S-02 | Open a new school: the *Overview* says what is left to set up; invite its administrator, then open the *Administrators* and *Curricula* tabs. | A link to share appears (and is emailed when email is set up); each tab has its own address and the back button returns to the previous tab. | API `superAdmin/schools.test.js`; UI `superAdmin.test.jsx` |
| S-03 | *Curricula* → add a subject and topic; assign the curriculum to a school. | The school's teachers can pick that subject and topic for assessments. | API `superAdmin/curricula.test.js` |
| S-04 | *Users* → deactivate a user. | They can no longer sign in. | API `superAdmin/users.test.js` |
| S-05 | *Literacy* → *New form*; add oral reading fluency, then reading comprehension with a question tied to a word; publish. | Comprehension can only be added after the story; each question shows the word that answers it; once published the form is locked and can only be copied. | API `literacy/forms.test.js`; UI `literacy.test.jsx` |
| S-06 | *Literacy* → *Benchmarks* → change a provisional value and untick *provisional*. | The note says how many are still provisional; “at risk” can't be above “on track”. | API `literacy/forms.test.js`; UI `literacy.test.jsx` |
| S-07 | Open a school; open the dashboard. | *At a glance* shows current learners per grade (with "No class") and results recorded per month, with no names. *Reading assessments* shows stacked levels per grade, Grade R first. | API `superAdmin/schools.test.js`; UI `superAdmin.test.jsx`, `chartsC.test.jsx` |

## School admin

| ID | What to do | What should happen | Also checked by |
|---|---|---|---|
| SA-01 | *Classes* → create a class with a class teacher and a language of teaching. | The class page shows "Grade · year · language". | Smoke; API `schoolAdmin/classes.test.js`, `languages.test.js`; UI `schoolAdmin.test.jsx` |
| SA-02 | *Learners* → add a learner with a home language, in a class. | They appear in the register and the class. A full class can't be chosen. | Smoke; API `schoolAdmin/learners.test.js`; UI `schoolAdmin.test.jsx` |
| SA-03 | *Learners* → *Import* a spreadsheet with one bad row. | The check lists each row's problems before anything is saved; importing adds only the good rows. | API `schoolAdmin/import.test.js`; UI `schoolAdmin.test.jsx` |
| SA-04 | Open a learner → *Move class*. | Their class history shows both classes. | API `schoolAdmin/learners.test.js` |
| SA-05 | Open a learner → *Parent portal* → *Invite*. | An invitation link to share appears. | Smoke; API `parent/portal.test.js` |
| SA-06 | *Reports* → pick a grade and term, then open the *Classes*, *Subjects* and *Needs support* tabs. | Averages and CAPS levels per class and subject; the filters stay the same on every marks tab (they are in the address). | API `schoolAdmin/dashboard.test.js` |
| SA-07 | *Year end* → step 1: copy this year's classes into next year; step 2: go through each class (*Next class*); step 3: *Review and close*. | Every learner is promoted, repeated or graduated as chosen; last year's classes become read-only. | API `schoolAdmin/yearEnd.test.js`; UI `yearEnd.test.jsx` |
| SA-08 | *Privacy* → *Information Officer* tab: set the officer. Open a learner → *Record a paper form*; *Download data*. | The consent panel shows the paper form; a JSON file with the learner's data downloads. | Smoke; API `privacy/consents.test.js`, `privacy/retention.test.js`; UI `privacy.test.jsx` |
| SA-09 | *Privacy* → *Anonymise* the records listed as due. | After confirming, those learners show as "Former learner" with only marks left. | API `privacy/retention.test.js`; UI `privacy.test.jsx` |
| SA-10 | *Messages* → read a conversation between a parent and a teacher; send a whole-school announcement. | Admins can read and reply to every conversation; every parent at the school gets the announcement. | API `messages/*.test.js` |
| SA-11 | *Reports*: change the term, then the grade; open the *Reading* tab; open a learner. | *Term by term* always shows the whole year (for the grade picked); classes and subjects are ranked bars with the details in words; reading levels per grade and per skill are stacked bars; the learner's subjects show the class average. A parent never sees class averages. | API `schoolAdmin/dashboard.test.js`, `schoolAdmin/learners.test.js`, `parent/portal.test.js`; UI `chartsB.test.jsx` |
| SA-12 | *Year end* step 2: change a learner to *Repeat the grade*, move to another class and back, then open step 3; open *Privacy*. | The choice is kept between classes and steps; *Outcomes per grade* in step 3 shows it (that grade's bar gains a repeating part) and nothing is saved; after closing, *How 2026 ended* shows the outcomes. *Parents' consent* shows agreed / declined / not answered bars per purpose. | UI `yearEnd.test.jsx`, `privacy.test.jsx` |

## Teacher

| ID | What to do | What should happen | Also checked by |
|---|---|---|---|
| T-01 | Open the dashboard. | Assessments still to mark are listed. | API `teacher/classes.test.js`; UI `teacher.test.jsx` |
| T-02 | *Assessments* → *New assessment* for a class. | Only that class's curriculum subjects and topics are offered; the assessment opens. | Smoke; API `teacher/assessments.test.js` |
| T-03 | Enter marks using only the keyboard (type, Enter, type…). | The cursor moves to the next learner; % and CAPS level appear; a mark above the total is flagged and can't be saved. | Smoke; API `teacher/assessments.test.js`; UI `teacher.test.jsx` |
| T-04 | Open the class → *Marksheet*. | The new marks appear, per term. | Smoke; API `teacher/classes.test.js` |
| T-05 | *Worksheets* → *New worksheet* → generate. | Without an AI key: a clear "not set up yet" message. With a key: a worksheet to edit, save and print. | API `teacher/worksheets.test.js`, `teacher/aiProviders.test.js`; UI `worksheets.test.jsx` |
| T-06 | *Messages* → reply to a parent; send a class announcement. | The reply appears at once; the announcement says how many parents it went to. | Smoke; API `messages/*.test.js`; UI `messages.test.jsx` |
| T-07 | Try to open another class's learner or assessment by changing the address. | "Not found". | API `security/scoping.test.js` |
| T-08 | Class → *Reading* → *Assess* a learner on a phone: print the learner sheet; run letter sounds (mark a few mistakes, let time run out, tap the last letter read), oral reading (*Learner finished*), then comprehension; save. | The timer counts down; only questions on the part of the story the learner read are asked; the review shows each score; the results page shows the marks. | UI `assessReading.test.jsx`; API `literacy/results.test.js`, `literacy/scoring.test.js` |
| T-09 | Start an assessment, finish one task, reload the page; then mark the first 10 letters wrong in letter sounds. | It carries on from the next task; the stop rule is offered and scores 0. | UI `assessReading.test.jsx` |
| T-10 | Class → *Reading*: filter by *Needs urgent support*; open a learner's *Reading* panel; sign in as the school admin and open the same class and learner. | Levels and counts match; each skill shows its level, the on-track value and the change since last time; the school admin sees the same without *Assess*. | UI `readingLevels.test.jsx`; API `literacy/profiles.test.js`, `literacy/profile.test.js` |
| T-11 | As the parent, open the child's page; then (super admin) untick *provisional* on that grade's benchmarks and reload. | First only the scores, with a note that levels are being confirmed; then the aim and *On track* / *Getting extra help*, never "urgent" or "at risk". | UI `readingLevels.test.jsx`; API `literacy/profiles.test.js` |
| T-12 | Class → *Groups* on a class with no groups: *Suggest groups*, check the list, add them; edit a group (move a learner in from another group, change the focus); delete a group. | Groups follow the reading levels with neutral names; a learner is only ever in one group; the deleted group's learners show under *Not in a group*. | UI `readingGroups.test.jsx`; API `literacy/readingGroups.test.js`, `literacy/groups.test.js` |
| T-13 | A learner with reading results → *Learning pathway*: start the suggested pathway; mark an activity done with a note, skip one, add one from the library; record a newer assessment, then *Update the pathway*. | The suggestion targets the weakest skills, easiest first; finished steps stay after the update; the rest follow the new results. | UI `pathways.test.jsx`; API `literacy/pathwaysApi.test.js`, `literacy/pathways.test.js` |
| T-14 | Class → *Groups*: *Start pathways* for a group, then *Done with the group*; as the super admin add, archive and try to delete an activity used on a pathway; as the parent open the child's page. | The next shared activity moves on for everyone; an activity in use can only be archived; the parent sees *Try at home* ideas only. | UI `pathways.test.jsx`; API `literacy/pathwaysApi.test.js`, `literacy/activities.test.js` |
| T-15 | *Worksheets* → *New worksheet set* for a class and an idea; edit a level, assign groups, save; open the set, print, then *Do this with a learner* and tap the answers. | Three versions of the same idea; the printed page uses the group name; the score is saved once (sending it again doesn't add a second mark). On the Groups tab the group's worksheet is listed. A pathway step can open *Make a worksheet for this skill*. | Smoke; API `teacher/worksheetSets.test.js`; UI `worksheetSets.test.jsx` |
| T-16 | Class → *Progress* for term 3; open a learner, write a term-report comment and download the PDF. As the school admin, open *Reports* and download the reading CSV. As the parent, download the child's term report. | The class shows who moved and who is still to assess. The staff PDF names the level (including "needs urgent support" when that is the level). The parent's PDF says "on track" or "getting extra help" only, and never "urgent" or "at risk". Saving the comment twice keeps one comment. | API `literacy/analytics.test.js`; UI `progress.test.jsx` |
| T-17 | As the teacher, open Grade 1A and an assessment while online. Turn the signal off. Enter a mark and save. Open a learner and save a reading assessment. Turn the signal on. | A banner says the device is offline and names how many changes are waiting. The reading results stay on the review screen (“Saved on this device”) instead of opening a page that cannot load. Back online, Sync now sends each change once. Signing out with changes still waiting asks before deleting them. | API `teacher/assessments.test.js` (the two-device mark); UI `offline.test.jsx` |
| T-18 | As the parent, open Amahle and play Sound match through to the score. As the teacher, open the same learner and play Word builder. | The parent sees the home score and not the class one. The teacher sees both, as “4 of 5” style lines, with no list of wrong taps. A pathway step offers the matching game. | API `literacy/phonics.test.js`; UI `phonics.test.jsx` |
| T-19 | As the teacher, open Grade 1A → Reading, then open a learner whose score fell or who is behind on two skills. As the parent, open that child. | The teacher sees a sentence for the fall and, when two skills are below the aim, a sentence naming them. The parent’s reading section has no watch note and no “needs support”. | API `literacy/profile.test.js`; UI `readingLevels.test.jsx` |
| T-21 | Open a marked assessment, then type a low mark for an unmarked learner without saving. Hover and tab through the level columns. | *How the class did* moves the learner into the right level straight away and says "including the marks you haven’t saved yet"; the summary counts who is below the grade expectation; each level lists its learners. | UI `charts.test.jsx` |
| T-22 | Open Grade 1A → *Marksheet*, then pick term 2; open *Reading* and press the red part of the bar, then press it again; open *Progress*; open a learner. On the dashboard check *Still to mark* and *My classes*. | The marksheet shows the class trend for the whole year (also with a term picked), subjects for the chosen period and learners per level. The bar filters the list to the urgent learners and back. Progress and groups show stacked levels with counts. The learner's subjects show the class average as a ring and in words; reading skills show before → now → aim. The dashboard shows marks entered and each class against 50%. | UI `chartsB.test.jsx`; API `teacher/classes.test.js` |
| T-23 | As the teacher, open a learner → *Play*, on a phone. Tap a wrong letter twice, then the right one; finish the game; press *Play again*; then *Next learner*. Turn the phone's "reduce motion" on and play a turn. | The game fills the screen (no menus); the instruction and sound are spoken. A wrong letter wobbles and says "Try again", and after two misses the right one glows. A right answer bursts with sparkles and a sheet slides up ("Yes!" or "You found it!"). The score counts first tries, saves by itself ("Saved", or "Saved on this device" offline), and *Next learner* opens the class. With reduce motion the tiles fade instead of bouncing. | UI `phonics.test.jsx` |
| T-24 | As the teacher, play Sound match on a phone: get the first turn right, miss once on the second, then finish. | Zizi says the instruction in a bubble, tilts its head while the sound plays, cheers on a right answer and shakes its head kindly on a miss. A star flies from the tapped letter to the counter (1 after the first turn; none for the missed turn). At the end confetti falls, Zizi pops out of a burrow and the big stars land one by one (3 for all first time, 2 for most, 1 for finishing). | UI `phonics.test.jsx` |
| T-25 | As the parent, open a child → *Phonics games*; play a game; press *Another game*. Then open the games from a pathway's suggested skill. | The games are islands along a path, each with its best stars; Zizi waits by the next game with "Play me!". The star jar shows the total, the stickers unlocked and how many more stars the next one needs. After a game the new stars drop into the jar and the number counts up (a new sticker spins in with "New!"). From a suggested skill, that game is tagged *Suggested* and Zizi waits there. | UI `phonics.test.jsx`, API `literacy/phonics.test.js` |
| T-26 | As the parent, play *Sound match* level 1 and get 4 or 5 right; press the **Level 2** button. Go back to the map. As the teacher, open *First sound* level 3 and *Word builder* level 3 from the 1·2·3 buttons. | The end screen says "Level 2 is open!"; level 2 has four letters to choose from. On the map the island now plays level 2, level 1 is gold, and level 3 has a padlock for the parent. Teachers can open any level. First sound level 3 says "Tap the picture that ends with this sound" and the sheet says e.g. "sun — ends with n". Word builder level 3 has longer words with sh, ck or ll tiles. No turn ever has two pictures that fit. | UI `phonics.test.jsx`, API `literacy/phonics.test.js` |
| T-20 | *New assessment*: attach a PDF, try a .exe and a file over 5 MB, add a YouTube link with a name, create. Then press *Play* on the video. | The wrong files are refused before saving; the assessment is created with both resources; the video plays inside Edulens (from youtube-nocookie.com), with a link out. | UI `resources.test.jsx`; API `teacher/videoLinks.test.js`, `teacher/assessments.test.js` |

## Parent

| ID | What to do | What should happen | Also checked by |
|---|---|---|---|
| P-01 | Open a child. | Marks per subject with the teacher's comments; no support or medical notes. | Smoke; API `parent/portal.test.js`; UI `parent.test.jsx` |
| P-02 | After a teacher replies (T-06), open the bell. | The notification opens the conversation; the announcement is under *Messages → Announcements*. | Smoke; API `messages/*.test.js`; UI `messages.test.jsx` |
| P-03 | *Privacy* → answer the three questions for a child. | Nothing is pre-ticked; saving needs every answer; the dashboard prompt disappears. | Smoke; API `privacy/consents.test.js`; UI `privacy.test.jsx` |
| P-04 | Turn messages off for a child, then look at the conversation as the teacher. | The teacher can't write to you; the conversation explains why. | API `privacy/consents.test.js` |
| P-06 | On a phone and a laptop, open the dashboard and a child with marks from two or more terms. Hover the trend, then tab to it and use the arrow keys. | The card shows the latest term and the change with an arrow and words; the child page shows the year's average, a term-by-term trend with the grade expectation, subject bars strongest first, and before → now → aim tracks for reading. Nothing needs colour alone. | UI `charts.test.jsx`; API `parent/portal.test.js` |
| P-05 | On a phone, open a conversation for the first time. Swipe a short way, then scroll, then swipe the teacher's message well to the right. Reload. | A tip explains press-and-hold and swipe; short swipes and scrolling do nothing; the long swipe opens "Replying to …" and the tip goes; after the reload it stays gone. | UI `messageActions.test.jsx` |

## Everyone

| ID | What to do | What should happen | Also checked by |
|---|---|---|---|
| X-01 | Use every page on a phone (390 px wide). | No sideways scrolling; tables fold into cards. | `scripts/qa/a11y-audit.mjs` |
| X-02 | Use the app with a keyboard only. | Every control can be reached and shows a visible focus ring. | `scripts/qa/a11y-audit.mjs` (automated part); T-03 |
| X-03 | Open the live demo after it has been idle for 15 minutes. | "Waking up the demo server…" shows, and the page loads within about a minute. | UI `serverStatus.test.js`; manual on the live site |
| X-04 | Call any API address without signing in, or as the wrong role. | 401 or 403 for every route. | API `security/routeAccess.test.js` |
| X-05 | Read the privacy notice from the sign-in page. | It opens without signing in. | UI `privacy.test.jsx` |
