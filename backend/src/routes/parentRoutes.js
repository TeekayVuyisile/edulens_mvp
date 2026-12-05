import express from 'express';
import { body } from 'express-validator';
import { requireParent } from '../middleware/authMiddleware.js';
import { validate, validateUuidParams } from '../middleware/validationMiddleware.js';
import { getChild, listChildren } from '../controllers/parent/childrenController.js';
import * as analytics from '../controllers/analyticsController.js';
import { listConsents, saveConsents } from '../controllers/parent/consentsController.js';
import { CONSENT_PURPOSES } from '../services/privacy.js';
import { GAME_KEYS } from '../services/literacy/phonics.js';
import * as phonics from '../controllers/phonicsController.js';

const router = express.Router();

validateUuidParams(router, ['learnerId']);

router.use(requireParent);

router.get('/phonics/pack', phonics.pack);
router.get('/children', listChildren);
router.get('/children/:learnerId/phonics', phonics.listForParent);
router.post('/children/:learnerId/phonics/sessions', validate([
  body('id').isUUID().withMessage('Invalid id'),
  body('game').isIn(GAME_KEYS).withMessage('Choose a game'),
  body('level').optional().isInt({ min: 1, max: 3 }).withMessage('Choose level 1, 2 or 3').toInt(),
  body('correct').isInt({ min: 0, max: 20 }).withMessage('Invalid score').toInt(),
  body('played').isInt({ min: 1, max: 20 }).withMessage('Invalid number of turns').toInt(),
  body('recorded_at').optional().isISO8601().withMessage('Invalid time'),
]), phonics.saveForParent);
router.get('/children/:learnerId', getChild);
router.get('/children/:learnerId/term-report', analytics.getParentTermReport);
router.get('/children/:learnerId/term-report.pdf', analytics.downloadParentTermReport);

router.get('/consents', listConsents);
router.put('/consents/:learnerId', validate(
  CONSENT_PURPOSES.map((purpose) => body(purpose).isBoolean({ strict: true }).withMessage('Choose yes or no'))
), saveConsents);

export default router;
