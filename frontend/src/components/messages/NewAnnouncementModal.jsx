import { useId, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { useApi } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/useAuth';
import { ANNOUNCEMENT_MAX, newDeviceId } from '../../lib/messaging';
import FormAlert from '../ui/FormAlert';

const WHOLE_SCHOOL = 'school';

/**
 * Writes to the parents of one class. School admins can also write to every
 * parent at the school. Pass `classId` to start with a class chosen.
 */
const NewAnnouncementModal = ({ classId = '', onClose, onSent }) => {
  const titleId = useId();
  const { user } = useAuth();
  const isAdmin = user.role === 'school_admin';
  const { data } = useApi(isAdmin ? '/api/school-admin/classes' : '/api/teacher/classes');
  const classes = (data?.classes ?? []).filter((c) => c.is_active);
  const [form, setForm] = useState({ class_id: classId, title: '', body: '' });
  const [deviceId] = useState(newDeviceId);
  const send = useMutation();

  const field = (name) => ({
    value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
    isInvalid: Boolean(send.fieldErrors[name]),
  });

  const submit = async (e) => {
    e.preventDefault();
    const result = await send.run('post', '/api/messages/announcements', {
      id: deviceId,
      class_id: form.class_id === WHOLE_SCHOOL ? null : form.class_id || null,
      title: form.title,
      body: form.body,
    });
    if (result.ok) onSent(result.data.announcement, result.message);
  };

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered backdrop={send.pending ? 'static' : true}>
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            New announcement
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{Object.keys(send.fieldErrors).length ? null : send.error}</FormAlert>
          <Form.Group controlId="announcement-class" className="mb-3">
            <Form.Label>To the parents of</Form.Label>
            <Form.Select {...field('class_id')}>
              <option value="">Choose a class</option>
              {isAdmin && <option value={WHOLE_SCHOOL}>The whole school</option>}
              {classes.map((c) => (
                <option key={c.class_id} value={c.class_id}>
                  {c.class_name}
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">{send.fieldErrors.class_id}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group controlId="announcement-title" className="mb-3">
            <Form.Label>Title</Form.Label>
            <Form.Control {...field('title')} maxLength={150} placeholder="e.g. Library books go home on Fridays" />
            <Form.Control.Feedback type="invalid">{send.fieldErrors.title}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group controlId="announcement-body">
            <Form.Label>Message</Form.Label>
            <Form.Control {...field('body')} as="textarea" rows={6} maxLength={ANNOUNCEMENT_MAX} />
            <Form.Control.Feedback type="invalid">{send.fieldErrors.body}</Form.Control.Feedback>
            <Form.Text>Parents are notified in the app (and by email if the school has email set up).</Form.Text>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={send.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={send.pending || !form.class_id || !form.title.trim() || !form.body.trim()}>
            {send.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Send to parents
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default NewAnnouncementModal;
