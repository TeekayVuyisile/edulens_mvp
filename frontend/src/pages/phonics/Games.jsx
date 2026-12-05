import { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { LuGamepad2 } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { fullName } from '../../lib/format';
import { gameForSkill, gameRating, LEVELS, nextGame, unlockedLevel } from '../../lib/phonics';
import PlayMap from '../../components/games/PlayMap';
import StarJar from '../../components/games/StarJar';
import PracticeSummary from '../../components/phonics/PracticeSummary';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FullPageLoader from '../../components/ui/FullPageLoader';
import InfoButton from '../../components/ui/InfoButton';
import '../../styles/games.css';

/**
 * The play map, for a parent at home or a teacher in class: the four games along a path
 * with the best stars won on each, Zizi beside the one to play next, and the star jar.
 * Coming back from a game (`location.state.finished`), the new stars drop into the jar.
 */
const Games = ({ role }) => {
  const { learnerId } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isParent = role === 'parent';
  const base = isParent ? '/parent/children' : '/teacher/learners';
  const packQuery = useApi(isParent ? '/api/parent/phonics/pack' : '/api/teacher/phonics/pack');
  const personQuery = useApi(isParent ? `/api/parent/children/${learnerId}` : `/api/teacher/learners/${learnerId}`);
  const practiceQuery = useApi(isParent ? `/api/parent/children/${learnerId}/phonics` : `/api/teacher/learners/${learnerId}/phonics`);
  const person = isParent ? personQuery.data?.child : personQuery.data?.learner;
  useDocumentTitle(person ? `Phonics games · ${fullName(person)}` : 'Phonics games');

  // Play the "stars into the jar" moment once, then forget it so a reload doesn't repeat it.
  const [finished] = useState(location.state?.finished ?? null);
  useEffect(() => {
    if (location.state?.finished) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location, navigate]);

  if ((packQuery.loading || personQuery.loading) && !packQuery.data) return <FullPageLoader label="Loading games…" />;
  if (packQuery.error && !packQuery.data) {
    return (
      <EmptyState icon={LuGamepad2} title="Couldn’t load the games" action={<Button onClick={packQuery.reload}>Try again</Button>}>
        {packQuery.error}
      </EmptyState>
    );
  }

  const pack = packQuery.data.pack;
  const skill = params.get('skill');
  const suggested = skill ? gameForSkill(pack, skill) : null;
  const stars = practiceQuery.data?.stars ?? null;
  // A score saved on this device only (no signal) isn't in the server's count yet.
  const pending = finished?.queued ? finished.correct : 0;
  // Best stars per game and level; a score still waiting to sync counts too.
  // (A list saved on the phone before levels existed has only `best`: that was level 1.)
  const levelsOf = (key) => stars?.levels?.[key] ?? (stars?.best?.[key] ? { 1: stars.best[key] } : {});
  const levels = Object.fromEntries(pack.games.map((g) => [g.key, { ...levelsOf(g.key) }]));
  if (finished?.queued && levels[finished.game]) {
    const l = finished.level ?? 1;
    levels[finished.game][l] = Math.max(levels[finished.game][l] ?? 0, gameRating(finished.correct, finished.played));
  }
  // Each island plays the level the child is up to. Parents open levels by playing;
  // teachers may open any level (to try a child on harder words).
  const progress = Object.fromEntries(
    pack.games.map((g) => {
      const level = unlockedLevel(levels[g.key]);
      return [g.key, { level, stars: levels[g.key][level] ?? 0, levels: levels[g.key], open: isParent ? level : LEVELS.length }];
    })
  );
  const best = Object.fromEntries(Object.entries(progress).map(([key, p]) => [key, p.stars]));
  const total = (stars?.total ?? 0) + pending;
  const back = { to: `${base}/${learnerId}`, label: person ? fullName(person) : 'Back' };

  const page = (
    <>
      <PageHeader
        back={back}
        title="Phonics games"
        description={
          isParent
            ? undefined
            : 'Five short turns. Listen, then tap. Each game has three levels; you can open any of them. The same games work at home and in class.'
        }
        info={
          isParent && (
            <InfoButton label="About these games" title="Phonics games">
              <p>Each game is five short turns. Your child listens, then taps.</p>
              <p>Every turn right first time puts a star in the jar, and stickers unlock as it fills. Stars are never taken away.</p>
              <p>Each game has three levels, with more words and harder sounds. Two stars or more opens the next level.</p>
              <p className="mb-0">The teacher can see that you practised, not each answer.</p>
            </InfoButton>
          )
        }
      />
      {/* The app shell's page transition (AnimatePresence initial={false}) would skip every
          first-render animation below, so the map gets a presence of its own. */}
      <AnimatePresence>
      <div key="playworld" className="el-playworld">
        <section className="el-playworld__map" aria-labelledby="play-map-title">
          <h2 id="play-map-title" className="visually-hidden">
            Choose a game
          </h2>
          <PlayMap
            games={pack.games}
            progress={progress}
            current={nextGame(pack.games, best, suggested)}
            finished={finished}
            suggested={suggested}
            hrefFor={(key, level) => `${base}/${learnerId}/games/${key}?level=${level}`}
          />
        </section>
        {stars && (
          <section className="el-playworld__jar" aria-labelledby="star-jar-title">
            <h2 id="star-jar-title" className="el-playworld__title">
              {person ? `${person.first_name}’s star jar` : 'Star jar'}
            </h2>
            <StarJar total={total} added={finished ? finished.correct : 0} />
          </section>
        )}
      </div>
      </AnimatePresence>
      <PracticeSummary query={practiceQuery} audience={isParent ? 'parent' : 'teacher'} />
    </>
  );

  return isParent ? <div className="el-parent">{page}</div> : page;
};

export default Games;
