import { useOutletContext } from 'react-router-dom';
import { gradeLabel } from '../../../lib/format';
import RankedMeters from '../../../components/charts/RankedMeters';

/** Reports › Classes: average mark per class, highest first. */
const ReportClasses = () => {
  const { data } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="classes-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="classes-heading" className="el-panel__title">
            Classes
          </h2>
          <p className="el-panel__subtitle">Average mark per class, highest first, with how many marks were below 50%.</p>
        </div>
      </div>
      <div className="el-panel__body">
        <RankedMeters
          label="Average mark per class"
          rows={data.classes.map((c) => ({
            id: c.class_id,
            name: c.class_name,
            to: `/school-admin/classes/${c.class_id}`,
            value: c.average,
            meta: [
              gradeLabel(c.grade_level),
              c.teacher_first_name ? `${c.teacher_first_name} ${c.teacher_last_name}` : 'No class teacher',
              `${c.assessments} assessment${c.assessments === 1 ? '' : 's'}`,
              `${c.marks_below_50} below 50%`,
            ].join(' · '),
          }))}
        />
      </div>
    </section>
  );
};

export default ReportClasses;
