import { useState } from 'react';
import { Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/useAuth';
import { useDocumentTitle } from '../../hooks/useApi';
import FormAlert from '../../components/ui/FormAlert';

const DetailsForm = () => {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({ first_name: user.first_name ?? '', last_name: user.last_name ?? '', phone: user.phone ?? '' });
  const [state, setState] = useState({ pending: false, error: null, fieldErrors: {} });
  const field = (name) => ({
    value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
    isInvalid: Boolean(state.fieldErrors[name]),
  });

  const submit = async (e) => {
    e.preventDefault();
    setState({ pending: true, error: null, fieldErrors: {} });
    try {
      await updateProfile(form);
      toast.success('Your details were saved');
      setState({ pending: false, error: null, fieldErrors: {} });
    } catch (error) {
      const fieldErrors = Object.fromEntries((error.response?.data?.errors ?? []).map((x) => [x.path, x.msg]));
      setState({ pending: false, error: error.response?.data?.message ?? 'Couldn’t save your details', fieldErrors });
    }
  };

  return (
    <Form onSubmit={submit} noValidate className="el-panel__body">
      <FormAlert variant="danger">{Object.keys(state.fieldErrors).length ? null : state.error}</FormAlert>
      <Row className="g-3">
        <Col sm={6}>
          <Form.Group controlId="profile-first">
            <Form.Label>First name</Form.Label>
            <Form.Control {...field('first_name')} autoComplete="given-name" required />
            <Form.Control.Feedback type="invalid">{state.fieldErrors.first_name}</Form.Control.Feedback>
          </Form.Group>
        </Col>
        <Col sm={6}>
          <Form.Group controlId="profile-last">
            <Form.Label>Last name</Form.Label>
            <Form.Control {...field('last_name')} autoComplete="family-name" required />
            <Form.Control.Feedback type="invalid">{state.fieldErrors.last_name}</Form.Control.Feedback>
          </Form.Group>
        </Col>
        <Col sm={6}>
          <Form.Group controlId="profile-email">
            <Form.Label>Email address</Form.Label>
            <Form.Control value={user.email} readOnly plaintext aria-describedby="profile-email-help" />
            <Form.Text id="profile-email-help">To change it, ask your school administrator.</Form.Text>
          </Form.Group>
        </Col>
        <Col sm={6}>
          <Form.Group controlId="profile-phone">
            <Form.Label>
              Mobile number <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control {...field('phone')} type="tel" inputMode="tel" autoComplete="tel" />
            <Form.Control.Feedback type="invalid">{state.fieldErrors.phone}</Form.Control.Feedback>
          </Form.Group>
        </Col>
      </Row>
      <Button type="submit" className="mt-3" disabled={state.pending}>
        {state.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
        Save details
      </Button>
    </Form>
  );
};

/** Profile › Details: name and phone number (the email is set by the school). */
const ProfileDetails = () => {
  useDocumentTitle('My profile');
  return (
    <section className="el-panel" aria-labelledby="details-heading">
      <header className="el-panel__header">
        <div>
          <h2 id="details-heading" className="el-panel__title">
            Your details
          </h2>
          <p className="el-panel__subtitle">How your name appears to colleagues and parents.</p>
        </div>
      </header>
      <DetailsForm />
    </section>
  );
};

export default ProfileDetails;
