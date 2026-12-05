import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LuVolume2 } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { newDeviceId } from '../../lib/messaging';
import { GAME_WORLDS, gameByKey, instructionFor, makeRounds, parseLevel, speak, speakAll } from '../../lib/phonics';
import { playEffect } from '../../lib/gameSounds';
import PhonicsPicture from '../../components/phonics/PhonicsPicture';
import GameStage from '../../components/games/GameStage';
import GameTile from '../../components/games/GameTile';
import ListenButton from '../../components/games/ListenButton';
import FeedbackSheet from '../../components/games/FeedbackSheet';
import GameEnd from '../../components/games/GameEnd';
import ZiziSays from '../../components/games/ZiziSays';
import EmptyState from '../../components/ui/EmptyState';
import FullPageLoader from '../../components/ui/FullPageLoader';

// Each game is its own little world with its own colours.

const RIGHT = ['Yes!', 'Well done!', 'Super!', 'You got it!', 'Brilliant!'];
const FOUND = ['You found it!', 'There it is!', 'Good trying!'];
// What Zizi shouts in the bubble on a win (the sheet below says "Yes!" / "You found it!").
const ZIZI_CHEERS = ['Woohoo!', 'Yay!', 'Hooray!', 'Go you!'];
const HINT_AFTER = 2; // misses before the right answer glows

/**
 * One phonics game, played full screen: five turns, then the score, which saves itself.
 * A wrong tap wobbles and can be tried again; after two misses the right answer glows.
 * The score counts turns won on the first try. Answers themselves are never stored.
 * `level` (1–3, from ?level=) sets the words and how many choices there are.
 */
const PlayGame = ({ role, level }) => {
  const { learnerId, game: gameKey } = useParams();
  const isParent = role === 'parent';
  const packQuery = useApi(isParent ? '/api/parent/phonics/pack' : '/api/teacher/phonics/pack');
  const personQuery = useApi(isParent ? `/api/parent/children/${learnerId}` : `/api/teacher/learners/${learnerId}`);
  const person = isParent ? personQuery.data?.child : personQuery.data?.learner;
  const mutation = useMutation();

  const [seed, setSeed] = useState(0); // a new value deals new rounds (play again)
  const [step, setStep] = useState(0);
  const [results, setResults] = useState([]); // 'right' | 'found' per finished turn
  const [misses, setMisses] = useState([]); // wrong picks this turn
  const [won, setWon] = useState(null); // the winning value once the turn is won
  const [heard, setHeard] = useState([]); // blend: sounds tapped
  const [built, setBuilt] = useState([]); // word builder: tile indexes placed
  const [shake, setShake] = useState(0); // word builder: bumps when a word is wrong
  const [speaking, setSpeaking] = useState(false);
  const [stars, setStars] = useState(0); // stars that have landed in the counter
  const [flights, setFlights] = useState([]); // stars on their way there
  const starsRef = useRef(null);
  const wonFrom = useRef(null); // where the winning tap was, so a star can fly from it
  const slotsRef = useRef(null);
  const landed = useRef(new Set()); // flights already counted (the exit animation reports again)
  const [save, setSave] = useState({ state: 'idle' });
  const session = useRef({ id: newDeviceId(), started: new Date().toISOString(), saved: false });

  const pack = packQuery.data?.pack;
  const game = gameByKey(pack, gameKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `seed` deals a fresh game
  const rounds = useMemo(() => (pack && game ? makeRounds(game.key, pack.words, { level }) : []), [pack, game, seed, level]);
  const round = rounds[step];
  const finished = rounds.length > 0 && step >= rounds.length;
  const correct = results.filter((r) => r === 'right').length;
  useDocumentTitle(game?.name ?? 'Phonics game');

  const wordFor = (id) => pack?.words.find((w) => w.id === id)?.word;
  const promptFor = useCallback(
    (r) => {
      if (!r || !game) return null;
      if (game.key === 'sound_match' || game.key === 'first_sound') return pack.spoken[r.sound];
      if (game.key === 'word_builder') return r.word;
      return null;
    },
    [game, pack]
  );

  const say = (lines) => {
    setSpeaking(true);
    speakAll(lines, { onDone: () => setSpeaking(false) });
  };

  // Each turn: let the tiles bounce in, then say the instruction (first turn) and the sound.
  useEffect(() => {
    if (!round) return undefined;
    const timer = setTimeout(() => {
      setSpeaking(true);
      speakAll([step === 0 ? instructionFor(game.key, level) : null, promptFor(round)], { onDone: () => setSpeaking(false) });
    }, 550);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per turn
  }, [round]);

  // Stop talking when the child leaves the game.
  useEffect(() => () => window.speechSynthesis?.cancel?.(), []);

  const saveScore = useCallback(async () => {
    setSave({ state: 'saving' });
    const url = isParent ? `/api/parent/children/${learnerId}/phonics/sessions` : `/api/teacher/learners/${learnerId}/phonics/sessions`;
    const result = await mutation.run('post', url, {
      id: session.current.id,
      game: game.key,
      level,
      correct,
      played: rounds.length,
      recorded_at: session.current.started,
    });
    setSave({ state: result.ok ? (result.data?.queued ? 'queued' : 'saved') : 'error' });
  }, [isParent, learnerId, mutation, game, level, correct, rounds.length]);

  // The score saves itself once, the moment the last turn is done.
  useEffect(() => {
    if (!finished || session.current.saved) return;
    session.current.saved = true;
    playEffect('finish');
    saveScore();
  }, [finished, saveScore]);

  // A first-try win sends a star flying from the tile to the counter.
  const launchStar = () => {
    const target = starsRef.current?.getBoundingClientRect();
    const from = wonFrom.current;
    if (!target || !from) {
      setStars((n) => n + 1);
      return;
    }
    const size = 40;
    setFlights((current) => [
      ...current,
      {
        id: `${seed}-${step}`,
        from: { x: from.left + from.width / 2 - size / 2, y: from.top + from.height / 2 - size / 2 },
        to: { x: target.left + 14 - size / 2, y: target.top + target.height / 2 - size / 2 },
      },
    ]);
  };

  const landStar = (id) => {
    if (landed.current.has(id)) return;
    landed.current.add(id);
    setFlights((current) => current.filter((f) => f.id !== id));
    playEffect('star', Math.min(stars, 6) * 2);
    setStars((n) => n + 1);
  };

  const winTurn = (value) => {
    setWon(value);
    setResults((current) => [...current, misses.length ? 'found' : 'right']);
    playEffect('right');
    if (!misses.length) setTimeout(launchStar, 380);
    const word = game.key === 'sound_match' ? wordFor(round.id) : round.word ?? wordFor(round.id);
    const lines = misses.length ? FOUND : RIGHT;
    say([lines[step % lines.length], word]);
  };

  const pick = (value, answer) => {
    if (won !== null || misses.includes(value)) return;
    if (value === answer) {
      winTurn(value);
    } else {
      setMisses((current) => [...current, value]);
      playEffect('wrong');
      say(['Try again.']);
    }
  };

  const next = () => {
    playEffect('whoosh');
    setWon(null);
    setMisses([]);
    setHeard([]);
    setBuilt([]);
    setStep((current) => current + 1);
  };

  const playAgain = () => {
    session.current = { id: newDeviceId(), started: new Date().toISOString(), saved: false };
    setSave({ state: 'idle' });
    setStars(0);
    setFlights([]);
    landed.current = new Set();
    setResults([]);
    setStep(0);
    setWon(null);
    setMisses([]);
    setHeard([]);
    setBuilt([]);
    setSeed((s) => s + 1);
  };

  // Word builder: once every slot is filled, check the word.
  useEffect(() => {
    if (game?.key !== 'word_builder' || !round || won !== null || built.length !== round.letters.length) return undefined;
    const word = built.map((i) => round.tiles[i]).join('');
    const timer = setTimeout(() => {
      if (word === round.word) {
        wonFrom.current = slotsRef.current?.getBoundingClientRect() ?? null;
        winTurn(word);
      } else {
        setMisses((current) => [...current, word]);
        setShake((s) => s + 1);
        playEffect('wrong');
        say(['Try again.']);
        setTimeout(() => setBuilt([]), 650);
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the word fills up
  }, [built]);

  if (packQuery.loading && !pack) return <FullPageLoader label="Loading the game…" />;

  const base = isParent ? '/parent/children' : '/teacher/learners';
  const gamesTo = `${base}/${learnerId}/games`;

  if (!game) {
    return (
      <EmptyState icon={LuVolume2} title="That game isn’t here" action={<Link to={gamesTo} className="btn btn-primary">Back to the games</Link>}>
        {packQuery.error}
      </EmptyState>
    );
  }

  const hinting = misses.length >= HINT_AFTER && won === null;
  const tileState = (value, answer) => {
    if (won !== null) return value === answer ? 'right' : 'faded';
    if (misses.includes(value)) return 'wrong';
    if (hinting && value === answer) return 'hint';
    return 'idle';
  };
  const lastTurn = step + 1 === rounds.length;
  const winWord = round && (game.key === 'sound_match' ? wordFor(round.id) : round.word ?? wordFor(round.id));

  const missed = misses.length > 0;
  const ziziLine = won !== null
    ? ZIZI_CHEERS[step % ZIZI_CHEERS.length]
    : hinting
      ? 'Look for the one that glows!'
      : missed
        ? 'Not that one. Try again!'
        : instructionFor(game.key, level);
  const ziziMood = won !== null ? 'cheer' : missed ? 'encourage' : speaking ? 'listening' : 'idle';

  const turn = round && (
    <motion.div
      key={`${seed}-${step}`}
      className="el-game__turn"
      initial={{ opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0, transition: { type: 'spring', stiffness: 260, damping: 26 } }}
      exit={{ opacity: 0, x: -60, transition: { duration: 0.18 } }}
    >
      {(game.key === 'sound_match' || game.key === 'first_sound') && (
        <ListenButton speaking={speaking} onClick={() => say([pack.spoken[round.sound]])} />
      )}

      {game.key === 'sound_match' && (
        <div className="el-game__tiles" role="group" aria-label="Letters">
          {round.choices.map((letter, i) => (
            <GameTile
              key={letter}
              index={i}
              state={tileState(letter, round.sound)}
              disabled={won !== null || misses.includes(letter)}
              onClick={(e) => {
                wonFrom.current = e.currentTarget.getBoundingClientRect();
                playEffect('tap');
                pick(letter, round.sound);
              }}
            >
              {letter}
            </GameTile>
          ))}
        </div>
      )}

      {game.key === 'first_sound' && (
        <div className="el-game__tiles el-game__tiles--pictures" role="group" aria-label="Pictures">
          {round.choices.map((word, i) => (
            <GameTile
              key={word.id}
              index={i}
              kind="picture"
              label={word.word}
              state={tileState(word.id, round.id)}
              disabled={won !== null || misses.includes(word.id)}
              onClick={(e) => {
                wonFrom.current = e.currentTarget.getBoundingClientRect();
                playEffect('tap');
                pick(word.id, round.id);
              }}
            >
              <PhonicsPicture name={word.picture} title={word.word} />
            </GameTile>
          ))}
        </div>
      )}

      {game.key === 'blend' && (
        <>
          <motion.div layout className={`el-game__sounds${heard.length === round.sounds.length ? ' is-blended' : ''}`} role="group" aria-label="Sounds">
            {round.sounds.map((letter, i) => (
              <motion.div layout key={letter + i} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
                <GameTile
                  index={i}
                  kind="sound"
                  className={heard.includes(i) ? 'is-heard' : ''}
                  pressed={heard.includes(i)}
                  label={`Sound ${letter}`}
                  onClick={() => {
                    playEffect('tap');
                    speak(pack.spoken[letter]);
                    if (!heard.includes(i)) {
                      const now = [...heard, i];
                      setHeard(now);
                      if (now.length === round.sounds.length) setTimeout(() => playEffect('whoosh'), 250);
                    }
                  }}
                >
                  {letter}
                </GameTile>
              </motion.div>
            ))}
          </motion.div>
          <AnimatePresence>
            {heard.length === round.sounds.length && (
              <motion.div
                className="el-game__tiles el-game__tiles--words"
                role="group"
                aria-label="Words"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {round.choices.map((word, i) => (
                  <GameTile
                    key={word.id}
                    index={i + 1}
                    kind="word"
                    state={tileState(word.id, round.id)}
                    disabled={won !== null || misses.includes(word.id)}
                    onClick={(e) => {
                      wonFrom.current = e.currentTarget.getBoundingClientRect();
                      playEffect('tap');
                      pick(word.id, round.id);
                    }}
                  >
                    {word.word}
                  </GameTile>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {game.key === 'word_builder' && (
        <>
          <motion.div
            className="el-game__picture"
            initial={{ scale: 0, rotate: -12 }}
            animate={won !== null ? { scale: [1, 1.15, 1], rotate: [0, -6, 6, 0] } : { scale: 1, rotate: 0 }}
            transition={won !== null ? { duration: 0.6 } : { type: 'spring', stiffness: 260, damping: 15 }}
          >
            <button type="button" className="el-game__picture-btn" onClick={() => say([round.word])} aria-label={`Hear the word ${round.word}`}>
              <PhonicsPicture name={round.picture} title={round.word} />
            </button>
          </motion.div>
          <motion.div
            key={shake}
            ref={slotsRef}
            className={`el-game__slots${won !== null ? ' is-won' : ''}`}
            aria-label="The word so far"
            role="group"
            animate={shake ? { x: [0, -12, 12, -8, 8, 0] } : undefined}
            transition={{ duration: 0.45 }}
          >
            {round.letters.map((_, i) => {
              const tile = built[i];
              const letter = tile === undefined ? null : round.tiles[tile];
              return (
                <button
                  key={i}
                  type="button"
                  className={`el-game-slot${letter ? ' is-filled' : ''}`}
                  disabled={won !== null || !letter}
                  onClick={() => {
                    playEffect('tap');
                    setBuilt((current) => current.slice(0, i));
                  }}
                  aria-label={letter ? `Take out ${letter}` : 'Empty space'}
                >
                  <AnimatePresence>
                    {letter && (
                      <motion.span
                        key={tile}
                        className="el-game-slot__letter"
                        initial={{ y: 110, scale: 0.4, opacity: 0, rotate: 20 }}
                        animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
                        exit={{ y: 80, scale: 0.4, opacity: 0, transition: { duration: 0.2 } }}
                        transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                      >
                        {letter}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              );
            })}
          </motion.div>
          <div className="el-game__tiles el-game__tiles--tray" role="group" aria-label="Letters">
            {round.tiles.map((letter, i) => {
              const used = built.includes(i);
              const wanted = round.letters[built.length];
              const onTrack = built.every((t, k) => round.tiles[t] === round.letters[k]);
              const hint = hinting && onTrack && !used && letter === wanted && round.tiles.findIndex((l, k) => l === wanted && !built.includes(k)) === i;
              return (
                <GameTile
                  key={i}
                  index={i}
                  state={won !== null ? 'faded' : used ? 'used' : hint ? 'hint' : 'idle'}
                  disabled={won !== null || used || built.length >= round.letters.length}
                  onClick={() => {
                    playEffect('tap');
                    speak(pack.spoken[letter]);
                    setBuilt((current) => [...current, i]);
                  }}
                >
                  {letter}
                </GameTile>
              );
            })}
          </div>
        </>
      )}
    </motion.div>
  );

  return (
    <GameStage
      world={GAME_WORLDS[game.key] ?? 'sky'}
      title={game.name}
      level={level}
      player={person?.first_name}
      exitTo={gamesTo}
      step={step}
      total={rounds.length}
      results={results}
      stars={stars}
      starsRef={starsRef}
      flights={flights}
      onLand={landStar}
      footer={
        <FeedbackSheet
          open={won !== null && !finished}
          tone={misses.length ? 'found' : 'right'}
          line={(misses.length ? FOUND : RIGHT)[step % (misses.length ? FOUND : RIGHT).length]}
          detail={
            game.key === 'sound_match'
              ? `${round?.sound} — as in ${winWord}`
              : game.key === 'first_sound'
                ? `${winWord} — ${round?.end ? 'ends' : 'starts'} with ${round?.sound}`
                : winWord
          }
          nextLabel={lastTurn ? 'Finish' : 'Next'}
          onNext={next}
        />
      }
    >
      {finished ? (
        <GameEnd
          correct={correct}
          played={rounds.length}
          save={save}
          onRetrySave={saveScore}
          onPlayAgain={playAgain}
          gamesTo={gamesTo}
          // The play map uses this to send the new stars into the jar.
          gamesState={{ finished: { game: game.key, level, correct, played: rounds.length, queued: save.state === 'queued' } }}
          nextLevelTo={level < 3 ? `${gamesTo}/${game.key}?level=${level + 1}` : null}
          level={level}
          nextLearnerTo={!isParent && person?.current_class_id ? `/teacher/classes/${person.current_class_id}` : null}
        />
      ) : (
        <>
          <ZiziSays
            mood={ziziMood}
            beat={won !== null ? step : misses.length}
            text={ziziLine}
            tone={won !== null ? 'right' : missed ? 'try' : 'plain'}
          />
          <AnimatePresence mode="wait">{turn}</AnimatePresence>
        </>
      )}
    </GameStage>
  );
};

/** A new level (or game) starts fresh, so the game is keyed by both. */
const Play = (props) => {
  const { game } = useParams();
  const [params] = useSearchParams();
  const level = parseLevel(params.get('level'));
  return <PlayGame key={`${game}-${level}`} {...props} level={level} />;
};

export default Play;
