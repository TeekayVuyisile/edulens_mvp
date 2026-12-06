import { describe, it, expect } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { directionBetween, parentPlace } from '../lib/parentNav';
import { mockApi, renderApp } from './utils';

const ok = (data) => ({ status: 'success', data });
const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };
const CHILD = {
  learner_id: 'l-1',
  first_name: 'Amahle',
  last_name: 'Dlamini',
  academic_status: 'active',
  school_name: 'Galeshewe Primary',
  class_id: 'c-1',
  class_name: 'Grade 2A',
  grade_level: '2',
  academic_year: 2026,
  teacher_first_name: 'Naledi',
  teacher_last_name: 'Khumalo',
  average: 72.5,
};

const signIn = (routes = {}) => {
  tokenStore.set('token');
  return mockApi({
    'GET /api/auth/profile': ok({ user: PARENT }),
    'GET /api/parent/children': ok({ children: [CHILD] }),
    'GET /api/parent/consents': ok({ children: [] }),
    ...routes,
  });
};

describe('where a parent is, for the tab bar and the slide direction', () => {
  it('knows the tab and how deep inside it each page is', () => {
    expect(parentPlace('/dashboard')).toEqual({ tab: 0, depth: 0 });
    expect(parentPlace('/parent/children/l-1')).toEqual({ tab: 0, depth: 1 });
    expect(parentPlace('/parent/children/l-1/games')).toEqual({ tab: 2, depth: 1 });
    expect(parentPlace('/parent/children/l-1/games/blend')).toEqual({ tab: 2, depth: 2 });
    expect(parentPlace('/parent/games')).toEqual({ tab: 2, depth: 0 });
    expect(parentPlace('/parent/messages')).toEqual({ tab: 1, depth: 0 });
    expect(parentPlace('/parent/messages/m-1')).toEqual({ tab: 1, depth: 1 });
    expect(parentPlace('/parent/announcements/a-1')).toEqual({ tab: 1, depth: 1 });
    expect(parentPlace('/parent/privacy')).toEqual({ tab: 3, depth: 0 });
    expect(parentPlace('/profile')).toEqual({ tab: -1, depth: 0 });
  });

  it('slides forward to a tab on the right or deeper in, back the other way, and just fades elsewhere', () => {
    expect(directionBetween('/dashboard', '/parent/messages')).toBe(1);
    expect(directionBetween('/parent/privacy', '/dashboard')).toBe(-1);
    expect(directionBetween('/dashboard', '/parent/children/l-1')).toBe(1);
    expect(directionBetween('/parent/children/l-1', '/dashboard')).toBe(-1);
    expect(directionBetween('/parent/children/l-1', '/parent/messages')).toBe(1);
    expect(directionBetween('/dashboard', '/profile')).toBe(0);
  });
});

describe('the parent tab bar', () => {
  it('shows the unread count and marks the current tab, also on pages inside it', async () => {
    signIn({
      'GET /api/messages/unread': ok({ conversations: 2, announcements: 1, notifications: 0 }),
      'GET /api/parent/children/l-1': ok({ child: CHILD, subjects: [], marks: [], reading: null }),
    });
    renderApp('/parent/children/l-1');

    const tabs = await screen.findByRole('navigation', { name: 'Primary' });
    expect(await within(tabs).findByRole('link', { name: 'Messages, 3 unread' })).toHaveAttribute('href', '/parent/messages');
    expect(within(tabs).getByRole('link', { name: 'My children' })).toHaveAttribute('aria-current', 'page');
    // Parents don't get the menu button; the tab bar replaces it.
    expect(screen.queryByRole('button', { name: 'Open navigation menu' })).not.toBeInTheDocument();
  });

  it('steps aside while the parent types, and comes back afterwards', async () => {
    signIn({ 'GET /api/messages/conversations': ok({ conversations: [], pagination: { page: 1, totalPages: 1 } }) });
    renderApp('/dashboard');
    const tabs = await screen.findByRole('navigation', { name: 'Primary' });

    const input = document.createElement('textarea');
    document.body.appendChild(input);
    act(() => input.focus());
    expect(tabs).toHaveClass('is-hidden');
    act(() => input.blur());
    expect(tabs).not.toHaveClass('is-hidden');
    input.remove();
  });
});

describe('a child’s page, split into tabs', () => {
  it('gives every section its own address and keeps the header while switching', async () => {
    const user = userEvent.setup();
    const requests = signIn({
      'GET /api/parent/children/l-1': ok({
        child: CHILD,
        subjects: [{ subject_name: 'Mathematics', assessments: 2, average: 72.5 }],
        marks: [],
        reading: null,
      }),
    });
    renderApp('/parent/children/l-1');

    const tabs = await screen.findByRole('navigation', { name: 'Amahle’s progress' });
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent)).toEqual(['Progress', 'Subjects', 'Reading', 'Phonics', 'Term report', 'Comments']);
    expect(within(tabs).getByRole('link', { name: 'Progress' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs).getByRole('link', { name: 'Comments' })).toHaveAttribute('href', '/parent/children/l-1/comments');

    await user.click(within(tabs).getByRole('link', { name: 'Comments' }));
    expect(await screen.findByRole('heading', { name: 'Marks and comments' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Amahle’s progress' })).not.toBeInTheDocument();
    expect(within(tabs).getByRole('link', { name: 'Comments' })).toHaveAttribute('aria-current', 'page');
    // Same header, and the child was loaded once.
    expect(screen.getByRole('heading', { level: 1, name: 'Amahle Dlamini' })).toBeInTheDocument();
    expect(requests.filter((r) => r.url === '/api/parent/children/l-1')).toHaveLength(1);
  });

  it('opens a tab straight from its address', async () => {
    signIn({ 'GET /api/parent/children/l-1': ok({ child: CHILD, subjects: [], marks: [], reading: null }) });
    renderApp('/parent/children/l-1/subjects');
    expect(await screen.findByRole('heading', { name: 'How Amahle is doing' })).toBeInTheDocument();
    expect(screen.getByText('No marks yet')).toBeInTheDocument();
  });

  it('counts a child’s tabs as the child’s page in the tab bar', () => {
    expect(parentPlace('/parent/children/l-1/comments')).toEqual(parentPlace('/parent/children/l-1'));
  });

  it('puts the main action first and the two contact buttons side by side', async () => {
    signIn({
      'GET /api/parent/children/l-1': ok({ child: { ...CHILD, school_phone: '053 123 4567' }, subjects: [], marks: [], reading: null }),
    });
    renderApp('/parent/children/l-1');
    const games = await screen.findByRole('link', { name: /Phonics games/ });
    const actions = games.parentElement;
    expect([...actions.children].map((el) => el.textContent.trim())).toEqual(['Phonics games', 'Message teacher', 'Contact school']);
    fireEvent.click(within(actions).getByRole('button', { name: /Contact school/ }));
    expect(await screen.findByRole('dialog', { name: 'Contact the school' })).toBeInTheDocument();
  });
});
