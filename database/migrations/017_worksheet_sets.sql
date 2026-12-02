-- Worksheet sets (phase 11): one concept taught at three levels (support, core,
-- extend), each level a worksheet in the school library. A reading group is
-- assigned the level closest to its learners, and several groups may share a level.
--
-- A teacher can also record a learner completing a worksheet on a class device.
-- Learners still have no accounts: the teacher is signed in, the child taps.
--
-- The device may choose a set's id and an attempt's id, so sending the same one
-- twice stores it once (docs/conventions.md). Updating a set may send the
-- updated_at it started from.
--
-- Data classes (docs/conventions.md):
--   worksheet_sets, worksheet_library.set_id / level     school content (may be sent to the AI
--                                                        as a concept, grade and language only)
--   worksheet_set_groups                                 school content (which group uses which level)
--   worksheet_attempts                                   learner record (the child's answers and mark;
--                                                        in the data export; answers are cleared when
--                                                        the learner is anonymised, the mark stays)
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS worksheet_sets (
    set_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id UUID UNIQUE REFERENCES worksheet_requests(request_id) ON DELETE SET NULL,
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    concept VARCHAR(200) NOT NULL,
    skill VARCHAR(40)
        CHECK (skill IS NULL OR skill IN (
            'initial_sound', 'letter_sounds', 'familiar_words', 'nonwords',
            'oral_reading', 'reading_comprehension', 'listening_comprehension')),
    grade_level VARCHAR(10) NOT NULL,
    language VARCHAR(30) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_worksheet_sets_school ON worksheet_sets (school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_worksheet_sets_class ON worksheet_sets (class_id);

ALTER TABLE worksheet_library
    ADD COLUMN IF NOT EXISTS set_id UUID REFERENCES worksheet_sets(set_id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS level VARCHAR(20);

ALTER TABLE worksheet_library DROP CONSTRAINT IF EXISTS worksheet_library_level_check;
ALTER TABLE worksheet_library
    ADD CONSTRAINT worksheet_library_level_check
    CHECK (level IS NULL OR level IN ('support', 'core', 'extend'));

CREATE INDEX IF NOT EXISTS idx_worksheet_library_set ON worksheet_library (set_id);

-- One row per group in a set. A group has one level in that set; a level can
-- be shared by several groups.
CREATE TABLE IF NOT EXISTS worksheet_set_groups (
    set_id UUID NOT NULL REFERENCES worksheet_sets(set_id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES reading_groups(group_id) ON DELETE CASCADE,
    level VARCHAR(20) NOT NULL CHECK (level IN ('support', 'core', 'extend')),
    PRIMARY KEY (set_id, group_id)
);

CREATE INDEX IF NOT EXISTS idx_worksheet_set_groups_group ON worksheet_set_groups (group_id);

CREATE TABLE IF NOT EXISTS worksheet_attempts (
    attempt_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    worksheet_id UUID NOT NULL REFERENCES worksheet_library(worksheet_id) ON DELETE CASCADE,
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    answers JSONB NOT NULL,
    marks_obtained INTEGER NOT NULL,
    total_marks INTEGER NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_worksheet_attempts_learner ON worksheet_attempts (learner_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_worksheet_attempts_worksheet ON worksheet_attempts (worksheet_id, recorded_at DESC);
