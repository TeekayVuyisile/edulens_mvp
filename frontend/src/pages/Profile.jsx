import { useState } from 'react';
import { Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { LuInfo } from 'react-icons/lu';
import { useAuth } from '../contexts/useAuth';
import { useDocumentTitle } from '../hooks/useApi';
import { useMutation } from '../hooks/useMutation';
import { ROLE_LABELS } from '../config/navigation';
import { tokenStore } from '../lib/http';
import PageHeader from '../components/ui/PageHeader';
import FormAlert from '../components/ui/FormAlert';
import PasswordField from '../components/ui/PasswordField';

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

const PasswordForm = ({ demo }) => {
  const blank = { current_password: '', new_password: '', confirm: '' };
  const [form, setForm] = useState(blank);
  const [mismatch, setMismatch] = useState(false);
  const save = useMutation();
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  if (demo) {
    return (
      <p className="el-hint m-3">
        <LuInfo aria-hidden="true" /> Demo accounts are shared by everyone trying Edulens, so their password can’t be changed.
      </p>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    if (form.new_password !== form.confirm) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    const result = await save.run('post', '/api/auth/change-password', {
      current_password: form.current_password,
      new_password: form.new_password,
    });
    if (result.ok) {
      // Other devices are signed out; this one continues with the new token.
      tokenStore.set(result.data.token);
      setForm(blank);
      toast.success(result.message);
    }
  };

  return (
    <Form onSubmit={submit} noValidate className="el-panel__body el-password-form">
      <FormAlert variant="danger">{Object.keys(save.fieldErrors).length ? null : save.error}</FormAlert>
      <PasswordField
        label="Current password"
        name="current_password"
        autoComplete="current-password"
        value={form.current_password}
        onChange={set('current_password')}
        error={save.fieldErrors.current_password}
      />
      <PasswordField
        label="New password"
        name="new_password"
        autoComplete="new-password"
        value={form.new_password}
        onChange={set('new_password')}
        hint="At least 8 characters."
        error={save.fieldErrors.new_password}
      />
      <PasswordField
        label="Confirm the new password"
        name="confirm"
        autoComplete="new-password"
        value={form.confirm}
        onChange={set('confirm')}
        error={mismatch ? 'The two new passwords don’t match' : null}
      />
      <Button type="submit" disabled={save.pending || !form.current_password || !form.new_password}>
        {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
        Change password
      </Button>
    </Form>
  );
};

/** The signed-in user's own details and password. */
const Profile = () => {
  useDocumentTitle('My profile');
  const { user } = useAuth();

  return (
    <>
      <PageHeader
        title="My profile"
        description={[ROLE_LABELS[user.role], user.school_name].filter(Boolean).join(' · ')}
      />
      <div className="el-stack">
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
        <section className="el-panel" aria-labelledby="password-heading">
          <header className="el-panel__header">
            <div>
              <h2 id="password-heading" className="el-panel__title">
                Password
              </h2>
              <p className="el-panel__subtitle">Changing it signs you out on your other devices.</p>
            </div>
          </header>
          <PasswordForm demo={user.is_demo} />
        </section>
      </div>
    </>
  );
};

export default Profile;
