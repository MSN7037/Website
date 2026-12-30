import type { CellMorphology } from '../sim/types';

interface Props {
  morphology: CellMorphology;
  color: string;
  accentColor?: string;
  size?: number;
  className?: string;
}

export function SpeciesGlyph({
  morphology,
  color,
  accentColor = '#FFFFFF',
  size = 24,
  className = '',
}: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {morphology === 'bacillus' && (
        <g transform="rotate(-24 20 20)">
          <path d="M5 20 C 2 17, -1 23, 2 20" stroke={color} strokeWidth="1.4" opacity="0.65" />
          <path d="M7 20 C 3 23, 0 18, -2 21" stroke={color} strokeWidth="1.2" opacity="0.45" />
          <rect x="8" y="13" width="24" height="14" rx="7" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="2" />
          <ellipse cx="20" cy="20" rx="6" ry="3.2" fill={accentColor} fillOpacity="0.35" />
        </g>
      )}
      {morphology === 'coccus' && (
        <g>
          <circle cx="20" cy="20" r="11" fill={color} fillOpacity="0.24" stroke={color} strokeWidth="2" />
          <circle cx="20" cy="20" r="6.5" stroke={accentColor} strokeWidth="1.4" strokeDasharray="3 2" opacity="0.7" />
          <circle cx="17" cy="17" r="2.2" fill={accentColor} fillOpacity="0.55" />
        </g>
      )}
      {morphology === 'flagellate' && (
        <g transform="rotate(-18 20 20)">
          <path d="M10 20 C 6 14, 2 26, -1 19" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
          <ellipse cx="22" cy="20" rx="11" ry="6.2" fill={color} fillOpacity="0.24" stroke={color} strokeWidth="2" />
          <line x1="32" y1="20" x2="37" y2="20" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="24" cy="20" r="2.6" fill={accentColor} fillOpacity="0.45" />
        </g>
      )}
      {morphology === 'ciliate' && (
        <g transform="rotate(-25 20 20)">
          <ellipse cx="20" cy="20" rx="12.5" ry="7.8" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="2" />
          <ellipse cx="20" cy="20" rx="15" ry="10.2" stroke={color} strokeWidth="1" strokeDasharray="1.8 2.2" opacity="0.7" />
          <ellipse cx="18" cy="19.5" rx="4.2" ry="2.8" fill={accentColor} fillOpacity="0.45" />
          <circle cx="25" cy="21" r="1.8" stroke={accentColor} strokeWidth="1" />
        </g>
      )}
      {morphology === 'amoeba' && (
        <g>
          <path
            d="M20 7 C25 6, 30 11, 33 16 C35 20, 31 25, 29 29 C26 33, 21 31, 16 33 C11 35, 8 29, 7 24 C6 19, 10 17, 11 12 C12 8, 16 8, 20 7 Z"
            fill={color}
            fillOpacity="0.24"
            stroke={color}
            strokeWidth="2"
          />
          <circle cx="20" cy="20" r="4.2" fill={accentColor} fillOpacity="0.4" />
          <circle cx="25" cy="15" r="2" fill={color} fillOpacity="0.7" />
          <circle cx="15" cy="25" r="1.8" stroke={accentColor} strokeWidth="1" />
        </g>
      )}
      {morphology === 'tetrad' && (
        <g>
          <circle cx="15" cy="15" r="6" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.9" />
          <circle cx="25" cy="15" r="6" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.9" />
          <circle cx="15" cy="25" r="6" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.9" />
          <circle cx="25" cy="25" r="6" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.9" />
          <circle cx="20" cy="20" r="13.5" stroke={accentColor} strokeWidth="1" strokeDasharray="3 2" opacity="0.4" />
        </g>
      )}
      {morphology === 'spirillum' && (
        <g transform="rotate(-18 20 20)">
          <path
            d="M5 21 C 9 11, 15 29, 20 19 C 25 9, 31 29, 35 19"
            stroke={color}
            strokeWidth="4.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M5 21 C 9 11, 15 29, 20 19 C 25 9, 31 29, 35 19"
            stroke={accentColor}
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.55"
          />
        </g>
      )}
    </svg>
  );
}
