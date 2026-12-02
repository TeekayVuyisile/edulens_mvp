/** Simple pictures drawn for the phonics games. Each one is recognisable at a glance. */
const PhonicsPicture = ({ name, title }) => (
  <svg className="el-phonics-picture" viewBox="0 0 80 80" role="img" aria-label={title || name}>
    <rect width="80" height="80" rx="18" fill="#EEF2FF" />
    {name === 'sun' && (
      <>
        <circle cx="40" cy="40" r="14" fill="#FBBF24" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <line
            key={angle}
            x1="40"
            y1="40"
            x2={40 + Math.cos((angle * Math.PI) / 180) * 26}
            y2={40 + Math.sin((angle * Math.PI) / 180) * 26}
            stroke="#F59E0B"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
      </>
    )}
    {name === 'cat' && (
      <>
        <circle cx="40" cy="46" r="16" fill="#FB923C" />
        <path d="M26 40 L30 22 L38 36" fill="#FB923C" />
        <path d="M54 40 L50 22 L42 36" fill="#FB923C" />
        <circle cx="34" cy="44" r="2" fill="#1E1B4B" />
        <circle cx="46" cy="44" r="2" fill="#1E1B4B" />
        <path d="M40 48 L37 52 L43 52 Z" fill="#FDE68A" />
      </>
    )}
    {name === 'dog' && (
      <>
        <ellipse cx="40" cy="48" rx="18" ry="14" fill="#92400E" />
        <ellipse cx="22" cy="36" rx="8" ry="12" fill="#92400E" />
        <ellipse cx="58" cy="36" rx="8" ry="12" fill="#92400E" />
        <circle cx="34" cy="46" r="2" fill="#FEF3C7" />
        <circle cx="46" cy="46" r="2" fill="#FEF3C7" />
        <ellipse cx="40" cy="52" rx="4" ry="3" fill="#1E1B4B" />
      </>
    )}
    {name === 'hat' && (
      <>
        <ellipse cx="40" cy="52" rx="26" ry="8" fill="#4F46E5" />
        <rect x="26" y="28" width="28" height="24" rx="4" fill="#6366F1" />
        <rect x="26" y="46" width="28" height="6" fill="#FBBF24" />
      </>
    )}
    {name === 'map' && (
      <>
        <path d="M18 22 H62 V58 H18 Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
        <path d="M28 30 C36 28 40 40 48 36 C54 33 56 44 52 50" fill="none" stroke="#4F46E5" strokeWidth="3" strokeLinecap="round" />
        <circle cx="28" cy="30" r="3" fill="#DC2626" />
      </>
    )}
    {name === 'pin' && (
      <>
        <circle cx="40" cy="28" r="10" fill="#EF4444" />
        <path d="M40 38 L40 62" stroke="#9CA3AF" strokeWidth="3" strokeLinecap="round" />
        <circle cx="40" cy="26" r="3" fill="#FEE2E2" />
      </>
    )}
    {name === 'bed' && (
      <>
        <rect x="16" y="40" width="48" height="16" rx="4" fill="#818CF8" />
        <rect x="18" y="32" width="16" height="12" rx="4" fill="#FDE68A" />
        <rect x="14" y="54" width="6" height="10" fill="#4338CA" />
        <rect x="60" y="54" width="6" height="10" fill="#4338CA" />
      </>
    )}
    {name === 'cup' && (
      <>
        <path d="M24 28 H52 L48 58 H28 Z" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2" />
        <path d="M52 34 H60 A8 8 0 0 1 60 48 H52" fill="none" stroke="#4F46E5" strokeWidth="3" />
      </>
    )}
    {name === 'bus' && (
      <>
        <rect x="14" y="28" width="52" height="26" rx="6" fill="#FBBF24" />
        <rect x="20" y="34" width="12" height="8" fill="#E0F2FE" />
        <rect x="36" y="34" width="12" height="8" fill="#E0F2FE" />
        <circle cx="26" cy="56" r="5" fill="#1E1B4B" />
        <circle cx="54" cy="56" r="5" fill="#1E1B4B" />
      </>
    )}
    {name === 'net' && (
      <>
        <path d="M16 24 H64 L56 60 H24 Z" fill="none" stroke="#0F766E" strokeWidth="3" />
        <path d="M28 24 V60 M40 24 V60 M52 24 V60 M18 36 H62 M20 48 H60" stroke="#14B8A6" strokeWidth="2" />
      </>
    )}
  </svg>
);

export default PhonicsPicture;
