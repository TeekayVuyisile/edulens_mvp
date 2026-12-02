import { useId, useState } from 'react';
import { Button, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel } from '../../../lib/format';
import { TEACHING_LANGUAGES } from '../../../lib/languages';
import FormAlert from '../../../components/ui/FormAlert';

const GRADES = ['R', '1', '2', '3'];

/** A new literacy form, or a draft's details. onSaved receives the mutation result. */
const FormDetailsModal = ({ form, onClose, onSaved }) => {
  const titleId = useId();
  const save = useMutation();
  const [values, setValues] = useState({
    title: form?.title ?? '',
    language: form?.language ?? 'English',
    grade_level: form?.grade_level ?? '1',
    source: form?.source ?? '',
    licence: form?.licence ?? '',
  });
  const set = (field) => (e) => setValues({ ...values, [field]: e.target.value });
  const field = (name) => ({ isInvalid: Boolean(save.fieldErrors[name]) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const body = { ...values, source: values.source.trim() || null, licence: values.licence.trim() || null };
    const result = form
      ? await save.run('put', `/api/super-admin/literacy/forms/${form.form_id}`, body)
      : await save.run('post', '/api/super-admin/literacy/forms', body);
    if (result.ok) onSaved(result);
  };

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered>
      <Form onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            {form ? 'Form details' : 'New literacy form'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{save.error}</FormAlert>
          <Form.Group className="mb-3" controlId="form-title">
            <Form.Label>Title</Form.Label>
            <Form.Control value={values.title} onChange={set('title')} placeholder="e.g. English Grade 1 · Form B" autoFocus {...field('title')} />
            <Form.Control.Feedback type="invalid">{save.fieldErrors.title}</Form.Control.Feedback>
          </Form.Group>
          <Row className="g-3 mb-3">
            <Col sm={7}>
              <Form.Group controlId="form-language">
                <Form.Label>Language</Form.Label>
                <Form.Select value={values.language} onChange={set('language')} {...field('language')}>
                  {TEACHING_LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </Form.Select>
                <Form.Control.Feedback type="invalid">{save.fieldErrors.language}</Form.Control.Feedback>
              </Form.Group>
            </Col>
            <Col sm={5}>
              <Form.Group controlId="form-grade">
                <Form.Label>Grade</Form.Label>
                <Form.Select value={values.grade_level} onChange={set('grade_level')} {...field('grade_level')}>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {gradeLabel(g)}
                    </option>
                  ))}
                </Form.Select>
                <Form.Control.Feedback type="invalid">{save.fieldErrors.grade_level}</Form.Control.Feedback>
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-3" controlId="form-source">
            <Form.Label>
              Where the content comes from <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control value={values.source} onChange={set('source')} placeholder="e.g. Written by the teacher committee" {...field('source')} />
            <Form.Text className="text-body-secondary">Only use stories and word lists you have permission to use.</Form.Text>
            <Form.Control.Feedback type="invalid">{save.fieldErrors.source}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group controlId="form-licence">
            <Form.Label>
              Licence <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control value={values.licence} onChange={set('licence')} placeholder="e.g. CC BY 4.0" {...field('licence')} />
            <Form.Control.Feedback type="invalid">{save.fieldErrors.licence}</Form.Control.Feedback>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={save.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {form ? 'Save details' : 'Create form'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default FormDetailsModal;
