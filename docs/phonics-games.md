# Phonics games

Four short games for Grade R to Grade 3. A parent opens them for their own child. A teacher opens them for a learner in their class. The child taps. There is no learner login, and the child never types.

The games are sound match (hear a sound, tap the letter), first sound (tap the picture), blend it (tap the sounds, then the word) and word builder (tap letters into the word). Pictures are drawn for Edulens. The browser speaks the sounds. Isolated sounds are approximate, because a browser voice often adds a vowel.

## How a game plays (G1)

A game opens full screen, for parents and teachers alike, so one classroom tablet can be passed from child to child. A teacher's end screen has a *Next learner* button. The layout is `components/games/GameStage.jsx`, and the routes sit outside the app shell in `App.jsx`. Each game has its own colour world: sound match is sky, first sound is sun, blend it is mint and word builder is berry. A thick progress bar has one segment per turn. There is a way out and a switch for sound effects.

- The instruction is said aloud on the first turn and shown with an icon, so a child who can't read yet can play. The sound or word is said each turn (`speakAll`, `INSTRUCTIONS` in `lib/phonics.js`).
- Tiles are chunky "3D keys" (`GameTile`). They bounce in, squash when pressed and burst with sparkles when right. When wrong they wobble and step back, and the child tries again. After two misses the right tile glows. Nothing is ever taken away.
- A sheet springs up when a turn is won (`FeedbackSheet`): "Yes!" on the first try, "You found it!" after another go.
- Sound effects (pop, chime, soft boop, whoosh, fanfare) are made with the Web Audio API in `lib/gameSounds.js`, so there are no files. The switch is kept in localStorage `edulens:game-sound`. Speech always plays.
- Letters use Andika (SIL), with the single-storey a and g that beginning readers learn.
- The score is the number of turns won on the first try. It saves itself at the end, with no button to press (`GameEnd`).
- Every animation calms to a fade under "reduce motion". Every frame keeps all of opacity, x, y, scale and rotate (framer-motion otherwise sends left-out values back to `initial`).

## Zizi, stars and the celebration (G2)

- **Zizi** (`components/games/Zizi.jsx`) is an original meerkat drawn in SVG, with each part (head, ears, eyes, arms, tail) moving on its own. Zizi has five moods: *idle* (breathes, blinks, sways, now and then stands up tall), *listening* (ears perk and the head tilts while a sound plays), *cheer* (jumps with arms up), *encourage* (a gentle head shake and a paw) and *celebrate* (a dance at the end). `beat` replays a one-off mood.
- **Zizi's speech bubble** (`ZiziSays.jsx`, a live region) replaces the instruction line. It says the instruction, then "Not that one. Try again!", "Look for the one that glows!" or a cheer ("Woohoo!", "Yay!") that doesn't repeat what the sheet says.
- **Stars**: every turn won on the first try sends a star flying in an arc from the tile (or the word slots) to the star counter in the top bar (`Stars.jsx`: `StarCounter`, `FlyingStars`). Each landing plays a ping that rises in pitch. A star is counted once, even though framer reports the exit animation as well.
- **The end** (`GameEnd`): confetti falls once, Zizi pops out of a burrow and dances, and up to three big stars slam in one by one. `gameRating` in `lib/phonics.js` gives 3 stars for all first time, 2 for at least 60%, and always 1 for finishing. Under "reduce motion" there is no confetti and no flash.
- Nothing new is stored. Stars are worked out from the saved score.

## The play map and the star jar (G3)

- **Play map** (`components/games/PlayMap.jsx`) replaces the games list for parents and teachers. The four games are islands in their world colours along a winding path (revealed top-down with a clip; framer's `pathLength` doesn't work on a non-scaling stroke). Each island shows the best stars won on that game (0–3). Zizi waits beside the game to play next (`nextGame`: the suggested game from `?skill=`, else the first without 3 stars) with a "Play me!" bubble, and that island glows.
- **Star jar** (`StarJar.jsx`): the total is one star for every turn won first time, the same stars that fly to the counter in a game. Up to 35 are drawn in the jar and the number says the rest. Stickers unlock at 5, 15, 30, 50, 80, 120, 170 and 230 stars (`STICKER_STEPS`, `stickerProgress` in `lib/phonics.js`), with a meter and "N more stars for the … sticker".
- **Coming back from a game**: *Another game* passes `{ finished: { game, correct, played, queued } }` in the router state. The newest stars drop into the jar with a ping each, the number counts up, a sticker they unlock spins in with "New!", and the game's stars pop in on its island. The state is cleared at once, so a reload doesn't replay it. A score saved only on the device (`queued`) is added to the totals until it syncs.
- The app shell's page transition (`AnimatePresence initial={false}`) switches off first-render animations for everything inside it, so the map has an `AnimatePresence` of its own.
- **Where the stars come from**: `GET …/phonics` returns `stars: { total, games, best: { game: 1–3 } }`, worked out from `phonics_sessions` (`Phonics.stars`). Nothing new is stored. Parents count home games only, as for the practice list; teachers and school admins count all. The rating SQL matches `gameRating`.

## More words and three levels (G4)

- **Words**: 48, each with a drawing (`components/phonics/pictures.jsx`; a test checks every server word has one). 33 are `short` (three sounds, one letter each, every short vowel) and 15 are `long` (blends such as frog and flag, digraphs such as fish, ship, duck, bell). `letters` are the sounds a child hears, so "fish" is f-i-sh. Words whose picture has a more obvious name are left out (mug, fin, hen, rat, jet, bug, nut).
- **Levels** (`LEVEL_RULES` and `makeRounds` in `lib/phonics.js`):

  | Game | Level 1 | Level 2 | Level 3 |
  |---|---|---|---|
  | Sound match | starter sounds (s a t p i n m d), 3 choices | all letters, 4 choices | long words, including sh |
  | First sound | 3 pictures | 4 pictures | the **last** sound ("ends with") |
  | Blend it | 3 words | 4 look-alike words | long words |
  | Word builder | 1 spare tile | 3 spare tiles | long words, 2 spares |

- A picture turn always has exactly one right answer (wrong choices start, or end, with a different sound), wrong choices are shuffled every turn, and spare tiles never overlap the word's sounds.
- **Opening levels**: two stars or more passes a level (`UNLOCK_AT`). The island plays the level after the highest one passed (`unlockedLevel`), so a child a teacher started higher up carries on from there. Small 1·2·3 buttons under each island open any level a parent has reached (later ones show a padlock); teachers may open any level. The end screen says "Level N is open!" and offers it as the big button.
- **Saved**: `phonics_sessions.level` (migration 021, 1–3, default 1). `stars.levels` gives the best stars per game and level; the level is in the practice list and the data export.

A finished game saves a short score, such as 4 of 5. It does not save which answers were tapped. The parent sees games played at home. The teacher sees those and the games played in class. A learning pathway can suggest the game that matches the skill being practised.

The word list and the games stay on the phone so they can be played with no signal, and a finished score waits to sync. Signing out deletes that copy. The same 14-day limit as other offline classwork applies.

The English words live in `backend/src/services/literacy/phonics.js`. Sessions are `phonics_sessions` (migration 019).
