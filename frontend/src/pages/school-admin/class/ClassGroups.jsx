import { useOutletContext } from 'react-router-dom';
import ReadingGroups from '../../../components/literacy/ReadingGroups';

/** Class › Reading groups. */
const ClassGroups = () => {
  const { klass } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="tab-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="tab-heading" className="el-panel__title">
            Reading groups
          </h2>
          <p className="el-panel__subtitle">How the class’s teachers group learners for guided reading.</p>
        </div>
      </div>
      <ReadingGroups klass={klass} role="school-admin" />
    </section>
  );
};

export default ClassGroups;
