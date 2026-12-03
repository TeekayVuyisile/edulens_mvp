import { useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LuChartColumn, LuGamepad2, LuHeart, LuMail, LuMessageCircle, LuMessageSquareQuote, LuPhone } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { CAPS_LEVELS, formatDate, fullName, gradeLabel, isCurrentLearner, TERMS } from '../../lib/format';
import { messagesPath } from '../../lib/messaging';
import NewMessageModal from '../../components/messages/NewMessageModal';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FilterTabs from '../../components/ui/FilterTabs';
import FullPageLoader from '../../components/ui/FullPageLoader';
import InfoButton from '../../components/ui/InfoButton';
import { LevelPill } from '../../components/learners/LearnerPanels';
import ParentReading from '../../components/literacy/ParentReading';
import PracticeSummary from '../../components/phonics/PracticeSummary';
import TermReportPanel from '../../components/literacy/TermReportPanel';
import SectionJump from '../../components/parent/SectionJump';

// The page's sections, by heading id, for the jump bar.
const SECTIONS = [
  { id: 'subjects-heading', label: 'Subjects' },
  { id: 'reading-heading', label: 'Reading' },
  { id: 'phonics-practice-title', label: 'Phonics' },
  { id: 'term-report-heading', label: 'Term report' },
  { id: 'marks-heading', label: 'Comments' },
];

/** What a parent sees for one child: averages per subject, reading, every mark with the teacher's comment, and how to reach the school. */
const ChildProgress = () => {
  const { learnerId } = useParams();
  const { data, loading, error, reload } = useApi(`/api/parent/children/${learnerId}`);
  useDocumentTitle(data ? fullName(data.child) : 'My child');
  const [term, setTerm] = useState('all');
  const [messaging, setMessaging] = useState(false);
  const [contact, setContact] = useState(false);
  const navigate = useNavigate();

  if (loading && !data) return <FullPageLoader label="Loading…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuHeart} title="Couldn’t load this page" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { child, subjects, marks, reading } = data;
  const terms = TERMS.filter((t) => marks.some((m) => m.term_number === t));
  const shown = term === 'all' ? marks : marks.filter((m) => m.term_number === term);

  const canContact = Boolean(child.school_phone || child.school_email);

  return (
    <div className="el-parent">
      <PageHeader
        back={{ to: '/dashboard', label: 'My children' }}
        eyebrow={child.school_name}
        title={fullName(child)}
        description={
          child.class_name
            ? `${child.class_name} · ${gradeLabel(child.grade_level)} · ${child.academic_year}${child.teacher_first_name ? ` · Class teacher: ${child.teacher_first_name} ${child.teacher_last_name}` : ''}`
            : 'Not in a class yet'
        }
        actions={
          <>
            {isCurrentLearner(child) && (
              <>
                <Link to={`/parent/children/${child.learner_id}/games`} className="btn btn-primary d-inline-flex align-items-center gap-2">
                  <LuGamepad2 aria-hidden="true" /> Phonics games
                </Link>
                <Button variant="light" onClick={() => setMessaging(true)} className="d-inline-flex align-items-center gap-2">
                  <LuMessageCircle aria-hidden="true" /> Message teacher
                </Button>
              </>
            )}
            {canContact && (
              <Button variant="light" onClick={() => setContact(true)} className="d-inline-flex align-items-center gap-2">
                <LuPhone aria-hidden="true" /> Contact school
              </Button>
            )}
          </>
        }
      />

      <SectionJump items={SECTIONS} label={`Jump to a part of ${child.first_name}’s progress`} />

      <div className="el-stack">
          <section className="el-panel" aria-labelledby="subjects-heading">
            <div className="el-panel__header">
              <div className="el-title-row">
                <h2 id="subjects-heading" className="el-panel__title">
                  How {child.first_name} is doing
                </h2>
                <InfoButton label="What the levels mean" title="What the levels mean">
                  <p>Each number is the average mark in that subject this year.</p>
                  <p>
                    South African schools report Foundation Phase results on a 7-level scale (CAPS). Level 4 and above
                    means your child has achieved what the grade expects.
                  </p>
                  <ul className="el-levels-legend">
                    {[7, 6, 5, 4, 3, 2, 1].map((level) => (
                      <li key={level}>
                        <span className={`el-level el-level--${level}`}>Level {level}</span> {CAPS_LEVELS[level]}
                      </li>
                    ))}
                  </ul>
                </InfoButton>
              </div>
            </div>
            {subjects.length === 0 ? (
              <EmptyState compact icon={LuChartColumn} title="No marks yet">
                Marks appear here once {child.first_name}’s teacher records a test or task.
              </EmptyState>
            ) : (
              <ul className="el-list">
                {subjects.map((s) => (
                  <li key={s.subject_name}>
                    <div>
                      <div className="el-cell-primary">{s.subject_name}</div>
                      <div className="el-cell-secondary">
                        {s.assessments} mark{s.assessments === 1 ? '' : 's'}
                      </div>
                    </div>
                    <span className="d-flex align-items-center gap-3">
                      <LevelPill percentage={s.average} />
                      <span className="el-cell-primary tabular-nums el-percent">{s.average}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {reading && <ParentReading child={child} reading={reading} />}
          <PracticeSummary url={`/api/parent/children/${child.learner_id}/phonics`} audience="parent" />
          <TermReportPanel learner={child} role="parent" />

          <section className="el-panel" aria-labelledby="marks-heading">
            <div className="el-panel__header">
              <div className="el-title-row">
                <h2 id="marks-heading" className="el-panel__title">
                  Marks and comments
                </h2>
                <InfoButton label="About these marks" title="Marks and comments">
                  <p className="mb-0">
                    Newest first. A comment under a mark is what the teacher wrote about that piece of work.
                  </p>
                </InfoButton>
              </div>
            </div>
            {terms.length > 1 && (
              <div className="el-toolbar">
                <FilterTabs
                  label="Term"
                  value={term}
                  onChange={setTerm}
                  options={[{ value: 'all', label: 'All' }, ...terms.map((t) => ({ value: t, label: `Term ${t}` }))]}
                />
              </div>
            )}
            {shown.length === 0 ? (
              <EmptyState compact icon={LuChartColumn} title="Nothing marked yet" />
            ) : (
              <ul className="el-list">
                {shown.map((m) => (
                  <li key={m.assessment_id} className="align-items-start">
                    <div className="min-w-0">
                      <div className="el-cell-primary">{m.assessment_name}</div>
                      <div className="el-cell-secondary">
                        {[m.subject_name, `Term ${m.term_number}`, m.scheduled_date && formatDate(m.scheduled_date)]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                      {m.teacher_feedback && (
                        <p className="el-parent-comment">
                          <LuMessageSquareQuote aria-hidden="true" /> {m.teacher_feedback}
                        </p>
                      )}
                    </div>
                    <span className="d-flex align-items-center gap-2 flex-shrink-0">
                      <span className="fw-semibold tabular-nums">{Math.round(m.percentage)}%</span>
                      <LevelPill percentage={m.percentage} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
      </div>

      {messaging && (
        <NewMessageModal
          learner={child}
          onClose={() => setMessaging(false)}
          onSent={(conversation) => navigate(messagesPath('parent', conversation.conversation_id))}
        />
      )}

      <Modal show={contact} onHide={() => setContact(false)} centered aria-labelledby="contact-heading">
        <Modal.Header closeButton>
          <Modal.Title id="contact-heading" as="h2" className="h5 mb-0">
            Contact the school
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="el-info-copy">Questions about {child.first_name}? {child.school_name} can help.</p>
          <div className="el-parent-contact">
            {child.school_phone && (
              <Button as="a" href={`tel:${child.school_phone}`} variant="primary" className="d-inline-flex align-items-center gap-2">
                <LuPhone aria-hidden="true" /> Call {child.school_phone}
              </Button>
            )}
            {child.school_email && (
              <Button as="a" href={`mailto:${child.school_email}`} variant="light" className="d-inline-flex align-items-center gap-2">
                <LuMail aria-hidden="true" /> Email {child.school_email}
              </Button>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setContact(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default ChildProgress;
