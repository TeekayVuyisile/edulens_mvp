import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { LuVolume2 } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { newDeviceId } from '../../lib/messaging';
import { gameByKey, makeRounds, speak } from '../../lib/phonics';
import PhonicsPicture from '../../components/phonics/PhonicsPicture';
import EmptyState from '../../components/ui/EmptyState';
import FullPageLoader from '../../components/ui/FullPageLoader';
import FormAlert from '../../components/ui/FormAlert';
import '../../styles/phonics.css';

const praise = ['Good listening.', 'That’s the one.', 'Nice work.'];
const nextLine = ['Let’s try the next one.', 'Keep going.'];

/** One phonics game, five turns, then a short score. Answers are not stored. */
const Play = ({ role }) => {
  const { learnerId, game: gameKey } = useParams();
  const packQuery = useApi(role === 'parent' ? '/api/parent/phonics/pack' : '/api/teacher/phonics/pack');
  const save = useMutation();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(null);
  const [heard, setHeard] = useState([]);
  const [built, setBuilt] = useState([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [saved, setSaved] = useState(null);
  const sessionId = useRef(newDeviceId());
  const started = useRef(new Date().toISOString());

  const pack = packQuery.data?.pack;
  const game = gameByKey(pack, gameKey);
  const rounds = useMemo(() => (pack && game ? makeRounds(game.key, pack.words) : []), [pack, game]);
  const round = rounds[step];
  const finished = rounds.length > 0 && step >= rounds.length;
  useDocumentTitle(game?.name ?? 'Phonics game');

  useEffect(() => {
    if (!round || !pack) return undefined;
    const sound = pack.spoken[round.sound];
    if (sound) speak(sound);
    return undefined;
  }, [round, pack]);

  const say = (text) => speak(text);

  const choose = (value, answer) => {
    if (picked) return;
    const right = value === answer;
    setPicked(right ? 'right' : 'again');
    if (right) setCorrectCount((count) => count + 1);
  };

  const advance = () => {
    setPicked(null);
    setHeard([]);
    setBuilt([]);
    setStep((current) => current + 1);
  };

  const finish = async () => {
    const url = role === 'parent'
      ? `/api/parent/children/${learnerId}/phonics/sessions`
      : `/api/teacher/learners/${learnerId}/phonics/sessions`;
    const result = await save.run('post', url, {
      id: sessionId.current,
      game: game.key,
      correct: correctCount,
      played: rounds.length,
      recorded_at: started.current,
    });
    if (result.ok) setSaved(result);
  };

  if (packQuery.loading && !pack) return <FullPageLoader label="Loading the game…" />;
  if (!game) {
    return (
      <EmptyState icon={LuVolume2} title="That game isn’t here" action={<Link to=".." className="btn btn-primary">Back to the games</Link>}>
        {packQuery.error}
      </EmptyState>
    );
  }

  const listUrl = `/${role === 'parent' ? 'parent/children' : 'teacher/learners'}/${learnerId}/games`;
  const note = picked === 'right' ? praise[step % praise.length] : picked === 'again' ? nextLine[step % nextLine.length] : null;

  return (
    <section className={`el-phonics${role === 'parent' ? ' el-parent' : ''}`} aria-labelledby="phonics-play-title">
      <p className="el-phonics__meta">
        <Link to={listUrl}>All games</Link>
        <span>{finished ? 'Done' : `${step + 1} of ${rounds.length}`}</span>
      </p>
      <h1 id="phonics-play-title" className="el-phonics__title">{game.name}</h1>

      {finished ? (
        <div className="el-phonics__done">
          <p className="el-phonics__score">
            {correctCount} of {rounds.length}
          </p>
          <p>{saved?.data?.queued ? 'Saved on this device. It will sync when you’re back online.' : 'That’s the game.'}</p>
          <FormAlert variant="danger">{saved ? null : save.error}</FormAlert>
          {!saved && (
            <Button onClick={finish} disabled={save.pending}>
              {save.pending ? 'Saving…' : 'Save this practice'}
            </Button>
          )}
          <Link to={listUrl} className="btn btn-light">Back to the games</Link>
        </div>
      ) : (
        <>
          {game.key === 'sound_match' && (
            <>
              <p>Tap the letter you hear.</p>
              <Button variant="light" className="el-phonics__listen" onClick={() => say(pack.spoken[round.sound])}>
                <LuVolume2 aria-hidden="true" /> Hear it again
              </Button>
              <div className="el-phonics__choices" role="group" aria-label="Letters">
                {round.choices.map((letter) => (
                  <button key={letter} type="button" className="el-phonics__choice" disabled={Boolean(picked)} onClick={() => choose(letter, round.sound)}>
                    {letter}
                  </button>
                ))}
              </div>
            </>
          )}

          {game.key === 'first_sound' && (
            <>
              <p>Tap the picture that starts with the sound.</p>
              <Button variant="light" className="el-phonics__listen" onClick={() => say(pack.spoken[round.sound])}>
                <LuVolume2 aria-hidden="true" /> Hear it again
              </Button>
              <div className="el-phonics__choices el-phonics__choices--pictures" role="group" aria-label="Pictures">
                {round.choices.map((word) => (
                  <button key={word.id} type="button" className="el-phonics__choice" disabled={Boolean(picked)} onClick={() => choose(word.id, round.id)} aria-label={word.word}>
                    <PhonicsPicture name={word.picture} title={word.word} />
                  </button>
                ))}
              </div>
            </>
          )}

          {game.key === 'blend' && (
            <>
              <p>Tap each sound, then tap the word.</p>
              <div className="el-phonics__choices" role="group" aria-label="Sounds">
                {round.sounds.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    className={`el-phonics__choice${heard.includes(letter) ? ' is-heard' : ''}`}
                    onClick={() => {
                      say(pack.spoken[letter]);
                      setHeard((current) => (current.includes(letter) ? current : [...current, letter]));
                    }}
                  >
                    {letter}
                  </button>
                ))}
              </div>
              {heard.length === round.sounds.length && (
                <div className="el-phonics__choices" role="group" aria-label="Words">
                  {round.choices.map((word) => (
                    <button key={word.id} type="button" className="el-phonics__choice el-phonics__choice--word" disabled={Boolean(picked)} onClick={() => choose(word.id, round.id)}>
                      {word.word}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {game.key === 'word_builder' && (
            <>
              <PhonicsPicture name={round.picture} title={round.word} />
              <p>Tap the letters to make the word.</p>
              <div className="el-phonics__slots" aria-label="The word so far">
                {round.letters.map((_, index) => (
                  <button
                    key={round.letters[index] + index}
                    type="button"
                    className="el-phonics__slot"
                    onClick={() => setBuilt((current) => current.slice(0, index))}
                    aria-label={built[index] ? `Remove ${built[index]}` : 'Empty space'}
                  >
                    {built[index] ?? ''}
                  </button>
                ))}
              </div>
              <div className="el-phonics__choices" role="group" aria-label="Letters">
                {round.tiles.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    className="el-phonics__choice"
                    disabled={built.includes(letter) || built.length >= round.letters.length}
                    onClick={() => {
                      say(pack.spoken[letter]);
                      setBuilt((current) => [...current, letter]);
                    }}
                  >
                    {letter}
                  </button>
                ))}
              </div>
              {built.length === round.letters.length && !picked && (
                <Button onClick={() => choose(built.join(''), round.word)}>Check the word</Button>
              )}
            </>
          )}

          {note && (
            <p className="el-phonics__note" role="status">{note}</p>
          )}
          {picked && (
            <Button onClick={advance}>{step + 1 === rounds.length ? 'See the score' : 'Next'}</Button>
          )}
        </>
      )}
    </section>
  );
};

export default Play;
