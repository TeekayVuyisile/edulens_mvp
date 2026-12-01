-- Privacy and consent (POPIA).
--
-- 1. Each school names its Information Officer, whom parents contact to see,
--    correct or object to the use of their child's information.
-- 2. consents: what a parent agreed to for each child, kept as a history
--    (the latest row for a purpose is the current answer). Purposes:
--      data_processing  the school keeping and using the child's record in Edulens
--      messaging        messages and email notifications about the child
--      ai_materials     AI-made learning materials for the child's class (no child's data is sent to the AI)
--    method: 'parent_portal' (the parent answered in the app) or 'paper_form'
--    (school staff recorded a signed form).
-- 3. Retention: learners.left_at records when a learner left (set by a trigger,
--    whatever path changes academic_status). Records are anonymised once they
--    have been gone for the retention period (services/retention.js);
--    anonymised_at marks it. users.deactivated_at does the same for accounts,
--    so parent accounts left without children can be anonymised later too.
--
-- Data classes (docs/conventions.md): consents are learner records; the
-- Information Officer's details are school content. Safe to re-run.

ALTER TABLE schools
  ADD COLUMN IF NOT EXISTS information_officer_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS information_officer_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS information_officer_phone VARCHAR(50);

ALTER TABLE learners
  ADD COLUMN IF NOT EXISTS left_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS anonymised_at TIMESTAMPTZ;

-- Learners who have already left: the end of their last placement, else their last update.
UPDATE learners l
SET left_at = COALESCE(
  (SELECT MAX(h.completed_date)::timestamptz FROM learner_class_history h WHERE h.learner_id = l.learner_id),
  l.updated_at,
  CURRENT_TIMESTAMP)
WHERE l.academic_status NOT IN ('active', 'repeated') AND l.left_at IS NULL;

CREATE OR REPLACE FUNCTION learners_track_left_at() RETURNS trigger AS $$
BEGIN
  IF NEW.academic_status IN ('active', 'repeated') THEN
    NEW.left_at := NULL;
  ELSIF OLD.academic_status IN ('active', 'repeated') OR NEW.left_at IS NULL THEN
    NEW.left_at := CURRENT_TIMESTAMP;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_learners_left_at ON learners;
CREATE TRIGGER trg_learners_left_at
  BEFORE UPDATE OF academic_status ON learners
  FOR EACH ROW
  WHEN (OLD.academic_status IS DISTINCT FROM NEW.academic_status)
  EXECUTE FUNCTION learners_track_left_at();

CREATE INDEX IF NOT EXISTS idx_learners_left_at ON learners (school_id, left_at) WHERE anonymised_at IS NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;
UPDATE users SET deactivated_at = COALESCE(updated_at, CURRENT_TIMESTAMP) WHERE NOT is_active AND deactivated_at IS NULL;

CREATE OR REPLACE FUNCTION users_track_deactivated_at() RETURNS trigger AS $$
BEGIN
  NEW.deactivated_at := CASE WHEN NEW.is_active THEN NULL ELSE CURRENT_TIMESTAMP END;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_deactivated_at ON users;
CREATE TRIGGER trg_users_deactivated_at
  BEFORE UPDATE OF is_active ON users
  FOR EACH ROW
  WHEN (OLD.is_active IS DISTINCT FROM NEW.is_active)
  EXECUTE FUNCTION users_track_deactivated_at();

CREATE TABLE IF NOT EXISTS consents (
    consent_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    learner_id UUID NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
    purpose VARCHAR(30) NOT NULL CHECK (purpose IN ('data_processing', 'messaging', 'ai_materials')),
    granted BOOLEAN NOT NULL,
    -- The parent the answer is from (null for a paper form from a parent without an account).
    guardian_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    method VARCHAR(20) NOT NULL CHECK (method IN ('parent_portal', 'paper_form')),
    recorded_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
    notice_version VARCHAR(20) NOT NULL,
    note VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_consents_learner ON consents (learner_id, purpose, created_at DESC);
