import type { CharacterClassId } from '../types/domain';

export function GuildShieldLogo({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M32 4 L56 15 V35 C56 49 32 60 32 60 C32 60 8 49 8 35 V15 Z"
        fill="#d9a441"
        stroke="#f5e6c5"
        strokeWidth="2.5"
      />
      <path
        d="M32 11 L49 19 V34 C49 44.5 32 52.5 32 52.5 C32 52.5 15 44.5 15 34 V19 Z"
        fill="#162436"
      />
      <path
        d="M23 23 H41 M23 32 H37 M23 41 H41 M24 23 V41"
        stroke="#f4eee1"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="44" cy="18" r="3" fill="#f5e6c5" />
    </svg>
  );
}

export function ClassEmblem({
  classId,
  size = 56,
}: {
  classId: CharacterClassId;
  size?: number;
}) {
  const palette: Record<CharacterClassId, { bg: string; fg: string; ring: string }> = {
    scholar: { bg: '#1d6478', fg: '#f4eee1', ring: '#d9a441' },
    orator: { bg: '#9e3232', fg: '#f4eee1', ring: '#f2c464' },
    explorer: { bg: '#2e6b52', fg: '#f4eee1', ring: '#d9a441' },
    chronicler: { bg: '#5e3d78', fg: '#f4eee1', ring: '#e6c57a' },
  };
  const c = palette[classId];

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="32" cy="32" r="29" fill={c.bg} stroke={c.ring} strokeWidth="3.5" />
      <circle cx="32" cy="32" r="23" stroke={c.ring} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 3" />
      {classId === 'scholar' && (
        <path
          d="M18 22 C24 20 29 22 32 25 C35 22 40 20 46 22 V42 C40 40 35 42 32 45 C29 42 24 40 18 42 Z M32 25 V45"
          stroke={c.fg}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {classId === 'orator' && (
        <path
          d="M32 16 A6 6 0 0 1 38 22 V32 A6 6 0 0 1 26 32 V22 A6 6 0 0 1 32 16 Z M21 31 C21 37 26 42 32 42 C38 42 43 37 43 31 M32 42 V48 M26 48 H38"
          stroke={c.fg}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {classId === 'explorer' && (
        <g stroke={c.fg} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="32" r="15" />
          <polygon points="39,25 34,34 25,39 30,30" fill={c.ring} stroke={c.fg} strokeWidth="1.8" />
        </g>
      )}
      {classId === 'chronicler' && (
        <path
          d="M44 18 C34 18 26 26 22 38 L18 46 L26 42 C38 38 46 30 46 20 Z M26 42 L35 33"
          stroke={c.fg}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
