import { Link } from 'react-router-dom';
import { LuChevronLeft } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import { useAuth } from '../contexts/useAuth';
import BrandMark from '../components/ui/BrandMark';

const SECTIONS = [
  { id: 'who-is-responsible', label: 'Who is responsible' },
  { id: 'what-is-kept', label: 'What is kept' },
  { id: 'why', label: 'Why' },
  { id: 'who-can-see-it', label: 'Who can see it' },
  { id: 'artificial-intelligence', label: 'Artificial intelligence' },
  { id: 'your-choices', label: 'Your choices' },
  { id: 'how-long-it-is-kept', label: 'How long it is kept' },
  { id: 'keeping-it-safe', label: 'Keeping it safe' },
  { id: 'your-rights', label: 'Your rights' },
];

/**
 * The privacy notice (POPIA section 18). Public, so parents can read it before
 * they set up an account. Each school's Information Officer is shown to its
 * parents under Privacy in the app.
 */
const PrivacyNotice = () => {
  useDocumentTitle('Privacy notice');
  const { user } = useAuth();
  const { data } = useApi('/api/privacy');
  const years = data?.retention_years ?? 10;
  const version = data?.notice_version;

  return (
    <div className="el-notice-page">
      <header className="el-notice-page__header">
        <Link to={user ? '/dashboard' : '/login'} className="el-page-header__back">
          <LuChevronLeft aria-hidden="true" /> {user ? 'Back to Edulens' : 'Back to sign in'}
        </Link>
        <BrandMark size={32} withWordmark />
      </header>

      <div className="el-notice-layout">
      <nav className="el-notice-toc" aria-label="On this page">
        <p className="el-notice-toc__title">On this page</p>
        <ol>
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`}>{section.label}</a>
            </li>
          ))}
        </ol>
      </nav>
      <article className="el-notice">
        <h1>How Edulens uses your information</h1>
        <p className="el-notice__lede">
          This notice explains what information Edulens keeps about learners, parents and teachers, why, who can see it,
          and the choices and rights you have under the Protection of Personal Information Act (POPIA).
        </p>

        <h2 id="who-is-responsible">Who is responsible</h2>
        <p>
          Your child’s school decides what information is kept and why: it is the <strong>responsible party</strong>.
          Edulens runs the system for the school (as an <strong>operator</strong>) and uses the information only to
          provide it. Each school names an <strong>Information Officer</strong> you can contact. Parents find their
          school’s Information Officer under <em>Privacy</em> after signing in.
        </p>

        <h2 id="what-is-kept">What is kept</h2>
        <ul>
          <li>
            <strong>About learners:</strong> name, date of birth, gender, home language, admission number, class, marks
            and teachers’ comments, and (if the school adds them) support and medical notes.
          </li>
          <li>
            <strong>About parents:</strong> name, email address, phone number, which children you are linked to, your
            messages with the school and your privacy choices.
          </li>
          <li>
            <strong>About staff:</strong> name, email address, the classes you teach and the work you record.
          </li>
          <li>A record of changes made in the system, for security and to resolve disputes.</li>
        </ul>

        <h2 id="why">Why</h2>
        <p>
          To teach, assess and report on learners’ progress against the curriculum, to keep parents informed, to let
          parents and the school write to each other, and to run the school’s classes and records from year to year.
        </p>

        <h2 id="who-can-see-it">Who can see it</h2>
        <ul>
          <li>
            <strong>Teachers</strong> see the learners in the classes they teach.
          </li>
          <li>
            <strong>School admins</strong> see their own school’s records, including every conversation between parents
            and the school (to protect children).
          </li>
          <li>
            <strong>Parents</strong> see their own children’s marks and teachers’ comments, never support or medical notes.
            A term report uses that same plain wording (on track, or getting extra help) and the PDF is generated on
            the school’s server.
          </li>
          <li>Nobody at one school can see another school’s records.</li>
        </ul>

        <h2 id="artificial-intelligence">Artificial intelligence</h2>
        <p>
          Teachers can ask an AI service to write worksheets. It is given the subject, topic, grade and language only,
          or for a worksheet set the idea, the reading skill, the grade and the language. Learners’ names, marks and
          other details are never sent to it. When a learner answers a worksheet on a class device, those answers stay
          in the school’s records.
        </p>

        <h2 id="your-choices">Your choices</h2>
        <p>For each child, parents are asked whether:</p>
        <ul>
          <li>the school may keep and use the child’s record in Edulens;</li>
          <li>the school may send them messages and email notifications about the child;</li>
          <li>teachers may use AI to make learning materials for the child’s class.</li>
        </ul>
        <p>You can change your answers at any time under Privacy in the app, or on a paper form at the school.</p>

        <h2 id="how-long-it-is-kept">How long it is kept</h2>
        <p>
          A learner’s record is kept for <strong>{years} years</strong> after they leave the school. It is then
          anonymised: names, birthday, contact details, notes, comments and messages are removed, and only marks that
          can no longer be linked to the child remain, for the school’s reports.
        </p>

        <h2 id="keeping-it-safe">Keeping it safe</h2>
        <p>
          Information travels over encrypted connections, passwords are stored only in scrambled (hashed) form, and
          everyone signs in with their own account. Access is limited by role and by school, as described above. A
          teacher’s device may keep class lists, learner names and marks for up to 14 days so teaching can continue
          without a signal. A parent’s phone may keep the phonics games and a short practice score for their own
          children for the same time. Signing out removes that copy, including changes that have not reached the
          school yet.
        </p>

        <h2 id="your-rights">Your rights</h2>
        <p>
          You may ask your school’s Information Officer to see the information held about you or your child, to
          correct it, or to object to how it is used. If you are not satisfied, you may complain to the Information
          Regulator (South Africa) at{' '}
          <a href="https://inforegulator.org.za" target="_blank" rel="noreferrer">
            inforegulator.org.za
          </a>
          .
        </p>

        {version && <p className="el-notice__version">Version {version}</p>}
      </article>
      </div>
    </div>
  );
};

export default PrivacyNotice;
