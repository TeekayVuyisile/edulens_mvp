/**
 * A single headline number. tone picks the icon colour:
 * 'primary' | 'success' | 'warning' | 'neutral'. `text` sets a word or name (a class teacher)
 * smaller than a number.
 */
const StatCard = ({ label, value, icon: Icon, tone = 'primary', hint, loading = false, text = false }) => (
  <div className="el-stat">
    <div className="el-stat__text">
      <span className="el-stat__label">{label}</span>
      {loading ? (
        <span className="el-skeleton el-skeleton--number" aria-hidden="true" />
      ) : (
        <span className={`el-stat__value tabular-nums${text ? ' el-stat__value--text' : ''}`}>{value ?? '—'}</span>
      )}
      {hint && <span className="el-stat__hint">{hint}</span>}
    </div>
    {Icon && (
      <span className={`el-stat__icon el-tone--${tone}`} aria-hidden="true">
        <Icon size={20} />
      </span>
    )}
  </div>
);

export default StatCard;
