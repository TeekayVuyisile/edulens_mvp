import BandBars from '../../../components/charts/BandBars';
import { OUTCOME_BANDS } from './outcomes';

const staying = (counts, sum) => (
  <>
    <strong className="tabular-nums">{(counts.promote ?? 0) + (counts.repeat ?? 0)}</strong>
    <span className="el-cell-secondary"> of {sum} stay on</span>
  </>
);

/** Outcomes per grade (and for the school) as stacked bars. */
const OutcomeBars = ({ rows, label, size }) => <BandBars rows={rows} label={label} bands={OUTCOME_BANDS} figure={staying} size={size} />;

export default OutcomeBars;
