import { Button } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import { LuBookOpen, LuCircleAlert, LuUserPlus } from 'react-icons/lu';
import { formatDate, gradeLabel } from '../../../lib/format';
import { BarsChart } from '../../../components/charts/Charts';
import '../../../styles/charts.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Learners per grade and results recorded per month: counts only, no names. */
const SchoolGlance = ({ stats }) => {
  const grades = (stats.learnersByGrade ?? []).map((g) => ({
    grade: g.grade === 'none' ? 'No class' : gradeLabel(g.grade),
    learners: g.learners,
  }));
  const months = (stats.activityByMonth ?? []).map((m) => ({ month: MONTHS[m.month - 1], results: m.marks + m.reading }));
  const used = months.some((m) => m.results > 0);
  return (
    <section className="el-panel" aria-labelledby="glance-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="glance-heading" className="el-panel__title">
            At a glance
          </h2>
          <p className="el-panel__subtitle">Counts only. Learner names stay at the school.</p>
        </div>
      </div>
      <div className="el-panel__body el-chart-pair">
        <div>
          <h3 className="el-chart-heading">
            Learners per grade <span>· at the school now</span>
          </h3>
          {grades.length ? (
            <BarsChart data={grades} xKey="grade" yKey="learners" label="Current learners per grade" unit="learners" />
          ) : (
            <p className="el-progress-hero__single">No learners yet.</p>
          )}
        </div>
        <div>
          <h3 className="el-chart-heading">
            Results recorded <span>· marks and reading results per month this year</span>
          </h3>
          {used ? (
            <BarsChart data={months} xKey="month" yKey="results" label="Marks and reading results recorded per month" unit="results" hideZero />
          ) : (
            <p className="el-progress-hero__single">No marks or reading results recorded this year.</p>
          )}
        </div>
      </div>
    </section>
  );
};

/** What still stands between this school and using Edulens. */
const SetupNotes = ({ school, admins, curricula, base, setDialog }) => {
  const notes = [];
  if (admins.length === 0) {
    notes.push({
      key: 'admin',
      icon: LuUserPlus,
      text: 'No administrator yet. The school can’t be set up until someone runs it.',
      action: school.is_active && (
        <Button size="sm" onClick={() => setDialog('invite')}>
          Invite an administrator
        </Button>
      ),
    });
  }
  if (curricula.length === 0) {
    notes.push({
      key: 'curriculum',
      icon: LuBookOpen,
      text: 'No curriculum assigned, so teachers have no subjects to assess.',
      action: (
        <Link to={`${base}/curricula`} className="btn btn-sm btn-light">
          Assign a curriculum
        </Link>
      ),
    });
  }
  if (!notes.length) return null;
  return (
    <section className="el-attention mb-0" aria-labelledby="setup-heading">
      <div className="el-attention__head">
        <LuCircleAlert aria-hidden="true" className="el-attention__icon" />
        <div>
          <h2 id="setup-heading" className="el-attention__title">
            To finish setting up
          </h2>
          <p className="el-attention__lead">Until then, this school’s staff can’t get started.</p>
        </div>
      </div>
      <ul className="el-attention__list">
        {notes.map(({ key, icon: Icon, text, action }) => (
          <li key={key} className="el-attention__item el-attention__item--static">
            <Icon aria-hidden="true" className="flex-shrink-0" />
            <span className="flex-grow-1 min-w-0">{text}</span>
            {action}
          </li>
        ))}
      </ul>
    </section>
  );
};

/** School › Overview: what to finish, the charts and the contact details. */
const SchoolOverview = () => {
  const context = useOutletContext();
  const { school, stats } = context;
  return (
    <div className="el-stack">
      <SetupNotes {...context} />
      <div className="el-split">
        <SchoolGlance stats={stats} />
        <section className="el-panel" aria-labelledby="contact-heading">
          <div className="el-panel__header">
            <h2 id="contact-heading" className="el-panel__title">
              Contact details
            </h2>
          </div>
          <div className="el-panel__body">
            <dl className="el-details">
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${school.contact_email}`}>{school.contact_email}</a>
              </dd>
              <dt>Phone</dt>
              <dd>{school.contact_phone ? <a href={`tel:${school.contact_phone}`}>{school.contact_phone}</a> : '—'}</dd>
              <dt>Address</dt>
              <dd>{[school.address, school.city, school.province, school.country].filter(Boolean).join(', ') || '—'}</dd>
              <dt>Added</dt>
              <dd>{formatDate(school.created_at)}</dd>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SchoolOverview;
