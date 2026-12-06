import { LuBuilding2 } from 'react-icons/lu';
import { currentTerm } from '../../lib/format';

/**
 * The card under the logo: where the person works and which term it is. Staff see their
 * school; the super admin sees the platform. Parents follow children at different
 * schools, so they get no card.
 */
const SidebarContext = ({ user }) => {
  if (user.role === 'parent') return null;
  const year = new Date().getFullYear();
  const [title, detail] =
    user.role === 'super_admin'
      ? ['Edulens platform', 'All schools']
      : [user.school_name || 'Your school', `Term ${currentTerm()} · ${year}`];

  return (
    <div className="el-sidebar__context">
      <span className="el-sidebar__context-icon" aria-hidden="true">
        <LuBuilding2 size={16} />
      </span>
      <span className="el-sidebar__context-text">
        <span className="el-sidebar__context-title">{title}</span>
        <span className="el-sidebar__context-detail">{detail}</span>
      </span>
    </div>
  );
};

export default SidebarContext;
