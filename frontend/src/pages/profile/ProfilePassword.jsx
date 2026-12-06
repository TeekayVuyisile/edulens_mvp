import { useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { LuInfo } from 'react-icons/lu';
import { useAuth } from '../../contexts/useAuth';
import { useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { tokenStore } from '../../lib/http';
import FormAlert from '../../components/ui/FormAlert';
import PasswordField from '../../components/ui/PasswordField';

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

/** Profile › Password: change it (signs out other devices). */
const ProfilePassword = () => {
  useDocumentTitle('Change password');
  const { user } = useAuth();
  return (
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
  );
};

export default ProfilePassword;
