import Guardian from '../../models/Guardian.js';
import Learner from '../../models/Learner.js';
import { LiteracyAssessment } from '../../models/Literacy.js';
import { LearningPathway } from '../../models/Pathway.js';
import { parentView } from '../../services/literacy/profile.js';
import { notFound } from '../../utils/httpError.js';
import { ok } from '../../utils/respond.js';

// The parent portal is read-only and shows only the parent's own children.
// Internal school notes (learning support, medical) are not shown here, and reading
// results are shown the parent's way (services/literacy/profile.js parentView).

// GET /api/parent/children
export const listChildren = async (req, res) => {
  ok(res, { children: await Guardian.children(req.user.userId) });
};

// GET /api/parent/children/:learnerId — progress: averages per subject, every mark with the
// teacher's comment, the latest reading scores, and reading ideas to try at home (from the
// next activities on the child's learning pathway: the tip only, never why it was chosen)
export const getChild = async (req, res) => {
  const child = (await Guardian.children(req.user.userId)).find((c) => c.learner_id === req.params.learnerId);
  if (!child) throw notFound('Child not found');
  const [subjects, marks, [profile], pathway] = await Promise.all([
    Learner.performanceBySubject(child.learner_id),
    Learner.marks(child.learner_id),
    LiteracyAssessment.profiles([child.learner_id]),
    child.class_id ? LearningPathway.openFor(child.learner_id, child.class_id) : null,
  ]);
  const atHome = (pathway?.steps ?? [])
    .filter((s) => s.status === 'todo' && s.home_tip)
    .slice(0, 2)
    .map((s) => ({ skill: s.skill, tip: s.home_tip }));
  ok(res, { child, subjects, marks, reading: { ...parentView(profile), at_home: atHome } });
};
