import { useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuMail, LuPhone, LuShieldCheck } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { formatDate } from '../../lib/format';
import { CONSENT_PURPOSES } from '../../lib/privacy';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import FullPageLoader from '../../components/ui/FullPageLoader';

const initialChoices = (child) =>
  Object.fromEntries(CONSENT_PURPOSES.map(({ key }) => [key, child.answers[key]?.granted ?? null]));

/** One child's three questions. Nothing is pre-ticked: consent must be a real choice. */
const ChildChoices = ({ child, onSaved }) => {
  const [choices, setChoices] = useState(() => initialChoices(child));
  const save = useMutation();
  const saved = initialChoices(child);
  const complete = Object.values(choices).every((v) => v !== null);
  const changed = CONSENT_PURPOSES.some(({ key }) => choices[key] !== saved[key]);
  const officer = child.information_officer_name
    ? { name: child.information_officer_name, email: child.information_officer_email, phone: child.information_officer_phone }
    : { name: `The office at ${child.school_name}`, email: child.school_email, phone: child.school_phone };

  const submit = async (e) => {
    e.preventDefault();
    const result = await save.run('put', `/api/parent/consents/${child.learner_id}`, choices);
    if (result.ok) onSaved(result.message);
  };

  return (
    <section className="el-panel" aria-labelledby={`consent-${child.learner_id}`}>
      <header className="el-panel__header">
        <div>
          <h2 id={`consent-${child.learner_id}`} className="el-panel__title">
            {child.first_name} {child.last_name}
          </h2>
          <p className="el-panel__subtitle">{child.school_name}</p>
        </div>
        {child.needs_answer && <span className="el-status-badge el-tone--warning">Please answer</span>}
      </header>
      <Form onSubmit={submit} className="el-panel__body" noValidate>
        <FormAlert variant="danger">{save.error}</FormAlert>
        {CONSENT_PURPOSES.map(({ key, question, help }) => {
          const answer = child.answers[key];
          return (
            <fieldset key={key} className="el-consent-question">
              <legend className="el-consent-question__legend">{question(child.first_name, child.school_name)}</legend>
              <p className="el-consent-question__help">{help}</p>
              <div className="d-flex flex-wrap gap-4">
                {[
                  [true, 'Yes'],
                  [false, 'No'],
                ].map(([value, label]) => (
                  <Form.Check
                    key={label}
                    type="radio"
                    id={`${child.learner_id}-${key}-${label}`}
                    name={`${child.learner_id}-${key}`}
                    label={label}
                    checked={choices[key] === value}
                    onChange={() => setChoices((c) => ({ ...c, [key]: value }))}
                  />
                ))}
              </div>
              {answer && (
                <p className="el-consent-question__meta">
                  You answered {answer.granted ? 'yes' : 'no'} on {formatDate(answer.answered_at)}
                  {answer.method === 'paper_form' && ' (on a paper form)'}
                </p>
              )}
            </fieldset>
          );
        })}

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-2">
          <div className="el-consent-officer">
            <span className="fw-semibold d-block">Questions, or want to see or correct {child.first_name}’s information?</span>
            <span>{officer.name}</span>
            {officer.email && (
              <a href={`mailto:${officer.email}`} className="d-inline-flex align-items-center gap-1">
                <LuMail aria-hidden="true" /> {officer.email}
              </a>
            )}
            {officer.phone && (
              <a href={`tel:${officer.phone}`} className="d-inline-flex align-items-center gap-1">
                <LuPhone aria-hidden="true" /> {officer.phone}
              </a>
            )}
          </div>
          <Button type="submit" disabled={!complete || !changed || save.pending}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Save choices for {child.first_name}
          </Button>
        </div>
      </Form>
    </section>
  );
};

/** A parent's privacy choices for each child, and who to contact. */
const ParentPrivacy = () => {
  useDocumentTitle('Privacy');
  const { data, loading, error, reload } = useApi('/api/parent/consents');

  if (loading && !data) return <FullPageLoader label="Loading…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuShieldCheck} title="Couldn’t load your choices" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  return (
    <>
      <PageHeader
        title="Privacy and consent"
        description={
          <>
            Choose how the school may use each child’s information. You can change your answers at any time.{' '}
            <Link to="/privacy">Read the privacy notice</Link>.
          </>
        }
      />
      {data.children.length === 0 ? (
        <section className="el-panel">
          <EmptyState icon={LuShieldCheck} title="No children linked yet">
            Once the school links your account to your child, you can make your choices here.
          </EmptyState>
        </section>
      ) : (
        <div className="el-stack">
          {data.children.map((child) => (
            <ChildChoices
              key={`${child.learner_id}-${Object.values(child.answers).map((a) => a?.answered_at).join()}`}
              child={child}
              onSaved={(message) => {
                toast.success(message);
                reload();
              }}
            />
          ))}
        </div>
      )}
    </>
  );
};

export default ParentPrivacy;
