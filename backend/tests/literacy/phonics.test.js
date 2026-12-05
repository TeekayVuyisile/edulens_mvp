import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createSchool, createUser, linkGuardian } from '../helpers/factories.js';

const SESSION = 'e0a1f015-0000-4000-8000-000000000010';

describe('phonics games', () => {
  let school;
  let teacher;
  let parent;
  let otherParent;
  let learner;

  beforeEach(async () => {
    await resetDb();
    school = await createSchool();
    teacher = await createUser({ role: 'teacher', school_id: school.school_id });
    const klass = await createClass({ school_id: school.school_id, grade_level: '1' });
    await assignTeacher(teacher, klass);
    learner = await createLearner({ klass, first_name: 'Amahle' });
    parent = await createUser({ role: 'parent', school_id: null });
    otherParent = await createUser({ role: 'parent', school_id: null });
    await linkGuardian(parent, learner);
  });

  it('gives parents and teachers the same word list, with no learner names', async () => {
    const asParent = await request(app).get('/api/parent/phonics/pack').set(authHeader(parent));
    const asTeacher = await request(app).get('/api/teacher/phonics/pack').set(authHeader(teacher));

    expect(asParent.status).toBe(200);
    expect(asParent.body.data.pack.games.map((game) => game.key)).toEqual([
      'sound_match', 'first_sound', 'blend', 'word_builder',
    ]);
    expect(asTeacher.body.data.pack.words).toEqual(asParent.body.data.pack.words);
    expect(asParent.body.data.pack.levels).toEqual([1, 2, 3]);
    // Every sound in every word can be said aloud.
    const { words, spoken } = asParent.body.data.pack;
    expect(words.flatMap((w) => w.letters).filter((sound) => !spoken[sound])).toEqual([]);
    expect(words.filter((w) => w.kind === 'long').length).toBeGreaterThanOrEqual(12);
    expect(JSON.stringify(asParent.body)).not.toMatch(/Amahle/);
  });

  it('saves a short summary once, and a parent only sees home practice', async () => {
    const home = await request(app)
      .post(`/api/parent/children/${learner.learner_id}/phonics/sessions`)
      .set(authHeader(parent))
      .send({ id: SESSION, game: 'sound_match', correct: 4, played: 5, recorded_at: '2026-08-13T10:00:00+02:00' });
    const again = await request(app)
      .post(`/api/parent/children/${learner.learner_id}/phonics/sessions`)
      .set(authHeader(parent))
      .send({ id: SESSION, game: 'sound_match', correct: 1, played: 5 });
    const inClass = await request(app)
      .post(`/api/teacher/learners/${learner.learner_id}/phonics/sessions`)
      .set(authHeader(teacher))
      .send({ id: 'e0a1f015-0000-4000-8000-000000000011', game: 'blend', correct: 3, played: 5 });

    expect(home.status).toBe(201);
    expect(home.body.data.session).toMatchObject({ played_on: 'home', correct: 4, played: 5 });
    expect(again.status).toBe(200);
    expect(again.body.data.session.correct).toBe(4);

    const parentList = await request(app)
      .get(`/api/parent/children/${learner.learner_id}/phonics`)
      .set(authHeader(parent));
    expect(parentList.body.data.practice.map((row) => row.played_on)).toEqual(['home']);

    const teacherList = await request(app)
      .get(`/api/teacher/learners/${learner.learner_id}/phonics`)
      .set(authHeader(teacher));
    expect(teacherList.body.data.practice.map((row) => row.game).sort()).toEqual(['blend', 'sound_match']);

    // Stars come from the scores: one per first-time win, and the best rating per game.
    expect(parentList.body.data.stars).toEqual({ total: 4, games: 1, best: { sound_match: 2 }, levels: { sound_match: { 1: 2 } } });
    expect(teacherList.body.data.stars).toMatchObject({ total: 7, games: 2, best: { sound_match: 2, blend: 2 } });
    expect(inClass.status).toBe(201);
  });

  it('rates each game by its best score: 3 all first time, 2 for most, 1 for finishing', async () => {
    const play = (n, game, correct, level) => request(app)
      .post(`/api/teacher/learners/${learner.learner_id}/phonics/sessions`)
      .set(authHeader(teacher))
      .send({ id: `e0a1f015-0000-4000-8000-00000000002${n}`, game, correct, played: 5, level });
    await play(1, 'sound_match', 1);
    await play(2, 'sound_match', 5);
    await play(3, 'blend', 1);
    const levelTwo = await play(4, 'word_builder', 3, 2);
    await play(5, 'sound_match', 2, 3);

    expect(levelTwo.status).toBe(201);
    expect(levelTwo.body.data.session.level).toBe(2);
    const res = await request(app).get(`/api/teacher/learners/${learner.learner_id}/phonics`).set(authHeader(teacher));
    expect(res.body.data.stars).toEqual({
      total: 12,
      games: 5,
      best: { sound_match: 3, blend: 1, word_builder: 2 },
      // Games saved without a level are level 1.
      levels: { sound_match: { 1: 3, 3: 1 }, blend: { 1: 1 }, word_builder: { 2: 2 } },
    });
    expect(res.body.data.practice.find((row) => row.game === 'word_builder').level).toBe(2);

    const badLevel = await play(6, 'blend', 1, 4);
    expect(badLevel.status).toBe(400);
    expect(badLevel.body.errors[0].path).toBe('level');
  });

  it('hides another parent’s child and another school’s learner', async () => {
    const stranger = await request(app)
      .post(`/api/parent/children/${learner.learner_id}/phonics/sessions`)
      .set(authHeader(otherParent))
      .send({ id: SESSION, game: 'sound_match', correct: 1, played: 5 });
    const otherSchool = await createUser({ role: 'teacher', school_id: (await createSchool()).school_id });
    const otherTeacher = await request(app)
      .get(`/api/teacher/learners/${learner.learner_id}/phonics`)
      .set(authHeader(otherSchool));

    expect(stranger.status).toBe(404);
    expect(otherTeacher.status).toBe(404);
  });

  it('refuses a repeated id from someone else', async () => {
    await request(app)
      .post(`/api/parent/children/${learner.learner_id}/phonics/sessions`)
      .set(authHeader(parent))
      .send({ id: SESSION, game: 'sound_match', correct: 4, played: 5 });
    const stolen = await request(app)
      .post(`/api/teacher/learners/${learner.learner_id}/phonics/sessions`)
      .set(authHeader(teacher))
      .send({ id: SESSION, game: 'blend', correct: 1, played: 5 });

    expect(stolen.status).toBe(404);
  });
});
