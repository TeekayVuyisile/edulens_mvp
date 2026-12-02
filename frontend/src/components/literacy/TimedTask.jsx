import { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import { LuCirclePause, LuCirclePlay, LuFlag, LuOctagonX, LuRotateCcw, LuTimer } from 'react-icons/lu';
import { formatScore, itemsOf, previewScore, SUBTASKS } from '../../lib/literacy';
import ItemGrid from './ItemGrid';

const clock = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const START = { phase: 'ready', incorrect: [], last: null, elapsed: 0, startedAt: null, seconds: null, discontinued: false };

/**
 * Runs one timed subtask (letters, words or the story):
 *   ready → running (tap mistakes; pause; "finished"; stop rule) →
 *   pick-last (time's up: tap the last item read) → review → onDone(result).
 */
const TimedTask = ({ content, onDone }) => {
  const def = SUBTASKS[content.subtask];
  const items = itemsOf(content);
  const limitMs = (content.time_limit_seconds ?? 60) * 1000;
  const stopAt = Math.min(def.stopAfter, items.length);
  const noun = def.itemNoun?.[0] ?? 'item';
  const [state, setState] = useState(START);
  const [now, setNow] = useState(() => Date.now());

  const elapsed = Math.min(limitMs, state.phase === 'running' ? state.elapsed + (now - state.startedAt) : state.elapsed);

  // Tick while running; when time is up, ask for the last item read.
  useEffect(() => {
    if (state.phase !== 'running') return undefined;
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setState((s) =>
        s.phase === 'running' && s.elapsed + (t - s.startedAt) >= limitMs
          ? { ...s, phase: 'pick-last', elapsed: limitMs, seconds: limitMs / 1000, last: null }
          : s
      );
    }, 200);
    return () => clearInterval(timer);
  }, [state.phase, limitMs]);

  const secondsSoFar = () => Math.min(limitMs / 1000, Math.max(1, Math.ceil(elapsed / 1000)));
  const start = () => {
    setNow(Date.now());
    setState((s) => ({ ...s, phase: 'running', startedAt: Date.now() }));
  };
  const pause = () => setState((s) => ({ ...s, phase: 'paused', elapsed: s.elapsed + (Date.now() - s.startedAt) }));
  const finish = () =>
    setState((s) => ({ ...s, phase: 'review', last: items.length - 1, seconds: secondsSoFar(), elapsed }));
  const firstAllWrong = stopAt > 0 && Array.from({ length: stopAt }, (_, i) => i).every((i) => state.incorrect.includes(i));
  const stopEarly = () =>
    setState((s) => ({
      ...s,
      phase: 'review',
      last: stopAt - 1,
      incorrect: Array.from({ length: stopAt }, (_, i) => i),
      seconds: secondsSoFar(),
      discontinued: true,
      elapsed,
    }));

  const toggleWrong = (index) =>
    setState((s) => ({
      ...s,
      incorrect: s.incorrect.includes(index) ? s.incorrect.filter((i) => i !== index) : [...s.incorrect, index],
    }));

  const onItem = (index) => {
    if (state.phase === 'pick-last') {
      // Marks after the last item read don't count.
      setState((s) => ({ ...s, last: index, incorrect: s.incorrect.filter((i) => i <= index) }));
    } else {
      toggleWrong(index);
    }
  };

  const result = state.last === null
    ? null
    : {
        subtask: content.subtask,
        seconds_used: state.seconds,
        last_attempted: state.last,
        incorrect: [...state.incorrect].sort((a, b) => a - b),
        discontinued: state.discontinued,
      };
  const preview = result && previewScore(content, result);

  const gridMode = {
    ready: 'idle',
    running: 'mark',
    paused: 'mark',
    'pick-last': 'pick-last',
    review: state.discontinued ? 'review' : 'correct',
  }[state.phase];

  return (
    <div className="d-grid gap-3">
      <div className="el-timer-bar" aria-label="Timer">
        <div className={`el-timer ${state.phase === 'running' && limitMs - elapsed <= 10000 ? 'is-ending' : ''}`} role="timer" aria-live="off">
          <LuTimer aria-hidden="true" />
          <span className="tabular-nums">{clock(limitMs - elapsed)}</span>
          <span className="visually-hidden"> left</span>
        </div>
        <div className="el-timer-bar__actions">
          {state.phase === 'ready' && (
            <Button size="lg" onClick={start} className="d-inline-flex align-items-center gap-2">
              <LuCirclePlay aria-hidden="true" /> Start the timer
            </Button>
          )}
          {state.phase === 'running' && (
            <Button variant="outline-secondary" onClick={pause} className="d-inline-flex align-items-center gap-2">
              <LuCirclePause aria-hidden="true" /> Pause
            </Button>
          )}
          {state.phase === 'paused' && (
            <Button onClick={start} className="d-inline-flex align-items-center gap-2">
              <LuCirclePlay aria-hidden="true" /> Carry on
            </Button>
          )}
          {(state.phase === 'running' || state.phase === 'paused') && (
            <Button variant="outline-primary" onClick={finish} className="d-inline-flex align-items-center gap-2">
              <LuFlag aria-hidden="true" /> Learner finished
            </Button>
          )}
        </div>
      </div>

      <div className="el-task-hint" role="status">
        {state.phase === 'ready' && `Start the timer when the learner reads the first ${noun}. Tap any ${noun} they read wrongly or skip.`}
        {state.phase === 'running' && `Tap any ${noun} the learner reads wrongly or skips. Tap it again to undo.`}
        {state.phase === 'paused' && 'Paused. Carry on when the learner is ready.'}
        {state.phase === 'pick-last' && (
          <strong>{`Time’s up. Tap the last ${noun} the learner read.`}</strong>
        )}
        {state.phase === 'review' &&
          (state.discontinued
            ? `Stopped: the first ${stopAt} were all wrong, so the score is 0.`
            : `Check the marks. You can still tap a ${noun} to fix a mistake.`)}
      </div>

      {firstAllWrong && !state.discontinued && (state.phase === 'running' || state.phase === 'paused') && (
        <div className="el-stop-rule" role="alert">
          <span>{`The first ${stopAt} were all wrong. Stop here, thank the learner and move on.`}</span>
          <Button variant="danger" size="sm" onClick={stopEarly} className="d-inline-flex align-items-center gap-1">
            <LuOctagonX aria-hidden="true" /> Stop this task
          </Button>
        </div>
      )}

      <ItemGrid subtask={content.subtask} items={items} incorrect={state.incorrect} last={state.last} mode={gridMode} onItem={onItem} />

      {(state.phase === 'pick-last' || state.phase === 'review') && result && (
        <div className="el-task-footer">
          <p className="mb-0" aria-live="polite">
            <strong>{formatScore(content.subtask, preview.score)}</strong>
            <span className="text-body-secondary">
              {' '}
              · {preview.correct} of {preview.attempted} correct in {result.seconds_used} s
            </span>
          </p>
          <div className="d-flex flex-wrap gap-2">
            {state.phase === 'review' && !state.discontinued && (
              <Button variant="outline-secondary" onClick={() => setState((s) => ({ ...s, phase: 'pick-last' }))}>
                Change the last {noun}
              </Button>
            )}
            <Button variant="outline-secondary" onClick={() => setState(START)} className="d-inline-flex align-items-center gap-1">
              <LuRotateCcw aria-hidden="true" /> Start again
            </Button>
            {state.phase === 'review' ? (
              <Button onClick={() => onDone(result)}>Save and continue</Button>
            ) : (
              <Button onClick={() => setState((s) => ({ ...s, phase: 'review' }))}>Done</Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TimedTask;
