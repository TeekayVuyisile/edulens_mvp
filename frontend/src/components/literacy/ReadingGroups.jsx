import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuPencil, LuPlus, LuSparkles, LuTrash2, LuUsers } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { fullName, plural } from '../../lib/format';
import { SUBTASKS } from '../../lib/literacy';
import '../../styles/literacy.css';
import ConfirmDialog from '../ui/ConfirmDialog';
import EmptyState from '../ui/EmptyState';
import StatusBadge from '../ui/StatusBadge';
import ReadingGroupModal from './ReadingGroupModal';

/** A list of learners with their reading level and, for teachers, their pathway progress. */
const Members = ({ learners, role, label, pathways }) =>
  learners.length === 0 ? (
    <p className="el-group-card__empty">No learners yet.</p>
  ) : (
    <ul className="el-group-card__members" aria-label={label}>
      {learners.map((m) => {
        const p = pathways?.get(m.learner_id);
        return (
          <li key={m.learner_id}>
            <span className="min-w-0">
              <Link to={`/${role}/learners/${m.learner_id}`} className="text-reset">
                {fullName(m)}
              </Link>
              {p && (
                <span className="el-cell-secondary d-block tabular-nums">
                  Pathway: {p.finished} of {p.total}
                </span>
              )}
            </span>
            {m.level ? <StatusBadge status={m.level} /> : <span className="el-cell-secondary">No level yet</span>}
          </li>
        );
      })}
    </ul>
  );

/** The activity that is next on the most members' pathways: { activity_id, title, count }. */
const nextTogether = (members, pathways) => {
  const counts = new Map();
  for (const m of members) {
    const next = pathways.get(m.learner_id)?.next;
    if (!next) continue;
    const entry = counts.get(next.activity_id) ?? { activity_id: next.activity_id, title: next.title, count: 0 };
    entry.count += 1;
    counts.set(next.activity_id, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))[0] ?? null;
};

/** For a teacher: the group's next shared activity, and starting pathways for members without one. */
const GroupPathways = ({ group, pathways, canEdit, onChanged }) => {
  const mutate = useMutation();
  const next = nextTogether(group.members, pathways);
  const without = group.members.filter((m) => !pathways.has(m.learner_id) && m.level);
  const run = async (method, url, body) => {
    const result = await mutate.run(method, url, body);
    if (result.ok) {
      toast.success(result.message);
      onChanged();
    } else toast.error(result.message);
  };
  if (!next && (!canEdit || without.length === 0)) return null;
  return (
    <div className="el-group-card__pathways">
      {next && (
        <div>
          <span className="el-cell-secondary d-block">Next on their pathways</span>
          <Link to={`/teacher/activities/${next.activity_id}`} className="fw-semibold">
            {next.title}
          </Link>{' '}
          <span className="el-cell-secondary">
            ({next.count} of {group.members.length})
          </span>
          {canEdit && (
            <Button
              size="sm"
              variant="outline-primary"
              className="d-block mt-2"
              disabled={mutate.pending}
              onClick={() => run('post', `/api/teacher/reading-groups/${group.group_id}/activities/${next.activity_id}/done`)}
            >
              Done with the group
            </Button>
          )}
        </div>
      )}
      {canEdit && without.length > 0 && (
        <Button
          size="sm"
          variant="light"
          disabled={mutate.pending}
          onClick={() => run('post', `/api/teacher/classes/${group.class_id}/pathways`, { learner_ids: without.map((m) => m.learner_id) })}
        >
          Start pathways for {plural(without.length, 'learner')}
        </Button>
      )}
    </div>
  );
};

/**
 * A class's reading groups. Teachers of an active class add, edit and delete groups and
 * can start from the groups suggested by reading level; school admins
 * (`role="school-admin"`) and past classes are read only.
 */
const ReadingGroups = ({ klass, role = 'teacher' }) => {
  const url = `/api/${role}/classes/${klass.class_id}/reading-groups`;
  const { data, error, reload } = useApi(url);
  const canEdit = role === 'teacher' && klass.is_active;
  const pathwaysQuery = useApi(role === 'teacher' ? `/api/teacher/classes/${klass.class_id}/pathways` : null);
  const pathways = pathwaysQuery.data ? new Map(pathwaysQuery.data.pathways.map((p) => [p.learner_id, p])) : null;
  // null | { type: 'new' } | { type: 'edit', group } | { type: 'delete', group } | { type: 'suggest' }
  const [dialog, setDialog] = useState(null);
  const mutate = useMutation();
  const close = () => setDialog(null);
  const done = (message) => {
    toast.success(message);
    close();
    reload();
  };

  if (error && !data) {
    return (
      <EmptyState compact icon={LuUsers} title="Couldn’t load the reading groups" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }
  if (!data) return <p className="el-panel__body text-body-secondary mb-0">Loading the reading groups…</p>;

  const { groups, ungrouped, suggestion } = data;
  const everyone = [
    ...groups.flatMap((g) => g.members.map((m) => ({ ...m, group: g.name }))),
    ...ungrouped,
  ].sort((a, b) => fullName(a).localeCompare(fullName(b)));
  const nameOf = new Map(everyone.map((l) => [l.learner_id, fullName(l)]));
  const canSuggest = canEdit && groups.length === 0 && suggestion?.groups.length > 0;

  const createSuggested = async () => {
    const result = await mutate.run('post', `${url}/suggested`);
    if (result.ok) done(result.message);
    return result;
  };
  const deleteGroup = async () => {
    const result = await mutate.run('delete', `/api/teacher/reading-groups/${dialog.group.group_id}`);
    if (result.ok) done(result.message);
    return result;
  };

  return (
    <>
      {groups.length === 0 ? (
        <EmptyState
          compact
          icon={LuUsers}
          title="No reading groups yet"
          action={
            canEdit && (
              <div className="d-flex flex-wrap justify-content-center gap-2">
                {canSuggest && (
                  <Button onClick={() => setDialog({ type: 'suggest' })} className="d-inline-flex align-items-center gap-2">
                    <LuSparkles aria-hidden="true" /> Suggest groups
                  </Button>
                )}
                <Button variant={canSuggest ? 'outline-primary' : 'primary'} onClick={() => setDialog({ type: 'new' })} className="d-inline-flex align-items-center gap-2">
                  <LuPlus aria-hidden="true" /> New group
                </Button>
              </div>
            )
          }
        >
          {canSuggest
            ? 'Group learners by reading level for guided reading. Edulens can suggest groups from their reading assessments.'
            : canEdit
              ? 'Assess learners’ reading to get suggested groups, or make groups yourself.'
              : 'The class’s teachers haven’t set up reading groups.'}
        </EmptyState>
      ) : (
        <>
          {canEdit && (
            <div className="el-reading-summary">
              <p className="mb-0">
                <strong className="tabular-nums">{plural(groups.length, 'group')}</strong>
                {ungrouped.length > 0 && `, ${ungrouped.length} not in a group`}
              </p>
              <Button size="sm" onClick={() => setDialog({ type: 'new' })} className="d-inline-flex align-items-center gap-2">
                <LuPlus aria-hidden="true" /> New group
              </Button>
            </div>
          )}
          <div className="el-group-grid">
            {groups.map((g) => (
              <section key={g.group_id} className="el-group-card" aria-labelledby={`group-${g.group_id}`}>
                <div className="el-group-card__header">
                  <div>
                    <h3 id={`group-${g.group_id}`} className="el-group-card__title">
                      {g.name}
                    </h3>
                    <p className="el-cell-secondary mb-0">
                      {plural(g.members.length, 'learner')}
                      {g.focus_skill && ` · focus: ${SUBTASKS[g.focus_skill].label.toLowerCase()}`}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="d-flex gap-1">
                      <Button variant="light" size="sm" onClick={() => setDialog({ type: 'edit', group: g })} aria-label={`Edit ${g.name}`}>
                        <LuPencil aria-hidden="true" />
                      </Button>
                      <Button variant="light" size="sm" onClick={() => setDialog({ type: 'delete', group: g })} aria-label={`Delete ${g.name}`}>
                        <LuTrash2 aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </div>
                {g.notes && <p className="el-group-card__notes">{g.notes}</p>}
                {g.worksheets?.length > 0 && (
                  <ul className="el-group-sheets">
                    {g.worksheets.map((sheet) => (
                      <li key={sheet.worksheet_id}>
                        {role === 'teacher' ? (
                          <Link to={`/teacher/worksheets/sets/${sheet.set_id}`}>{sheet.concept}</Link>
                        ) : (
                          <span>{sheet.concept}</span>
                        )}
                        <span className="el-cell-secondary"> · {sheet.worksheet_title}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {pathways && <GroupPathways group={g} pathways={pathways} canEdit={canEdit} onChanged={pathwaysQuery.reload} />}
                <Members learners={g.members} role={role} label={`Learners in ${g.name}`} pathways={pathways} />
              </section>
            ))}
            {ungrouped.length > 0 && (
              <section className="el-group-card el-group-card--ungrouped" aria-labelledby="group-none">
                <div className="el-group-card__header">
                  <div>
                    <h3 id="group-none" className="el-group-card__title">
                      Not in a group
                    </h3>
                    <p className="el-cell-secondary mb-0">{canEdit ? 'Edit a group to add them.' : plural(ungrouped.length, 'learner')}</p>
                  </div>
                </div>
                <Members learners={ungrouped} role={role} label="Learners not in a group" pathways={pathways} />
              </section>
            )}
          </div>
        </>
      )}

      {(dialog?.type === 'new' || dialog?.type === 'edit') && (
        <ReadingGroupModal
          classId={klass.class_id}
          group={dialog.group}
          learners={everyone}
          onClose={close}
          onSaved={(result) => done(result.message)}
        />
      )}
      <ConfirmDialog
        show={dialog?.type === 'suggest'}
        title="Set up these reading groups?"
        confirmLabel={`Add ${plural(suggestion?.groups.length ?? 0, 'group')}`}
        variant="primary"
        onConfirm={createSuggested}
        onClose={close}
      >
        <p>Learners are grouped by reading level, with each group’s focus on the skill most of them find hardest. You can change any group afterwards.</p>
        <ul className="el-suggested-groups">
          {suggestion?.groups.map((g) => (
            <li key={g.name}>
              <span className="d-flex flex-wrap align-items-center gap-2">
                <strong className="text-body">{g.name}</strong>
                <StatusBadge status={g.level} />
              </span>
              {g.focus_skill && <span className="d-block small">Focus: {SUBTASKS[g.focus_skill].label}</span>}
              <span className="d-block small">{g.learner_ids.map((id) => nameOf.get(id)).join(', ')}</span>
            </li>
          ))}
        </ul>
        {suggestion?.not_grouped.length > 0 && (
          <p className="mb-0 small">
            Not grouped yet (no reading level): {suggestion.not_grouped.map((id) => nameOf.get(id)).join(', ')}.
          </p>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        show={dialog?.type === 'delete'}
        title={`Delete ${dialog?.group?.name ?? 'this group'}?`}
        confirmLabel="Delete group"
        onConfirm={deleteGroup}
        onClose={close}
      >
        Its learners won’t be in a reading group until you add them to another one. Their reading results aren’t affected.
      </ConfirmDialog>
    </>
  );
};

export default ReadingGroups;
