import { useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { LuChevronLeft, LuGamepad2, LuHeart, LuMail, LuMessageCircle, LuPhone } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { fullName, gradeLabel, initials, isCurrentLearner } from '../../../lib/format';
import { messagesPath } from '../../../lib/messaging';
import { childSummary } from '../../../lib/progress';
import NewMessageModal from '../../../components/messages/NewMessageModal';
import EmptyState from '../../../components/ui/EmptyState';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import PageTabs from '../../../components/ui/PageTabs';

/** The child's tabs, each its own page under /parent/children/:id. */
const CHILD_TABS = [
  { path: '', label: 'Progress' },
  { path: 'subjects', label: 'Subjects' },
  { path: 'reading', label: 'Reading' },
  { path: 'phonics', label: 'Phonics' },
  { path: 'report', label: 'Term report' },
  { path: 'comments', label: 'Comments' },
];

/** The other children, as chips that open the same tab for that child. */
const ChildSwitcher = ({ current, section }) => {
  const { data } = useApi('/api/parent/children');
  const children = data?.children ?? [];
  if (children.length < 2) return null;
  return (
    <nav className="el-child-switch" aria-label="Switch child">
      {children.map((c) => {
        const here = c.learner_id === current;
        return (
          <Link
            key={c.learner_id}
            to={`/parent/children/${c.learner_id}${section ? `/${section}` : ''}`}
            className={`el-child-switch__chip${here ? ' is-current' : ''}`}
            aria-current={here ? 'page' : undefined}
            aria-label={fullName(c)}
            title={fullName(c)}
          >
            {initials(c.first_name, c.last_name)}
          </Link>
        );
      })}
    </nav>
  );
};

/**
 * One child, for a parent: a header with who they are, a sentence on how the year is
 * going and the main actions, then tabs (Progress, Subjects, Reading, Phonics, Term
 * report, Comments). Each tab is its own address and gets the data through the outlet
 * context, so switching tabs never reloads it.
 */
const ChildLayout = () => {
  const { learnerId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(`/api/parent/children/${learnerId}`);
  useDocumentTitle(data ? fullName(data.child) : 'My child');
  const [messaging, setMessaging] = useState(false);
  const [contact, setContact] = useState(false);

  if (loading && !data) return <FullPageLoader label="Loading…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuHeart} title="Couldn’t load this page" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { child } = data;
  const base = `/parent/children/${child.learner_id}`;
  const section = pathname.slice(base.length + 1).split('/')[0];
  const canContact = Boolean(child.school_phone || child.school_email);
  const teacher = child.teacher_first_name ? `${child.teacher_first_name} ${child.teacher_last_name}` : null;

  return (
    <div className="el-parent el-child">
      <header className="el-child-hero">
        <div className="el-child-hero__bar">
          <Link to="/dashboard" className="el-child-hero__back">
            <LuChevronLeft aria-hidden="true" /> My children
          </Link>
          <ChildSwitcher current={child.learner_id} section={section} />
        </div>

        <div className="el-child-hero__who">
          <span className="el-avatar el-child-hero__avatar" aria-hidden="true">
            {initials(child.first_name, child.last_name)}
          </span>
          <div className="min-w-0">
            <p className="el-child-hero__school">{child.school_name}</p>
            <h1 className="el-child-hero__name">{fullName(child)}</h1>
            <p className="el-child-hero__meta">
              {child.class_name
                ? [`${child.class_name} · ${gradeLabel(child.grade_level)}`, teacher && `Class teacher: ${teacher}`].filter(Boolean).join(' · ')
                : 'Not in a class yet'}
            </p>
          </div>
        </div>

        <p className="el-child-hero__summary">{childSummary(child)}</p>

        <div className="el-child-hero__actions">
          {isCurrentLearner(child) && (
            <>
              <Link to={`${base}/games`} className="btn el-btn-accent d-inline-flex align-items-center gap-2">
                <LuGamepad2 aria-hidden="true" /> Phonics games
              </Link>
              <Button variant="outline-light" onClick={() => setMessaging(true)} className="d-inline-flex align-items-center gap-2">
                <LuMessageCircle aria-hidden="true" /> Message teacher
              </Button>
            </>
          )}
          {canContact && (
            <Button variant="outline-light" onClick={() => setContact(true)} className="d-inline-flex align-items-center gap-2">
              <LuPhone aria-hidden="true" /> Contact school
            </Button>
          )}
        </div>
      </header>

      <PageTabs
        label={`${child.first_name}’s progress`}
        tabs={CHILD_TABS.map((tab) => ({
          to: tab.path ? `${base}/${tab.path}` : base,
          label: tab.label,
          end: !tab.path,
          replace: true,
        }))}
      />

      <Outlet context={{ ...data, reload }} />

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

export default ChildLayout;
