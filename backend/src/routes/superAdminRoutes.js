import express from 'express';
import { body, param, query } from 'express-validator';
import { requireSuperAdmin } from '../middleware/authMiddleware.js';
import { validate, validateUuidParams } from '../middleware/validationMiddleware.js';
import { GRADE_LEVELS } from '../models/Curriculum.js';
import { CLASS_GRADES } from '../models/Class.js';
import { TEACHING_LANGUAGES } from '../services/languages.js';
import { SUBTASK_KEYS } from '../services/literacy/subtasks.js';
import * as schools from '../controllers/superAdmin/schoolsController.js';
import * as curricula from '../controllers/superAdmin/curriculaController.js';
import * as users from '../controllers/superAdmin/usersController.js';
import * as literacy from '../controllers/superAdmin/literacyController.js';
import * as activities from '../controllers/superAdmin/activitiesController.js';
import { getPlatformStatistics } from '../controllers/superAdmin/statisticsController.js';
import { platformSummary } from '../controllers/analyticsController.js';

const router = express.Router();

validateUuidParams(router, ['activityId', 'assignmentId', 'benchmarkId', 'curriculumId', 'formId', 'schoolId', 'subjectId', 'topicId', 'userId']);

router.use(requireSuperAdmin);

// ---- Shared rules ---------------------------------------------------------------

export const PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo',
  'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
];

const requiredText = (field, label, max = 255) =>
  body(field).isString().trim().notEmpty().withMessage(`${label} is required`)
    .isLength({ max }).withMessage(`${label} is too long`);

const optionalText = (field, max = 2000) =>
  body(field).optional({ values: 'null' }).isString().trim().isLength({ max });

const email = (field = 'email', { optional = false } = {}) => {
  const chain = body(field);
  return (optional ? chain.optional() : chain)
    .trim().toLowerCase().isEmail().withMessage('Enter a valid email address');
};

const phone = (field) =>
  body(field).optional({ values: 'falsy' }).trim()
    .matches(/^\+?[\d\s()-]{7,20}$/).withMessage('Enter a valid phone number');

const isActive = body('is_active').isBoolean({ strict: true }).withMessage('is_active must be true or false');

const gradeLevel = (field = 'grade_level', { optional = false } = {}) => {
  const chain = body(field);
  return (optional ? chain.optional() : chain)
    .isIn(GRADE_LEVELS).withMessage(`Grade must be one of ${GRADE_LEVELS.join(', ')}`);
};

const pagination = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

// ---- Dashboard ------------------------------------------------------------------

router.get('/statistics', getPlatformStatistics);
router.get('/literacy/summary', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(['1', '2', '3', '4']),
]), platformSummary);

// ---- Schools --------------------------------------------------------------------

const schoolRules = (creating) => [
  creating ? requiredText('school_name', 'School name') : requiredText('school_name', 'School name').optional(),
  creating ? email('contact_email') : email('contact_email', { optional: true }),
  phone('contact_phone'),
  optionalText('address', 500),
  optionalText('city', 100),
  body('province').optional({ values: 'falsy' }).isIn(PROVINCES).withMessage('Choose a South African province'),
  optionalText('country', 100),
];

const staffInviteRules = [
  requiredText('first_name', 'First name', 100),
  requiredText('last_name', 'Last name', 100),
  email(),
  phone('phone'),
];

router.get('/schools', validate([
  query('status').optional().isIn(['active', 'inactive', 'no_admin']),
  ...pagination,
]), schools.listSchools);
router.post('/schools', validate(schoolRules(true)), schools.createSchool);
router.get('/schools/:schoolId', schools.getSchool);
router.put('/schools/:schoolId', validate(schoolRules(false)), schools.updateSchool);
router.patch('/schools/:schoolId/status', validate([isActive]), schools.setSchoolStatus);
router.delete('/schools/:schoolId', schools.deleteSchool);
router.post('/schools/:schoolId/admins', validate(staffInviteRules), schools.inviteSchoolAdmin);

router.post('/schools/:schoolId/curricula', validate([
  body('curriculum_id').isUUID().withMessage('Choose a curriculum'),
  gradeLevel(),
  body('academic_year').isInt({ min: 2000, max: 2100 }).withMessage('Enter a valid year').toInt(),
]), schools.assignCurriculum);
router.delete('/schools/:schoolId/curricula/:assignmentId', schools.unassignCurriculum);

// ---- Curricula, subjects, topics -------------------------------------------------

router.get('/curricula', curricula.listCurricula);
router.post('/curricula', validate([
  requiredText('curriculum_name', 'Curriculum name'),
  optionalText('description'),
]), curricula.createCurriculum);
router.put('/curricula/:curriculumId', validate([
  requiredText('curriculum_name', 'Curriculum name').optional(),
  optionalText('description'),
]), curricula.curriculum.update);
router.patch('/curricula/:curriculumId/status', validate([isActive]), curricula.curriculum.setStatus);
router.delete('/curricula/:curriculumId', curricula.curriculum.remove);

const subjectRules = (creating) => [
  creating ? requiredText('subject_name', 'Subject name') : requiredText('subject_name', 'Subject name').optional(),
  optionalText('subject_code', 50),
  gradeLevel('grade_level', { optional: !creating }),
  optionalText('description'),
];
router.post('/curricula/:curriculumId/subjects', validate(subjectRules(true)), curricula.createSubject);
router.put('/subjects/:subjectId', validate(subjectRules(false)), curricula.subject.update);
router.patch('/subjects/:subjectId/status', validate([isActive]), curricula.subject.setStatus);
router.delete('/subjects/:subjectId', curricula.subject.remove);

const topicRules = (creating) => [
  creating ? requiredText('topic_name', 'Topic name') : requiredText('topic_name', 'Topic name').optional(),
  optionalText('topic_code', 50),
  optionalText('description'),
  optionalText('learning_objectives'),
];
router.post('/subjects/:subjectId/topics', validate(topicRules(true)), curricula.createTopic);
router.put('/topics/:topicId', validate(topicRules(false)), curricula.topic.update);
router.patch('/topics/:topicId/status', validate([isActive]), curricula.topic.setStatus);
router.delete('/topics/:topicId', curricula.topic.remove);

// ---- Staff accounts --------------------------------------------------------------

router.get('/users', validate([
  query('role').optional().isIn(['school_admin', 'teacher']),
  query('status').optional().isIn(['active', 'inactive', 'pending']),
  query('school_id').optional().isUUID(),
  ...pagination,
]), users.listUsers);
router.post('/users', validate([
  ...staffInviteRules,
  body('role').isIn(['school_admin', 'teacher']).withMessage('Choose School Admin or Teacher'),
  body('school_id').isUUID().withMessage('Choose a school'),
]), users.inviteUser);
router.get('/users/:userId', users.getUser);
router.put('/users/:userId', validate([
  requiredText('first_name', 'First name', 100).optional(),
  requiredText('last_name', 'Last name', 100).optional(),
  email('email', { optional: true }),
  phone('phone'),
  body('school_id').optional().isUUID().withMessage('Choose a school'),
]), users.updateUser);
router.patch('/users/:userId/status', validate([isActive]), users.setUserStatus);
router.post('/users/:userId/account-link', users.sendAccountLink);

// ---- Literacy forms and benchmarks ---------------------------------------------------

const literacyFilters = [
  query('language').optional().isIn(TEACHING_LANGUAGES),
  query('grade').optional().isIn(CLASS_GRADES),
];

const formRules = (creating) => {
  const maybe = (chain) => (creating ? chain : chain.optional());
  return [
    maybe(body('language')).isIn(TEACHING_LANGUAGES).withMessage('Choose a language'),
    maybe(body('grade_level')).isIn(CLASS_GRADES).withMessage('Choose a grade'),
    maybe(body('title')).isString().trim().notEmpty().withMessage('Give the form a title')
      .isLength({ max: 120 }).withMessage('Keep the title to 120 characters'),
    body('source').optional({ values: 'null' }).isString().trim().isLength({ max: 255 }).withMessage('Keep the source to 255 characters'),
    body('licence').optional({ values: 'null' }).isString().trim().isLength({ max: 60 }).withMessage('Keep the licence to 60 characters'),
  ];
};

const subtaskParam = param('subtask').isIn(SUBTASK_KEYS).withMessage('Unknown subtask');

router.get('/literacy/forms', validate([
  ...literacyFilters,
  query('status').optional().isIn(['draft', 'published', 'archived']),
]), literacy.listForms);
router.post('/literacy/forms', validate(formRules(true)), literacy.createForm);
router.get('/literacy/forms/:formId', literacy.getForm);
router.put('/literacy/forms/:formId', validate(formRules(false)), literacy.updateForm);
router.patch('/literacy/forms/:formId/status', validate([
  body('status').isIn(['published', 'archived']).withMessage('Status must be published or archived'),
]), literacy.setStatus);
router.post('/literacy/forms/:formId/copy', literacy.copyForm);
router.delete('/literacy/forms/:formId', literacy.deleteForm);
router.put('/literacy/forms/:formId/subtasks/:subtask', validate([
  subtaskParam,
  body('time_limit_seconds').optional({ values: 'null' }).isInt({ min: 15, max: 300 })
    .withMessage('The time limit must be between 15 and 300 seconds').toInt(),
  body('instructions').optional({ values: 'null' }).isString(),
  body('items').optional().isArray(),
  body('passage').optional({ values: 'null' }).isString(),
  body('questions').optional().isArray(),
]), literacy.putSubtask);
router.delete('/literacy/forms/:formId/subtasks/:subtask', validate([subtaskParam]), literacy.deleteSubtask);

router.get('/literacy/benchmarks', validate(literacyFilters), literacy.listBenchmarks);
router.put('/literacy/benchmarks', validate([
  body('language').isIn(TEACHING_LANGUAGES).withMessage('Choose a language'),
  body('grade_level').isIn(CLASS_GRADES).withMessage('Choose a grade'),
  body('subtask').isIn(SUBTASK_KEYS).withMessage('Choose a subtask'),
  body('term').isInt({ min: 1, max: 4 }).withMessage('Choose a term').toInt(),
  body('on_track').isFloat({ min: 0, max: 1000 }).withMessage('Enter a number from 0').toFloat(),
  body('at_risk').isFloat({ min: 0, max: 1000 }).withMessage('Enter a number from 0').toFloat(),
  body('is_provisional').isBoolean({ strict: true }).withMessage('Say whether it is provisional'),
  body('source').optional({ values: 'null' }).isString().trim().isLength({ max: 255 }).withMessage('Keep the source to 255 characters'),
]), literacy.putBenchmark);
router.delete('/literacy/benchmarks/:benchmarkId', literacy.deleteBenchmark);

// ---- Learning activities (pathways) --------------------------------------------------

const activityRules = (creating) => {
  const maybe = (chain) => (creating ? chain : chain.optional());
  return [
    maybe(body('language')).isIn(TEACHING_LANGUAGES).withMessage('Choose a language'),
    maybe(body('skill')).isIn(SUBTASK_KEYS).withMessage('Choose a reading skill'),
    maybe(body('stage')).isInt({ min: 1, max: 3 }).withMessage('Choose a stage').toInt(),
    maybe(body('grades')).isArray({ min: 1, max: 4 }).withMessage('Choose at least one grade'),
    body('grades.*').isIn(CLASS_GRADES).withMessage('Choose grades R to 3'),
    maybe(body('title')).isString().trim().notEmpty().withMessage('Give the activity a title')
      .isLength({ max: 120 }).withMessage('Keep the title to 120 characters'),
    maybe(body('summary')).isString().trim().notEmpty().withMessage('Say in a sentence what learners do')
      .isLength({ max: 300 }).withMessage('Keep the summary to 300 characters'),
    maybe(body('minutes')).isInt({ min: 1, max: 60 }).withMessage('Between 1 and 60 minutes').toInt(),
    maybe(body('grouping')).isIn(['group', 'pair', 'individual', 'class']).withMessage('Choose how learners work'),
    maybe(body('steps')).isArray({ min: 1, max: 12 }).withMessage('Add 1 to 12 steps'),
    body('steps.*').isString().trim().notEmpty().withMessage('A step can’t be empty')
      .isLength({ max: 400 }).withMessage('Keep each step to 400 characters'),
    body('materials').optional({ values: 'null' }).isString().isLength({ max: 500 }).withMessage('Keep materials to 500 characters'),
    body('home_tip').optional({ values: 'null' }).isString().isLength({ max: 400 }).withMessage('Keep the home tip to 400 characters'),
    body('source').optional({ values: 'null' }).isString().trim().isLength({ max: 255 }).withMessage('Keep the source to 255 characters'),
    body('licence').optional({ values: 'null' }).isString().trim().isLength({ max: 60 }).withMessage('Keep the licence to 60 characters'),
  ];
};

router.get('/literacy/activities', validate([
  ...literacyFilters,
  query('skill').optional().isIn(SUBTASK_KEYS),
  query('status').optional().isIn(['active', 'archived']),
]), activities.listActivities);
router.post('/literacy/activities', validate(activityRules(true)), activities.createActivity);
router.get('/literacy/activities/:activityId', activities.getActivity);
router.put('/literacy/activities/:activityId', validate(activityRules(false)), activities.updateActivity);
router.patch('/literacy/activities/:activityId/status', validate([
  body('status').isIn(['active', 'archived']).withMessage('Choose active or archived'),
]), activities.setActivityStatus);
router.delete('/literacy/activities/:activityId', activities.deleteActivity);

export default router;
