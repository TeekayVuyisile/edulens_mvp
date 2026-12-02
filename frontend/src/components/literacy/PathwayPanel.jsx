import { useId, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuCheck, LuPlus, LuRefreshCw, LuRoute, LuSkipForward, LuStickyNote, LuUndo2 } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { formatDate } from '../../lib/format';
import { activityMeta, STEP_REASONS, SUBTASK_KEYS, SUBTASKS } from '../../lib/literacy';
import { gameForSkill, GAME_LABELS } from '../../lib/phonics';
import { newDeviceId } from '../../lib/messaging';
import '../../styles/literacy.css';
import ConfirmDialog from '../ui/ConfirmDialog';
import EmptyState from '../ui/EmptyState';
import FormAlert from '../ui/FormAlert';

const STATUS_LABEL = { done: 'Done', skipped: 'Skipped' };

/** An activity's title, linking to its page for teachers (who have the activity library). */
const ActivityTitle = ({ step, role }) =>
  role === 'teacher' ? (
    <Link to={`/teacher/activities/${step.activity_id}`} className="el-cell-primary">
      {step.title}
    </Link>
  ) : (
    <span className="el-cell-primary">{step.title}</span>
  );

/** The planned steps, as a numbered list (preview before starting, or of a re-plan). */
const PlanList = ({ steps, role }) => (
  <ol className="el-pathway el-pathway--plan">
    {steps.map((s) => (
      <li key={s.activity_id} className="el-pathway__step">
        <div className="min-w-0">
          <ActivityTitle step={s} role={role} />
          <div className="el-cell-secondary">{activityMeta(s)}</div>
        </div>
      </li>
    ))}
  </ol>
);

/** Adds or edits a step's note. */
const NoteModal = ({ step, onClose, onSave }) => {
  const titleId = useId();
  const [note, setNote] = useState(step.note ?? '');
  const save = useMutation();
  const submit = async (e) => {
    e.preventDefault();
    const result = await onSave(save, { note: note.trim() || null });
    if (result.ok) onClose();
  };
  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered>
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            Note: {step.title}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{save.error}</FormAlert>
          <Form.Group controlId="step-note">
            <Form.Label>How did it go?</Form.Label>
            <Form.Control as="textarea" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
            <Form.Text className="text-body-secondary">For the school’s teachers only; parents don’t see notes.</Form.Text>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={save.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Save note
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

/** Picks an activity from the library to add to the pathway. */
const AddActivityModal = ({ pathway, grade, onClose, onAdded }) => {
  const titleId = useId();
  const [skill, setSkill] = useState('');
  const { data } = useApi('/api/teacher/activities', { grade, skill: skill || undefined });
  const add = useMutation();
  const onPathway = new Set(pathway.steps.map((s) => s.activity_id));
  const choose = async (activity) => {
    const result = await add.run('post', `/api/teacher/pathways/${pathway.pathway_id}/steps`, { activity_id: activity.activity_id });
    if (result.ok) onAdded(result);
  };
  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered size="lg">
      <Modal.Header closeButton>
        <Modal.Title id={titleId} as="h2" className="h5 mb-0">
          Add an activity
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <FormAlert variant="danger">{add.error}</FormAlert>
        <Form.Group controlId="add-activity-skill" className="mb-3">
          <Form.Label>Skill</Form.Label>
          <Form.Select value={skill} onChange={(e) => setSkill(e.target.value)}>
            <option value="">All skills</option>
            {SUBTASK_KEYS.map((key) => (
              <option key={key} value={key}>
                {SUBTASKS[key].label}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
        {!data ? (
          <p className="text-body-secondary mb-0">Loading activities…</p>
        ) : data.activities.length === 0 ? (
          <p className="text-body-secondary mb-0">No activities for this grade and skill yet.</p>
        ) : (
          <ul className="el-pathway">
            {data.activities.map((a) => (
              <li key={a.activity_id} className="el-pathway__step">
                <div className="min-w-0">
                  <div className="el-cell-primary">{a.title}</div>
                  <div className="el-cell-secondary">{activityMeta(a)}</div>
                  <div className="small">{a.summary}</div>
                </div>
                {onPathway.has(a.activity_id) ? (
                  <span className="el-cell-secondary text-nowrap">On the pathway</span>
                ) : (
                  <Button size="sm" variant="outline-primary" onClick={() => choose(a)} disabled={add.pending} aria-label={`Add ${a.title}`}>
                    Add
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal.Body>
    </Modal>
  );
};

/**
 * A learner's learning pathway: activities aimed at the reading skills they find hardest,
 * planned from their reading profile. Teachers start it, mark activities done or skipped,
 * add notes and activities, and update it after a newer assessment; school admins
 * (`role="school-admin"`) and past classes see it read only.
 */
const PathwayPanel = ({ learner, role = 'teacher' }) => {
  const url = `/api/${role}/learners/${learner.learner_id}/pathway`;
  const { data, error, reload } = useApi(url);
  const mutate = useMutation();
  // null | { type: 'start' | 'replan' | 'close' | 'add' } | { type: 'note', step }
  const [dialog, setDialog] = useState(null);
  const [deviceId] = useState(newDeviceId);
  const canEdit = role === 'teacher' && Boolean(learner.class_is_active);
  const close = () => setDialog(null);
  const finish = (result) => {
    if (result.ok) {
      toast.success(result.message);
      reload();
    }
    return result;
  };

  const pathway = data?.pathway;
  const plan = data?.plan;
  const finished = pathway ? pathway.steps.filter((s) => s.status !== 'todo').length : 0;

  const setStep = (step, body, mutation = mutate) =>
    mutation.run('put', `/api/teacher/pathways/${pathway.pathway_id}/steps/${step.step_id}`, body).then((result) => {
      if (result.ok) reload();
      else toast.error(result.message);
      return result;
    });

  let body;
  if (error && !data) {
    body = (
      <EmptyState compact icon={LuRoute} title="Couldn’t load the pathway" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  } else if (!data) {
    body = <p className="el-panel__body text-body-secondary mb-0">Loading…</p>;
  } else if (!pathway) {
    body =
      plan?.steps.length > 0 ? (
        <>
          <div className="el-reading-summary">
            <p className="mb-0">
              Suggested from the latest reading results:{' '}
              <strong>{plan.skills.map((s) => SUBTASKS[s.skill].label.toLowerCase()).join(', ')}</strong>.
            </p>
            {canEdit && (
              <Button size="sm" onClick={() => setDialog({ type: 'start' })}>
                Start this pathway
              </Button>
            )}
          </div>
          <PlanList steps={plan.steps} role={role} />
        </>
      ) : (
        <EmptyState compact icon={LuRoute} title="No pathway yet">
          {role === 'teacher'
            ? 'Once the learner’s reading has been assessed, Edulens suggests activities for the skills they find hardest.'
            : 'The learner’s teachers haven’t started a pathway.'}
        </EmptyState>
      );
  } else {
    body = (
      <>
        <div className="el-reading-summary">
          <div className="el-pathway__progress">
            <span>
              <strong className="tabular-nums">
                {finished} of {pathway.steps.length}
              </strong>{' '}
              activities done or skipped
            </span>
            <progress max={pathway.steps.length || 1} value={finished} aria-label="Pathway progress">
              {finished} of {pathway.steps.length}
            </progress>
          </div>
          {canEdit && (
            <div className="d-flex flex-wrap gap-2">
              <Button size="sm" variant="outline-primary" onClick={() => setDialog({ type: 'add' })} className="d-inline-flex align-items-center gap-1">
                <LuPlus aria-hidden="true" /> Add activity
              </Button>
              <Button size="sm" variant="light" onClick={() => setDialog({ type: 'close' })}>
                Close pathway
              </Button>
            </div>
          )}
        </div>
        {data.stale && canEdit && (
          <div className="el-reading-note el-pathway__stale" role="status">
            <LuRefreshCw aria-hidden="true" />
            <span>
              There are newer reading results than this pathway was planned from.{' '}
              <Button variant="link" className="p-0 align-baseline" onClick={() => setDialog({ type: 'replan' })}>
                Update the pathway
              </Button>
            </span>
          </div>
        )}
        {pathway.steps.length === 0 ? (
          <p className="el-panel__body text-body-secondary mb-0">No activities left: every skill is on track. Add one, or close the pathway.</p>
        ) : (
          <ol className="el-pathway">
            {pathway.steps.map((s) => (
              <li key={s.step_id} className={`el-pathway__step is-${s.status}`}>
                <div className="min-w-0">
                  <ActivityTitle step={s} role={role} />
                  <div className="el-cell-secondary">
                    {activityMeta(s)}
                    {/* The stage already says "Stretch". */}
                    {s.reason !== 'stretch' && ` · ${STEP_REASONS[s.reason]}`}
                  </div>
                  {role === 'teacher' && learner.current_class_id && (
                    <Link to={`/teacher/worksheets/sets/new?class=${learner.current_class_id}&skill=${s.skill}&grade=${learner.grade_level}`}>
                      Make a worksheet for this skill
                    </Link>
                  )}
                  {role === 'teacher' && s.status === 'todo' && (
                    <Link to={`/teacher/learners/${learner.learner_id}/games?skill=${s.skill}`}>
                      Play {GAME_LABELS[gameForSkill(null, s.skill)]}
                    </Link>
                  )}
                  {s.status !== 'todo' && (
                    <div className="el-cell-secondary">
                      {STATUS_LABEL[s.status]} {formatDate(s.completed_at)}
                    </div>
                  )}
                  {s.note && <p className="el-pathway__note">{s.note}</p>}
                </div>
                {canEdit && (
                  <div className="el-pathway__actions">
                    {s.status === 'todo' ? (
                      <>
                        <Button size="sm" onClick={() => setStep(s, { status: 'done' })} disabled={mutate.pending} aria-label={`Mark ${s.title} done`} className="d-inline-flex align-items-center gap-1">
                          <LuCheck aria-hidden="true" /> Done
                        </Button>
                        <Button size="sm" variant="light" onClick={() => setStep(s, { status: 'skipped' })} disabled={mutate.pending} aria-label={`Skip ${s.title}`}>
                          <LuSkipForward aria-hidden="true" />
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="light" onClick={() => setStep(s, { status: 'todo' })} disabled={mutate.pending} aria-label={`Undo ${s.title}`}>
                        <LuUndo2 aria-hidden="true" />
                      </Button>
                    )}
                    <Button size="sm" variant="light" onClick={() => setDialog({ type: 'note', step: s })} aria-label={`${s.note ? 'Edit the note on' : 'Add a note to'} ${s.title}`}>
                      <LuStickyNote aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </>
    );
  }

  return (
    <section className="el-panel" aria-labelledby="pathway-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="pathway-heading" className="el-panel__title">
            Learning pathway
          </h2>
          <p className="el-panel__subtitle">Activities for the reading skills {learner.first_name} finds hardest, easiest first.</p>
        </div>
      </div>
      {body}

      <ConfirmDialog
        show={dialog?.type === 'start'}
        title={`Start ${learner.first_name}’s pathway?`}
        confirmLabel="Start pathway"
        variant="primary"
        onConfirm={async () => finish(await mutate.run('post', url, { id: deviceId }))}
        onClose={close}
      >
        {plan?.steps.length} activities, in the order shown. You can mark each one done or skipped, add notes and add other
        activities.
      </ConfirmDialog>
      <ConfirmDialog
        show={dialog?.type === 'replan'}
        title="Update the pathway?"
        confirmLabel="Update pathway"
        variant="primary"
        onConfirm={async () => finish(await mutate.run('post', `/api/teacher/pathways/${pathway?.pathway_id}/replan`))}
        onClose={close}
      >
        <p>Activities already done or skipped stay. The rest are planned again from the newest reading results:</p>
        {plan?.steps.length ? <PlanList steps={plan.steps} role={role} /> : <p className="mb-0">Every skill is now on track, so no new activities are needed.</p>}
      </ConfirmDialog>
      <ConfirmDialog
        show={dialog?.type === 'close'}
        title="Close this pathway?"
        confirmLabel="Close pathway"
        onConfirm={async () => finish(await mutate.run('post', `/api/teacher/pathways/${pathway?.pathway_id}/close`))}
        onClose={close}
      >
        It stays in {learner.first_name}’s record. You can then start a new one from the latest reading results.
      </ConfirmDialog>
      {dialog?.type === 'note' && (
        <NoteModal step={dialog.step} onClose={close} onSave={(mutation, body) => setStep(dialog.step, body, mutation)} />
      )}
      {dialog?.type === 'add' && (
        <AddActivityModal
          pathway={pathway}
          grade={learner.grade_level}
          onClose={close}
          onAdded={(result) => {
            finish(result);
            close();
          }}
        />
      )}
    </section>
  );
};

export default PathwayPanel;
