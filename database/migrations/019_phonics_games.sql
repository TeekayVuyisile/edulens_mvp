-- Phonics practice summaries (phase 15).
-- Data class: learner record. A row is how a game went (4 of 5), never which answers
-- were tapped. There is no name or note to clear; anonymising the learner leaves the
-- counts, the same way marks are kept. Rows leave with the learner (ON DELETE CASCADE).
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS phonics_sessions (
    session_id UUID PRIMARY KEY,
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    game VARCHAR(32) NOT NULL CHECK (game IN ('sound_match', 'first_sound', 'blend', 'word_builder')),
    played_on VARCHAR(8) NOT NULL CHECK (played_on IN ('home', 'class')),
    correct SMALLINT NOT NULL CHECK (correct >= 0),
    played SMALLINT NOT NULL CHECK (played >= 1 AND correct <= played),
    recorded_at TIMESTAMPTZ NOT NULL,
    author_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_phonics_sessions_learner ON phonics_sessions (learner_id, recorded_at DESC);
