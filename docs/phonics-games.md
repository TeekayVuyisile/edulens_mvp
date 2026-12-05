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

Zizi the meerkat, stars and the celebration come in G2. The play map and the star jar come in G3.

A finished game saves a short score, such as 4 of 5. It does not save which answers were tapped. The parent sees games played at home. The teacher sees those and the games played in class. A learning pathway can suggest the game that matches the skill being practised.

The word list and the games stay on the phone so they can be played with no signal, and a finished score waits to sync. Signing out deletes that copy. The same 14-day limit as other offline classwork applies.

The English words live in `backend/src/services/literacy/phonics.js`. Sessions are `phonics_sessions` (migration 019).
