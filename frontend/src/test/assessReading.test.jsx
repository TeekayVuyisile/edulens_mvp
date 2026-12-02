import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, TEACHER } from './utils';

const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });

const LEARNER = {
  learner_id: 'l-1',
  first_name: 'Amahle',
  last_name: 'Dlamini',
  current_class_id: 'c-1',
  class_name: 'Grade 1A',
  grade_level: '1',
  academic_year: 2026,
  language_of_teaching: 'English',
  class_is_active: true,
};

const FORM = {
  form_id: 'f-1',
  title: 'English Grade 1 · Form A',
  language: 'English',
  grade_level: '1',
  status: 'published',
  subtasks: [
    { subtask: 'letter_sounds', time_limit_seconds: 60, instructions: 'Say the sound of each letter.', items: ['a', 's', 't', 'm', 'p', 'i', 'n', 'e', 'd', 'o', 'g', 'c'], passage: null, questions: [] },
    { subtask: 'oral_reading', time_limit_seconds: 60, instructions: 'Read the story aloud.', items: [], passage: 'Sipho has a red ball and he kicks it to his dog.', questions: [] },
    {
      subtask: 'reading_comprehension',
      time_limit_seconds: null,
      instructions: null,
      items: [],
      passage: null,
      questions: [
        { prompt: 'What colour is the ball?', answer: 'Red', after_word: 5 },
        { prompt: 'Who does Sipho kick it to?', answer: 'His dog', after_word: 12 },
      ],
    },
  ],
};

const SITTING = {
  literacy_assessment_id: 's-1',
  learner_id: 'l-1',
  learner_first_name: 'Amahle',
  learner_last_name: 'Dlamini',
  class_name: 'Grade 1A',
  grade_level: '1',
  form_id: 'f-1',
  form_title: FORM.title,
  assessor_id: 'u-teacher',
  assessor_first_name: 'Thandi',
  assessor_last_name: 'Nkosi',
  term: 4,
  notes: null,
  recorded_at: '2026-11-20T09:30:00+02:00',
  results: [
    { subtask: 'letter_sounds', items_total: 12, items_attempted: 12, items_correct: 10, seconds_used: 40, discontinued: false, score: 15, responses: { last_attempted: 11, incorrect: [1, 4] } },
    { subtask: 'oral_reading', items_total: 12, items_attempted: 6, items_correct: 5, seconds_used: 60, discontinued: false, score: 5, responses: { last_attempted: 5, incorrect: [2] } },
  ],
};

const asTeacher = (routes) => {
  tokenStore.set('teacher-token');
  return mockApi({
    'GET /api/auth/profile': ok({ user: TEACHER }),
    'GET /api/teacher/learners/l-1': ok({ learner: LEARNER, history: [], performance: [], marks: [], consents: {} }),
    'GET /api/teacher/literacy/forms': ok({ forms: [{ ...FORM, subtasks: FORM.subtasks.map((s) => s.subtask), result_count: 0 }] }),
    'GET /api/teacher/literacy/forms/f-1': ok({ form: FORM }),
    ...routes,
  });
};

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('running a reading assessment', () => {
  it('times each task, takes the marks, asks only the questions the learner reached, and saves once', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const requests = asTeacher({
      'POST /api/teacher/literacy/assessments': ok({ assessment: SITTING }, 'Result saved'),
      'GET /api/teacher/literacy/assessments/s-1': ok({ assessment: SITTING }),
    });

    renderApp('/teacher/literacy/assess/l-1');

    // Set-up: the class's form, with every task ticked.
    expect(await screen.findByRole('combobox', { name: 'Form' })).toHaveValue('f-1');
    expect(await screen.findByRole('checkbox', { name: /Reading comprehension/ })).toBeChecked();
    expect(screen.getByRole('link', { name: /Print the learner’s sheet/ })).toHaveAttribute('href', '/teacher/literacy/forms/f-1/sheet');
    await user.click(screen.getByRole('button', { name: 'Start the assessment' }));

    // 1. Letter sounds: two mistakes, and the learner finishes early.
    expect(screen.getByRole('heading', { name: 'Letter sounds' })).toBeInTheDocument();
    expect(screen.getByText('Task 1 of 3')).toBeInTheDocument();
    expect(screen.getByText('Say the sound of each letter.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start the timer' }));
    await user.click(screen.getByRole('button', { name: 'letter 2, s' }));
    await user.click(screen.getByRole('button', { name: 'letter 5, p' }));
    expect(screen.getByRole('button', { name: 'letter 5, p, wrong' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /Learner finished/ }));
    expect(screen.getByText(/10 of 12 correct in/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));

    // 2. Oral reading: time runs out, then the teacher taps the last word read.
    expect(screen.getByRole('heading', { name: 'Oral reading fluency' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start the timer' }));
    await user.click(screen.getByRole('button', { name: 'word 3, a' }));
    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });
    expect(await screen.findByText('Time’s up. Tap the last word the learner read.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'word 6, and' }));
    expect(screen.getByText(/5 of 6 correct in 60 s/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));

    // 3. Comprehension: the second question is past where the learner stopped reading.
    const questions = screen.getAllByRole('listitem').filter((li) => li.classList.contains('el-answer'));
    expect(within(questions[1]).getByText('Not asked: the learner didn’t read this far.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save and continue' })).toBeDisabled();
    await user.click(within(questions[0]).getByRole('radio', { name: 'Correct' }));
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));

    // Review and save.
    expect(screen.getByRole('heading', { name: 'Check and save' })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Notes/), 'Points at each word.');
    await user.click(screen.getByRole('button', { name: 'Save the results' }));

    expect(await screen.findByRole('heading', { name: 'Reading results: Amahle' })).toBeInTheDocument();
    const posted = requests.find((r) => r.method === 'POST').body;
    expect(posted).toMatchObject({ id: expect.any(String), learner_id: 'l-1', form_id: 'f-1', recorded_at: expect.any(String), notes: 'Points at each word.' });
    expect(posted.results).toEqual([
      { subtask: 'letter_sounds', seconds_used: expect.any(Number), last_attempted: 11, incorrect: [1, 4], discontinued: false },
      { subtask: 'oral_reading', seconds_used: 60, last_attempted: 5, incorrect: [2], discontinued: false },
      { subtask: 'reading_comprehension', answers: ['correct', null], discontinued: false },
    ]);
    // Saved, so nothing is left on the device.
    expect(localStorage.getItem('edulens:literacy-sitting:l-1')).toBeNull();
  });

  it('offers the stop rule when the first letters are all wrong', async () => {
    const user = userEvent.setup();
    asTeacher();
    renderApp('/teacher/literacy/assess/l-1');

    await user.click(await screen.findByRole('checkbox', { name: /Oral reading fluency/ }));
    // Comprehension needs the story, so it goes too.
    expect(screen.getByRole('checkbox', { name: /Reading comprehension/ })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Start the assessment' }));
    expect(screen.getByText('Task 1 of 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Start the timer' }));
    for (const [i, letter] of FORM.subtasks[0].items.slice(0, 10).entries()) {
      await user.click(screen.getByRole('button', { name: `letter ${i + 1}, ${letter}` }));
    }
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The first 10 were all wrong');
    await user.click(within(alert).getByRole('button', { name: /Stop this task/ }));
    expect(screen.getByText(/score is 0/)).toBeInTheDocument();
    expect(screen.getByText('0 per min')).toBeInTheDocument();
  });

  it('keeps finished tasks on the device and carries on after a reload', async () => {
    localStorage.setItem(
      'edulens:literacy-sitting:l-1',
      JSON.stringify({
        id: 'device-id',
        learnerId: 'l-1',
        formId: 'f-1',
        subtasks: ['letter_sounds', 'oral_reading'],
        startedAt: '2026-11-20T09:30:00.000Z',
        step: 1,
        results: { letter_sounds: { subtask: 'letter_sounds', seconds_used: 60, last_attempted: 39, incorrect: [], discontinued: false } },
        notes: '',
      })
    );
    asTeacher();
    renderApp('/teacher/literacy/assess/l-1');

    expect(await screen.findByText(/Carrying on from where you stopped/)).toBeInTheDocument();
    expect(await screen.findByText('Task 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Oral reading fluency' })).toBeInTheDocument();
  });
});

describe('reading results', () => {
  it('shows each score with the marks behind it; only the teacher who recorded them can delete', async () => {
    asTeacher({ 'GET /api/teacher/literacy/assessments/s-1': ok({ assessment: SITTING }) });
    renderApp('/teacher/literacy/results/s-1');

    const scores = await screen.findByRole('list', { name: 'Scores' });
    expect(within(scores).getByText('15 per min')).toBeInTheDocument();
    expect(within(scores).getByText('10 of 12 read in 40 s')).toBeInTheDocument();
    expect(within(scores).getByText('5 words/min')).toBeInTheDocument();
    // The story with the mistake crossed out and the unread words faded.
    expect(await screen.findByText('word 3, a, wrong')).toBeInTheDocument();
    expect(screen.getByText('word 7, he, not read')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete/ })).toBeInTheDocument();
  });

  it('a class’s reading tab shows each learner’s latest scores and who is still to assess', async () => {
    const CLASS = { class_id: 'c-1', class_name: 'Grade 1A', grade_level: '1', academic_year: 2026, is_active: true, is_primary: true, language_of_teaching: 'English', teachers: [{ ...TEACHER, is_primary: true }], max_capacity: 30, learner_count: 2 };
    const requests = asTeacher({
      'GET /api/teacher/classes/c-1': ok({
        class: CLASS,
        learners: [LEARNER, { ...LEARNER, learner_id: 'l-2', first_name: 'Thabo', last_name: 'Mokoena' }],
      }),
      'GET /api/teacher/classes': ok({ classes: [CLASS] }),
      'GET /api/teacher/literacy/assessments': ok({ assessments: [SITTING], pagination: { page: 1, limit: 200, total: 1, totalPages: 1 } }),
    });
    renderApp('/teacher/classes/c-1?tab=reading');

    const amahle = (await screen.findByRole('link', { name: 'Amahle Dlamini' })).closest('tr');
    expect(amahle).toHaveTextContent(/Oral reading fluency: 5 words\/min/);
    const thabo = screen.getByRole('link', { name: 'Thabo Mokoena' }).closest('tr');
    expect(within(thabo).getByText('Not assessed this year')).toBeInTheDocument();
    expect(within(thabo).getByRole('link', { name: 'Assess Thabo Mokoena' })).toHaveAttribute('href', '/teacher/literacy/assess/l-2');
    await waitFor(() =>
      expect(requests.some((r) => r.url === '/api/teacher/literacy/assessments' && r.params?.class_id === 'c-1')).toBe(true)
    );
  });
});
