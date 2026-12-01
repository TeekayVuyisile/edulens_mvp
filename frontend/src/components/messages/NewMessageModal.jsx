import { useEffect, useId, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { LuInfo } from 'react-icons/lu';
import { useApi, useDebouncedValue } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/useAuth';
import { isCurrentLearner } from '../../lib/format';
import { MESSAGE_MAX, newDeviceId } from '../../lib/messaging';
import FormAlert from '../ui/FormAlert';
import SearchInput from '../ui/SearchInput';

/** A parent chooses which child the message is about. */
const ChildPicker = ({ value, onChange, error }) => {
  const { data, loading } = useApi('/api/parent/children');
  const children = (data?.children ?? []).filter(isCurrentLearner);

  if (loading && !data) return <Spinner size="sm" aria-label="Loading your children" />;
  return (
    <Form.Group controlId="message-child" className="mb-3">
      <Form.Label>About</Form.Label>
      <Form.Select value={value?.learner_id ?? ''} onChange={(e) => onChange(children.find((c) => c.learner_id === e.target.value))} isInvalid={Boolean(error)}>
        <option value="">Choose a child</option>
        {children.map((c) => (
          <option key={c.learner_id} value={c.learner_id}>
            {c.first_name} {c.last_name}
            {c.class_name ? ` (${c.class_name})` : ''}
          </option>
        ))}
      </Form.Select>
      <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
    </Form.Group>
  );
};

/** Staff search for a learner they can write about. */
const LearnerPicker = ({ value, onChange, error }) => {
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim());
  const { data, loading } = useApi('/api/messages/learners', debounced ? { search: debounced } : undefined);
  const learners = data?.learners ?? [];

  return (
    <fieldset className="mb-3">
      <legend className="form-label fs-6 mb-2">About which learner?</legend>
      <SearchInput value={search} onChange={setSearch} placeholder="Search by name" label="Search learners" />
      <div className="el-learner-picker mt-2" aria-busy={loading}>
        {learners.length === 0 && !loading && <p className="small text-body-secondary m-2">No learners match.</p>}
        {learners.map((l) => (
          <Form.Check
            key={l.learner_id}
            type="radio"
            name="message-learner"
            id={`message-learner-${l.learner_id}`}
            className="el-learner-picker__item"
            checked={value?.learner_id === l.learner_id}
            onChange={() => onChange(l)}
            label={
              <>
                <span className="fw-semibold">
                  {l.first_name} {l.last_name}
                </span>
                <span className="text-body-secondary">
                  {l.class_name ? ` · ${l.class_name}` : ''}
                  {l.guardian_count === 0 && ' · no parent account yet'}
                </span>
              </>
            }
          />
        ))}
      </div>
      {error && <div className="invalid-feedback d-block">{error}</div>}
    </fieldset>
  );
};

/** Staff choose which of the learner's parents to write to. */
const GuardianPicker = ({ learner, value, onChange, error }) => {
  const { data, loading } = useApi(`/api/messages/learners/${learner.learner_id}/guardians`);
  const guardians = data?.guardians ?? [];
  const selected = guardians.find((g) => g.user_id === value);

  // With a single parent, choose them straight away.
  const reachable = guardians.filter((g) => !g.messaging_declined);
  const only = guardians.length === 1 && reachable.length === 1 ? reachable[0].user_id : null;
  useEffect(() => {
    if (only && !value) onChange(only);
  }, [only, value, onChange]);

  if (loading && !data) return <Spinner size="sm" aria-label="Loading parents" className="mb-3" />;
  if (guardians.length === 0) {
    return (
      <p className="el-hint mb-3">
        <LuInfo aria-hidden="true" /> {learner.first_name} has no parent with an Edulens account yet. A school admin can invite
        one from {learner.first_name}’s record.
      </p>
    );
  }
  return (
    <fieldset className="mb-3">
      <legend className="form-label fs-6 mb-2">To</legend>
      {guardians.map((g) => (
        <Form.Check
          key={g.user_id}
          type="radio"
          name="message-guardian"
          id={`message-guardian-${g.user_id}`}
          checked={value === g.user_id}
          disabled={g.messaging_declined}
          onChange={() => onChange(g.user_id)}
          label={`${g.first_name} ${g.last_name}${g.relationship ? ` (${g.relationship})` : ''}${g.messaging_declined ? ': has turned off messages' : ''}`}
          isInvalid={Boolean(error)}
        />
      ))}
      {error && <div className="invalid-feedback d-block">{error}</div>}
      {selected?.conversation_id && (
        <p className="small text-body-secondary mt-2 mb-0">You already have a conversation with {selected.first_name}; this message is added to it.</p>
      )}
    </fieldset>
  );
};

/**
 * Starts a conversation (or adds to the existing one). Pass `learner` to fix
 * who it's about, e.g. from a learner's page.
 */
const NewMessageModal = ({ learner: preset, onClose, onSent }) => {
  const titleId = useId();
  const { user } = useAuth();
  const isParent = user.role === 'parent';
  const [learner, setLearner] = useState(preset ?? null);
  const [guardianId, setGuardianId] = useState(null);
  const [body, setBody] = useState('');
  const [deviceId] = useState(newDeviceId);
  const send = useMutation();

  const chooseLearner = (next) => {
    setLearner(next ?? null);
    setGuardianId(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const result = await send.run('post', '/api/messages/conversations', {
      learner_id: learner?.learner_id,
      ...(!isParent && { guardian_id: guardianId }),
      body,
      message_id: deviceId,
    });
    if (result.ok) onSent(result.data.conversation);
  };

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered backdrop={send.pending ? 'static' : true}>
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            {preset ? `Message about ${preset.first_name}` : 'New message'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{Object.keys(send.fieldErrors).length ? null : send.error}</FormAlert>

          {!preset && isParent && <ChildPicker value={learner} onChange={chooseLearner} error={send.fieldErrors.learner_id} />}
          {!preset && !isParent && <LearnerPicker value={learner} onChange={chooseLearner} error={send.fieldErrors.learner_id} />}
          {!isParent && learner && (
            <GuardianPicker key={learner.learner_id} learner={learner} value={guardianId} onChange={setGuardianId} error={send.fieldErrors.guardian_id} />
          )}
          {isParent && learner && (
            <p className="el-hint mb-3">
              <LuInfo aria-hidden="true" /> Your message goes to {learner.first_name}’s teachers. The school office can read it too.
            </p>
          )}

          <Form.Group controlId="new-message-body">
            <Form.Label>Message</Form.Label>
            <Form.Control
              as="textarea"
              rows={5}
              value={body}
              maxLength={MESSAGE_MAX}
              onChange={(e) => setBody(e.target.value)}
              isInvalid={Boolean(send.fieldErrors.body)}
            />
            <Form.Control.Feedback type="invalid">{send.fieldErrors.body}</Form.Control.Feedback>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={send.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={send.pending || !learner || !body.trim() || (!isParent && !guardianId)}>
            {send.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Send
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default NewMessageModal;
