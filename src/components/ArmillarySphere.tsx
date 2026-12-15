import { useState } from 'react';

interface ArmillarySphereProps {
  igniting?: boolean;
  compact?: boolean;
}

const ZODIAC_GLYPHS = [
  '♈\uFE0E',
  '♉\uFE0E',
  '♊\uFE0E',
  '♋\uFE0E',
  '♌\uFE0E',
  '♍\uFE0E',
  '♎\uFE0E',
  '♏\uFE0E',
  '♐\uFE0E',
  '♑\uFE0E',
  '♒\uFE0E',
  '♓\uFE0E',
];
const EARTHLY_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function ArmillarySphere({ igniting = false, compact = false }: ArmillarySphereProps) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: nx * 5, y: ny * 5 });
  };

  const handleMouseLeave = () => setTilt({ x: 0, y: 0 });

  const cx = 250;
  const cy = 250;

  return (
    <div
      className={`armillary-wrap ${igniting ? 'is-igniting' : ''}`}
      style={
        compact
          ? { width: 220, height: 220 }
          : {
              transform: igniting
                ? 'scale(1.16) rotate(18deg)'
                : `perspective(900px) rotateX(${-tilt.y}deg) rotateY(${tilt.x}deg)`,
            }
      }
      onMouseMove={compact ? undefined : handleMouseMove}
      onMouseLeave={compact ? undefined : handleMouseLeave}
    >
      <svg
        viewBox="0 0 500 500"
        className="armillary-svg"
        role="img"
        aria-label="融合十二黃道與十二地支宮位的互動天球儀"
      >
        <defs>
          <radialGradient id="armillaryCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#DFC48D" stopOpacity={igniting ? '0.35' : '0.16'} />
            <stop offset="48%" stopColor="#1B2A4A" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#050811" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="brassRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EFE0BC" stopOpacity="0.72" />
            <stop offset="50%" stopColor="#B08D55" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#DFC48D" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {/* Soft core observatory nebula luminance */}
        <circle cx={cx} cy={cy} r="228" fill="url(#armillaryCoreGlow)" />

        {/* Outer calibrated degree ring */}
        <circle cx={cx} cy={cy} r="228" fill="none" stroke="url(#brassRingGrad)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r="218" fill="none" stroke="rgba(223, 196, 141, 0.2)" strokeWidth="0.7" />

        {Array.from({ length: 72 }, (_, i) => {
          const deg = i * 5;
          const isMajor = i % 6 === 0;
          const p1 = polarPoint(cx, cy, isMajor ? 215 : 221, deg);
          const p2 = polarPoint(cx, cy, 228, deg);
          return (
            <line
              key={i}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={isMajor ? 'rgba(239, 224, 188, 0.65)' : 'rgba(223, 196, 141, 0.22)'}
              strokeWidth={isMajor ? 1.1 : 0.65}
            />
          );
        })}

        {/* Western 12 Zodiac Ring (slow clockwise rotation) */}
        <g className="armillary-ring-cw">
          <circle cx={cx} cy={cy} r="192" fill="none" stroke="rgba(223, 196, 141, 0.26)" strokeWidth="0.85" />
          {ZODIAC_GLYPHS.map((glyph, idx) => {
            const angle = idx * 30;
            const sep1 = polarPoint(cx, cy, 192, angle);
            const sep2 = polarPoint(cx, cy, 218, angle);
            const txt = polarPoint(cx, cy, 205, angle + 15);
            return (
              <g key={glyph}>
                <line
                  x1={sep1.x}
                  y1={sep1.y}
                  x2={sep2.x}
                  y2={sep2.y}
                  stroke="rgba(223, 196, 141, 0.24)"
                  strokeWidth="0.75"
                />
                <text
                  x={txt.x}
                  y={txt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#DFC48D"
                  fontSize="13.5"
                  className="astro-glyph"
                  opacity="0.88"
                >
                  {glyph}
                </text>
              </g>
            );
          })}
        </g>

        {/* Eastern 12 Earthly Branches / Zi Wei Palaces Ring (slow counter-clockwise) */}
        <g className="armillary-ring-ccw">
          <circle cx={cx} cy={cy} r="154" fill="none" stroke="rgba(223, 196, 141, 0.34)" strokeWidth="0.95" />
          <circle
            cx={cx}
            cy={cy}
            r="172"
            fill="none"
            stroke="rgba(223, 196, 141, 0.14)"
            strokeDasharray="2 5"
            strokeWidth="0.8"
          />
          {EARTHLY_BRANCHES.map((branch, idx) => {
            const angle = idx * 30;
            const pos = polarPoint(cx, cy, 173, angle);
            const dot = polarPoint(cx, cy, 154, angle);
            return (
              <g key={branch}>
                <circle cx={dot.x} cy={dot.y} r="1.7" fill="#DFC48D" opacity="0.65" />
                <text
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#F2ECE0"
                  fontSize="12"
                  fontFamily="var(--font-serif-zh)"
                  opacity="0.78"
                >
                  {branch}
                </text>
              </g>
            );
          })}
        </g>

        {/* Inclined 3D-illusion Armillary Ecliptic & Meridian Ellipses */}
        <g className="armillary-ring-inner">
          <ellipse
            cx={cx}
            cy={cy}
            rx="142"
            ry="58"
            transform={`rotate(-23.44 ${cx} ${cy})`}
            fill="none"
            stroke="url(#brassRingGrad)"
            strokeWidth="1.1"
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx="142"
            ry="58"
            transform={`rotate(36 ${cx} ${cy})`}
            fill="none"
            stroke="rgba(137, 165, 191, 0.35)"
            strokeWidth="0.85"
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx="54"
            ry="142"
            transform={`rotate(-14 ${cx} ${cy})`}
            fill="none"
            stroke="rgba(223, 196, 141, 0.24)"
            strokeWidth="0.8"
          />

          {/* Orbiting Brass Planetary Beads */}
          <circle cx={cx + 129} cy={cy - 56} r="4.5" fill="#EFE0BC" />
          <circle cx={cx + 129} cy={cy - 56} r="9" fill="none" stroke="rgba(239,224,188,0.4)" strokeWidth="0.8" />
          <circle cx={cx - 102} cy={cy + 66} r="3.4" fill="#89A5BF" />
          <circle cx={cx + 38} cy={cy + 122} r="3" fill="#C87B67" />
        </g>

        {/* Polar Axis & Meridian Crosshair */}
        <line
          x1={cx}
          y1="38"
          x2={cx}
          y2="462"
          stroke="rgba(223, 196, 141, 0.14)"
          strokeWidth="0.7"
        />
        <line
          x1="38"
          y1={cy}
          x2="462"
          y2={cy}
          stroke="rgba(223, 196, 141, 0.14)"
          strokeWidth="0.7"
        />

        {/* Central Observatory Astrolabe Nucleus */}
        <circle cx={cx} cy={cy} r="36" fill="rgba(9, 14, 27, 0.82)" stroke="rgba(223, 196, 141, 0.48)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r="26" fill="none" stroke="rgba(223, 196, 141, 0.22)" strokeWidth="0.75" strokeDasharray="3 3" />
        <path
          d={`M ${cx} ${cy - 16} L ${cx + 4} ${cy - 4} L ${cx + 16} ${cy} L ${cx + 4} ${cy + 4} L ${cx} ${cy + 16} L ${cx - 4} ${cy + 4} L ${cx - 16} ${cy} L ${cx - 4} ${cy - 4} Z`}
          fill="#DFC48D"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}
