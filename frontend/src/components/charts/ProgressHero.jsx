import { CAPS_LEVELS, capsLevel } from '../../lib/format';
import { EXPECTATION, latestChange, termAverages } from '../../lib/progress';
import { LevelPill } from '../learners/LearnerPanels';
import ProgressTrend from './ProgressTrend';
import { Change } from './SubjectMeters';

/**
 * The top of a child's progress page: one big number (the year's average with its CAPS
 * level), a sentence that says what it means, the change since last term, and the
 * average per term as a trend once there are two terms to compare.
 */
const ProgressHero = ({ child, marks }) => {
  const points = termAverages(marks);
  const change = latestChange(points);
  const average = child.average ?? points[points.length - 1]?.average ?? null;
  if (average === null) return null;
  const level = capsLevel(average);
  const name = CAPS_LEVELS[level].replace(/ \(.*\)/, '').toLowerCase();
  return (
    <div className="el-progress-hero">
      <div className="el-progress-hero__figure">
        <span className="el-progress-hero__label">This year</span>
        <span className="el-progress-hero__number">
          {average}%
          <LevelPill percentage={average} />
        </span>
        <p className="el-progress-hero__words">
          {average >= EXPECTATION
            ? `${child.first_name}’s marks average level ${level} (${name}): at or above what the grade expects.`
            : `${child.first_name}’s marks average level ${level} (${name}). The grade expects level 4, and the teacher is there to help.`}
        </p>
        {change && (
          <span className="el-change-chip">
            <Change change={change} />
          </span>
        )}
      </div>
      {points.length >= 2 ? (
        <ProgressTrend points={points} label={`${child.first_name}’s average mark per term`} />
      ) : (
        <p className="el-progress-hero__single">A term-by-term chart appears here once {child.first_name} has marks from a second term.</p>
      )}
    </div>
  );
};

export default ProgressHero;
