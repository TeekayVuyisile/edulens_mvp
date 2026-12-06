import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SCHOOL_ADMIN, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });

const LEARNER = {
  learner_id: 'l-1',
  first_name: 'Amahle',
  last_name: 'Dlamini',
  current_class_id: 'c-1',
  class_name: 'Grade 1A',
  grade_level: '1',
  academic_year: 2026,
  academic_status: 'active',
  language_of_teaching: 'English',
  class_is_active: true,
};
const THABO = { ...LEARNER, learner_id: 'l-2', first_name: 'Thabo', last_name: 'Mokoena' };
const CEBO = { ...LEARNER, learner_id: 'l-3', first_name: 'Cebo', last_name: 'Zulu' };

const CLASS = {
  class_id: 'c-1',
  class_name: 'Grade 1A',
  grade_level: '1',
  academic_year: 2026,
  is_active: true,
  is_primary: true,
  language_of_teaching: 'English',
  teachers: [{ ...TEACHER, is_primary: true, is_active: true }],
  max_capacity: 30,
  learner_count: 3,
};

const skill = (subtask, score, band, extra = {}) => ({
  subtask,
  score,
  band,
  on_track: band ? 20 : null,
  at_risk: band ? 10 : null,
  provisional: true,
  discontinued: false,
  literacy_assessment_id: 's-2',
  recorded_at: '2026-08-12T09:30:00+02:00',
  academic_year: 2026,
  term: 3,
  previous: null,
  ...extra,
});

const AMAHLE_PROFILE = {
  learner_id: 'l-1',
  year: 2026,
  level: 'urgent',
  provisional: true,
  latest: { literacy_assessment_id: 's-2', recorded_at: '2026-08-12T09:30:00+02:00', academic_year: 2026, term: 3, form_title: 'Form A' },
  skills: [
    skill('letter_sounds', 24, 'on_track', { previous: { score: 14, academic_year: 2026, term: 1, recorded_at: '2026-03-10' } }),
    skill('oral_reading', 3, 'urgent'),
  ],
  watch: [
    { kind: 'fell', subtask: 'familiar_words', score: 8, previous_score: 14 },
    { kind: 'several', subtasks: ['familiar_words', 'oral_reading'], provisional: true },
  ],
};
const THABO_PROFILE = {
  ...AMAHLE_PROFILE,
  learner_id: 'l-2',
  level: 'on_track',
  latest: { ...AMAHLE_PROFILE.latest, literacy_assessment_id: 's-3' },
  skills: [skill('letter_sounds', 30, 'on_track')],
  watch: [],
};
const CEBO_PROFILE = { learner_id: 'l-3', year: 2026, level: null, provisional: false, latest: null, skills: [] };

const SITTING = {
  literacy_assessment_id: 's-2',
  learner_id: 'l-1',
  learner_first_name: 'Amahle',
  learner_last_name: 'Dlamini',
  class_name: 'Grade 1A',
  grade_level: '1',
  form_id: 'f-1',
  form_title: 'English Grade 1 · Form A',
  assessor_id: 'u-other',
  assessor_first_name: 'Thandi',
  assessor_last_name: 'Nkosi',
  term: 3,
  notes: null,
  recorded_at: '2026-08-12T09:30:00+02:00',
  results: [
    { subtask: 'letter_sounds', items_total: 40, items_attempted: 24, items_correct: 24, seconds_used: 60, discontinued: false, score: 24, on_track: 20, at_risk: 10, provisional: true, band: 'on_track' },
    { subtask: 'oral_reading', items_total: 30, items_attempted: 4, items_correct: 3, seconds_used: 60, discontinued: false, score: 3, on_track: 15, at_risk: 7, provisional: true, band: 'urgent' },
  ],
};

const signIn = (user, routes) => {
  tokenStore.set('token');
  return mockApi({ 'GET /api/auth/profile': ok({ user }), ...routes });
};

describe('reading levels (teachers)', () => {
  it('the class tab shows each learner’s level, counts per level and filters by it', async () => {
    const user = userEvent.setup();
    const requests = signIn(TEACHER, {
      'GET /api/teacher/classes/c-1': ok({ class: CLASS, learners: [LEARNER, THABO, CEBO] }),
      'GET /api/teacher/classes': ok({ classes: [CLASS] }),
      'GET /api/teacher/literacy/forms': ok({ forms: [] }),
      'GET /api/teacher/literacy/profiles': ok({
        year: 2026,
        profiles: [AMAHLE_PROFILE, THABO_PROFILE, CEBO_PROFILE],
        counts: { on_track: 1, needs_support: 0, urgent: 1, no_level: 1 },
      }),
    });
    renderApp('/teacher/classes/c-1/reading');

    const amahle = (await screen.findByRole('link', { name: 'Amahle Dlamini' })).closest('tr');
    expect(within(amahle).getByText('Needs urgent support')).toBeInTheDocument();
    expect(within(amahle).getByText('Familiar words fell from 14 per min to 8 per min.')).toBeInTheDocument();
    expect(within(amahle).getByText(/both need support/)).toBeInTheDocument();
    expect(within(amahle).getByText(/still being confirmed/)).toBeInTheDocument();
    expect(amahle).toHaveTextContent(/Oral reading fluency: 3 words\/min \(needs urgent support\)/);
    expect(within(amahle).getByRole('link', { name: /Last assessed/ })).toHaveAttribute('href', '/teacher/literacy/results/s-2');
    expect(screen.getByText(/These benchmarks are provisional/)).toBeInTheDocument();
    const cebo = screen.getByRole('link', { name: 'Cebo Zulu' }).closest('tr');
    expect(within(cebo).getByText('Not assessed this year')).toBeInTheDocument();
    expect(within(cebo).getByRole('link', { name: 'Assess Cebo Zulu' })).toHaveAttribute('href', '/teacher/literacy/assess/l-3');

    const filter = screen.getByRole('tablist', { name: 'Reading level' });
    expect(within(filter).getByRole('tab', { name: /Needs urgent support/ })).toHaveTextContent('1');
    await user.click(within(filter).getByRole('tab', { name: /Needs urgent support/ }));
    expect(screen.getByRole('link', { name: 'Amahle Dlamini' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Thabo Mokoena' })).not.toBeInTheDocument();
    await user.click(within(filter).getByRole('tab', { name: /Needs support/ }));
    expect(screen.getByText('No learners at this level.')).toBeInTheDocument();
    await user.click(within(filter).getByRole('tab', { name: /No level yet/ }));
    expect(screen.getByRole('link', { name: 'Cebo Zulu' })).toBeInTheDocument();

    expect(requests.some((r) => r.url === '/api/teacher/literacy/profiles' && r.params?.class_id === 'c-1')).toBe(true);
  });

  it('the learner page shows each skill’s level, aim and progress, then every assessment', async () => {
    signIn(TEACHER, {
      'GET /api/teacher/learners/l-1': ok({ learner: LEARNER, history: [], performance: [], marks: [], consents: { data_processing: null, ai_materials: null, messaging: [] } }),
      'GET /api/teacher/literacy/assessments': ok({ assessments: [SITTING], pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } }),
      'GET /api/teacher/literacy/learners/l-1/profile': ok({ profile: AMAHLE_PROFILE }),
    });
    renderApp('/teacher/learners/l-1/reading');

    const panel = (await screen.findByRole('heading', { name: 'Reading' })).closest('section');
    await waitFor(() => expect(within(panel).getByText('Overall:')).toBeInTheDocument());
    const letters = within(panel).getByRole('rowheader', { name: /Letter sounds/ }).closest('tr');
    expect(within(letters).getAllByText('On track')).toHaveLength(2); // under the score on phones, in its column on wider screens
    expect(within(letters).getAllByText(/Up/)[0]).toHaveTextContent('Up 10 since term 1');
    const story = within(panel).getByRole('rowheader', { name: /Oral reading fluency/ }).closest('tr');
    expect(within(story).getAllByText('Needs urgent support')).toHaveLength(2);
    expect(within(story).getAllByText('First score')[0]).toBeInTheDocument();
    expect(within(panel).getByText('Familiar words fell from 14 per min to 8 per min.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Assess reading/ })).toHaveAttribute('href', '/teacher/literacy/assess/l-1');
    expect(within(panel).getByRole('link', { name: /Term 3/ })).toHaveAttribute('href', '/teacher/literacy/results/s-2');
  });
});

describe('reading levels (school admins)', () => {
  it('the learner record shows the reading profile, read only', async () => {
    const requests = signIn(SCHOOL_ADMIN, {
      'GET /api/school-admin/learners/l-1': ok({ learner: LEARNER, history: [], performance: [] }),
      'GET /api/school-admin/classes': ok({ classes: [], years: [2026], year: 2026 }),
      'GET /api/school-admin/literacy/assessments': ok({ assessments: [SITTING], pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } }),
      'GET /api/school-admin/literacy/learners/l-1/profile': ok({ profile: AMAHLE_PROFILE }),
    });
    renderApp('/school-admin/learners/l-1/reading');

    const panel = (await screen.findByRole('heading', { name: 'Reading' })).closest('section');
    expect(await within(panel).findByText('Overall:')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Assess reading/ })).not.toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /Term 3/ })).toHaveAttribute('href', '/school-admin/literacy/results/s-2');
    expect(requests.some((r) => r.url === '/api/school-admin/literacy/assessments' && r.params?.learner_id === 'l-1')).toBe(true);
  });

  it('a result shows each score’s level against the benchmark, without a delete button', async () => {
    signIn(SCHOOL_ADMIN, {
      'GET /api/school-admin/literacy/assessments/s-2': ok({ assessment: SITTING }),
      'GET /api/school-admin/literacy/forms/f-1': ok({ form: { form_id: 'f-1', subtasks: [] } }),
    });
    renderApp('/school-admin/literacy/results/s-2');

    const scores = await screen.findByRole('list', { name: 'Scores' });
    expect(within(scores).getByText('On track at 20 per min in term 3 (provisional)')).toBeInTheDocument();
    expect(within(scores).getByText('Needs urgent support')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Amahle Dlamini/ })).toHaveAttribute('href', '/school-admin/learners/l-1');
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  });
});

describe('reading on the parent portal', () => {
  const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };
  const CHILD = { ...LEARNER, school_name: 'Galeshewe Primary', teacher_first_name: 'Naledi', teacher_last_name: 'Khumalo' };
  const reading = (overrides) => ({
    year: 2026,
    assessed_at: '2026-08-12T09:30:00+02:00',
    term: 3,
    levels_pending: false,
    skills: [
      { subtask: 'letter_sounds', score: 24, term: 3, recorded_at: '2026-08-12', previous_score: 14, aim: 20, level: 'on_track' },
      { subtask: 'oral_reading', score: 3, term: 3, recorded_at: '2026-08-12', previous_score: null, aim: 15, level: 'extra_help' },
    ],
    ...overrides,
  });
  const open = (data) => {
    signIn(PARENT, { 'GET /api/parent/children/l-1': ok({ child: CHILD, subjects: [], marks: [], reading: data }) });
    renderApp('/parent/children/l-1/reading');
  };

  it('shows the scores, the aim and “getting extra help”, never the at-risk wording', async () => {
    const user = userEvent.setup();
    open(reading());
    const panel = (await screen.findByRole('heading', { name: 'Reading' })).closest('section');
    expect(within(panel).getByText('Aim this term: 20 per min · Before: 14 per min')).toBeInTheDocument();
    expect(within(panel).getByText('On track')).toBeInTheDocument();
    expect(within(panel).getByText('Getting extra help')).toBeInTheDocument();
    expect(panel).not.toHaveTextContent(/urgent|at risk|needs support/i);
    await user.click(within(panel).getByRole('button', { name: 'About reading' }));
    const dialog = screen.getByRole('dialog', { name: 'About reading' });
    expect(dialog).toHaveTextContent(/hasn’t reached this term’s aim yet/);
    expect(dialog).not.toHaveTextContent(/urgent|at risk|needs support/i);
  });

  it('only the scores while the benchmarks are being confirmed, and a note before the first check', async () => {
    const user = userEvent.setup();
    open(reading({ levels_pending: true, skills: reading().skills.map((s) => ({ ...s, aim: null, level: null })) }));
    const panel = (await screen.findByRole('heading', { name: 'Reading' })).closest('section');
    expect(within(panel).getByText('3 words/min')).toBeInTheDocument();
    expect(within(panel).queryByText('Getting extra help')).not.toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'About reading' }));
    expect(screen.getByRole('dialog', { name: 'About reading' })).toHaveTextContent(/still confirming the expected levels/);
  });

  it('says when there hasn’t been a reading check yet', async () => {
    open(reading({ skills: [], assessed_at: null, term: null }));
    expect(await screen.findByText('No reading check yet')).toBeInTheDocument();
  });
});
