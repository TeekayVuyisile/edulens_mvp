import { pathToFileURL } from 'url';
import bcrypt from 'bcryptjs';
import pool from './database.js';
import { withTransaction } from '../db/transaction.js';
import Assessment from '../models/Assessment.js';
import ClassModel from '../models/Class.js';
import Learner from '../models/Learner.js';
import { DEMO_ACCOUNTS, DEMO_SCHOOL_CODE } from '../services/demo.js';
import { PRIVACY_NOTICE_VERSION } from '../services/privacy.js';
import { LiteracyAssessment, LiteracyForm } from '../models/Literacy.js';
import { ensureStarterContent, STARTER_BENCHMARKS, STARTER_FORMS } from '../services/literacy/starterContent.js';
import { itemCount, scoreSitting, SUBTASKS } from '../services/literacy/subtasks.js';
import { suggestGroups } from '../services/literacy/groups.js';
import ReadingGroup from '../models/ReadingGroup.js';
import { LearningPathway } from '../models/Pathway.js';
import { ensureStarterActivities } from '../services/literacy/starterActivities.js';
import { planSteps } from '../services/literacy/pathways.js';
import WorksheetSet from '../models/WorksheetSet.js';
import { levelForGroup } from '../services/worksheets/levels.js';

// Demo data for trying Edulens (and for portfolio reviewers): one school with a
// login for every role, classes, learners, marks, literacy results and a parent.
//
//   npm run seed:demo           creates it (does nothing if it already exists)
//   npm run seed:demo -- --reset  deletes the demo school and creates it again
//   node src/config/seedDemo.js --if-enabled   only when SEED_DEMO=true (used at start-up on Render)
//
// Refuses to run when NODE_ENV=production unless SEED_DEMO=true or DEMO_SEED_ALLOW=true.

export const DEMO_PASSWORD = 'Demo123!';
export { DEMO_ACCOUNTS, DEMO_SCHOOL_CODE };

const SUBJECTS = {
  Mathematics: ['Counting and number', 'Addition and subtraction', 'Shapes and patterns', 'Measurement'],
  'English Home Language': ['Phonics', 'Reading and comprehension', 'Writing', 'Listening and speaking'],
  'Life Skills': ['Beginning knowledge', 'Personal and social wellbeing', 'Creative arts'],
};

const CLASSES = [
  { name: 'Grade RA', grade: 'R', age: 5, teacher: 'demo.teacher@example.com' },
  { name: 'Grade 1A', grade: '1', age: 6, teacher: 'demo.teacher@example.com' },
  { name: 'Grade 2A', grade: '2', age: 7, teacher: 'demo.teacher2@example.com' },
  { name: 'Grade 3A', grade: '3', age: 8, teacher: 'demo.teacher2@example.com' },
];

const FIRST_NAMES = ['Naledi', 'Thabo', 'Ayanda', 'Kagiso', 'Lerato', 'Sibusiso', 'Mpho', 'Zinhle',
  'Bongani', 'Palesa', 'Tshepo', 'Anele', 'Karabo', 'Nomvula', 'Liam', 'Ayesha', 'Pieter', 'Refilwe', 'Siyabonga',
  'Khanyisile', 'Tumelo', 'Busisiwe'];
const LAST_NAMES = ['Dlamini', 'Khumalo', 'Mokoena', 'van Wyk', 'Naidoo', 'Mahlangu', 'Botha', 'Zulu', 'Molefe', 'Pillay', 'Sithole', 'Petersen'];
// Genders that match the first names (several, like Karabo, are used for boys and girls).
const GENDER_BY_NAME = {
  Naledi: 'Female', Thabo: 'Male', Ayanda: 'Female', Kagiso: 'Male', Lerato: 'Female', Sibusiso: 'Male',
  Mpho: 'Male', Zinhle: 'Female', Bongani: 'Male', Palesa: 'Female', Tshepo: 'Male', Anele: 'Female',
  Karabo: 'Male', Nomvula: 'Female', Liam: 'Male', Ayesha: 'Female', Pieter: 'Male', Refilwe: 'Female',
  Siyabonga: 'Male', Khanyisile: 'Female', Tumelo: 'Male', Busisiwe: 'Female', Amahle: 'Female', Lwazi: 'Male',
};

// Home languages follow the family name, so the demo register looks like a real school's.
const HOME_LANGUAGE_BY_SURNAME = {
  Dlamini: 'isiZulu', Khumalo: 'isiZulu', Zulu: 'isiZulu', Sithole: 'isiZulu', Mahlangu: 'isiNdebele',
  Mokoena: 'Sesotho', Molefe: 'Setswana', 'van Wyk': 'Afrikaans', Botha: 'Afrikaans', Petersen: 'Afrikaans',
  Naidoo: 'English', Pillay: 'English',
};
const COMMENTS = {
  high: ['Excellent work — keep it up!', 'Works neatly and carefully.', 'Shows a strong understanding.'],
  mid: ['Good effort. Practise a little more at home.', 'Getting there — well done for trying.', ''],
  low: ['Needs extra practice with this. Let’s work on it together.', 'Please practise this at home with your child.'],
};

// A small seeded random generator, so every run creates the same data.
let seed = 42;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = (list) => list[Math.floor(random() * list.length)];

const birthday = (age) => {
  const year = new Date().getFullYear() - age - 1;
  const month = 1 + Math.floor(random() * 12);
  const day = 1 + Math.floor(random() * 28);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const ensureCurriculum = async (client) => {
  await client.query(
    `INSERT INTO curricula (curriculum_name, description)
     VALUES ('CAPS', 'South African Curriculum and Assessment Policy Statement')
     ON CONFLICT (curriculum_name) DO NOTHING`
  );
  const { rows: [caps] } = await client.query("SELECT curriculum_id FROM curricula WHERE curriculum_name = 'CAPS'");
  const subjects = {};
  for (const [name, topics] of Object.entries(SUBJECTS)) {
    await client.query(
      `INSERT INTO subjects (curriculum_id, subject_name, grade_level) VALUES ($1, $2, 'R-3')
       ON CONFLICT (curriculum_id, subject_name, grade_level) DO NOTHING`,
      [caps.curriculum_id, name]
    );
    const { rows: [subject] } = await client.query(
      "SELECT subject_id FROM subjects WHERE curriculum_id = $1 AND subject_name = $2 AND grade_level = 'R-3'",
      [caps.curriculum_id, name]
    );
    for (const topic of topics) {
      await client.query(
        `INSERT INTO topics (subject_id, topic_name) VALUES ($1, $2) ON CONFLICT (subject_id, topic_name) DO NOTHING`,
        [subject.subject_id, topic]
      );
    }
    const { rows: topicRows } = await client.query('SELECT topic_id FROM topics WHERE subject_id = $1 ORDER BY topic_name', [
      subject.subject_id,
    ]);
    subjects[name] = { subjectId: subject.subject_id, topicIds: topicRows.map((t) => t.topic_id) };
  }
  return { curriculumId: caps.curriculum_id, subjects };
};

/**
 * Privacy: the school recorded Amahle's signed admission form (the demo parent
 * hasn't answered in the app yet, so they see the privacy prompt), and one
 * learner left more than ten years ago, so their record is due to be anonymised.
 */
const seedPrivacy = async (client, { schoolId, learner, adminId }) => {
  await client.query(
    `INSERT INTO consents (learner_id, purpose, granted, method, recorded_by, notice_version, note)
     VALUES ($1, 'data_processing', true, 'paper_form', $2, $3, 'Signed admission form')`,
    [learner.learner_id, adminId, PRIVACY_NOTICE_VERSION]
  );
  const { rows: [former] } = await client.query(
    `INSERT INTO learners (school_id, first_name, last_name, date_of_birth, gender, academic_status, enrollment_date)
     VALUES ($1, 'Sipho', 'Mahlangu', '2006-04-12', 'Male', 'graduated', '2012-01-11')
     RETURNING learner_id`,
    [schoolId]
  );
  await client.query(`UPDATE learners SET left_at = '2015-12-04' WHERE learner_id = $1`, [former.learner_id]);
};

/**
 * A conversation about Amahle's reading (the parent's thank-you is still unread
 * for the teacher) and an announcement to Grade 1A the parent hasn't read yet.
 */
const seedMessages = async (client, { schoolId, klass, learner, parentId, teacherId }) => {
  const { rows: [conversation] } = await client.query(
    `INSERT INTO conversations (school_id, learner_id, guardian_id, started_by, created_at, last_message_at)
     VALUES ($1, $2, $3, $3, NOW() - INTERVAL '2 days', NOW() - INTERVAL '3 hours')
     RETURNING conversation_id`,
    [schoolId, learner.learner_id, parentId]
  );
  const thread = [
    [parentId, '2 days', 'Good morning Ms Nkosi. Amahle says the new reading words are hard. How can I help her at home?'],
    [teacherId, '1 day 20 hours', 'Good morning Mrs Dlamini, thank you for asking. Please read her reader with her for ten minutes each evening and let her point to every word as she reads. This week’s sight words are in her homework book.'],
    [parentId, '3 hours', 'Thank you, we started last night and she read the whole page!'],
  ];
  for (const [sender, ago, body] of thread) {
    await client.query(
      'INSERT INTO messages (conversation_id, sender_id, body, created_at) VALUES ($1, $2, $3, NOW() - $4::interval)',
      [conversation.conversation_id, sender, body, ago]
    );
  }
  await client.query(
    `INSERT INTO conversation_reads (conversation_id, user_id, last_read_at)
     VALUES ($1, $2, NOW() - INTERVAL '3 hours'), ($1, $3, NOW() - INTERVAL '1 day 20 hours')`,
    [conversation.conversation_id, parentId, teacherId]
  );
  await client.query(
    `INSERT INTO notifications (user_id, kind, title, link, source_id, created_at, read_at)
     VALUES ($1, 'message', 'Zanele Dlamini sent a message about Amahle Dlamini', $3, $5, NOW() - INTERVAL '3 hours', NULL),
            ($2, 'message', 'Thandi Nkosi sent you a message about Amahle', $4, $5, NOW() - INTERVAL '1 day 20 hours', NOW() - INTERVAL '1 day')`,
    [teacherId, parentId, `/teacher/messages/${conversation.conversation_id}`, `/parent/messages/${conversation.conversation_id}`,
      conversation.conversation_id]
  );

  const { rows: [announcement] } = await client.query(
    `INSERT INTO announcements (school_id, class_id, author_id, title, body, recipient_count, created_at)
     VALUES ($1, $2, $3, 'Library books go home on Fridays',
             'From this week every learner takes a library book home on Friday. Please read it together over the weekend and send it back on Monday in the plastic sleeve. Thank you for reading with your children!',
             1, NOW() - INTERVAL '1 day')
     RETURNING announcement_id`,
    [schoolId, klass.class_id, teacherId]
  );
  await client.query(
    `INSERT INTO notifications (user_id, kind, title, link, source_id, created_at)
     VALUES ($1, 'announcement', $2, $3, $4, NOW() - INTERVAL '1 day')`,
    [parentId, `${klass.class_name}: Library books go home on Fridays`,
      `/parent/announcements/${announcement.announcement_id}`, announcement.announcement_id]
  );
};

// Literacy results for Grades 1–3 in terms 1 and 3, scored by the same code as the API.
// Each learner reads at a steady level against the provisional benchmarks, and improves.
// The first learner's familiar words dip in term 3, so the watch list has one score that fell.
const LITERACY_PLAN = {
  1: ['letter_sounds', 'familiar_words', 'oral_reading', 'reading_comprehension', 'listening_comprehension'],
  2: ['familiar_words', 'nonwords', 'oral_reading', 'reading_comprehension', 'listening_comprehension'],
  3: ['familiar_words', 'nonwords', 'oral_reading', 'reading_comprehension', 'listening_comprehension'],
};

const onTrack = (grade, subtask, term) =>
  STARTER_BENCHMARKS.find((b) => b.grade_level === grade && b.subtask === subtask && b.term === term)?.on_track ?? 10;

/** What a learner of this level might do on one subtask (the raw responses a device sends). */
const demoResponses = (formSubtask, { grade, term, level, reached }) => {
  const { kind } = SUBTASKS[formSubtask.subtask];
  const accuracy = Math.min(0.98, 0.55 + level * 0.45);
  if (kind === 'grid' || kind === 'passage') {
    const total = itemCount(formSubtask);
    const perMinute = Math.max(2, Math.round(onTrack(grade, formSubtask.subtask, term) * (0.3 + level * 1.1)));
    let attempted = Math.max(2, Math.round(perMinute / accuracy));
    let seconds = 60;
    if (attempted >= total) {
      seconds = Math.max(15, Math.min(60, Math.round((60 * total) / attempted)));
      attempted = total;
    }
    // Mistakes are spread out, never all at the start (that would stop the subtask early).
    const wrong = Math.round(attempted * (1 - accuracy));
    const incorrect = [];
    for (let i = 1; incorrect.length < wrong && i < attempted; i += Math.max(1, Math.floor(attempted / (wrong + 1)))) incorrect.push(i);
    return { subtask: formSubtask.subtask, seconds_used: seconds, last_attempted: attempted - 1, incorrect };
  }
  const asked = kind === 'sounds' ? formSubtask.items : formSubtask.questions;
  const answers = asked.map((q) => {
    // Only questions on the part of the story the learner reached are asked.
    if (kind === 'questions' && q.after_word > reached) return null;
    return random() < accuracy - 0.1 ? 'correct' : 'incorrect';
  });
  return { subtask: formSubtask.subtask, answers };
};

const seedLiteracy = async (client, { schoolId, year, learnersByClass }) => {
  await ensureStarterContent(client);
  for (const { klass, teacherId, learners } of Object.values(learnersByClass)) {
    const plan = LITERACY_PLAN[klass.grade_level];
    const starter = STARTER_FORMS.find((f) => f.grade_level === klass.grade_level);
    if (!plan || !starter) continue;
    const form = await LiteracyForm.find(starter.form_id, client);
    if (!form || form.status !== 'published') continue;

    for (const [index, learner] of learners.entries()) {
      const level = 0.15 + random() * 0.8;
      for (const [term, month, growth] of [[1, '03', 0], [3, '08', 0.1]]) {
        const inputs = [];
        let reached = 0;
        for (const subtask of plan) {
          const formSubtask = form.subtasks.find((s) => s.subtask === subtask);
          if (!formSubtask) continue;
          if (index === 0 && term === 3 && subtask === 'familiar_words') {
            inputs.push({ subtask, seconds_used: 60, last_attempted: 4, incorrect: [1, 2, 3, 4] });
            continue;
          }
          const input = demoResponses(formSubtask, { grade: klass.grade_level, term, level: level + growth, reached });
          if (subtask === 'oral_reading') reached = input.last_attempted + 1;
          inputs.push(input);
        }
        await LiteracyAssessment.create(
          {
            schoolId,
            learnerId: learner.learner_id,
            classId: klass.class_id,
            gradeLevel: klass.grade_level,
            formId: form.form_id,
            language: form.language,
            assessorId: teacherId,
            academicYear: year,
            term,
            notes: index === 4 && term === 3 ? 'Read more confidently with a finger under the words.' : null,
            recordedAt: `${year}-${month}-${String(10 + index).padStart(2, '0')}T09:30:00+02:00`,
          },
          scoreSitting(form.subtasks, inputs),
          client
        );
      }
    }
  }
};

// Each class with reading results gets the groups the app would suggest.
const seedReadingGroups = async (client, { schoolId, year, learnersByClass }) => {
  for (const { klass, teacherId, learners } of Object.values(learnersByClass)) {
    const profiles = await LiteracyAssessment.profiles(learners.map((l) => l.learner_id), { year, client });
    for (const g of suggestGroups(profiles, { maxSize: 4 }).groups) {
      const { id } = await ReadingGroup.create(
        { schoolId, classId: klass.class_id, name: g.name, focusSkill: g.focus_skill, createdBy: teacherId },
        client
      );
      await ReadingGroup.setMembers({ group_id: id, class_id: klass.class_id }, g.learner_ids, client);
    }
  }
};

// Every assessed learner gets the pathway the app would plan; for every other learner with
// more than one activity the first is already done, so the demo shows progress.
const seedPathways = async (client, { schoolId, year, learnersByClass }) => {
  await ensureStarterActivities(client);
  const { rows: activities } = await client.query(
    "SELECT activity_id, language, skill, stage, grades, title, status FROM learning_activities WHERE status = 'active'"
  );
  for (const { klass, teacherId, learners } of Object.values(learnersByClass)) {
    const profiles = await LiteracyAssessment.profiles(learners.map((l) => l.learner_id), { year, client });
    for (const [index, profile] of profiles.entries()) {
      const steps = planSteps(profile, activities, { grade: klass.grade_level, language: klass.language_of_teaching ?? 'English' });
      if (steps.length === 0) continue;
      const { id } = await LearningPathway.create(
        { schoolId, learnerId: profile.learner_id, classId: klass.class_id, basedOn: profile.latest?.literacy_assessment_id, createdBy: teacherId },
        steps,
        client
      );
      if (index % 2 === 0 && steps.length > 1) {
        await client.query(
          `UPDATE learning_pathway_steps SET status = 'done', completed_at = CURRENT_TIMESTAMP, completed_by = $2
           WHERE pathway_id = $1 AND position = 1`,
          [id, teacherId]
        );
      }
    }
  }
};

// Grade 1A gets one three-level set on the b sound, with each reading group
// given the level closest to its learners. Written here (no AI call) so the demo
// works without an API key.
const seedWorksheetSet = async (client, { schoolId, year, learnersByClass }) => {
  const { klass, teacherId, learners } = learnersByClass['Grade 1A'];
  const groups = await ReadingGroup.forClass(klass.class_id, client);
  const profiles = await LiteracyAssessment.profiles(learners.map((l) => l.learner_id), { year, client });
  const levelOf = new Map(profiles.map((p) => [p.learner_id, p.level]));
  const choice = (prompt, options, answer) => ({
    type: 'multiple_choice', prompt, options, pairs: [], answer, marks: 1,
  });
  const sheet = (title, instructions, notes, questions) => ({ title, instructions, teacher_notes: notes, questions });
  await WorksheetSet.create({
    schoolId,
    classId: klass.class_id,
    teacherId,
    concept: 'The sound b',
    skill: 'letter_sounds',
    gradeLevel: klass.grade_level,
    language: 'English',
    worksheets: {
      support: sheet(
        'Words that start with b',
        'Tap the word that starts with b.',
        'Shorter practice with familiar words.',
        [choice('Which word starts with b?', ['ball', 'sun', 'cat'], 'ball')]
      ),
      core: sheet(
        'Find the b sound',
        'Read the word and tap your answer.',
        'The main practice of the b sound.',
        [
          choice('Which word starts with b?', ['book', 'dog', 'mat'], 'book'),
          choice('Which word does not start with b?', ['bus', 'bag', 'pen'], 'pen'),
        ]
      ),
      extend: sheet(
        'Think about the b sound',
        'Read carefully, then tap your answer.',
        'A little longer, with one question to think about.',
        [
          choice('Sam has a bun and a pen. Which one starts with b?', ['bun', 'pen'], 'bun'),
          choice('Which word has the b sound at the end?', ['cab', 'cat', 'cup'], 'cab'),
        ]
      ),
    },
    assignments: groups.map((group) => ({
      group_id: group.group_id,
      level: levelForGroup(group.members.map((member) => ({ level: levelOf.get(member.learner_id) ?? null }))),
    })),
  }, client);
};

export const seedDemo = async ({ reset = false } = {}) => {
  const allowed = process.env.DEMO_SEED_ALLOW === 'true' || process.env.SEED_DEMO === 'true';
  if (process.env.NODE_ENV === 'production' && !allowed) {
    throw new Error('Refusing to add demo data in production (set SEED_DEMO=true to allow it).');
  }

  const existing = await pool.query('SELECT school_id FROM schools WHERE school_code = $1', [DEMO_SCHOOL_CODE]);
  if (existing.rows[0] && !reset) return { created: false };
  if (existing.rows[0]) {
    // The school first (its classes, learners, assessments and marks go with it), then the
    // demo accounts by email (parents have no school), detaching their activity log rows.
    const emails = DEMO_ACCOUNTS.map((a) => a.email);
    await withTransaction(async (client) => {
      const schoolId = existing.rows[0].school_id;
      // Explicit order: assessments (and their marks) reference staff accounts.
      await client.query('DELETE FROM assessments WHERE class_id IN (SELECT class_id FROM classes WHERE school_id = $1)', [schoolId]);
      await client.query('DELETE FROM classes WHERE school_id = $1', [schoolId]);
      // Visitors' changes are logged against the demo school; that history goes with it.
      await client.query('DELETE FROM activity_logs WHERE school_id = $1', [schoolId]);
      await client.query('DELETE FROM schools WHERE school_id = $1', [schoolId]);
      await client.query(
        'UPDATE activity_logs SET user_id = NULL WHERE user_id IN (SELECT user_id FROM users WHERE email = ANY($1))',
        [emails]
      );
      await client.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
    });
  }

  const year = new Date().getFullYear();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await withTransaction(async (client) => {
    const { curriculumId, subjects } = await ensureCurriculum(client);

    const { rows: [school] } = await client.query(
      `INSERT INTO schools (school_name, school_code, contact_email, contact_phone, address, city, province,
                            information_officer_name, information_officer_email, information_officer_phone)
       VALUES ('Sunflower Primary (Demo)', $1, 'office@sunflower.example.com', '011 555 0100',
               '12 Jacaranda Street', 'Johannesburg', 'Gauteng',
               'Lindiwe Mokoena (Principal)', 'privacy@sunflower.example.com', '011 555 0100')
       RETURNING school_id`,
      [DEMO_SCHOOL_CODE]
    );
    await client.query(
      `INSERT INTO school_curriculum_assignments (school_id, curriculum_id, grade_level, academic_year)
       VALUES ($1, $2, 'R-3', $3) ON CONFLICT DO NOTHING`,
      [school.school_id, curriculumId, year]
    );

    const users = {};
    for (const account of DEMO_ACCOUNTS) {
      const { rows: [user] } = await client.query(
        `INSERT INTO users (email, password_hash, first_name, last_name, role, school_id, is_active, last_login)
         VALUES ($1, $2, $3, $4, $5, $6, true, NOW())
         RETURNING user_id`,
        [account.email, passwordHash, account.first_name, account.last_name, account.role,
          account.role === 'parent' ? null : school.school_id]
      );
      users[account.email] = user.user_id;
    }

    const learnersByClass = {};
    let nameIndex = 0;
    for (const spec of CLASSES) {
      // Everything goes through this transaction's client (the models' own helpers use the pool).
      const { rows: [klass] } = await client.query(
        `INSERT INTO classes (school_id, class_name, grade_level, academic_year, max_capacity, language_of_teaching)
         VALUES ($1, $2, $3, $4, 28, 'English') RETURNING *`,
        [school.school_id, spec.name, spec.grade, year]
      );
      await ClassModel.setTeacher(klass.class_id, users[spec.teacher], { isPrimary: true }, client);
      learnersByClass[spec.name] = { klass, teacherId: users[spec.teacher], learners: [] };

      for (let i = 0; i < 6; i += 1) {
        // The demo parent's children: Amahle (Grade 1A) and her brother Lwazi (Grade 3A).
        const family = i === 0 ? { 'Grade 1A': 'Amahle', 'Grade 3A': 'Lwazi' }[spec.name] : undefined;
        const first = family ?? FIRST_NAMES[nameIndex % FIRST_NAMES.length];
        nameIndex += 1;
        const last = family ? 'Dlamini' : pick(LAST_NAMES);
        const learner = await Learner.create(
          {
            school_id: school.school_id,
            current_class_id: klass.class_id,
            first_name: first,
            last_name: last,
            date_of_birth: birthday(spec.age),
            gender: GENDER_BY_NAME[first] ?? null,
            home_language: HOME_LANGUAGE_BY_SURNAME[last] ?? null,
            admission_number: `SP-${year}-${String(nameIndex).padStart(3, '0')}`,
            guardian_name: family ? 'Zanele Dlamini' : `${pick(['Nomsa', 'Johan', 'Fatima', 'Peter', 'Grace'])} ${last}`,
            guardian_phone: `08${2 + (i % 3)} 555 ${String(1000 + nameIndex).slice(-4)}`,
            guardian_email: family ? 'demo.parent@example.com' : null,
            has_special_needs: i === 4,
            special_needs_notes: i === 4 ? 'Benefits from extra time and reading support.' : null,
          },
          client
        );
        learnersByClass[spec.name].learners.push(learner);
      }
    }

    // One learner still waiting for a class (shows on the admin dashboard).
    await Learner.create(
      { school_id: school.school_id, first_name: 'Kabelo', last_name: 'Sithole', date_of_birth: birthday(6), gender: 'Male', home_language: 'isiZulu' },
      client
    );

    // Assessments with marks: each learner has a fairly steady level, so averages tell a story.
    const assessmentPlan = [
      ['Mathematics', 'Counting check', 'test', '1', 20],
      ['English Home Language', 'Phonics quiz', 'quiz', '1', 10],
      ['Life Skills', 'My community project', 'project', '2', 15],
      ['Mathematics', 'Adding and taking away', 'test', '3', 25],
      ['English Home Language', 'Reading for meaning', 'assignment', '3', 20],
    ];
    for (const { klass, teacherId, learners } of Object.values(learnersByClass)) {
      const ability = learners.map(() => 0.35 + random() * 0.6);
      for (const [index, [subjectName, name, type, term, total]] of assessmentPlan.entries()) {
        const subject = subjects[subjectName];
        const { rows: [assessment] } = await client.query(
          `INSERT INTO assessments (class_id, teacher_id, curriculum_id, subject_id, topic_id, assessment_name,
             assessment_type, total_marks, term_number, scheduled_date)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
          [
            klass.class_id, teacherId, curriculumId, subject.subjectId, subject.topicIds[index % subject.topicIds.length],
            name, type, total, term, `${year}-${String(Number(term) * 3 - 1).padStart(2, '0')}-1${index}`,
          ]
        );
        // The last assessment is still being marked in one class.
        const marked = index === assessmentPlan.length - 1 && klass.grade_level === '1' ? learners.slice(0, 3) : learners;
        const entries = marked.map((learner, i) => {
          // The last learner in each class slips in term 3, so "Worth a look" has something to show.
          const slip = i === learners.length - 1 && term === '3' ? 0.35 : 0;
          const score = Math.max(0, Math.min(1, ability[i] - slip + (random() - 0.5) * 0.2));
          const band = score >= 0.7 ? 'high' : score >= 0.5 ? 'mid' : 'low';
          return { learner_id: learner.learner_id, marks_obtained: Math.round(score * total), teacher_feedback: pick(COMMENTS[band]) || null };
        });
        await Assessment.saveMarks(assessment, entries, teacherId, client);
      }
    }

    // The demo parent follows two children in different grades.
    for (const learner of [learnersByClass['Grade 1A'].learners[0], learnersByClass['Grade 3A'].learners[0]]) {
      await client.query(
        "INSERT INTO guardian_links (guardian_id, learner_id, relationship) VALUES ($1, $2, 'Mother')",
        [users['demo.parent@example.com'], learner.learner_id]
      );
    }

    await seedPrivacy(client, {
      schoolId: school.school_id,
      learner: learnersByClass['Grade 1A'].learners[0],
      adminId: users['demo.admin@example.com'],
    });

    await seedMessages(client, {
      schoolId: school.school_id,
      klass: learnersByClass['Grade 1A'].klass,
      learner: learnersByClass['Grade 1A'].learners[0],
      parentId: users['demo.parent@example.com'],
      teacherId: users['demo.teacher@example.com'],
    });

    await seedLiteracy(client, { schoolId: school.school_id, year, learnersByClass });
    await seedReadingGroups(client, { schoolId: school.school_id, year, learnersByClass });
    await seedPathways(client, { schoolId: school.school_id, year, learnersByClass });
    const amahle = learnersByClass['Grade 1A'].learners[0];
    await client.query(
      `INSERT INTO term_report_comments (learner_id, school_id, academic_year, term, comment, author_id)
       VALUES ($1, $2, $3, 3, $4, $5)`,
      [amahle.learner_id, school.school_id, year, 'Amahle is reading more words on her own this term.', users['demo.teacher@example.com']]
    );
    await client.query(
      `INSERT INTO phonics_sessions
         (session_id, learner_id, school_id, game, played_on, correct, played, recorded_at, author_id)
       VALUES
         ('e0a1f015-0000-4000-8000-000000000001', $1, $2, 'sound_match', 'home', 4, 5, $3, $4),
         ('e0a1f015-0000-4000-8000-000000000002', $1, $2, 'word_builder', 'class', 3, 5, $3, $5)`,
      [amahle.learner_id, school.school_id, `${year}-08-13T10:00:00+02:00`, users['demo.parent@example.com'], users['demo.teacher@example.com']]
    );
    await seedWorksheetSet(client, { schoolId: school.school_id, year, learnersByClass });
  });

  return { created: true };
};

const printAccounts = () => {
  console.log('\nDemo school: Sunflower Primary (Demo). Every demo account uses the password', DEMO_PASSWORD);
  for (const a of DEMO_ACCOUNTS) console.log(`  ${a.role.padEnd(13)} ${a.email}`);
  console.log(
    process.env.SUPER_ADMIN_EMAIL
      ? `  super_admin   ${process.env.SUPER_ADMIN_EMAIL} (password from SUPER_ADMIN_PASSWORD)\n`
      : '  super_admin   superadmin@edulens.com (development only: Admin123!)\n'
  );
};

const skipped = process.argv.includes('--if-enabled') && process.env.SEED_DEMO !== 'true';

if (import.meta.url === pathToFileURL(process.argv[1]).href && skipped) {
  console.log('Demo data: skipped (set SEED_DEMO=true to create the demo school).');
  await pool.end();
} else if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDemo({ reset: process.argv.includes('--reset') })
    .then(({ created }) => {
      console.log(created ? '✓ Demo data created.' : 'Demo data already exists (use --reset to recreate it).');
      printAccounts();
      return pool.end();
    })
    .catch(async (error) => {
      console.error('Demo seed failed:', error.message);
      await pool.end();
      process.exit(1);
    });
}
