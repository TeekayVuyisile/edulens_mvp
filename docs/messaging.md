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
| `delivered` ✓✓ | The other side's app has received it: one of them fetched their messages or unread count. In M2 this also arrives instantly over the live connection. |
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

## Phases

- **M1: data and API** (migration 020): this page.
- **M2: real time.** socket.io: new messages, edits, deletions, ticks and unread counts
  arrive instantly, plus a "typing…" indicator. Polling stays as a backup.
- **M3: screens.** Ticks, *Edited*, reply quotes, and Reply / Edit / Delete on long-press
  (phones) or a menu (desktop).
