import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LuVolume2, LuVolumeX, LuX } from 'react-icons/lu';
import { setSoundsOn, soundsOn } from '../../lib/gameSounds';
import GameProgress from './GameProgress';
import { FlyingStars, StarCounter } from './Stars';
import '@fontsource/andika/latin-700.css';
import '../../styles/games.css';

// Fixed sparkle spots (not random, so the page looks the same on every render).
const SPARKLES = [
  { x: 6, y: 18, size: 10, delay: 0 },
  { x: 88, y: 12, size: 14, delay: 1.2 },
  { x: 14, y: 72, size: 12, delay: 2.1 },
  { x: 92, y: 64, size: 9, delay: 0.6 },
  { x: 48, y: 8, size: 8, delay: 1.7 },
  { x: 72, y: 88, size: 11, delay: 2.6 },
  { x: 30, y: 92, size: 7, delay: 0.3 },
];

/**
 * The full-screen world a phonics game is played in: no sidebar or menus, just a way out,
 * how far along the child is, the stars collected so far (stars fly into it), and a switch
 * for the sound effects. Each game has its own
 * colours (`world`). Children are the play area; `footer` is the feedback sheet.
 */
const GameStage = ({ world, title, level, player, exitTo, step, total, results, stars, starsRef, flights = [], onLand, children, footer }) => {
  const [sounds, setSounds] = useState(soundsOn);
  const toggleSounds = () => {
    setSoundsOn(!sounds);
    setSounds(!sounds);
  };

  return (
    <div className={`el-game el-game--${world}`}>
      <div className="el-game__sky" aria-hidden="true">
        <span className="el-game__blob el-game__blob--a" />
        <span className="el-game__blob el-game__blob--b" />
        {SPARKLES.map((s) => (
          <svg
            key={`${s.x}-${s.y}`}
            className="el-game__sparkle"
            viewBox="0 0 24 24"
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
          >
            <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" fill="currentColor" />
          </svg>
        ))}
      </div>

      <header className="el-game__bar">
        <Link to={exitTo} className="el-game__round-btn" aria-label="Leave the game">
          <LuX aria-hidden="true" />
        </Link>
        <GameProgress step={step} total={total} results={results} />
        <StarCounter count={stars} ref={starsRef} />
        <button
          type="button"
          className="el-game__round-btn"
          onClick={toggleSounds}
          aria-pressed={sounds}
          aria-label="Sound effects"
          title={sounds ? 'Sound effects on' : 'Sound effects off'}
        >
          {sounds ? <LuVolume2 aria-hidden="true" /> : <LuVolumeX aria-hidden="true" />}
        </button>
      </header>

      <main className="el-game__main">
        <motion.div
          className="el-game__badge"
          initial={{ opacity: 0, y: -8, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        >
          <h1 className="el-game__title">
            {title}
            {level && (
              <>
                {' '}
                <span className="el-game__level">Level {level}</span>
              </>
            )}
          </h1>
          {player && <span className="el-game__player">{player}’s turn</span>}
        </motion.div>
        {children}
      </main>

      {footer}
      <FlyingStars flights={flights} onLand={onLand} />
    </div>
  );
};

export default GameStage;
