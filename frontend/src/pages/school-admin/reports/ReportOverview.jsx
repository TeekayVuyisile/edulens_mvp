import { useOutletContext } from 'react-router-dom';
import { BarsChart } from '../../../components/charts/Charts';
import ProgressTrend from '../../../components/charts/ProgressTrend';

/** Reports › Overview: the term trend and how marks spread across the CAPS levels. */
const ReportOverview = () => {
  const { data, scope } = useOutletContext();
  // Every level 7 → 1 in order, so the shape of the distribution is honest.
  const levelData = [7, 6, 5, 4, 3, 2, 1].map((level) => ({
    level: `L${level}`,
    marks: data.levels.find((l) => l.level === level)?.marks ?? 0,
  }));
  const termPoints = (data.terms ?? []).map((t) => ({ key: `${data.year}-${t.term}`, year: data.year, term: t.term, average: t.average, count: t.marks }));

  return (
    <div className={termPoints.length >= 2 ? 'el-split el-split--even' : undefined}>
      {termPoints.length >= 2 && (
        <section className="el-panel" aria-labelledby="terms-heading">
          <div className="el-panel__header">
            <div>
              <h2 id="terms-heading" className="el-panel__title">
                Term by term
              </h2>
              <p className="el-panel__subtitle">
                The average mark in {scope} for each term of {data.year}, against the grade expectation (50%).
              </p>
            </div>
          </div>
          <div className="el-panel__body">
            <ProgressTrend points={termPoints} label={`Average mark per term in ${scope}, ${data.year}`} />
          </div>
        </section>
      )}
      <section className="el-panel" aria-labelledby="levels-heading">
        <div className="el-panel__header">
          <div>
            <h2 id="levels-heading" className="el-panel__title">
              Achievement levels
            </h2>
            <p className="el-panel__subtitle">Marks per CAPS level, from Outstanding (L7, 80%+) to Not achieved (L1, below 30%).</p>
          </div>
        </div>
        <div className="el-panel__body">
          <BarsChart data={levelData} xKey="level" yKey="marks" label="Marks per achievement level" unit="marks" />
        </div>
      </section>
    </div>
  );
};

export default ReportOverview;
