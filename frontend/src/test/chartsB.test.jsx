import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { tokenStore } from '../lib/http';
import { marksheetMarks, subjectAverages, termAverages } from '../lib/progress';
import BandBars from '../components/charts/BandBars';
import RankedMeters from '../components/charts/RankedMeters';
import SubjectMarksPanel from '../components/learners/SubjectMarksPanel';
import { mockApi, renderApp, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });
const inRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('marksheet helpers', () => {
  const sheet = {
    class: { class_name: 'Grade 1A', academic_year: 2026 },
    assessments: [
      { assessment_id: 'a1', term_number: '1', subject_name: 'Mathematics' },
      { assessment_id: 'a2', term_number: '2', subject_name: 'Mathematics' },
      { assessment_id: 'a3', term_number: '2', subject_name: null },
    ],
    learners: [
      { learner_id: 'l1', marks: { a1: 80, a2: 60, a3: 50 } },
      { learner_id: 'l2', marks: { a1: 60, a3: 70 } },
    ],
  };

  it('turns a marksheet into one row per mark, with the term and subject', () => {
    const marks = marksheetMarks(sheet);
    expect(marks).toHaveLength(5);
    expect(marks[2]).toMatchObject({ academic_year: 2026, term_number: '2', subject_name: 'Other', percentage: 50 });
    expect(termAverages(marks).map((p) => [p.term, p.average])).toEqual([
      [1, 70],
      [2, 60],
    ]);
  });

  it('averages each subject and counts its assessments', () => {
    expect(subjectAverages(marksheetMarks(sheet))).toEqual([
      { subject_name: 'Mathematics', average: 66.7, assessments: 2 },
      { subject_name: 'Other', average: 60, assessments: 1 },
    ]);
  });
});

describe('ranked meters', () => {
  it('ranks rows, states the comparison in words, and keeps rows without marks last', () => {
    inRouter(
      <RankedMeters
        label="Averages"
        compareLabel="Class average"
        rows={[
          { id: 'a', name: 'Life Skills', value: 45, compare: 60 },
          { id: 'b', name: 'Mathematics', value: 72, compare: 65 },
          { id: 'c', name: 'Art', value: null },
        ]}
      />
    );
    const meters = screen.getAllByRole('meter');
    expect(meters.map((m) => m.getAttribute('aria-valuenow'))).toEqual(['72', '45']);
    expect(meters[1]).toHaveAccessibleName(/Life Skills: 45%, level 3, .*class average 60%/);
    expect(screen.getByText('No marks yet')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Legend' })).getByText('Class average')).toBeInTheDocument();
  });

  it('shows a learner against the class only when staff get class averages', () => {
    const learner = { first_name: 'Amahle' };
    const { unmount } = inRouter(
      <SubjectMarksPanel learner={learner} performance={[{ subject_name: 'Mathematics', assessments: 2, average: 55, class_average: 64.2 }]} />
    );
    expect(screen.getByText('2 assessments · class 64.2%')).toBeInTheDocument();
    unmount();
    inRouter(<SubjectMarksPanel learner={learner} performance={[{ subject_name: 'Mathematics', assessments: 2, average: 55 }]} />);
    expect(screen.queryByText(/class/)).toBeNull();
    expect(screen.queryByRole('list', { name: 'Legend' })).toBeNull();
  });
});

describe('reading level bars', () => {
  const counts = { on_track: 3, needs_support: 2, urgent: 1, no_level: 0 };

  it('describes each bar in words and repeats the numbers in a table', () => {
    inRouter(<BandBars label="Levels per skill" rows={[{ id: 'ls', name: 'Letter sounds', counts }]} />);
    expect(screen.getByRole('img', { name: 'Letter sounds: 3 on track, 2 needs support, 1 needs urgent support' })).toBeInTheDocument();
    expect(screen.getByText('of 6 on track')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Levels per skill' });
    expect(within(table).getAllByRole('row')).toHaveLength(2);
  });

  it('makes segments buttons that pick a level, and a second press clears it', async () => {
    const user = userEvent.setup();
    const picked = [];
    const { rerender } = inRouter(<BandBars label="Class" rows={[{ id: 'c', counts }]} onSelect={(b) => picked.push(b)} />);
    await user.click(screen.getByRole('button', { name: 'Needs support: 2 learners (33%)' }));
    expect(picked).toEqual(['needs_support']);
    rerender(
      <MemoryRouter>
        <BandBars label="Class" rows={[{ id: 'c', counts }]} onSelect={(b) => picked.push(b)} selected="needs_support" />
      </MemoryRouter>
    );
    const button = screen.getByRole('button', { name: 'Needs support: 2 learners (33%)' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);
    expect(picked).toEqual(['needs_support', 'all']);
  });
});

describe('teacher dashboard charts', () => {
  it('shows marking progress and each class against the grade expectation', async () => {
    tokenStore.set('teacher-token');
    mockApi({
      'GET /api/auth/profile': ok({ user: TEACHER }),
      'GET /api/teacher/dashboard': ok({
        summary: { classes: 2, learners: 8, to_mark: 0, average: 55 },
        marking: { marked: 45, expected: 60 },
        classes: [
          { class_id: 'c1', class_name: 'Grade 1A', grade_level: '1', learner_count: 6, is_primary: true, average: 48 },
          { class_id: 'c2', class_name: 'Grade 2B', grade_level: '2', learner_count: 2, is_primary: false, average: null },
        ],
        toMark: [],
        upcoming: [],
      }),
    });
    renderApp('/dashboard');

    expect(await screen.findByRole('progressbar', { name: '45 of 60 marks entered (75%)' })).toBeInTheDocument();
    expect(screen.getByText('15 to go')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: /Grade 1A: 48%, level 3/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Grade 1A' })).toHaveAttribute('href', '/teacher/classes/c1');
    expect(screen.getByText('No marks yet')).toBeInTheDocument();
  });
});
