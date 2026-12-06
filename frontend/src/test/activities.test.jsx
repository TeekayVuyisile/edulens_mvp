import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });
const activity = (id, skill, stage, title) => ({
  activity_id: id,
  skill,
  stage,
  title,
  summary: `${title} summary`,
  minutes: 10,
  grouping: 'group',
  grades: ['1', '2'],
});

describe('the reading activity library', () => {
  it('groups activities by skill, with a tab per skill that has its own address', async () => {
    const user = userEvent.setup();
    tokenStore.set('token');
    const requests = mockApi({
      'GET /api/auth/profile': ok({ user: TEACHER }),
      'GET /api/teacher/activities': ({ params }) =>
        ok({
          activities: [
            activity('a2', 'letter_sounds', 3, 'Beat the clock'),
            activity('a1', 'letter_sounds', 1, 'Sky writing'),
            activity('a3', 'oral_reading', 1, 'Echo reading'),
          ].filter((a) => !params?.skill || a.skill === params.skill),
        }),
    });
    renderApp('/teacher/activities');

    const letters = await screen.findByRole('region', { name: 'Letter sounds' });
    // Build comes before Stretch, and the stage is a word on the card.
    expect(within(letters).getAllByRole('link').map((l) => l.textContent)).toEqual(['Sky writing', 'Beat the clock']);
    expect(within(letters).getByText('Stretch')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Oral reading fluency' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Oral reading fluency' }));
    await waitFor(() => expect(requests.at(-1).params).toMatchObject({ skill: 'oral_reading' }));
    expect(await screen.findByRole('link', { name: 'Echo reading' })).toHaveAttribute('href', '/teacher/activities/a3');
    expect(screen.queryByRole('region', { name: 'Letter sounds' })).not.toBeInTheDocument();
  });
});
