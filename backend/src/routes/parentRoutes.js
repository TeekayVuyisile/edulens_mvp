import express from 'express';
import { body } from 'express-validator';
import { requireParent } from '../middleware/authMiddleware.js';
import { validate, validateUuidParams } from '../middleware/validationMiddleware.js';
import { getChild, listChildren } from '../controllers/parent/childrenController.js';
import * as analytics from '../controllers/analyticsController.js';
import { listConsents, saveConsents } from '../controllers/parent/consentsController.js';
import { CONSENT_PURPOSES } from '../services/privacy.js';

const router = express.Router();

validateUuidParams(router, ['learnerId']);

router.use(requireParent);

router.get('/children', listChildren);
router.get('/children/:learnerId', getChild);
router.get('/children/:learnerId/term-report', analytics.getParentTermReport);
router.get('/children/:learnerId/term-report.pdf', analytics.downloadParentTermReport);

router.get('/consents', listConsents);
router.put('/consents/:learnerId', validate(
  CONSENT_PURPOSES.map((purpose) => body(purpose).isBoolean({ strict: true }).withMessage('Choose yes or no'))
), saveConsents);

export default router;
