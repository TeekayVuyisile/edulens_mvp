import express from 'express';
import { body, query } from 'express-validator';
import { protect } from '../middleware/authMiddleware.js';
import { validate, validateUuidParams } from '../middleware/validationMiddleware.js';
import { HttpError } from '../utils/httpError.js';
import {
  getConversation,
  learnerGuardians,
  searchLearners,
  listConversations,
  deleteMessage,
  editMessage,
  markConversationRead,
  messageHistory,
  sendMessage,
  startConversation,
  unreadSummary,
} from '../controllers/messages/conversationsController.js';
import {
  createAnnouncement,
  getAnnouncement,
  listAnnouncements,
  markAnnouncementRead,
} from '../controllers/messages/announcementsController.js';

// Parents, teachers and school admins share these endpoints; the models limit
// every query to what the caller's role may see.
const router = express.Router();

validateUuidParams(router, ['conversationId', 'announcementId', 'learnerId', 'messageId']);

router.use(protect(['parent', 'teacher', 'school_admin']));

const staffOnly = (req, res, next) => {
  if (req.user.role === 'parent') throw new HttpError(403, 'Only school staff can do this');
  next();
};

const adminOnly = (req, res, next) => {
  if (req.user.role !== 'school_admin') throw new HttpError(403, 'Only school admins can see earlier versions of a message');
  next();
};

const paging = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

const messageBody = (field = 'body', max = 2000, label = 'message') =>
  body(field)
    .isString().withMessage(`Write a ${label}`)
    .trim()
    .notEmpty().withMessage(`Write a ${label}`)
    .isLength({ max }).withMessage(`Keep the ${label} under ${max.toLocaleString('en-ZA')} characters`);

const deviceId = (field) => body(field).optional({ values: 'null' }).isUUID().withMessage(`${field} must be a UUID`);

router.get('/unread', unreadSummary);

router.get('/conversations', validate([
  query('learner_id').optional().isUUID(),
  query('unread').optional().isIn(['true', 'false']),
  ...paging,
]), listConversations);
router.post('/conversations', validate([
  body('learner_id').isUUID().withMessage('Choose a learner'),
  body('guardian_id').optional({ values: 'falsy' }).isUUID().withMessage('Choose a parent'),
  deviceId('message_id'),
  messageBody(),
]), startConversation);
router.get('/conversations/:conversationId', validate([
  query('before').optional().isISO8601(),
]), getConversation);
router.post('/conversations/:conversationId/messages', validate([deviceId('id'), deviceId('reply_to_id'), messageBody()]), sendMessage);
router.patch('/conversations/:conversationId/messages/:messageId', validate([messageBody()]), editMessage);
router.delete('/conversations/:conversationId/messages/:messageId', deleteMessage);
router.get('/conversations/:conversationId/messages/:messageId/history', adminOnly, messageHistory);
router.post('/conversations/:conversationId/read', markConversationRead);

router.get('/learners', staffOnly, validate([query('search').optional().isString().isLength({ max: 100 })]), searchLearners);
router.get('/learners/:learnerId/guardians', staffOnly, learnerGuardians);

router.get('/announcements', validate([query('class_id').optional().isUUID(), ...paging]), listAnnouncements);
router.post('/announcements', staffOnly, validate([
  deviceId('id'),
  body('class_id').optional({ values: 'falsy' }).isUUID().withMessage('Choose a class'),
  messageBody('title', 150, 'title'),
  messageBody('body', 4000, 'message'),
]), createAnnouncement);
router.get('/announcements/:announcementId', getAnnouncement);
router.post('/announcements/:announcementId/read', markAnnouncementRead);

export default router;
