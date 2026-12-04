-- Messaging upgrade (M1): edit, delete while unseen, reply to a message, and
-- "delivered" / "seen" ticks. (Phase 2 made messages permanent; this keeps a
-- safeguarding record in a different way.)
--
-- Edit: the sender may change a message at any time. It is marked edited
-- (messages.edited_at), and every earlier wording is kept in message_edits, which
-- only school admins can read. Nobody else sees what a message said before.
--
-- Delete: only while the other side hasn't seen it. The text is erased for good
-- (body NULL, its edit history removed) and both sides see "This message was deleted"
-- (messages.deleted_at), so a conversation never silently loses a line.
--
-- Reply: messages.reply_to_id points at an earlier message in the same conversation.
--
-- Ticks, for each message:
--   seen       the other side opened the conversation after it was sent (conversation_reads):
--              for a parent's message any teacher or school admin, for a staff message the parent
--   delivered  the other side's app fetched it (conversation_deliveries; real-time in M2)
--   sent       stored on the server
--
-- Data classes (docs/conventions.md): message_edits and conversation_deliveries are
-- learner records, like messages (in the data export; removed with the conversation).
-- Safe to re-run.

ALTER TABLE messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS reply_to_id UUID REFERENCES messages(message_id) ON DELETE SET NULL;

-- A deleted message has no text; any other has 1–2000 characters.
ALTER TABLE messages ALTER COLUMN body DROP NOT NULL;
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_body_check;
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_body_present;
ALTER TABLE messages ADD CONSTRAINT messages_body_present CHECK (
  (deleted_at IS NULL AND body IS NOT NULL AND char_length(body) BETWEEN 1 AND 2000)
  OR (deleted_at IS NOT NULL AND body IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_messages_reply_to ON messages (reply_to_id) WHERE reply_to_id IS NOT NULL;

-- Earlier wordings of edited messages (school admins only).
CREATE TABLE IF NOT EXISTS message_edits (
    edit_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    message_id UUID NOT NULL REFERENCES messages(message_id) ON DELETE CASCADE,
    previous_body TEXT NOT NULL,
    edited_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_message_edits_message ON message_edits (message_id, edited_at);

-- How far each person's app has received a conversation (the "delivered" tick).
CREATE TABLE IF NOT EXISTS conversation_deliveries (
    conversation_id UUID NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    last_delivered_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (conversation_id, user_id)
);
