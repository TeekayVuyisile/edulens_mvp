import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuBookOpenCheck, LuCheck, LuMinus, LuTrash2, LuX } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { useAuth } from '../../../contexts/useAuth';
import { formatDate, formatTime, gradeLabel } from '../../../lib/format';
import { formatScore, isTimed, itemsOf, SUBTASKS, unitLabel } from '../../../lib/literacy';
import PageHeader from '../../../components/ui/PageHeader';
import StatusBadge from '../../../components/ui/StatusBadge';
import EmptyState from '../../../components/ui/EmptyState';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import ItemGrid from '../../../components/literacy/ItemGrid';
import '../../../styles/literacy.css';

const MARK = {
  correct: { icon: LuCheck, label: 'Correct', tone: 'success' },
  incorrect: { icon: LuX, label: 'Wrong', tone: 'danger' },
  no_response: { icon: LuMinus, label: 'No answer', tone: 'neutral' },
};

/** One subtask's marks: the grid with mistakes crossed out, or each answer. */
const Marks = ({ result, content }) => {
  if (!content) return null;
  if (isTimed(result.subtask)) {
    return (
      <ItemGrid
        subtask={result.subtask}
        items={itemsOf(content)}
        incorrect={result.responses.incorrect}
        last={result.responses.last_attempted}
        mode="review"
      />
    );
  }
  const isSounds = SUBTASKS[result.subtask].kind === 'sounds';
  return (
    <ol className="el-marked-answers">
      {itemsOf(content).map((item, i) => {
        const answer = result.responses.answers[i];
        const mark = MARK[answer];
        return (
          <li key={i}>
            <span>{isSounds ? `${item.word} (${item.sound})` : item.prompt}</span>
            {mark ? (
              <span className={`el-status-badge el-tone--${mark.tone}`}>
                <mark.icon aria-hidden="true" /> {mark.label}
              </span>
            ) : (
              <span className="text-body-secondary small">Not asked</span>
            )}
          </li>
        );
      })}
    </ol>
  );
};

/** One sitting's results: teachers at /teacher/literacy/results/:id, school admins (read only) at /school-admin/…. */
const Result = () => {
  const { literacyAssessmentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const role = user?.role === 'school_admin' ? 'school-admin' : 'teacher';
  const { data, loading, error, reload } = useApi(`/api/${role}/literacy/assessments/${literacyAssessmentId}`);
  const sitting = data?.assessment;
  const formQuery = useApi(sitting ? `/api/${role}/literacy/forms/${sitting.form_id}` : null);
  const form = formQuery.data?.form;
  useDocumentTitle(sitting ? `Reading results · ${sitting.learner_first_name}` : 'Reading results');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useMutation();

  if (loading && !data) return <FullPageLoader label="Loading the results…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuBookOpenCheck} title="Couldn’t load these results" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const name = `${sitting.learner_first_name} ${sitting.learner_last_name}`;
  const deleteSitting = async () => {
    const result = await remove.run('delete', `/api/teacher/literacy/assessments/${sitting.literacy_assessment_id}`);
    if (result.ok) {
      toast.success(result.message);
      navigate(`/teacher/learners/${sitting.learner_id}`, { replace: true });
    }
    return result;
  };

  return (
    <>
      <PageHeader
        back={{ to: `/${role}/learners/${sitting.learner_id}`, label: name }}
        eyebrow={[
          `${formatDate(sitting.recorded_at)}, ${formatTime(sitting.recorded_at)}`,
          `Term ${sitting.term}`,
          sitting.class_name ?? gradeLabel(sitting.grade_level),
        ].join(' · ')}
        title={`Reading results: ${sitting.learner_first_name}`}
        description={`${sitting.form_title} · assessed by ${sitting.assessor_first_name ?? 'a former teacher'} ${sitting.assessor_last_name ?? ''}`.trim()}
        actions={
          role === 'teacher' && sitting.assessor_id === user?.user_id && (
            <Button variant="outline-danger" onClick={() => setConfirmDelete(true)} className="d-inline-flex align-items-center gap-2">
              <LuTrash2 aria-hidden="true" /> Delete
            </Button>
          )
        }
      />

      <ul className="el-score-cards mb-4" aria-label="Scores">
        {sitting.results.map((r) => (
          <li key={r.subtask} className="el-score-card">
            <span className="el-score-card__label">{SUBTASKS[r.subtask].label}</span>
            <span className="el-score-card__value tabular-nums">{formatScore(r.subtask, r.score)}</span>
            <span className="el-score-card__detail">
              {r.discontinued
                ? 'Stopped early: the first items were all wrong'
                : `${r.items_correct} of ${isTimed(r.subtask) ? `${r.items_attempted} read in ${r.seconds_used} s` : `${r.items_total} correct`}`}
            </span>
            {r.band ? (
              <span className="el-score-card__level">
                <StatusBadge status={r.band} />
                <span className="el-score-card__detail">
                  On track at {formatScore(r.subtask, r.on_track)} in term {sitting.term}
                  {r.provisional && ' (provisional)'}
                </span>
              </span>
            ) : (
              <span className="el-score-card__detail">No benchmark for term {sitting.term}</span>
            )}
          </li>
        ))}
      </ul>

      {sitting.notes && (
        <section className="el-panel mb-3" aria-labelledby="notes-title">
          <div className="el-panel__header">
            <h2 id="notes-title" className="el-panel__title">
              Notes
            </h2>
          </div>
          <p className="el-panel__body mb-0">{sitting.notes}</p>
        </section>
      )}

      <div className="d-grid gap-3">
        {sitting.results.map((r) => (
          <section key={r.subtask} className="el-panel" aria-labelledby={`marks-${r.subtask}`}>
            <div className="el-panel__header">
              <div>
                <h2 id={`marks-${r.subtask}`} className="el-panel__title">
                  {SUBTASKS[r.subtask].label}
                </h2>
                <p className="el-panel__subtitle">Measured in {unitLabel(r.subtask)}</p>
              </div>
            </div>
            <div className="el-panel__body">
              <Marks result={r} content={form?.subtasks.find((s) => s.subtask === r.subtask)} />
            </div>
          </section>
        ))}
      </div>

      <ConfirmDialog
        show={confirmDelete}
        title="Delete these results?"
        confirmLabel="Delete"
        onConfirm={deleteSitting}
        onClose={() => setConfirmDelete(false)}
      >
        Only do this if they were recorded by mistake, for example for the wrong learner. This can’t be undone.
      </ConfirmDialog>
    </>
  );
};

export default Result;
