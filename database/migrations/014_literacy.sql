-- Literacy assessments (EGRA style): the forms teachers read from, the benchmarks
-- results are compared with, and the results themselves.
--
-- A form is one version of the test for a language and grade (for example
-- "English Grade 1, Form A"). It holds up to seven subtasks; a teacher picks which
-- ones to run each time. Forms are platform content, managed by the super admin.
-- Once published a form can't be changed, because results point at its items;
-- copy it to make a new version.
--
-- Subtasks (services/literacy/subtasks.js):
--   initial_sound            first sound of a spoken word        % correct
--   letter_sounds            letter grid, timed                  correct per minute
--   familiar_words           word grid, timed                    correct per minute
--   nonwords                 made-up words, timed                correct per minute
--   oral_reading             a passage read aloud, timed         words correct per minute
--   reading_comprehension    questions on that passage           % correct
--   listening_comprehension  a passage read to the learner       % correct
--
-- Benchmarks are per language, grade, subtask and term: at or above `on_track` is on
-- track; below `at_risk` needs urgent support. The values loaded at first are
-- provisional (is_provisional) until the client confirms real ones.
--
-- Results: one literacy_assessments row per sitting (a learner, a form, a moment),
-- with one literacy_subtask_results row per subtask run. The device may choose the
-- id, so a result sent twice is stored once (docs/conventions.md). Scores are
-- worked out by the server from the raw responses.
--
-- Data classes (docs/conventions.md):
--   literacy_forms, literacy_form_subtasks, literacy_benchmarks   school content
--   literacy_assessments, literacy_subtask_results                learner record
--     (notes are cleared when a learner is anonymised; scores stay, like marks)
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS literacy_forms (
    form_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    language VARCHAR(40) NOT NULL CHECK (
      language IN ('English', 'Afrikaans', 'isiNdebele', 'isiXhosa', 'isiZulu', 'Sepedi', 'Sesotho',
                   'Setswana', 'siSwati', 'Tshivenda', 'Xitsonga', 'South African Sign Language')
    ),
    grade_level VARCHAR(2) NOT NULL CHECK (grade_level IN ('R', '1', '2', '3')),
    title VARCHAR(120) NOT NULL CHECK (char_length(title) >= 1),
    status VARCHAR(12) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    -- Where the content comes from and under what licence, so nobody uses a passage they may not.
    source VARCHAR(255),
    licence VARCHAR(60),
    created_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMPTZ,
    UNIQUE (language, grade_level, title)
);

CREATE INDEX IF NOT EXISTS idx_literacy_forms_lookup ON literacy_forms (language, grade_level, status);

CREATE TABLE IF NOT EXISTS literacy_form_subtasks (
    form_id UUID NOT NULL REFERENCES literacy_forms(form_id) ON DELETE CASCADE,
    subtask VARCHAR(30) NOT NULL CHECK (
      subtask IN ('initial_sound', 'letter_sounds', 'familiar_words', 'nonwords',
                  'oral_reading', 'reading_comprehension', 'listening_comprehension')
    ),
    -- Timed subtasks only (usually 60 seconds).
    time_limit_seconds SMALLINT CHECK (time_limit_seconds BETWEEN 15 AND 300),
    -- What the teacher says to the learner.
    instructions TEXT CHECK (char_length(instructions) <= 2000),
    -- Letters or words (strings), or { word, sound } for initial_sound.
    items JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array'),
    -- oral_reading and listening_comprehension.
    passage TEXT CHECK (char_length(passage) <= 3000),
    -- { prompt, answer, after_word? } for the comprehension subtasks.
    questions JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(questions) = 'array'),
    PRIMARY KEY (form_id, subtask)
);

CREATE TABLE IF NOT EXISTS literacy_benchmarks (
    benchmark_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    language VARCHAR(40) NOT NULL,
    grade_level VARCHAR(2) NOT NULL CHECK (grade_level IN ('R', '1', '2', '3')),
    subtask VARCHAR(30) NOT NULL,
    term SMALLINT NOT NULL CHECK (term BETWEEN 1 AND 4),
    on_track NUMERIC(6, 2) NOT NULL CHECK (on_track >= 0),
    at_risk NUMERIC(6, 2) NOT NULL CHECK (at_risk >= 0),
    is_provisional BOOLEAN NOT NULL DEFAULT true,
    source VARCHAR(255),
    updated_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (at_risk <= on_track),
    UNIQUE (language, grade_level, subtask, term)
);

CREATE TABLE IF NOT EXISTS literacy_assessments (
    -- May be chosen by the device, so a result sent twice is stored once.
    literacy_assessment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    -- The class the learner was in at the time; its grade is the one benchmarks use.
    class_id UUID REFERENCES classes(class_id) ON DELETE SET NULL,
    grade_level VARCHAR(2) NOT NULL,
    form_id UUID NOT NULL REFERENCES literacy_forms(form_id) ON DELETE RESTRICT,
    language VARCHAR(40) NOT NULL,
    assessor_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    academic_year INTEGER NOT NULL,
    term SMALLINT NOT NULL CHECK (term BETWEEN 1 AND 4),
    notes TEXT CHECK (char_length(notes) <= 1000),
    -- When it happened on the device; created_at is when it reached the server.
    recorded_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_literacy_assessments_learner ON literacy_assessments (learner_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_literacy_assessments_class ON literacy_assessments (class_id, academic_year, term);
CREATE INDEX IF NOT EXISTS idx_literacy_assessments_school ON literacy_assessments (school_id, academic_year, term);
CREATE INDEX IF NOT EXISTS idx_literacy_assessments_form ON literacy_assessments (form_id);

CREATE TABLE IF NOT EXISTS literacy_subtask_results (
    literacy_assessment_id UUID NOT NULL REFERENCES literacy_assessments(literacy_assessment_id) ON DELETE CASCADE,
    subtask VARCHAR(30) NOT NULL,
    items_total SMALLINT NOT NULL CHECK (items_total >= 0),
    items_attempted SMALLINT NOT NULL CHECK (items_attempted BETWEEN 0 AND items_total),
    items_correct SMALLINT NOT NULL CHECK (items_correct BETWEEN 0 AND items_attempted),
    -- Timed subtasks: seconds the learner used (less than the limit if they finished early).
    seconds_used SMALLINT CHECK (seconds_used BETWEEN 1 AND 300),
    -- Stopped early because the first items were all wrong (the EGRA stop rule).
    discontinued BOOLEAN NOT NULL DEFAULT false,
    -- Per minute for timed subtasks, % correct for the others.
    score NUMERIC(6, 2) NOT NULL CHECK (score >= 0),
    -- The raw marks: { last_attempted, incorrect: [indexes] } or { answers: [...] }.
    responses JSONB NOT NULL,
    PRIMARY KEY (literacy_assessment_id, subtask)
);

-- Content packs loaded by `npm run migrate` (services/literacy/starterContent.js).
-- A pack loads once, so forms or benchmarks a super admin deletes stay deleted.
CREATE TABLE IF NOT EXISTS content_packs (
    pack_key VARCHAR(60) PRIMARY KEY,
    loaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
