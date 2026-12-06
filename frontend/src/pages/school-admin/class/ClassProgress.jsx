import { useOutletContext } from 'react-router-dom';
import ClassProgressPanel from '../../../components/literacy/ClassProgress';

/** Class › Progress. */
const ClassProgress = () => {
  const { klass } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="tab-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="tab-heading" className="el-panel__title">
            Progress
          </h2>
          <p className="el-panel__subtitle">How reading changed this term, and who still needs an assessment.</p>
        </div>
      </div>
      <ClassProgressPanel klass={klass} role="school-admin" />
    </section>
  );
};

export default ClassProgress;
