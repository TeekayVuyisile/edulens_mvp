import { Button } from 'react-bootstrap';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LuGamepad2 } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { fullName } from '../../lib/format';
import { gameForSkill } from '../../lib/phonics';
import PracticeSummary from '../../components/phonics/PracticeSummary';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FullPageLoader from '../../components/ui/FullPageLoader';
import '../../styles/phonics.css';

/** The four games, for a parent at home or a teacher in class. */
const Games = ({ role }) => {
  const { learnerId } = useParams();
  const [params] = useSearchParams();
  const packQuery = useApi(role === 'parent' ? '/api/parent/phonics/pack' : '/api/teacher/phonics/pack');
  const personQuery = useApi(role === 'parent' ? `/api/parent/children/${learnerId}` : `/api/teacher/learners/${learnerId}`);
  const person = role === 'parent' ? personQuery.data?.child : personQuery.data?.learner;
  useDocumentTitle(person ? `Phonics games · ${fullName(person)}` : 'Phonics games');

  if ((packQuery.loading || personQuery.loading) && !packQuery.data) return <FullPageLoader label="Loading games…" />;
  if (packQuery.error && !packQuery.data) {
    return (
      <EmptyState icon={LuGamepad2} title="Couldn’t load the games" action={<Button onClick={packQuery.reload}>Try again</Button>}>
        {packQuery.error}
      </EmptyState>
    );
  }

  const pack = packQuery.data.pack;
  const suggested = gameForSkill(pack, params.get('skill'));
  const back = role === 'parent'
    ? { to: `/parent/children/${learnerId}`, label: person ? fullName(person) : 'Back' }
    : { to: `/teacher/learners/${learnerId}`, label: person ? fullName(person) : 'Back' };
  const practiceUrl = role === 'parent'
    ? `/api/parent/children/${learnerId}/phonics`
    : `/api/teacher/learners/${learnerId}/phonics`;

  return (
    <>
      <PageHeader
        back={back}
        title="Phonics games"
        description="Five short turns. Listen, then tap. The same games work at home and in class."
      />
      <ul className="el-phonics-games">
        {pack.games.map((game) => (
          <li key={game.key}>
            <Link to={`${role === 'parent' ? '/parent/children' : '/teacher/learners'}/${learnerId}/games/${game.key}`} className="el-phonics-game">
              <span className="el-phonics-game__name">{game.name}</span>
              <span className="el-phonics-game__blurb">{game.blurb}</span>
              {game.key === suggested && params.get('skill') && <span className="el-phonics-game__tag">Suggested</span>}
            </Link>
          </li>
        ))}
      </ul>
      <PracticeSummary url={practiceUrl} audience={role === 'parent' ? 'parent' : 'teacher'} />
    </>
  );
};

export default Games;
