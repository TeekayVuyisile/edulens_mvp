# Messaging

Parents and the school write to each other in **conversations**: one per child and parent
account (separated parents each have their own). The child's current teachers take part,
and school admins can read and reply to every conversation at their school.
**Announcements** go from staff to the parents of a class or the whole school.

This page covers the rules for editing, deleting, replying and the ticks (the messaging
upgrade, M1–M3). The rest of messaging is described in the architecture notes and
`database/migrations/012_messaging.sql`.

## The rules

| | Who | When | What others see |
|---|---|---|---|
| **Edit** | The sender | Any time, while the conversation is open | The new text, marked *Edited*. **Earlier wordings are kept for school admins only**, as the school's safeguarding record. |
| **Delete** | The sender | **Only until the other side has seen it** | *This message was deleted*. The text, and any earlier wordings, are erased for good. |
| **Reply** | Anyone in the conversation | To any message that isn't deleted | The new message quotes the one it answers. If the original is edited later, the quote follows it; if it's deleted, the quote says so. |

**Why "the other side":** in each conversation the parent is on one side and the school
(the child's teachers and the school admins) on the other. A teacher reading another
teacher's message doesn't make it "seen".

## Ticks

Every message carries a `status`, shown to the sender:

| Status | Meaning |
|---|---|
| `sent` ✓ | Stored on the server. |
| `delivered` ✓✓ | The other side's app has received it: it connected, acknowledged the live message, or fetched messages or the unread count. |
| `seen` ✓✓ (blue) | **A parent's message:** any of the child's teachers or a school admin opened the conversation after it was sent. **A staff message:** the parent did. |

These are worked out from `conversation_reads` (seen) and `conversation_deliveries`
(delivered, migration 020), so they're never stored per message. Only conversations with
something new are written when someone's app checks in.

## API

| Endpoint | Does |
|---|---|
| `POST /api/messages/conversations/:id/messages { body, id?, reply_to_id? }` | Send, optionally as a reply (same conversation only; not to a deleted message) |
| `PATCH /api/messages/conversations/:id/messages/:messageId { body }` | Edit your own message (403 for someone else's; 400 if deleted or the conversation is closed; the same text changes nothing) |
| `DELETE /api/messages/conversations/:id/messages/:messageId` | Delete your own message while unseen (409 once seen; deleting twice is harmless) |
| `GET /api/messages/conversations/:id/messages/:messageId/history` | Earlier wordings (school admins only) |

Each message in a response has `body` (null once deleted), `deleted`, `edited_at`,
`reply_to` (`{ message_id, body, deleted, sender_id, sender_first_name, sender_last_name }`
or null) and `status`. Conversation rows have `last_message_deleted`, and deleted messages
don't count as unread.

**Privacy:** deleted messages appear as "(deleted)" in a learner's data export, and edited
ones carry `edited_at`. Edit history is removed with its conversation (for example when a
learner's records are anonymised).

## Real time (socket.io)

The API and live messaging share one HTTP server; socket.io listens on **`/api/socket.io`**
(`backend/src/services/realtime.js`, started in `server.js`).

- **Signing in:** the app connects with the same token as the API (`auth: { token }`). It
  goes through the same checks: deactivated accounts, suspended schools and tokens from
  before a password change are refused. Parents, teachers and school admins only.
- **Who receives what:** each person joins a private room (`user:<id>`). Events about a
  conversation go to everyone who can see it: the parent (while linked to the child), the
  child's current teachers and the school's admins. Nobody else is told, not even that it
  exists.

| Event (server → app) | Payload | When |
|---|---|---|
| `message:new` | `{ conversation_id, message }` | A message was sent (also to the sender's other devices) |
| `message:updated` | `{ conversation_id, message }` | Edited or deleted |
| `receipts` | `{ conversation_id }` | Ticks changed; an open conversation fetches the latest statuses |
| `typing` | `{ conversation_id, user_id, name, role, typing }` | Someone else is typing (or stopped) |
| `announcement:new` | `{ announcement_id }` | To the parents it was sent to |
| `unread` | `{}` | Your counts changed, e.g. you read a conversation on another device |

| Event (app → server) | Payload | |
|---|---|---|
| `delivered` | `{ conversation_id }` | This app received a message, so the sender sees ✓✓ |
| `typing` | `{ conversation_id, typing }` | At most once a second per conversation (the app sends it every 2.5 s while typing). Only for conversations the person can see. |

**No ping-pong:** receipts are sent only when ticks really change. Opening a conversation
with nothing new to read, or checking in with nothing new delivered, sends nothing. Two
open screens therefore never keep refreshing each other.

**Backup:** the app still polls, every 2 minutes while connected and every 30 seconds while
not (the conversation page every 15 s only while not connected). After a reconnect it
fetches anything missed. Free Render instances sleep after 15 minutes, so the connection
drops; socket.io reconnects with back-off (1–15 s) once the API is awake.

**Hosting:** Render web services support websockets, so no setting is needed. The socket's
CORS origin is `FRONTEND_URL`, the same as the API's. Locally the Vite proxy forwards
websockets (`ws: true`). There is one API instance. If it is ever scaled to several, add
the socket.io Redis adapter so rooms are shared.

## On screen

The conversation page (`pages/messages/Conversation.jsx`, thread in
`components/messages/MessageThread.jsx`):

- **Ticks** on your own messages: ✓ sent, ✓✓ delivered, blue ✓✓ seen. They're also announced
  to screen readers and shown on hover as "Seen by the school" or "Delivered to the parent".
  *Edited* sits next to the time.
- **Actions:** Reply, Copy text, Edit (yours, open conversation), Delete (yours; shown as
  "Delete (already seen)" and disabled once seen), Earlier versions (school admins, edited
  messages).
  - **On a phone:** press and hold a message to open a bottom sheet. Text selection and the
    phone's own long-press menu are turned off on bubbles (Copy text covers copying), and
    the "click" from lifting the finger is swallowed so it can't pick an action by itself.
    Moving the finger (scrolling) cancels the press.
  - **Swipe to reply (phones):** drag a message to the right; it follows the finger and a
    reply icon fills in once letting go will reply (56 px, with a short buzz where the phone
    supports it). Mostly up-and-down movement is left to scrolling (`touch-action: pan-y`),
    and deleted messages and closed conversations can't be swiped.
  - **The tip (phones):** touch screens have no visible actions button, so the first
    conversation opened on a device shows "Press and hold a message to reply, copy, edit or
    delete it. Or swipe a message right to reply." It goes after *Got it* or the first long
    press or swipe, and stays gone on that device (localStorage `edulens:message-tip-seen`).
  - **With a mouse:** a "⋯" button beside each message, shown on hover or keyboard focus.
  - **Screen readers:** the same button is always reachable.
- **Reply:** a bar above the message box ("Replying to Thandi Nkosi" and the first words).
  The sent message carries a quote; tapping the quote scrolls to the original and makes it
  flash. If the original isn't loaded yet, a note says to load earlier messages.
- **Edit:** the box fills with your text and the button says **Save**; Esc or the cross
  cancels. A deletion arriving live clears a reply or edit to that message.
- **Delete** asks first, then shows the placeholder.
- **Earlier versions** (school admins): a dialog lists each earlier wording with when it
  was replaced, then the current one.

## Phases

- **M1: data and API** (migration 020): this page.
- **M2: real time** (socket.io): see *Real time* above.
- **M3: screens**: see *On screen* above.
