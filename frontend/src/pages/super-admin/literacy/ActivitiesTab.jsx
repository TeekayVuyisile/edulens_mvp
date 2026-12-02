import { useState } from 'react';
import { Button, Table } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { LuArchive, LuArchiveRestore, LuPencil, LuPlus, LuRoute, LuTrash2 } from 'react-icons/lu';
import { useApi } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel } from '../../../lib/format';
import { STAGES, SUBTASK_KEYS, SUBTASKS } from '../../../lib/literacy';
import FilterTabs from '../../../components/ui/FilterTabs';
import EmptyState from '../../../components/ui/EmptyState';
import StatusBadge from '../../../components/ui/StatusBadge';
import RowActions from '../../../components/ui/RowActions';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import TableSkeleton from '../../../components/ui/TableSkeleton';
import ActivityModal from './ActivityModal';

/** The learning activity library that pathways are planned from. */
const ActivitiesTab = () => {
  const [skill, setSkill] = useState('all');
  const { data, loading, error, reload } = useApi('/api/super-admin/literacy/activities', { skill: skill === 'all' ? undefined : skill });
  // null | { type: 'new' } | { type: 'edit' | 'archive' | 'restore' | 'delete', activity }
  const [dialog, setDialog] = useState(null);
  const mutate = useMutation();
  const close = () => setDialog(null);
  const done = (result) => {
    if (result.ok) {
      toast.success(result.message);
      reload();
    }
    return result;
  };
  const activities = data?.activities ?? [];
  const url = (a) => `/api/super-admin/literacy/activities/${a.activity_id}`;

  return (
    <>
      <div className="el-toolbar">
        <FilterTabs
          label="Skill"
          value={skill}
          onChange={setSkill}
          options={[{ value: 'all', label: 'All skills' }, ...SUBTASK_KEYS.map((key) => ({ value: key, label: SUBTASKS[key].label }))]}
        />
        <Button onClick={() => setDialog({ type: 'new' })} className="ms-auto d-inline-flex align-items-center gap-2">
          <LuPlus aria-hidden="true" /> New activity
        </Button>
      </div>
      <p className="el-reading-note">
        Learning pathways are planned from these: activities for a learner’s weakest skills, in the class’s language and grade,
        from the stage that fits their level (urgent → build, needs support → practise, on track → stretch).
      </p>

      {error && !data ? (
        <EmptyState icon={LuRoute} title="Couldn’t load the activities" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : data && activities.length === 0 ? (
        <EmptyState icon={LuRoute} title="No activities yet">
          Add short, teacher-led activities for each skill and stage.
        </EmptyState>
      ) : (
        <div className="el-table-wrap">
          <Table className="el-table">
            <thead>
              <tr>
                <th scope="col">Activity</th>
                <th scope="col" className="d-none d-md-table-cell">Stage</th>
                <th scope="col" className="d-none d-lg-table-cell">Grades</th>
                <th scope="col" className="text-end d-none d-sm-table-cell">On pathways</th>
                <th scope="col">Status</th>
                <th scope="col" className="el-cell-actions">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            {loading && !data ? (
              <TableSkeleton rows={4} columns={6} />
            ) : (
              <tbody>
                {activities.map((a) => (
                  <tr key={a.activity_id}>
                    <td>
                      <div className="el-cell-primary">{a.title}</div>
                      <div className="el-cell-secondary">
                        {SUBTASKS[a.skill].label} · {a.language}
                        <span className="d-md-none"> · {STAGES[a.stage]}</span>
                      </div>
                    </td>
                    <td className="d-none d-md-table-cell">{STAGES[a.stage]}</td>
                    <td className="d-none d-lg-table-cell">{a.grades.map(gradeLabel).join(', ')}</td>
                    <td className="text-end tabular-nums d-none d-sm-table-cell">{a.use_count}</td>
                    <td>
                      <StatusBadge status={a.status === 'active' ? 'active' : 'archived'} />
                    </td>
                    <td className="el-cell-actions">
                      <RowActions
                        label={`Actions for ${a.title}`}
                        items={[
                          { label: 'Edit', icon: LuPencil, onClick: () => setDialog({ type: 'edit', activity: a }) },
                          a.status === 'active'
                            ? { label: 'Archive', icon: LuArchive, onClick: () => setDialog({ type: 'archive', activity: a }) }
                            : { label: 'Restore', icon: LuArchiveRestore, onClick: () => setDialog({ type: 'restore', activity: a }) },
                          null,
                          { label: 'Delete', icon: LuTrash2, danger: true, onClick: () => setDialog({ type: 'delete', activity: a }) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
          </Table>
        </div>
      )}

      {(dialog?.type === 'new' || dialog?.type === 'edit') && (
        <ActivityModal
          activity={dialog.activity}
          onClose={close}
          onSaved={(result) => {
            done(result);
            close();
          }}
        />
      )}
      <ConfirmDialog
        show={dialog?.type === 'archive' || dialog?.type === 'restore'}
        title={dialog?.type === 'archive' ? `Archive ${dialog?.activity?.title}?` : `Restore ${dialog?.activity?.title}?`}
        confirmLabel={dialog?.type === 'archive' ? 'Archive' : 'Restore'}
        variant="primary"
        onConfirm={async () =>
          done(await mutate.run('patch', `${url(dialog.activity)}/status`, { status: dialog.type === 'archive' ? 'archived' : 'active' }))
        }
        onClose={close}
      >
        {dialog?.type === 'archive'
          ? 'It won’t be suggested for new pathways. Pathways that already have it keep it.'
          : 'It will be suggested for pathways again.'}
      </ConfirmDialog>
      <ConfirmDialog
        show={dialog?.type === 'delete'}
        title={`Delete ${dialog?.activity?.title ?? 'this activity'}?`}
        confirmLabel="Delete"
        onConfirm={async () => done(await mutate.run('delete', url(dialog.activity)))}
        onClose={close}
      >
        This can’t be undone. An activity on learners’ pathways can only be archived.
      </ConfirmDialog>
    </>
  );
};

export default ActivitiesTab;
