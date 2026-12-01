-- Languages, the groundwork for literacy assessments, reading groups and
-- worksheets in the learner's language.
--
-- classes.language_of_teaching: the class's language of learning and teaching
--   (LoLT) in Foundation Phase. Reading assessments use passages in it.
-- learners.home_language: the language spoken at home. It explains results
--   (a learner taught in English with isiZulu at home) and suits messages to parents.
--
-- Both are optional: existing classes and learners stay valid until the school
-- fills them in. The allowed values match src/services/languages.js. Safe to re-run.

ALTER TABLE classes ADD COLUMN IF NOT EXISTS language_of_teaching VARCHAR(40);
ALTER TABLE learners ADD COLUMN IF NOT EXISTS home_language VARCHAR(40);

ALTER TABLE classes DROP CONSTRAINT IF EXISTS classes_language_of_teaching_check;
ALTER TABLE classes ADD CONSTRAINT classes_language_of_teaching_check CHECK (
  language_of_teaching IN (
    'English', 'Afrikaans', 'isiNdebele', 'isiXhosa', 'isiZulu', 'Sepedi', 'Sesotho',
    'Setswana', 'siSwati', 'Tshivenda', 'Xitsonga', 'South African Sign Language'
  )
);

ALTER TABLE learners DROP CONSTRAINT IF EXISTS learners_home_language_check;
ALTER TABLE learners ADD CONSTRAINT learners_home_language_check CHECK (
  home_language IN (
    'English', 'Afrikaans', 'isiNdebele', 'isiXhosa', 'isiZulu', 'Sepedi', 'Sesotho',
    'Setswana', 'siSwati', 'Tshivenda', 'Xitsonga', 'South African Sign Language', 'Other'
  )
);
