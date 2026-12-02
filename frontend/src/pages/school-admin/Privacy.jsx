import { useState } from 'react';
import { Button, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArchiveX, LuExternalLink, LuShieldCheck } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { capitalize, formatDate, plural } from '../../lib/format';
import { CONSENT_PURPOSES } from '../../lib/privacy';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import FullPageLoader from '../../components/ui/FullPageLoader';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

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

/** POPIA tools for a school: its Information Officer, parents' consent, and anonymising old records. */
const Privacy = () => {
  useDocumentTitle('Privacy');
  const { data, loading, error, reload } = useApi('/api/school-admin/privacy');
  const [confirming, setConfirming] = useState(false);
  const anonymise = useMutation();

  if (loading && !data) return <FullPageLoader label="Loading…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuShieldCheck} title="Couldn’t load privacy settings" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const due = data.due_for_anonymisation;

  return (
    <>
      <PageHeader
        title="Privacy"
        description="Your school’s Information Officer, what parents have agreed to, and how long records are kept (POPIA)."
        actions={
          <Link to="/privacy" target="_blank" className="btn btn-light d-inline-flex align-items-center gap-2">
            <LuExternalLink aria-hidden="true" /> Privacy notice
          </Link>
        }
      />

      <div className="el-stack">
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

        <section className="el-panel" aria-labelledby="consent-heading">
          <header className="el-panel__header">
            <div>
              <h2 id="consent-heading" className="el-panel__title">
                Parents’ consent
              </h2>
              <p className="el-panel__subtitle">
                For learners at the school now. Parents answer in the app; record paper forms on a learner’s page.
              </p>
            </div>
          </header>
          <div className="el-table-wrap" tabIndex={0} role="region" aria-label="Consent counts">
            <Table className="el-table mb-0">
              <thead>
                <tr>
                  <th scope="col">Purpose</th>
                  <th scope="col" className="text-end">Given</th>
                  <th scope="col" className="text-end">Declined</th>
                  <th scope="col" className="text-end">Not answered</th>
                </tr>
              </thead>
              <tbody>
                {CONSENT_PURPOSES.map(({ key, label }) => {
                  const counts = data.consents[key];
                  return (
                    <tr key={key}>
                      <th scope="row" className="fw-semibold">
                        {label}
                        {key === 'messaging' && <span className="d-block el-cell-secondary fw-normal">Declined if any parent turned messages off</span>}
                      </th>
                      <td className="text-end tabular-nums">{counts.given}</td>
                      <td className="text-end tabular-nums">{counts.declined}</td>
                      <td className="text-end tabular-nums">{counts.not_answered}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        </section>

        <section className="el-panel" aria-labelledby="retention-heading">
          <header className="el-panel__header">
            <div>
              <h2 id="retention-heading" className="el-panel__title">
                Keeping records
              </h2>
              <p className="el-panel__subtitle">
                Records are kept for {data.retention_years} years after a learner leaves, then anonymised.
              </p>
            </div>
            {due.length > 0 && (
              <Button variant="outline-danger" onClick={() => setConfirming(true)} className="d-inline-flex align-items-center gap-2">
                <LuArchiveX aria-hidden="true" /> Anonymise {plural(due.length, 'record')}
              </Button>
            )}
          </header>
          {due.length === 0 ? (
            <EmptyState icon={LuShieldCheck} title="Nothing to anonymise" compact>
              No learner has been gone for more than {data.retention_years} years.
            </EmptyState>
          ) : (
            <div className="el-table-wrap" tabIndex={0} role="region" aria-label="Records due to be anonymised">
              <Table className="el-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Learner</th>
                    <th scope="col">Status</th>
                    <th scope="col">Left</th>
                  </tr>
                </thead>
                <tbody>
                  {due.map((l) => (
                    <tr key={l.learner_id}>
                      <td>
                        <Link to={`/school-admin/learners/${l.learner_id}`} className="el-cell-primary">
                          {l.first_name} {l.last_name}
                        </Link>
                      </td>
                      <td>{capitalize(l.academic_status)}</td>
                      <td className="tabular-nums">{formatDate(l.left_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        show={confirming}
        title={`Anonymise ${plural(due.length, 'record')}?`}
        confirmLabel="Anonymise"
        onClose={() => setConfirming(false)}
        onConfirm={async () => {
          const result = await anonymise.run('post', '/api/school-admin/privacy/anonymise', {
            learner_ids: due.map((l) => l.learner_id),
          });
          if (result.ok) {
            toast.success(result.message);
            reload();
          }
          return result;
        }}
      >
        Names, birthdays, admission numbers, parent details and links, notes, teachers’ comments, conversations and
        consent records are removed for good. Marks stay, as “Former learner”, for the school’s reports. This can’t be
        undone. Export a record first if anyone has asked for it.
      </ConfirmDialog>
    </>
  );
};

export default Privacy;
