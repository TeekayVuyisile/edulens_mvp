import { describe, it, expect } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { latestChange, levelDistribution, subjectChanges, termAverages } from '../lib/progress';
import { monotonePath } from '../components/charts/chartKit';
import { mockApi, renderApp, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });

describe('progress helpers', () => {
  const marks = [
    { academic_year: 2026, term_number: '2', percentage: 60, subject_name: 'Mathematics' },
    { academic_year: 2026, term_number: '1', percentage: 80, subject_name: 'Mathematics' },
    { academic_year: 2026, term_number: '1', percentage: 70, subject_name: 'English' },
    { academic_year: 2025, term_number: '4', percentage: 50, subject_name: 'English' },
    { academic_year: 2026, term_number: '2', percentage: null, subject_name: 'English' },
  ];

  it('averages per term, oldest first, skipping unmarked work', () => {
    expect(termAverages(marks).map(({ key, average, count }) => [key, average, count])).toEqual([
      ['2025-4', 50, 1],
      ['2026-1', 75, 2],
      ['2026-2', 60, 1],
    ]);
    expect(termAverages(marks, { limit: 2 }).map((p) => p.key)).toEqual(['2026-1', '2026-2']);
  });

  it('reads ready-made term points from the API too', () => {
    expect(termAverages([{ year: 2026, term: 1, average: 66.67 }])[0]).toMatchObject({ term: 1, average: 66.7 });
  });

  it('gives the change since the term before, per child and per subject', () => {
    expect(latestChange(termAverages(marks))).toMatchObject({ delta: -15, from: { term: 1 }, to: { term: 2 } });
    expect(latestChange(termAverages(marks.slice(0, 1)))).toBeNull();
    const changes = subjectChanges(marks);
    expect(changes.Mathematics.delta).toBe(-20);
    expect(changes.English.delta).toBe(20);
  });

  it('puts learners in CAPS levels, best first, leaving out the unmarked', () => {
    const levels = levelDistribution([
      { id: 'a', name: 'A', percentage: 85 },
      { id: 'b', name: 'B', percentage: 39 },
      { id: 'c', name: 'C', percentage: 82 },
      { id: 'd', name: 'D', percentage: null },
    ]);
    expect(levels.map((l) => l.learners.length)).toEqual([0, 1, 0, 0, 0, 0, 2]);
    expect(levels[6].learners.map((l) => l.id)).toEqual(['a', 'c']);
  });

  it('draws a curve that never overshoots the points', () => {
    const d = monotonePath([
      { x: 0, y: 10 },
      { x: 10, y: 50 },
      { x: 20, y: 50 },
    ]);
    const ys = [...d.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...ys)).toBeLessThanOrEqual(50);
  });
});

const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };
const CHILD = {
  learner_id: 'l-1',
  first_name: 'Amahle',
  last_name: 'Dlamini',
  academic_status: 'active',
  school_name: 'Galeshewe Primary',
  class_id: 'c-1',
  class_name: 'Grade 2A',
  grade_level: '2',
  academic_year: 2026,
  teacher_first_name: 'Naledi',
  teacher_last_name: 'Khumalo',
  average: 62,
  trend: [
    { year: 2026, term: 1, average: 70 },
    { year: 2026, term: 2, average: 54 },
  ],
};
const mark = (id, subject, term, percentage) => ({
  assessment_id: id,
  assessment_name: `Task ${id}`,
  subject_name: subject,
  term_number: String(term),
  academic_year: 2026,
  scheduled_date: '2026-03-01',
  percentage,
  teacher_feedback: null,
});

const asParent = (routes = {}) => {
  tokenStore.set('token');
  return mockApi({
    'GET /api/auth/profile': ok({ user: PARENT }),
    'GET /api/parent/children': ok({ children: [CHILD] }),
    'GET /api/parent/consents': ok({ children: [] }),
    ...routes,
  });
};

describe('parent progress charts', () => {
  it('shows each child’s direction on the home card in words', async () => {
    asParent();
    renderApp('/dashboard');
    expect(await screen.findByText('Term 2: 54%')).toBeInTheDocument();
    expect(screen.getByText('Down 16% since Term 1')).toBeInTheDocument();
  });

  it('shows the year, the term trend, and each subject against the grade expectation', async () => {
    asParent({
      'GET /api/parent/children/l-1': ok({
        child: CHILD,
        subjects: [
          { subject_name: 'Mathematics', average: 45, assessments: 2 },
          { subject_name: 'English Home Language', average: 75, assessments: 2 },
        ],
        marks: [mark('m1', 'Mathematics', 1, 60), mark('m2', 'Mathematics', 2, 30), mark('e1', 'English Home Language', 1, 80), mark('e2', 'English Home Language', 2, 70)],
        reading: null,
      }),
    });
    renderApp('/parent/children/l-1');

    const progress = await screen.findByRole('region', { name: 'Amahle’s progress' });
    expect(within(progress).getByText('Down 20% since Term 1')).toBeInTheDocument();
    // The trend has a table for screen readers with every term.
    const table = within(progress).getByRole('table', { name: 'Amahle’s average mark per term' });
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByText('50%')).toBeInTheDocument();

    // Arrow keys read each term out.
    const plot = within(progress).getByRole('group', { name: /average mark per term/ });
    fireEvent.focus(plot);
    fireEvent.keyDown(plot, { key: 'ArrowLeft' });
    expect(screen.getByText('Term 1 2026: 70% average, level 6')).toBeInTheDocument();

    // Subjects have their own tab (its own address).
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Amahle’s progress' })).getByRole('link', { name: 'Subjects' }));
    expect(await screen.findByRole('heading', { name: 'How Amahle is doing' })).toBeInTheDocument();
    // Subjects are meters, strongest first, with the change in words.
    const meters = screen.getAllByRole('meter');
    expect(meters.map((m) => m.getAttribute('aria-valuenow'))).toEqual(['75', '45']);
    expect(meters[1]).toHaveAccessibleName(/Mathematics: 45%, level 3/);
    expect(screen.getByText('Down 30% since Term 1')).toBeInTheDocument();
  });

  it('waits for a second term before drawing a trend', async () => {
    asParent({
      'GET /api/parent/children/l-1': ok({
        child: CHILD,
        subjects: [{ subject_name: 'Mathematics', average: 60, assessments: 1 }],
        marks: [mark('m1', 'Mathematics', 1, 60)],
        reading: null,
      }),
    });
    renderApp('/parent/children/l-1');
    expect(await screen.findByText(/A term-by-term chart appears here once Amahle has marks from a second term/)).toBeInTheDocument();
  });
});

describe('how the class did on an assessment', () => {
  const ASSESSMENT = {
    assessment_id: 'as-1',
    assessment_name: 'Counting to 100',
    class_id: 'class-1a',
    class_name: 'Grade 1A',
    class_is_active: true,
    subject_name: 'Mathematics',
    term_number: '4',
    total_marks: '20.00',
    learner_count: 3,
    marked_count: 2,
  };
  const MARKS = [
    { learner_id: 'l-1', first_name: 'Anele', last_name: 'Adams', in_class: true, marks_obtained: 17, percentage: 85, teacher_feedback: null },
    { learner_id: 'l-2', first_name: 'Bongi', last_name: 'Zulu', in_class: true, marks_obtained: 6, percentage: 30, teacher_feedback: null },
    { learner_id: 'l-3', first_name: 'Cebo', last_name: 'Mthembu', in_class: true, marks_obtained: null, percentage: null, teacher_feedback: null },
  ];

  it('counts learners per CAPS level and follows marks as they’re typed', async () => {
    const user = userEvent.setup();
    tokenStore.set('teacher-token');
    mockApi({
      'GET /api/auth/profile': ok({ user: TEACHER }),
      'GET /api/teacher/classes': ok({ classes: [] }),
      'GET /api/teacher/assessments/as-1': ok({ assessment: ASSESSMENT, resources: [] }),
      'GET /api/teacher/assessments/as-1/marks': ok({ assessment: ASSESSMENT, marks: MARKS }),
    });
    renderApp('/teacher/assessments/as-1');

    const panel = await screen.findByRole('region', { name: 'How the class did' });
    expect(panel).toHaveTextContent('1 of 2 marked learners is below the grade expectation.');
    const level7 = within(panel).getByRole('button', { name: /^Level 7, Outstanding/ });
    expect(level7).toHaveAccessibleName('Level 7, Outstanding (80–100%): 1 learner: Anele Adams');

    // Hover lists who is in the level.
    await user.hover(within(panel).getByRole('button', { name: /^Level 2,/ }));
    expect(within(panel).getByText('Bongi Zulu')).toBeInTheDocument();

    // Typing a mark moves Cebo into level 4 before it's saved.
    await user.type(screen.getByLabelText('Mark for Cebo Mthembu, out of 20'), '10');
    expect(panel).toHaveTextContent('1 of 3 marked learners is below the grade expectation.');
    expect(within(panel).getByRole('button', { name: /^Level 4,/ })).toHaveAccessibleName(/1 learner: Cebo Mthembu/);
    expect(panel).toHaveTextContent('including the marks you haven’t saved yet');
  });
});
