import { useId, useState } from 'react';
import { Button } from 'react-bootstrap';
import { LuOctagonX } from 'react-icons/lu';
import { formatScore, previewScore, SUBTASKS } from '../../lib/literacy';

const CHOICES = [
  { value: 'correct', label: 'Correct', tone: 'success' },
  { value: 'incorrect', label: 'Wrong', tone: 'danger' },
  { value: 'no_response', label: 'No answer', tone: 'secondary' },
];

/**
 * First sounds, reading comprehension or listening comprehension: the teacher marks each
 * answer. Reading comprehension only asks about the part of the story the learner reached
 * (`reachedWords`, from oral reading in the same sitting).
 */
const AnswerTask = ({ content, reachedWords = 0, onDone }) => {
  const groupId = useId();
  const def = SUBTASKS[content.subtask];
  const isSounds = def.kind === 'sounds';
  const items = isSounds ? content.items : content.questions;
  const asked = items.map((item) => def.kind !== 'questions' || item.after_word <= reachedWords);
  const [answers, setAnswers] = useState(() => items.map(() => null));
  const [discontinued, setDiscontinued] = useState(false);

  const stopAt = Math.min(def.stopAfter ?? 0, items.length);
  const firstAllWrong =
    isSounds && stopAt > 0 && answers.slice(0, stopAt).every((a) => a === 'incorrect' || a === 'no_response');
  const complete = discontinued || answers.every((a, i) => !asked[i] || a !== null);
  const result = {
    subtask: content.subtask,
    answers: answers.map((a, i) => (asked[i] && !(discontinued && i >= stopAt) ? a : null)),
    discontinued,
  };
  const preview = complete ? previewScore(content, result) : null;
  const notAsked = asked.filter((a) => !a).length;

  const choose = (index, value) => setAnswers((current) => current.map((a, i) => (i === index ? value : a)));

  return (
    <div className="d-grid gap-3">
      {def.kind === 'listening' && (
        <section className="el-read-aloud" aria-labelledby={`${groupId}-story`}>
          <h3 id={`${groupId}-story`} className="el-read-aloud__title">
            Read this story aloud once
          </h3>
          <p className="mb-0">{content.passage}</p>
        </section>
      )}
      {def.kind === 'questions' && notAsked > 0 && (
        <p className="el-task-hint mb-0">
          {notAsked === items.length
            ? 'The learner didn’t read far enough to answer any questions. Save to record that.'
            : `${notAsked} of the questions are about the part of the story the learner didn’t reach, so don’t ask them.`}
        </p>
      )}

      <ol className="el-answers">
        {items.map((item, index) => {
          const name = `${groupId}-${index}`;
          const skipped = discontinued && index >= stopAt;
          return (
            <li key={index} className={`el-answer ${!asked[index] || skipped ? 'is-not-asked' : ''}`}>
              <fieldset disabled={!asked[index] || skipped}>
                <legend className="el-answer__prompt">
                  <span className="el-answer__number">{index + 1}.</span>{' '}
                  {isSounds ? (
                    <>
                      <span className="fw-semibold">{item.word}</span>
                      <span className="el-answer__expected"> · first sound {item.sound}</span>
                    </>
                  ) : (
                    <>
                      {item.prompt}
                      <span className="el-answer__expected d-block">Answer: {item.answer}</span>
                    </>
                  )}
                </legend>
                {asked[index] && !skipped ? (
                  <div className="el-answer__choices">
                    {CHOICES.map((choice) => (
                      <span key={choice.value}>
                        <input
                          type="radio"
                          className="btn-check"
                          name={name}
                          id={`${name}-${choice.value}`}
                          checked={answers[index] === choice.value}
                          onChange={() => choose(index, choice.value)}
                        />
                        <label className={`btn btn-outline-${choice.tone}`} htmlFor={`${name}-${choice.value}`}>
                          {choice.label}
                        </label>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="el-answer__skipped mb-0">
                    {skipped ? 'Not asked: stopped early.' : 'Not asked: the learner didn’t read this far.'}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {firstAllWrong && !discontinued && answers.slice(stopAt).some((a) => a === null) && (
        <div className="el-stop-rule" role="alert">
          <span>{`The first ${stopAt} were all wrong. You can stop here and move on.`}</span>
          <Button variant="danger" size="sm" onClick={() => setDiscontinued(true)} className="d-inline-flex align-items-center gap-1">
            <LuOctagonX aria-hidden="true" /> Stop this task
          </Button>
        </div>
      )}

      <div className="el-task-footer">
        <p className="mb-0" aria-live="polite">
          {preview ? (
            <>
              <strong>{formatScore(content.subtask, preview.score)}</strong>
              <span className="text-body-secondary">
                {' '}
                · {preview.correct} of {preview.total} correct
              </span>
            </>
          ) : (
            <span className="text-body-secondary">Mark every {isSounds ? 'word' : 'question'} that was asked.</span>
          )}
        </p>
        <div className="d-flex flex-wrap gap-2">
          {discontinued && (
            <Button variant="outline-secondary" onClick={() => setDiscontinued(false)}>
              Undo stop
            </Button>
          )}
          <Button onClick={() => onDone(result)} disabled={!complete}>
            Save and continue
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AnswerTask;
