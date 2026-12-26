import { useState } from 'react';
import type { SkillKey } from '../types/domain';
import { SKILL_COLORS, SKILL_LABELS } from '../lib/rpg';

const ORDER: SkillKey[] = ['listening', 'speaking', 'reading', 'writing', 'grammar', 'vocab'];

export function SkillRadar({
  stats,
  size = 280,
}: {
  stats: Record<SkillKey, number>;
  size?: number;
}) {
  const [hovered, setHovered] = useState<SkillKey | null>(null);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const levels = [25, 50, 75, 100];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / ORDER.length - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const polygonPoints = ORDER.map((key, idx) => {
    const pt = getPoint(idx, stats[key] ?? 0);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="6-stat English proficiency radar chart"
        className="max-w-full overflow-visible"
      >
        {levels.map((lvl) => {
          const pts = ORDER.map((_, idx) => {
            const p = getPoint(idx, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill={lvl === 100 ? 'rgba(217, 164, 65, 0.06)' : 'none'}
              stroke="var(--border-subtle)"
              strokeWidth={lvl === 100 ? 1.5 : 1}
              strokeDasharray={lvl === 100 ? undefined : '3 3'}
            />
          );
        })}

        {ORDER.map((key, idx) => {
          const outer = getPoint(idx, 100);
          return (
            <line
              key={key}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="var(--border-subtle)"
              strokeWidth={1}
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(217, 164, 65, 0.28)"
          stroke="var(--accent-brass)"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />

        {ORDER.map((key, idx) => {
          const pt = getPoint(idx, stats[key] ?? 0);
          const labelPt = getPoint(idx, 128);
          const active = hovered === key;
          return (
            <g
              key={key}
              onMouseEnter={() => setHovered(key)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={active ? 6.5 : 4.5}
                fill={SKILL_COLORS[key]}
                stroke="var(--bg-surface)"
                strokeWidth={2}
              />
              <text
                x={labelPt.x}
                y={labelPt.y - 4}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize={active ? 12 : 11}
                fontWeight={active ? 700 : 600}
              >
                {SKILL_LABELS[key]}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 10}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize={10}
                className="font-mono-num"
              >
                {stats[key] ?? 0}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered ? (
        <div
          className="mt-1 rounded-full px-3 py-1 text-xs font-semibold"
          style={{ background: 'var(--accent-brass-soft)', color: 'var(--text-primary)' }}
        >
          {SKILL_LABELS[hovered]}: <span className="font-mono-num">{stats[hovered]}/100</span>
        </div>
      ) : (
        <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          Hover any stat node to inspect score
        </div>
      )}
    </div>
  );
}
