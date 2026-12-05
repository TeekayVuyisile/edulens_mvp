import { LuArrowDownRight, LuArrowUpRight, LuMinus } from 'react-icons/lu';
import '../../styles/charts.css';
import RankedMeters from './RankedMeters';

/** "▲ 6 since T2" in words and an arrow (never colour alone). */
export const Change = ({ change, compact = false }) => {
  if (!change) return null;
  const { delta, from } = change;
  const flat = Math.abs(delta) < 1;
  const Icon = flat ? LuMinus : delta > 0 ? LuArrowUpRight : LuArrowDownRight;
  const tone = flat ? 'flat' : delta > 0 ? 'up' : 'down';
  const words = flat
    ? `About the same as Term ${from.term}`
    : `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(Math.round(delta))}% since Term ${from.term}`;
  return (
    <span className={`el-change el-change--${tone}`}>
      <Icon aria-hidden="true" />
      {compact ? (
        <>
          <span aria-hidden="true">{flat ? 'Same' : `${Math.abs(Math.round(delta))}%`}</span>
          <span className="visually-hidden">{words}</span>
        </>
      ) : (
        words
      )}
    </span>
  );
};

/**
 * Average per subject as ranked meters (see RankedMeters), with "1 mark" and the change
 * since the subject's previous term under each name.
 *
 * subjects: [{ subject_name, average, assessments }]; changes: { [subject_name]: change }.
 */
const SubjectMeters = ({ subjects, changes = {}, label }) => (
  <RankedMeters
    label={label}
    rows={subjects.map((s) => ({
      id: s.subject_name,
      name: s.subject_name,
      value: s.average,
      meta: (
        <>
          {s.assessments} mark{s.assessments === 1 ? '' : 's'}
          {changes[s.subject_name] && (
            <>
              <span aria-hidden="true"> · </span>
              <Change change={changes[s.subject_name]} />
            </>
          )}
        </>
      ),
    }))}
  />
);

export default SubjectMeters;
