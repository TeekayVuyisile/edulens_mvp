import { Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LuChevronRight, LuGamepad2, LuHeart, LuMegaphone, LuMessageSquareQuote, LuShieldCheck } from 'react-icons/lu';
import { useAuth } from '../../contexts/useAuth';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { gradeLabel, greeting, initials, isCurrentLearner, timeAgo } from '../../lib/format';
import { fadeUpItem, staggerContainer } from '../../lib/motion';
import EmptyState from '../../components/ui/EmptyState';
import InfoButton from '../../components/ui/InfoButton';
import { LevelPill } from '../../components/learners/LearnerPanels';
import Sparkline from '../../components/charts/Sparkline';
import { Change } from '../../components/charts/SubjectMeters';
import { childSummary, latestChange, termAverages } from '../../lib/progress';

const MotionLink = motion.create(Link);

/** The last few terms as a sparkline with the change in words, once there are two terms. */
const KidTrend = ({ child }) => {
  const points = termAverages(child.trend ?? [], { limit: 6 });
  const change = latestChange(points);
  if (!change) return null;
  return (
    <span className="el-kid-card__trend">
      <span className="el-kid-card__trend-text">
        <span className="el-kid-card__label">
          Term {change.to.term}: {change.to.average}%
        </span>
        <Change change={change} />
      </span>
      <Sparkline points={points} />
    </span>
  );
};

/** The two newest school announcements; hidden when there are none (or they can't load). */
const FromSchool = () => {
  const { data } = useApi('/api/messages/announcements', { limit: 2 });
  const items = data?.announcements ?? [];
  if (!items.length) return null;
  return (
    <section className="el-from-school" aria-labelledby="from-school-title">
      <div className="el-from-school__head">
        <h2 id="from-school-title" className="el-from-school__title">
          From school
        </h2>
        <Link to="/parent/messages?tab=announcements" className="el-from-school__all">
          All announcements
        </Link>
      </div>
      <ul className="el-from-school__list">
        {items.map((a) => (
          <li key={a.announcement_id}>
            <Link to={`/parent/announcements/${a.announcement_id}`} className={`el-from-school__item${a.is_read ? '' : ' is-unread'}`}>
              <span className="el-from-school__icon" aria-hidden="true">
                <LuMegaphone />
              </span>
              <span className="el-from-school__text">
                <span className="el-from-school__item-title">
                  {a.title}
                  {!a.is_read && <span className="visually-hidden">{' (new)'}</span>}
                </span>
                <span className="el-from-school__meta">
                  {[a.class_name ?? a.school_name, timeAgo(a.created_at)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <LuChevronRight className="el-from-school__go" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** A parent's home: one large card per child, built for a phone first. */
const ParentDashboard = () => {
  useDocumentTitle('My children');
  const { user } = useAuth();
  const { data, error, reload } = useApi('/api/parent/children');
  const children = data?.children ?? [];
  const consents = useApi('/api/parent/consents');
  const waiting = (consents.data?.children ?? []).filter((c) => c.needs_answer);

  if (error && !data) {
    return (
      <EmptyState icon={LuHeart} title="Couldn’t load your children" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  return (
    <div className="el-parent el-parent-home">
      <header className="el-parent-home__header">
        <div className="el-title-row el-title-row--fill">
          <h1 className="el-page-header__title">
            {greeting()}, {user.first_name}
          </h1>
          <InfoButton label="About this page" title="My children">
            <p>Each card is one of your children. Tap it to see their marks, reading and what the teacher wrote.</p>
            <p className="mb-0">
              The percentage is the average for this year. The level is the school’s 7-level scale. Level 4 and above
              means your child has achieved what the grade expects.
            </p>
          </InfoButton>
        </div>
        <p className="el-parent-home__lead">
          {children.length > 1 ? 'Here’s how your children are doing.' : 'Here’s how your child is doing.'}
        </p>
      </header>

      {waiting.length > 0 && (
        <section className="el-parent-callout" aria-labelledby="privacy-callout">
          <span className="el-parent-callout__icon" aria-hidden="true">
            <LuShieldCheck />
          </span>
          <div className="el-parent-callout__text">
            <h2 id="privacy-callout" className="el-parent-callout__title">
              Your privacy choices
            </h2>
            <p className="mb-0">
              Please tell the school how it may use {waiting.map((c) => c.first_name).join(' and ')}’s information.
            </p>
          </div>
          <Link to="/parent/privacy" className="btn btn-primary el-parent-callout__action">
            Review now
          </Link>
        </section>
      )}

      {!data ? (
        <div className="el-kid-skeleton" aria-hidden="true">
          <span />
          <span />
        </div>
      ) : children.length === 0 ? (
        <section className="el-panel">
          <EmptyState icon={LuHeart} title="No children linked yet">
            Your child’s school links your account to your child. If you think this is a mistake, please contact the school.
          </EmptyState>
        </section>
      ) : (
        <motion.ul className="el-kid-list" variants={staggerContainer(0.07)} initial="initial" animate="animate">
          {children.map((child, index) => {
            const place = child.class_name ? `${child.class_name} · ${gradeLabel(child.grade_level)}` : 'Not in a class yet';
            const teacher = child.teacher_first_name ? `${child.teacher_first_name} ${child.teacher_last_name}` : null;
            return (
              <motion.li key={child.learner_id} variants={fadeUpItem} className="el-kid">
                <MotionLink
                  to={`/parent/children/${child.learner_id}`}
                  className="el-kid-card"
                  whileTap={{ scale: 0.985 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                >
                  <span className="el-kid-card__top">
                    <span className={`el-avatar el-kid-card__avatar el-kid-card__avatar--${index % 4}`} aria-hidden="true">
                      {initials(child.first_name, child.last_name)}
                    </span>
                    <span className="el-kid-card__who">
                      <span className="el-kid-card__name">
                        {child.first_name} {child.last_name}
                      </span>
                      <span className="el-kid-card__meta">{place}</span>
                      <span className="el-kid-card__meta">{child.school_name}</span>
                    </span>
                    <LuChevronRight className="el-kid-card__chevron" aria-hidden="true" />
                  </span>
                  <span className="el-kid-card__facts">
                    <span className="el-kid-card__fact">
                      <span className="el-kid-card__label">This year</span>
                      {child.average === null ? (
                        <span className="el-kid-card__value el-kid-card__value--muted">No marks yet</span>
                      ) : (
                        <span className="el-kid-card__value">
                          <strong className="tabular-nums">{child.average}%</strong>
                          <LevelPill percentage={child.average} />
                        </span>
                      )}
                    </span>
                    <span className="el-kid-card__fact">
                      <span className="el-kid-card__label">{teacher ? 'Class teacher' : 'Latest mark'}</span>
                      <span className="el-kid-card__value el-kid-card__value--text">
                        {teacher ?? (child.last_marked_at ? timeAgo(child.last_marked_at) : '—')}
                      </span>
                    </span>
                  </span>
                  <KidTrend child={child} />
                  <span className="el-kid-card__summary">{childSummary(child)}</span>
                </MotionLink>
                <div className="el-kid__actions">
                  {isCurrentLearner(child) && (
                    <Link
                      to={`/parent/children/${child.learner_id}/games`}
                      className="el-kid__action"
                      aria-label={`Phonics games for ${child.first_name}`}
                    >
                      <LuGamepad2 aria-hidden="true" /> Phonics games
                    </Link>
                  )}
                  <Link
                    to={`/parent/children/${child.learner_id}/comments`}
                    className="el-kid__action"
                    aria-label={`Teacher’s comments for ${child.first_name}`}
                  >
                    <LuMessageSquareQuote aria-hidden="true" /> Comments
                  </Link>
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      )}

      <FromSchool />
    </div>
  );
};

export default ParentDashboard;
