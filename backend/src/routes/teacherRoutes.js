import express from 'express';
import { body, query } from 'express-validator';
import { requireTeacher } from '../middleware/authMiddleware.js';
import { validate, validateUuidParams } from '../middleware/validationMiddleware.js';
import { uploadResource, uploadSpreadsheet } from '../middleware/uploadMiddleware.js';
import { ASSESSMENT_TYPES, TERMS } from '../models/Assessment.js';
import { learnerValidation } from '../services/learnerRules.js';
import { CLASS_GRADES } from '../models/Class.js';
import { TEACHING_LANGUAGES } from '../services/languages.js';
import {
  DIFFICULTIES,
  WORKSHEET_LANGUAGES,
  MAX_QUESTIONS,
  MIN_QUESTIONS,
  QUESTION_TYPES,
} from '../services/worksheets/schema.js';
import * as classes from '../controllers/teacher/classesController.js';
import * as assessments from '../controllers/teacher/assessmentsController.js';
import * as worksheets from '../controllers/teacher/worksheetsController.js';
import * as worksheetSets from '../controllers/teacher/worksheetSetsController.js';
import * as literacy from '../controllers/teacher/literacyController.js';
import * as readingGroups from '../controllers/teacher/readingGroupsController.js';
import * as pathways from '../controllers/teacher/pathwaysController.js';
import * as analytics from '../controllers/analyticsController.js';
import { SUBTASK_KEYS } from '../services/literacy/subtasks.js';
import { GAME_KEYS } from '../services/literacy/phonics.js';
import * as phonics from '../controllers/phonicsController.js';

const router = express.Router();

validateUuidParams(router, ['activityId', 'assessmentId', 'classId', 'formId', 'groupId', 'learnerId', 'literacyAssessmentId', 'pathwayId', 'requestId', 'resourceId', 'setId', 'stepId', 'worksheetId']);

router.use(requireTeacher);

// ---- Dashboard and classes --------------------------------------------------------

router.get('/dashboard', classes.getDashboard);

router.get('/classes', validate([query('year').optional().isInt({ min: 2000, max: 2100 })]), classes.listClasses);
router.get('/classes/:classId', classes.getClass);
router.get('/classes/:classId/marksheet', validate([query('term').optional().isIn(TERMS)]), classes.getMarksheet);
router.post('/classes/:classId/learners', validate(learnerValidation()), classes.addLearner);
router.post('/classes/:classId/learners/import', uploadSpreadsheet, classes.importLearnersToClass);

router.get('/learners/:learnerId', classes.getLearner);
router.put('/learners/:learnerId', validate(learnerValidation({ partial: true })), classes.updateLearner);

// ---- Assessments ------------------------------------------------------------------

const optionalUuid = (field, label) =>
  body(field).optional({ values: 'falsy' }).isUUID().withMessage(`Choose a ${label}`);

const assessmentRules = (creating) => {
  const maybe = (chain) => (creating ? chain : chain.optional());
  return [
    maybe(body('assessment_name')).isString().trim().notEmpty().withMessage('Give the assessment a name')
      .isLength({ max: 255 }).withMessage('Name must be 255 characters or fewer'),
    maybe(body('assessment_type')).isIn(ASSESSMENT_TYPES).withMessage('Choose a type'),
    maybe(body('total_marks')).isFloat({ gt: 0, max: 1000 }).withMessage('Total marks must be between 1 and 1000').toFloat(),
    maybe(body('term_number')).isIn(TERMS).withMessage('Choose a term'),
    optionalUuid('subject_id', 'subject'),
    optionalUuid('topic_id', 'topic'),
    body('scheduled_date').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('Enter a valid date'),
    body('due_date').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('Enter a valid date'),
    body('description').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
  ];
};

router.get('/assessments', validate([
  query('class_id').optional().isUUID(),
  query('term').optional().isIn(TERMS),
  query('status').optional().isIn(['to_mark', 'marked']),
  query('year').optional().isInt({ min: 2000, max: 2100 }),
]), assessments.listAssessments);

router.get('/assessments/options', validate([query('class_id').isUUID().withMessage('Choose a class')]), assessments.getOptions);

router.post('/assessments', validate([
  body('class_id').isUUID().withMessage('Choose a class'),
  ...assessmentRules(true),
]), assessments.createAssessment);

router.get('/assessments/:assessmentId', assessments.getAssessment);
router.put('/assessments/:assessmentId', validate(assessmentRules(false)), assessments.updateAssessment);
router.delete('/assessments/:assessmentId', assessments.deleteAssessment);

router.get('/assessments/:assessmentId/marks', assessments.getMarks);
router.put('/assessments/:assessmentId/marks', validate([
  body('marks').isArray({ min: 1, max: 200 }).withMessage('Send at least one mark'),
  body('marks.*.learner_id').isUUID().withMessage('Invalid learner id'),
  body('marks.*.marks_obtained')
    .custom((value) => value === null || (Number.isFinite(Number(value)) && Number(value) >= 0))
    .withMessage('Marks must be a number from 0, or empty'),
  body('marks.*.teacher_feedback').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
  body('marks.*.updated_at').optional({ values: 'null' }).isISO8601().withMessage('Invalid time'),
]), assessments.saveMarks);

router.post('/assessments/:assessmentId/resources', uploadResource, assessments.addResource);
router.get('/assessments/:assessmentId/resources/:resourceId/download', assessments.downloadResource);
router.delete('/assessments/:assessmentId/resources/:resourceId', assessments.deleteResource);

// ---- AI worksheets ----------------------------------------------------------------

router.get('/worksheets/options', worksheets.getOptions);

router.post('/worksheets/generate', validate([
  body('subject_id').isUUID().withMessage('Choose a subject'),
  body('topic_id').optional({ values: 'falsy' }).isUUID().withMessage('Choose a topic'),
  body('grade_level').isIn(CLASS_GRADES).withMessage('Choose a grade'),
  body('difficulty').isIn(DIFFICULTIES).withMessage('Choose a difficulty'),
  body('number_of_questions').isInt({ min: MIN_QUESTIONS, max: MAX_QUESTIONS })
    .withMessage(`Choose ${MIN_QUESTIONS} to ${MAX_QUESTIONS} questions`).toInt(),
  body('question_types').isArray({ min: 1 }).withMessage('Choose at least one kind of question'),
  body('question_types.*').isIn(QUESTION_TYPES).withMessage('Unknown question type'),
  body('language').isIn(WORKSHEET_LANGUAGES).withMessage('Choose a language'),
  body('specific_instructions').optional({ values: 'null' }).isString().isLength({ max: 500 })
    .withMessage('Keep extra instructions under 500 characters'),
]), worksheets.generate);

router.get('/worksheets/requests', worksheets.listRequests);
router.get('/worksheets/requests/:requestId', worksheets.getRequest);

router.get('/worksheets/library', validate([query('grade').optional().isIn(CLASS_GRADES)]), worksheets.listLibrary);
router.post('/worksheets/library', validate([
  body('request_id').isUUID().withMessage('Invalid worksheet'),
  body('worksheet').optional().isObject(),
]), worksheets.saveToLibrary);
router.get('/worksheets/library/:worksheetId', worksheets.getWorksheet);
router.put('/worksheets/library/:worksheetId', validate([body('worksheet').isObject().withMessage('Send the worksheet')]), worksheets.updateWorksheet);
router.delete('/worksheets/library/:worksheetId', worksheets.deleteWorksheet);

router.post('/worksheets/sets/generate', validate([
  body('concept').trim().isLength({ min: 3, max: 200 }).withMessage('Describe the idea in a few words (up to 200 characters)'),
  body('skill').optional({ values: 'falsy' }).isIn(SUBTASK_KEYS).withMessage('Choose a reading skill'),
  body('grade_level').isIn(CLASS_GRADES).withMessage('Choose a grade'),
  body('language').isIn(WORKSHEET_LANGUAGES).withMessage('Choose a language'),
  body('class_id').isUUID().withMessage('Choose a class'),
]), worksheetSets.generateSet);

router.post('/worksheets/sets', validate([
  body('request_id').isUUID().withMessage('Invalid worksheet set'),
  body('id').optional({ values: 'falsy' }).isUUID().withMessage('Invalid id'),
  body('class_id').isUUID().withMessage('Choose a class'),
  body('worksheets').isObject().withMessage('Send the three worksheets'),
  body('assignments').optional().isArray({ max: 40 }),
  body('assignments.*.group_id').isUUID().withMessage('Choose a reading group'),
  body('assignments.*.level').isIn(['support', 'core', 'extend']).withMessage('Choose support, core or extend'),
]), worksheetSets.saveSet);
router.get('/worksheets/sets/:setId', worksheetSets.getSet);
router.put('/worksheets/sets/:setId', validate([
  body('worksheets').optional().isObject(),
  body('assignments').optional().isArray({ max: 40 }),
  body('assignments.*.group_id').isUUID().withMessage('Choose a reading group'),
  body('assignments.*.level').isIn(['support', 'core', 'extend']).withMessage('Choose support, core or extend'),
  body('updated_at').optional().isISO8601(),
]), worksheetSets.updateSet);
router.delete('/worksheets/sets/:setId', worksheetSets.deleteSet);

router.post('/worksheets/library/:worksheetId/attempts', validate([
  body('id').optional({ values: 'falsy' }).isUUID().withMessage('Invalid id'),
  body('learner_id').isUUID().withMessage('Choose a learner'),
  body('answers').isArray({ min: 1, max: 20 }).withMessage('Answer every question'),
  body('recorded_at').isISO8601().withMessage('Send the time the answers were given'),
]), worksheetSets.recordAttempt);
router.get('/worksheets/library/:worksheetId/attempts', worksheetSets.listAttempts);

// ---- Literacy assessments ---------------------------------------------------------

router.get('/literacy/forms', validate([
  query('language').optional().isIn(TEACHING_LANGUAGES),
  query('grade').optional().isIn(CLASS_GRADES),
]), literacy.listForms);
router.get('/literacy/forms/:formId', literacy.getForm);

router.get('/literacy/assessments', validate([
  query('class_id').optional().isUUID(),
  query('learner_id').optional().isUUID(),
  query('class_id').custom((value, { req }) => Boolean(value || req.query.learner_id)).withMessage('Choose a class or a learner'),
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(TERMS),
]), literacy.listSittings);
router.post('/literacy/assessments', validate([
  body('id').optional().isUUID().withMessage('Invalid id'),
  body('learner_id').isUUID().withMessage('Choose a learner'),
  body('form_id').isUUID().withMessage('Choose a form'),
  body('recorded_at').optional().isISO8601({ strict: true }).withMessage('Enter a valid date and time'),
  body('term').optional().isInt({ min: 1, max: 4 }).withMessage('Choose a term').toInt(),
  body('notes').optional({ values: 'null' }).isString().isLength({ max: 1000 }).withMessage('Keep notes under 1,000 characters'),
  body('results').isArray({ min: 1, max: 7 }).withMessage('Record at least one subtask'),
]), literacy.createSitting);
router.get('/literacy/assessments/:literacyAssessmentId', literacy.getSitting);
router.get('/literacy/profiles', validate([query('class_id').isUUID().withMessage('Choose a class')]), literacy.classProfiles);
router.get('/literacy/learners/:learnerId/profile', literacy.learnerProfile);
router.get('/classes/:classId/analytics', validate([query('term').optional().isIn(TERMS)]), analytics.getClassAnalytics);
router.get('/learners/:learnerId/term-report', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(TERMS),
]), analytics.getTermReport);
router.get('/learners/:learnerId/term-report.pdf', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(TERMS),
]), analytics.downloadTermReport);
router.put('/learners/:learnerId/term-report', validate([
  body('id').optional().isUUID().withMessage('Invalid id'),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Choose a year').toInt(),
  body('term').isInt({ min: 1, max: 4 }).withMessage('Choose a term').toInt(),
  body('comment').optional({ values: 'null' }).isString().isLength({ max: 2000 }).withMessage('Keep the comment under 2,000 characters'),
  body('updated_at').optional({ values: 'null' }).isISO8601().withMessage('Invalid time'),
]), analytics.saveTermComment);
router.delete('/literacy/assessments/:literacyAssessmentId', literacy.deleteSitting);

// ---- Reading groups -----------------------------------------------------------------

const groupFields = (required) => [
  required
    ? body('name').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Give the group a name (up to 60 characters)')
    : body('name').optional().isString().trim().isLength({ min: 1, max: 60 }).withMessage('Give the group a name (up to 60 characters)'),
  body('focus_skill').optional({ values: 'null' }).isIn(SUBTASK_KEYS).withMessage('Choose a reading skill'),
  body('notes').optional({ values: 'null' }).isString().isLength({ max: 500 }).withMessage('Keep notes under 500 characters'),
];
const learnerIdsField = (optional) => [
  (optional ? body('learner_ids').optional() : body('learner_ids')).isArray({ max: 60 }).withMessage('Choose up to 60 learners'),
  body('learner_ids.*').isUUID().withMessage('Invalid learner'),
];

router.get('/classes/:classId/reading-groups', readingGroups.listGroups);
router.post('/classes/:classId/reading-groups', validate([
  body('id').optional().isUUID().withMessage('Invalid id'),
  ...groupFields(true),
  ...learnerIdsField(true),
]), readingGroups.createGroup);
router.post('/classes/:classId/reading-groups/suggested', readingGroups.createSuggestedGroups);
router.put('/reading-groups/:groupId', validate([
  ...groupFields(false),
  body('updated_at').optional().isISO8601().withMessage('Invalid time'),
]), readingGroups.updateGroup);
router.put('/reading-groups/:groupId/members', validate(learnerIdsField(false)), readingGroups.setMembers);
router.delete('/reading-groups/:groupId', readingGroups.deleteGroup);

// ---- Learning pathways --------------------------------------------------------------

router.get('/activities', validate([
  query('skill').optional().isIn(SUBTASK_KEYS),
  query('grade').optional().isIn(CLASS_GRADES),
  query('language').optional().isIn(TEACHING_LANGUAGES),
]), pathways.listActivities);
router.get('/activities/:activityId', pathways.getActivity);
router.get('/phonics/pack', phonics.pack);
router.get('/learners/:learnerId/phonics', phonics.listForTeacher);
router.post('/learners/:learnerId/phonics/sessions', validate([
  body('id').isUUID().withMessage('Invalid id'),
  body('game').isIn(GAME_KEYS).withMessage('Choose a game'),
  body('level').optional().isInt({ min: 1, max: 3 }).withMessage('Choose level 1, 2 or 3').toInt(),
  body('correct').isInt({ min: 0, max: 20 }).withMessage('Invalid score').toInt(),
  body('played').isInt({ min: 1, max: 20 }).withMessage('Invalid number of turns').toInt(),
  body('recorded_at').optional().isISO8601().withMessage('Invalid time'),
]), phonics.saveForTeacher);
router.get('/learners/:learnerId/pathway', pathways.getPathway);
router.post('/learners/:learnerId/pathway', validate([body('id').optional().isUUID().withMessage('Invalid id')]), pathways.startPathway);
router.post('/pathways/:pathwayId/replan', pathways.replanPathway);
router.post('/pathways/:pathwayId/close', pathways.closePathway);
router.post('/pathways/:pathwayId/steps', validate([body('activity_id').isUUID().withMessage('Choose an activity')]), pathways.addStep);
router.put('/pathways/:pathwayId/steps/:stepId', validate([
  body('status').optional().isIn(['todo', 'done', 'skipped']).withMessage('Choose to do, done or skipped'),
  body('note').optional({ values: 'null' }).isString().isLength({ max: 500 }).withMessage('Keep the note under 500 characters'),
]), pathways.updateStep);
router.get('/classes/:classId/pathways', pathways.classPathways);
router.post('/classes/:classId/pathways', validate(learnerIdsField(false)), pathways.startClassPathways);
router.post('/reading-groups/:groupId/activities/:activityId/done', pathways.groupActivityDone);

export default router;
