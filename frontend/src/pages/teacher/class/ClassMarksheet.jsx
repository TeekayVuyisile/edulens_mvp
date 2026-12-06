import { useState } from 'react';
import { Form, Table } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import { LuClipboardList } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { ASSESSMENT_TYPES, capsLevel, CAPS_LEVELS, TERMS } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import ClassOverview from '../../../components/charts/ClassOverview';

const Percent = ({ value }) =>
  value === null || value === undefined ? (
    <span className="el-cell-secondary">—</span>
  ) : (
    <span className={value < 50 ? 'el-marksheet__cell--low' : undefined} title={CAPS_LEVELS[capsLevel(value)]}>
      {Math.round(value)}%
    </span>
  );

/** The Marksheet tab: the class at a glance, then learners against assessments, per term. */
const ClassMarksheet = () => {
  const { klass } = useOutletContext();
  useDocumentTitle(`${klass.class_name} · Marksheet`);
  const classId = klass.class_id;
  const [term, setTerm] = useState('');
  const { data, loading } = useApi(`/api/teacher/classes/${classId}/marksheet`, { term: term || undefined });
  // The class trend always covers the whole year, whichever term is picked.
  const year = useApi(term ? `/api/teacher/classes/${classId}/marksheet` : null);

  return (
    <section className="el-panel" aria-label="Marksheet">
      <div className="el-toolbar">
        <Form.Select aria-label="Term" value={term} onChange={(e) => setTerm(e.target.value)}>
          <option value="">Whole year</option>
          {TERMS.map((t) => (
            <option key={t} value={t}>
              Term {t}
            </option>
          ))}
        </Form.Select>
        <span className="el-cell-secondary">Percentages; below 50% in bold red. Scroll sideways for more assessments.</span>
      </div>
      {loading && !data ? (
        <div className="el-panel__body">
          <div className="el-chart-placeholder" />
        </div>
      ) : data.assessments.length === 0 || data.learners.length === 0 ? (
        <EmptyState compact icon={LuClipboardList} title={data.learners.length === 0 ? 'No learners yet' : 'No assessments for this term'}>
          The marksheet fills in as you create assessments and enter marks.
        </EmptyState>
      ) : (
        <>
          <ClassOverview sheet={data} yearSheet={term ? year.data : data} term={term} />
          <div className="el-marksheet">
            <Table className="el-table mb-0" size="sm">
              <thead>
                <tr>
                  <th scope="col" className="el-marksheet__name">Learner</th>
                  {data.assessments.map((a) => (
                    <th key={a.assessment_id} scope="col" className="el-marksheet__col el-marksheet__cell">
                      <Link to={`/teacher/assessments/${a.assessment_id}`}>{a.assessment_name}</Link>
                      <div className="el-cell-secondary fw-normal">{a.subject_name ?? ASSESSMENT_TYPES[a.assessment_type]}</div>
                    </th>
                  ))}
                  <th scope="col" className="el-marksheet__cell">Average</th>
                </tr>
              </thead>
              <tbody>
                {data.learners.map((l) => (
                  <tr key={l.learner_id}>
                    <th scope="row" className="el-marksheet__name fw-semibold">
                      <Link to={`/teacher/learners/${l.learner_id}`} className="text-reset">
                        {l.last_name}, {l.first_name}
                      </Link>
                    </th>
                    {data.assessments.map((a) => (
                      <td key={a.assessment_id} className="el-marksheet__cell">
                        <Percent value={l.marks[a.assessment_id]} />
                      </td>
                    ))}
                    <td className="el-marksheet__cell fw-bold">
                      <Percent value={l.average} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
};

export default ClassMarksheet;
