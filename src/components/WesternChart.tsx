import { useMemo, useState } from 'react';
import { AlertTriangle, Eye, EyeOff } from 'lucide-react';
import {
  ASPECT_DEFINITIONS,
  ZODIAC_SIGNS,
  norm360,
  type AspectTypeId,
  type ChartAspect,
  type HouseCusp,
  type PlanetId,
  type PlanetPosition,
  type WesternChartResult,
  type ZodiacElement,
  type ZodiacModality,
  type ZodiacSignInfo,
} from '../engines/western';
import type { ReadingDensity } from '../types/archive';
import { TermHint } from './TermHint';

interface WesternChartProps {
  chart: WesternChartResult;
  density: ReadingDensity;
  selectedPlanetId: PlanetId | null;
  selectedAspectId: string | null;
  selectedHouseNum: number | null;
  onSelectPlanet: (planet: PlanetPosition, relatedAspects: ChartAspect[]) => void;
  onSelectHouse: (house: HouseCusp, planetsInHouse: PlanetPosition[]) => void;
  onSelectAspect: (aspect: ChartAspect) => void;
  onSelectSign: (sign: ZodiacSignInfo, planetsInSign: PlanetPosition[]) => void;
  onOpenGlossaryTerm: (termId: string) => void;
}

const ELEMENT_COLORS: Record<ZodiacElement, string> = {
  fire: '#c87b67',
  earth: '#c4a46a',
  air: '#89a5bf',
  water: '#6e9b9b',
};

const ELEMENT_LABELS: Record<ZodiacElement, string> = {
  fire: '火象',
  earth: '土象',
  air: '風象',
  water: '水象',
};

const MODALITY_LABELS: Record<ZodiacModality, string> = {
  cardinal: '開創',
  fixed: '固定',
  mutable: '變動',
};

const ASPECT_COLORS: Record<AspectTypeId, string> = {
  conjunction: '#dfc48d',
  sextile: '#89a5bf',
  square: '#c5786c',
  trine: '#88b392',
  opposition: '#d08275',
};

function polarToXY(cx: number, cy: number, r: number, svgAngleDeg: number) {
  const rad = (svgAngleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToXY(cx, cy, rOuter, startDeg);
  const p2 = polarToXY(cx, cy, rOuter, endDeg);
  const p3 = polarToXY(cx, cy, rInner, endDeg);
  const p4 = polarToXY(cx, cy, rInner, startDeg);
  const sweep = norm360(startDeg - endDeg) > 180 ? 0 : 0;
  // Note: zodiac moves counter-clockwise in standard astrology charts (decreasing SVG angle)
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 ${sweep} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function WesternChart({
  chart,
  density,
  selectedPlanetId,
  selectedAspectId,
  selectedHouseNum,
  onSelectPlanet,
  onSelectHouse,
  onSelectAspect,
  onSelectSign,
  onOpenGlossaryTerm,
}: WesternChartProps) {
  const [enabledAspects, setEnabledAspects] = useState<Record<AspectTypeId, boolean>>({
    conjunction: true,
    sextile: true,
    square: true,
    trine: true,
    opposition: true,
  });
  const [showAspectLines, setShowAspectLines] = useState(true);
  const [showOuter, setShowOuter] = useState(true);

  const cx = 300;
  const cy = 300;
  const rOuter = 276;
  const rZodiacOuter = 264;
  const rZodiacInner = 226;
  const rPlanetRing = 196;
  const rHouseInner = 142;
  const rAspectHub = 138;

  // Rotation anchor: ASC sits on left horizon (SVG 180°).
  // Zodiac proceeds counter-clockwise, so SVG angle = 180 - (lon - ascLon).
  const anchorLon = chart.ascendant ? chart.ascendant.longitude : 0;
  const lonToSvgAngle = (lon: number) => norm360(180 - (lon - anchorLon));

  const visiblePlanets = useMemo(() => {
    return chart.planets.filter((p) => {
      if (density === 'simple' && p.isOuter) return false;
      if (!showOuter && p.isOuter) return false;
      return true;
    });
  }, [chart.planets, density, showOuter]);

  const visiblePlanetIds = useMemo(
    () => new Set(visiblePlanets.map((p) => p.id)),
    [visiblePlanets]
  );

  const visibleAspects = useMemo(() => {
    return chart.aspects.filter(
      (a) =>
        enabledAspects[a.type.id] &&
        visiblePlanetIds.has(a.planetA) &&
        visiblePlanetIds.has(a.planetB)
    );
  }, [chart.aspects, enabledAspects, visiblePlanetIds]);

  // Anti-collision visual placement for planets while preserving exact ecliptic tick marks
  const placedPlanets = useMemo(() => {
    const items = visiblePlanets
      .map((p) => ({
        planet: p,
        trueLon: p.longitude,
        displayLon: p.longitude,
      }))
      .sort((a, b) => a.trueLon - b.trueLon);

    const minSep = 11.5;
    for (let pass = 0; pass < 14; pass++) {
      for (let i = 0; i < items.length; i++) {
        const nextIdx = (i + 1) % items.length;
        const a = items[i];
        const b = items[nextIdx];
        if (items.length <= 1) break;
        let gap = norm360(b.displayLon - a.displayLon);
        if (gap === 0 && i !== nextIdx) gap = 0.01;
        if (gap < minSep) {
          const push = (minSep - gap) / 2;
          a.displayLon = norm360(a.displayLon - push);
          b.displayLon = norm360(b.displayLon + push);
        }
      }
    }
    return items;
  }, [visiblePlanets]);

  const toggleAspectType = (id: AspectTypeId) => {
    setEnabledAspects((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Lookup aspect for matrix cell
  const aspectMatrixMap = useMemo(() => {
    const map = new Map<string, ChartAspect>();
    for (const a of visibleAspects) {
      map.set(`${a.planetA}|${a.planetB}`, a);
      map.set(`${a.planetB}|${a.planetA}`, a);
    }
    return map;
  }, [visibleAspects]);

  const sun = chart.planets.find((p) => p.id === 'sun');
  const moon = chart.planets.find((p) => p.id === 'moon');

  return (
    <section className="folio-panel western-panel" aria-label="西洋占星本命星盤">
      <div className="chart-subbar">
        <div className="chart-subbar-title">
          <h2>西洋占星本命盤</h2>
          {sun && (
            <span className="tag">
              ☉ {sun.sign.name} · ☽ {moon?.sign.name}
              {chart.ascendant ? ` · ASC ${chart.ascendant.sign.name}` : ''}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            id="western-toggle-lines"
            className="btn btn-sm"
            onClick={() => setShowAspectLines((v) => !v)}
          >
            {showAspectLines ? <Eye size={13} /> : <EyeOff size={13} />}
            {showAspectLines ? '相位線已顯示' : '相位線已隱藏'}
          </button>
          {density !== 'simple' && (
            <button
              type="button"
              id="western-toggle-outer"
              className="btn btn-sm"
              onClick={() => setShowOuter((v) => !v)}
            >
              {showOuter ? '含三王星與北交' : '僅七大古典星體'}
            </button>
          )}
        </div>
      </div>

      {/* Phase Filter Bar */}
      <div className="aspect-filter-bar" role="group" aria-label="相位篩選">
        <span style={{ fontSize: 11, color: 'var(--ink-muted)', marginRight: 2 }}>相位篩選：</span>
        {ASPECT_DEFINITIONS.map((def) => {
          const on = enabledAspects[def.id];
          return (
            <button
              key={def.id}
              type="button"
              className={`filter-pill ${on ? 'is-on' : ''}`}
              onClick={() => toggleAspectType(def.id)}
            >
              <span className="astro-glyph" style={{ color: ASPECT_COLORS[def.id] }}>{def.glyph}</span>
              <span>{def.name}</span>
            </button>
          );
        })}
        <TermHint termId="aspect" label="名詞小教室" onOpenTerm={onOpenGlossaryTerm} compact />
      </div>

      {chart.timeUnknown && (
        <div className="ceremony-notice" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <strong>出生時間不明提示：</strong>
              行星黃經與主要相位為當日中午基準之真實星曆位置（月亮當日移動約 13°）；上升點、天頂與後天十二宮需準確出生時間方能計算，已暫不繪製宮位軸線。
            </span>
          </div>
        </div>
      )}

      {chart.fallbackNotice && (
        <div className="ceremony-notice" style={{ marginBottom: 12 }}>
          {chart.fallbackNotice}
        </div>
      )}

      {/* Circular Astrolabe Wheel */}
      <div className="western-wheel-wrap">
        <svg
          viewBox="0 0 600 600"
          className="western-wheel-svg"
          role="img"
          aria-label="西洋占星圓形本命星盤"
        >
          <defs>
            <radialGradient id="wheelCoreGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#121c33" stopOpacity="0.92" />
              <stop offset="70%" stopColor="#090f1d" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#060a14" stopOpacity="0.98" />
            </radialGradient>
          </defs>

          {/* Outer Brass Dial Background */}
          <circle
            cx={cx}
            cy={cy}
            r={rOuter}
            fill="url(#wheelCoreGrad)"
            stroke="rgba(223, 196, 141, 0.48)"
            strokeWidth="1.2"
          />

          {/* 360/72 Precision Degree Ticks on Outer Brass Ring */}
          {Array.from({ length: 72 }, (_, idx) => {
            const lon = idx * 5;
            const ang = lonToSvgAngle(lon);
            const isSign = lon % 30 === 0;
            const isTen = lon % 10 === 0;
            const p1 = polarToXY(cx, cy, isSign ? rZodiacOuter : isTen ? rOuter - 8 : rOuter - 5, ang);
            const p2 = polarToXY(cx, cy, rOuter, ang);
            return (
              <line
                key={idx}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isSign ? 'rgba(239, 224, 188, 0.72)' : 'rgba(223, 196, 141, 0.25)'}
                strokeWidth={isSign ? 1.15 : 0.65}
              />
            );
          })}

          {/* 12 Zodiac Sign Sectors */}
          {ZODIAC_SIGNS.map((sign) => {
            const startLon = sign.index * 30;
            const endLon = startLon + 30;
            const startAng = lonToSvgAngle(startLon);
            const endAng = lonToSvgAngle(endLon);
            const midAng = lonToSvgAngle(startLon + 15);
            const labelPos = polarToXY(cx, cy, (rZodiacOuter + rZodiacInner) / 2, midAng);
            const elemColor = ELEMENT_COLORS[sign.element];
            const planetsInSign = chart.planets.filter((p) => p.signIndex === sign.index);

            return (
              <g
                key={sign.id}
                className="wheel-interactive"
                onClick={() => onSelectSign(sign, planetsInSign)}
              >
                <path
                  d={describeAnnularSector(cx, cy, rZodiacInner, rZodiacOuter, startAng, endAng)}
                  fill={elemColor}
                  fillOpacity="0.085"
                  stroke="rgba(223, 196, 141, 0.26)"
                  strokeWidth="0.85"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={elemColor}
                  fontSize="16"
                  className="astro-glyph"
                  opacity="0.92"
                >
                  {sign.glyph}
                </text>
              </g>
            );
          })}

          {/* Inner Ring Borders */}
          <circle
            cx={cx}
            cy={cy}
            r={rZodiacInner}
            fill="none"
            stroke="rgba(223, 196, 141, 0.42)"
            strokeWidth="1"
          />
          <circle
            cx={cx}
            cy={cy}
            r={rHouseInner}
            fill="rgba(7, 11, 22, 0.85)"
            stroke="rgba(223, 196, 141, 0.32)"
            strokeWidth="1"
          />

          {/* 12 House Cusps & Angles (when birth time is known) */}
          {!chart.timeUnknown &&
            chart.houses.map((house, idx) => {
              const nextHouse = chart.houses[(idx + 1) % 12];
              const cuspAng = lonToSvgAngle(house.longitude);
              const span = norm360(nextHouse.longitude - house.longitude);
              const midLon = norm360(house.longitude + span / 2);
              const midAng = lonToSvgAngle(midLon);
              const isAngle = house.house === 1 || house.house === 4 || house.house === 7 || house.house === 10;
              const isSelected = selectedHouseNum === house.house;

              const pInner = polarToXY(cx, cy, rHouseInner, cuspAng);
              const pOuter = polarToXY(cx, cy, isAngle ? rOuter + 6 : rZodiacInner, cuspAng);
              const numPos = polarToXY(cx, cy, rHouseInner + 14, midAng);
              const planetsInHouse = chart.planets.filter((p) => p.house === house.house);

              return (
                <g
                  key={house.house}
                  className="wheel-interactive"
                  onClick={() => onSelectHouse(house, planetsInHouse)}
                >
                  {isSelected && (
                    <path
                      d={describeAnnularSector(
                        cx,
                        cy,
                        rHouseInner,
                        rZodiacInner,
                        cuspAng,
                        lonToSvgAngle(nextHouse.longitude)
                      )}
                      fill="rgba(223, 196, 141, 0.14)"
                    />
                  )}
                  <line
                    x1={pInner.x}
                    y1={pInner.y}
                    x2={pOuter.x}
                    y2={pOuter.y}
                    stroke={isAngle ? 'rgba(239, 224, 188, 0.78)' : 'rgba(223, 196, 141, 0.2)'}
                    strokeWidth={isAngle ? 1.45 : 0.75}
                    strokeDasharray={isAngle ? undefined : '2 3'}
                  />
                  <text
                    x={numPos.x}
                    y={numPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={isSelected ? '#EFE0BC' : 'rgba(201, 193, 178, 0.65)'}
                    fontSize="10.5"
                    fontFamily="var(--font-mono)"
                  >
                    {house.house}
                  </text>
                </g>
              );
            })}

          {/* Cardinal Axis Labels: ASC / DSC / MC / IC */}
          {!chart.timeUnknown && chart.ascendant && chart.midheaven && (
            <g>
              {[
                { label: 'ASC', lon: chart.ascendant.longitude },
                { label: 'DSC', lon: norm360(chart.ascendant.longitude + 180) },
                { label: 'MC', lon: chart.midheaven.longitude },
                { label: 'IC', lon: norm360(chart.midheaven.longitude + 180) },
              ].map((axis) => {
                const ang = lonToSvgAngle(axis.lon);
                const pt = polarToXY(cx, cy, rOuter + 17, ang);
                return (
                  <text
                    key={axis.label}
                    x={pt.x}
                    y={pt.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#EFE0BC"
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily="var(--font-mono)"
                    letterSpacing="0.08em"
                  >
                    {axis.label}
                  </text>
                );
              })}
            </g>
          )}

          {/* Inner Aspect Chord Web */}
          {showAspectLines &&
            visibleAspects.map((asp) => {
              const pA = chart.planets.find((p) => p.id === asp.planetA);
              const pB = chart.planets.find((p) => p.id === asp.planetB);
              if (!pA || !pB) return null;

              const ptA = polarToXY(cx, cy, rAspectHub, lonToSvgAngle(pA.longitude));
              const ptB = polarToXY(cx, cy, rAspectHub, lonToSvgAngle(pB.longitude));

              const isSelected = selectedAspectId === asp.id;
              const isRelatedToPlanet =
                selectedPlanetId !== null &&
                (asp.planetA === selectedPlanetId || asp.planetB === selectedPlanetId);

              const hasFocus = selectedPlanetId !== null || selectedAspectId !== null;
              const opacity = isSelected
                ? 0.98
                : isRelatedToPlanet
                  ? 0.88
                  : hasFocus
                    ? 0.14
                    : density === 'explore'
                      ? 0.36
                      : 0.56;

              const strokeWidth = isSelected ? 2.1 : isRelatedToPlanet ? 1.55 : 0.95;

              return (
                <line
                  key={asp.id}
                  x1={ptA.x}
                  y1={ptA.y}
                  x2={ptB.x}
                  y2={ptB.y}
                  stroke={ASPECT_COLORS[asp.type.id]}
                  strokeOpacity={opacity}
                  strokeWidth={strokeWidth}
                  strokeDasharray={asp.type.id === 'sextile' ? '3 3' : undefined}
                  className="wheel-aspect-line"
                  onClick={() => onSelectAspect(asp)}
                />
              );
            })}

          {/* Planet Markers & Leader Ticks to True Ecliptic Longitude */}
          {placedPlanets.map(({ planet, trueLon, displayLon }) => {
            const trueAng = lonToSvgAngle(trueLon);
            const dispAng = lonToSvgAngle(displayLon);

            const tickOuter = polarToXY(cx, cy, rZodiacInner, trueAng);
            const tickInner = polarToXY(cx, cy, rZodiacInner - 7, trueAng);
            const glyphPos = polarToXY(cx, cy, rPlanetRing, dispAng);
            const degPos = polarToXY(cx, cy, rPlanetRing - 25, dispAng);

            const isSelected = selectedPlanetId === planet.id;
            const relatedAspects = visibleAspects.filter(
              (a) => a.planetA === planet.id || a.planetB === planet.id
            );
            const isConnectedToSelected =
              selectedPlanetId !== null &&
              visibleAspects.some(
                (a) =>
                  (a.planetA === selectedPlanetId && a.planetB === planet.id) ||
                  (a.planetB === selectedPlanetId && a.planetA === planet.id)
              );
            const isDimmed =
              selectedPlanetId !== null &&
              !isSelected &&
              !isConnectedToSelected &&
              density === 'explore';

            return (
              <g
                key={planet.id}
                id={`western-planet-${planet.id}`}
                className="wheel-interactive"
                opacity={isDimmed ? 0.34 : 1}
                onClick={() => onSelectPlanet(planet, relatedAspects)}
              >
                {/* Exact ecliptic degree needle */}
                <line
                  x1={tickOuter.x}
                  y1={tickOuter.y}
                  x2={tickInner.x}
                  y2={tickInner.y}
                  stroke={isSelected ? '#EFE0BC' : 'rgba(223, 196, 141, 0.72)'}
                  strokeWidth={isSelected ? 1.5 : 0.9}
                />
                {/* Subtle leader if anti-collision shifted the glyph */}
                {Math.abs(displayLon - trueLon) > 1.5 && (
                  <line
                    x1={tickInner.x}
                    y1={tickInner.y}
                    x2={glyphPos.x}
                    y2={glyphPos.y}
                    stroke="rgba(223, 196, 141, 0.22)"
                    strokeWidth="0.65"
                  />
                )}
                {/* Planet Halo Circle */}
                <circle
                  cx={glyphPos.x}
                  cy={glyphPos.y}
                  r={isSelected ? 14.5 : 12}
                  fill={isSelected ? 'rgba(223, 196, 141, 0.24)' : 'rgba(10, 16, 30, 0.88)'}
                  stroke={isSelected ? '#EFE0BC' : 'rgba(223, 196, 141, 0.42)'}
                  strokeWidth={isSelected ? 1.4 : 0.85}
                />
                <text
                  x={glyphPos.x}
                  y={glyphPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isSelected ? '#FFF8E8' : '#EFE0BC'}
                  fontSize="13.5"
                  className="astro-glyph"
                >
                  {planet.glyph}
                </text>
                {density !== 'simple' && (
                  <text
                    x={degPos.x}
                    y={degPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={planet.retrograde ? '#d88c81' : 'rgba(201, 193, 178, 0.78)'}
                    fontSize="8.8"
                    fontFamily="var(--font-mono)"
                  >
                    {Math.floor(planet.degreeInSign)}°{planet.retrograde ? '℞' : ''}
                  </text>
                )}
              </g>
            );
          })}

          {/* Center Observatory Reticle */}
          <circle cx={cx} cy={cy} r="2.2" fill="rgba(223, 196, 141, 0.45)" />
        </svg>
      </div>

      {/* Four Elements & Three Modalities Brass Gauges */}
      <div className="western-metrics-grid">
        <div className="metric-box">
          <h3 className="metric-box-title">四元素分布 · ELEMENTS</h3>
          {(['fire', 'earth', 'air', 'water'] as ZodiacElement[]).map((el) => {
            const stat = chart.elements[el];
            return (
              <div key={el} className="gauge-row">
                <span style={{ color: ELEMENT_COLORS[el] }}>{ELEMENT_LABELS[el]}</span>
                <div className="gauge-track">
                  <div
                    className="gauge-fill"
                    style={{ width: `${stat.percent}%`, background: ELEMENT_COLORS[el] }}
                  />
                </div>
                <span className="font-mono-num" style={{ textAlign: 'right', color: 'var(--ink-muted)' }}>
                  {stat.count}
                </span>
              </div>
            );
          })}
        </div>

        <div className="metric-box">
          <h3 className="metric-box-title">三模式分布 · MODALITIES</h3>
          {(['cardinal', 'fixed', 'mutable'] as ZodiacModality[]).map((mod) => {
            const stat = chart.modalities[mod];
            return (
              <div key={mod} className="gauge-row">
                <span style={{ color: 'var(--ink-secondary)' }}>{MODALITY_LABELS[mod]}</span>
                <div className="gauge-track">
                  <div
                    className="gauge-fill"
                    style={{ width: `${stat.percent}%`, background: 'var(--gold-champagne)' }}
                  />
                </div>
                <span className="font-mono-num" style={{ textAlign: 'right', color: 'var(--ink-muted)' }}>
                  {stat.count}
                </span>
              </div>
            );
          })}
          <div style={{ marginTop: 10, fontSize: 11, color: 'var(--ink-muted)' }}>
            出生月相：<span style={{ color: 'var(--gold-champagne)' }}>{chart.moonPhase.name}</span>（照度{' '}
            <span className="font-mono-num">{chart.moonPhase.illuminationPercent}%</span>）
          </div>
        </div>
      </div>

      {/* Aspect Matrix (Shown in Complete & Explore modes) */}
      {density !== 'simple' && (
        <div className="aspect-matrix-wrap">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            ASPECT MATRIX · 行星相位矩陣（點擊任一格展開解讀）
          </div>
          <table className="aspect-matrix-table">
            <thead>
              <tr>
                <th aria-label="行星" />
                {visiblePlanets.map((p) => (
                  <th key={p.id} title={p.name}>
                    {p.glyph}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiblePlanets.map((rowP, rIdx) => (
                <tr key={rowP.id}>
                  <th title={rowP.name}>{rowP.glyph}</th>
                  {visiblePlanets.map((colP, cIdx) => {
                    if (cIdx >= rIdx) {
                      return (
                        <td
                          key={colP.id}
                          style={{
                            background: cIdx === rIdx ? 'rgba(223, 196, 141, 0.05)' : 'transparent',
                            color: 'var(--ink-subtle)',
                            fontSize: 10,
                          }}
                        >
                          {cIdx === rIdx ? '·' : ''}
                        </td>
                      );
                    }
                    const asp = aspectMatrixMap.get(`${rowP.id}|${colP.id}`);
                    if (!asp) return <td key={colP.id} />;
                    return (
                      <td key={colP.id}>
                        <button
                          type="button"
                          className={`matrix-cell-btn ${selectedAspectId === asp.id ? 'is-active' : ''}`}
                          style={{ color: ASPECT_COLORS[asp.type.id] }}
                          title={`${asp.planetAName} ${asp.type.name} ${asp.planetBName}（容許 ${asp.orb}°）`}
                          onClick={() => onSelectAspect(asp)}
                        >
                          {asp.type.glyph}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
