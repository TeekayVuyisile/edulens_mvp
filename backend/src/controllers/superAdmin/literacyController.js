import { LiteracyBenchmark, LiteracyForm } from '../../models/Literacy.js';
import { withTransaction } from '../../db/transaction.js';
import { cleanSubtaskContent, passageWords, publishProblems, SUBTASKS } from '../../services/literacy/subtasks.js';
import { badRequest, conflict, notFound, onDuplicate } from '../../utils/httpError.js';
import { created, ok } from '../../utils/respond.js';

// The super admin manages the literacy forms every school uses, and the benchmarks
// results are compared with. A published form is locked because results point at
// its items; copy it to make a new version.

const DUPLICATE_TITLE = 'There is already a form with this title for that language and grade';

const findFormOr404 = async (formId) => {
  const form = await LiteracyForm.find(formId);
  if (!form) throw notFound('Form not found');
  return form;
};

const requireDraft = (form) => {
  if (form.status !== 'draft') throw badRequest('Published forms can’t be changed. Make a copy to change it.');
  return form;
};

// GET /api/super-admin/literacy/forms?language=&grade=&status=
export const listForms = async (req, res) => {
  const forms = await LiteracyForm.list({ language: req.query.language, grade: req.query.grade, status: req.query.status });
  ok(res, { forms });
};

// POST /api/super-admin/literacy/forms { language, grade_level, title, source?, licence? }
export const createForm = async (req, res) => {
  const formId = await onDuplicate(LiteracyForm.create(req.body, req.user.userId), DUPLICATE_TITLE);
  created(res, { form: await LiteracyForm.find(formId) }, 'Form created. Add its subtasks, then publish it.');
};

// GET /api/super-admin/literacy/forms/:formId
export const getForm = async (req, res) => {
  ok(res, { form: await findFormOr404(req.params.formId) });
};

// PUT /api/super-admin/literacy/forms/:formId (drafts only)
export const updateForm = async (req, res) => {
  requireDraft(await findFormOr404(req.params.formId));
  await onDuplicate(LiteracyForm.update(req.params.formId, req.body), DUPLICATE_TITLE);
  ok(res, { form: await LiteracyForm.find(req.params.formId) }, 'Form updated');
};

// PUT /api/super-admin/literacy/forms/:formId/subtasks/:subtask (drafts only)
export const putSubtask = async (req, res) => {
  const { subtask } = req.params;
  const form = requireDraft(await findFormOr404(req.params.formId));
  const current = (key) => form.subtasks.find((s) => s.subtask === key);

  const oralPassage = subtask === 'oral_reading' ? req.body.passage : current('oral_reading')?.passage;
  const content = cleanSubtaskContent(subtask, req.body, { oralPassage });

  // A shorter passage mustn't leave comprehension questions pointing past its end.
  const questions = current('reading_comprehension')?.questions ?? [];
  if (subtask === 'oral_reading' && questions.some((q) => q.after_word > passageWords(content.passage).length)) {
    throw badRequest('Some reading comprehension questions are about words past the end of this passage. Change those questions first.', {
      errors: [{ path: 'passage', msg: 'This passage is shorter than the reading comprehension questions need' }],
    });
  }

  await LiteracyForm.setSubtask(form.form_id, subtask, content);
  ok(res, { form: await LiteracyForm.find(form.form_id) }, `${SUBTASKS[subtask].label} saved`);
};

// DELETE /api/super-admin/literacy/forms/:formId/subtasks/:subtask (drafts only)
export const deleteSubtask = async (req, res) => {
  const { subtask } = req.params;
  const form = requireDraft(await findFormOr404(req.params.formId));
  if (subtask === 'oral_reading' && form.subtasks.some((s) => s.subtask === 'reading_comprehension')) {
    throw badRequest('Remove reading comprehension first; its questions are about this passage.');
  }
  if (!(await LiteracyForm.removeSubtask(form.form_id, subtask))) throw notFound('This form doesn’t have that subtask');
  ok(res, { form: await LiteracyForm.find(form.form_id) }, `${SUBTASKS[subtask].label} removed`);
};

const TRANSITIONS = {
  published: { from: ['draft', 'archived'], message: 'Published. Teachers can now use this form.' },
  archived: { from: ['published'], message: 'Archived. Teachers no longer see it; its results are kept.' },
};

// PATCH /api/super-admin/literacy/forms/:formId/status { status: 'published' | 'archived' }
export const setStatus = async (req, res) => {
  const { status } = req.body;
  const form = await findFormOr404(req.params.formId);
  if (!TRANSITIONS[status].from.includes(form.status)) {
    throw badRequest(status === 'archived' ? 'Only published forms can be archived' : 'This form is already published');
  }
  if (status === 'published') {
    const problems = publishProblems(form.subtasks);
    if (problems.length) throw badRequest(`This form isn’t ready: ${problems.join('; ')}.`);
  }
  await LiteracyForm.setStatus(form.form_id, status);
  ok(res, { form: await LiteracyForm.find(form.form_id) }, TRANSITIONS[status].message);
};

// POST /api/super-admin/literacy/forms/:formId/copy
export const copyForm = async (req, res) => {
  const form = await findFormOr404(req.params.formId);
  const formId = await withTransaction((client) => LiteracyForm.copy(form, req.user.userId, client));
  created(res, { form: await LiteracyForm.find(formId) }, 'Copied as a draft');
};

// DELETE /api/super-admin/literacy/forms/:formId (only if no results use it)
export const deleteForm = async (req, res) => {
  const form = await findFormOr404(req.params.formId);
  if (form.result_count > 0) {
    throw conflict('Learners’ results use this form, so it can’t be deleted. Archive it instead.');
  }
  await LiteracyForm.remove(form.form_id);
  ok(res, undefined, 'Form deleted');
};

// ---- Benchmarks -------------------------------------------------------------------

// GET /api/super-admin/literacy/benchmarks?language=&grade=
export const listBenchmarks = async (req, res) => {
  ok(res, { benchmarks: await LiteracyBenchmark.list({ language: req.query.language, grade: req.query.grade }) });
};

// PUT /api/super-admin/literacy/benchmarks { language, grade_level, subtask, term, on_track, at_risk, is_provisional, source? }
export const putBenchmark = async (req, res) => {
  if (req.body.at_risk > req.body.on_track) {
    throw badRequest('“At risk” must not be higher than “on track”', {
      errors: [{ path: 'at_risk', msg: 'Must be at most the on-track value' }],
    });
  }
  const benchmarkId = await LiteracyBenchmark.upsert(req.body, req.user.userId);
  const benchmark = (await LiteracyBenchmark.list({ language: req.body.language, grade: req.body.grade_level }))
    .find((b) => b.benchmark_id === benchmarkId);
  ok(res, { benchmark }, 'Benchmark saved');
};

// DELETE /api/super-admin/literacy/benchmarks/:benchmarkId
export const deleteBenchmark = async (req, res) => {
  if (!(await LiteracyBenchmark.remove(req.params.benchmarkId))) throw notFound('Benchmark not found');
  ok(res, undefined, 'Benchmark removed');
};
