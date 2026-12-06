import { useOutletContext } from 'react-router-dom';
import { useDocumentTitle } from '../../../hooks/useApi';
import ClassReadingTab from '../../../components/literacy/ClassReadingTab';

/** The Reading tab of a class. */
const ClassReading = () => {
  const { klass, learners } = useOutletContext();
  useDocumentTitle(`${klass.class_name} · Reading`);
  return (
    <section className="el-panel" aria-label="Reading">
      <ClassReadingTab klass={klass} learners={learners} />
    </section>
  );
};

export default ClassReading;
