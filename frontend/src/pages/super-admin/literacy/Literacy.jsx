import { useState } from 'react';
import { Button, Table } from 'react-bootstrap';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArchive, LuBookOpenCheck, LuCopy, LuEye, LuPlus, LuSend, LuTrash2 } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel, plural } from '../../../lib/format';
import PageHeader from '../../../components/ui/PageHeader';
import FilterTabs from '../../../components/ui/FilterTabs';
import EmptyState from '../../../components/ui/EmptyState';
import StatusBadge from '../../../components/ui/StatusBadge';
import RowActions from '../../../components/ui/RowActions';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import TableSkeleton from '../../../components/ui/TableSkeleton';
import FormDetailsModal from './FormDetailsModal';
import BenchmarksTab from './BenchmarksTab';
import ActivitiesTab from './ActivitiesTab';
import { formActions } from './formActions';
import './literacy.css';

const GRADES = ['all', 'R', '1', '2', '3'];

const FormsTab = () => {
  const navigate = useNavigate();
  const [grade, setGrade] = useState('all');
  const { data, loading, error, reload } = useApi('/api/super-admin/literacy/forms', { grade: grade === 'all' ? undefined : grade });
  const [dialog, setDialog] = useState(null); // { type: 'new' } | { type: action, form }
  const mutate = useMutation();
  const forms = data?.forms ?? [];

  const runAction = async () => {
    const { type, form } = dialog;
    const result = await formActions[type].run(mutate, form);
    if (result.ok) {
      toast.success(result.message);
      if (type === 'copy') navigate(`/super-admin/literacy/forms/${result.data.form.form_id}`);
      else reload();
    }
    return result;
  };

  return (
    <>
      <div className="el-toolbar">
        <FilterTabs
          label="Grade"
          value={grade}
          onChange={setGrade}
          options={GRADES.map((g) => ({ value: g, label: g === 'all' ? 'All grades' : gradeLabel(g) }))}
        />
        <Button onClick={() => setDialog({ type: 'new' })} className="ms-auto d-inline-flex align-items-center gap-2">
          <LuPlus aria-hidden="true" /> New form
        </Button>
      </div>

      {error && !data ? (
        <EmptyState icon={LuBookOpenCheck} title="Couldn’t load the forms" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : data && forms.length === 0 ? (
        <EmptyState icon={LuBookOpenCheck} title={grade === 'all' ? 'No forms yet' : `No ${gradeLabel(grade)} forms`}>
          A form holds the letters, words and stories a teacher reads from. Add one, or copy an existing form.
        </EmptyState>
      ) : (
        <div className="el-table-wrap">
          <Table className="el-table" hover={false}>
            <thead>
              <tr>
                <th scope="col">Form</th>
                <th scope="col" className="d-none d-md-table-cell">Subtasks</th>
                <th scope="col" className="text-end d-none d-sm-table-cell">Results</th>
                <th scope="col">Status</th>
                <th scope="col" className="el-cell-actions">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            {loading && !data ? (
              <TableSkeleton rows={3} columns={5} />
            ) : (
              <tbody>
                {forms.map((form) => {
                  const open = () => navigate(`/super-admin/literacy/forms/${form.form_id}`);
                  return (
                    <tr key={form.form_id} className="is-clickable" onClick={open}>
                      <td>
                        <Link
                          to={`/super-admin/literacy/forms/${form.form_id}`}
                          className="el-cell-primary text-reset"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {form.title}
                        </Link>
                        <div className="el-cell-secondary">
                          {form.language} · {gradeLabel(form.grade_level)}
                          <span className="d-md-none"> · {plural(form.subtasks.length, 'subtask')}</span>
                        </div>
                      </td>
                      <td className="d-none d-md-table-cell">{plural(form.subtasks.length, 'subtask')}</td>
                      <td className="text-end tabular-nums d-none d-sm-table-cell">{form.result_count}</td>
                      <td>
                        <StatusBadge status={form.status} />
                      </td>
                      <td className="el-cell-actions">
                        <RowActions
                          label={`Actions for ${form.title}`}
                          items={[
                            { label: 'Open', icon: LuEye, onClick: open },
                            { label: 'Make a copy', icon: LuCopy, onClick: () => setDialog({ type: 'copy', form }) },
                            form.status !== 'published'
                              ? { label: 'Publish', icon: LuSend, onClick: () => setDialog({ type: 'publish', form }) }
                              : { label: 'Archive', icon: LuArchive, onClick: () => setDialog({ type: 'archive', form }) },
                            null,
                            { label: 'Delete', icon: LuTrash2, danger: true, onClick: () => setDialog({ type: 'delete', form }) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </Table>
        </div>
      )}

      {dialog?.type === 'new' && (
        <FormDetailsModal
          onClose={() => setDialog(null)}
          onSaved={(result) => {
            setDialog(null);
            toast.success(result.message);
            navigate(`/super-admin/literacy/forms/${result.data.form.form_id}`);
          }}
        />
      )}
      {dialog && formActions[dialog.type] && (
        <ConfirmDialog
          show
          title={formActions[dialog.type].title(dialog.form)}
          confirmLabel={formActions[dialog.type].confirmLabel}
          variant={formActions[dialog.type].variant}
          onConfirm={runAction}
          onClose={() => setDialog(null)}
        >
          {formActions[dialog.type].body(dialog.form)}
        </ConfirmDialog>
      )}
    </>
  );
};

const TABS = ['forms', 'benchmarks', 'activities'];

const Literacy = () => {
  useDocumentTitle('Literacy assessments');
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'forms';

  return (
    <>
      <PageHeader
        title="Literacy assessments"
        description="The early grade reading forms teachers assess with, the benchmarks results are compared with, and the activities learning pathways are made of."
      />
      <section className="el-panel" aria-label="Literacy assessments">
        <div className="el-toolbar">
          <FilterTabs
            variant="underline"
            label="Show"
            value={tab}
            onChange={(value) => setSearchParams(value === 'forms' ? {} : { tab: value }, { replace: true })}
            options={[
              { value: 'forms', label: 'Forms' },
              { value: 'benchmarks', label: 'Benchmarks' },
              { value: 'activities', label: 'Activities' },
            ]}
          />
        </div>
        {tab === 'forms' && <FormsTab />}
        {tab === 'benchmarks' && <BenchmarksTab />}
        {tab === 'activities' && <ActivitiesTab />}
      </section>
    </>
  );
};

export default Literacy;
