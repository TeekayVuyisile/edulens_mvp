import { Link, Navigate } from 'react-router-dom';
import { Button } from 'react-bootstrap';
import { LuChevronRight, LuGamepad2 } from 'react-icons/lu';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FullPageLoader from '../../components/ui/FullPageLoader';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { gradeLabel, initials } from '../../lib/format';

/**
 * The Games tab: one child goes straight to their play map; with more than one, the
 * parent picks who is playing.
 */
const GamesHome = () => {
  useDocumentTitle('Games');
  const { data, error, loading, reload } = useApi('/api/parent/children');
  const children = data?.children ?? [];

  if (loading && !data) return <FullPageLoader label="Loading…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuGamepad2} title="Couldn’t load the games" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }
  if (children.length === 1) return <Navigate to={`/parent/children/${children[0].learner_id}/games`} replace />;

  return (
    <>
      <PageHeader title="Games" description="Phonics games to play at home. Who is playing today?" />
      {children.length === 0 ? (
        <EmptyState icon={LuGamepad2} title="No children linked yet">
          When the school links your child to your account, their games appear here.
        </EmptyState>
      ) : (
        <ul className="el-player-list list-unstyled m-0">
          {children.map((child, index) => (
            <li key={child.learner_id}>
              <Link to={`/parent/children/${child.learner_id}/games`} className="el-player">
                <span className={`el-avatar el-player__avatar el-kid-card__avatar--${index % 4}`} aria-hidden="true">
                  {initials(child.first_name, child.last_name)}
                </span>
                <span className="el-player__text">
                  <span className="el-player__name">
                    {child.first_name} {child.last_name}
                  </span>
                  <span className="el-player__meta">
                    {[child.class_name, gradeLabel(child.grade_level)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <LuChevronRight className="el-player__go" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export default GamesHome;
