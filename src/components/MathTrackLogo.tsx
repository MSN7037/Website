import React, { useId } from 'react';

interface MathTrackLogoProps {
  size?: number;
  className?: string;
}

export const MathTrackLogo: React.FC<MathTrackLogoProps> = ({
  size = 32,
  className = '',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const lightBgId = `mt-bg-light-${safeId}`;
  const darkBgId = `mt-bg-dark-${safeId}`;
  const curveDarkId = `mt-curve-dark-${safeId}`;
  const sheenId = `mt-sheen-${safeId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-200 ${className}`}
      aria-hidden="true"
    >
      <defs>
        {/* Light mode: vibrant Royal Indigo -> Cobalt Depth */}
        <linearGradient id={lightBgId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="52%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>

        {/* Dark mode: Obsidian Indigo jewel surface that lifts off dark UI */}
        <linearGradient id={darkBgId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="55%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>

        {/* Dark mode electric sky -> white trajectory */}
        <linearGradient id={curveDarkId} x1="11" y1="28" x2="29" y2="11" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#A5B4FC" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>

        {/* Subtle glass corner sheen */}
        <linearGradient id={sheenId} x1="4" y1="4" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Light mode container */}
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        fill={`url(#${lightBgId})`}
        stroke="#4338CA"
        strokeWidth="1"
        className="dark:hidden"
      />

      {/* Dark mode luminous bordered container */}
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        fill={`url(#${darkBgId})`}
        stroke="#818CF8"
        strokeOpacity="0.65"
        strokeWidth="1.25"
        className="hidden dark:block"
      />

      {/* Corner bevel highlight */}
      <path
        d="M11 2.2H29C33.8 2.2 37.8 6.2 37.8 11V16C30 11 14 9 2.2 14V11C2.2 6.2 6.2 2.2 11 2.2Z"
        fill={`url(#${sheenId})`}
      />

      {/* Precision coordinate crosshairs & ticks */}
      <path
        d="M9.5 29.5H30.5M10.5 9.5V30.5"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M16.5 28.2V29.8M22.5 28.2V29.8M9.8 23.5H11.4M9.8 17.5H11.4"
        stroke="white"
        strokeOpacity="0.32"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Area fill beneath mathematical curve */}
      <path
        d="M12 26.5C15.2 26 16.8 21.8 19.6 18.8C22.4 15.8 25.4 15.4 28.5 11.5V27.5H12V26.5Z"
        fill="#38BDF8"
        fillOpacity="0.18"
        className="dark:fill-opacity-25"
      />

      {/* Light mode trajectory curve */}
      <path
        d="M12 26.5C15.2 26 16.8 21.8 19.6 18.8C22.4 15.8 25.4 15.4 28.5 11.5"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="dark:hidden"
      />

      {/* Dark mode luminous cyan-white trajectory curve */}
      <path
        d="M12 26.5C15.2 26 16.8 21.8 19.6 18.8C22.4 15.8 25.4 15.4 28.5 11.5"
        stroke={`url(#${curveDarkId})`}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="hidden dark:block"
      />

      {/* Inflection point marker */}
      <circle
        cx="19.6"
        cy="18.8"
        r="2"
        fill="#38BDF8"
        stroke="#FFFFFF"
        strokeWidth="1"
      />

      {/* Catchy Amber-Gold Summit Spark / Target Vertex */}
      <circle
        cx="28.5"
        cy="11.5"
        r="4.2"
        fill="#FBBF24"
        fillOpacity="0.28"
      />
      <circle
        cx="28.5"
        cy="11.5"
        r="2.4"
        fill="#FBBF24"
        stroke="#FFFFFF"
        strokeWidth="1.1"
      />
    </svg>
  );
};
