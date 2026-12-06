import { Link, useOutletContext } from 'react-router-dom';
import { LuChartColumn, LuChevronRight, LuMessageSquareQuote, LuTrendingUp } from 'react-icons/lu';
import { useDocumentTitle } from '../../../hooks/useApi';
import { fullName } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import InfoButton from '../../../components/ui/InfoButton';
import ProgressHero from '../../../components/charts/ProgressHero';

/** The Progress tab: the year's average and the term-by-term trend, then two quick links. */
const ChildOverview = () => {
  const { child, subjects, marks } = useOutletContext();
  useDocumentTitle(`${fullName(child)} · Progress`);
  const base = `/parent/children/${child.learner_id}`;
  const strongest = [...subjects].filter((s) => s.average !== null).sort((a, b) => b.average - a.average)[0];
  const latestComment = marks.find((m) => m.teacher_feedback);

  return (
    <div className="el-stack">
      <section className="el-panel" aria-labelledby="progress-heading">
        <div className="el-panel__header">
          <div className="el-title-row">
            <h2 id="progress-heading" className="el-panel__title">
              {child.first_name}’s progress
            </h2>
            <InfoButton label="About this chart" title="About this chart">
              <p>
                The big number is the average of all {child.first_name}’s marks. The chart shows the average for each school
                term, so you can see the direction it’s going.
              </p>
              <p className="mb-0">
                The line across the chart is the grade expectation: level 4 (50%) on the CAPS scale. Points below it are shown
                in amber.
              </p>
            </InfoButton>
          </div>
        </div>
        {marks.length > 0 ? (
          <div className="el-panel__body">
            <ProgressHero child={child} marks={marks} />
          </div>
        ) : (
          <EmptyState compact icon={LuChartColumn} title="No marks yet">
            Marks appear here once {child.first_name}’s teacher records a test or task.
          </EmptyState>
        )}
      </section>

      {(strongest || latestComment) && (
        <div className="el-child-glance">
          {strongest && (
            <Link to={`${base}/subjects`} className="el-glance-card">
              <span className="el-glance-card__icon" aria-hidden="true">
                <LuTrendingUp />
              </span>
              <span className="el-glance-card__text">
                <span className="el-glance-card__label">Strongest subject</span>
                <span className="el-glance-card__title">
                  {strongest.subject_name} · {Math.round(strongest.average)}%
                </span>
                <span className="el-glance-card__more">See every subject</span>
              </span>
              <LuChevronRight className="el-glance-card__go" aria-hidden="true" />
            </Link>
          )}
          {latestComment && (
            <Link to={`${base}/comments`} className="el-glance-card">
              <span className="el-glance-card__icon" aria-hidden="true">
                <LuMessageSquareQuote />
              </span>
              <span className="el-glance-card__text">
                <span className="el-glance-card__label">Latest from the teacher · {latestComment.assessment_name}</span>
                <span className="el-glance-card__quote">“{latestComment.teacher_feedback}”</span>
                <span className="el-glance-card__more">See every comment</span>
              </span>
              <LuChevronRight className="el-glance-card__go" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
};

export default ChildOverview;
