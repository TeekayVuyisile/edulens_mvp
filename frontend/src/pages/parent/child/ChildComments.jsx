import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { LuChartColumn, LuMessageSquareQuote } from 'react-icons/lu';
import { useDocumentTitle } from '../../../hooks/useApi';
import { formatDate, fullName, TERMS } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import FilterTabs from '../../../components/ui/FilterTabs';
import InfoButton from '../../../components/ui/InfoButton';
import { LevelPill } from '../../../components/learners/LearnerPanels';

/** The Comments tab: every mark, newest first, with what the teacher wrote; filter by term. */
const ChildComments = () => {
  const { child, marks } = useOutletContext();
  useDocumentTitle(`${fullName(child)} · Comments`);
  const [term, setTerm] = useState('all');
  const terms = TERMS.filter((t) => marks.some((m) => m.term_number === t));
  const shown = term === 'all' ? marks : marks.filter((m) => m.term_number === term);

  return (
    <section className="el-panel" aria-labelledby="marks-heading">
      <div className="el-panel__header">
        <div className="el-title-row">
          <h2 id="marks-heading" className="el-panel__title">
            Marks and comments
          </h2>
          <InfoButton label="About these marks" title="Marks and comments">
            <p className="mb-0">Newest first. A comment under a mark is what the teacher wrote about that piece of work.</p>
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
        <EmptyState compact icon={LuChartColumn} title="Nothing marked yet">
          Marks and the teacher’s comments appear here once {child.first_name}’s work is marked.
        </EmptyState>
      ) : (
        <ul className="el-list">
          {shown.map((m) => (
            <li key={m.assessment_id} className="align-items-start">
              <div className="min-w-0">
                <div className="el-cell-primary">{m.assessment_name}</div>
                <div className="el-cell-secondary">
                  {[m.subject_name, `Term ${m.term_number}`, m.scheduled_date && formatDate(m.scheduled_date)].filter(Boolean).join(' · ')}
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
  );
};

export default ChildComments;
