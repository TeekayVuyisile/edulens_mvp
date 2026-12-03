import { Button } from 'react-bootstrap';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LuAudioLines, LuBlocks, LuCombine, LuEar, LuGamepad2 } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { fullName } from '../../lib/format';
import { gameForSkill } from '../../lib/phonics';
import PracticeSummary from '../../components/phonics/PracticeSummary';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FullPageLoader from '../../components/ui/FullPageLoader';
import InfoButton from '../../components/ui/InfoButton';
import '../../styles/phonics.css';

// A picture for each game, so a parent (or child) can find it without reading.
const GAME_ICONS = { sound_match: LuEar, first_sound: LuAudioLines, blend: LuCombine, word_builder: LuBlocks };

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
  const isParent = role === 'parent';
  const suggested = gameForSkill(pack, params.get('skill'));
  const back = isParent
    ? { to: `/parent/children/${learnerId}`, label: person ? fullName(person) : 'Back' }
    : { to: `/teacher/learners/${learnerId}`, label: person ? fullName(person) : 'Back' };
  const practiceUrl = isParent
    ? `/api/parent/children/${learnerId}/phonics`
    : `/api/teacher/learners/${learnerId}/phonics`;
  const base = isParent ? '/parent/children' : '/teacher/learners';

  const page = (
    <>
      <PageHeader
        back={back}
        title="Phonics games"
        description={isParent ? undefined : 'Five short turns. Listen, then tap. The same games work at home and in class.'}
        info={
          isParent && (
            <InfoButton label="About these games" title="Phonics games">
              <p>Each game is five short turns. Your child listens, then taps.</p>
              <p className="mb-0">The teacher can see that you practised, not each answer.</p>
            </InfoButton>
          )
        }
      />
      {isParent ? (
        // Parents: big tiles, two to a row on a phone, each with its own picture and colour.
        <ul className="el-game-tiles">
          {pack.games.map((game, index) => {
            const Icon = GAME_ICONS[game.key] ?? LuGamepad2;
            return (
              <li key={game.key}>
                <Link to={`${base}/${learnerId}/games/${game.key}`} className={`el-game-tile el-game-tile--${index % 4}`}>
                  <span className="el-game-tile__icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span className="el-game-tile__name">{game.name}</span>
                  <span className="el-game-tile__blurb">{game.blurb}</span>
                  {game.key === suggested && params.get('skill') && <span className="el-game-tile__tag">Suggested</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="el-phonics-games">
          {pack.games.map((game) => (
            <li key={game.key}>
              <Link to={`${base}/${learnerId}/games/${game.key}`} className="el-phonics-game">
                <span className="el-phonics-game__name">{game.name}</span>
                <span className="el-phonics-game__blurb">{game.blurb}</span>
                {game.key === suggested && params.get('skill') && <span className="el-phonics-game__tag">Suggested</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <PracticeSummary url={practiceUrl} audience={isParent ? 'parent' : 'teacher'} />
    </>
  );

  return isParent ? <div className="el-parent">{page}</div> : page;
};

export default Games;
