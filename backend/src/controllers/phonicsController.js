import pool from '../config/database.js';
import Guardian from '../models/Guardian.js';
import Phonics from '../models/Phonics.js';
import { phonicsPack } from '../services/literacy/phonics.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { created, ok } from '../utils/respond.js';
import { findLearnerOr404 } from './schoolAdmin/scope.js';
import { findLearnerForTeacher } from './teacher/scope.js';

const publicSession = (session) => ({
  session_id: session.session_id,
  game: session.game,
  level: session.level,
  played_on: session.played_on,
  correct: session.correct,
  played: session.played,
  recorded_at: session.recorded_at,
});

export const pack = (_req, res) => {
  ok(res, { pack: phonicsPack() });
};

const saveSession = async (req, res, learner, playedOn) => {
  const { id, game, correct, played, level = 1 } = req.body;
  if (correct > played) throw badRequest('The score can’t be higher than the number of turns.');
  const recordedAt = req.body.recorded_at ? new Date(req.body.recorded_at) : new Date();
  if (Number.isNaN(recordedAt.getTime()) || recordedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    throw badRequest('The time recorded is in the future; check the device’s clock');
  }

  const { session, created: isNew } = await Phonics.create({
    id,
    learnerId: learner.learner_id,
    schoolId: learner.school_id,
    game,
    level,
    playedOn,
    correct,
    played,
    recordedAt,
    authorId: req.user.userId,
  });
  if (!isNew) {
    const samePerson = session.author_id === req.user.userId && session.school_id === learner.school_id;
    if (!samePerson) throw notFound('Practice not found');
    return ok(res, { session: publicSession(session) }, 'Already saved');
  }
  return created(res, { session: publicSession(session) }, 'Practice saved');
};

/** Recent scores plus the stars worked out from them (for the play map and star jar). */
const practiceFor = async (learner, options = {}) => {
  const [practice, stars] = await Promise.all([
    Phonics.list(learner.learner_id, learner.school_id, options),
    Phonics.stars(learner.learner_id, learner.school_id, options),
  ]);
  return { practice, stars };
};

export const listForTeacher = async (req, res) => {
  const learner = await findLearnerForTeacher(req.params.learnerId, req.user);
  ok(res, await practiceFor(learner));
};

export const saveForTeacher = async (req, res) => {
  const learner = await findLearnerForTeacher(req.params.learnerId, req.user);
  return saveSession(req, res, learner, 'class');
};

export const listForSchool = async (req, res) => {
  const learner = await findLearnerOr404(req.params.learnerId, req.user.schoolId);
  ok(res, await practiceFor(learner));
};

const childOr404 = async (userId, learnerId) => {
  const child = (await Guardian.children(userId)).find((row) => row.learner_id === learnerId);
  if (!child) throw notFound('Child not found');
  const { rows } = await pool.query('SELECT school_id FROM learners WHERE learner_id = $1', [learnerId]);
  return { learner_id: child.learner_id, school_id: rows[0].school_id };
};

export const listForParent = async (req, res) => {
  const child = await childOr404(req.user.userId, req.params.learnerId);
  // Parents see home practice only, so their stars come from home games too.
  ok(res, await practiceFor(child, { playedOn: 'home' }));
};

export const saveForParent = async (req, res) => {
  const child = await childOr404(req.user.userId, req.params.learnerId);
  return saveSession(req, res, child, 'home');
};
