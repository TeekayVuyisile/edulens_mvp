import { useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuCheck, LuEyeOff, LuMail, LuPhone, LuRefreshCw, LuShieldCheck, LuX } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { formatDate, initials } from '../../lib/format';
import { CONSENT_PURPOSES } from '../../lib/privacy';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import FullPageLoader from '../../components/ui/FullPageLoader';
import InfoButton from '../../components/ui/InfoButton';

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
      <header className="el-panel__header el-consent-child">
        <span className="el-avatar el-consent-child__avatar" aria-hidden="true">
          {initials(child.first_name, child.last_name)}
        </span>
        <div className="min-w-0 flex-grow-1">
          <h2 id={`consent-${child.learner_id}`} className="el-panel__title">
            {child.first_name} {child.last_name}
          </h2>
          <p className="el-panel__subtitle">{child.school_name}</p>
        </div>
        {child.needs_answer && <span className="el-status-badge el-tone--warning">Please answer</span>}
      </header>
      <Form onSubmit={submit} className="el-panel__body" noValidate>
        <FormAlert variant="danger">{save.error}</FormAlert>
        {CONSENT_PURPOSES.map(({ key, label: purpose, question, help }) => {
          const answer = child.answers[key];
          return (
            <fieldset key={key} className="el-consent-question">
              <legend className="el-consent-question__legend">
                <span>{question(child.first_name, child.school_name)}</span>
                <InfoButton label={`About ${purpose}`} title={purpose}>
                  <p className="mb-0">{help}</p>
                </InfoButton>
              </legend>
              <div className="el-consent-choices">
                {[
                  [true, 'Yes', LuCheck],
                  [false, 'No', LuX],
                ].map(([value, label, Icon]) => (
                  <Form.Check key={label} type="radio" id={`${child.learner_id}-${key}-${label}`}>
                    <Form.Check.Input
                      type="radio"
                      name={`${child.learner_id}-${key}`}
                      checked={choices[key] === value}
                      onChange={() => setChoices((c) => ({ ...c, [key]: value }))}
                    />
                    <Form.Check.Label>
                      <Icon aria-hidden="true" /> {label}
                    </Form.Check.Label>
                  </Form.Check>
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

        <div className="el-consent-footer">
          <div className="el-consent-officer">
            <div className="el-title-row">
              <span className="fw-semibold">{officer.name}</span>
              <InfoButton label={`Who to contact about ${child.first_name}`} title="Who to contact">
                <p className="mb-0">
                  Contact {officer.name} if you want to see or correct {child.first_name}’s information, or if you have a
                  question about these choices.
                </p>
              </InfoButton>
            </div>
            {officer.email && (
              <Button as="a" href={`mailto:${officer.email}`} variant="light" className="el-consent-contact">
                <LuMail aria-hidden="true" /> Email {officer.email}
              </Button>
            )}
            {officer.phone && (
              <Button as="a" href={`tel:${officer.phone}`} variant="light" className="el-consent-contact">
                <LuPhone aria-hidden="true" /> Call {officer.phone}
              </Button>
            )}
          </div>
          <Button type="submit" className="el-consent-save" disabled={!complete || !changed || save.pending}>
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
    <div className="el-parent">
      <PageHeader
        eyebrow="Your choices"
        title="Privacy and consent"
        info={
          <InfoButton label="About these choices" title="About these choices">
            <p>Choose how the school may use each child’s information. Nothing is ticked for you, and you can change an answer at any time.</p>
            <p className="mb-0">
              <Link to="/privacy">Read the privacy notice</Link>.
            </p>
          </InfoButton>
        }
      />
      <ul className="el-privacy-promises" aria-label="What we promise">
        <li>
          <LuShieldCheck aria-hidden="true" />
          <span>
            <strong>Nothing is ticked for you.</strong> The school only does what you say yes to.
          </span>
        </li>
        <li>
          <LuRefreshCw aria-hidden="true" />
          <span>
            <strong>Change your mind any time.</strong> A new answer replaces the old one.
          </span>
        </li>
        <li>
          <LuEyeOff aria-hidden="true" />
          <span>
            <strong>Private notes stay private.</strong> Support and medical notes are never shared outside the school.{' '}
            <Link to="/privacy" className="text-decoration-underline">Read the privacy notice</Link>
          </span>
        </li>
      </ul>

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
    </div>
  );
};

export default ParentPrivacy;
