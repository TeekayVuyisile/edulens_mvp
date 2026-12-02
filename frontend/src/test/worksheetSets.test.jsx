import { describe, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, TEACHER } from './utils';

const sheet = (title) => ({
  title,
  instructions: 'Tap the answer.',
  teacher_notes: 'For the teacher.',
  questions: [
    { type: 'multiple_choice', prompt: 'Which word starts with b?', options: ['ball', 'sun', 'cat'], pairs: [], answer: 'ball', marks: 1 },
  ],
});

const CLASSES = {
  status: 'success',
  data: { classes: [{ class_id: 'class-1', class_name: 'Grade 1A', grade_level: '1', language_of_teaching: 'English', is_active: true }] },
};

const OPTIONS = {
  status: 'success',
  data: { subjects: [], grades: ['1'], ai: { configured: true, provider: 'Groq', model: 'test', dailyLimit: 30, usedToday: 0 } },
};

const LEVELS = { support: sheet('Words that start with b'), core: sheet('Find the b sound'), extend: sheet('Think about the b sound') };

const asTeacher = (routes) => {
  tokenStore.set('teacher-token');
  return mockApi({ 'GET /api/auth/profile': { status: 'success', data: { user: TEACHER } }, ...routes });
};

describe('Worksheet sets', () => {
  it('makes three levels, suggests a group’s version, and saves the set', async () => {
    const user = userEvent.setup();
    const requests = asTeacher({
      'GET /api/teacher/classes': CLASSES,
      'GET /api/teacher/worksheets/options': OPTIONS,
      'GET /api/teacher/classes/class-1/reading-groups': {
        status: 'success',
        data: { groups: [{ group_id: 'group-1', name: 'Sunbirds', members: [{ learner_id: 'l-1', level: 'urgent' }] }], ungrouped: [] },
      },
      'POST /api/teacher/worksheets/sets/generate': {
        status: 'success',
        message: 'Ready',
        data: { request: { request_id: 'req-1', grade_level: '1', content: { kind: 'set', concept: 'the b sound', levels: LEVELS } } },
      },
      'GET /api/teacher/worksheets/requests/req-1': {
        status: 'success',
        data: { request: { request_id: 'req-1', grade_level: '1', content: { kind: 'set', concept: 'the b sound', levels: LEVELS } } },
      },
      'POST /api/teacher/worksheets/sets': {
        status: 'success',
        message: 'Saved',
        data: { set: { set_id: 'set-1' } },
      },
      'GET /api/teacher/worksheets/sets/set-1': {
        status: 'success',
        data: {
          set: {
            set_id: 'set-1', concept: 'the b sound', skill: 'letter_sounds', grade_level: '1', language: 'English',
            class_id: 'class-1', class_name: 'Grade 1A', class_is_active: true, teacher_id: TEACHER.user_id,
            teacher_first_name: 'Thandi', teacher_last_name: 'Nkosi', created_at: '2026-12-02T10:00:00Z', updated_at: '2026-12-02T10:00:00Z',
            assignments: [{ group_id: 'group-1', name: 'Sunbirds', level: 'support' }],
            worksheets: [
              { worksheet_id: 'ws-s', level: 'support', worksheet_title: 'Words that start with b', content: LEVELS.support, question_count: 1 },
              { worksheet_id: 'ws-c', level: 'core', worksheet_title: 'Find the b sound', content: LEVELS.core, question_count: 1 },
              { worksheet_id: 'ws-e', level: 'extend', worksheet_title: 'Think about the b sound', content: LEVELS.extend, question_count: 1 },
            ],
          },
        },
      },
    });

    renderApp('/teacher/worksheets/sets/new?class=class-1&skill=letter_sounds');
    await user.type(await screen.findByLabelText('What are you teaching?'), 'the b sound');
    await user.click(screen.getByRole('button', { name: 'Create the set' }));

    expect(await screen.findByRole('tab', { name: /Support/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Extend/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Worksheet for Sunbirds')).toHaveValue('support');

    await user.click(screen.getByRole('button', { name: 'Save to the library' }));
    await waitFor(() => expect(requests.some((r) => r.url === '/api/teacher/worksheets/sets' && r.body.assignments[0].level === 'support')).toBe(true));
    expect(await screen.findByRole('button', { name: 'Do this with a learner' })).toBeInTheDocument();
  });

  it('lets a learner tap an answer and saves the score', async () => {
    const user = userEvent.setup();
    const requests = asTeacher({
      'GET /api/teacher/worksheets/library/ws-s': {
        status: 'success',
        data: {
          worksheet: {
            worksheet_id: 'ws-s', worksheet_title: 'Words that start with b', set_id: 'set-1', set_class_id: 'class-1',
            content: LEVELS.support,
          },
        },
      },
      'GET /api/teacher/classes/class-1': {
        status: 'success',
        data: { class: { class_id: 'class-1', class_name: 'Grade 1A' }, learners: [{ learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini' }] },
      },
      'POST /api/teacher/worksheets/library/ws-s/attempts': {
        status: 'success',
        message: 'Answers saved',
        data: { attempt: { marks_obtained: 1, total_marks: 1 }, results: [{ correct: true }] },
      },
    });

    renderApp('/teacher/worksheets/ws-s/do');
    await screen.findByRole('option', { name: 'Amahle Dlamini' });
    await user.selectOptions(screen.getByLabelText('Learner'), 'Amahle Dlamini');
    await user.click(screen.getByRole('button', { name: 'Start' }));
    await user.click(await screen.findByRole('button', { name: 'ball' }));
    await user.click(screen.getByRole('button', { name: 'Save answers' }));

    expect(await screen.findByRole('heading', { name: '1 of 1' })).toBeInTheDocument();
    const saved = requests.find((r) => r.method === 'POST');
    expect(saved.body.answers).toEqual(['ball']);
    expect(saved.body.learner_id).toBe('l-1');
  });
});
