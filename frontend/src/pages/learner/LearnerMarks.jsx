import { useState } from 'react';
import { Table } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import { LuClipboardList } from 'react-icons/lu';
import { useDocumentTitle } from '../../hooks/useApi';
import { formatDate, formatMarks, fullName, TERMS } from '../../lib/format';
import EmptyState from '../../components/ui/EmptyState';
import FilterTabs from '../../components/ui/FilterTabs';
import { LevelPill, Panel } from '../../components/learners/LearnerPanels';

/** Marks: every mark, newest first, with the teacher's comment; filter by term. */
const LearnerMarks = () => {
  const { learner, marks, role } = useOutletContext();
  useDocumentTitle(`${fullName(learner)} · Marks`);
  const [term, setTerm] = useState('all');
  const terms = TERMS.filter((t) => marks.some((m) => m.term_number === t));
  const shown = term === 'all' ? marks : marks.filter((m) => m.term_number === term);

  return (
    <Panel id="all-marks-heading" title="All marks" subtitle="Newest first, with the teacher’s comments.">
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
        <EmptyState compact icon={LuClipboardList} title="No marks yet" />
      ) : (
        <div className="el-table-wrap">
          <Table className="el-table">
            <thead>
              <tr>
                <th scope="col">Assessment</th>
                <th scope="col" className="text-end d-none d-sm-table-cell">Mark</th>
                <th scope="col" className="text-end">Result</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <tr key={m.assessment_id}>
                  <td>
                    {role === 'teacher' ? (
                      <Link to={`/teacher/assessments/${m.assessment_id}`} className="el-cell-primary">
                        {m.assessment_name}
                      </Link>
                    ) : (
                      <span className="el-cell-primary">{m.assessment_name}</span>
                    )}
                    <div className="el-cell-secondary">
                      {[m.subject_name, m.class_name, `Term ${m.term_number}`, m.scheduled_date && formatDate(m.scheduled_date)]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {m.teacher_feedback && <div className="el-mark-comment">“{m.teacher_feedback}”</div>}
                  </td>
                  <td className="text-end tabular-nums d-none d-sm-table-cell text-nowrap">
                    {formatMarks(m.marks_obtained)} / {formatMarks(m.total_marks)}
                  </td>
                  <td className="text-end text-nowrap">
                    <span className="tabular-nums fw-semibold me-2">{Math.round(m.percentage)}%</span>
                    <LevelPill percentage={m.percentage} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </Panel>
  );
};

export default LearnerMarks;
