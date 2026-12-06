import {
  LuBookOpen,
  LuBookOpenCheck,
  LuCalendarCheck,
  LuBuilding2,
  LuChartColumn,
  LuClipboardList,
  LuFileText,
  LuGamepad2,
  LuHeart,
  LuLayoutDashboard,
  LuMessagesSquare,
  LuRoute,
  LuSchool,
  LuShieldCheck,
  LuUsers,
  LuUserRoundCog,
} from 'react-icons/lu';

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  school_admin: 'School Admin',
  teacher: 'Teacher',
  parent: 'Parent',
};

/**
 * Sidebar sections per role. Each item: { to, label, icon, end?, badge? }.
 * `end` makes the link active only on an exact path match; `badge: 'messages'`
 * shows the number of unread conversations and announcements.
 */
export const NAVIGATION = {
  super_admin: [
    { heading: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: LuLayoutDashboard }] },
    {
      heading: 'Platform',
      items: [
        { to: '/super-admin/schools', label: 'Schools', icon: LuBuilding2 },
        { to: '/super-admin/curricula', label: 'Curricula', icon: LuBookOpen },
        { to: '/super-admin/literacy', label: 'Literacy', icon: LuBookOpenCheck },
        { to: '/super-admin/users', label: 'Users', icon: LuUserRoundCog },
      ],
    },
  ],
  school_admin: [
    { heading: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: LuLayoutDashboard }] },
    {
      heading: 'School',
      items: [
        { to: '/school-admin/classes', label: 'Classes', icon: LuSchool },
        { to: '/school-admin/teachers', label: 'Teachers', icon: LuUserRoundCog },
        { to: '/school-admin/learners', label: 'Learners', icon: LuUsers },
        { to: '/school-admin/reports', label: 'Reports', icon: LuChartColumn },
        { to: '/school-admin/year-end', label: 'Year end', icon: LuCalendarCheck },
        { to: '/school-admin/privacy', label: 'Privacy', icon: LuShieldCheck },
      ],
    },
    {
      heading: 'Parents',
      items: [{ to: '/school-admin/messages', label: 'Messages', icon: LuMessagesSquare, badge: 'messages' }],
    },
  ],
  parent: [
    {
      heading: 'Overview',
      items: [
        { to: '/dashboard', label: 'My children', icon: LuHeart },
        { to: '/parent/messages', label: 'Messages', icon: LuMessagesSquare, badge: 'messages' },
        { to: '/parent/games', label: 'Games', icon: LuGamepad2 },
        { to: '/parent/privacy', label: 'Privacy', icon: LuShieldCheck },
      ],
    },
  ],
  teacher: [
    { heading: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: LuLayoutDashboard }] },
    {
      heading: 'Teaching',
      items: [
        { to: '/teacher/classes', label: 'My classes', icon: LuSchool },
        { to: '/teacher/assessments', label: 'Assessments', icon: LuClipboardList },
        { to: '/teacher/worksheets', label: 'Worksheets', icon: LuFileText },
        { to: '/teacher/activities', label: 'Activities', icon: LuRoute },
        { to: '/teacher/messages', label: 'Messages', icon: LuMessagesSquare, badge: 'messages' },
      ],
    },
  ],
};

export const navigationFor = (role) => NAVIGATION[role] ?? [];
