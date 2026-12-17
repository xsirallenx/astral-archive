import { useMemo, useState } from 'react';
import { AlertTriangle, Compass, GitBranch, Layers } from 'lucide-react';
import {
  BRANCH_GRID_POSITION,
  getPalaceSvgAnchor,
  getSanFangSiZhengIndices,
  type ZiWeiChartResult,
  type ZiWeiPalaceData,
  type ZiWeiStarData,
} from '../engines/ziwei';
import type { ReadingDensity } from '../types/archive';
import { TermHint } from './TermHint';

interface ZiWeiChartProps {
  chart: ZiWeiChartResult;
  density: ReadingDensity;
  horoscopeYear: number;
  onHoroscopeYearChange: (year: number) => void;
  selectedPalaceIndex: number | null;
  selectedStarName: string | null;
  onSelectPalace: (palace: ZiWeiPalaceData, sanFangPalaces: ZiWeiPalaceData[]) => void;
  onSelectStar: (star: ZiWeiStarData, palace: ZiWeiPalaceData) => void;
  onSelectMutagen: (
    mutagen: '祿' | '權' | '科' | '忌',
    starName: string,
    palace: ZiWeiPalaceData
  ) => void;
  onOpenGlossaryTerm: (termId: string) => void;
}

type LineMode = 'sanfang' | 'flying';
type HoroscopeScope = 'natal' | 'decadal' | 'yearly' | 'monthly' | 'daily';

const MUTAGEN_COLORS: Record<'祿' | '權' | '科' | '忌', string> = {
  祿: '#88b392',
  權: '#d39c64',
  科: '#88a4c2',
  忌: '#c8736d',
};

export function ZiWeiChart({
  chart,
  density,
  horoscopeYear,
  onHoroscopeYearChange,
  selectedPalaceIndex,
  selectedStarName,
  onSelectPalace,
  onSelectStar,
  onSelectMutagen,
  onOpenGlossaryTerm,
}: ZiWeiChartProps) {
  const [lineMode, setLineMode] = useState<LineMode>('sanfang');
  const [scope, setScope] = useState<HoroscopeScope>('natal');

  const activePalaceIdx = selectedPalaceIndex ?? chart.soulPalaceIndex;
  const activePalace = chart.palaces[activePalaceIdx];

  const sanFang = useMemo(
    () => getSanFangSiZhengIndices(activePalaceIdx),
    [activePalaceIdx]
  );

  const sanFangSet = useMemo(() => new Set(sanFang.all), [sanFang]);

  const flyingTargetSet = useMemo(() => {
    if (!activePalace) return new Set<number>();
    const set = new Set<number>([activePalace.index]);
    activePalace.flyingMutagens.forEach((f) => set.add(f.targetPalaceIndex));
    return set;
  }, [activePalace]);

  const handlePalaceClick = (palace: ZiWeiPalaceData) => {
    const sf = getSanFangSiZhengIndices(palace.index);
    const sanFangPalaces = sf.all.map((i) => chart.palaces[i]).filter(Boolean);
    onSelectPalace(palace, sanFangPalaces);
  };

  // Determine active horoscope badge per palace
  const getScopeBadge = (palaceIdx: number): string | null => {
    if (scope === 'natal') return null;
    if (scope === 'decadal') {
      return palaceIdx === chart.horoscope.decadal.palaceIndex ? '大限命' : null;
    }
    if (scope === 'yearly') {
      return palaceIdx === chart.horoscope.yearly.palaceIndex ? '流年命' : null;
    }
    if (scope === 'monthly') {
      return palaceIdx === chart.horoscope.monthly.palaceIndex ? '流月命' : null;
    }
    if (scope === 'daily') {
      return palaceIdx === chart.horoscope.daily.palaceIndex ? '流日命' : null;
    }
    return null;
  };

  const activeScopeMutagens = useMemo(() => {
    if (scope === 'decadal') return chart.horoscope.decadal.mutagen;
    if (scope === 'yearly') return chart.horoscope.yearly.mutagen;
    if (scope === 'monthly') return chart.horoscope.monthly.mutagen;
    if (scope === 'daily') return chart.horoscope.daily.mutagen;
    return null;
  }, [scope, chart.horoscope]);

  const mutagenLabels: Array<'祿' | '權' | '科' | '忌'> = ['祿', '權', '科', '忌'];

  return (
    <section className="folio-panel ziwei-panel" aria-label="紫微斗數命盤">
      {/* Sub-header controls */}
      <div className="chart-subbar">
        <div className="chart-subbar-title">
          <h2>紫微斗數命盤</h2>
          <span className="tag">{chart.fiveElementsClass}</span>
          <TermHint
            termId={lineMode === 'flying' ? 'feiru' : 'sanfang'}
            label={lineMode === 'flying' ? '飛入解說' : '名詞小教室'}
            onOpenTerm={onOpenGlossaryTerm}
            compact
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div className="segmented" role="group" aria-label="連線顯示模式">
            <button
              type="button"
              id="ziwei-mode-sanfang"
              className={`segmented-btn ${lineMode === 'sanfang' ? 'is-active' : ''}`}
              onClick={() => setLineMode('sanfang')}
            >
              <Compass size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
              三方四正
            </button>
            <button
              type="button"
              id="ziwei-mode-flying"
              className={`segmented-btn ${lineMode === 'flying' ? 'is-active' : ''}`}
              onClick={() => setLineMode('flying')}
            >
              <GitBranch size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
              宮干飛化
            </button>
          </div>

          <div className="segmented" role="group" aria-label="運限層級">
            {(
              [
                ['natal', '本命'],
                ['decadal', '大限'],
                ['yearly', '流年'],
                ['monthly', '流月'],
                ['daily', '流日'],
              ] as Array<[HoroscopeScope, string]>
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`segmented-btn ${scope === k ? 'is-active' : ''}`}
                onClick={() => setScope(k)}
              >
                {label}
              </button>
            ))}
          </div>

          {scope !== 'natal' && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                color: 'var(--ink-muted)',
              }}
            >
              <Layers size={12} color="var(--brass-antique)" />
              <input
                type="number"
                min={1920}
                max={2090}
                value={horoscopeYear}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (v >= 1920 && v <= 2090) onHoroscopeYearChange(v);
                }}
                className="field-input font-mono-num"
                style={{ width: 76, padding: '4px 8px', fontSize: 12 }}
                aria-label="流運年份"
              />
            </label>
          )}
        </div>
      </div>

      {chart.timeUnknown && (
        <div className="ceremony-notice" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <strong>出生時辰不明提示：</strong>
              紫微斗數之命宮、身宮、十二宮順序與生時輔星高度仰賴出生時辰。下方僅以「午時」作為干支參考演示，實際宮位配置須待確認出生時間後方可準確排盤。
            </span>
          </div>
        </div>
      )}

      {/* 4x4 Observatory Square Board */}
      <div className="ziwei-board-frame">
        <div className="ziwei-grid">
          {/* Dynamic SVG Overlay for 三方四正 & 四化飛宮 Connections */}
          {activePalace && (
            <svg
              className="ziwei-lines-svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {lineMode === 'sanfang' &&
                (() => {
                  const pSelf = getPalaceSvgAnchor(chart.palaces[sanFang.self].earthlyBranch);
                  const pOpp = getPalaceSvgAnchor(chart.palaces[sanFang.opposite].earthlyBranch);
                  const pTriA = getPalaceSvgAnchor(chart.palaces[sanFang.trineA].earthlyBranch);
                  const pTriB = getPalaceSvgAnchor(chart.palaces[sanFang.trineB].earthlyBranch);
                  return (
                    <g>
                      {/* Triangle connecting 三合 */}
                      <polygon
                        points={`${pSelf.x},${pSelf.y} ${pTriA.x},${pTriA.y} ${pTriB.x},${pTriB.y}`}
                        fill="rgba(223, 196, 141, 0.045)"
                        stroke="rgba(223, 196, 141, 0.45)"
                        strokeWidth="0.32"
                        strokeDasharray="1.1 0.8"
                      />
                      {/* Diagonal meridian line to 對宮 (遷移) */}
                      <line
                        x1={pSelf.x}
                        y1={pSelf.y}
                        x2={pOpp.x}
                        y2={pOpp.y}
                        stroke="rgba(239, 224, 188, 0.68)"
                        strokeWidth="0.4"
                      />
                      {[pSelf, pOpp, pTriA, pTriB].map((pt, i) => (
                        <circle
                          key={i}
                          cx={pt.x}
                          cy={pt.y}
                          r={i === 0 ? 1.15 : 0.78}
                          fill={i === 0 ? '#EFE0BC' : '#DFC48D'}
                          opacity={i === 0 ? 0.95 : 0.75}
                        />
                      ))}
                    </g>
                  );
                })()}

              {lineMode === 'flying' &&
                activePalace.flyingMutagens.map((f, idx) => {
                  const from = getPalaceSvgAnchor(activePalace.earthlyBranch);
                  const targetP = chart.palaces[f.targetPalaceIndex];
                  if (!targetP) return null;
                  const to = getPalaceSvgAnchor(targetP.earthlyBranch);
                  const color = MUTAGEN_COLORS[f.mutagen];

                  if (f.isSelfMutaged) {
                    return (
                      <circle
                        key={`${f.mutagen}-${idx}`}
                        cx={from.x}
                        cy={from.y}
                        r={2.8 + idx * 0.8}
                        fill="none"
                        stroke={color}
                        strokeWidth="0.42"
                        strokeDasharray="0.9 0.5"
                      />
                    );
                  }

                  // Subtle curve bending toward the center (50, 50)
                  const mx = (from.x + to.x) / 2 + (50 - (from.x + to.x) / 2) * 0.25 + (idx - 1.5) * 1.4;
                  const my = (from.y + to.y) / 2 + (50 - (from.y + to.y) / 2) * 0.25 + (idx - 1.5) * 1.4;

                  return (
                    <g key={`${f.mutagen}-${idx}`}>
                      <path
                        d={`M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`}
                        fill="none"
                        stroke={color}
                        strokeWidth="0.44"
                        strokeOpacity="0.82"
                      />
                      <circle cx={to.x} cy={to.y} r="0.95" fill={color} />
                    </g>
                  );
                })}
            </svg>
          )}

          {/* 12 Palaces placed strictly by Earthly Branch grid cell */}
          {chart.palaces.map((palace) => {
            const pos = BRANCH_GRID_POSITION[palace.earthlyBranch];
            const isSelected = palace.index === activePalaceIdx;
            const isHighlighted =
              lineMode === 'sanfang'
                ? sanFangSet.has(palace.index)
                : flyingTargetSet.has(palace.index);
            const isDimmed =
              selectedPalaceIndex !== null && !isHighlighted && density === 'explore';
            const scopeBadge = getScopeBadge(palace.index);

            const showMinor = density !== 'simple';
            const showAdjective = density === 'complete';

            return (
              <div
                key={palace.index}
                role="button"
                tabIndex={0}
                id={`ziwei-palace-${palace.earthlyBranch}`}
                className={`ziwei-palace-cell ${isSelected ? 'is-selected' : isHighlighted ? 'is-sanfang' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
                style={{
                  gridColumn: pos.col + 1,
                  gridRow: pos.row + 1,
                }}
                onClick={() => handlePalaceClick(palace)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePalaceClick(palace);
                  }
                }}
              >
                <div className="palace-stars-area">
                  {/* Major Stars */}
                  <div className="palace-major-row">
                    {palace.majorStars.length === 0 ? (
                      <span style={{ fontSize: 11, color: 'var(--ink-subtle)', fontStyle: 'italic' }}>
                        空宮
                      </span>
                    ) : (
                      palace.majorStars.map((star) => {
                        const scopeMutIdx = activeScopeMutagens
                          ? activeScopeMutagens.indexOf(star.name)
                          : -1;
                        return (
                          <button
                            key={star.name}
                            type="button"
                            className={`star-chip star-chip-major ${selectedStarName === star.name ? 'is-active' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectStar(star, palace);
                            }}
                          >
                            <span>{star.name}</span>
                            {star.brightness && (
                              <span className="star-brightness">{star.brightness}</span>
                            )}
                            {star.mutagen && (
                              <span className={`mutagen-badge mutagen-${star.mutagen}`}>
                                {star.mutagen}
                              </span>
                            )}
                            {scopeMutIdx >= 0 && (
                              <span
                                className="tag"
                                style={{ padding: '0 3px', fontSize: 9, lineHeight: 1.3 }}
                                title="流運四化"
                              >
                                流{mutagenLabels[scopeMutIdx]}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Minor / Auxiliary / Malefic Stars */}
                  {showMinor && palace.minorStars.length > 0 && (
                    <div className="palace-minor-row">
                      {palace.minorStars.map((star) => (
                        <button
                          key={star.name}
                          type="button"
                          className={`star-chip star-chip-minor ${star.rawType === 'tough' ? 'is-tough' : ''} ${selectedStarName === star.name ? 'is-active' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectStar(star, palace);
                          }}
                        >
                          <span>{star.name}</span>
                          {density === 'complete' && star.brightness && (
                            <span style={{ fontSize: 9, opacity: 0.7 }}>{star.brightness}</span>
                          )}
                          {star.mutagen && (
                            <span
                              className={`mutagen-badge mutagen-${star.mutagen}`}
                              style={{ width: 14, height: 14, fontSize: 9 }}
                            >
                              {star.mutagen}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Adjective stars in Complete mode */}
                  {showAdjective && palace.adjectiveStars.length > 0 && (
                    <div className="palace-minor-row">
                      {palace.adjectiveStars.slice(0, 5).map((star) => (
                        <span key={star.name} className="star-chip-adj">
                          {star.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Palace Bottom Ledger Strip */}
                <div className="palace-footer">
                  <div className="palace-name-stack">
                    <span className="palace-name-label">{palace.name}</span>
                    {palace.isBodyPalace && <span className="palace-body-badge">身</span>}
                    {scopeBadge && <span className="palace-horoscope-tag">{scopeBadge}</span>}
                  </div>
                  <div className="palace-stem-branch">
                    {density !== 'simple' && (
                      <span className="palace-decadal">
                        {palace.decadalRange[0]}–{palace.decadalRange[1]}
                      </span>
                    )}
                    <span className="palace-gz">
                      {palace.heavenlyStem}
                      {palace.earthlyBranch}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Central 2x2 Celestial Ledger */}
          <div className="ziwei-center-court">
            <div>
              <div className="center-court-heading">
                <h3 className="center-court-name">{chart.profile.name}</h3>
                <span className="eyebrow">
                  {chart.profile.gender === 'male' ? '乾造' : '坤造'} · {chart.zodiac}
                </span>
              </div>

              <div className="center-court-facts">
                <div className="center-fact-row">
                  <span className="center-fact-k">陽曆</span>
                  <span className="center-fact-v font-mono-num">{chart.solarDate}</span>
                </div>
                <div className="center-fact-row">
                  <span className="center-fact-k">農曆</span>
                  <span className="center-fact-v">{chart.lunarDate}</span>
                </div>
                <div className="center-fact-row">
                  <span className="center-fact-k">干支</span>
                  <span className="center-fact-v">{chart.chineseDate}</span>
                </div>
                <div className="center-fact-row">
                  <span className="center-fact-k">時辰</span>
                  <span className="center-fact-v">
                    {chart.timeUnknown ? '時辰不明' : `${chart.timeName} (${chart.timeRange})`}
                  </span>
                </div>
                <div className="center-fact-row">
                  <span className="center-fact-k">命主 / 身主</span>
                  <span className="center-fact-v">
                    {chart.soulStar} / {chart.bodyStar}
                  </span>
                </div>
                <div className="center-fact-row">
                  <span className="center-fact-k">命宮 / 身宮</span>
                  <span className="center-fact-v">
                    {chart.soulBranch} / {chart.bodyBranch}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="eyebrow" style={{ marginBottom: 5 }}>
                生年四化（點擊高亮並解讀）
              </div>
              <div className="center-mutagens-bar">
                {chart.natalMutagens.map((m) => (
                  <button
                    key={`${m.mutagen}-${m.starName}`}
                    type="button"
                    className="center-mutagen-chip"
                    onClick={() => {
                      const p = chart.palaces[m.palaceIndex];
                      if (p) onSelectMutagen(m.mutagen, m.starName, p);
                    }}
                  >
                    <span className={`mutagen-badge mutagen-${m.mutagen}`}>{m.mutagen}</span>
                    <span>{m.starName}</span>
                    <span style={{ color: 'var(--ink-muted)', fontSize: 10 }}>({m.palaceName})</span>
                  </button>
                ))}
              </div>

              {scope !== 'natal' && (
                <div
                  style={{
                    marginTop: 8,
                    paddingTop: 7,
                    borderTop: '1px solid var(--brass-hairline)',
                    fontSize: 11,
                    color: 'var(--ink-secondary)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: 4,
                  }}
                >
                  <span>
                    流運基準：<strong className="font-mono-num">{chart.horoscope.targetDate}</strong>（
                    {chart.horoscope.lunarDate}）
                  </span>
                  <span style={{ color: 'var(--gold-champagne)' }}>
                    大限 {chart.horoscope.decadal.heavenlyStem}
                    {chart.horoscope.decadal.earthlyBranch} · 流年 {chart.horoscope.yearly.heavenlyStem}
                    {chart.horoscope.yearly.earthlyBranch}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
