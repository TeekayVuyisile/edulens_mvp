import { LuMessagesSquare } from 'react-icons/lu';
import { useAuth } from '../../contexts/useAuth';
import EmptyState from '../../components/ui/EmptyState';

/** The right pane of Messages before anything is opened (desktop only; phones show the list). */
const Messages = () => {
  const { user } = useAuth();
  return (
    <section className="el-panel el-messages__empty" aria-label="No conversation open">
      <EmptyState icon={LuMessagesSquare} title="Pick a conversation">
        {user.role === 'parent'
          ? 'Choose a conversation or an announcement on the left to read it here.'
          : 'Choose a conversation or an announcement on the left. Replies appear here as they arrive.'}
      </EmptyState>
    </section>
  );
};

export default Messages;
