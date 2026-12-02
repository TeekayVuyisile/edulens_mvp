import { useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuCheck, LuChevronLeft, LuChevronRight, LuTablet } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { fullName } from '../../lib/format';
import { newDeviceId } from '../../lib/messaging';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import FullPageLoader from '../../components/ui/FullPageLoader';

/** Right-hand column for matching, rotated so no pair lines up. Same idea as the printed sheet. */
const rotated = (pairs) => (pairs.length < 2 ? pairs : [...pairs.slice(1), pairs[0]]);

const WorksheetPlay = () => {
  const { worksheetId } = useParams();
  const { data, loading, error, reload } = useApi(`/api/teacher/worksheets/library/${worksheetId}`);
  const worksheet = data?.worksheet;
  useDocumentTitle(worksheet?.worksheet_title ? `Do: ${worksheet.worksheet_title}` : 'Worksheet');
  const classesQuery = useApi(worksheet && !worksheet.set_class_id ? '/api/teacher/classes' : null);
  const [classId, setClassId] = useState(null);
  const chosenClass = worksheet?.set_class_id || classId;
  const classQuery = useApi(chosenClass ? `/api/teacher/classes/${chosenClass}` : null);
  const [learnerId, setLearnerId] = useState('');
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [saved, setSaved] = useState(null);
  const [attemptId] = useState(() => newDeviceId());
  const save = useMutation();

  if (loading && !data) return <FullPageLoader />;
  if (error && !data) {
    return (
      <EmptyState icon={LuTablet} title="Couldn’t open this worksheet" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }
  if (!worksheet?.content) {
    return (
      <EmptyState icon={LuTablet} title="This worksheet can’t be done on a device">
        It was saved before worksheets were stored safely. Make a new one instead.
      </EmptyState>
    );
  }

  const questions = worksheet.content.questions;
  const learners = classQuery.data?.learners ?? [];
  const learner = learners.find((item) => item.learner_id === learnerId);
  const backTo = worksheet.set_id ? `/teacher/worksheets/sets/${worksheet.set_id}` : `/teacher/worksheets/${worksheetId}`;

  const setAnswer = (value) => setAnswers((current) => {
    const next = [...current];
    next[step] = value;
    return next;
  });

  const submit = async () => {
    const result = await save.run('post', `/api/teacher/worksheets/library/${worksheetId}/attempts`, {
      id: attemptId,
      learner_id: learnerId,
      answers,
      recorded_at: new Date().toISOString(),
    });
    if (result.ok) {
      setSaved(result.data);
      toast.success(result.message || 'Answers saved');
    }
  };

  const question = questions[step];
  const current = answers[step];
  const answered = question?.type === 'matching'
    ? Array.isArray(current) && current.length === question.pairs.length && current.every((pair) => pair?.right)
    : typeof current === 'string' && current.trim() !== '';

  return (
    <>
      <PageHeader
        back={{ to: backTo, label: worksheet.set_id ? 'Worksheet set' : 'Worksheet' }}
        title={worksheet.worksheet_title}
        description={
          saved && learner
            ? `${fullName(learner)}’s answers are saved.`
            : started && learner
              ? `${fullName(learner)} is answering. You stay signed in.`
              : 'A learner taps the answers on this device. You stay signed in.'
        }
      />

      {saved ? (
        <section className="el-panel" aria-labelledby="ws-score-heading">
          <h2 id="ws-score-heading" className="el-panel__title">
            {saved.attempt.marks_obtained} of {saved.attempt.total_marks}
          </h2>
          <ul className="el-ws-score">
            {saved.results.map((result, index) => (
              <li key={index}>
                <span className={result.correct ? 'el-ws-score__ok' : 'el-ws-score__next'}>{result.correct ? 'Correct' : 'Have another look'}</span>
                {' '}Question {index + 1}
              </li>
            ))}
          </ul>
          <Button as={Link} to={backTo} variant="light">Back to the worksheet</Button>
        </section>
      ) : !started ? (
        <section className="el-panel">
          <Form onSubmit={(e) => { e.preventDefault(); setStarted(true); setAnswers(questions.map((item) => (item.type === 'matching' ? item.pairs.map((pair) => ({ left: pair.left, right: '' })) : ''))); }}>
            {!worksheet.set_class_id && (
              <Form.Group controlId="play-class" className="mb-3">
                <Form.Label>Class</Form.Label>
                <Form.Select value={classId ?? ''} onChange={(e) => { setClassId(e.target.value); setLearnerId(''); }} required>
                  <option value="">Choose a class</option>
                  {(classesQuery.data?.classes ?? []).map((klass) => (
                    <option key={klass.class_id} value={klass.class_id}>{klass.class_name}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}
            <Form.Group controlId="play-learner" className="mb-3">
              <Form.Label>Learner</Form.Label>
              <Form.Select value={learnerId} onChange={(e) => setLearnerId(e.target.value)} required disabled={!chosenClass}>
                <option value="">Choose a learner</option>
                {learners.map((item) => (
                  <option key={item.learner_id} value={item.learner_id}>{fullName(item)}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Button type="submit" disabled={!learnerId}>Start</Button>
          </Form>
        </section>
      ) : (
        <section className="el-panel" aria-labelledby="ws-q-heading">
          <p className="el-cell-secondary mb-2">Question {step + 1} of {questions.length}</p>
          <h2 id="ws-q-heading" className="h4">{question.type === 'fill_in_blank' ? question.prompt.replaceAll('___', '____') : question.prompt}</h2>
          <FormAlert variant="danger">{save.error}</FormAlert>
          <QuestionInput question={question} value={current} onChange={setAnswer} />
          <div className="d-flex flex-wrap gap-2 mt-4">
            <Button variant="light" onClick={() => setStep((n) => n - 1)} disabled={step === 0} className="d-inline-flex align-items-center gap-1">
              <LuChevronLeft aria-hidden="true" /> Back
            </Button>
            {step < questions.length - 1 ? (
              <Button onClick={() => setStep((n) => n + 1)} disabled={!answered} className="d-inline-flex align-items-center gap-1">
                Next <LuChevronRight aria-hidden="true" />
              </Button>
            ) : (
              <Button onClick={submit} disabled={!answered || save.pending || answers.some((answer, index) => !isAnswered(questions[index], answer))} className="d-inline-flex align-items-center gap-1">
                {save.pending ? <Spinner size="sm" aria-hidden="true" /> : <LuCheck aria-hidden="true" />}
                Save answers
              </Button>
            )}
          </div>
        </section>
      )}
    </>
  );
};

const isAnswered = (question, value) => (
  question.type === 'matching'
    ? Array.isArray(value) && value.length === question.pairs.length && value.every((pair) => pair?.right)
    : typeof value === 'string' && value.trim() !== ''
);

const QuestionInput = ({ question, value, onChange }) => {
  if (question.type === 'multiple_choice' || question.type === 'true_false') {
    const options = question.type === 'true_false' ? ['True', 'False'] : question.options;
    return (
      <div role="group" aria-label="Answers" className="el-ws-choices">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            variant={value === option ? 'primary' : 'light'}
            aria-pressed={value === option}
            className="el-ws-choice"
            onClick={() => onChange(option)}
          >
            {option}
          </Button>
        ))}
      </div>
    );
  }
  if (question.type === 'matching') {
    const rights = rotated(question.pairs).map((pair) => pair.right);
    return (
      <div className="el-ws-choices">
        {question.pairs.map((pair, index) => (
          <Form.Group key={pair.left} controlId={`match-${index}`}>
            <Form.Label>Match “{pair.left}”</Form.Label>
            <Form.Select
              value={value?.[index]?.right ?? ''}
              onChange={(e) => onChange(value.map((item, i) => (i === index ? { ...item, right: e.target.value } : item)))}
            >
              <option value="">Choose</option>
              {rights.map((right) => (
                <option key={right} value={right}>{right}</option>
              ))}
            </Form.Select>
          </Form.Group>
        ))}
      </div>
    );
  }
  return (
    <Form.Group controlId="ws-written">
      <Form.Label>Answer</Form.Label>
      <Form.Control value={value ?? ''} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
    </Form.Group>
  );
};

export default WorksheetPlay;
