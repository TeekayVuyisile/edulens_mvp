// Starter literacy content, loaded once by `npm run migrate` (and by the demo seed).
//
// Everything here was written for Edulens: the passages, questions and word lists are
// original, so schools may use, print and adapt them (CC BY 4.0). Word lists are common
// English words; the made-up words were checked against English and Afrikaans.
//
// The benchmarks are PROVISIONAL placeholders (is_provisional = true). They are modest
// starting points for South African classrooms, not published norms. Replace them with
// the DBE's reading benchmarks or values agreed with the teacher committee
// (docs/literacy.md explains how), using the super admin's Literacy page.

import { SUBTASKS, passageWords } from './subtasks.js';

export const PACK_KEY = 'literacy-english-starter-v1';

const SOURCE = 'Edulens starter content (original)';
const LICENCE = 'CC BY 4.0';
const BENCHMARK_SOURCE = 'Edulens provisional defaults (Dec 2026); replace with confirmed benchmarks';

/** The number of words up to and including the end of `phrase` (for reading comprehension). */
const after = (passage, phrase) => {
  const end = passage.indexOf(phrase);
  if (end === -1) throw new Error(`"${phrase}" isn't in the passage`);
  return passageWords(passage.slice(0, end + phrase.length)).length;
};

const words = (text) => text.trim().split(/\s+/);

const INSTRUCTIONS = {
  initial_sound:
    'Say: “I will say a word. Tell me the first sound you hear. In “man”, the first sound is /m/.” Say each word twice. Mark it correct only if the learner gives the sound, not the letter name.',
  letter_sounds:
    'Say: “Here are some letters. Tell me the sound each letter makes. Start here and go across.” Start the timer when the learner says the first sound. If they stop for 3 seconds, say the next one and mark the item wrong.',
  familiar_words:
    'Say: “Here are some words. Read as many as you can. Start here and go across.” Start the timer on the first word. If they stop for 3 seconds, point to the next word and mark the item wrong.',
  nonwords:
    'Say: “These are made-up words. Sound them out and read them as best you can.” Start the timer on the first word. A word is correct only if it is read as a whole word, not just sounded out.',
  oral_reading:
    'Say: “Here is a short story. Read it aloud as well as you can. Then I will ask you some questions.” Start the timer on the first word. Mark each word read wrongly or skipped.',
  reading_comprehension:
    'Take the story away. Ask only the questions about the part the learner read. Accept answers in the learner’s own words.',
  listening_comprehension:
    'Say: “I will read you a story. Listen carefully, then I will ask you some questions.” Read the story once, clearly. Accept answers in any language the learner uses.',
};

// ---- Grade 1 -------------------------------------------------------------------------

const LETTER_GRID = words(`
  t a S m e i R o d n
  e l h a T s u c i O
  n r E g a w t m s e
  o B d i y F l a e n
  s t p e N r o h k a
  i E t c u a D n s g
  f o x l e w a M t r
  H n e s i v o b A d
  e j r t L a y n p o
  u s G e k q i Z h e
`);

const G1_ORAL =
  'Sipho has a red ball. He kicks the ball to his dog. The dog runs fast and gets the ball. Sipho and the dog play in the sun all day. Then Mum calls them. It is time to eat. Sipho is happy.';

const G1_LISTENING =
  'Naledi has a little cat called Socks. One day Socks climbed up a tall tree and could not get down. Naledi called her big brother. He brought a ladder and carried Socks down. Naledi gave Socks some milk, and the cat fell asleep.';

const GRADE_1 = {
  form_id: 'e0a1f001-0000-4000-8000-000000000001',
  grade_level: '1',
  title: 'English Grade 1 · Form A',
  subtasks: {
    initial_sound: {
      items: [
        ['map', '/m/'], ['sun', '/s/'], ['dog', '/d/'], ['fish', '/f/'], ['ball', '/b/'],
        ['tap', '/t/'], ['leg', '/l/'], ['net', '/n/'], ['pot', '/p/'], ['rain', '/r/'],
      ].map(([word, sound]) => ({ word, sound })),
    },
    letter_sounds: { items: LETTER_GRID },
    familiar_words: {
      items: words(`
        the is and a to in it I can see
        we my he she go no up at on look
        you me cat dog sun big red run man sit
        hot bed top this was for they are come play
        here like with have said all down get ball mum
      `),
    },
    nonwords: {
      items: words(`
        tav mab lif sep dov kig fot reb bim nak
        pov jub wep hib vab lom gip zet mup sav
        tob fep nif rud kes pid lup gop bif dut
        jex wim yot haf vog nep rik sul mip deg
        fos keb lub tid bez gub nol pim rof sem
      `),
    },
    oral_reading: { passage: G1_ORAL },
    reading_comprehension: {
      questions: [
        { prompt: 'What colour is Sipho’s ball?', answer: 'Red', after_word: after(G1_ORAL, 'red ball.') },
        { prompt: 'Who does Sipho kick the ball to?', answer: 'His dog', after_word: after(G1_ORAL, 'to his dog.') },
        { prompt: 'What does the dog do?', answer: 'It runs fast and gets the ball', after_word: after(G1_ORAL, 'gets the ball.') },
        { prompt: 'Who calls Sipho and the dog?', answer: 'Mum', after_word: after(G1_ORAL, 'Mum calls them.') },
        { prompt: 'Why does Mum call them?', answer: 'It is time to eat', after_word: after(G1_ORAL, 'time to eat.') },
      ],
    },
    listening_comprehension: {
      passage: G1_LISTENING,
      questions: [
        { prompt: 'What is the cat called?', answer: 'Socks' },
        { prompt: 'Where did Socks climb?', answer: 'Up a tall tree' },
        { prompt: 'Who helped Naledi?', answer: 'Her big brother' },
        { prompt: 'How did he get Socks down?', answer: 'With a ladder / he carried Socks down' },
        { prompt: 'What did Naledi give Socks?', answer: 'Milk' },
      ],
    },
  },
};

// ---- Grade 2 -------------------------------------------------------------------------

const G2_ORAL =
  'Lerato wanted to plant a garden at school. Her teacher gave her four small seeds. Lerato dug a hole in the soil and put the seeds inside. Every morning she gave them water. After two weeks, green leaves came out of the ground. Soon there were red tomatoes on the plants. Lerato picked them and shared them with her class. Everyone said they were the best tomatoes they had ever eaten.';

const G2_LISTENING =
  'It was raining hard when the school bell rang. Ayanda had left her umbrella at home. Her friend Zinhle opened her big yellow umbrella and said, “Come, we can share.” The two girls walked home together, laughing as they jumped over the puddles.';

const GRADE_2 = {
  form_id: 'e0a1f001-0000-4000-8000-000000000002',
  grade_level: '2',
  title: 'English Grade 2 · Form A',
  subtasks: {
    letter_sounds: { items: LETTER_GRID },
    familiar_words: {
      items: words(`
        there where what when little house water friend school mother
        father would could some many make went came were want
        they said have from your very after again over under
        every their people other first about these know take find
        work open laugh round write small green white start think
      `),
    },
    nonwords: {
      items: words(`
        blim stup frob glet snup trin plok drem skig chun
        shap thim crob flen grop spet clim brud swib prav
        stob blen trub gled smot frim plag drel snab chig
        shom thab crem flod grek spob clat brin swen prid
        stum blig treb glon smip frap plim drob nump lisk
      `),
    },
    oral_reading: { passage: G2_ORAL },
    reading_comprehension: {
      questions: [
        { prompt: 'Where did Lerato want to plant a garden?', answer: 'At school', after_word: after(G2_ORAL, 'at school.') },
        { prompt: 'How many seeds did her teacher give her?', answer: 'Four', after_word: after(G2_ORAL, 'four small seeds.') },
        { prompt: 'What did Lerato do every morning?', answer: 'She watered the seeds', after_word: after(G2_ORAL, 'gave them water.') },
        { prompt: 'What came out of the ground after two weeks?', answer: 'Green leaves', after_word: after(G2_ORAL, 'out of the ground.') },
        { prompt: 'What did Lerato do with the tomatoes?', answer: 'She picked them and shared them with her class', after_word: after(G2_ORAL, 'with her class.') },
      ],
    },
    listening_comprehension: {
      passage: G2_LISTENING,
      questions: [
        { prompt: 'What was the weather like?', answer: 'It was raining hard' },
        { prompt: 'What had Ayanda left at home?', answer: 'Her umbrella' },
        { prompt: 'What colour was Zinhle’s umbrella?', answer: 'Yellow' },
        { prompt: 'Why did Zinhle share her umbrella?', answer: 'Ayanda had no umbrella / so Ayanda wouldn’t get wet' },
        { prompt: 'How did the girls feel walking home? How do you know?', answer: 'Happy; they were laughing and jumping over puddles' },
      ],
    },
  },
};

// ---- Grade 3 -------------------------------------------------------------------------

const G3_ORAL =
  'On Saturday, Thabo and his grandmother took a taxi to the market in town. Gogo wanted to buy vegetables, and Thabo wanted to see the man who fixes bicycles. The market was busy and loud. People were selling fruit, clothes, pots and shoes. Thabo held Gogo’s hand so that he would not get lost. They bought carrots, onions and a big pumpkin. On the way home, the bag was too heavy for Gogo, so Thabo carried it. Gogo smiled and said, “You are growing strong, my boy.” That night they cooked pumpkin soup together.';

const G3_LISTENING =
  'Every year the people of the village plant trees on Arbor Day. This year Mr Dlamini’s Grade 3 class planted ten small trees next to the school fence. The learners shared the jobs: some carried water, some dug holes, and some tied sticks next to the trees to keep them straight. By the end of the term all ten trees had new leaves. The class was proud, because the trees would give shade for many years.';

const GRADE_3 = {
  form_id: 'e0a1f001-0000-4000-8000-000000000003',
  grade_level: '3',
  title: 'English Grade 3 · Form A',
  subtasks: {
    familiar_words: {
      items: words(`
        because before always together another thought through around should different
        between important family morning children animals beautiful carry early enough
        everyone finally garden happened heard inside learn minute nothing outside
        pencil question quickly remember second shout special sometimes story suddenly
        teacher tomorrow village weather whole wonderful yesterday young travel answer
      `),
    },
    nonwords: {
      items: words(`
        bantip rulmet sopfin kelbat mistob lumpet tanbuk ferlim gondip hasbin
        jemtor kolvat lipmun morpen nubdal parfik rosmet sulbin tifkan vandop
        welgum yumbar zelkip bomlet dafrin felsop gimbat hulmet jaspin kenlot
        lorbik mesdun nifpal pelkut rimdas sanfop tolbek dunvip gaslor bekmun
        fosbil vintam modrel wulpak tegnid hobsel kirlam zundop rabsel pinvox
      `),
    },
    oral_reading: { passage: G3_ORAL },
    reading_comprehension: {
      questions: [
        { prompt: 'How did Thabo and Gogo get to the market?', answer: 'By taxi', after_word: after(G3_ORAL, 'market in town.') },
        { prompt: 'What did Gogo want to buy?', answer: 'Vegetables', after_word: after(G3_ORAL, 'to buy vegetables,') },
        { prompt: 'Why did Thabo hold Gogo’s hand?', answer: 'So that he would not get lost', after_word: after(G3_ORAL, 'not get lost.') },
        { prompt: 'Who carried the bag home? Why?', answer: 'Thabo, because it was too heavy for Gogo', after_word: after(G3_ORAL, 'Thabo carried it.') },
        { prompt: 'Why did Gogo say Thabo was growing strong?', answer: 'Because he carried the heavy bag', after_word: after(G3_ORAL, 'my boy.”') },
      ],
    },
    listening_comprehension: {
      passage: G3_LISTENING,
      questions: [
        { prompt: 'On which day do the people plant trees?', answer: 'Arbor Day' },
        { prompt: 'How many trees did the class plant?', answer: 'Ten' },
        { prompt: 'Name one job the learners did.', answer: 'Carried water, dug holes or tied sticks' },
        { prompt: 'Why did they tie sticks next to the trees?', answer: 'To keep them straight' },
        { prompt: 'Why was the class proud?', answer: 'The trees grew / will give shade for many years' },
      ],
    },
  },
};

export const STARTER_FORMS = [GRADE_1, GRADE_2, GRADE_3].map((form) => ({
  ...form,
  language: 'English',
  source: SOURCE,
  licence: LICENCE,
  subtasks: Object.entries(form.subtasks).map(([subtask, content]) => ({
    subtask,
    time_limit_seconds: ['grid', 'passage'].includes(SUBTASKS[subtask].kind) ? 60 : null,
    instructions: INSTRUCTIONS[subtask],
    items: content.items ?? [],
    passage: content.passage ?? null,
    questions: content.questions ?? [],
  })),
}));

// ---- Provisional benchmarks ---------------------------------------------------------
// [on track] per term 1–4. "At risk" is half of "on track" (rounded down).
// Per minute for timed subtasks, % correct for the others. null = no benchmark that term.

const PER_TERM = {
  1: {
    initial_sound: [60, 70, 80, 80],
    letter_sounds: [10, 20, 30, 40],
    familiar_words: [3, 10, 18, 25],
    nonwords: [2, 6, 10, 15],
    oral_reading: [null, 8, 15, 25],
    reading_comprehension: [null, 40, 50, 60],
    listening_comprehension: [60, 60, 60, 60],
  },
  2: {
    letter_sounds: [40, 45, 50, 50],
    familiar_words: [25, 32, 40, 45],
    nonwords: [15, 20, 25, 30],
    oral_reading: [25, 35, 42, 50],
    reading_comprehension: [60, 60, 70, 70],
    listening_comprehension: [70, 70, 70, 70],
  },
  3: {
    familiar_words: [45, 50, 55, 60],
    nonwords: [30, 33, 36, 40],
    oral_reading: [50, 58, 65, 70],
    reading_comprehension: [70, 70, 80, 80],
    listening_comprehension: [80, 80, 80, 80],
  },
};

export const STARTER_BENCHMARKS = Object.entries(PER_TERM).flatMap(([grade, subtasks]) =>
  Object.entries(subtasks).flatMap(([subtask, values]) =>
    values.flatMap((onTrack, i) =>
      onTrack === null
        ? []
        : [{ language: 'English', grade_level: grade, subtask, term: i + 1, on_track: onTrack, at_risk: Math.floor(onTrack / 2) }]
    )
  )
);

/**
 * Loads the starter forms (published) and benchmarks once. Later runs do nothing, so
 * anything a super admin changes or deletes stays that way. Returns true if it loaded.
 */
export const ensureStarterContent = async (client) => {
  const { rowCount } = await client.query(
    'INSERT INTO content_packs (pack_key) VALUES ($1) ON CONFLICT (pack_key) DO NOTHING',
    [PACK_KEY]
  );
  if (!rowCount) return false;

  for (const form of STARTER_FORMS) {
    const { rowCount: added } = await client.query(
      `INSERT INTO literacy_forms (form_id, language, grade_level, title, status, source, licence, published_at)
       VALUES ($1, $2, $3, $4, 'published', $5, $6, CURRENT_TIMESTAMP)
       ON CONFLICT DO NOTHING`,
      [form.form_id, form.language, form.grade_level, form.title, form.source, form.licence]
    );
    if (!added) continue;
    for (const s of form.subtasks) {
      await client.query(
        `INSERT INTO literacy_form_subtasks (form_id, subtask, time_limit_seconds, instructions, items, passage, questions)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [form.form_id, s.subtask, s.time_limit_seconds, s.instructions, JSON.stringify(s.items), s.passage, JSON.stringify(s.questions)]
      );
    }
  }

  for (const b of STARTER_BENCHMARKS) {
    await client.query(
      `INSERT INTO literacy_benchmarks (language, grade_level, subtask, term, on_track, at_risk, is_provisional, source)
       VALUES ($1, $2, $3, $4, $5, $6, true, $7)
       ON CONFLICT (language, grade_level, subtask, term) DO NOTHING`,
      [b.language, b.grade_level, b.subtask, b.term, b.on_track, b.at_risk, BENCHMARK_SOURCE]
    );
  }
  return true;
};
