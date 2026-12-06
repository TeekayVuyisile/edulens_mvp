import { Table } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import { LuCircleCheck } from 'react-icons/lu';
import { capsLevel } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';

/** Reports › Needs support: learners averaging below 50%, lowest first. */
const ReportSupport = () => {
  const { data, scope } = useOutletContext();
  const learners = data.needsSupport;
  return (
    <section className="el-panel" aria-labelledby="support-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="support-heading" className="el-panel__title">
            Learners who need support
          </h2>
          <p className="el-panel__subtitle">Learners in {scope} averaging below 50%, lowest first. Open a learner to see their marks and reading.</p>
        </div>
      </div>
      {learners.length === 0 ? (
        <EmptyState compact icon={LuCircleCheck} title="Nobody is below 50%" />
      ) : (
        <div className="el-table-wrap">
          <Table className="el-table mb-0">
            <thead>
              <tr>
                <th scope="col">Learner</th>
                <th scope="col" className="d-none d-md-table-cell">
                  Class
                </th>
                <th scope="col" className="d-none d-md-table-cell text-end">
                  Marks
                </th>
                <th scope="col" className="text-end">
                  Average
                </th>
              </tr>
            </thead>
            <tbody>
              {learners.map((l) => (
                <tr key={l.learner_id}>
                  <td>
                    <Link to={`/school-admin/learners/${l.learner_id}`} className="el-cell-primary">
                      {l.last_name}, {l.first_name}
                    </Link>
                    <div className="el-cell-secondary d-md-none">
                      {l.class_name ?? 'Not in a class'} · {l.marks} mark{l.marks === 1 ? '' : 's'}
                    </div>
                  </td>
                  <td className="d-none d-md-table-cell">{l.class_name ?? 'Not in a class'}</td>
                  <td className="d-none d-md-table-cell text-end tabular-nums">{l.marks}</td>
                  <td className="text-end text-nowrap">
                    <span className="tabular-nums fw-semibold">{l.average}%</span>{' '}
                    <span className={`el-level el-level--${capsLevel(l.average)}`}>L{capsLevel(l.average)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </section>
  );
};

export default ReportSupport;
