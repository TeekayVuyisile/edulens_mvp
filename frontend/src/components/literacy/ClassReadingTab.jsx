import { useState } from 'react';
import { Button, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuBookOpenCheck, LuInfo, LuPrinter } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { currentTerm, formatDate, fullName } from '../../lib/format';
import { LEVEL_KEYS, LEVELS, watchSentence } from '../../lib/literacy';
import '../../styles/literacy.css';
import EmptyState from '../ui/EmptyState';
import FilterTabs from '../ui/FilterTabs';
import StatusBadge from '../ui/StatusBadge';
import TableSkeleton from '../ui/TableSkeleton';
import ScoreChips from './ScoreChips';
import BandBars from '../charts/BandBars';

/**
 * A class's reading this year: each learner's level and latest score per skill, who
 * needs support, and who is still to assess. Teachers can assess from here; school
 * admins (`role="school-admin"`) read it.
 */
const ClassReadingTab = ({ klass, learners, role = 'teacher' }) => {
  const isTeacher = role === 'teacher';
  const { data, error, reload } = useApi(`/api/${role}/literacy/profiles`, { class_id: klass.class_id });
  const formsQuery = useApi(isTeacher ? '/api/teacher/literacy/forms' : null, { grade: klass.grade_level });
  const sheetForm =
    formsQuery.data?.forms.find((f) => f.language === (klass.language_of_teaching ?? 'English')) ?? formsQuery.data?.forms[0];
  const [level, setLevel] = useState('all');

  const profiles = new Map((data?.profiles ?? []).map((p) => [p.learner_id, p]));
  const term = Number(currentTerm());
  const assessedThisTerm = (p) => p?.latest?.term === term && p.latest.academic_year === data?.year;
  const doneThisTerm = learners.filter((l) => assessedThisTerm(profiles.get(l.learner_id))).length;
  const shown = level === 'all' ? learners : learners.filter((l) => (profiles.get(l.learner_id)?.level ?? 'none') === level);
  const provisional = data?.profiles.some((p) => p.provisional);

  if (error && !data) {
    return (
      <EmptyState compact icon={LuBookOpenCheck} title="Couldn’t load reading results" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }
  if (learners.length === 0) {
    return <EmptyState compact icon={LuBookOpenCheck} title="No learners in this class yet" />;
  }

  return (
    <>
      <div className="el-reading-summary">
        <p className="mb-0">
          <strong className="tabular-nums">
            {doneThisTerm} of {learners.length}
          </strong>{' '}
          assessed in term {term}
        </p>
        {sheetForm && (
          <Link
            to={`/teacher/literacy/forms/${sheetForm.form_id}/sheet`}
            target="_blank"
            rel="noopener"
            className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-2"
          >
            <LuPrinter aria-hidden="true" /> Learner sheet
            <span className="visually-hidden"> (opens in a new tab)</span>
          </Link>
        )}
      </div>
      {data && data.profiles.some((p) => p.level) && (
        <div className="el-panel__body el-reading-glance">
          <h3 className="el-chart-heading">
            The class at a glance <span>· each learner’s weakest skill this year. Tap a colour to list those learners.</span>
          </h3>
          <BandBars
            size="lg"
            label={`Reading levels in ${klass.class_name} this year`}
            noLevelLabel="No level yet"
            rows={[{ id: 'class', counts: data.counts }]}
            selected={level === 'all' ? null : level === 'none' ? 'no_level' : level}
            onSelect={(band) => setLevel(band === 'no_level' ? 'none' : band)}
          />
        </div>
      )}
      {data && (
        <div className="el-toolbar">
          <FilterTabs
            label="Reading level"
            value={level}
            onChange={setLevel}
            options={[
              { value: 'all', label: 'All', count: learners.length },
              ...LEVEL_KEYS.map((key) => ({ value: key, label: LEVELS[key].label, count: data.counts[key] })),
              { value: 'none', label: 'No level yet', count: data.counts.no_level },
            ]}
          />
        </div>
      )}
      {provisional && (
        <p className="el-reading-note">
          <LuInfo aria-hidden="true" /> Levels compare each score with the benchmark for the grade and term. These benchmarks
          are provisional until they are confirmed, so treat the levels as a guide.
        </p>
      )}
      <div className="el-table-wrap">
        <Table className="el-table">
          <thead>
            <tr>
              <th scope="col">Learner</th>
              <th scope="col" className="d-none d-md-table-cell">
                Latest scores this year
              </th>
              {isTeacher && (
                <th scope="col" className="el-cell-actions">
                  <span className="visually-hidden">Assess</span>
                </th>
              )}
            </tr>
          </thead>
          {!data ? (
            <TableSkeleton rows={Math.min(learners.length, 6)} columns={isTeacher ? 3 : 2} />
          ) : (
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan={isTeacher ? 3 : 2} className="text-body-secondary">
                    No learners at this level.
                  </td>
                </tr>
              )}
              {shown.map((l) => {
                const p = profiles.get(l.learner_id);
                const scores = p?.skills.length > 0 && <ScoreChips results={p.skills} label={`${l.first_name}’s latest scores`} />;
                return (
                  <tr key={l.learner_id}>
                    <td>
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <Link to={`/${role}/learners/${l.learner_id}`} className="el-cell-primary text-reset">
                          {fullName(l)}
                        </Link>
                        {p?.level && <StatusBadge status={p.level} />}
                      </div>
                      <div className="el-cell-secondary">
                        {p?.latest ? (
                          <Link to={`/${role}/literacy/results/${p.latest.literacy_assessment_id}`}>
                            Last assessed {formatDate(p.latest.recorded_at)} · term {p.latest.term}
                          </Link>
                        ) : (
                          'Not assessed this year'
                        )}
                      </div>
                      {p?.watch?.length > 0 && (
                        <ul className="el-watch">
                          {p.watch.map((note) => (
                            <li key={note.kind === 'fell' ? note.subtask : 'several'}>{watchSentence(note)}</li>
                          ))}
                        </ul>
                      )}
                      <div className="d-md-none">{scores}</div>
                    </td>
                    <td className="d-none d-md-table-cell">{scores || <span className="text-body-secondary">—</span>}</td>
                    {isTeacher && (
                      <td className="el-cell-actions">
                        {klass.is_active && (
                          <Link
                            to={`/teacher/literacy/assess/${l.learner_id}`}
                            className={`btn btn-sm ${assessedThisTerm(p) ? 'btn-outline-primary' : 'btn-primary'}`}
                            aria-label={`Assess ${fullName(l)}`}
                          >
                            Assess
                          </Link>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          )}
        </Table>
      </div>
    </>
  );
};

export default ClassReadingTab;
