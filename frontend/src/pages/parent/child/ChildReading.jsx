import { useOutletContext } from 'react-router-dom';
import { LuBookOpen } from 'react-icons/lu';
import { useDocumentTitle } from '../../../hooks/useApi';
import { fullName } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import ParentReading from '../../../components/literacy/ParentReading';

/** The Reading tab: reading level per skill and the teacher's tips for home. */
const ChildReading = () => {
  const { child, reading } = useOutletContext();
  useDocumentTitle(`${fullName(child)} · Reading`);
  if (!reading) {
    return (
      <section className="el-panel">
        <EmptyState icon={LuBookOpen} title="No reading check yet">
          When {child.first_name}’s teacher listens to {child.first_name} read, the results show here.
        </EmptyState>
      </section>
    );
  }
  return <ParentReading child={child} reading={reading} />;
};

export default ChildReading;
