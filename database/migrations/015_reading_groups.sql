-- Reading groups: a class's learners grouped for guided reading, usually by reading
-- level (phase 9). A teacher can start from groups suggested from the literacy
-- profiles (services/literacy/groups.js) and change them freely. Later phases use the
-- groups: learning pathways (10) and worksheet sets per group (11).
--
-- A group belongs to one class, so it belongs to that class's academic year and is
-- read-only once the class is inactive. A learner is in at most one group per class.
-- Memberships are kept when a learner leaves the class, but only learners currently
-- in the class are shown.
--
-- The device may choose a group's id, so creating it twice stores it once
-- (docs/conventions.md). Updates may send the updated_at they started from.
--
-- Data classes (docs/conventions.md):
--   reading_groups           school content (name, focus, notes about the group, not a learner)
--   reading_group_members    learner record (which group a learner is in); in the learner's data export

CREATE TABLE IF NOT EXISTS reading_groups (
    group_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    name VARCHAR(60) NOT NULL,
    focus_skill VARCHAR(40)
        CHECK (focus_skill IS NULL OR focus_skill IN (
            'initial_sound', 'letter_sounds', 'familiar_words', 'nonwords',
            'oral_reading', 'reading_comprehension', 'listening_comprehension')),
    notes VARCHAR(500),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (class_id, name)
);

CREATE INDEX IF NOT EXISTS idx_reading_groups_class ON reading_groups (class_id, sort_order);

CREATE TABLE IF NOT EXISTS reading_group_members (
    group_id UUID NOT NULL REFERENCES reading_groups(group_id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (group_id, learner_id),
    UNIQUE (class_id, learner_id)
);

CREATE INDEX IF NOT EXISTS idx_reading_group_members_learner ON reading_group_members (learner_id);
