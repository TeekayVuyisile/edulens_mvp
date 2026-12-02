import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuBookOpenCheck, LuPrinter, LuSkipForward } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel } from '../../../lib/format';
import { formatScore, previewScore, SUBTASK_KEYS, SUBTASKS } from '../../../lib/literacy';
import { newDeviceId } from '../../../lib/messaging';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import FormAlert from '../../../components/ui/FormAlert';
import TimedTask from '../../../components/literacy/TimedTask';
import AnswerTask from '../../../components/literacy/AnswerTask';
import '../../../styles/literacy.css';

// A sitting in progress is kept on this device (finished tasks only), so a reload or a
// closed tab doesn't lose a learner's work. It is removed once saved or discarded.
const storageKey = (learnerId) => `edulens:literacy-sitting:${learnerId}`;
const loadSaved = (learnerId) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(learnerId)));
    return saved?.id ? saved : null;
  } catch {
    return null;
  }
};
const store = (learnerId, sitting) => {
  try {
    if (sitting) localStorage.setItem(storageKey(learnerId), JSON.stringify(sitting));
    else localStorage.removeItem(storageKey(learnerId));
  } catch {
    // Storage can be unavailable (private browsing); the sitting still works, it just isn't kept.
  }
};

/** The form that suits the learner's class: same grade and language of teaching, else same grade. */
const suggestedForm = (forms, learner) =>
  forms.find((f) => f.grade_level === learner.grade_level && f.language === (learner.language_of_teaching ?? 'English')) ??
  forms.find((f) => f.grade_level === learner.grade_level) ??
  forms[0];

const Setup = ({ learner, forms, form, formId, setFormId, chosen, setChosen, onStart }) => {
  const toggle = (key, on) => {
    let next = on ? [...chosen, key] : chosen.filter((k) => k !== key);
    // Reading comprehension is about the oral reading story, so it needs it.
    if (key === 'oral_reading' && !on) next = next.filter((k) => k !== 'reading_comprehension');
    if (key === 'reading_comprehension' && on && !next.includes('oral_reading')) next.push('oral_reading');
    setChosen(SUBTASK_KEYS.filter((k) => next.includes(k)));
  };
  const available = form?.subtasks.map((s) => s.subtask) ?? [];

  return (
    <section className="el-panel" aria-labelledby="setup-title">
      <div className="el-panel__header">
        <h2 id="setup-title" className="el-panel__title">
          Before you start
        </h2>
      </div>
      <div className="el-panel__body d-grid gap-4">
        <Form.Group controlId="assess-form">
          <Form.Label>Form</Form.Label>
          <Form.Select value={formId ?? ''} onChange={(e) => setFormId(e.target.value)}>
            {forms.map((f) => (
              <option key={f.form_id} value={f.form_id}>
                {f.title}
              </option>
            ))}
          </Form.Select>
          {form && form.grade_level !== learner.grade_level && (
            <Form.Text className="d-block">
              This form is for {gradeLabel(form.grade_level)}; {learner.first_name} is in {gradeLabel(learner.grade_level)}. That’s fine
              for a learner reading above or below their grade.
            </Form.Text>
          )}
        </Form.Group>

        {form ? (
          <fieldset>
            <legend className="form-label fs-6">Which tasks?</legend>
            <div className="el-task-choices">
              {available.map((key) => (
                <Form.Check
                  key={key}
                  id={`task-${key}`}
                  checked={chosen.includes(key)}
                  onChange={(e) => toggle(key, e.target.checked)}
                  label={
                    <>
                      <span className="fw-semibold">{SUBTASKS[key].label}</span>
                      <span className="d-block small text-body-secondary">{SUBTASKS[key].description}</span>
                    </>
                  }
                />
              ))}
            </div>
          </fieldset>
        ) : (
          <div className="text-body-secondary">
            <Spinner size="sm" className="me-2" aria-hidden="true" />
            Loading the form…
          </div>
        )}

        <div className="el-callout">
          <LuPrinter className="el-callout__icon" aria-hidden="true" />
          <div className="el-callout__text">
            <h3 className="el-callout__title">The learner reads from a printed sheet</h3>
            <p className="mb-0 small">
              Give them the sheet and keep this screen for yourself. Sit side by side in a quiet place.{' '}
              {formId && (
                <Link to={`/teacher/literacy/forms/${formId}/sheet`} target="_blank" rel="noopener">
                  Print the learner’s sheet (opens in a new tab)
                </Link>
              )}
            </p>
          </div>
        </div>

        <div>
          <Button size="lg" onClick={onStart} disabled={!form || chosen.length === 0}>
            Start the assessment
          </Button>
        </div>
      </div>
    </section>
  );
};

const Assess = () => {
  const { learnerId } = useParams();
  const navigate = useNavigate();
  const learnerQuery = useApi(`/api/teacher/learners/${learnerId}`);
  const formsQuery = useApi('/api/teacher/literacy/forms');
  const learner = learnerQuery.data?.learner;
  const forms = useMemo(() => formsQuery.data?.forms ?? [], [formsQuery.data]);
  useDocumentTitle(learner ? `Reading assessment · ${learner.first_name} ${learner.last_name}` : 'Reading assessment');

  const [sitting, setSitting] = useState(() => loadSaved(learnerId));
  const [pickedFormId, setPickedFormId] = useState(sitting?.formId ?? null);
  // null = every task the form has (the default until the teacher changes it).
  const [pickedTasks, setPickedTasks] = useState(sitting?.subtasks ?? null);
  const [attempt, setAttempt] = useState(0);
  const [notes, setNotes] = useState(sitting?.notes ?? '');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [resumed] = useState(() => Boolean(sitting));
  const [problem, setProblem] = useState(null);
  const [held, setHeld] = useState(false);
  const save = useMutation();

  // The form that suits the learner's class, until the teacher picks another.
  const formId = sitting?.formId ?? pickedFormId ?? (learner && forms.length ? suggestedForm(forms, learner).form_id : null);
  const formQuery = useApi(formId ? `/api/teacher/literacy/forms/${formId}` : null);
  const form = formQuery.data?.form?.form_id === formId ? formQuery.data.form : null;
  const chosen = pickedTasks ?? form?.subtasks.map((s) => s.subtask) ?? [];
  const setFormId = (id) => {
    setPickedFormId(id);
    setPickedTasks(null);
  };

  const update = (next) => {
    setSitting(next);
    store(learnerId, next);
  };

  // Warn before closing the tab in the middle of a task.
  useEffect(() => {
    if (!sitting) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [sitting]);

  if ((learnerQuery.loading && !learner) || (formsQuery.loading && !formsQuery.data)) {
    return <FullPageLoader label="Getting ready…" />;
  }
  if (learnerQuery.error || formsQuery.error) {
    return (
      <EmptyState icon={LuBookOpenCheck} title="Couldn’t start the assessment" action={<Button onClick={learnerQuery.reload}>Try again</Button>}>
        {learnerQuery.error || formsQuery.error}
      </EmptyState>
    );
  }
  if (!learner.class_is_active) {
    return (
      <EmptyState icon={LuBookOpenCheck} title={`${learner.first_name} isn’t in an active class`}>
        Reading assessments are recorded against the learner’s current class.
      </EmptyState>
    );
  }
  if (forms.length === 0) {
    return (
      <EmptyState icon={LuBookOpenCheck} title="No reading forms yet">
        Ask the platform administrator to publish a reading assessment form.
      </EmptyState>
    );
  }

  const name = `${learner.first_name} ${learner.last_name}`;
  const step = sitting?.step ?? 'setup';
  const tasks = sitting?.subtasks ?? [];
  const content = (key) => form?.subtasks.find((s) => s.subtask === key);
  const oral = sitting?.results.oral_reading;
  const reachedWords = oral ? (oral.discontinued ? 0 : oral.last_attempted + 1) : 0;

  const start = () => {
    update({ id: newDeviceId(), learnerId, formId, subtasks: chosen, startedAt: new Date().toISOString(), step: 0, results: {}, notes: '' });
  };
  const next = (index) => (index + 1 < tasks.length ? index + 1 : 'review');
  const finishTask = (index, result) => {
    update({ ...sitting, results: { ...sitting.results, [tasks[index]]: result }, step: next(index) });
    setAttempt((a) => a + 1);
    window.scrollTo?.(0, 0);
  };
  const skipTask = (index) => {
    const key = tasks[index];
    // Without the story there are no comprehension questions to ask.
    const dropped = key === 'oral_reading' ? [key, 'reading_comprehension'] : [key];
    const remaining = tasks.filter((k) => !dropped.includes(k));
    const results = Object.fromEntries(Object.entries(sitting.results).filter(([k]) => !dropped.includes(k)));
    const position = remaining.findIndex((k) => !results[k]);
    update({ ...sitting, subtasks: remaining, results, step: position === -1 ? 'review' : position });
    setAttempt((a) => a + 1);
  };
  const discard = () => {
    store(learnerId, null);
    setSitting(null);
    setPickedTasks(null);
    setNotes('');
    return { ok: true };
  };

  const submit = async () => {
    setProblem(null);
    const result = await save.run('post', '/api/teacher/literacy/assessments', {
      id: sitting.id,
      learner_id: learnerId,
      form_id: sitting.formId,
      recorded_at: sitting.startedAt,
      notes: notes.trim() || null,
      results: tasks.filter((k) => sitting.results[k]).map((k) => sitting.results[k]),
    });
    if (!result.ok) {
      // Explain what the server found (e.g. a mark it couldn't accept), not just "fix the fields".
      const details = result.response?.errors?.map((e) => e.msg).join(' ');
      setProblem(details ? `${result.response.message}: ${details}` : result.message);
    }
    if (result.ok && result.data?.queued) {
      store(learnerId, null);
      setHeld(true);
      return;
    }
    if (result.ok) {
      store(learnerId, null);
      toast.success(result.message);
      navigate(`/teacher/literacy/results/${result.data.assessment.literacy_assessment_id}`, { replace: true });
    }
  };

  const currentKey = typeof step === 'number' ? tasks[step] : null;
  const current = currentKey && content(currentKey);

  return (
    <>
      <PageHeader
        back={{ to: `/teacher/learners/${learnerId}`, label: name }}
        eyebrow={[learner.class_name, gradeLabel(learner.grade_level), form?.title].filter(Boolean).join(' · ')}
        title={`Reading assessment: ${learner.first_name}`}
        actions={
          sitting && (
            <Button variant="outline-danger" onClick={() => setConfirmDiscard(true)}>
              Discard
            </Button>
          )
        }
      />

      {resumed && sitting && step !== 'setup' && (
        <Alert variant="info" className="mb-3">
          Carrying on from where you stopped. Finished tasks were kept; a task that was in progress starts again.
        </Alert>
      )}

      {!sitting && (
        <Setup
          learner={learner}
          forms={forms}
          form={form}
          formId={formId}
          setFormId={setFormId}
          chosen={chosen}
          setChosen={setPickedTasks}
          onStart={start}
        />
      )}

      {sitting && !form && <FullPageLoader label="Loading the form…" />}

      {form && typeof step === 'number' && current && (
        <section className="el-panel" aria-labelledby="task-title">
          <div className="el-panel__header">
            <div className="min-w-0">
              <p className="el-task-progress mb-1">
                Task {step + 1} of {tasks.length}
              </p>
              <h2 id="task-title" className="el-panel__title h4">
                {SUBTASKS[currentKey].label}
              </h2>
            </div>
            <Button variant="outline-secondary" size="sm" onClick={() => skipTask(step)} className="d-inline-flex align-items-center gap-1">
              <LuSkipForward aria-hidden="true" /> Skip this task
            </Button>
          </div>
          <div className="el-panel__body d-grid gap-3">
            {current.instructions && (
              <details className="el-say" open>
                <summary>What to say</summary>
                <p className="mb-0">{current.instructions}</p>
              </details>
            )}
            {['grid', 'passage'].includes(SUBTASKS[currentKey].kind) ? (
              <TimedTask key={`${currentKey}-${attempt}`} content={current} onDone={(r) => finishTask(step, r)} />
            ) : (
              <AnswerTask key={`${currentKey}-${attempt}`} content={current} reachedWords={reachedWords} onDone={(r) => finishTask(step, r)} />
            )}
          </div>
        </section>
      )}

      {held && (
        <section className="el-panel" aria-labelledby="held-title">
          <div className="el-panel__header">
            <h2 id="held-title" className="el-panel__title">
              Saved on this device
            </h2>
          </div>
          <div className="el-panel__body">
            <p>
              {learner.first_name}’s results will be sent to the school when this device is back online. Saving them again
              won’t record them twice.
            </p>
            {learner.current_class_id && (
              <Link to={`/teacher/classes/${learner.current_class_id}`} className="btn btn-primary">
                Back to the class
              </Link>
            )}
          </div>
        </section>
      )}

      {form && step === 'review' && !held && (
        <section className="el-panel" aria-labelledby="review-title">
          <div className="el-panel__header">
            <h2 id="review-title" className="el-panel__title">
              Check and save
            </h2>
          </div>
          <div className="el-panel__body d-grid gap-3">
            <FormAlert variant="danger">{problem}</FormAlert>
            {tasks.length === 0 ? (
              <p className="mb-0">Every task was skipped, so there is nothing to save. Discard this assessment or start again.</p>
            ) : (
              <ul className="el-review-list">
                {tasks.map((key) => {
                  const r = sitting.results[key];
                  const preview = previewScore(content(key), r);
                  return (
                    <li key={key}>
                      <span className="fw-semibold">{SUBTASKS[key].label}</span>
                      <span>
                        <strong>{formatScore(key, preview.score)}</strong>
                        <span className="text-body-secondary">
                          {' '}
                          · {preview.correct} of {preview.attempted} correct{r.discontinued ? ' · stopped early' : ''}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <Form.Group controlId="assess-notes">
              <Form.Label>
                Notes <span className="text-body-secondary fw-normal">(optional)</span>
              </Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  store(learnerId, { ...sitting, notes: e.target.value });
                }}
                placeholder="e.g. Tracks the words with a finger"
              />
              <Form.Text>Other staff who teach {learner.first_name} can read these notes.</Form.Text>
            </Form.Group>
            <div>
              <Button size="lg" onClick={submit} disabled={save.pending || tasks.length === 0}>
                {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
                Save the results
              </Button>
              {problem && (
                <p className="small text-body-secondary mt-2 mb-0">
                  Nothing is lost: the results stay on this device. Saving again won’t record them twice.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      <ConfirmDialog
        show={confirmDiscard}
        title="Discard this assessment?"
        confirmLabel="Discard"
        onConfirm={discard}
        onClose={() => setConfirmDiscard(false)}
      >
        The marks recorded so far for {learner.first_name} will be deleted from this device. Nothing has been saved yet.
      </ConfirmDialog>
    </>
  );
};

export default Assess;
