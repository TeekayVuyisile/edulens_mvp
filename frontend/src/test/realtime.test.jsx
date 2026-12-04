import { describe, it, expect } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { currentSocket } from './fakeSocket';
import { mockApi, renderApp } from './utils';

// Live messaging (M2): what the app does with events from the socket, and what it sends.
const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };
const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });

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
  unread_count: 0,
};

const message = (id, from, body, extra = {}) => ({
  message_id: id,
  conversation_id: 'c-1',
  sender_id: from === 'teacher' ? 'u-teacher' : 'u-parent',
  sender_first_name: from === 'teacher' ? 'Thandi' : 'Zanele',
  sender_last_name: from === 'teacher' ? 'Nkosi' : 'Dlamini',
  sender_role: from,
  body,
  deleted: false,
  edited_at: null,
  reply_to: null,
  status: 'sent',
  created_at: new Date().toISOString(),
  ...extra,
});

const FIRST = message('m-1', 'parent', 'How can I help her read?');

/** Signs in a parent with one open conversation; returns the recorded requests. */
const openConversation = (extra = {}) => {
  tokenStore.set('token');
  const requests = mockApi({
    'GET /api/auth/profile': ok({ user: PARENT }),
    'GET /api/messages/unread': ok({ conversations: 0, announcements: 0, notifications: 0 }),
    'GET /api/messages/conversations/c-1': ok({ conversation: CONVERSATION, messages: [FIRST], has_more: false, can_reply: true, closed_reason: null }),
    'POST /api/messages/conversations/c-1/read': ok(undefined, 'Marked as read'),
    ...extra,
  });
  renderApp('/parent/messages/c-1');
  return requests;
};

const socket = async () => {
  await waitFor(() => expect(currentSocket()).not.toBeNull());
  return currentSocket();
};
const live = (event, payload) => act(() => currentSocket().receive(event, payload));
const count = (requests, method, url) => requests.filter((r) => r.method === method && r.url === url).length;

describe('a conversation, live', () => {
  it('signs in with the API token and shows a new reply at once, marking it read and delivered', async () => {
    const requests = openConversation();
    expect(await screen.findByText('How can I help her read?')).toBeInTheDocument();
    const s = await socket();
    expect(s.auth).toEqual({ token: 'token' });
    act(() => s.serverConnect());

    live('message:new', { conversation_id: 'c-1', message: message('m-2', 'teacher', 'Read with her every evening.') });
    expect(await screen.findByText('Read with her every evening.')).toBeInTheDocument();
    await waitFor(() => expect(count(requests, 'POST', '/api/messages/conversations/c-1/read')).toBe(1));
    expect(s.sent).toContainEqual({ event: 'delivered', payload: { conversation_id: 'c-1' } });

    // A message in another conversation doesn't appear here.
    live('message:new', { conversation_id: 'c-2', message: message('m-9', 'teacher', 'Somewhere else') });
    expect(screen.queryByText('Somewhere else')).not.toBeInTheDocument();
  });

  it('replaces a message when it is edited or deleted', async () => {
    openConversation();
    expect(await screen.findByText('How can I help her read?')).toBeInTheDocument();
    await socket();

    live('message:updated', { conversation_id: 'c-1', message: { ...FIRST, body: 'How can I help her read at home?', edited_at: new Date().toISOString() } });
    expect(await screen.findByText('How can I help her read at home?')).toBeInTheDocument();
    expect(screen.queryByText('How can I help her read?')).not.toBeInTheDocument();

    live('message:updated', { conversation_id: 'c-1', message: { ...FIRST, body: null, deleted: true } });
    expect(await screen.findByText('This message was deleted')).toBeInTheDocument();
  });

  it('fetches the latest ticks when they change, and catches up after reconnecting', async () => {
    const requests = openConversation();
    expect(await screen.findByText('How can I help her read?')).toBeInTheDocument();
    const s = await socket();
    const url = '/api/messages/conversations/c-1';
    const before = count(requests, 'GET', url);

    live('receipts', { conversation_id: 'c-1' });
    await waitFor(() => expect(count(requests, 'GET', url)).toBe(before + 1));
    live('receipts', { conversation_id: 'c-2' }); // another conversation: nothing to do

    act(() => s.serverConnect());
    await waitFor(() => expect(count(requests, 'GET', url)).toBe(before + 2));
  });

  it('shows who is typing, and tells the others while you type', async () => {
    const user = userEvent.setup();
    openConversation();
    expect(await screen.findByText('How can I help her read?')).toBeInTheDocument();
    const s = await socket();
    act(() => s.serverConnect());

    live('typing', { conversation_id: 'c-1', user_id: 'u-teacher', name: 'Thandi Nkosi', role: 'teacher', typing: true });
    expect(await screen.findByText('Thandi Nkosi is typing…')).toBeInTheDocument();
    live('typing', { conversation_id: 'c-1', user_id: 'u-teacher', name: 'Thandi Nkosi', role: 'teacher', typing: false });
    await waitFor(() => expect(screen.queryByText(/is typing/)).not.toBeInTheDocument());

    // Their reply also clears "typing".
    live('typing', { conversation_id: 'c-1', user_id: 'u-teacher', name: 'Thandi Nkosi', role: 'teacher', typing: true });
    live('message:new', { conversation_id: 'c-1', message: message('m-3', 'teacher', 'Hello!') });
    await waitFor(() => expect(screen.queryByText(/is typing/)).not.toBeInTheDocument());

    const box = screen.getByLabelText('Write a message');
    await user.type(box, 'Thank you');
    expect(s.sent.filter((e) => e.event === 'typing')).toEqual([{ event: 'typing', payload: { conversation_id: 'c-1', typing: true } }]);
    await user.clear(box);
    expect(s.sent.filter((e) => e.event === 'typing').at(-1)).toEqual({ event: 'typing', payload: { conversation_id: 'c-1', typing: false } });
  });
});

describe('badges, live', () => {
  it('refresh the unread counts as soon as a message or announcement arrives', async () => {
    let unread = 0;
    tokenStore.set('token');
    mockApi({
      'GET /api/auth/profile': ok({ user: PARENT }),
      'GET /api/parent/children': ok({ children: [] }),
      'GET /api/parent/consents': ok({ children: [] }),
      'GET /api/messages/unread': () => ok({ conversations: unread, announcements: 0, notifications: unread }),
    });
    renderApp('/dashboard');
    const s = await socket();
    act(() => s.serverConnect());
    await screen.findByRole('navigation', { name: 'Primary' });

    unread = 1;
    live('message:new', { conversation_id: 'c-1', message: message('m-5', 'teacher', 'Hi') });
    expect((await screen.findAllByRole('link', { name: 'Messages, 1 unread' })).length).toBeGreaterThan(0);
    expect(s.sent).toContainEqual({ event: 'delivered', payload: { conversation_id: 'c-1' } });

    // Your own message from another device isn't "delivered" to yourself.
    s.sent.length = 0;
    live('message:new', { conversation_id: 'c-1', message: message('m-6', 'parent', 'From my tablet') });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(s.sent.filter((e) => e.event === 'delivered')).toEqual([]);
  });
});
