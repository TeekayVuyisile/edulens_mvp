import { useId, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { LuFilePen } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { formatDate } from '../../lib/format';
import { CONSENT_PURPOSES, consentStatus } from '../../lib/privacy';
import FormAlert from '../ui/FormAlert';
import { Panel } from './LearnerPanels';

const Status = ({ row }) => {
  const { label, tone } = consentStatus(row);
  return (
    <span className={`el-status-badge el-tone--${tone}`}>
      <span className="el-status-badge__dot" aria-hidden="true" />
      {label}
    </span>
  );
};

/** "Zanele Dlamini in the app · 3 Dec 2026" or "Paper form, recorded by Lindiwe Mokoena · …" */
const source = (row) => {
  const who = row.guardian_first_name ? `${row.guardian_first_name} ${row.guardian_last_name}` : null;
  const how =
    row.method === 'paper_form'
      ? `Paper form${who ? ` from ${who}` : ''}${row.recorded_by_first_name ? `, recorded by ${row.recorded_by_first_name} ${row.recorded_by_last_name}` : ''}`
      : `${who} in the app`;
  return `${how} · ${formatDate(row.created_at)}`;
};

const PaperConsentModal = ({ learner, onClose, onSaved }) => {
  const titleId = useId();
  const { data } = useApi(`/api/school-admin/learners/${learner.learner_id}/guardians`);
  const guardians = data?.guardians ?? [];
  const [form, setForm] = useState({ purpose: 'data_processing', granted: null, guardian_id: '', note: '' });
  const save = useMutation();
  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const submit = async (e) => {
    e.preventDefault();
    const result = await save.run('post', `/api/school-admin/learners/${learner.learner_id}/consents`, {
      ...form,
      guardian_id: form.guardian_id || null,
    });
    if (result.ok) onSaved(result.message);
  };

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered backdrop={save.pending ? 'static' : true}>
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            Record a paper form
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{Object.keys(save.fieldErrors).length ? null : save.error}</FormAlert>
          <Form.Group controlId="paper-purpose" className="mb-3">
            <Form.Label>About</Form.Label>
            <Form.Select value={form.purpose} onChange={(e) => set('purpose', e.target.value)}>
              {CONSENT_PURPOSES.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
          <fieldset className="mb-3">
            <legend className="form-label fs-6">The parent</legend>
            <Form.Check type="radio" id="paper-yes" name="paper-granted" label="Agreed" checked={form.granted === true} onChange={() => set('granted', true)} />
            <Form.Check type="radio" id="paper-no" name="paper-granted" label="Did not agree" checked={form.granted === false} onChange={() => set('granted', false)} />
          </fieldset>
          <Form.Group controlId="paper-guardian" className="mb-3">
            <Form.Label>
              From {form.purpose === 'messaging' ? '' : <span className="text-body-secondary fw-normal">(optional)</span>}
            </Form.Label>
            <Form.Select value={form.guardian_id} onChange={(e) => set('guardian_id', e.target.value)} isInvalid={Boolean(save.fieldErrors.guardian_id)}>
              <option value="">{form.purpose === 'messaging' ? 'Choose a parent' : 'A parent without an Edulens account'}</option>
              {guardians.map((g) => (
                <option key={g.user_id} value={g.user_id}>
                  {g.first_name} {g.last_name}
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">{save.fieldErrors.guardian_id}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group controlId="paper-note">
            <Form.Label>
              Note <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control value={form.note} maxLength={300} onChange={(e) => set('note', e.target.value)} placeholder="e.g. Admission form, filed in the office" />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={save.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.pending || form.granted === null || (form.purpose === 'messaging' && !form.guardian_id)}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Record
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

/**
 * What the learner's parents have agreed to. School admins can record a paper
 * form (`canRecord`); teachers see the answers only.
 */
const ConsentPanel = ({ learner, consents, canRecord = false, onChanged }) => {
  const [recording, setRecording] = useState(false);
  if (!consents) return null;

  return (
    <Panel id="consent-heading" title="Consent" subtitle="What the parents have agreed to">
      <ul className="el-consent-list list-unstyled m-0">
        {CONSENT_PURPOSES.map(({ key, label }) => {
          if (key === 'messaging') {
            return (
              <li key={key}>
                <span className="el-consent-list__label">{label}</span>
                {consents.messaging.length === 0 ? (
                  <span className="el-consent-list__row">
                    <Status row={null} />
                  </span>
                ) : (
                  consents.messaging.map((row) => (
                    <span key={row.consent_id} className="el-consent-list__row">
                      <Status row={row} />
                      <span className="el-cell-secondary">{source(row)}</span>
                    </span>
                  ))
                )}
              </li>
            );
          }
          const row = consents[key];
          return (
            <li key={key}>
              <span className="el-consent-list__label">{label}</span>
              <span className="el-consent-list__row">
                <Status row={row} />
                {row && <span className="el-cell-secondary">{source(row)}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {canRecord && !learner.anonymised_at && (
        <div className="el-panel__body pt-0">
          <Button variant="light" size="sm" onClick={() => setRecording(true)} className="d-inline-flex align-items-center gap-2">
            <LuFilePen aria-hidden="true" /> Record a paper form
          </Button>
        </div>
      )}
      {recording && (
        <PaperConsentModal
          learner={learner}
          onClose={() => setRecording(false)}
          onSaved={(message) => {
            setRecording(false);
            onChanged?.(message);
          }}
        />
      )}
    </Panel>
  );
};

export default ConsentPanel;
