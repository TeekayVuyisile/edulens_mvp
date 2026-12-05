-- Phonics games G4: each game has three levels (more words, more choices, then longer
-- words and harder sounds). A finished game remembers which level was played, so the
-- play map can show the stars won per level and open the next level. A level is a
-- number from 1 to 3; games saved before this migration were level 1.

ALTER TABLE phonics_sessions
    ADD COLUMN IF NOT EXISTS level SMALLINT NOT NULL DEFAULT 1
        CHECK (level BETWEEN 1 AND 3);
