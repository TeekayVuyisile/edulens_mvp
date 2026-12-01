import express from 'express';
import { PRIVACY_NOTICE_VERSION, retentionYears } from '../services/privacy.js';
import { ok } from '../utils/respond.js';

// Public: what the privacy notice page needs (no sign-in).
const router = express.Router();

router.get('/', (req, res) => ok(res, { notice_version: PRIVACY_NOTICE_VERSION, retention_years: retentionYears() }));

export default router;
