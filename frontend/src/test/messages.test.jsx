import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SUPER_ADMIN, TEACHER } from './utils';

const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };

const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });
const signIn = (user, routes) => {
  tokenStore.set('token');
  return mockApi({ 'GET /api/auth/profile': ok({ user }), ...routes });
};

const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
// Day labels follow the calendar, so these hold at any time of day (CI runs past midnight).
const startOfToday = () => new Date(new Date().setHours(0, 0, 0, 0));
const earlierToday = () => new Date(Math.max(startOfToday().getTime(), Date.now() - 2 * 3600000)).toISOString();
const yesterdayAt = (hour) => {
  const d = startOfToday();
  d.setDate(d.getDate() - 1);
  d.setHours(hour);
  return d.toISOString();
};

const CONVERSATION = {
  conversation_id: 'c-1',
  learner_id: 'l-1',
  guardian_id: 'u-parent',
  learner_first_name: 'Amahle',
  learner_last_name: 'Dlamini',
  learner_status: 'active',
  class_name: 'Grade 1A',
  school_name: 'Sunflower Primary',
  guardian_first_name: 'Zanele',
  guardian_last_name: 'Dlamini',
  guardian_active: true,
  last_message: 'Please read with her every evening.',
  last_message_mine: false,
  last_sender_first_name: 'Thandi',
  last_message_at: hoursAgo(2),
  unread_count: 1,
};

const MESSAGES = [
  { message_id: 'm-1', sender_id: 'u-parent', sender_first_name: 'Zanele', sender_last_name: 'Dlamini', sender_role: 'parent', body: 'How can I help her read?', created_at: yesterdayAt(18) },
  { message_id: 'm-2', sender_id: 'u-teacher', sender_first_name: 'Thandi', sender_last_name: 'Nkosi', sender_role: 'teacher', body: 'Please read with her every evening.', created_at: earlierToday() },
];

const UNREAD = ok({ conversations: 1, announcements: 1, notifications: 2 });

describe('inbox and notifications', () => {
  it('shows unread counts in the menu and the bell, and opens a notification', async () => {
    const user = userEvent.setup();
    const requests = signIn(PARENT, {
      'GET /api/messages/unread': UNREAD,
      'GET /api/messages/conversations': ok({ conversations: [CONVERSATION], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }),
      'GET /api/notifications': ok({
        notifications: [
          { notification_id: 'n-1', kind: 'message', title: 'Thandi Nkosi sent you a message about Amahle', link: '/parent/messages/c-1', created_at: hoursAgo(2), read_at: null },
          { notification_id: 'n-2', kind: 'announcement', title: 'Grade 1A: Library books', link: '/parent/announcements/a-1', created_at: hoursAgo(20), read_at: null },
        ],
        unread_count: 2,
      }),
      'POST /api/notifications/n-1/read': ok(undefined, 'Marked as read'),
      'GET /api/messages/conversations/c-1': ok({ conversation: { ...CONVERSATION, unread_count: 0 }, messages: MESSAGES, has_more: false, can_reply: true, closed_reason: null }),
    });

    renderApp('/parent/messages');

    const row = await screen.findByRole('link', { name: /About Amahle/ });
    expect(row).toHaveTextContent('Thandi: Please read with her every evening.');
    expect(within(row).getByText('unread')).toBeInTheDocument();
    expect(await screen.findAllByRole('link', { name: 'Messages, 2 unread' })).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Notifications, 2 unread' }));
    // Unread notifications are under "New", with the count in the heading.
    expect(await screen.findByText('New')).toBeInTheDocument();
    expect(screen.getByText('2 new')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /Thandi Nkosi sent you a message about Amahle/ }));

    expect(await screen.findByText('How can I help her read?')).toBeInTheDocument();
    // Two panes: the list stays beside the open conversation, which is marked in it.
    expect(screen.getByRole('link', { name: /About Amahle/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 2, name: 'About Amahle' })).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'POST' && r.url === '/api/notifications/n-1/read')).toBe(true);
  });

  it('is not shown to the super admin', async () => {
    const requests = signIn(SUPER_ADMIN, {
      'GET /api/super-admin/dashboard': ok({ stats: {}, recent_activity: [] }),
    });

    renderApp('/profile');

    expect(await screen.findByRole('button', { name: /account menu/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Notifications/ })).toBeNull();
    expect(requests.some((r) => r.url === '/api/messages/unread')).toBe(false);
  });
});

describe('a conversation', () => {
  it('shows who said what, says who can read it, and sends a reply once', async () => {
    const user = userEvent.setup();
    let sent = [];
    const requests = signIn(PARENT, {
      'GET /api/messages/unread': UNREAD,
      'GET /api/messages/conversations/c-1': () =>
        ok({ conversation: CONVERSATION, messages: [...MESSAGES, ...sent], has_more: false, can_reply: true, closed_reason: null }),
      'POST /api/messages/conversations/c-1/messages': ({ body }) => {
        sent = [{ message_id: body.id, sender_id: 'u-parent', sender_first_name: 'Zanele', sender_last_name: 'Dlamini', sender_role: 'parent', body: body.body, created_at: new Date().toISOString() }];
        return ok({ message: sent[0] }, 'Message sent');
      },
    });

    renderApp('/parent/messages/c-1');

    expect(await screen.findByRole('heading', { name: 'About Amahle' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Who can read this' }));
    const dialog = screen.getByRole('dialog', { name: 'Who can read this' });
    expect(dialog).toHaveTextContent('Your child’s teachers and the school office can read this conversation.');
    const closes = within(dialog).getAllByRole('button', { name: 'Close' });
    await user.click(closes[closes.length - 1]);
    const log = screen.getByRole('log', { name: 'Messages' });
    expect(within(log).getByText('Thandi Nkosi')).toBeInTheDocument();
    expect(within(log).getByText(/· Teacher/)).toBeInTheDocument();
    expect(within(log).getByText('Yesterday')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Write a message'), 'Thank you!');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await within(log).findByText('Thank you!')).toBeInTheDocument();
    const post = requests.find((r) => r.method === 'POST');
    expect(post.body).toEqual({ id: expect.stringMatching(/^[0-9a-f-]{36}$/), body: 'Thank you!' });
    expect(screen.getByLabelText('Write a message')).toHaveValue('');
  });

  it('explains why a closed conversation can’t be answered', async () => {
    signIn(TEACHER, {
      'GET /api/messages/unread': UNREAD,
      'GET /api/messages/conversations/c-1': ok({
        conversation: CONVERSATION,
        messages: MESSAGES,
        has_more: false,
        can_reply: false,
        closed_reason: 'Amahle has left the school, so this conversation is closed',
      }),
    });

    renderApp('/teacher/messages/c-1');

    expect(await screen.findByRole('heading', { name: 'Zanele Dlamini' })).toBeInTheDocument();
    expect(screen.getByText(/has left the school/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Write a message')).toBeNull();
    expect(screen.getByRole('link', { name: /Learner record/ })).toHaveAttribute('href', '/teacher/learners/l-1');
  });
});

describe('starting a conversation', () => {
  it('a parent writes to the teacher from their child’s page', async () => {
    const user = userEvent.setup();
    const requests = signIn(PARENT, {
      'GET /api/messages/unread': UNREAD,
      'GET /api/parent/children/l-1': ok({
        child: { learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini', academic_status: 'active', school_name: 'Sunflower Primary', class_name: 'Grade 1A', grade_level: '1', academic_year: 2026 },
        subjects: [],
        marks: [],
      }),
      'POST /api/messages/conversations': ok({ conversation: CONVERSATION, message: MESSAGES[0] }, 'Message sent'),
      'GET /api/messages/conversations/c-1': ok({ conversation: CONVERSATION, messages: MESSAGES, has_more: false, can_reply: true, closed_reason: null }),
    });

    renderApp('/parent/children/l-1');
    await user.click(await screen.findByRole('button', { name: /Message teacher/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Message about Amahle' });
    expect(within(dialog).getByText(/goes to Amahle’s teachers/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Message'), 'Amahle will be absent on Friday.');
    await user.click(within(dialog).getByRole('button', { name: 'Send' }));

    expect(await screen.findByRole('heading', { name: 'About Amahle' })).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST').body).toEqual({
      learner_id: 'l-1',
      body: 'Amahle will be absent on Friday.',
      message_id: expect.any(String),
    });
  });

  it('a teacher finds a learner and writes to their parent', async () => {
    const user = userEvent.setup();
    const requests = signIn(TEACHER, {
      'GET /api/messages/unread': ok({ conversations: 0, announcements: 0, notifications: 0 }),
      'GET /api/messages/conversations': ok({ conversations: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } }),
      'GET /api/messages/learners': ok({
        learners: [
          { learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini', class_name: 'Grade 1A', guardian_count: 1 },
          { learner_id: 'l-2', first_name: 'Thabo', last_name: 'Zulu', class_name: 'Grade 1A', guardian_count: 0 },
        ],
      }),
      'GET /api/messages/learners/l-1/guardians': ok({
        learner: { learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini' },
        guardians: [{ user_id: 'u-parent', first_name: 'Zanele', last_name: 'Dlamini', relationship: 'Mother', conversation_id: null }],
      }),
      'POST /api/messages/conversations': ok({ conversation: CONVERSATION, message: MESSAGES[1] }, 'Message sent'),
      'GET /api/messages/conversations/c-1': ok({ conversation: CONVERSATION, messages: MESSAGES, has_more: false, can_reply: true, closed_reason: null }),
    });

    renderApp('/teacher/messages');
    expect(await screen.findByText('No conversations yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /New message/ }));
    const dialog = await screen.findByRole('dialog', { name: 'New message' });
    expect(await within(dialog).findByText(/no parent account yet/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: /Amahle Dlamini/ }));
    // Her only parent is chosen for you.
    await waitFor(() => expect(within(dialog).getByRole('radio', { name: 'Zanele Dlamini (Mother)' })).toBeChecked());
    await user.type(within(dialog).getByLabelText('Message'), 'Amahle read beautifully today.');
    await user.click(within(dialog).getByRole('button', { name: 'Send' }));

    expect(await screen.findByRole('heading', { name: 'Zanele Dlamini' })).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST').body).toMatchObject({ learner_id: 'l-1', guardian_id: 'u-parent' });
  });
});

describe('announcements', () => {
  it('a teacher writes to a class and sees who it went to', async () => {
    const user = userEvent.setup();
    const announcement = {
      announcement_id: 'a-1',
      class_id: 'class-1a',
      class_name: 'Grade 1A',
      title: 'Sports day',
      body: 'Sports day is on Friday.\nBring a hat.',
      recipient_count: 2,
      created_at: new Date().toISOString(),
      author_first_name: 'Thandi',
      author_last_name: 'Nkosi',
      author_role: 'teacher',
      is_read: true,
    };
    const requests = signIn(TEACHER, {
      'GET /api/messages/unread': ok({ conversations: 0, announcements: 0, notifications: 0 }),
      'GET /api/messages/announcements': ok({ announcements: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } }),
      'GET /api/teacher/classes': ok({
        classes: [
          { class_id: 'class-1a', class_name: 'Grade 1A', is_active: true },
          { class_id: 'class-old', class_name: 'Grade R (2025)', is_active: false },
        ],
      }),
      'POST /api/messages/announcements': ok({ announcement }, 'Sent to 2 parents'),
      'GET /api/messages/announcements/a-1': ok({ announcement }),
    });

    renderApp('/teacher/messages?tab=announcements');
    expect(await screen.findByText('No announcements yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /New announcement/ }));
    const dialog = await screen.findByRole('dialog', { name: 'New announcement' });
    const to = within(dialog).getByLabelText('To the parents of');
    await waitFor(() => expect(within(to).getAllByRole('option')).toHaveLength(2)); // "Choose a class" + the active class
    expect(within(to).queryByRole('option', { name: 'The whole school' })).toBeNull();
    await user.selectOptions(to, 'class-1a');
    await user.type(within(dialog).getByLabelText('Title'), 'Sports day');
    await user.type(within(dialog).getByLabelText('Message'), 'Sports day is on Friday.');
    await user.click(within(dialog).getByRole('button', { name: 'Send to parents' }));

    expect(await screen.findByRole('heading', { name: 'Sports day' })).toBeInTheDocument();
    expect(screen.getByText('Sent to 2 parents', { selector: 'p' })).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST').body).toMatchObject({ class_id: 'class-1a', title: 'Sports day' });
  });
});
