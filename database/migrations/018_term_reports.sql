-- Term report comments (phase 12). Analytics and the PDF are worked out when
-- they are read. The only thing stored is the teacher's comment for one learner,
-- year and term.
--
-- The device may choose the comment's id, so sending the same one twice stores
-- it once (docs/conventions.md). A later edit may send the updated_at it started from.
--
-- Data class: learner record. It is included in the learner export and cleared
-- when the learner is anonymised.
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS term_report_comments (
    comment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(school_id) ON DELETE CASCADE,
    academic_year INTEGER NOT NULL,
    term SMALLINT NOT NULL CHECK (term BETWEEN 1 AND 4),
    comment TEXT,
    author_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (learner_id, academic_year, term)
);

CREATE INDEX IF NOT EXISTS idx_term_report_comments_school
    ON term_report_comments (school_id, academic_year, term);
