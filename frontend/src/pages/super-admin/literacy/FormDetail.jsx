import { useState } from 'react';
import { Alert, Button } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArchive, LuBookOpenCheck, LuCopy, LuPencil, LuPlus, LuSend, LuTimer, LuTrash2 } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel, plural } from '../../../lib/format';
import { passageWords, SUBTASK_KEYS, SUBTASKS } from '../../../lib/literacy';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import StatusBadge from '../../../components/ui/StatusBadge';
import RowActions from '../../../components/ui/RowActions';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import FormDetailsModal from './FormDetailsModal';
import SubtaskModal from './SubtaskModal';
import { formActions } from './formActions';
import './literacy.css';

const Timed = ({ seconds }) => (
  <span className="el-chip">
    <LuTimer aria-hidden="true" /> {seconds} seconds
  </span>
);

/** A subtask's content, laid out the way the teacher will read it. */
const SubtaskContent = ({ content }) => {
  const def = SUBTASKS[content.subtask];
  return (
    <div className="d-grid gap-3">
      {def.kind === 'grid' && (
        <>
          <div className="d-flex flex-wrap gap-2">
            <span className="el-chip">{plural(content.items.length, ...def.itemNoun)}</span>
            <Timed seconds={content.time_limit_seconds} />
          </div>
          <ol className="el-literacy-grid" aria-label={`${def.label}: the ${def.itemNoun[1]} in reading order`}>
            {content.items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ol>
        </>
      )}
      {def.kind === 'sounds' && (
        <ol className="el-literacy-sounds">
          {content.items.map((item, i) => (
            <li key={i}>
              <span className="fw-semibold">{item.word}</span> <span className="text-body-secondary">→ {item.sound}</span>
            </li>
          ))}
        </ol>
      )}
      {(def.kind === 'passage' || def.kind === 'listening') && (
        <>
          <div className="d-flex flex-wrap gap-2">
            <span className="el-chip">{plural(passageWords(content.passage).length, 'word')}</span>
            {def.kind === 'passage' && <Timed seconds={content.time_limit_seconds} />}
          </div>
          <p className="el-literacy-passage mb-0">{content.passage}</p>
        </>
      )}
      {(def.kind === 'questions' || def.kind === 'listening') && (
        <ol className="el-literacy-question-list">
          {content.questions.map((q, i) => (
            <li key={i}>
              <div>{q.prompt}</div>
              <div className="el-cell-secondary">
                Answer: {q.answer}
                {q.after_word && ` · answered by word ${q.after_word}`}
              </div>
            </li>
          ))}
        </ol>
      )}
      {content.instructions && (
        <div className="el-literacy-instructions">
          <div className="el-cell-secondary fw-semibold">What the teacher says</div>
          <p className="mb-0">{content.instructions}</p>
        </div>
      )}
    </div>
  );
};

const FormDetail = () => {
  const { formId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(`/api/super-admin/literacy/forms/${formId}`);
  useDocumentTitle(data?.form.title ?? 'Literacy form');
  const [dialog, setDialog] = useState(null); // { type: 'details' | 'subtask' | 'remove' | action, subtask? }
  const mutate = useMutation();

  if (loading && !data) return <FullPageLoader label="Loading the form…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuBookOpenCheck} title="Couldn’t load this form" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { form } = data;
  const isDraft = form.status === 'draft';
  const content = (key) => form.subtasks.find((s) => s.subtask === key);
  const oralPassage = content('oral_reading')?.passage;
  const done = (message) => {
    setDialog(null);
    toast.success(message);
    reload();
  };

  const runAction = async () => {
    const result = await formActions[dialog.type].run(mutate, form);
    if (result.ok) {
      toast.success(result.message);
      if (dialog.type === 'delete') navigate('/super-admin/literacy', { replace: true });
      else if (dialog.type === 'copy') navigate(`/super-admin/literacy/forms/${result.data.form.form_id}`);
      else reload();
    }
    return result;
  };

  const removeSubtask = async () => {
    const result = await mutate.run('delete', `/api/super-admin/literacy/forms/${form.form_id}/subtasks/${dialog.subtask}`);
    if (result.ok) {
      toast.success(result.message);
      reload();
    }
    return result;
  };

  return (
    <>
      <PageHeader
        back={{ to: '/super-admin/literacy', label: 'Literacy assessments' }}
        eyebrow={`${form.language} · ${gradeLabel(form.grade_level)}`}
        title={
          <span className="d-inline-flex flex-wrap align-items-center gap-3">
            {form.title}
            <StatusBadge status={form.status} />
          </span>
        }
        description={[form.source, form.licence && `Licence: ${form.licence}`, form.result_count && plural(form.result_count, 'result')]
          .filter(Boolean)
          .join(' · ') || 'No source recorded.'}
        actions={
          <>
            {form.status === 'published' ? (
              <Button onClick={() => setDialog({ type: 'copy' })} className="d-inline-flex align-items-center gap-2">
                <LuCopy aria-hidden="true" /> Make a copy
              </Button>
            ) : (
              <Button onClick={() => setDialog({ type: 'publish' })} className="d-inline-flex align-items-center gap-2">
                <LuSend aria-hidden="true" /> {isDraft ? 'Publish' : 'Publish again'}
              </Button>
            )}
            <RowActions
              label={`More actions for ${form.title}`}
              items={[
                { label: 'Edit details', icon: LuPencil, onClick: () => setDialog({ type: 'details' }), hidden: !isDraft },
                { label: 'Make a copy', icon: LuCopy, onClick: () => setDialog({ type: 'copy' }), hidden: form.status === 'published' },
                { label: 'Archive', icon: LuArchive, onClick: () => setDialog({ type: 'archive' }), hidden: form.status !== 'published' },
                null,
                { label: 'Delete', icon: LuTrash2, danger: true, onClick: () => setDialog({ type: 'delete' }) },
              ]}
            />
          </>
        }
      />

      {!isDraft && (
        <Alert variant="secondary" className="mb-4">
          {form.status === 'published'
            ? 'Published forms can’t be changed, because learners’ results point at their items. Make a copy to change it.'
            : 'Archived: teachers don’t see this form for new assessments. Results already recorded with it are kept.'}
        </Alert>
      )}

      <div className="d-grid gap-3">
        {SUBTASK_KEYS.map((key) => {
          const def = SUBTASKS[key];
          const subtask = content(key);
          if (!subtask && !isDraft) return null;
          const headingId = `subtask-${key}`;
          return (
            <section key={key} className="el-panel" aria-labelledby={headingId}>
              <div className="el-panel__header">
                <div className="min-w-0">
                  <h2 id={headingId} className="el-panel__title">
                    {def.label}
                  </h2>
                  <p className="el-panel__subtitle">{def.description}</p>
                </div>
                {isDraft &&
                  (subtask ? (
                    <div className="d-flex gap-2">
                      <Button size="sm" variant="outline-primary" onClick={() => setDialog({ type: 'subtask', subtask: key })}>
                        Edit
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => setDialog({ type: 'remove', subtask: key })}>
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => setDialog({ type: 'subtask', subtask: key })}
                      disabled={def.needs && !content(def.needs)}
                      className="d-inline-flex align-items-center gap-1"
                    >
                      <LuPlus aria-hidden="true" /> Add
                    </Button>
                  ))}
              </div>
              <div className="el-panel__body">
                {subtask ? (
                  <SubtaskContent content={subtask} />
                ) : (
                  <p className="text-body-secondary mb-0">
                    {def.needs && !content(def.needs)
                      ? `Not in this form. Add ${SUBTASKS[def.needs].label.toLowerCase()} first; these questions are about its story.`
                      : 'Not in this form.'}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {dialog?.type === 'details' && (
        <FormDetailsModal form={form} onClose={() => setDialog(null)} onSaved={(result) => done(result.message)} />
      )}
      {dialog?.type === 'subtask' && (
        <SubtaskModal form={form} subtask={dialog.subtask} oralPassage={oralPassage} onClose={() => setDialog(null)} onSaved={done} />
      )}
      {dialog?.type === 'remove' && (
        <ConfirmDialog
          show
          title={`Remove ${SUBTASKS[dialog.subtask].label.toLowerCase()}?`}
          confirmLabel="Remove"
          onConfirm={removeSubtask}
          onClose={() => setDialog(null)}
        >
          Its content will be deleted from this draft.
        </ConfirmDialog>
      )}
      {dialog && formActions[dialog.type] && (
        <ConfirmDialog
          show
          title={formActions[dialog.type].title(form)}
          confirmLabel={formActions[dialog.type].confirmLabel}
          variant={formActions[dialog.type].variant}
          onConfirm={runAction}
          onClose={() => setDialog(null)}
        >
          {formActions[dialog.type].body(form)}
        </ConfirmDialog>
      )}
    </>
  );
};

export default FormDetail;
