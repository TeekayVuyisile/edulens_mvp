// Status is always shown as a word plus a coloured dot, never colour alone.
const STATUSES = {
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'neutral' },
  pending: { label: 'Invite pending', tone: 'warning' },
  archived: { label: 'Archived', tone: 'neutral' },
  attention: { label: 'Needs attention', tone: 'warning' },
  unplaced: { label: 'Not in a class', tone: 'warning' },
  left: { label: 'Left school', tone: 'neutral' },
  full: { label: 'Full', tone: 'warning' },
  draft: { label: 'Draft', tone: 'warning' },
  published: { label: 'Published', tone: 'success' },
  provisional: { label: 'Provisional', tone: 'warning' },
  // Reading levels (lib/literacy.js LEVELS)
  on_track: { label: 'On track', tone: 'success' },
  needs_support: { label: 'Needs support', tone: 'warning' },
  urgent: { label: 'Needs urgent support', tone: 'danger' },
  extra_help: { label: 'Getting extra help', tone: 'primary' }, // what parents see instead of the two support levels
};

const StatusBadge = ({ status, label }) => {
  const config = STATUSES[status] ?? { label: status, tone: 'neutral' };
  return (
    <span className={`el-status-badge el-tone--${config.tone}`}>
      <span className="el-status-badge__dot" aria-hidden="true" />
      {label ?? config.label}
    </span>
  );
};

export default StatusBadge;
