import { useId, useState } from 'react';
import { Button, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel } from '../../../lib/format';
import { TEACHING_LANGUAGES } from '../../../lib/languages';
import { GROUPINGS, STAGES, SUBTASK_KEYS, SUBTASKS } from '../../../lib/literacy';
import FormAlert from '../../../components/ui/FormAlert';

const GRADES = ['R', '1', '2', '3'];

/** A new learning activity, or an existing one's content. onSaved receives the mutation result. */
const ActivityModal = ({ activity, onClose, onSaved }) => {
  const titleId = useId();
  const save = useMutation();
  const [values, setValues] = useState({
    title: activity?.title ?? '',
    language: activity?.language ?? 'English',
    skill: activity?.skill ?? 'letter_sounds',
    stage: String(activity?.stage ?? 1),
    grades: activity?.grades ?? ['1'],
    minutes: String(activity?.minutes ?? 10),
    grouping: activity?.grouping ?? 'group',
    summary: activity?.summary ?? '',
    materials: activity?.materials ?? '',
    steps: (activity?.steps ?? []).join('\n'),
    home_tip: activity?.home_tip ?? '',
    source: activity?.source ?? '',
    licence: activity?.licence ?? '',
  });
  const set = (field) => (e) => setValues({ ...values, [field]: e.target.value });
  const toggleGrade = (g) =>
    setValues({ ...values, grades: values.grades.includes(g) ? values.grades.filter((x) => x !== g) : [...values.grades, g] });
  const invalid = (name) => ({ isInvalid: Boolean(save.fieldErrors[name]) });
  const feedback = (name) => <Form.Control.Feedback type="invalid">{save.fieldErrors[name]}</Form.Control.Feedback>;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const body = {
      ...values,
      stage: Number(values.stage),
      minutes: Number(values.minutes),
      grades: GRADES.filter((g) => values.grades.includes(g)),
      steps: values.steps.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    const result = activity
      ? await save.run('put', `/api/super-admin/literacy/activities/${activity.activity_id}`, body)
      : await save.run('post', '/api/super-admin/literacy/activities', body);
    if (result.ok) onSaved(result);
  };
  const gradesError = save.fieldErrors.grades ?? Object.entries(save.fieldErrors).find(([k]) => k.startsWith('grades['))?.[1];
  const stepsError = save.fieldErrors.steps ?? Object.entries(save.fieldErrors).find(([k]) => k.startsWith('steps['))?.[1];

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered size="lg">
      <Form onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            {activity ? `Edit ${activity.title}` : 'New activity'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{save.error}</FormAlert>
          <Form.Group className="mb-3" controlId="activity-title">
            <Form.Label>Title</Form.Label>
            <Form.Control value={values.title} onChange={set('title')} maxLength={120} autoFocus {...invalid('title')} />
            {feedback('title')}
          </Form.Group>
          <Row className="g-3 mb-3">
            <Col sm={4}>
              <Form.Group controlId="activity-language">
                <Form.Label>Language</Form.Label>
                <Form.Select value={values.language} onChange={set('language')} {...invalid('language')}>
                  {TEACHING_LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </Form.Select>
                {feedback('language')}
              </Form.Group>
            </Col>
            <Col sm={5}>
              <Form.Group controlId="activity-skill">
                <Form.Label>Skill</Form.Label>
                <Form.Select value={values.skill} onChange={set('skill')} {...invalid('skill')}>
                  {SUBTASK_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {SUBTASKS[key].label}
                    </option>
                  ))}
                </Form.Select>
                {feedback('skill')}
              </Form.Group>
            </Col>
            <Col sm={3}>
              <Form.Group controlId="activity-stage">
                <Form.Label>Stage</Form.Label>
                <Form.Select value={values.stage} onChange={set('stage')} {...invalid('stage')}>
                  {Object.entries(STAGES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Form.Select>
                {feedback('stage')}
              </Form.Group>
            </Col>
          </Row>
          <Row className="g-3 mb-3">
            <Col sm={5}>
              <fieldset>
                <legend className="form-label fs-6 mb-1">Grades</legend>
                <div className="d-flex flex-wrap gap-3">
                  {GRADES.map((g) => (
                    <Form.Check
                      key={g}
                      id={`activity-grade-${g}`}
                      label={gradeLabel(g)}
                      checked={values.grades.includes(g)}
                      onChange={() => toggleGrade(g)}
                      isInvalid={Boolean(gradesError)}
                    />
                  ))}
                </div>
                {gradesError && <div className="text-danger small mt-1">{gradesError}</div>}
              </fieldset>
            </Col>
            <Col sm={3}>
              <Form.Group controlId="activity-minutes">
                <Form.Label>Minutes</Form.Label>
                <Form.Control type="number" min={1} max={60} value={values.minutes} onChange={set('minutes')} {...invalid('minutes')} />
                {feedback('minutes')}
              </Form.Group>
            </Col>
            <Col sm={4}>
              <Form.Group controlId="activity-grouping">
                <Form.Label>Learners</Form.Label>
                <Form.Select value={values.grouping} onChange={set('grouping')} {...invalid('grouping')}>
                  {Object.entries(GROUPINGS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Form.Select>
                {feedback('grouping')}
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-3" controlId="activity-summary">
            <Form.Label>In one sentence</Form.Label>
            <Form.Control value={values.summary} onChange={set('summary')} maxLength={300} {...invalid('summary')} />
            {feedback('summary')}
          </Form.Group>
          <Form.Group className="mb-3" controlId="activity-materials">
            <Form.Label>
              Materials <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control value={values.materials} onChange={set('materials')} maxLength={500} {...invalid('materials')} />
            {feedback('materials')}
          </Form.Group>
          <Form.Group className="mb-3" controlId="activity-steps">
            <Form.Label>Steps</Form.Label>
            <Form.Control as="textarea" rows={6} value={values.steps} onChange={set('steps')} isInvalid={Boolean(stepsError)} />
            <Form.Text className="text-body-secondary">One step per line, in order (up to 12).</Form.Text>
            <Form.Control.Feedback type="invalid">{stepsError}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group className="mb-3" controlId="activity-home-tip">
            <Form.Label>
              Idea for parents <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control as="textarea" rows={2} value={values.home_tip} onChange={set('home_tip')} maxLength={400} {...invalid('home_tip')} />
            <Form.Text className="text-body-secondary">Shown on the parent portal while this activity is next on a child’s pathway.</Form.Text>
            {feedback('home_tip')}
          </Form.Group>
          <Row className="g-3">
            <Col sm={8}>
              <Form.Group controlId="activity-source">
                <Form.Label>
                  Where it comes from <span className="text-body-secondary fw-normal">(optional)</span>
                </Form.Label>
                <Form.Control value={values.source} onChange={set('source')} maxLength={255} {...invalid('source')} />
                {feedback('source')}
              </Form.Group>
            </Col>
            <Col sm={4}>
              <Form.Group controlId="activity-licence">
                <Form.Label>
                  Licence <span className="text-body-secondary fw-normal">(optional)</span>
                </Form.Label>
                <Form.Control value={values.licence} onChange={set('licence')} maxLength={60} {...invalid('licence')} />
                {feedback('licence')}
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={save.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {activity ? 'Save activity' : 'Add activity'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default ActivityModal;
