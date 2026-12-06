/**
 * The Edulens mark: an open book with a sun rising above it (reading, and seeing each
 * learner clearly), plus the optional wordmark in Fraunces. `inverted` is for dark
 * surfaces such as the navy sidebar: the mark stays the same, the wordmark turns white.
 */
const BrandMark = ({ size = 32, withWordmark = false, inverted = false, className = '' }) => (
  <span className={`el-brand ${inverted ? 'el-brand--inverted' : ''} ${className}`}>
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none" aria-hidden="true" focusable="false">
      <rect width="34" height="34" rx="10" fill="#2B4CB3" />
      <circle cx="17" cy="9" r="3.6" fill="#F5B83D" />
      <path d="M6.5 14.5c3.8-1.6 7.3-1.3 10.5 1v11c-3.2-2-6.7-2.3-10.5-.8z" fill="#fff" />
      <path d="M27.5 14.5c-3.8-1.6-7.3-1.3-10.5 1v11c3.2-2 6.7-2.3 10.5-.8z" fill="#fff" fillOpacity="0.82" />
    </svg>
    {withWordmark ? (
      <span className="el-brand__wordmark">
        Edulens<span className="visually-hidden"> LMS</span>
      </span>
    ) : (
      <span className="visually-hidden">Edulens LMS</span>
    )}
  </span>
);

export default BrandMark;
