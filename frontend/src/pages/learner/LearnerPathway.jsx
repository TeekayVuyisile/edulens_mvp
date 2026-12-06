import { useOutletContext } from 'react-router-dom';
import { LuRoute } from 'react-icons/lu';
import { useDocumentTitle } from '../../hooks/useApi';
import { fullName } from '../../lib/format';
import EmptyState from '../../components/ui/EmptyState';
import PathwayPanel from '../../components/literacy/PathwayPanel';

/** Pathway: the learner's reading activities, step by step. */
const LearnerPathway = () => {
  const { learner, role } = useOutletContext();
  useDocumentTitle(`${fullName(learner)} · Pathway`);
  if (!learner.current_class_id) {
    return (
      <section className="el-panel">
        <EmptyState icon={LuRoute} title="No pathway">
          A learning pathway belongs to a class. Place {learner.first_name} in a class first.
        </EmptyState>
      </section>
    );
  }
  return <PathwayPanel learner={learner} role={role} />;
};

export default LearnerPathway;
