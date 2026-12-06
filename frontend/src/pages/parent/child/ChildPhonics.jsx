import { Link, useOutletContext } from 'react-router-dom';
import { LuGamepad2 } from 'react-icons/lu';
import { useDocumentTitle } from '../../../hooks/useApi';
import { fullName, isCurrentLearner } from '../../../lib/format';
import PracticeSummary from '../../../components/phonics/PracticeSummary';

/** The Phonics tab: what the child practised in the games, and a way in to play. */
const ChildPhonics = () => {
  const { child } = useOutletContext();
  useDocumentTitle(`${fullName(child)} · Phonics`);
  return (
    <div className="el-stack">
      {isCurrentLearner(child) && (
        <section className="el-play-callout" aria-labelledby="play-callout-title">
          <span className="el-play-callout__icon" aria-hidden="true">
            <LuGamepad2 />
          </span>
          <div className="el-play-callout__text">
            <h2 id="play-callout-title" className="el-play-callout__title">
              Play together at home
            </h2>
            <p className="mb-0">Ten minutes of letter-sound games a day helps {child.first_name} learn to read.</p>
          </div>
          <Link to={`/parent/children/${child.learner_id}/games`} className="btn btn-primary el-play-callout__action">
            Open the games
          </Link>
        </section>
      )}
      <PracticeSummary url={`/api/parent/children/${child.learner_id}/phonics`} audience="parent" />
    </div>
  );
};

export default ChildPhonics;
