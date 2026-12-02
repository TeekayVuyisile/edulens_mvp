import { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuRoute } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { gradeLabel } from '../../../lib/format';
import { activityMeta, SUBTASK_KEYS, SUBTASKS } from '../../../lib/literacy';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import '../../../styles/literacy.css';

const GRADES = ['R', '1', '2', '3'];

/** The reading activity library: what learning pathways are made of, for any lesson too. */
const Activities = () => {
  useDocumentTitle('Reading activities');
  const [skill, setSkill] = useState('');
  const [grade, setGrade] = useState('');
  const { data, error, reload } = useApi('/api/teacher/activities', { skill: skill || undefined, grade: grade || undefined });
  const activities = data?.activities ?? [];

  return (
    <>
      <PageHeader
        title="Reading activities"
        description="Short, teacher-led activities for each reading skill, from first steps (build) to practice and stretch. Learning pathways are made of these."
      />
      <section className="el-panel" aria-label="Activities">
        <div className="el-toolbar el-activity-filters">
          <Form.Group controlId="activity-skill">
            <Form.Label className="small mb-1">Skill</Form.Label>
            <Form.Select size="sm" value={skill} onChange={(e) => setSkill(e.target.value)}>
              <option value="">All skills</option>
              {SUBTASK_KEYS.map((key) => (
                <option key={key} value={key}>
                  {SUBTASKS[key].label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
          <Form.Group controlId="activity-grade">
            <Form.Label className="small mb-1">Grade</Form.Label>
            <Form.Select size="sm" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">All grades</option>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {gradeLabel(g)}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </div>
        {error && !data ? (
          <EmptyState compact icon={LuRoute} title="Couldn’t load the activities" action={<Button onClick={reload}>Try again</Button>}>
            {error}
          </EmptyState>
        ) : !data ? (
          <p className="el-panel__body text-body-secondary mb-0">Loading…</p>
        ) : activities.length === 0 ? (
          <EmptyState compact icon={LuRoute} title="No activities match">
            Try another skill or grade.
          </EmptyState>
        ) : (
          <ul className="el-pathway">
            {activities.map((a) => (
              <li key={a.activity_id} className="el-pathway__step">
                <div className="min-w-0">
                  <Link to={`/teacher/activities/${a.activity_id}`} className="el-cell-primary">
                    {a.title}
                  </Link>
                  <div className="el-cell-secondary">
                    {activityMeta(a)} · {a.grades.map(gradeLabel).join(', ')}
                  </div>
                  <div className="small">{a.summary}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
};

export default Activities;
