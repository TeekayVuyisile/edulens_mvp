import { Button, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuArrowDown, LuArrowUp, LuBookOpenCheck, LuInfo } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../lib/format';
import { formatScore, scoreChange, SUBTASKS, watchSentence } from '../../lib/literacy';
import '../../styles/literacy.css';
import EmptyState from '../ui/EmptyState';
import StatusBadge from '../ui/StatusBadge';
import ScoreChips from './ScoreChips';
import ReachTrack from '../charts/ReachTrack';

/** "Up 12 since term 1", "Down 3 since term 4 2025", "No change…" or "First score". */
const Change = ({ skill, year }) => {
  const change = scoreChange(skill);
  if (change === null) return <span className="text-body-secondary">First score</span>;
  const { previous } = skill;
  const since = `since term ${previous.term}${previous.academic_year === year ? '' : ` ${previous.academic_year}`}`;
  if (change === 0) return <span className="text-body-secondary">No change {since}</span>;
  const Icon = change > 0 ? LuArrowUp : LuArrowDown;
  return (
    <span className="el-reading-change">
      <Icon aria-hidden="true" /> {change > 0 ? 'Up' : 'Down'} <span className="tabular-nums">{Math.abs(change)}</span> {since}
    </span>
  );
};

/** Where each skill stands this year, and the learner's reading group. */
const Profile = ({ profile, group }) => (
  <>
    <div className="el-reading-summary">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <span className="fw-semibold">Overall:</span>
        {profile.level ? <StatusBadge status={profile.level} /> : <span className="text-body-secondary">No level yet</span>}
        {group && <span className="el-chip">Reading group: {group.name}</span>}
      </div>
      <span className="el-cell-secondary">The latest score for each skill in {profile.year}</span>
    </div>
    {profile.provisional && (
      <p className="el-reading-note">
        <LuInfo aria-hidden="true" /> The benchmarks behind these levels are provisional until they are confirmed.
      </p>
    )}
    {profile.watch?.length > 0 && (
      <ul className="el-watch">
        {profile.watch.map((note) => (
          <li key={note.kind === 'fell' ? note.subtask : 'several'}>{watchSentence(note)}</li>
        ))}
      </ul>
    )}
    <div className="el-table-wrap">
      <Table className="el-table el-reading-skills">
        <thead>
          <tr>
            <th scope="col">Skill</th>
            <th scope="col" className="text-end">Score</th>
            <th scope="col" className="d-none d-md-table-cell text-end">On track at</th>
            <th scope="col" className="d-none d-md-table-cell">Level</th>
          </tr>
        </thead>
        <tbody>
          {profile.skills.map((s) => (
            <tr key={s.subtask}>
              <th scope="row" className="fw-normal">
                <div className="el-cell-primary">{SUBTASKS[s.subtask].label}</div>
                <div className="el-cell-secondary">
                  Term {s.term}
                  {s.on_track !== null && <span className="d-md-none"> · on track at {formatScore(s.subtask, s.on_track)}</span>}
                </div>
                <div className="el-cell-secondary">
                  <Change skill={s} year={profile.year} />
                </div>
                <ReachTrack
                  score={Number(s.score)}
                  previous={s.previous ? Number(s.previous.score) : null}
                  aim={s.on_track === null ? null : Number(s.on_track)}
                  percent={SUBTASKS[s.subtask].unit === 'percent'}
                />
              </th>
              <td className="text-end">
                <span className="tabular-nums fw-semibold text-nowrap">{formatScore(s.subtask, s.score)}</span>
                {s.band && (
                  <div className="d-md-none mt-1">
                    <StatusBadge status={s.band} />
                  </div>
                )}
              </td>
              <td className="d-none d-md-table-cell text-end tabular-nums text-nowrap">
                {s.on_track === null ? '—' : formatScore(s.subtask, s.on_track)}
              </td>
              <td className="d-none d-md-table-cell">{s.band ? <StatusBadge status={s.band} /> : <span className="text-body-secondary">No benchmark</span>}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  </>
);

/**
 * A learner's reading on their record: where each skill stands this year, then every
 * assessment, newest first. Teachers start an assessment from the page header; school
 * admins (`role="school-admin"`) read it.
 */
const ReadingPanel = ({ learner, role = 'teacher' }) => {
  const { data, error, reload } = useApi(`/api/${role}/literacy/assessments`, { learner_id: learner.learner_id });
  const profileQuery = useApi(`/api/${role}/literacy/learners/${learner.learner_id}/profile`);
  const sittings = data?.assessments ?? [];
  const profile = profileQuery.data?.profile;

  return (
    <section className="el-panel" aria-labelledby="reading-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="reading-heading" className="el-panel__title">
            Reading
          </h2>
          <p className="el-panel__subtitle">Letter sounds, words, reading fluency and comprehension.</p>
        </div>
      </div>
      {error && !data ? (
        <EmptyState compact icon={LuBookOpenCheck} title="Couldn’t load reading results" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : data && sittings.length === 0 ? (
        <EmptyState compact icon={LuBookOpenCheck} title="Not assessed yet">
          A reading assessment takes about 10 minutes, one to one.
        </EmptyState>
      ) : (
        <>
          {profile?.skills.length > 0 && <Profile profile={profile} group={profileQuery.data.group} />}
          {sittings.length > 0 && (
            <>
              <h3 className="el-reading-subheading">All assessments</h3>
              <ul className="el-list">
                {sittings.map((s) => (
                  <li key={s.literacy_assessment_id} className="el-reading-row">
                    <Link to={`/${role}/literacy/results/${s.literacy_assessment_id}`} className="el-cell-primary">
                      {formatDate(s.recorded_at)} · Term {s.term}
                    </Link>
                    <div className="el-cell-secondary">{s.form_title}</div>
                    <ScoreChips results={s.results} label="Scores" />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
};

export default ReadingPanel;
