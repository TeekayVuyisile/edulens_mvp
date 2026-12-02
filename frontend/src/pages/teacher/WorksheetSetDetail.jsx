import { useEffect, useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuPencil, LuPrinter, LuTablet, LuTrash2 } from 'react-icons/lu';
import { useAuth } from '../../contexts/useAuth';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { formatDate, gradeLabel } from '../../lib/format';
import { SUBTASKS } from '../../lib/literacy';
import { groupsForLevel, LEVEL_LABELS, levelForGroup, WORKSHEET_LEVELS } from '../../lib/worksheetLevels';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import FilterTabs from '../../components/ui/FilterTabs';
import RowActions from '../../components/ui/RowActions';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import FullPageLoader from '../../components/ui/FullPageLoader';
import WorksheetDocument from '../../components/worksheets/WorksheetDocument';

const byLevel = (set) => Object.fromEntries((set?.worksheets ?? []).map((worksheet) => [worksheet.level, worksheet]));

const WorksheetSetDetail = () => {
  const { setId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi(`/api/teacher/worksheets/sets/${setId}`);
  const set = data?.set;
  const groupsQuery = useApi(set ? `/api/teacher/classes/${set.class_id}/reading-groups` : null);
  useDocumentTitle(set?.concept ?? 'Worksheet set');
  const [level, setLevel] = useState('support');
  const [drafts, setDrafts] = useState(null);
  const [assignments, setAssignments] = useState(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [problem, setProblem] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const mutate = useMutation();

  useEffect(() => {
    const onAfterPrint = () => delete document.body.dataset.printLevel;
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  if (loading && !data) return <FullPageLoader />;
  if (error && !data) {
    return (
      <EmptyState icon={LuTablet} title="Couldn’t open this set" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const worksheets = byLevel(set);
  const mine = set.teacher_id === user.user_id;
  const active = worksheets[level];
  const names = (forLevel) => groupsForLevel(assignments ?? set.assignments, forLevel);
  const printMeta = (forLevel) => ({
    subject_name: names(forLevel).join(', ') || 'For the class',
    grade_level: set.grade_level,
  });

  const print = (only) => {
    if (only) document.body.dataset.printLevel = only;
    else delete document.body.dataset.printLevel;
    setTimeout(() => window.print(), 50);
  };

  const save = async () => {
    setProblem(null);
    const body = { updated_at: set.updated_at };
    if (drafts) body.worksheets = Object.fromEntries(WORKSHEET_LEVELS.filter((key) => drafts[key]).map((key) => [key, drafts[key]]));
    if (assignments) body.assignments = assignments.map(({ group_id, level: groupLevel }) => ({ group_id, level: groupLevel }));
    const result = await mutate.run('put', `/api/teacher/worksheets/sets/${setId}`, body);
    if (!result.ok) {
      setProblem(result.response?.data?.problems?.join(' · ') ?? result.message);
      if (result.status === 409) reload();
      return;
    }
    toast.success(result.message);
    setDrafts(null);
    setAssignments(null);
    reload();
  };

  const editing = Boolean(drafts || assignments);

  return (
    <>
      <PageHeader
        back={{ to: '/teacher/worksheets', label: 'Worksheets' }}
        eyebrow={[set.class_name, gradeLabel(set.grade_level), set.skill && SUBTASKS[set.skill]?.label].filter(Boolean).join(' · ')}
        title={set.concept}
        description={`By ${set.teacher_first_name} ${set.teacher_last_name} · ${formatDate(set.created_at)}`}
        actions={editing ? (
          <>
            <Button variant="light" onClick={() => { setDrafts(null); setAssignments(null); }} disabled={mutate.pending}>Cancel</Button>
            <Button onClick={save} disabled={mutate.pending}>
              {mutate.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
              Save changes
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => print()} className="d-inline-flex align-items-center gap-2">
              <LuPrinter aria-hidden="true" /> Print all
            </Button>
            <RowActions
              label={`More actions for ${set.concept}`}
              items={[
                { label: 'Print this version', icon: LuPrinter, onClick: () => print(level) },
                { label: 'Print with answer keys', icon: LuPrinter, onClick: () => { setShowAnswers(true); print(); } },
                { label: 'Edit questions', icon: LuPencil, onClick: () => setDrafts(Object.fromEntries(WORKSHEET_LEVELS.map((key) => [key, worksheets[key]?.content]))), hidden: !mine },
                { label: 'Change group versions', icon: LuPencil, onClick: () => {
                  const known = new Map(set.assignments.map((assignment) => [assignment.group_id, assignment.level]));
                  const fromClass = (groupsQuery.data?.groups ?? []).map((group) => ({
                    group_id: group.group_id,
                    name: group.name,
                    level: known.get(group.group_id) ?? levelForGroup(group.members),
                  }));
                  setAssignments(fromClass.length > 0 ? fromClass : set.assignments.map((assignment) => ({ ...assignment })));
                }, hidden: !set.class_is_active },
                null,
                { label: 'Delete set', icon: LuTrash2, danger: true, onClick: () => setDeleting(true), hidden: !mine },
              ]}
            />
          </>
        )}
      />

      <div className="el-no-print mb-3">
        <FilterTabs
          label="Worksheet level"
          value={level}
          onChange={setLevel}
          options={WORKSHEET_LEVELS.filter((key) => worksheets[key] || drafts?.[key]).map((key) => ({
            value: key,
            label: LEVEL_LABELS[key],
            count: (drafts?.[key] ?? worksheets[key]?.content)?.questions.length,
          }))}
        />
        <p className="el-cell-secondary mt-3 mb-0">
          {LEVEL_LABELS[level]} is for you.
          {' '}
          {names(level).length > 0 ? `Printed for ${names(level).join(', ')}.` : 'Not assigned to a group yet.'}
        </p>
      </div>

      <FormAlert variant="danger">{problem}</FormAlert>

      {assignments && (
        <section className="el-panel mb-4 el-no-print" aria-labelledby="set-assign-heading">
          <h2 id="set-assign-heading" className="h6">Which group uses which version</h2>
          {assignments.length === 0 ? (
            <p className="el-cell-secondary mb-0">This class has no reading groups yet. You can still print and use the worksheets.</p>
          ) : (
            assignments.map((assignment) => (
              <Form.Group key={assignment.group_id} controlId={`set-assign-${assignment.group_id}`} className="mb-2">
                <Form.Label>Worksheet for {assignment.name}</Form.Label>
                <Form.Select
                  value={assignment.level}
                  onChange={(e) => setAssignments((current) => current.map((item) => (
                    item.group_id === assignment.group_id ? { ...item, level: e.target.value } : item
                  )))}
                >
                  {WORKSHEET_LEVELS.map((key) => (
                    <option key={key} value={key}>{LEVEL_LABELS[key]}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            ))
          )}
        </section>
      )}

      {active && !drafts && (
        <div className="mb-3 el-no-print">
          <Button as={Link} to={`/teacher/worksheets/${active.worksheet_id}/do`} className="d-inline-flex align-items-center gap-2">
            <LuTablet aria-hidden="true" /> Do this with a learner
          </Button>
        </div>
      )}

      <div className="el-set-screen">
        {(drafts?.[level] || active?.content) && (
          <WorksheetDocument
            worksheet={drafts?.[level] ?? active.content}
            meta={printMeta(level)}
            showAnswers={showAnswers && !drafts}
            onChange={drafts ? (next) => setDrafts((current) => ({ ...current, [level]: next })) : undefined}
          />
        )}
      </div>

      <div className="el-set-print">
        {WORKSHEET_LEVELS.filter((key) => worksheets[key]?.content).map((key) => (
          <div key={key} className="el-ws-print-page" data-level={key}>
            <WorksheetDocument worksheet={worksheets[key].content} meta={printMeta(key)} showAnswers={showAnswers} />
          </div>
        ))}
      </div>

      <ConfirmDialog
        show={deleting}
        title={`Delete ${set.concept}?`}
        confirmLabel="Delete set"
        onConfirm={async () => {
          const result = await mutate.run('delete', `/api/teacher/worksheets/sets/${setId}`);
          if (result.ok) {
            toast.success(result.message);
            navigate('/teacher/worksheets', { replace: true });
          }
          return result;
        }}
        onClose={() => setDeleting(false)}
      >
        The three worksheets and any answers learners have given on a device are removed.
      </ConfirmDialog>
    </>
  );
};

export default WorksheetSetDetail;
