import { useId, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import { useMutation } from '../../../hooks/useMutation';
import { passageWords, SUBTASKS } from '../../../lib/literacy';
import FormAlert from '../../../components/ui/FormAlert';

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

/** Content as the editor shows it: grids as rows of ten, first sounds as "word = sound" lines. */
const toEditor = (subtask, content) => ({
  instructions: content?.instructions ?? '',
  time_limit_seconds: String(content?.time_limit_seconds ?? 60),
  itemsText:
    SUBTASKS[subtask].kind === 'sounds'
      ? (content?.items ?? []).map((i) => `${i.word} = ${i.sound}`).join('\n')
      : chunk(content?.items ?? [], 10).map((row) => row.join(' ')).join('\n'),
  passage: content?.passage ?? '',
  questions: content?.questions?.length ? content.questions.map((q) => ({ ...q, after_word: String(q.after_word ?? '') })) : [{ prompt: '', answer: '', after_word: '' }],
});

const toBody = (subtask, values) => {
  const { kind } = SUBTASKS[subtask];
  const body = { instructions: values.instructions.trim() || null };
  if (kind === 'grid' || kind === 'passage') body.time_limit_seconds = Number(values.time_limit_seconds) || null;
  if (kind === 'grid') body.items = values.itemsText.split(/\s+/).filter(Boolean);
  if (kind === 'sounds') {
    body.items = values.itemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [word = '', sound = ''] = line.split('=').map((part) => part.trim());
        return { word, sound };
      });
  }
  if (kind === 'passage' || kind === 'listening') body.passage = values.passage;
  if (kind === 'questions' || kind === 'listening') {
    body.questions = values.questions.map((q) => ({
      prompt: q.prompt,
      answer: q.answer,
      ...(kind === 'questions' && { after_word: Number.parseInt(q.after_word, 10) || null }),
    }));
  }
  return body;
};

/** Adds or edits one subtask of a draft form. `oralPassage` is the form's oral reading story. */
const SubtaskModal = ({ form, subtask, oralPassage, onClose, onSaved }) => {
  const titleId = useId();
  const def = SUBTASKS[subtask];
  const existing = form.subtasks.find((s) => s.subtask === subtask);
  const [values, setValues] = useState(() => toEditor(subtask, existing));
  const save = useMutation();
  const errors = save.fieldErrors;
  const set = (field) => (e) => setValues({ ...values, [field]: e.target.value });
  const storyWords = passageWords(oralPassage);

  const setQuestion = (index, field, value) =>
    setValues({ ...values, questions: values.questions.map((q, i) => (i === index ? { ...q, [field]: value } : q)) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await save.run('put', `/api/super-admin/literacy/forms/${form.form_id}/subtasks/${subtask}`, toBody(subtask, values));
    if (result.ok) onSaved(result.message);
  };

  const itemCount =
    def.kind === 'sounds'
      ? values.itemsText.split('\n').filter((l) => l.trim()).length
      : values.itemsText.split(/\s+/).filter(Boolean).length;

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered size="lg" scrollable>
      <Form onSubmit={handleSubmit} noValidate className="d-flex flex-column overflow-hidden">
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            {existing ? 'Edit' : 'Add'} {def.label.toLowerCase()}
            <div className="small fw-normal text-body-secondary mt-1">{def.description}</div>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{save.error}</FormAlert>

          {(def.kind === 'grid' || def.kind === 'sounds') && (
            <Form.Group className="mb-3" controlId="subtask-items">
              <Form.Label>{def.kind === 'sounds' ? 'Words and their first sounds' : `The ${def.itemNoun[1]}, in reading order`}</Form.Label>
              <Form.Control
                as="textarea"
                rows={def.kind === 'sounds' ? 8 : 10}
                className="font-monospace"
                value={values.itemsText}
                onChange={set('itemsText')}
                isInvalid={Boolean(errors.items)}
                aria-describedby="subtask-items-hint"
                autoFocus
              />
              <Form.Text id="subtask-items-hint" className="text-body-secondary d-block">
                {def.kind === 'sounds'
                  ? `One per line, like “map = /m/”. ${itemCount} so far.`
                  : `Separate them with spaces; the learner reads across each line. ${itemCount} so far.`}
              </Form.Text>
              <Form.Control.Feedback type="invalid">{errors.items}</Form.Control.Feedback>
            </Form.Group>
          )}

          {(def.kind === 'passage' || def.kind === 'listening') && (
            <Form.Group className="mb-3" controlId="subtask-passage">
              <Form.Label>{def.kind === 'passage' ? 'The story the learner reads' : 'The story the teacher reads aloud'}</Form.Label>
              <Form.Control
                as="textarea"
                rows={6}
                value={values.passage}
                onChange={set('passage')}
                isInvalid={Boolean(errors.passage)}
                aria-describedby="subtask-passage-hint"
                autoFocus
              />
              <Form.Text id="subtask-passage-hint" className="text-body-secondary d-block">
                {passageWords(values.passage).length} words. Use a story you wrote or have permission to use.
              </Form.Text>
              <Form.Control.Feedback type="invalid">{errors.passage}</Form.Control.Feedback>
            </Form.Group>
          )}

          {(def.kind === 'grid' || def.kind === 'passage') && (
            <Form.Group className="mb-3 el-literacy-time" controlId="subtask-time">
              <Form.Label>Time limit (seconds)</Form.Label>
              <Form.Control
                type="number"
                min={15}
                max={300}
                inputMode="numeric"
                value={values.time_limit_seconds}
                onChange={set('time_limit_seconds')}
                isInvalid={Boolean(errors.time_limit_seconds)}
              />
              <Form.Control.Feedback type="invalid">{errors.time_limit_seconds}</Form.Control.Feedback>
            </Form.Group>
          )}

          {(def.kind === 'questions' || def.kind === 'listening') && (
            <fieldset className="mb-3">
              <legend className="form-label fs-6 mb-1">Questions</legend>
              {def.kind === 'questions' && (
                <p className="small text-body-secondary mb-2">
                  For each question, give the word the learner must reach to answer it (the story has {storyWords.length} words). Questions on
                  parts a learner didn’t reach aren’t asked.
                </p>
              )}
              {errors.questions && <div className="text-danger small mb-2" role="alert">{errors.questions}</div>}
              <ol className="el-literacy-questions">
                {values.questions.map((q, index) => {
                  const word = storyWords[Number.parseInt(q.after_word, 10) - 1];
                  const rowError = errors[`questions[${index}]`];
                  const wordError = errors[`questions[${index}].after_word`];
                  return (
                    <li key={index} className="el-literacy-questions__item">
                      <div className="el-literacy-questions__fields">
                        <Form.Group controlId={`question-${index}-prompt`}>
                          <Form.Label className="small">Question {index + 1}</Form.Label>
                          <Form.Control value={q.prompt} onChange={(e) => setQuestion(index, 'prompt', e.target.value)} isInvalid={Boolean(rowError)} />
                        </Form.Group>
                        <Form.Group controlId={`question-${index}-answer`}>
                          <Form.Label className="small">Expected answer</Form.Label>
                          <Form.Control value={q.answer} onChange={(e) => setQuestion(index, 'answer', e.target.value)} isInvalid={Boolean(rowError)} />
                        </Form.Group>
                        {def.kind === 'questions' && (
                          <Form.Group controlId={`question-${index}-word`} className="el-literacy-questions__word">
                            <Form.Label className="small">Answered by word</Form.Label>
                            <Form.Control
                              type="number"
                              min={1}
                              max={storyWords.length || undefined}
                              inputMode="numeric"
                              value={q.after_word}
                              onChange={(e) => setQuestion(index, 'after_word', e.target.value)}
                              isInvalid={Boolean(wordError)}
                              aria-describedby={`question-${index}-word-hint`}
                            />
                            <Form.Text id={`question-${index}-word-hint`} className="text-body-secondary">
                              {word ? `“${word}”` : ' '}
                            </Form.Text>
                          </Form.Group>
                        )}
                      </div>
                      {(rowError || wordError) && <div className="text-danger small mt-1">{rowError || wordError}</div>}
                      <Button
                        variant="link"
                        size="sm"
                        className="el-literacy-questions__remove"
                        onClick={() => setValues({ ...values, questions: values.questions.filter((_, i) => i !== index) })}
                        disabled={values.questions.length === 1}
                      >
                        <LuTrash2 aria-hidden="true" /> Remove question {index + 1}
                      </Button>
                    </li>
                  );
                })}
              </ol>
              <Button
                variant="outline-primary"
                size="sm"
                onClick={() => setValues({ ...values, questions: [...values.questions, { prompt: '', answer: '', after_word: '' }] })}
                disabled={values.questions.length >= 10}
                className="d-inline-flex align-items-center gap-1"
              >
                <LuPlus aria-hidden="true" /> Add a question
              </Button>
            </fieldset>
          )}

          <Form.Group controlId="subtask-instructions">
            <Form.Label>
              What the teacher says <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control as="textarea" rows={3} value={values.instructions} onChange={set('instructions')} isInvalid={Boolean(errors.instructions)} />
            <Form.Control.Feedback type="invalid">{errors.instructions}</Form.Control.Feedback>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={save.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Save {def.label.toLowerCase()}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default SubtaskModal;
