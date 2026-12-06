import express from 'express';
import { query } from 'express-validator';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validationMiddleware.js';
import { globalSearch } from '../controllers/searchController.js';

// Global search (Ctrl K) for every role; each role only sees its own scope.
const router = express.Router();

router.use(protect());

router.get('/', validate([
  query('q').optional().isString().isLength({ max: 100 }).withMessage('Search for at most 100 characters'),
]), globalSearch);

export default router;
