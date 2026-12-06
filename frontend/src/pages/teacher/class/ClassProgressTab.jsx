import { useOutletContext } from 'react-router-dom';
import { useDocumentTitle } from '../../../hooks/useApi';
import ClassProgress from '../../../components/literacy/ClassProgress';

/** The Progress tab of a class. */
const ClassProgressTab = () => {
  const { klass } = useOutletContext();
  useDocumentTitle(`${klass.class_name} · Progress`);
  return (
    <section className="el-panel" aria-label="Progress">
      <ClassProgress klass={klass} />
    </section>
  );
};

export default ClassProgressTab;
