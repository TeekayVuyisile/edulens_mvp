import { LiteracyAssessment } from '../../models/Literacy.js';
import { notFound } from '../../utils/httpError.js';
import { ok, pageParams } from '../../utils/respond.js';

// School admins read every literacy result at their school. Recording results is
// the teachers' job (teacher/literacyController.js).

const pagination = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

// GET /api/school-admin/literacy/assessments?class_id=&learner_id=&year=&term=&page=&limit=
export const listSittings = async (req, res) => {
  const { page, limit } = pageParams(req.query, { defaultLimit: 50, maxLimit: 200 });
  const { sittings, total } = await LiteracyAssessment.listFor(req.user, {
    classId: req.query.class_id,
    learnerId: req.query.learner_id,
    year: req.query.year ? Number(req.query.year) : undefined,
    term: req.query.term ? Number(req.query.term) : undefined,
    page,
    limit,
  });
  ok(res, { assessments: sittings, pagination: pagination(page, limit, total) });
};

// GET /api/school-admin/literacy/assessments/:literacyAssessmentId
export const getSitting = async (req, res) => {
  const sitting = await LiteracyAssessment.findFor(req.user, req.params.literacyAssessmentId);
  if (!sitting) throw notFound('Result not found');
  ok(res, { assessment: sitting });
};
