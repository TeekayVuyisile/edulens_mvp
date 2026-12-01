-- Teacher–parent messaging, class announcements and in-app notifications.
--
-- Conversations: one per learner and parent account. Separated parents each get
-- their own conversation, so neither reads the other's. On the school's side, the
-- learner's current teachers (class and support) take part, and school admins can
-- read every conversation at their school (child protection). Either side may start one.
--
-- Announcements: a teacher or school admin writes to the parents of one class, or
-- a school admin to the whole school (class_id NULL).
--
-- Notifications: one row per person to tell. They hold only a short title and a
-- link, never the message itself, because they may also go out by email.
--
-- Data classes (docs/conventions.md): message and announcement bodies are learner
-- records (school staff and the conversation's parent only); never sent to the AI.
-- Messages can't be edited or deleted by users; retention is handled with privacy (phase 4).
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS conversations (
    conversation_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    guardian_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    started_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (learner_id, guardian_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_school ON conversations (school_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_guardian ON conversations (guardian_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS messages (
    -- May be chosen by the device, so a resent message is stored once.
    message_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages (sender_id, created_at);

-- How far each person has read a conversation.
CREATE TABLE IF NOT EXISTS conversation_reads (
    conversation_id UUID NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    last_read_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS announcements (
    announcement_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(class_id) ON DELETE CASCADE,
    author_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    title VARCHAR(150) NOT NULL CHECK (char_length(title) >= 1),
    body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
    -- Parents it went to when it was sent.
    recipient_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_announcements_school ON announcements (school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_class ON announcements (class_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_author ON announcements (author_id, created_at);

CREATE TABLE IF NOT EXISTS announcement_reads (
    announcement_id UUID NOT NULL REFERENCES announcements(announcement_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    read_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    -- 'message' | 'announcement' for now (services/notifications.js lists them);
    -- later phases add their own kinds.
    kind VARCHAR(40) NOT NULL,
    title VARCHAR(200) NOT NULL,
    link VARCHAR(300),
    -- The conversation or announcement it is about.
    source_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications (user_id, source_id) WHERE read_at IS NULL;
