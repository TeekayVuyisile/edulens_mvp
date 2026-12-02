import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });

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

const LEARNERS = [
  { learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini', average: 70 },
  { learner_id: 'l-2', first_name: 'Thabo', last_name: 'Mokoena', average: 60 },
  { learner_id: 'l-3', first_name: 'Cebo', last_name: 'Zulu', average: null },
];

const counts = (average) => ({ on_track: 1, needs_support: 0, urgent: 1, no_level: 1, average });

describe('class progress', () => {
  it('shows who was assessed and who moved up', async () => {
    tokenStore.set('token');
    mockApi({
      'GET /api/auth/profile': ok({ user: TEACHER }),
      'GET /api/teacher/classes/c-1': ok({ class: CLASS, learners: LEARNERS }),
      'GET /api/teacher/classes': ok({ classes: [CLASS] }),
      'GET /api/teacher/classes/c-1/analytics': ok({
        analytics: {
          year: 2026,
          term: 3,
          previous_term: 2,
          learners: 3,
          provisional: true,
          skills: [
            {
              subtask: 'letter_sounds',
              this_term: counts(34),
              previous_term: counts(20),
              trend: [
                { term: 1, average: 20 },
                { term: 3, average: 34 },
              ],
            },
          ],
          moved: [
            {
              learner_id: 'l-1',
              first_name: 'Amahle',
              last_name: 'Dlamini',
              from: 'urgent',
              to: 'on_track',
              direction: 'up',
            },
          ],
          not_assessed: [{ learner_id: 'l-3', first_name: 'Cebo', last_name: 'Zulu' }],
          pathways: { done: 2, total: 5, rows: [] },
          groups: [],
        },
      }),
    });

    renderApp('/teacher/classes/c-1?tab=progress');

    expect(await screen.findByText(/2 of 3/)).toBeInTheDocument();
    expect(screen.getByText(/compared with term 2/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Amahle Dlamini' })).toHaveAttribute('href', '/teacher/learners/l-1');
    expect(screen.getByText(/moved up from Needs urgent support to On track/)).toBeInTheDocument();
    expect(screen.getByText('These benchmarks are provisional until they are confirmed, so treat the levels as a guide.')).toBeInTheDocument();
    expect(screen.getByText(/2 of 5/)).toBeInTheDocument();
  });
});
