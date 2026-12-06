import { useState } from 'react';
import { Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import { useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useMutation } from '../../../hooks/useMutation';
import FormAlert from '../../../components/ui/FormAlert';

const OfficerForm = ({ officer, onSaved }) => {
  const [form, setForm] = useState({ name: officer?.name ?? '', email: officer?.email ?? '', phone: officer?.phone ?? '' });
  const save = useMutation();
  const field = (name) => ({
    value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
    isInvalid: Boolean(save.fieldErrors[name]),
  });

  const submit = async (e) => {
    e.preventDefault();
    const result = await save.run('put', '/api/school-admin/privacy/information-officer', form);
    if (result.ok) onSaved(result.message);
  };

  return (
    <Form onSubmit={submit} noValidate className="el-panel__body">
      <FormAlert variant="danger">{Object.keys(save.fieldErrors).length ? null : save.error}</FormAlert>
      <Row className="g-3">
        <Col md={4}>
          <Form.Group controlId="officer-name">
            <Form.Label>Name</Form.Label>
            <Form.Control {...field('name')} placeholder="e.g. the principal" />
            <Form.Control.Feedback type="invalid">{save.fieldErrors.name}</Form.Control.Feedback>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group controlId="officer-email">
            <Form.Label>Email address</Form.Label>
            <Form.Control {...field('email')} type="email" />
            <Form.Control.Feedback type="invalid">{save.fieldErrors.email}</Form.Control.Feedback>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group controlId="officer-phone">
            <Form.Label>
              Phone <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control {...field('phone')} type="tel" />
            <Form.Control.Feedback type="invalid">{save.fieldErrors.phone}</Form.Control.Feedback>
          </Form.Group>
        </Col>
      </Row>
      <Button type="submit" className="mt-3" disabled={save.pending}>
        {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
        Save
      </Button>
    </Form>
  );
};

/** Privacy › Information Officer: who parents contact to see or correct their child’s information. */
const PrivacyOfficer = () => {
  const { data, reload } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="officer-heading">
      <header className="el-panel__header">
        <div>
          <h2 id="officer-heading" className="el-panel__title">
            Information Officer
          </h2>
          <p className="el-panel__subtitle">
            Parents contact this person to see or correct their child’s information. By default it is the principal.
          </p>
        </div>
        {!data.information_officer?.name && <span className="el-status-badge el-tone--warning">Not set</span>}
      </header>
      <OfficerForm
        officer={data.information_officer}
        onSaved={(message) => {
          toast.success(message);
          reload();
        }}
      />
    </section>
  );
};

export default PrivacyOfficer;
