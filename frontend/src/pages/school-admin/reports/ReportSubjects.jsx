import { useOutletContext } from 'react-router-dom';
import RankedMeters from '../../../components/charts/RankedMeters';

/** Reports › Subjects: average mark per subject, highest first. */
const ReportSubjects = () => {
  const { data, scope } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="subjects-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="subjects-heading" className="el-panel__title">
            Subjects
          </h2>
          <p className="el-panel__subtitle">Average mark per subject in {scope}, highest first.</p>
        </div>
      </div>
      <div className="el-panel__body">
        <RankedMeters
          label="Average mark per subject"
          rows={data.subjects.map((s) => ({
            id: s.subject_name,
            name: s.subject_name,
            value: s.average,
            meta: `${s.assessments} assessment${s.assessments === 1 ? '' : 's'}`,
          }))}
        />
      </div>
    </section>
  );
};

export default ReportSubjects;
