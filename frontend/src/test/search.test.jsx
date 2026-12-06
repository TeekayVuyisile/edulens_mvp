import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SCHOOL_ADMIN, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });

const signIn = (user, routes = {}) => {
  tokenStore.set('token');
  return mockApi({ 'GET /api/auth/profile': ok({ user }), ...routes });
};

const RESULTS = ({ params }) =>
  ok({
    q: params.q,
    min_length: 2,
    groups:
      params.q === 'amah'
        ? [
            {
              type: 'learners',
              label: 'Learners',
              items: [
                { id: 'l-1', title: 'Amahle Dlamini', subtitle: 'Grade 1A', link: '/teacher/learners/l-1' },
                { id: 'l-2', title: 'Amahle Zulu', subtitle: 'Grade 1A', link: '/teacher/learners/l-2' },
              ],
            },
          ]
        : [],
  });

describe('the Ctrl K search', () => {
  it('opens with Ctrl K, searches as you type, and opens a result with the keyboard', async () => {
    const user = userEvent.setup();
    const requests = signIn(TEACHER, { 'GET /api/search': RESULTS });
    renderApp('/unauthorized');
    await screen.findByRole('button', { name: /Your account/ });

    await user.keyboard('{Control>}k{/Control}');
    const dialog = await screen.findByRole('dialog', { name: 'Search' });
    const box = within(dialog).getByRole('combobox', { name: 'Search' });
    await waitFor(() => expect(box).toHaveFocus());

    // Before typing: the teacher's own pages.
    expect(within(dialog).getByRole('group', { name: 'Go to' })).toBeInTheDocument();
    expect(within(dialog).getByRole('option', { name: /Worksheets/ })).toBeInTheDocument();

    await user.type(box, 'amah');
    const learners = await within(dialog).findByRole('group', { name: 'Learners' });
    expect(within(learners).getAllByRole('option')).toHaveLength(2);
    expect(requests.find((r) => r.url === '/api/search').params).toEqual({ q: 'amah' });
    expect(within(dialog).getByRole('option', { name: /Amahle Dlamini/ })).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search' })).toBeNull());
    await waitFor(() => expect(requests.some((r) => r.url === '/api/teacher/learners/l-2')).toBe(true));
  });

  it('jumps to a page by name, asks for two letters, and says when nothing matches', async () => {
    const user = userEvent.setup();
    signIn(SCHOOL_ADMIN, { 'GET /api/search': RESULTS });
    renderApp('/unauthorized');
    await user.click((await screen.findAllByRole('button', { name: 'Search' }))[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Search' });
    const box = within(dialog).getByRole('combobox');
    expect(box).toHaveAttribute('placeholder', 'Search learners, classes, teachers…');

    await user.type(box, 'y');
    expect(within(dialog).getByText('Type at least 2 letters to search.')).toBeInTheDocument();
    await user.type(box, 'ear');
    expect(within(dialog).getByRole('option', { name: /Year end/ })).toBeInTheDocument();

    await user.clear(box);
    await user.type(box, 'zzz');
    expect(await within(dialog).findByText('No matches for “zzz”.')).toBeInTheDocument();
  });
});
