-- Learning pathways (phase 10): an activity library, and for each learner an ordered
-- list of activities aimed at the reading skills they find hardest.
--
-- Activities are platform content, like literacy forms: the super admin manages them
-- and teachers use them. Each one practises one reading skill (the same keys as the
-- literacy subtasks) at a stage:
--   1 build      first steps, for learners who need urgent support
--   2 practise   practice, for learners who need support
--   3 stretch    for learners on track
-- Archived activities aren't suggested any more but stay on the pathways that use them.
-- An activity used on a pathway can't be deleted (archive it instead).
--
-- A pathway belongs to one learner in one class (so one school year). It is planned
-- from the learner's literacy profile (services/literacy/pathways.js), remembers the
-- newest assessment it was planned from, and can be re-planned after a newer one:
-- finished steps stay, the rest are replaced. One open pathway per learner and class.
--
-- The device may choose a pathway's id, so starting it twice stores it once
-- (docs/conventions.md).
--
-- Data classes (docs/conventions.md):
--   learning_activities                         school content (may be sent to the AI in later phases)
--   learning_pathways, learning_pathway_steps   learner record (in the data export; step notes
--                                               are cleared when a learner is anonymised)
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS learning_activities (
    activity_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    language VARCHAR(40) NOT NULL CHECK (
      language IN ('English', 'Afrikaans', 'isiNdebele', 'isiXhosa', 'isiZulu', 'Sepedi', 'Sesotho',
                   'Setswana', 'siSwati', 'Tshivenda', 'Xitsonga', 'South African Sign Language')
    ),
    skill VARCHAR(30) NOT NULL CHECK (
      skill IN ('initial_sound', 'letter_sounds', 'familiar_words', 'nonwords',
                'oral_reading', 'reading_comprehension', 'listening_comprehension')
    ),
    stage SMALLINT NOT NULL CHECK (stage BETWEEN 1 AND 3),
    -- The grades it suits, e.g. {R,1}.
    grades VARCHAR(2)[] NOT NULL CHECK (cardinality(grades) >= 1 AND grades <@ ARRAY['R', '1', '2', '3']::varchar[]),
    title VARCHAR(120) NOT NULL CHECK (char_length(title) >= 1),
    summary VARCHAR(300) NOT NULL,
    minutes SMALLINT NOT NULL CHECK (minutes BETWEEN 1 AND 60),
    grouping VARCHAR(12) NOT NULL CHECK (grouping IN ('group', 'pair', 'individual', 'class')),
    materials VARCHAR(500),
    -- What the teacher does, in order: an array of strings.
    steps JSONB NOT NULL CHECK (jsonb_typeof(steps) = 'array' AND jsonb_array_length(steps) BETWEEN 1 AND 12),
    -- A short idea parents can try at home (shown on the parent portal), optional.
    home_tip VARCHAR(400),
    status VARCHAR(12) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    source VARCHAR(255),
    licence VARCHAR(60),
    created_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (language, title)
);

CREATE INDEX IF NOT EXISTS idx_learning_activities_lookup ON learning_activities (language, skill, stage, status);

CREATE TABLE IF NOT EXISTS learning_pathways (
    pathway_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
    status VARCHAR(12) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    -- The newest reading assessment it was planned from.
    based_on_assessment_id UUID REFERENCES literacy_assessments(literacy_assessment_id) ON DELETE SET NULL,
    planned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMPTZ
);

-- One open pathway per learner and class.
CREATE UNIQUE INDEX IF NOT EXISTS idx_learning_pathways_open
    ON learning_pathways (learner_id, class_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_learning_pathways_class ON learning_pathways (class_id, status);

CREATE TABLE IF NOT EXISTS learning_pathway_steps (
    step_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pathway_id UUID NOT NULL REFERENCES learning_pathways(pathway_id) ON DELETE CASCADE,
    position SMALLINT NOT NULL,
    activity_id UUID NOT NULL REFERENCES learning_activities(activity_id) ON DELETE RESTRICT,
    skill VARCHAR(30) NOT NULL,
    -- Why it was chosen: urgent, needs_support, stretch, or added by the teacher.
    reason VARCHAR(16) NOT NULL CHECK (reason IN ('urgent', 'needs_support', 'stretch', 'teacher')),
    status VARCHAR(10) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'done', 'skipped')),
    note VARCHAR(500),
    completed_at TIMESTAMPTZ,
    completed_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    UNIQUE (pathway_id, activity_id)
);

CREATE INDEX IF NOT EXISTS idx_learning_pathway_steps_order ON learning_pathway_steps (pathway_id, position);
