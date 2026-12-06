import { useOutletContext } from 'react-router-dom';
import { useDocumentTitle } from '../../../hooks/useApi';
import ReadingGroups from '../../../components/literacy/ReadingGroups';

/** The Reading groups tab of a class. */
const ClassGroups = () => {
  const { klass } = useOutletContext();
  useDocumentTitle(`${klass.class_name} · Reading groups`);
  return (
    <section className="el-panel" aria-label="Reading groups">
      <ReadingGroups klass={klass} />
    </section>
  );
};

export default ClassGroups;
