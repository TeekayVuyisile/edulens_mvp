import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SCHOOL_ADMIN } from './utils';

// Messaging screens (M3): ticks, "Edited", replies, edit, delete, long press, earlier versions.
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

const at = (minutesAgo) => new Date(Date.now() - minutesAgo * 60000).toISOString();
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
  created_at: at(30),
  ...extra,
});

const SEEN = message('m-1', 'parent', 'Is homework due Friday?', { status: 'seen', created_at: at(40) });
const REPLY = message('m-2', 'teacher', 'Yes, on Friday.', {
  created_at: at(35),
  reply_to: { message_id: 'm-1', body: 'Is homework due Friday?', deleted: false, sender_id: 'u-parent', sender_first_name: 'Zanele', sender_last_name: 'Dlamini' },
});
const UNSEEN = message('m-3', 'parent', 'Thank you!', { status: 'delivered', created_at: at(5), edited_at: at(4) });

const open = (user, extra = {}, { canReply = true, messages = [SEEN, REPLY, UNSEEN] } = {}) => {
  tokenStore.set('token');
  const requests = mockApi({
    'GET /api/auth/profile': ok({ user }),
    'GET /api/messages/unread': ok({ conversations: 0, announcements: 0, notifications: 0 }),
    'GET /api/messages/conversations/c-1': ok({ conversation: CONVERSATION, messages, has_more: false, can_reply: canReply, closed_reason: canReply ? null : 'Amahle has left the school, so this conversation is closed' }),
    ...extra,
  });
  renderApp(`/${user.role === 'parent' ? 'parent' : 'school-admin'}/messages/c-1`);
  return requests;
};

// The message itself, not a reply quoting it (a quote comes later in the thread).
const bubble = (text) => screen.getAllByText(text)[0].closest('li');
const menuFor = async (user, text) => {
  await user.click(within(bubble(text)).getByRole('button', { name: /^Actions for/ }));
};

let scrolled;
beforeEach(() => {
  scrolled = [];
  Element.prototype.scrollIntoView = vi.fn(function scrollIntoView() {
    scrolled.push(this.id);
  });
});
afterEach(() => {
  delete Element.prototype.scrollIntoView;
});

describe('ticks and labels', () => {
  it('shows ✓ / ✓✓ / seen on your own messages only, and “Edited”', async () => {
    open(PARENT);
    expect(await screen.findByText('Thank you!')).toBeInTheDocument();
    expect(within(bubble('Is homework due Friday?')).getByText('Seen by the school')).toBeInTheDocument();
    expect(within(bubble('Thank you!')).getByText('Delivered to the school')).toBeInTheDocument();
    expect(within(bubble('Thank you!')).getByText('Edited')).toBeInTheDocument();
    expect(within(bubble('Yes, on Friday.')).queryByText(/Seen|Delivered|Sent/)).not.toBeInTheDocument();
  });
});

describe('replying', () => {
  it('quotes the message, sends the reply with it, and can be cancelled', async () => {
    const user = userEvent.setup();
    const requests = open(PARENT, {
      'POST /api/messages/conversations/c-1/messages': ({ body }) => ok({ message: message('m-4', 'parent', body.body) }, 'Message sent'),
    });
    await screen.findByText('Yes, on Friday.');

    await menuFor(user, 'Yes, on Friday.');
    await user.click(screen.getByRole('button', { name: 'Reply' }));
    expect(screen.getByText('Replying to Thandi Nkosi')).toBeInTheDocument();
    const box = screen.getByLabelText('Write a message');
    expect(box).toHaveFocus();
    await user.type(box, 'Thanks!');
    await user.click(screen.getByRole('button', { name: /^Send/ }));

    await waitFor(() => expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({ body: 'Thanks!', reply_to_id: 'm-2' }));
    expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();

    await menuFor(user, 'Yes, on Friday.');
    await user.click(screen.getByRole('button', { name: 'Reply' }));
    await user.click(screen.getByRole('button', { name: 'Cancel reply' }));
    expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();
  });

  it('tapping a quote jumps to the original and flashes it', async () => {
    const user = userEvent.setup();
    open(PARENT);
    await screen.findByText('Yes, on Friday.');
    await user.click(within(bubble('Yes, on Friday.')).getByRole('button', { name: /go to this message/ }));
    expect(scrolled).toContain('message-m-1');
    expect(document.getElementById('message-m-1')).toHaveClass('is-highlighted');
  });
});

describe('editing', () => {
  it('fills the box with your message and saves the change', async () => {
    const user = userEvent.setup();
    const requests = open(PARENT, {
      'PATCH /api/messages/conversations/c-1/messages/m-3': ({ body }) =>
        ok({ message: { ...UNSEEN, body: body.body, edited_at: new Date().toISOString() } }, 'Message edited'),
    });
    await screen.findByText('Thank you!');

    await menuFor(user, 'Thank you!');
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const box = screen.getByLabelText('Edit your message');
    expect(box).toHaveValue('Thank you!');
    expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled(); // nothing changed yet
    await user.clear(box);
    await user.type(box, 'Thank you so much!');
    await user.click(screen.getByRole('button', { name: /Save/ }));

    expect(await screen.findByText('Thank you so much!')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'PATCH').body).toEqual({ body: 'Thank you so much!' });
    expect(screen.getByLabelText('Write a message')).toHaveValue('');
  });

  it('only your own messages, and only while the conversation is open', async () => {
    const user = userEvent.setup();
    open(PARENT, {}, { canReply: false });
    await screen.findByText('Thank you!');
    await menuFor(user, 'Thank you!');
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reply' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy text' })).toBeInTheDocument();
  });
});

describe('deleting', () => {
  it('asks first, then shows the placeholder', async () => {
    const user = userEvent.setup();
    const requests = open(PARENT, {
      'DELETE /api/messages/conversations/c-1/messages/m-3': ok({ message: { ...UNSEEN, body: null, deleted: true } }, 'Message deleted'),
    });
    await screen.findByText('Thank you!');
    await menuFor(user, 'Thank you!');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete this message?' });
    expect(dialog).toHaveTextContent('until the school has seen it');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('This message was deleted')).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'DELETE')).toBe(true);
  });

  it('is unavailable once the message has been seen', async () => {
    const user = userEvent.setup();
    open(PARENT);
    await screen.findByText('Yes, on Friday.');
    await menuFor(user, 'Is homework due Friday?');
    expect(screen.getByRole('button', { name: 'Delete (already seen)' })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('on a phone', () => {
  it('a long press opens the actions as a sheet', async () => {
    const user = userEvent.setup();
    open(PARENT);
    await screen.findByText('Yes, on Friday.');
    const target = screen.getByText('Yes, on Friday.').closest('.el-thread__bubble');

    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.pointerDown(target, { pointerType: 'touch', clientX: 10, clientY: 10 });
    act(() => vi.advanceTimersByTime(500));
    vi.useRealTimers();

    const sheet = await screen.findByRole('dialog');
    // Lifting the finger "clicks" whatever is under it (now the sheet): that must not pick anything.
    fireEvent.pointerUp(target, { pointerType: 'touch' });
    fireEvent.click(within(sheet).getByRole('button', { name: /Reply/ }));
    expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Reply/ })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: /Reply/ }));
    expect(await screen.findByText('Replying to Thandi Nkosi')).toBeInTheDocument();
  });

  it('a press that moves (scrolling) does nothing', async () => {
    open(PARENT);
    await screen.findByText('Yes, on Friday.');
    const target = screen.getByText('Yes, on Friday.').closest('.el-thread__bubble');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.pointerDown(target, { pointerType: 'touch', clientX: 10, clientY: 10 });
    fireEvent.pointerMove(target, { pointerType: 'touch', clientX: 10, clientY: 60 });
    act(() => vi.advanceTimersByTime(600));
    vi.useRealTimers();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  const swipe = (target, dx, dy = 0) => {
    fireEvent.pointerDown(target, { pointerType: 'touch', clientX: 10, clientY: 10 });
    for (const step of [0.25, 0.5, 0.75, 1]) {
      fireEvent.pointerMove(target, { pointerType: 'touch', clientX: 10 + dx * step, clientY: 10 + dy * step });
    }
    fireEvent.pointerUp(target, { pointerType: 'touch' });
  };

  it('swiping a message to the right replies to it; a short or up-and-down swipe does not', async () => {
    open(PARENT);
    await screen.findByText('Yes, on Friday.');
    const target = screen.getByText('Yes, on Friday.').closest('.el-thread__bubble');

    swipe(target, 30);
    swipe(target, 20, 120); // scrolling
    expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();
    expect(target.style.transform).toBe('');

    swipe(target, 90);
    expect(await screen.findByText('Replying to Thandi Nkosi')).toBeInTheDocument();
    expect(target.style.transform).toBe('');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('a deleted message cannot be swiped', async () => {
    open(PARENT, {}, { messages: [SEEN, message('m-9', 'teacher', null, { deleted: true })] });
    const deleted = (await screen.findByText('This message was deleted')).closest('.el-thread__bubble');
    swipe(deleted, 90);
    expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();
  });
});

describe('the tip on touch screens', () => {
  const touchScreen = () => {
    const real = window.matchMedia;
    window.matchMedia = (query) => ({ ...real(query), matches: query === '(hover: none)' });
    return () => {
      window.matchMedia = real;
    };
  };

  it('explains the gestures once, until "Got it"', async () => {
    const restore = touchScreen();
    try {
      const user = userEvent.setup();
      localStorage.removeItem('edulens:message-tip-seen');
      open(PARENT);
      const tip = await screen.findByRole('note');
      expect(tip).toHaveTextContent('Press and hold a message to reply, copy, edit or delete it. Or swipe a message right to reply.');
      await user.click(within(tip).getByRole('button', { name: 'Got it' }));
      expect(screen.queryByRole('note')).not.toBeInTheDocument();
      cleanup();

      open(PARENT);
      await screen.findByText('Yes, on Friday.');
      expect(screen.queryByRole('note')).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it('goes away once a gesture has been used, and never shows with a mouse', async () => {
    const restore = touchScreen();
    try {
      localStorage.removeItem('edulens:message-tip-seen');
      open(PARENT);
      await screen.findByRole('note');
      fireEvent.pointerDown(screen.getByText('Yes, on Friday.').closest('.el-thread__bubble'), { pointerType: 'touch', clientX: 10, clientY: 10 });
      fireEvent.pointerMove(screen.getByText('Yes, on Friday.').closest('.el-thread__bubble'), { pointerType: 'touch', clientX: 100, clientY: 10 });
      fireEvent.pointerUp(screen.getByText('Yes, on Friday.').closest('.el-thread__bubble'), { pointerType: 'touch' });
      await waitFor(() => expect(screen.queryByRole('note')).not.toBeInTheDocument());
      expect(localStorage.getItem('edulens:message-tip-seen')).toBe('1');
      cleanup();
    } finally {
      restore();
    }

    localStorage.removeItem('edulens:message-tip-seen');
    open(PARENT);
    await screen.findByText('Yes, on Friday.');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });
});

describe('earlier versions (school admins)', () => {
  it('opens the history of an edited message', async () => {
    const user = userEvent.setup();
    open(SCHOOL_ADMIN, {
      'GET /api/messages/conversations/c-1/messages/m-3/history': ok({
        message: UNSEEN,
        versions: [{ body: 'Thanks', replaced_at: at(4) }],
      }),
    });
    await screen.findByText('Thank you!');
    await menuFor(user, 'Thank you!');
    await user.click(screen.getByRole('button', { name: 'Earlier versions' }));
    const dialog = await screen.findByRole('dialog', { name: 'Earlier versions' });
    expect(await within(dialog).findByText('Thanks')).toBeInTheDocument();
    expect(within(dialog).getByText('Thank you!')).toBeInTheDocument();
  });

  it('isn’t offered to parents or for messages never edited', async () => {
    const user = userEvent.setup();
    open(PARENT);
    await screen.findByText('Thank you!');
    await menuFor(user, 'Thank you!');
    expect(screen.queryByRole('button', { name: 'Earlier versions' })).not.toBeInTheDocument();
  });
});
