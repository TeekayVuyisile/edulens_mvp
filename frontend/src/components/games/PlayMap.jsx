import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LuAudioLines, LuBlocks, LuCombine, LuEar, LuGamepad2, LuLock } from 'react-icons/lu';
import { GAME_WORLDS, LEVELS } from '../../lib/phonics';
import { StarShape } from './Stars';
import Zizi from './Zizi';

const GAME_ICONS = { sound_match: LuEar, first_sound: LuAudioLines, blend: LuCombine, word_builder: LuBlocks };

// Stops zig-zag down the map: left, right, left, right (x in %, one row of 100 units each).
const ROW = 100;
const xAt = (i) => (i % 2 === 0 ? 27 : 73);
const yAt = (i) => i * ROW + ROW / 2;

/** A smooth path from stop to stop (an S-bend between each pair). */
const trail = (count) =>
  Array.from({ length: count }, (_, i) => i).reduce((d, i) => {
    if (i === 0) return `M ${xAt(0)} ${yAt(0)}`;
    const [x0, y0, x1, y1] = [xAt(i - 1), yAt(i - 1), xAt(i), yAt(i)];
    return `${d} C ${x0} ${y0 + ROW * 0.6}, ${x1} ${y1 - ROW * 0.6}, ${x1} ${y1}`;
  }, '');

/**
 * The play map: the games as islands along a winding path. `progress[game]` is
 * { level, stars, levels, open }: the level the child is up to (the island plays it), the
 * best stars at that level (0–3), the best per level, and the highest level that may be
 * opened. Small level buttons under each island open any open level. Zizi waits beside
 * `current`, the game to play next. The game just finished (`finished`) has its stars pop in.
 */
const PlayMap = ({ games, progress = {}, current, finished, hrefFor, suggested }) => {
  const d = trail(games.length);
  return (
    <div className="el-map" style={{ '--rows': games.length }}>
      <svg className="el-map__trail" viewBox={`0 0 100 ${games.length * ROW}`} preserveAspectRatio="none" aria-hidden="true">
        {/* The path is revealed from the top down. (pathLength can't be used: the stroke keeps
            its width while the map stretches, which breaks framer's dash maths.) */}
        <defs>
          <clipPath id="el-map-reveal">
            <motion.rect
              x="-20"
              y="-20"
              width="140"
              initial={{ height: 0 }}
              animate={{ height: games.length * ROW + 40 }}
              transition={{ duration: 1.1, ease: 'easeInOut' }}
            />
          </clipPath>
        </defs>
        <g clipPath="url(#el-map-reveal)">
          <path d={d} className="el-map__road" />
          <path d={d} className="el-map__dashes" />
        </g>
      </svg>

      <ol className="el-map__stops">
        {games.map((game, i) => {
          const Icon = GAME_ICONS[game.key] ?? LuGamepad2;
          const { level = 1, stars = 0, levels = {}, open = 1 } = progress[game.key] ?? {};
          const here = game.key === current;
          const justPlayed = finished?.game === game.key && (finished.level ?? 1) === level;
          const side = i % 2 === 0 ? 'left' : 'right';
          return (
            <li
              key={game.key}
              className={`el-map__stop el-map__stop--${side} el-world--${GAME_WORLDS[game.key] ?? 'sky'}${here ? ' is-here' : ''}`}
              style={{ left: `${xAt(i)}%`, top: `${(yAt(i) / (games.length * ROW)) * 100}%` }}
            >
              <motion.div
                className="el-map__pop"
                initial={{ scale: 0, y: 30 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 15, delay: 0.25 + i * 0.22 }}
              >
                <Link to={hrefFor(game.key, level)} className="el-map__island" style={{ animationDelay: `${i * 0.6}s` }}>
                  <span className="el-map__island-top" aria-hidden="true">
                    <Icon />
                  </span>
                  <span className="el-map__name">{game.name}</span>
                  <span className="visually-hidden">
                    , level {level}, {stars} of 3 stars{game.key === suggested ? ', suggested' : ''}
                  </span>
                </Link>
                <span className="el-map__stars" aria-hidden="true">
                  {[0, 1, 2].map((s) =>
                    s < stars ? (
                      <motion.span
                        key={s}
                        initial={justPlayed ? { scale: 0, rotate: -90 } : false}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 12, delay: 1.2 + s * 0.25 }}
                      >
                        <StarShape size={22} />
                      </motion.span>
                    ) : (
                      <StarShape key={s} size={22} earned={false} />
                    )
                  )}
                </span>
                <ul className="el-map__levels" aria-label={`${game.name} levels`}>
                  {LEVELS.map((l) => {
                    const won = levels[l] ?? 0;
                    const label = `Level ${l}${l > open ? ', locked' : `, ${won} of 3 stars`}`;
                    const cls = `el-map__level${l === level ? ' is-current' : ''}${won >= 2 ? ' is-done' : ''}`;
                    return (
                      <li key={l}>
                        {l > open ? (
                          <span className={`${cls} is-locked`} aria-label={label} role="img">
                            <LuLock aria-hidden="true" />
                          </span>
                        ) : (
                          <Link to={hrefFor(game.key, l)} className={cls} aria-label={`${game.name} ${label}`} aria-current={l === level ? 'step' : undefined}>
                            {l}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {game.key === suggested && <span className="el-map__tag">Suggested</span>}
              </motion.div>
              {here && (
                <motion.div
                  className="el-map__zizi"
                  layoutId="el-map-zizi"
                  initial={{ opacity: 0, y: -60 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.25 + games.length * 0.22 }}
                >
                  <span className="el-map__zizi-say" aria-hidden="true">
                    Play me!
                  </span>
                  <Zizi mood={finished ? 'celebrate' : 'idle'} size={58} />
                </motion.div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default PlayMap;
