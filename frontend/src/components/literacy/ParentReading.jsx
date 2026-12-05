import { Link } from 'react-router-dom';
import { LuBookOpenCheck, LuHouse } from 'react-icons/lu';
import { formatScore, SUBTASKS } from '../../lib/literacy';
import { GAME_LABELS, gameForSkill } from '../../lib/phonics';
import '../../styles/literacy.css';
import EmptyState from '../ui/EmptyState';
import InfoButton from '../ui/InfoButton';
import StatusBadge from '../ui/StatusBadge';
import ReachTrack from '../charts/ReachTrack';

// What each skill means, in a parent's words.
const MEANS = {
  initial_sound: 'Hearing the first sound of a spoken word',
  letter_sounds: 'Saying the sounds of letters, in one minute',
  familiar_words: 'Reading common words, in one minute',
  nonwords: 'Sounding out new words, in one minute',
  oral_reading: 'Reading a short story aloud, in one minute',
  reading_comprehension: 'Answering questions about the story',
  listening_comprehension: 'Understanding a story read to them',
};

/**
 * A child's reading on the parent portal: the latest score per skill, the aim for the
 * term and "On track" or "Getting extra help". The at-risk wording stays with the
 * school (backend services/literacy/profile.js parentView).
 */
const ParentReading = ({ child, reading }) => (
  <section className="el-panel" aria-labelledby="reading-heading">
    <div className="el-panel__header">
      <div className="el-title-row">
        <h2 id="reading-heading" className="el-panel__title">
          Reading
        </h2>
        <InfoButton label="About reading" title="About reading">
          <p>
            {reading.skills.length
              ? `These scores come from ${child.first_name}’s reading checks with the teacher in ${reading.year}.`
              : 'Teachers check each child’s reading one to one during the year.'}
          </p>
          {reading.levels_pending ? (
            <p>The school is still confirming the expected levels for each grade, so only the scores are shown for now.</p>
          ) : reading.skills.some((s) => s.level === 'extra_help') ? (
            <p>
              “Getting extra help” means {child.first_name} hasn’t reached this term’s aim yet, and the teacher is
              helping them get there.
            </p>
          ) : null}
          <p className="mb-0">Ask {child.first_name}’s teacher if you’d like to know more.</p>
          {reading.skills.length > 0 && (
            <>
              <h3 className="h6 mt-3">What each skill means</h3>
              <ul className="mb-0">
                {reading.skills.map((s) => (
                  <li key={s.subtask}>
                    <strong>{SUBTASKS[s.subtask].label}.</strong> {MEANS[s.subtask]}.
                  </li>
                ))}
              </ul>
            </>
          )}
        </InfoButton>
      </div>
    </div>
    {reading.skills.length === 0 ? (
      <EmptyState compact icon={LuBookOpenCheck} title="No reading check yet">
        The scores appear here after {child.first_name}’s first reading check.
      </EmptyState>
    ) : (
      <>
        <ul className="el-list el-parent-reading">
          {reading.skills.map((s) => (
            <li key={s.subtask} className="align-items-start">
              <div className="min-w-0">
                <div className="el-cell-primary">{SUBTASKS[s.subtask].label}</div>
                <div className="el-cell-secondary">Term {s.term}</div>
                {(s.aim !== null || s.previous_score !== null) && (
                  <div className="el-cell-secondary">
                    {[
                      s.aim !== null && `Aim this term: ${formatScore(s.subtask, s.aim)}`,
                      s.previous_score !== null && `Before: ${formatScore(s.subtask, s.previous_score)}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </div>
              <span className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                <span className="fw-semibold tabular-nums">{formatScore(s.subtask, s.score)}</span>
                {s.level && <StatusBadge status={s.level === 'on_track' ? 'on_track' : 'extra_help'} />}
              </span>
              <ReachTrack score={s.score} previous={s.previous_score} aim={s.aim} percent={SUBTASKS[s.subtask].unit === 'percent'} />
            </li>
          ))}
        </ul>
        {reading.at_home?.length > 0 && (
          <div className="el-at-home">
            <h3 className="el-at-home__title">
              <LuHouse aria-hidden="true" /> Try at home
            </h3>
            <ul>
              {reading.at_home.map((t) => (
                <li key={t.tip}>
                  <span className="el-cell-secondary d-block">{SUBTASKS[t.skill].label}</span>
                  {t.tip}
                  <Link to={`/parent/children/${child.learner_id}/games?skill=${t.skill}`} className="d-block">
                    Play {GAME_LABELS[gameForSkill(null, t.skill)]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </>
    )}
  </section>
);

export default ParentReading;
