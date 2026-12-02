// The starter activity library for learning pathways: English, one activity per
// reading skill and stage (1 build, 2 practise, 3 stretch). Written for Edulens and
// openly licensed (CC BY 4.0), so schools may copy and adapt them. They need little
// more than chalk, paper and bottle tops, for classrooms with few resources.
//
// Loaded once per database by ensureStarterActivities (npm run migrate, demo seed);
// after that the super admin owns them, and changes or archives are kept.

const PACK_KEY = 'literacy-activities-english-v1';
const SOURCE = 'Written for Edulens (starter activity library)';
const LICENCE = 'CC BY 4.0';

const id = (n) => `ac7a1000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const STARTER_ACTIVITIES = [
  // ---- First sounds (phonemic awareness) -------------------------------------------
  {
    activity_id: id(1),
    skill: 'initial_sound',
    stage: 1,
    grades: ['R', '1'],
    title: 'Sound detectives',
    summary: 'Learners hear and say the first sound of everyday words, starting with sounds that can be stretched.',
    minutes: 10,
    grouping: 'group',
    materials: 'Five or six classroom objects (a cup, a mat, a sock, a fan, a lid)',
    steps: [
      'Hold up an object and say its name slowly, stretching the first sound: “mmm-at”.',
      'Ask: “What sound does mat start with?” Learners answer together, then one at a time.',
      'Start with sounds you can stretch (m, s, f, l, n), then move to short sounds (t, p, d).',
      'Hide an object behind your back and give the first sound as a clue; learners guess which one it is.',
    ],
    home_tip: 'Play “I spy with my little eye something that starts with mmm…” using sounds, not letter names.',
  },
  {
    activity_id: id(2),
    skill: 'initial_sound',
    stage: 2,
    grades: ['R', '1'],
    title: 'Same sound, different sound',
    summary: 'Learners decide whether two spoken words start with the same sound.',
    minutes: 10,
    grouping: 'group',
    materials: 'None',
    steps: [
      'Say two words, for example “sun – sock”. Learners show thumbs up if they start with the same sound.',
      'Then say pairs that differ: “sun – map”. Learners say each first sound aloud to check.',
      'Use three words and ask which one starts differently: “bat – bus – cup”.',
      'Let a learner choose a pair for the group to judge.',
    ],
    home_tip: 'Say two words while walking or cooking and ask: “Do they start the same?”',
  },
  {
    activity_id: id(3),
    skill: 'initial_sound',
    stage: 3,
    grades: ['R', '1', '2'],
    title: 'Sound sorting race',
    summary: 'Learners sort picture cards or objects by first sound and name more words with each sound.',
    minutes: 15,
    grouping: 'pair',
    materials: 'Picture cards or drawings of 12 familiar things; two hoops or chalk circles',
    steps: [
      'Choose two first sounds, for example /s/ and /m/, and mark a circle for each.',
      'Pairs take turns to name a picture and put it in the right circle.',
      'When all are sorted, each pair adds one word of their own to each circle.',
      'Finish with a third sound to make it harder.',
    ],
    home_tip: 'Sort the washing or groceries by the first sound of each item.',
  },

  // ---- Letter sounds -------------------------------------------------------------
  {
    activity_id: id(4),
    skill: 'letter_sounds',
    stage: 1,
    grades: ['R', '1'],
    title: 'Sky writing with sounds',
    summary: 'Learners say a letter’s sound as they trace the letter in the air, on the floor and on paper.',
    minutes: 10,
    grouping: 'group',
    materials: 'Chalk or a board; two or three letters a session (start with s, a, t, p, i, n)',
    steps: [
      'Write one letter large and say its sound, not its name: “This says /s/.”',
      'Learners trace it in the air with a straight arm, saying the sound every time.',
      'They trace it on the floor or on a partner’s back, then write it on paper.',
      'Point to the letters learned so far in mixed order; learners say the sounds.',
    ],
    home_tip: 'Write a letter in sand, flour or on a steamy window together and say its sound.',
  },
  {
    activity_id: id(5),
    skill: 'letter_sounds',
    stage: 2,
    grades: ['1', '2'],
    title: 'Letter sound flash and swap',
    summary: 'Quick daily practice of letter sounds from cards, with learners checking each other.',
    minutes: 10,
    grouping: 'pair',
    materials: 'A set of letter cards per pair (paper squares are fine)',
    steps: [
      'Model: flip a card, say the sound within three seconds.',
      'In pairs, one learner flips, the other says the sound. Cards said correctly go in a “know” pile.',
      'Swap roles. Then practise the “not yet” pile together.',
      'Each day add two new letters and keep a few known ones.',
    ],
    home_tip: 'Point to letters on food packets or signs and ask for the sound each makes.',
  },
  {
    activity_id: id(6),
    skill: 'letter_sounds',
    stage: 3,
    grades: ['1', '2', '3'],
    title: 'Beat the clock: letter sounds',
    summary: 'Learners read a letter grid for one minute and try to beat their own score next time.',
    minutes: 10,
    grouping: 'pair',
    materials: 'A printed grid of 50 mixed letters; a phone or clock with seconds',
    steps: [
      'One learner reads the grid row by row for one minute; the partner points and counts.',
      'Record the number of correct sounds on a simple chart.',
      'Swap roles. Practise any letters that were missed.',
      'Repeat on another day and compare scores: learners compete with themselves, not each other.',
    ],
    home_tip: 'Time your child saying the sounds on a page of big letters, and celebrate when they beat their last try.',
  },

  // ---- Familiar words --------------------------------------------------------------
  {
    activity_id: id(7),
    skill: 'familiar_words',
    stage: 1,
    grades: ['1', '2'],
    title: 'Word of the day wall',
    summary: 'Learners meet two high-frequency words a day, see them, say them, spell them aloud and use them.',
    minutes: 10,
    grouping: 'class',
    materials: 'Word cards for common words (the, is, a, and, I, to, we, see, my, go)',
    steps: [
      'Show the word and read it. Learners repeat it twice.',
      'Spell it aloud together, clapping each letter, then read it again.',
      'Learners make a sentence with the word; write one on the board and underline the word.',
      'Put the card on the word wall and read the whole wall quickly at the end of the day.',
    ],
    home_tip: 'Stick two words from school on the fridge this week and read them together each morning.',
  },
  {
    activity_id: id(8),
    skill: 'familiar_words',
    stage: 2,
    grades: ['1', '2', '3'],
    title: 'Word hunt',
    summary: 'Learners find and read familiar words in a short text, then read the text with those words.',
    minutes: 15,
    grouping: 'group',
    materials: 'A short text (a big book page or a few sentences on the board); word cards',
    steps: [
      'Give each learner a word card. Read it together.',
      'Learners find their word in the text and point to it each time it appears.',
      'Read the text together; when a learner’s word comes up, they read it alone.',
      'Swap cards and repeat.',
    ],
    home_tip: 'Choose one small word like “the” and count how many times it appears on a page of any book or newspaper.',
  },
  {
    activity_id: id(9),
    skill: 'familiar_words',
    stage: 3,
    grades: ['2', '3'],
    title: 'Sentence builders',
    summary: 'Learners build and read sentences from familiar word cards, then write their own.',
    minutes: 15,
    grouping: 'pair',
    materials: 'Word cards including a few nouns and verbs; paper',
    steps: [
      'Pairs build a sentence with the cards, for example “I can see my dog.”',
      'They read it to another pair, who check that it makes sense.',
      'Each learner writes the sentence and draws a picture for it.',
      'Challenge: make the longest sentence that still makes sense.',
    ],
    home_tip: 'Write a short note to your child using words they know (“I see you. You are my star.”) and let them read it.',
  },

  // ---- Made-up words (decoding) ---------------------------------------------------
  {
    activity_id: id(10),
    skill: 'nonwords',
    stage: 1,
    grades: ['1', '2'],
    title: 'Blend it with your arm',
    summary: 'Learners sound out three-letter words by touching shoulder, elbow and wrist, then blend them.',
    minutes: 10,
    grouping: 'group',
    materials: 'A board with simple words (sat, pin, mop, cut, sip)',
    steps: [
      'Model: say /s/ touching your shoulder, /a/ your elbow, /t/ your wrist, then slide your hand down the arm saying “sat”.',
      'Learners copy with each word on the board.',
      'Mix in a made-up word (“mip”, “tob”) and explain: we can read words even if they aren’t real.',
      'Finish with learners reading three words alone.',
    ],
    home_tip: 'Say a word in sounds (“c-a-t”) and ask your child to put it together. Then swap.',
  },
  {
    activity_id: id(11),
    skill: 'nonwords',
    stage: 2,
    grades: ['1', '2', '3'],
    title: 'Real or alien?',
    summary: 'Learners decode words and sort them into real words and “alien” (made-up) words.',
    minutes: 15,
    grouping: 'pair',
    materials: 'Word cards, half real (pot, sun, hen) and half made-up (lom, deg, vup); two boxes',
    steps: [
      'Explain that aliens have strange names that we can still read using our sounds.',
      'Pairs take a card, sound it out, blend it, and decide: real word or alien word?',
      'They put it in the right box; the partner checks the reading.',
      'Learners make up one alien name and swap it with another pair to read.',
    ],
    home_tip: 'Make up silly names for toys (“Zom”, “Pib”) and write them down for your child to read.',
  },
  {
    activity_id: id(12),
    skill: 'nonwords',
    stage: 3,
    grades: ['2', '3'],
    title: 'Word ladders',
    summary: 'Learners change one sound at a time to make new words, reading each one.',
    minutes: 15,
    grouping: 'pair',
    materials: 'Letter cards or a small board per pair',
    steps: [
      'Start with a word such as “cat”. Change one letter: “cat → cot → dot → dog”.',
      'Learners read each new word aloud; made-up words count if they can read them.',
      'Pairs build a ladder of five words and read it to the group.',
      'Try four-letter words (stop → step → stem) for learners ready for more.',
    ],
    home_tip: 'Play a word ladder in the car or taxi: “mat… change the m to a c… cat!”',
  },

  // ---- Oral reading fluency --------------------------------------------------------
  {
    activity_id: id(13),
    skill: 'oral_reading',
    stage: 1,
    grades: ['1', '2'],
    title: 'Echo reading',
    summary: 'The teacher reads a sentence with expression and learners read it straight back, pointing to the words.',
    minutes: 10,
    grouping: 'group',
    materials: 'A short decodable text that each learner can see',
    steps: [
      'Read one sentence aloud with good expression while pointing to each word.',
      'Learners read the same sentence back, pointing to the words.',
      'Continue sentence by sentence through a short page.',
      'Finish by reading the page together, then let volunteers read a sentence alone.',
    ],
    home_tip: 'Read a line of any story aloud, then ask your child to read the same line after you.',
  },
  {
    activity_id: id(14),
    skill: 'oral_reading',
    stage: 2,
    grades: ['1', '2', '3'],
    title: 'Repeated paired reading',
    summary: 'Pairs read the same short passage three times, getting smoother each time.',
    minutes: 15,
    grouping: 'pair',
    materials: 'A short passage (50–100 words) at the learners’ level',
    steps: [
      'Pair a stronger reader with a learner who needs practice.',
      'The partner listens and helps with any word the reader is stuck on for more than three seconds.',
      'The reader reads the passage three times; after each read the partner says one thing that got better.',
      'Swap roles if both need the practice.',
    ],
    home_tip: 'Let your child read the same short page to you three nights in a row, and notice how it gets easier.',
  },
  {
    activity_id: id(15),
    skill: 'oral_reading',
    stage: 3,
    grades: ['2', '3'],
    title: 'Readers’ theatre',
    summary: 'Learners practise and perform a short script, reading with expression and pace.',
    minutes: 20,
    grouping: 'group',
    materials: 'A short script with three or four parts (write one from a familiar story)',
    steps: [
      'Give each learner a part and read the script through together.',
      'Learners practise their lines, focusing on reading smoothly and with feeling.',
      'Rehearse once as a group, then perform for the class.',
      'Ask the audience which line was read with the best expression.',
    ],
    home_tip: 'Read a story together where each of you reads a different character’s words, using funny voices.',
  },

  // ---- Reading comprehension ---------------------------------------------------------
  {
    activity_id: id(16),
    skill: 'reading_comprehension',
    stage: 1,
    grades: ['1', '2'],
    title: 'Picture it',
    summary: 'After reading each sentence, learners describe or draw what they picture, to check they understood.',
    minutes: 15,
    grouping: 'group',
    materials: 'A short text; paper and crayons',
    steps: [
      'Read one sentence together and stop.',
      'Ask: “What do you see in your head?” Learners describe it to a partner.',
      'After a few sentences, learners draw one part of the story.',
      'They show their picture and point to the sentence it matches.',
    ],
    home_tip: 'After a page, ask your child: “What picture do you see in your head?”',
  },
  {
    activity_id: id(17),
    skill: 'reading_comprehension',
    stage: 2,
    grades: ['1', '2', '3'],
    title: 'Who, where, what happened',
    summary: 'Learners answer three simple questions about a story they read, finding the answers in the text.',
    minutes: 15,
    grouping: 'group',
    materials: 'A short story; three cards labelled Who? Where? What happened?',
    steps: [
      'Read the story together.',
      'Hold up each card and ask the question. Learners answer and point to where the text tells them.',
      'Retell the story together using the three answers.',
      'Ask one “why” question to finish, for example “Why do you think she ran?”',
    ],
    home_tip: 'After reading or watching a story, ask: who was in it, where were they, and what happened?',
  },
  {
    activity_id: id(18),
    skill: 'reading_comprehension',
    stage: 3,
    grades: ['2', '3'],
    title: 'What will happen next?',
    summary: 'Learners predict, read on to check, and explain what in the text helped them.',
    minutes: 20,
    grouping: 'group',
    materials: 'A story with a clear turning point',
    steps: [
      'Read up to the turning point and stop.',
      'Learners predict what will happen next and say why.',
      'Read on to check. Were they right? What clue did the text give?',
      'Learners write or draw a different ending.',
    ],
    home_tip: 'Stop halfway through a story and ask: “What do you think will happen next? Why?”',
  },

  // ---- Listening comprehension ------------------------------------------------------
  {
    activity_id: id(19),
    skill: 'listening_comprehension',
    stage: 1,
    grades: ['R', '1'],
    title: 'Listen and do',
    summary: 'Learners follow spoken instructions of growing length, which builds listening and memory.',
    minutes: 10,
    grouping: 'class',
    materials: 'None',
    steps: [
      'Give a one-step instruction: “Touch your nose.”',
      'Move to two steps: “Stand up and clap twice.”',
      'Then three steps. Learners listen to the end before moving.',
      'Let a learner give the instruction to the class.',
    ],
    home_tip: 'Give your child two-step jobs (“Bring the cup and close the door”) and make it three when it’s easy.',
  },
  {
    activity_id: id(20),
    skill: 'listening_comprehension',
    stage: 2,
    grades: ['R', '1', '2'],
    title: 'Story retell with fingers',
    summary: 'Learners listen to a short story and retell it using five fingers: who, where, problem, events, end.',
    minutes: 15,
    grouping: 'group',
    materials: 'A short story to read aloud',
    steps: [
      'Read the story aloud once, with expression.',
      'Hold up one finger at a time: who, where, the problem, what happened, how it ended.',
      'Learners answer each one together, then retell the story to a partner using their fingers.',
      'Read it again so learners can check what they remembered.',
    ],
    home_tip: 'Tell a story from your own childhood and ask your child to tell it back to you.',
  },
  {
    activity_id: id(21),
    skill: 'listening_comprehension',
    stage: 3,
    grades: ['1', '2', '3'],
    title: 'Ask the author',
    summary: 'Learners listen to a story and ask and answer questions about why characters acted as they did.',
    minutes: 20,
    grouping: 'class',
    materials: 'A story with characters who make choices',
    steps: [
      'Read the story aloud.',
      'Learners think of one question they would ask a character (“Why did you…?”).',
      'Other learners answer as if they were the character, using what the story said.',
      'Finish by talking about what the story teaches us.',
    ],
    home_tip: 'After a story, ask your child why a character did something, and what they would have done.',
  },
];

/**
 * Loads the starter activities once. Later runs do nothing, so anything the super admin
 * changes or archives stays that way. Returns true if it loaded.
 */
export const ensureStarterActivities = async (client) => {
  const { rowCount } = await client.query(
    'INSERT INTO content_packs (pack_key) VALUES ($1) ON CONFLICT (pack_key) DO NOTHING',
    [PACK_KEY]
  );
  if (!rowCount) return false;
  for (const a of STARTER_ACTIVITIES) {
    await client.query(
      `INSERT INTO learning_activities
         (activity_id, language, skill, stage, grades, title, summary, minutes, grouping, materials, steps, home_tip, source, licence)
       VALUES ($1, 'English', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       ON CONFLICT DO NOTHING`,
      [a.activity_id, a.skill, a.stage, a.grades, a.title, a.summary, a.minutes, a.grouping, a.materials,
        JSON.stringify(a.steps), a.home_tip, SOURCE, LICENCE]
    );
  }
  return true;
};
