import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { fail, mockApi, renderApp, SUPER_ADMIN } from './utils';

const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });

const asSuperAdmin = (routes) => {
  tokenStore.set('super-token');
  return mockApi({ 'GET /api/auth/profile': ok({ user: SUPER_ADMIN }), ...routes });
};

const FORM = {
  form_id: 'f-1',
  language: 'English',
  grade_level: '1',
  title: 'English Grade 1 · Form B',
  status: 'draft',
  source: 'Teacher committee',
  licence: 'CC BY 4.0',
  result_count: 0,
  subtasks: [],
};

const ORAL = {
  subtask: 'oral_reading',
  time_limit_seconds: 60,
  instructions: 'Read it aloud.',
  items: [],
  passage: 'The dog ran to the big red ball.',
  questions: [],
};

describe('literacy forms', () => {
  it('lists forms by grade and opens one', async () => {
    const user = userEvent.setup();
    const requests = asSuperAdmin({
      'GET /api/super-admin/literacy/forms': ({ params }) =>
        ok({ forms: params.grade === '2' ? [] : [{ ...FORM, status: 'published', subtasks: ['oral_reading'], result_count: 12 }] }),
      'GET /api/super-admin/literacy/forms/f-1': ok({ form: { ...FORM, status: 'published', subtasks: [ORAL], result_count: 12 } }),
    });

    renderApp('/super-admin/literacy');

    const row = (await screen.findByRole('link', { name: 'English Grade 1 · Form B' })).closest('tr');
    expect(within(row).getByText('Published')).toBeInTheDocument();
    expect(within(row).getByText('12')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Grade 2' }));
    expect(await screen.findByText('No Grade 2 forms')).toBeInTheDocument();
    expect(requests.some((r) => r.url === '/api/super-admin/literacy/forms' && r.params?.grade === '2')).toBe(true);

    await user.click(screen.getByRole('tab', { name: 'All grades' }));
    await user.click(await screen.findByRole('link', { name: 'English Grade 1 · Form B' }));

    // A published form is locked: it can be copied, not edited.
    expect(await screen.findByRole('heading', { name: /English Grade 1 · Form B/ })).toBeInTheDocument();
    expect(screen.getByText(/Published forms can’t be changed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Make a copy/ })).toBeInTheDocument();
    expect(screen.getByText('The dog ran to the big red ball.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    // Subtasks the form doesn't have aren't listed.
    expect(screen.queryByRole('heading', { name: 'Letter sounds' })).toBeNull();
  });

  it('builds a draft: adds a story, shows content problems next to the field, then publishes', async () => {
    const user = userEvent.setup();
    let form = FORM;
    const requests = asSuperAdmin({
      'GET /api/super-admin/literacy/forms/f-1': () => ok({ form }),
      'PUT /api/super-admin/literacy/forms/f-1/subtasks/oral_reading': ({ body }) => {
        if (body.passage.trim().split(/\s+/).length < 3) {
          return fail(400, 'Check the oral reading fluency content', { errors: [{ path: 'passage', msg: 'Add the passage' }] });
        }
        form = { ...form, subtasks: [{ ...ORAL, passage: body.passage, time_limit_seconds: body.time_limit_seconds }] };
        return ok({ form }, 'Oral reading fluency saved');
      },
      'PATCH /api/super-admin/literacy/forms/f-1/status': () => {
        form = { ...form, status: 'published' };
        return ok({ form }, 'Published. Teachers can now use this form.');
      },
    });

    renderApp('/super-admin/literacy/forms/f-1');

    const comprehension = await screen.findByRole('region', { name: 'Reading comprehension' });
    // Comprehension questions are about the oral reading story, so that comes first.
    expect(within(comprehension).getByRole('button', { name: 'Add' })).toBeDisabled();

    const oral = screen.getByRole('region', { name: 'Oral reading fluency' });
    await user.click(within(oral).getByRole('button', { name: 'Add' }));
    const dialog = await screen.findByRole('dialog', { name: /Add oral reading fluency/ });
    await user.type(within(dialog).getByLabelText('The story the learner reads'), 'Hi');
    await user.click(within(dialog).getByRole('button', { name: 'Save oral reading fluency' }));
    expect(await within(dialog).findByText('Add the passage')).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText('The story the learner reads'));
    await user.type(within(dialog).getByLabelText('The story the learner reads'), 'The dog ran to the big red ball.');
    expect(within(dialog).getByText(/^8 words/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save oral reading fluency' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(requests.find((r) => r.method === 'PUT' && r.body.passage.length > 5).body).toMatchObject({
      passage: 'The dog ran to the big red ball.',
      time_limit_seconds: 60,
    });
    expect(await screen.findByText('The dog ran to the big red ball.')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Reading comprehension' })).getByRole('button', { name: 'Add' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /^Publish$/ }));
    const confirm = await screen.findByRole('dialog', { name: /Publish/ });
    await user.click(within(confirm).getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText(/Published forms can’t be changed/)).toBeInTheDocument();
  });

  it('ties each comprehension question to the word that answers it', async () => {
    const user = userEvent.setup();
    const requests = asSuperAdmin({
      'GET /api/super-admin/literacy/forms/f-1': ok({ form: { ...FORM, subtasks: [ORAL] } }),
      'PUT /api/super-admin/literacy/forms/f-1/subtasks/reading_comprehension': ok({ form: { ...FORM, subtasks: [ORAL] } }, 'Saved'),
    });

    renderApp('/super-admin/literacy/forms/f-1');
    await user.click(within(await screen.findByRole('region', { name: 'Reading comprehension' })).getByRole('button', { name: 'Add' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/the story has 8 words/)).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Question 1'), 'What did the dog run to?');
    await user.type(within(dialog).getByLabelText('Expected answer'), 'The ball');
    await user.type(within(dialog).getByLabelText('Answered by word'), '8');
    expect(within(dialog).getByText('“ball.”')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save reading comprehension' }));

    await waitFor(() => expect(requests.some((r) => r.method === 'PUT')).toBe(true));
    expect(requests.find((r) => r.method === 'PUT').body.questions).toEqual([
      { prompt: 'What did the dog run to?', answer: 'The ball', after_word: 8 },
    ]);
  });
});

describe('literacy benchmarks', () => {
  it('flags provisional values and changes one', async () => {
    const user = userEvent.setup();
    const benchmark = {
      benchmark_id: 'b-1', language: 'English', grade_level: '1', subtask: 'oral_reading', term: 4,
      on_track: 25, at_risk: 12, is_provisional: true, source: 'Edulens provisional defaults',
    };
    const requests = asSuperAdmin({
      'GET /api/super-admin/literacy/benchmarks': ok({ benchmarks: [benchmark] }),
      'PUT /api/super-admin/literacy/benchmarks': ({ body }) => ok({ benchmark: { ...benchmark, ...body } }, 'Benchmark saved'),
    });

    renderApp('/super-admin/literacy?tab=benchmarks');

    expect(await screen.findByRole('heading', { name: '1 benchmark is provisional' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Oral reading fluency, term 4: on track from 25, at risk below 12 \(provisional\)/ }));

    const dialog = await screen.findByRole('dialog', { name: /Oral reading fluency, term 4/ });
    expect(within(dialog).getByText(/words correct per minute/)).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText('On track from'));
    await user.type(within(dialog).getByLabelText('On track from'), '30');
    await user.click(within(dialog).getByLabelText(/Provisional/));
    await user.clear(within(dialog).getByLabelText(/Source/));
    await user.type(within(dialog).getByLabelText(/Source/), 'Teacher committee, 2027');
    await user.click(within(dialog).getByRole('button', { name: 'Save benchmark' }));

    await waitFor(() => expect(requests.some((r) => r.method === 'PUT')).toBe(true));
    expect(requests.find((r) => r.method === 'PUT').body).toEqual({
      language: 'English', grade_level: '1', subtask: 'oral_reading', term: 4,
      on_track: 30, at_risk: 12, is_provisional: false, source: 'Teacher committee, 2027',
    });

    // Another grade asks the server again.
    await user.click(screen.getByRole('tab', { name: 'Grade 3' }));
    await waitFor(() => expect(requests.some((r) => r.url === '/api/super-admin/literacy/benchmarks' && r.params?.grade === '3')).toBe(true));
  });
});
