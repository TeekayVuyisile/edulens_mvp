import ReadingGroup from '../../models/ReadingGroup.js';
import Worksheet from '../../models/Worksheet.js';
import WorksheetSet from '../../models/WorksheetSet.js';
import { withTransaction } from '../../db/transaction.js';
import { SUBTASKS } from '../../services/literacy/subtasks.js';
import { cleanAnswers, scoreAttempt, WORKSHEET_LEVELS } from '../../services/worksheets/levels.js';
import { AiGenerationError, AiNotConfiguredError, buildSetPrompt, generateWorksheetSet, isConfigured } from '../../services/worksheets/generator.js';
import { generateLevelsSeparately } from '../../services/worksheets/separate.js';
import { validateWorksheet } from '../../services/worksheets/schema.js';
import { badRequest, conflict, HttpError, notFound } from '../../utils/httpError.js';
import { created, ok } from '../../utils/respond.js';
import { findClassForTeacher, findLearnerForTeacher, requireActiveClass } from './scope.js';

const dailyLimit = () => Number(process.env.WORKSHEET_DAILY_LIMIT) || 30;

const checked = (input, level) => {
  const { worksheet, errors } = validateWorksheet(input);
  if (!worksheet) throw badRequest(errors[0], { data: { problems: errors.map((problem) => `${level}: ${problem}`) } });
  return worksheet;
};

const checkedLevels = (input) => {
  const worksheets = {};
  for (const level of WORKSHEET_LEVELS) {
    if (!input?.[level]) throw badRequest(`The ${level} worksheet is missing`);
    worksheets[level] = checked(input[level], level);
  }
  return worksheets;
};

/** Assignments must name groups in this class, each group once. */
const checkedAssignments = async (classId, assignments = []) => {
  const seen = new Set();
  const groups = await ReadingGroup.forClass(classId);
  const inClass = new Set(groups.map((group) => group.group_id));
  for (const assignment of assignments) {
    if (seen.has(assignment.group_id)) throw badRequest('A group can only be assigned once in a set');
    if (!inClass.has(assignment.group_id)) throw notFound('Reading group not found');
    seen.add(assignment.group_id);
  }
  return assignments.map((assignment) => ({ group_id: assignment.group_id, level: assignment.level }));
};

const limitReached = async (teacherId) => {
  if ((await Worksheet.countRecent(teacherId)) >= dailyLimit()) {
    throw new HttpError(429, `You’ve made ${dailyLimit()} worksheets in the last 24 hours (a set counts as one). Try again tomorrow, or reuse one from the library.`);
  }
};

// POST /api/teacher/worksheets/sets/generate
export const generateSet = async (req, res) => {
  if (!isConfigured()) {
    throw new HttpError(503, 'AI worksheets aren’t set up on this server yet. Ask your administrator to add a Groq or OpenAI API key.');
  }
  const klass = await findClassForTeacher(req.body.class_id, req.user.userId);
  requireActiveClass(klass);
  if (klass.grade_level !== req.body.grade_level) {
    throw badRequest('Choose this class’s grade', { errors: [{ path: 'grade_level', msg: 'Use the grade of the class' }] });
  }
  await limitReached(req.user.userId);

  const spec = {
    concept: req.body.concept.trim(),
    skill: req.body.skill || null,
    gradeLevel: req.body.grade_level,
    language: req.body.language,
  };
  const requestId = await Worksheet.createRequest({
    teacherId: req.user.userId,
    schoolId: req.user.schoolId,
    curriculumId: null,
    subjectId: null,
    topicId: null,
    gradeLevel: spec.gradeLevel,
    difficulty: 'mixed',
    numberOfQuestions: 18,
    language: spec.language,
    questionTypes: ['multiple_choice', 'true_false', 'fill_in_blank'],
    objectives: spec.skill ? SUBTASKS[spec.skill].label : spec.concept,
    instructions: null,
    prompt: buildSetPrompt(spec),
  });

  try {
    let outcome;
    try {
      outcome = await generateWorksheetSet(spec);
    } catch (error) {
      if (!(error instanceof AiGenerationError)) throw error;
      outcome = await generateLevelsSeparately(spec);
    }
    await Worksheet.completeRequest(requestId, {
      worksheet: { kind: 'set', title: spec.concept, concept: spec.concept, skill: spec.skill, levels: outcome.levels },
      model: outcome.model,
      usage: outcome.usage,
    });
  } catch (error) {
    await Worksheet.failRequest(requestId, error.message);
    if (error instanceof AiNotConfiguredError) {
      console.error('Worksheet set generation is misconfigured:', error.message);
      throw new HttpError(503, 'AI worksheets aren’t set up correctly on this server. Ask your administrator to check the AI key and model.');
    }
    if (error instanceof AiGenerationError) {
      console.error('Worksheet set generation failed:', error.message);
      throw new HttpError(502, 'The AI couldn’t make this worksheet set just now. Please try again.');
    }
    throw error;
  }
  created(res, { request: await Worksheet.findRequest(requestId, req.user.userId) }, 'Your three worksheets are ready');
};

const ownSet = async (setId, user) => {
  const set = await WorksheetSet.findInSchool(setId, user.schoolId);
  if (!set) throw notFound('Worksheet set not found');
  return set;
};

// POST /api/teacher/worksheets/sets — save a generated set into the library
export const saveSet = async (req, res) => {
  const request = await Worksheet.findRequest(req.body.request_id, req.user.userId);
  if (!request || request.status !== 'completed' || request.content?.kind !== 'set') throw notFound('Worksheet set not found');
  const existing = await WorksheetSet.findByRequest(request.request_id);
  if (existing) {
    const set = await WorksheetSet.findInSchool(existing.set_id, req.user.schoolId);
    if (req.body.id && set?.set_id === req.body.id && set.teacher_id === req.user.userId) return ok(res, { set });
    throw conflict('This set is already in the library', { data: { set_id: existing.set_id } });
  }

  const klass = await findClassForTeacher(req.body.class_id, req.user.userId);
  requireActiveClass(klass);
  if (klass.grade_level !== request.grade_level) throw badRequest('Save the set into a class of the same grade');
  const worksheets = checkedLevels(req.body.worksheets);
  const assignments = await checkedAssignments(klass.class_id, req.body.assignments ?? []);

  const { created: isNew, set } = await withTransaction((client) => WorksheetSet.create({
    id: req.body.id,
    requestId: request.request_id,
    schoolId: req.user.schoolId,
    classId: klass.class_id,
    teacherId: req.user.userId,
    concept: request.content.concept,
    skill: request.content.skill,
    gradeLevel: request.grade_level,
    language: request.language,
    worksheets,
    assignments,
  }, client));

  if (!isNew) {
    if (!set || set.teacher_id !== req.user.userId || set.school_id !== req.user.schoolId) throw notFound('Worksheet set not found');
    return ok(res, { set });
  }
  created(res, { set }, `${set.concept} was saved to the library`);
};

// GET /api/teacher/worksheets/sets/:setId
export const getSet = async (req, res) => {
  ok(res, { set: await ownSet(req.params.setId, req.user) });
};

// PUT /api/teacher/worksheets/sets/:setId  { worksheets?, assignments?, updated_at? }
export const updateSet = async (req, res) => {
  const set = await ownSet(req.params.setId, req.user);
  const klass = await findClassForTeacher(set.class_id, req.user.userId);
  requireActiveClass(klass);
  if (req.body.updated_at && new Date(req.body.updated_at).getTime() !== new Date(set.updated_at).getTime()) {
    throw conflict('Someone changed this set while you were editing it. Check the latest version and try again.', { set });
  }
  if (req.body.worksheets && set.teacher_id !== req.user.userId) {
    throw new HttpError(403, 'Only the teacher who made this set can change the questions');
  }
  const worksheets = req.body.worksheets ? checkedLevels(req.body.worksheets) : null;
  const assignments = req.body.assignments ? await checkedAssignments(set.class_id, req.body.assignments) : null;

  await withTransaction(async (client) => {
    if (worksheets) await WorksheetSet.updateWorksheets(set.set_id, worksheets, client);
    if (assignments) {
      await WorksheetSet.replaceAssignments(set.set_id, assignments, client);
      await client.query('UPDATE worksheet_sets SET updated_at = CURRENT_TIMESTAMP WHERE set_id = $1', [set.set_id]);
    }
  });
  ok(res, { set: await WorksheetSet.findInSchool(set.set_id, req.user.schoolId) }, 'Worksheet set saved');
};

// DELETE /api/teacher/worksheets/sets/:setId
export const deleteSet = async (req, res) => {
  const set = await ownSet(req.params.setId, req.user);
  const klass = await findClassForTeacher(set.class_id, req.user.userId);
  requireActiveClass(klass);
  if (set.teacher_id !== req.user.userId) throw new HttpError(403, 'Only the teacher who made this set can delete it');
  await WorksheetSet.delete(set.set_id);
  ok(res, undefined, `${set.concept} was deleted`);
};

const findWorksheetOr404 = async (req) => {
  const worksheet = await Worksheet.findInSchool(req.params.worksheetId, req.user.schoolId);
  if (!worksheet?.content) throw notFound('Worksheet not found');
  return worksheet;
};

// POST /api/teacher/worksheets/library/:worksheetId/attempts
export const recordAttempt = async (req, res) => {
  const worksheet = await findWorksheetOr404(req);
  if (worksheet.set_class_id) {
    const klass = await findClassForTeacher(worksheet.set_class_id, req.user.userId);
    requireActiveClass(klass);
  }
  const learner = await findLearnerForTeacher(req.body.learner_id, req.user);
  if (worksheet.set_class_id && learner.current_class_id !== worksheet.set_class_id) {
    throw badRequest('This learner isn’t in the class this worksheet was made for');
  }

  const answers = cleanAnswers(worksheet.content, req.body.answers);
  const scored = scoreAttempt(worksheet.content, answers);
  if (scored.error) throw badRequest(scored.error);

  const { created: isNew, attempt } = await WorksheetSet.recordAttempt({
    id: req.body.id,
    worksheetId: worksheet.worksheet_id,
    learnerId: learner.learner_id,
    schoolId: req.user.schoolId,
    teacherId: req.user.userId,
    answers,
    marksObtained: scored.marks_obtained,
    totalMarks: scored.total_marks,
    recordedAt: req.body.recorded_at,
  });
  if (!isNew) {
    const same = attempt
      && attempt.teacher_id === req.user.userId
      && attempt.school_id === req.user.schoolId
      && attempt.worksheet_id === worksheet.worksheet_id;
    if (!same) throw notFound('Attempt not found');
    const again = scoreAttempt(worksheet.content, attempt.answers);
    return ok(res, { attempt, results: again.results ?? [] });
  }
  created(res, { attempt, results: scored.results }, 'Answers saved');
};

// GET /api/teacher/worksheets/library/:worksheetId/attempts
export const listAttempts = async (req, res) => {
  await findWorksheetOr404(req);
  ok(res, { attempts: await WorksheetSet.attemptsForWorksheet(req.params.worksheetId, req.user.userId) });
};
