import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { currentTerm } from '../lib/format';
import { mockApi, renderApp, TEACHER } from './utils';

const CLASS = {
  class_id: 'class-1a',
  class_name: 'Grade 1A',
  grade_level: '1',
  academic_year: 2026,
  max_capacity: 30,
  is_active: true,
  is_primary: true,
  learner_count: 2,
  assessment_count: 1,
  average: 62.5,
  teachers: [{ user_id: 'u-teacher', first_name: 'Thandi', last_name: 'Nkosi', is_primary: true, is_active: true }],
};

const ASSESSMENT = {
  assessment_id: 'as-1',
  assessment_name: 'Counting to 100',
  assessment_type: 'test',
  class_id: 'class-1a',
  class_name: 'Grade 1A',
  class_is_active: true,
  subject_name: 'Mathematics',
  term_number: '4',
  total_marks: '20.00',
  scheduled_date: '2026-10-05',
  learner_count: 2,
  marked_count: 1,
  average: 85,
};

const MARKS = [
  { learner_id: 'l-1', first_name: 'Anele', last_name: 'Adams', in_class: true, marks_obtained: 17, percentage: 85, teacher_feedback: null },
  { learner_id: 'l-2', first_name: 'Bongi', last_name: 'Zulu', in_class: true, marks_obtained: null, percentage: null, teacher_feedback: null },
];

const asTeacher = (routes = {}) => {
  tokenStore.set('teacher-token');
  return mockApi({
    'GET /api/auth/profile': { status: 'success', data: { user: { ...TEACHER, school_name: 'Galeshewe Primary' } } },
    'GET /api/teacher/classes': { status: 'success', data: { classes: [CLASS] } },
    ...routes,
  });
};

describe('Teacher dashboard', () => {
  it('leads with what still needs marking', async () => {
    asTeacher({
      'GET /api/teacher/dashboard': {
        status: 'success',
        data: {
          year: 2026,
          summary: { classes: 1, learners: 2, to_mark: 1, average: 62.5 },
          classes: [CLASS],
          toMark: [ASSESSMENT],
          upcoming: [],
        },
      },
    });

    renderApp('/dashboard');

    const today = await screen.findByRole('region', { name: 'Today' });
    const link = await within(today).findByRole('link', { name: /Mark Counting to 100/ });
    expect(link).toHaveAttribute('href', '/teacher/assessments/as-1');
    expect(link).toHaveTextContent('1 of 2 marked');
    expect(within(link).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByText(`Term ${currentTerm()} · Galeshewe Primary`)).toBeInTheDocument();
    // Each class is a card with its average and shortcuts.
    expect(screen.getByRole('link', { name: 'Grade 1A' })).toHaveAttribute('href', '/teacher/classes/class-1a');
    expect(screen.getByRole('link', { name: 'Marksheet' })).toHaveAttribute('href', '/teacher/classes/class-1a/marks');
    expect(screen.getByRole('region', { name: /Worth a look/ })).toHaveTextContent('Nothing stands out');
  });

  it('puts today’s assessments first and points out learners whose marks dropped', async () => {
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    asTeacher({
      'GET /api/teacher/dashboard': {
        status: 'success',
        data: {
          summary: { classes: 1, learners: 2, to_mark: 0, average: 62.5 },
          classes: [CLASS],
          toMark: [],
          upcoming: [{ assessment_id: 'as-2', assessment_name: 'Spelling test', scheduled_date: iso, class_name: 'Grade 1A' }],
          insights: {
            drop_points: 15,
            dropped: [
              { learner_id: 'l-9', first_name: 'Sipho', last_name: 'Mokoena', class_name: 'Grade 1A', average: 50, previous_average: 80, drop: 30, term: '2', previous_term: '1' },
            ],
          },
        },
      },
    });
    renderApp('/dashboard');

    const todayPanel = await screen.findByRole('region', { name: 'Today' });
    expect(await within(todayPanel).findByRole('link', { name: /Spelling test/ })).toHaveTextContent('Today');
    const insight = screen.getByRole('region', { name: /Worth a look/ });
    const sipho = within(insight).getByRole('link', { name: /Sipho Mokoena/ });
    expect(sipho).toHaveAttribute('href', '/teacher/learners/l-9');
    expect(sipho).toHaveTextContent('Term 1 80% → Term 2 50%');
  });
});

describe('A class page, split into tabs', () => {
  it('shows a summary strip and gives every tab its own address', async () => {
    const user = userEvent.setup();
    const requests = asTeacher({
      'GET /api/teacher/classes/class-1a': {
        status: 'success',
        data: {
          class: CLASS,
          learners: [
            { learner_id: 'l-1', first_name: 'Anele', last_name: 'Adams', average: 80, has_special_needs: true },
            { learner_id: 'l-2', first_name: 'Bongi', last_name: 'Zulu', average: 40, has_special_needs: false },
          ],
        },
      },
      'GET /api/teacher/assessments': { status: 'success', data: { assessments: [ASSESSMENT] } },
    });
    renderApp('/teacher/classes/class-1a');

    const strip = await screen.findByRole('group', { name: 'Grade 1A at a glance' });
    expect(strip).toHaveTextContent('28 places free of 30');
    expect(strip).toHaveTextContent('60%');
    expect(strip).toHaveTextContent('CAPS level 5');
    const tabs = screen.getByRole('navigation', { name: 'Grade 1A sections' });
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Learners, 2',
      'Marksheet',
      'Assessments',
      'Reading',
      'Groups',
      'Progress',
    ]);
    await user.click(within(tabs).getByRole('link', { name: 'Assessments' }));
    expect(await screen.findByRole('link', { name: /Counting to 100/ })).toHaveAttribute('href', '/teacher/assessments/as-1');
    expect(within(tabs).getByRole('link', { name: 'Assessments' })).toHaveAttribute('aria-current', 'page');
    expect(requests.filter((r) => r.url === '/api/teacher/classes/class-1a')).toHaveLength(1);
  });

  it('sends old ?tab= links to the tab’s own address', async () => {
    asTeacher({
      'GET /api/teacher/classes/class-1a': { status: 'success', data: { class: CLASS, learners: [] } },
      'GET /api/teacher/assessments': { status: 'success', data: { assessments: [] } },
    });
    renderApp('/teacher/classes/class-1a?tab=assessments');
    expect(await screen.findByText('No assessments yet')).toBeInTheDocument();
    const tabs = screen.getByRole('navigation', { name: 'Grade 1A sections' });
    expect(within(tabs).getByRole('link', { name: 'Assessments' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('Entering marks', () => {
  const marksRoutes = (onSave) => ({
    'GET /api/teacher/assessments/as-1': { status: 'success', data: { assessment: ASSESSMENT, resources: [] } },
    'GET /api/teacher/assessments/as-1/marks': { status: 'success', data: { assessment: ASSESSMENT, marks: MARKS } },
    'PUT /api/teacher/assessments/as-1/marks': ({ body }) => {
      onSave?.(body);
      return { status: 'success', message: '1 mark saved', data: {} };
    },
  });

  it('shows live results, moves on with Enter, and saves only what changed', async () => {
    const user = userEvent.setup();
    const saved = [];
    asTeacher(marksRoutes((body) => saved.push(body)));

    renderApp('/teacher/assessments/as-1');

    const bongi = await screen.findByLabelText('Mark for Bongi Zulu, out of 20');
    const anele = screen.getByLabelText('Mark for Anele Adams, out of 20');
    expect(anele).toHaveValue('17');

    await user.click(anele);
    await user.keyboard('{Enter}');
    expect(bongi).toHaveFocus();

    await user.type(bongi, '12');
    const row = bongi.closest('tr');
    expect(within(row).getByText('60%')).toBeInTheDocument();
    expect(within(row).getByText('L5')).toBeInTheDocument();
    expect(screen.getByText('1 unsaved change')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save marks' }));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toEqual({
      marks: [{ learner_id: 'l-2', marks_obtained: 12, teacher_feedback: null, updated_at: null }],
    });
  });

  it('flags a mark above the total and won’t send it', async () => {
    const user = userEvent.setup();
    const saved = [];
    asTeacher(marksRoutes((body) => saved.push(body)));

    renderApp('/teacher/assessments/as-1');
    const bongi = await screen.findByLabelText('Mark for Bongi Zulu, out of 20');
    await user.type(bongi, '25');

    expect(bongi).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Out of 20')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save marks' }));
    expect(saved).toHaveLength(0);
    expect(bongi).toHaveFocus();
  });

  it('is read-only for a past class', async () => {
    const past = { ...ASSESSMENT, class_is_active: false };
    asTeacher({
      'GET /api/teacher/assessments/as-1': { status: 'success', data: { assessment: past, resources: [] } },
      'GET /api/teacher/assessments/as-1/marks': { status: 'success', data: { assessment: past, marks: MARKS } },
    });

    renderApp('/teacher/assessments/as-1');

    expect(await screen.findByLabelText('Mark for Anele Adams, out of 20')).toBeDisabled();
    expect(screen.getByText(/no longer active, so these marks are read-only/)).toBeInTheDocument();
  });
});

describe('Creating an assessment', () => {
  it("offers the class's subjects and topics and defaults to the current term", async () => {
    const user = userEvent.setup();
    const requests = asTeacher({
      'GET /api/teacher/assessments': { status: 'success', data: { assessments: [] } },
      'GET /api/teacher/assessments/options': {
        status: 'success',
        data: {
          class: CLASS,
          subjects: [{ subject_id: 'sub-maths', subject_name: 'Mathematics', topics: [{ topic_id: 'top-1', topic_name: 'Counting' }] }],
        },
      },
      'POST /api/teacher/assessments': ({ body }) => ({
        status: 'success',
        message: 'Created',
        data: { assessment: { ...ASSESSMENT, ...body, assessment_id: 'as-new' } },
      }),
      'GET /api/teacher/assessments/as-new': { status: 'success', data: { assessment: ASSESSMENT, resources: [] } },
      'GET /api/teacher/assessments/as-new/marks': { status: 'success', data: { assessment: ASSESSMENT, marks: [] } },
    });

    renderApp('/teacher/assessments');
    await user.click(await screen.findByRole('button', { name: 'Create your first assessment' }));
    const dialog = await screen.findByRole('dialog', { name: 'New assessment' });
    expect(within(dialog).getByLabelText('Term')).toHaveValue(currentTerm());
    await user.type(within(dialog).getByLabelText('Name'), 'Shapes quiz');
    await user.selectOptions(await within(dialog).findByLabelText('Subject'), 'sub-maths');
    await user.selectOptions(within(dialog).getByLabelText(/Topic/), 'top-1');
    await user.type(within(dialog).getByLabelText('Total marks'), '10');
    await user.click(within(dialog).getByRole('button', { name: 'Create assessment' }));

    await waitFor(() => expect(requests.some((r) => r.method === 'POST')).toBe(true));
    expect(requests.find((r) => r.method === 'POST').body).toMatchObject({
      class_id: 'class-1a',
      assessment_name: 'Shapes quiz',
      subject_id: 'sub-maths',
      topic_id: 'top-1',
      total_marks: 10,
    });
    expect(await screen.findByRole('heading', { name: 'Counting to 100' })).toBeInTheDocument();
  });
});

describe('Class marksheet', () => {
  it('shows learners against assessments, flagging marks below 50%', async () => {
    asTeacher({
      'GET /api/teacher/classes/class-1a': { status: 'success', data: { class: CLASS, learners: [] } },
      'GET /api/teacher/classes/class-1a/marksheet': {
        status: 'success',
        data: {
          class: CLASS,
          assessments: [{ assessment_id: 'as-1', assessment_name: 'Counting to 100', assessment_type: 'test', subject_name: 'Mathematics' }],
          learners: [{ learner_id: 'l-1', first_name: 'Anele', last_name: 'Adams', marks: { 'as-1': 40 }, average: 40 }],
        },
      },
    });

    renderApp('/teacher/classes/class-1a/marks');

    const row = (await screen.findByRole('rowheader', { name: 'Adams, Anele' })).closest('tr');
    const cells = within(row).getAllByText('40%');
    expect(cells).toHaveLength(2);
    expect(cells[0]).toHaveClass('el-marksheet__cell--low');
  });
});

describe('A learner’s record, split into tabs', () => {
  const LEARNER = {
    learner_id: 'l-1',
    first_name: 'Anele',
    last_name: 'Adams',
    date_of_birth: '2019-03-04',
    academic_status: 'active',
    current_class_id: 'class-1a',
    class_name: 'Grade 1A',
    class_is_active: true,
    grade_level: '1',
    academic_year: 2026,
    guardian_name: 'Nomsa Adams',
    guardian_phone: '082 555 0101',
    has_special_needs: false,
  };
  const mark = (id, term, percentage, extra = {}) => ({
    assessment_id: id,
    assessment_name: `Test ${id}`,
    subject_name: 'Mathematics',
    term_number: term,
    percentage,
    marks_obtained: percentage / 5,
    total_marks: 20,
    ...extra,
  });

  it('opens on an overview and gives marks and family their own tabs', async () => {
    const user = userEvent.setup();
    const requests = asTeacher({
      'GET /api/teacher/learners/l-1': {
        status: 'success',
        data: {
          learner: LEARNER,
          history: [],
          performance: [{ subject_name: 'Mathematics', assessments: 2, average: 70, class_average: 65 }],
          marks: [mark('b', '2', 60, { teacher_feedback: 'Keep practising' }), mark('a', '1', 80)],
          consents: { data_processing: null, messaging: [], ai_materials: null },
        },
      },
    });
    renderApp('/teacher/learners/l-1');

    const strip = await screen.findByRole('group', { name: 'Anele at a glance' });
    expect(strip).toHaveTextContent('70%');
    expect(strip).toHaveTextContent('CAPS level 6 · 2 marked');
    const tabs = screen.getByRole('navigation', { name: 'Anele’s record' });
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Overview',
      'Marks, 2',
      'Reading',
      'Pathway',
      'Term report',
      'Details & family',
    ]);
    expect(await screen.findByRole('region', { name: 'Latest marks' })).toHaveTextContent('Test b');

    await user.click(within(tabs).getByRole('link', { name: /^Marks/ }));
    expect(await screen.findByText('“Keep practising”')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Term 1' }));
    expect(screen.queryByText('Test b')).not.toBeInTheDocument();

    await user.click(within(tabs).getByRole('link', { name: 'Details & family' }));
    expect(await screen.findByRole('region', { name: 'Parent or guardian' })).toHaveTextContent('Nomsa Adams');
    expect(requests.filter((r) => r.url === '/api/teacher/learners/l-1')).toHaveLength(1);
  });
});
