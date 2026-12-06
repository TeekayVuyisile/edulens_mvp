import { useOutletContext } from 'react-router-dom';
import ClassReadingTab from '../../../components/literacy/ClassReadingTab';

/** Class › Reading. */
const ClassReading = () => {
  const { klass, learners } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="tab-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="tab-heading" className="el-panel__title">
            Reading
          </h2>
          <p className="el-panel__subtitle">Each learner’s reading level this year, from their teachers’ assessments.</p>
        </div>
      </div>
      <ClassReadingTab klass={klass} learners={learners} role="school-admin" />
    </section>
  );
};

export default ClassReading;
