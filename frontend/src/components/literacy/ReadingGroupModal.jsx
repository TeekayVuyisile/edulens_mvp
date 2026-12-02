import { useId, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { useMutation } from '../../hooks/useMutation';
import { fullName } from '../../lib/format';
import { SUBTASK_KEYS, SUBTASKS } from '../../lib/literacy';
import { newDeviceId } from '../../lib/messaging';
import FormAlert from '../ui/FormAlert';
import StatusBadge from '../ui/StatusBadge';

/**
 * A new reading group, or an existing one's details and members. `learners` is every
 * current learner in the class, each with `level` and `group` (the name of the group
 * they're in, if any). Choosing a learner from another group moves them here.
 */
const ReadingGroupModal = ({ classId, group, learners, onClose, onSaved }) => {
  const titleId = useId();
  const save = useMutation();
  const [values, setValues] = useState({
    name: group?.name ?? '',
    focus_skill: group?.focus_skill ?? '',
    notes: group?.notes ?? '',
  });
  const [members, setMembers] = useState(() => new Set(group?.members.map((m) => m.learner_id) ?? []));
  // Made once, so pressing Save again after a network error never adds the group twice.
  const [deviceId] = useState(newDeviceId);
  const set = (field) => (e) => setValues({ ...values, [field]: e.target.value });
  const toggle = (id) => {
    const next = new Set(members);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setMembers(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const details = { name: values.name, focus_skill: values.focus_skill || null, notes: values.notes.trim() || null };
    const learnerIds = [...members];
    let result;
    if (group) {
      result = await save.run('put', `/api/teacher/reading-groups/${group.group_id}`, { ...details, updated_at: group.updated_at });
      if (result.ok) result = await save.run('put', `/api/teacher/reading-groups/${group.group_id}/members`, { learner_ids: learnerIds });
    } else {
      result = await save.run('post', `/api/teacher/classes/${classId}/reading-groups`, { id: deviceId, ...details, learner_ids: learnerIds });
    }
    if (result.ok) onSaved(result);
  };

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered>
      <Form onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            {group ? `Edit ${group.name}` : 'New reading group'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{save.error}</FormAlert>
          <Form.Group className="mb-3" controlId="group-name">
            <Form.Label>Name</Form.Label>
            <Form.Control
              value={values.name}
              onChange={set('name')}
              placeholder="e.g. Sunbirds"
              maxLength={60}
              isInvalid={Boolean(save.fieldErrors.name)}
              autoFocus={!group}
            />
            <Form.Text className="text-body-secondary">Learners hear this name, so avoid names that rank the groups.</Form.Text>
            <Form.Control.Feedback type="invalid">{save.fieldErrors.name}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group className="mb-3" controlId="group-focus">
            <Form.Label>
              Focus <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Select value={values.focus_skill} onChange={set('focus_skill')} isInvalid={Boolean(save.fieldErrors.focus_skill)}>
              <option value="">No particular skill</option>
              {SUBTASK_KEYS.map((key) => (
                <option key={key} value={key}>
                  {SUBTASKS[key].label}
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">{save.fieldErrors.focus_skill}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group className="mb-3" controlId="group-notes">
            <Form.Label>
              Notes <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={values.notes}
              onChange={set('notes')}
              maxLength={500}
              placeholder="e.g. Practise b and d; read with a finger under the words"
              isInvalid={Boolean(save.fieldErrors.notes)}
            />
            <Form.Control.Feedback type="invalid">{save.fieldErrors.notes}</Form.Control.Feedback>
          </Form.Group>
          <fieldset>
            <legend className="form-label fs-6 mb-1">
              Learners <span className="text-body-secondary fw-normal tabular-nums">({members.size} chosen)</span>
            </legend>
            {save.fieldErrors.learner_ids && <div className="text-danger small mb-2">{save.fieldErrors.learner_ids}</div>}
            <ul className="el-group-picker">
              {learners.map((l) => {
                const elsewhere = l.group && l.group !== group?.name;
                return (
                  <li key={l.learner_id}>
                    <Form.Check id={`member-${l.learner_id}`}>
                      <Form.Check.Input type="checkbox" checked={members.has(l.learner_id)} onChange={() => toggle(l.learner_id)} />
                      <Form.Check.Label>
                        <span className="fw-semibold">{fullName(l)}</span>
                        {elsewhere && <span className="text-body-secondary small"> · now in {l.group}</span>}
                      </Form.Check.Label>
                    </Form.Check>
                    {l.level && <StatusBadge status={l.level} />}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={save.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {group ? 'Save group' : 'Add group'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default ReadingGroupModal;
