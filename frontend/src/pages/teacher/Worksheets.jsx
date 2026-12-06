import { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuFileText, LuLayers, LuSparkles } from 'react-icons/lu';
import { useApi, useDebouncedValue, useDocumentTitle } from '../../hooks/useApi';
import { CLASS_GRADES, formatDate, gradeLabel } from '../../lib/format';
import PageHeader from '../../components/ui/PageHeader';
import FilterTabs from '../../components/ui/FilterTabs';
import SearchInput from '../../components/ui/SearchInput';
import EmptyState from '../../components/ui/EmptyState';

const libraryCards = (worksheets) => {
  const cards = [];
  const seen = new Set();
  for (const worksheet of worksheets) {
    if (worksheet.set_id) {
      if (seen.has(worksheet.set_id)) continue;
      seen.add(worksheet.set_id);
      cards.push({ kind: 'set', ...worksheet });
    } else {
      cards.push({ kind: 'sheet', worksheet });
    }
  }
  return cards;
};

const Worksheets = () => {
  useDocumentTitle('Worksheets');
  const [scope, setScope] = useState('school');
  const [grade, setGrade] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const { data, loading, error, reload } = useApi('/api/teacher/worksheets/library', {
    mine: scope === 'mine' ? 'true' : undefined,
    grade: grade || undefined,
    search: debouncedSearch || undefined,
  });
  const worksheets = data?.worksheets ?? [];
  const filtering = Boolean(debouncedSearch || grade || scope === 'mine');

  return (
    <>
      <PageHeader
        title="Worksheets"
        description="Worksheets your school has made. A set is one idea at three levels, one for each reading group. Learners can print them or answer on a device."
        actions={
          <div className="d-flex flex-wrap gap-2">
            <Button as={Link} to="/teacher/worksheets/sets/new" className="d-inline-flex align-items-center gap-2">
              <LuSparkles aria-hidden="true" /> New worksheet set
            </Button>
            <Button as={Link} to="/teacher/worksheets/new" variant="light" className="d-inline-flex align-items-center gap-2">
              <LuFileText aria-hidden="true" /> New worksheet
            </Button>
          </div>
        }
      />

      <section className="el-panel mb-4" aria-label="Filter worksheets">
        <div className="el-toolbar border-0">
          <FilterTabs
            label="Whose worksheets"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'school', label: 'Whole school' },
              { value: 'mine', label: 'Mine' },
            ]}
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Search title, subject or topic" label="Search worksheets" />
          <Form.Select aria-label="Grade" value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="">All grades</option>
            {CLASS_GRADES.map((g) => (
              <option key={g} value={g}>
                {gradeLabel(g)}
              </option>
            ))}
          </Form.Select>
        </div>
      </section>

      {error && !data ? (
        <EmptyState icon={LuFileText} title="Couldn’t load worksheets" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : loading && !data ? (
        <div className="el-chart-placeholder" />
      ) : worksheets.length === 0 ? (
        <section className="el-panel">
          <EmptyState
            icon={LuFileText}
            title={filtering ? 'No worksheets match' : 'No worksheets yet'}
            action={!filtering && <Button as={Link} to="/teacher/worksheets/sets/new">Make the first set</Button>}
          >
            {filtering ? 'Try a different search or filter.' : 'Worksheets you and your colleagues save appear here, ready to print.'}
          </EmptyState>
        </section>
      ) : (
        <div className="el-worksheet-cards">
          {libraryCards(worksheets).map((card) => card.kind === 'set' ? (
            <Link key={card.set_id} to={`/teacher/worksheets/sets/${card.set_id}`} className="el-worksheet-card">
              <span className="el-worksheet-card__top">
                <span className="el-worksheet-card__icon el-worksheet-card__icon--set" aria-hidden="true">
                  <LuLayers />
                </span>
                <span className="el-chip el-chip--accent">Set · 3 levels</span>
              </span>
              <span className="el-worksheet-card__title">{card.concept}</span>
              <span className="el-cell-secondary">{[card.set_class_name, gradeLabel(card.grade_level)].filter(Boolean).join(' · ')}</span>
              <span className="el-worksheet-card__foot">
                {card.teacher_first_name} {card.teacher_last_name} · {formatDate(card.created_at)}
              </span>
            </Link>
          ) : (
            <Link key={card.worksheet.worksheet_id} to={`/teacher/worksheets/${card.worksheet.worksheet_id}`} className="el-worksheet-card">
              <span className="el-worksheet-card__top">
                <span className="el-worksheet-card__icon" aria-hidden="true">
                  <LuFileText />
                </span>
                <span className="el-chip">{card.worksheet.question_count} questions</span>
              </span>
              <span className="el-worksheet-card__title">{card.worksheet.worksheet_title}</span>
              <span className="el-cell-secondary">
                {[card.worksheet.subject_name, gradeLabel(card.worksheet.grade_level), card.worksheet.topic_name, card.worksheet.language !== 'English' && card.worksheet.language]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <span className="el-worksheet-card__foot">
                {card.worksheet.teacher_first_name} {card.worksheet.teacher_last_name} · {formatDate(card.worksheet.created_at)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
};

export default Worksheets;
