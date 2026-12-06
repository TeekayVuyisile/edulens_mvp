import { MIN_QUERY, search } from '../services/search.js';
import { ok } from '../utils/respond.js';

// GET /api/search?q=: grouped results the signed-in user may open (services/search.js).
export const globalSearch = async (req, res) => {
  const q = req.query.q ?? '';
  ok(res, { q, min_length: MIN_QUERY, groups: await search(req.user, q) });
};
