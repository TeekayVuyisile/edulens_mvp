/*
 * Simple pictures drawn for the phonics games (80 × 80), one per word in the word list
 * (backend services/literacy/phonics.js). Each is recognisable at a glance and has only one
 * likely name, so a child can't be marked wrong for calling it something else.
 */

export const INK = '#1E1B4B';

const sunRays = [0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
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
));

// Drawings, not components: editing this file reloads the page instead of hot-swapping.
// eslint-disable-next-line react-refresh/only-export-components
export const PICTURES = {
  // ---- Short words (three sounds) ------------------------------------------------
  sun: (
    <>
      {sunRays}
      <circle cx="40" cy="40" r="14" fill="#FBBF24" />
    </>
  ),
  cat: (
    <>
      <circle cx="40" cy="46" r="16" fill="#FB923C" />
      <path d="M26 40 L30 22 L38 36" fill="#FB923C" />
      <path d="M54 40 L50 22 L42 36" fill="#FB923C" />
      <circle cx="34" cy="44" r="2" fill={INK} />
      <circle cx="46" cy="44" r="2" fill={INK} />
      <path d="M40 48 L37 52 L43 52 Z" fill="#FDE68A" />
    </>
  ),
  dog: (
    <>
      <ellipse cx="40" cy="48" rx="18" ry="14" fill="#92400E" />
      <ellipse cx="22" cy="36" rx="8" ry="12" fill="#92400E" />
      <ellipse cx="58" cy="36" rx="8" ry="12" fill="#92400E" />
      <circle cx="34" cy="46" r="2" fill="#FEF3C7" />
      <circle cx="46" cy="46" r="2" fill="#FEF3C7" />
      <ellipse cx="40" cy="52" rx="4" ry="3" fill={INK} />
    </>
  ),
  hat: (
    <>
      <ellipse cx="40" cy="52" rx="26" ry="8" fill="#4F46E5" />
      <rect x="26" y="28" width="28" height="24" rx="4" fill="#6366F1" />
      <rect x="26" y="46" width="28" height="6" fill="#FBBF24" />
    </>
  ),
  map: (
    <>
      <path d="M18 22 H62 V58 H18 Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
      <path d="M28 30 C36 28 40 40 48 36 C54 33 56 44 52 50" fill="none" stroke="#4F46E5" strokeWidth="3" strokeLinecap="round" />
      <circle cx="28" cy="30" r="3" fill="#DC2626" />
    </>
  ),
  pin: (
    <>
      <circle cx="40" cy="28" r="10" fill="#EF4444" />
      <path d="M40 38 L40 62" stroke="#9CA3AF" strokeWidth="3" strokeLinecap="round" />
      <circle cx="40" cy="26" r="3" fill="#FEE2E2" />
    </>
  ),
  bed: (
    <>
      <rect x="16" y="40" width="48" height="16" rx="4" fill="#818CF8" />
      <rect x="18" y="32" width="16" height="12" rx="4" fill="#FDE68A" />
      <rect x="14" y="54" width="6" height="10" fill="#4338CA" />
      <rect x="60" y="54" width="6" height="10" fill="#4338CA" />
    </>
  ),
  cup: (
    <>
      <path d="M24 28 H52 L48 58 H28 Z" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2" />
      <path d="M52 34 H60 A8 8 0 0 1 60 48 H52" fill="none" stroke="#4F46E5" strokeWidth="3" />
    </>
  ),
  bus: (
    <>
      <rect x="14" y="28" width="52" height="26" rx="6" fill="#FBBF24" />
      <rect x="20" y="34" width="12" height="8" fill="#E0F2FE" />
      <rect x="36" y="34" width="12" height="8" fill="#E0F2FE" />
      <circle cx="26" cy="56" r="5" fill={INK} />
      <circle cx="54" cy="56" r="5" fill={INK} />
    </>
  ),
  net: (
    <>
      <path d="M16 24 H64 L56 60 H24 Z" fill="none" stroke="#0F766E" strokeWidth="3" />
      <path d="M28 24 V60 M40 24 V60 M52 24 V60 M18 36 H62 M20 48 H60" stroke="#14B8A6" strokeWidth="2" />
    </>
  ),
  bag: (
    <>
      <path d="M30 30 C30 18 50 18 50 30" fill="none" stroke="#7C2D12" strokeWidth="4" strokeLinecap="round" />
      <rect x="18" y="30" width="44" height="34" rx="6" fill="#EA580C" />
      <rect x="18" y="40" width="44" height="5" fill="#C2410C" />
      <rect x="36" y="38" width="8" height="9" rx="2" fill="#FDE68A" />
    </>
  ),
  fan: (
    <>
      <rect x="37" y="44" width="6" height="16" fill="#64748B" />
      <rect x="26" y="60" width="28" height="6" rx="3" fill="#475569" />
      <circle cx="40" cy="32" r="20" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
      <path d="M40 32 C34 18 46 16 44 28 Z M40 32 C54 30 52 42 42 38 Z M40 32 C32 44 24 36 34 32 Z" fill="#38BDF8" />
      <circle cx="40" cy="32" r="3" fill="#0369A1" />
    </>
  ),
  jam: (
    <>
      <rect x="24" y="16" width="32" height="8" rx="2" fill="#F59E0B" />
      <path d="M24 26 H56 V58 Q56 64 50 64 H30 Q24 64 24 58 Z" fill="#DC2626" />
      <rect x="28" y="36" width="24" height="14" rx="2" fill="#FEF3C7" />
      <circle cx="40" cy="43" r="4" fill="#DC2626" />
    </>
  ),
  van: (
    <>
      <path d="M12 54 V30 Q12 24 18 24 H50 L64 38 Q68 40 68 46 V54 Z" fill="#14B8A6" />
      <path d="M50 28 L60 38 H50 Z" fill="#E0F2FE" />
      <rect x="18" y="30" width="26" height="10" rx="2" fill="#CCFBF1" />
      <circle cx="24" cy="56" r="6" fill={INK} />
      <circle cx="56" cy="56" r="6" fill={INK} />
    </>
  ),
  pan: (
    <>
      <circle cx="32" cy="42" r="20" fill="#334155" />
      <circle cx="32" cy="42" r="15" fill="#475569" />
      <rect x="50" y="38" width="24" height="8" rx="4" fill="#92400E" />
    </>
  ),
  cap: (
    <>
      <path d="M18 48 C18 28 54 24 56 48 Z" fill="#DC2626" />
      <path d="M50 46 H70 Q72 52 64 52 H48 Z" fill="#991B1B" />
      <circle cx="36" cy="30" r="3" fill="#991B1B" />
      <path d="M36 32 V48" stroke="#FCA5A5" strokeWidth="2" />
    </>
  ),
  pen: (
    <>
      <path d="M20 62 L54 20 L62 26 L28 68 Z" fill="#2563EB" />
      <path d="M20 62 L28 68 L16 72 Z" fill="#FDE68A" />
      <path d="M54 20 L62 26 L66 21 L58 15 Z" fill="#1E3A8A" />
    </>
  ),
  leg: (
    <>
      <path d="M34 12 H48 L46 54 H32 Z" fill="#D6A27A" />
      <path d="M30 52 H48 V62 H62 Q66 62 66 66 V68 H30 Z" fill="#2563EB" />
      <path d="M30 66 H66" stroke="#1E3A8A" strokeWidth="3" />
    </>
  ),
  web: (
    <>
      <g stroke="#64748B" strokeWidth="1.5" fill="none">
        <path d="M40 12 V68 M12 40 H68 M20 20 L60 60 M60 20 L20 60" />
        <path d="M40 22 L53 27 L58 40 L53 53 L40 58 L27 53 L22 40 L27 27 Z" />
        <path d="M40 31 L46 34 L49 40 L46 46 L40 49 L34 46 L31 40 L34 34 Z" />
      </g>
      <circle cx="53" cy="27" r="4" fill={INK} />
    </>
  ),
  ten: (
    <text x="40" y="54" textAnchor="middle" fontSize="40" fontWeight="800" fill="#7C3AED" fontFamily="Arial, sans-serif">
      10
    </text>
  ),
  pig: (
    <>
      <path d="M20 30 L24 16 L34 26 Z M60 30 L56 16 L46 26 Z" fill="#F472B6" />
      <circle cx="40" cy="42" r="22" fill="#F9A8D4" />
      <ellipse cx="40" cy="48" rx="10" ry="7" fill="#F472B6" />
      <circle cx="36" cy="48" r="2" fill="#9D174D" />
      <circle cx="44" cy="48" r="2" fill="#9D174D" />
      <circle cx="31" cy="36" r="2" fill={INK} />
      <circle cx="49" cy="36" r="2" fill={INK} />
    </>
  ),
  lid: (
    <>
      <path d="M12 52 Q40 22 68 52 Z" fill="#94A3B8" />
      <rect x="10" y="50" width="60" height="6" rx="3" fill="#64748B" />
      <rect x="34" y="28" width="12" height="8" rx="3" fill={INK} />
    </>
  ),
  bin: (
    <>
      <rect x="18" y="22" width="44" height="8" rx="3" fill="#15803D" />
      <rect x="34" y="16" width="12" height="6" rx="2" fill="#15803D" />
      <path d="M22 30 H58 L54 66 H26 Z" fill="#22C55E" />
      <path d="M32 36 V60 M40 36 V60 M48 36 V60" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  six: (
    <text x="40" y="56" textAnchor="middle" fontSize="46" fontWeight="800" fill="#DB2777" fontFamily="Arial, sans-serif">
      6
    </text>
  ),
  zip: (
    <>
      <rect x="26" y="10" width="28" height="60" rx="4" fill="#60A5FA" />
      <path d="M40 10 V48" stroke="#94A3B8" strokeWidth="6" strokeDasharray="2 2" />
      <path d="M36 48 L44 48 L46 58 H34 Z" fill="#475569" />
      <rect x="37" y="56" width="6" height="10" rx="3" fill="#475569" />
    </>
  ),
  lip: (
    <>
      <path d="M12 40 Q24 26 34 32 Q40 28 46 32 Q56 26 68 40 Q40 46 12 40 Z" fill="#E11D48" />
      <path d="M12 40 Q40 46 68 40 Q56 58 40 58 Q24 58 12 40 Z" fill="#F43F5E" />
    </>
  ),
  pot: (
    <>
      <rect x="16" y="28" width="48" height="6" rx="3" fill="#475569" />
      <path d="M20 34 H60 V58 Q60 64 54 64 H26 Q20 64 20 58 Z" fill="#64748B" />
      <rect x="8" y="38" width="12" height="5" rx="2.5" fill="#334155" />
      <rect x="60" y="38" width="12" height="5" rx="2.5" fill="#334155" />
      <path d="M32 20 Q34 14 32 10 M44 20 Q46 14 44 10" stroke="#CBD5E1" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  ),
  log: (
    <>
      <rect x="18" y="28" width="44" height="26" fill="#92400E" />
      <ellipse cx="18" cy="41" rx="8" ry="13" fill="#D97706" />
      <ellipse cx="18" cy="41" rx="4" ry="7" fill="none" stroke="#92400E" strokeWidth="2" />
      <ellipse cx="62" cy="41" rx="8" ry="13" fill="#78350F" />
      <path d="M28 34 H52 M30 46 H56" stroke="#78350F" strokeWidth="2" />
    </>
  ),
  box: (
    <>
      <path d="M16 30 L40 20 L64 30 L40 40 Z" fill="#FCD34D" />
      <path d="M16 30 V58 L40 68 V40 Z" fill="#D97706" />
      <path d="M64 30 V58 L40 68 V40 Z" fill="#B45309" />
      <path d="M28 25 L52 35" stroke="#B45309" strokeWidth="3" />
    </>
  ),
  fox: (
    <>
      <path d="M16 18 L28 30 L22 34 Z M64 18 L52 30 L58 34 Z" fill="#EA580C" />
      <path d="M16 18 L40 66 L64 18 L40 28 Z" fill="#F97316" />
      <path d="M24 34 L40 66 L56 34 L40 46 Z" fill="#FFF7ED" />
      <circle cx="32" cy="38" r="2.5" fill={INK} />
      <circle cx="48" cy="38" r="2.5" fill={INK} />
      <circle cx="40" cy="62" r="3" fill={INK} />
    </>
  ),
  mop: (
    <>
      <rect x="37" y="8" width="6" height="42" rx="3" fill="#A16207" />
      <path d="M24 50 H56 L60 70 H20 Z" fill="#E2E8F0" />
      <path d="M26 54 L24 70 M33 54 L32 70 M40 54 V70 M47 54 L48 70 M54 54 L56 70" stroke="#94A3B8" strokeWidth="2" />
      <rect x="30" y="46" width="20" height="6" rx="2" fill="#2563EB" />
    </>
  ),
  jug: (
    <>
      <path d="M26 22 H50 L56 16 L54 26 Q60 40 56 60 Q54 66 48 66 H30 Q24 66 22 60 Q18 40 26 22 Z" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2" />
      <path d="M22 32 Q10 34 12 46 Q14 54 22 52" fill="none" stroke="#0284C7" strokeWidth="4" />
      <path d="M22 46 Q38 42 56 46 V60 Q54 64 48 64 H30 Q24 64 23 60 Z" fill="#38BDF8" />
    </>
  ),
  rug: (
    <>
      <rect x="16" y="22" width="48" height="36" rx="3" fill="#7C3AED" />
      <rect x="22" y="28" width="36" height="24" rx="2" fill="#A78BFA" />
      <path d="M30 40 L40 32 L50 40 L40 48 Z" fill="#FBBF24" />
      <path d="M20 58 V66 M28 58 V66 M36 58 V66 M44 58 V66 M52 58 V66 M60 58 V66 M20 22 V14 M28 22 V14 M36 22 V14 M44 22 V14 M52 22 V14 M60 22 V14" stroke="#7C3AED" strokeWidth="2" />
    </>
  ),

  // ---- Long words (blends and digraphs) ---------------------------------------------
  frog: (
    <>
      <ellipse cx="40" cy="48" rx="24" ry="16" fill="#22C55E" />
      <circle cx="28" cy="30" r="9" fill="#22C55E" />
      <circle cx="52" cy="30" r="9" fill="#22C55E" />
      <circle cx="28" cy="30" r="5" fill="#FFFFFF" />
      <circle cx="52" cy="30" r="5" fill="#FFFFFF" />
      <circle cx="29" cy="30" r="2.5" fill={INK} />
      <circle cx="51" cy="30" r="2.5" fill={INK} />
      <path d="M28 50 Q40 58 52 50" fill="none" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  drum: (
    <>
      <ellipse cx="40" cy="34" rx="22" ry="7" fill="#FEF3C7" stroke="#B45309" strokeWidth="2" />
      <path d="M18 34 V56 Q40 66 62 56 V34 Q40 44 18 34 Z" fill="#DC2626" />
      <path d="M18 36 L30 58 L40 40 L50 58 L62 36" fill="none" stroke="#FDE68A" strokeWidth="2" />
      <path d="M30 26 L20 10 M50 26 L60 10" stroke="#92400E" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  crab: (
    <>
      <ellipse cx="40" cy="48" rx="18" ry="12" fill="#EF4444" />
      <path d="M22 44 Q12 36 16 26 M58 44 Q68 36 64 26" fill="none" stroke="#EF4444" strokeWidth="4" />
      <path d="M10 22 L16 26 L22 20 Q18 14 10 22 Z M70 22 L64 26 L58 20 Q62 14 70 22 Z" fill="#DC2626" />
      <path d="M24 54 L14 62 M26 58 L18 68 M56 54 L66 62 M54 58 L62 68" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
      <circle cx="34" cy="36" r="3" fill={INK} />
      <circle cx="46" cy="36" r="3" fill={INK} />
    </>
  ),
  flag: (
    <>
      <rect x="18" y="12" width="4" height="58" rx="2" fill="#64748B" />
      <path d="M22 14 H62 L54 26 L62 38 H22 Z" fill="#16A34A" />
      <circle cx="20" cy="12" r="4" fill="#FBBF24" />
    </>
  ),
  hand: (
    <>
      <rect x="22" y="22" width="8" height="26" rx="4" fill="#E0A97E" />
      <rect x="31" y="14" width="8" height="32" rx="4" fill="#E0A97E" />
      <rect x="40" y="14" width="8" height="32" rx="4" fill="#E0A97E" />
      <rect x="49" y="20" width="8" height="28" rx="4" fill="#E0A97E" />
      <path d="M22 40 H57 V56 Q57 68 44 68 H34 Q22 68 22 56 Z" fill="#E0A97E" />
      <path d="M22 50 L12 40 Q8 36 13 34 L22 40" fill="#E0A97E" />
    </>
  ),
  tent: (
    <>
      <path d="M8 64 L40 16 L72 64 Z" fill="#F97316" />
      <path d="M40 16 L56 64 H72 Z" fill="#C2410C" />
      <path d="M32 64 L40 40 L48 64 Z" fill="#7C2D12" />
      <path d="M8 64 H72" stroke="#65A30D" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  nest: (
    <>
      <ellipse cx="30" cy="42" rx="7" ry="9" fill="#BAE6FD" />
      <ellipse cx="40" cy="40" rx="7" ry="9" fill="#E0F2FE" />
      <ellipse cx="50" cy="42" rx="7" ry="9" fill="#BAE6FD" />
      <path d="M12 46 Q40 40 68 46 Q64 66 40 66 Q16 66 12 46 Z" fill="#A16207" />
      <path d="M16 50 Q40 46 64 50 M18 56 Q40 52 62 56 M24 62 Q40 58 56 62" stroke="#713F12" strokeWidth="2" fill="none" />
    </>
  ),
  lamp: (
    <>
      <path d="M26 16 H54 L62 40 H18 Z" fill="#FCD34D" />
      <path d="M26 40 Q40 50 54 40" fill="#FEF3C7" />
      <rect x="37" y="40" width="6" height="20" fill="#475569" />
      <rect x="24" y="60" width="32" height="7" rx="3" fill="#334155" />
    </>
  ),
  fish: (
    <>
      <path d="M14 40 Q30 18 52 32 L68 22 L64 40 L68 58 L52 48 Q30 62 14 40 Z" fill="#F97316" />
      <circle cx="26" cy="37" r="3" fill={INK} />
      <path d="M38 30 Q42 40 38 50" fill="none" stroke="#C2410C" strokeWidth="2" />
    </>
  ),
  ship: (
    <>
      <path d="M10 48 H70 L60 62 H20 Z" fill="#1D4ED8" />
      <rect x="26" y="34" width="28" height="14" fill="#FFFFFF" />
      <rect x="40" y="20" width="8" height="14" fill="#DC2626" />
      <circle cx="33" cy="41" r="2.5" fill="#60A5FA" />
      <circle cx="44" cy="41" r="2.5" fill="#60A5FA" />
      <path d="M6 68 Q16 64 26 68 T46 68 T66 68 T86 68" fill="none" stroke="#38BDF8" strokeWidth="3" />
    </>
  ),
  shell: (
    <>
      <path d="M40 64 L14 34 Q14 14 40 14 Q66 14 66 34 Z" fill="#FDBA74" />
      <path d="M40 64 L22 22 M40 64 L32 16 M40 64 V14 M40 64 L48 16 M40 64 L58 22" stroke="#EA580C" strokeWidth="2" />
      <path d="M32 64 H48 L44 70 H36 Z" fill="#FB923C" />
    </>
  ),
  duck: (
    <>
      <path d="M14 46 Q14 62 38 62 Q62 62 64 44 Q50 50 44 42 Z" fill="#FACC15" />
      <circle cx="30" cy="32" r="12" fill="#FACC15" />
      <path d="M18 32 L8 36 L18 38 Z" fill="#F97316" />
      <circle cx="27" cy="29" r="2.5" fill={INK} />
      <path d="M36 50 Q46 46 52 52" fill="none" stroke="#CA8A04" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  sock: (
    <>
      <path d="M30 10 H52 V44 L60 52 Q66 60 58 66 L44 68 Q30 68 28 56 Q26 50 30 44 Z" fill="#F43F5E" />
      <rect x="30" y="10" width="22" height="8" fill="#FECDD3" />
      <path d="M30 28 H52 M30 36 H52" stroke="#FECDD3" strokeWidth="3" />
    </>
  ),
  bell: (
    <>
      <path d="M40 14 Q24 14 24 36 V50 L16 58 H64 L56 50 V36 Q56 14 40 14 Z" fill="#FBBF24" />
      <circle cx="40" cy="12" r="4" fill="#D97706" />
      <circle cx="40" cy="62" r="5" fill="#D97706" />
      <path d="M30 28 Q31 22 36 20" fill="none" stroke="#FEF3C7" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  doll: (
    <>
      <circle cx="40" cy="24" r="12" fill="#F1C7A3" />
      <path d="M27 22 Q28 8 40 9 Q52 8 53 22 Q48 15 40 16 Q32 15 27 22 Z" fill="#7C2D12" />
      <circle cx="35" cy="24" r="2" fill={INK} />
      <circle cx="45" cy="24" r="2" fill={INK} />
      <path d="M36 29 Q40 32 44 29" fill="none" stroke="#BE185D" strokeWidth="2" strokeLinecap="round" />
      <path d="M40 36 L60 66 H20 Z" fill="#EC4899" />
      <path d="M34 66 V72 M46 66 V72" stroke="#F1C7A3" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
};

/** The names that have a picture (kept in step with the server's word list by a test). */
export const PICTURE_NAMES = Object.keys(PICTURES);
