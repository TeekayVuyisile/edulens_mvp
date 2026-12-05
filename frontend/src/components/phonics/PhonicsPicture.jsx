import { INK, PICTURES } from './pictures';

/** One word's picture, with the word as its accessible name (pictures.jsx has the drawings). */
const PhonicsPicture = ({ name, title }) => (
  <svg className="el-phonics-picture" viewBox="0 0 80 80" role="img" aria-label={title || name}>
    <rect width="80" height="80" rx="18" fill="#EEF2FF" />
    {PICTURES[name] ?? (
      <text x="40" y="48" textAnchor="middle" fontSize="16" fontWeight="700" fill={INK} fontFamily="Arial, sans-serif">
        {title || name}
      </text>
    )}
  </svg>
);

export default PhonicsPicture;
