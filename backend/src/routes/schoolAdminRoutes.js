import express from 'express';
import { body, query } from 'express-validator';
import { requireSchoolAdmin } from '../middleware/authMiddleware.js';
import { validate, validateUuidParams } from '../middleware/validationMiddleware.js';
import { CLASS_GRADES } from '../models/Class.js';
import { learnerValidation } from '../services/learnerRules.js';
import { TEACHING_LANGUAGES } from '../services/languages.js';
import { uploadSpreadsheet } from '../middleware/uploadMiddleware.js';
import { getDashboard } from '../controllers/schoolAdmin/dashboardController.js';
import * as teachers from '../controllers/schoolAdmin/teachersController.js';
import * as learners from '../controllers/schoolAdmin/learnersController.js';
import * as classes from '../controllers/schoolAdmin/classesController.js';
import { getPerformance } from '../controllers/schoolAdmin/reportsController.js';
import * as yearEnd from '../controllers/schoolAdmin/yearEndController.js';
import * as guardians from '../controllers/schoolAdmin/guardiansController.js';
import { OUTCOMES } from '../services/yearEnd.js';
import * as privacy from '../controllers/schoolAdmin/privacyController.js';
import { CONSENT_PURPOSES } from '../services/privacy.js';
import * as literacy from '../controllers/schoolAdmin/literacyController.js';
import * as analytics from '../controllers/analyticsController.js';
import * as phonics from '../controllers/phonicsController.js';

const router = express.Router();

validateUuidParams(router, ['classId', 'formId', 'guardianId', 'learnerId', 'literacyAssessmentId', 'teacherId']);

router.use(requireSchoolAdmin);

// ---- Shared rules ---------------------------------------------------------------

const requiredText = (field, label, max = 255) =>
  body(field).isString().trim().notEmpty().withMessage(`${label} is required`)
    .isLength({ max }).withMessage(`${label} must be ${max} characters or fewer`);

const email = (field = 'email', { optional = false } = {}) => {
  const chain = body(field);
  return (optional ? chain.optional() : chain)
    .trim().toLowerCase().isEmail().withMessage('Enter a valid email address');
};

const phone = (field) =>
  body(field).optional({ values: 'falsy' }).trim()
    .matches(/^\+?[\d\s()-]{7,20}$/).withMessage('Enter a valid phone number');

const isActive = body('is_active').isBoolean({ strict: true }).withMessage('is_active must be true or false');

const pagination = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

const uuidBody = (field, label) => body(field).isUUID().withMessage(`Choose a ${label}`);

// ---- Dashboard ------------------------------------------------------------------

router.get('/dashboard', getDashboard);

// ---- Teachers -------------------------------------------------------------------

router.get('/teachers', validate([
  query('status').optional().isIn(['active', 'pending', 'inactive']),
  ...pagination,
]), teachers.listTeachers);

router.post('/teachers', validate([
  requiredText('first_name', 'First name', 100),
  requiredText('last_name', 'Last name', 100),
  email(),
  phone('phone'),
]), teachers.inviteTeacher);

router.get('/teachers/:teacherId', teachers.getTeacher);

router.put('/teachers/:teacherId', validate([
  requiredText('first_name', 'First name', 100).optional(),
  requiredText('last_name', 'Last name', 100).optional(),
  email('email', { optional: true }),
  phone('phone'),
]), teachers.updateTeacher);

router.patch('/teachers/:teacherId/status', validate([isActive]), teachers.setTeacherStatus);
router.post('/teachers/:teacherId/account-link', teachers.sendAccountLink);

// ---- Learners -------------------------------------------------------------------

router.get('/learners', validate([
  query('status').optional().isIn(['current', 'unplaced', 'left', 'all']),
  query('class_id').optional().isUUID(),
  query('grade').optional().isIn(CLASS_GRADES),
  ...pagination,
]), learners.listLearners);

router.post('/learners', validate([
  ...learnerValidation(),
  body('class_id').optional({ values: 'falsy' }).isUUID().withMessage('Choose a class'),
]), learners.createLearner);

// Registered before /learners/:learnerId so "import" isn't read as an id.
router.post('/learners/import', uploadSpreadsheet, learners.importLearnersFromFile);

router.get('/learners/:learnerId', learners.getLearner);
router.put('/learners/:learnerId', validate(learnerValidation({ partial: true })), learners.updateLearner);
router.delete('/learners/:learnerId', learners.deleteLearner);

router.get('/learners/:learnerId/consents', privacy.learnerConsents);
router.post('/learners/:learnerId/consents', validate([
  body('purpose').isIn(CONSENT_PURPOSES).withMessage('Choose what the form is about'),
  body('granted').isBoolean({ strict: true }).withMessage('Choose whether the parent agreed'),
  body('guardian_id').optional({ values: 'falsy' }).isUUID().withMessage('Choose a parent'),
  body('note').optional({ values: 'falsy' }).isString().trim().isLength({ max: 300 }).withMessage('Keep the note under 300 characters'),
]), privacy.recordPaperConsent);
router.get('/learners/:learnerId/export', privacy.exportLearner);

router.patch('/learners/:learnerId/status', validate([
  body('academic_status').isIn(['active', 'inactive']).withMessage('Status must be active or inactive'),
]), learners.setLearnerStatus);

router.patch('/learners/:learnerId/class', validate([
  body('class_id').optional({ values: 'null' }).isUUID().withMessage('Choose a class'),
]), learners.setLearnerClass);

// ---- Parents and guardians -------------------------------------------------------

router.get('/learners/:learnerId/guardians', guardians.listGuardians);
router.post('/learners/:learnerId/guardians', validate([
  email(),
  body('first_name').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  body('last_name').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  phone('phone'),
  body('relationship').optional({ values: 'falsy' }).isString().trim().isLength({ max: 50 }),
]), guardians.inviteGuardian);
router.post('/learners/:learnerId/guardians/:guardianId/account-link', guardians.sendGuardianLink);
router.delete('/learners/:learnerId/guardians/:guardianId', guardians.removeGuardian);

// ---- Classes --------------------------------------------------------------------

const classRules = (creating) => {
  const maybe = (chain) => (creating ? chain : chain.optional());
  return [
    maybe(requiredText('class_name', 'Class name', 100)),
    maybe(body('grade_level')).isIn(CLASS_GRADES).withMessage('Choose Grade R, 1, 2 or 3'),
    maybe(body('academic_year')).isInt({ min: 2000, max: 2100 }).withMessage('Enter a year such as 2026').toInt(),
    body('max_capacity').optional().isInt({ min: 1, max: 60 }).withMessage('Capacity must be between 1 and 60').toInt(),
    body('language_of_teaching')
      .optional({ values: 'falsy' })
      .isIn(TEACHING_LANGUAGES).withMessage('Choose the language the class is taught in'),
  ];
};

router.get('/classes', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('grade').optional().isIn(CLASS_GRADES),
  query('status').optional().isIn(['active', 'inactive', 'all']),
]), classes.listClasses);

router.post('/classes', validate([
  ...classRules(true),
  body('teacher_id').optional({ values: 'falsy' }).isUUID().withMessage('Choose a teacher'),
]), classes.createClass);

router.get('/classes/:classId', classes.getClass);
router.put('/classes/:classId', validate(classRules(false)), classes.updateClass);
router.patch('/classes/:classId/status', validate([isActive]), classes.setClassStatus);
router.delete('/classes/:classId', classes.deleteClass);

router.post('/classes/:classId/teachers', validate([
  uuidBody('teacher_id', 'teacher'),
  body('is_primary').optional().isBoolean({ strict: true }),
]), classes.assignTeacher);
router.delete('/classes/:classId/teachers/:teacherId', classes.removeTeacher);

router.post('/classes/:classId/learners', validate([
  body('learner_ids').isArray({ min: 1, max: 200 }).withMessage('Choose at least one learner'),
  body('learner_ids.*').isUUID().withMessage('Invalid learner id'),
]), classes.addLearners);
router.delete('/classes/:classId/learners/:learnerId', classes.removeLearner);

// ---- Reports --------------------------------------------------------------------

router.get('/reports/performance', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('grade').optional().isIn(CLASS_GRADES),
  query('term').optional().isIn(['1', '2', '3', '4']),
]), getPerformance);

// ---- Year end ---------------------------------------------------------------------

const year = (field) => body(field).isInt({ min: 2000, max: 2100 }).withMessage('Enter a year such as 2026').toInt();

router.get('/year-end', validate([query('year').optional().isInt({ min: 2000, max: 2100 })]), yearEnd.getYearEnd);

router.post('/year-end/next-classes', validate([
  year('from_year'),
  body('copy_teachers').optional().isBoolean({ strict: true }),
]), yearEnd.createNextYearClasses);

router.post('/year-end/complete', validate([
  year('from_year'),
  body('decisions').isArray({ min: 1, max: 5000 }).withMessage('Send a decision for every learner'),
  body('decisions.*.learner_id').isUUID().withMessage('Invalid learner id'),
  body('decisions.*.outcome').isIn(OUTCOMES).withMessage(`Outcome must be one of ${OUTCOMES.join(', ')}`),
  body('decisions.*.class_id').optional({ values: 'null' }).isUUID().withMessage('Invalid class id'),
]), yearEnd.completeYear);

// ---- Privacy (POPIA) ---------------------------------------------------------------

router.get('/privacy', privacy.getPrivacy);
router.put('/privacy/information-officer', validate([
  requiredText('name', 'Name', 150),
  email('email'),
  phone('phone'),
]), privacy.updateInformationOfficer);
router.post('/privacy/anonymise', validate([
  body('learner_ids').isArray({ min: 1, max: 1000 }).withMessage('Choose the records to anonymise'),
  body('learner_ids.*').isUUID(),
]), privacy.anonymise);

// ---- Literacy results (read-only; teachers record them) ------------------------------

router.get('/literacy/assessments', validate([
  query('class_id').optional().isUUID(),
  query('learner_id').optional().isUUID(),
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(['1', '2', '3', '4']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 200 }),
]), literacy.listSittings);
router.get('/literacy/assessments/:literacyAssessmentId', literacy.getSitting);
router.get('/literacy/forms/:formId', literacy.getForm);
router.get('/literacy/profiles', validate([query('class_id').isUUID().withMessage('Choose a class')]), literacy.classProfiles);
router.get('/literacy/learners/:learnerId/profile', literacy.learnerProfile);
router.get('/classes/:classId/analytics', validate([query('term').optional().isIn(['1', '2', '3', '4'])]), analytics.getClassAnalytics);
router.get('/literacy/analytics', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(['1', '2', '3', '4']),
  query('grade').optional().isIn(CLASS_GRADES),
]), analytics.getSchoolAnalytics);
router.get('/literacy/export', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(['1', '2', '3', '4']),
  query('class_id').optional().isUUID(),
]), analytics.exportReading);
router.get('/learners/:learnerId/term-report', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(['1', '2', '3', '4']),
]), analytics.getTermReport);
router.get('/learners/:learnerId/term-report.pdf', validate([
  query('year').optional().isInt({ min: 2000, max: 2100 }),
  query('term').optional().isIn(['1', '2', '3', '4']),
]), analytics.downloadTermReport);
router.put('/learners/:learnerId/term-report', validate([
  body('id').optional().isUUID().withMessage('Invalid id'),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Choose a year').toInt(),
  body('term').isInt({ min: 1, max: 4 }).withMessage('Choose a term').toInt(),
  body('comment').optional({ values: 'null' }).isString().isLength({ max: 2000 }).withMessage('Keep the comment under 2,000 characters'),
  body('updated_at').optional({ values: 'null' }).isISO8601().withMessage('Invalid time'),
]), analytics.saveTermComment);
router.get('/classes/:classId/reading-groups', literacy.classGroups);
router.get('/learners/:learnerId/pathway', literacy.learnerPathway);
router.get('/learners/:learnerId/phonics', phonics.listForSchool);

export default router;
