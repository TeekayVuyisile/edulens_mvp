import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render } from '@testing-library/react';
import { tokenStore } from '../lib/http';
import PageTabs from '../components/ui/PageTabs';
import { mockApi, renderApp, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });
const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };
const child = (id, first) => ({ learner_id: id, first_name: first, last_name: 'Dlamini', class_name: 'Grade 2A', grade_level: '2' });

describe('the sidebar', () => {
  it('shows the school and term, and the account with profile and sign out', async () => {
    const user = userEvent.setup();
    tokenStore.set('token');
    mockApi({
      'GET /api/auth/profile': ok({ user: { ...TEACHER, school_name: 'Galeshewe Primary' } }),
      'POST /api/auth/logout': { status: 'success' },
    });
    renderApp('/unauthorized');

    expect(await screen.findByText('Galeshewe Primary')).toBeInTheDocument();
    expect(screen.getByText(/^Term [1-4] · \d{4}$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Your account: Thandi Nkosi, Teacher' }));
    expect(await screen.findByRole('link', { name: /My profile/ })).toHaveAttribute('href', '/profile');
    await user.click(screen.getByRole('button', { name: /Sign out/ }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });
});

describe('the parent Games tab', () => {
  it('asks who is playing when there are several children', async () => {
    tokenStore.set('token');
    mockApi({
      'GET /api/auth/profile': ok({ user: PARENT }),
      'GET /api/parent/children': ok({ children: [child('l-1', 'Amahle'), child('l-2', 'Lwazi')] }),
    });
    renderApp('/parent/games');

    expect(await screen.findByRole('heading', { name: 'Games' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lwazi Dlamini/ })).toHaveAttribute('href', '/parent/children/l-2/games');
    const tabs = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(tabs).getByRole('link', { name: 'Games' })).toHaveAttribute('aria-current', 'page');
  });

  it('goes straight to the play map with one child', async () => {
    tokenStore.set('token');
    const requests = mockApi({
      'GET /api/auth/profile': ok({ user: PARENT }),
      'GET /api/parent/children': ok({ children: [child('l-1', 'Amahle')] }),
    });
    renderApp('/parent/games');

    await waitFor(() => expect(requests.some((r) => r.url === '/api/parent/children/l-1/phonics')).toBe(true));
    expect(screen.queryByText(/Who is playing/)).toBeNull();
  });
});

describe('page tabs', () => {
  it('are links with their own address, and mark the open one', () => {
    render(
      <MemoryRouter initialEntries={['/child/reading']}>
        <Routes>
          <Route
            path="/child/*"
            element={
              <PageTabs
                label="Amahle’s progress"
                tabs={[
                  { to: '/child', label: 'Progress', end: true },
                  { to: '/child/reading', label: 'Reading' },
                  { to: '/child/comments', label: 'Comments', count: 4 },
                ]}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );
    const nav = screen.getByRole('navigation', { name: 'Amahle’s progress' });
    expect(within(nav).getByRole('link', { name: 'Reading' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Progress' })).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('link', { name: /^Comments,\s*4$/ })).toHaveAttribute('href', '/child/comments');
  });
});
