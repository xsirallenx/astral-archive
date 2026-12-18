import { useMemo, useState } from 'react';
import { AlertTriangle, Compass, Eye, EyeOff, GitBranch, Layers } from 'lucide-react';
import {
  BRANCH_GRID_POSITION,
  getPalaceCenterEdgeAnchor,
  getSanFangSiZhengIndices,
  type ZiWeiChartResult,
  type ZiWeiPalaceData,
  type ZiWeiStarData,
} from '../engines/ziwei';
import type { ReadingDensity } from '../types/archive';
import { formatZhDate } from '../utils/formatters';
import { ChartViewport } from './ChartViewport';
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
  isImmersive?: boolean;
  onToggleImmersive?: () => void;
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
  isImmersive = false,
  onToggleImmersive,
}: ZiWeiChartProps) {
  const [lineMode, setLineMode] = useState<LineMode>('sanfang');
  const [showLines, setShowLines] = useState(true);
  const [dimCenterText, setDimCenterText] = useState(false);
  const [scope, setScope] = useState<HoroscopeScope>('natal');

  const activePalaceIdx = selectedPalaceIndex ?? chart.soulPalaceIndex;
  const activePalace = chart.palaces[activePalaceIdx];

  const sanFang = useMemo(
    () => getSanFangSiZhengIndices(activePalaceIdx),
    [activePalaceIdx]
  );

  const sanFangSet = useMemo(() => new Set(sanFang.all), [sanFang]);

  const flyingTargetMap = useMemo(() => {
    const map = new Map<number, Array<'祿' | '權' | '科' | '忌'>>();
    if (!activePalace) return map;
    activePalace.flyingMutagens.forEach((f) => {
      const list = map.get(f.targetPalaceIndex) ?? [];
      list.push(f.mutagen);
      map.set(f.targetPalaceIndex, list);
    });
    return map;
  }, [activePalace]);

  const handlePalaceClick = (palace: ZiWeiPalaceData) => {
    const sf = getSanFangSiZhengIndices(palace.index);
    const sanFangPalaces = sf.all.map((i) => chart.palaces[i]).filter(Boolean);
    onSelectPalace(palace, sanFangPalaces);
  };

  const getPalaceRelationBadge = (palaceIdx: number): { text: string; isFly?: boolean } | null => {
    if (lineMode === 'sanfang') {
      if (palaceIdx === sanFang.self) return { text: '本宮' };
      if (palaceIdx === sanFang.opposite) return { text: '對宮' };
      if (palaceIdx === sanFang.trineA || palaceIdx === sanFang.trineB) return { text: '三合' };
      return null;
    }
    const muts = flyingTargetMap.get(palaceIdx);
    if (palaceIdx === activePalaceIdx && muts && muts.length > 0) {
      return { text: `自化${muts.join('')}`, isFly: true };
    }
    if (palaceIdx === activePalaceIdx) return { text: '發射宮' };
    if (muts && muts.length > 0) {
      return { text: `飛${muts.join('')}`, isFly: true };
    }
    return null;
  };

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

  const viewportControls = (
    <>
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

      <button
        type="button"
        id="ziwei-toggle-lines"
        className="btn btn-sm"
        onClick={() => setShowLines((v) => !v)}
      >
        {showLines ? <Eye size={13} /> : <EyeOff size={13} />}
        {showLines ? '連線已開' : '連線已關'}
      </button>

      {showLines && (
        <button
          type="button"
          id="ziwei-focus-lines-btn"
          className={`btn btn-sm ${dimCenterText ? 'btn-ghost is-toggled' : 'btn-ghost'}`}
          onClick={() => setDimCenterText((v) => !v)}
          title="淡化中宮文字以便專注觀察完整三方四正與四化飛星線條"
        >
          {dimCenterText ? '恢復中宮文字' : '透視連線'}
        </button>
      )}

      {density !== 'overview' && (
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
      )}

      {density !== 'overview' && scope !== 'natal' && (
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 12,
            color: 'var(--ink-secondary)',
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
            style={{ width: 78, padding: '4px 8px', fontSize: 12 }}
            aria-label="流運年份"
          />
          <span>年</span>
        </label>
      )}
    </>
  );

  return (
    <section className="folio-panel ziwei-panel" aria-label="紫微斗數命盤">
      <div className="chart-subbar">
        <div className="chart-subbar-title">
          <h2>紫微斗數命盤</h2>
          <span className="tag">{chart.fiveElementsClass}</span>
          <TermHint
            termId={lineMode === 'flying' ? 'feiru' : 'sanfang'}
            label={lineMode === 'flying' ? '什麼是飛入' : '名詞小教室'}
            onOpenTerm={onOpenGlossaryTerm}
            compact
          />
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

      <ChartViewport
        isImmersive={isImmersive}
        onToggleImmersive={onToggleImmersive}
        extraControls={viewportControls}
      >
        {/* 4x4 Observatory Square Board */}
        <div className="ziwei-board-frame">
          <div className="ziwei-grid">
            {/* 12 Palaces placed strictly by Earthly Branch grid cell */}
            {chart.palaces.map((palace) => {
              const pos = BRANCH_GRID_POSITION[palace.earthlyBranch];
              const isSelected = palace.index === activePalaceIdx;
              const isHighlighted =
                lineMode === 'sanfang'
                  ? sanFangSet.has(palace.index)
                  : palace.index === activePalaceIdx || flyingTargetMap.has(palace.index);
              const isDimmed = selectedPalaceIndex !== null && !isHighlighted;
              const relationBadge = showLines ? getPalaceRelationBadge(palace.index) : null;
              const scopeBadge = getScopeBadge(palace.index);

              const showMinor = density !== 'overview';
              const showAdjective = density === 'pro' || density === 'immersive';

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
                        <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontStyle: 'italic' }}>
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
                                  style={{ padding: '0 4px', fontSize: 10, lineHeight: 1.3 }}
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
                            {star.brightness && (
                              <span style={{ fontSize: 10, opacity: 0.78 }}>{star.brightness}</span>
                            )}
                            {star.mutagen && (
                              <span
                                className={`mutagen-badge mutagen-${star.mutagen}`}
                                style={{ width: 15, height: 15, fontSize: 9.5 }}
                              >
                                {star.mutagen}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Adjective stars in Pro / Immersive modes */}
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
                      {relationBadge && (
                        <span className={`palace-relation-badge ${relationBadge.isFly ? 'is-fly' : ''}`}>
                          {relationBadge.text}
                        </span>
                      )}
                      {scopeBadge && <span className="palace-horoscope-tag">{scopeBadge}</span>}
                    </div>
                    <div className="palace-stem-branch">
                      {density !== 'overview' && (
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

            {/* Central 2x2 Celestial Ledger + Unbroken Inner-Perimeter Connection Lines */}
            <div className="ziwei-center-court">
              {showLines && activePalace && (
                <svg
                  className="ziwei-center-lines-svg"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <marker
                      id="ziwei-arrow-opp"
                      viewBox="0 0 8 8"
                      refX="6.5"
                      refY="4"
                      markerWidth="5.2"
                      markerHeight="5.2"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 7 4 L 0 7 z" fill="#EFE0BC" />
                    </marker>
                    {(['祿', '權', '科', '忌'] as const).map((m) => (
                      <marker
                        key={m}
                        id={`ziwei-arrow-${m}`}
                        viewBox="0 0 8 8"
                        refX="6.5"
                        refY="4"
                        markerWidth="5.4"
                        markerHeight="5.4"
                        orient="auto"
                      >
                        <path d="M 0 1 L 7 4 L 0 7 z" fill={MUTAGEN_COLORS[m]} />
                      </marker>
                    ))}
                  </defs>

                  <g key={`${activePalaceIdx}-${lineMode}`} className="ziwei-line-reveal">
                    {lineMode === 'sanfang' &&
                      (() => {
                        const pSelf = getPalaceCenterEdgeAnchor(
                          chart.palaces[sanFang.self].earthlyBranch
                        );
                        const pOpp = getPalaceCenterEdgeAnchor(
                          chart.palaces[sanFang.opposite].earthlyBranch
                        );
                        const pTriA = getPalaceCenterEdgeAnchor(
                          chart.palaces[sanFang.trineA].earthlyBranch
                        );
                        const pTriB = getPalaceCenterEdgeAnchor(
                          chart.palaces[sanFang.trineB].earthlyBranch
                        );
                        return (
                          <g>
                            {/* Complete unbroken 三合 triangle */}
                            <polygon
                              points={`${pSelf.x},${pSelf.y} ${pTriA.x},${pTriA.y} ${pTriB.x},${pTriB.y}`}
                              fill={
                                dimCenterText
                                  ? 'rgba(223, 196, 141, 0.085)'
                                  : 'rgba(223, 196, 141, 0.04)'
                              }
                              stroke="rgba(223, 196, 141, 0.72)"
                              strokeWidth="0.62"
                              strokeDasharray="2.2 1.4"
                              vectorEffect="non-scaling-stroke"
                            />
                            {/* Complete unbroken 對宮 axis with arrowhead */}
                            <line
                              x1={pSelf.x}
                              y1={pSelf.y}
                              x2={pOpp.x}
                              y2={pOpp.y}
                              stroke="rgba(242, 226, 188, 0.88)"
                              strokeWidth="0.95"
                              markerEnd="url(#ziwei-arrow-opp)"
                              vectorEffect="non-scaling-stroke"
                            />
                            {/* Anchor beads touching each palace's inner border */}
                            <circle
                              cx={pSelf.x}
                              cy={pSelf.y}
                              r="2.4"
                              fill="rgba(239, 224, 188, 0.25)"
                              stroke="#EFE0BC"
                              strokeWidth="0.55"
                            />
                            {[pSelf, pOpp, pTriA, pTriB].map((pt, i) => (
                              <circle
                                key={i}
                                cx={pt.x}
                                cy={pt.y}
                                r={i === 0 ? 1.45 : 1.15}
                                fill={i === 0 ? '#FFF4D6' : '#DFC48D'}
                              />
                            ))}
                          </g>
                        );
                      })()}

                    {lineMode === 'flying' &&
                      activePalace.flyingMutagens.map((f, idx) => {
                        const from = getPalaceCenterEdgeAnchor(activePalace.earthlyBranch);
                        const targetP = chart.palaces[f.targetPalaceIndex];
                        if (!targetP) return null;
                        const to = getPalaceCenterEdgeAnchor(targetP.earthlyBranch);
                        const color = MUTAGEN_COLORS[f.mutagen];

                        if (f.isSelfMutaged) {
                          return (
                            <circle
                              key={`${f.mutagen}-${idx}`}
                              cx={from.x}
                              cy={from.y}
                              r={3.2 + idx * 1.1}
                              fill="none"
                              stroke={color}
                              strokeWidth="0.7"
                              strokeDasharray="1.6 0.9"
                              vectorEffect="non-scaling-stroke"
                            />
                          );
                        }

                        // Gentle curve bowing slightly outward so all 4 flying arrows fan cleanly
                        const midX = (from.x + to.x) / 2;
                        const midY = (from.y + to.y) / 2;
                        const dx = to.x - from.x;
                        const dy = to.y - from.y;
                        const len = Math.hypot(dx, dy) || 1;
                        const bend = (idx - 1.5) * 6.5;
                        const ctrlX = Math.max(6, Math.min(94, midX + (-dy / len) * bend));
                        const ctrlY = Math.max(6, Math.min(94, midY + (dx / len) * bend));

                        return (
                          <g key={`${f.mutagen}-${idx}`}>
                            <path
                              d={`M ${from.x} ${from.y} Q ${ctrlX} ${ctrlY} ${to.x} ${to.y}`}
                              fill="none"
                              stroke={color}
                              strokeWidth="0.95"
                              strokeOpacity={dimCenterText ? 0.96 : 0.82}
                              markerEnd={`url(#ziwei-arrow-${f.mutagen})`}
                              vectorEffect="non-scaling-stroke"
                            />
                            <circle cx={from.x} cy={from.y} r="1.2" fill="#EFE0BC" />
                          </g>
                        );
                      })}
                  </g>
                </svg>
              )}

              <div className={`ziwei-center-content ${dimCenterText ? 'is-dimmed' : ''}`}>
                <div>
                  <div className="center-court-heading">
                    <h3 className="center-court-name">{chart.profile.name}</h3>
                    <span className="tag tag-muted">
                      {chart.profile.gender === 'male' ? '乾造' : '坤造'} · 生肖{chart.zodiac}
                    </span>
                  </div>

                  <div className="center-court-facts">
                    <div className="center-fact-row">
                      <span className="center-fact-k">陽曆</span>
                      <span className="center-fact-v font-mono-num">{formatZhDate(chart.solarDate)}</span>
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
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginBottom: 6 }}>
                    生年四化（點擊高亮星曜與解讀）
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
                        <span style={{ color: 'var(--ink-muted)', fontSize: 11 }}>({m.palaceName})</span>
                      </button>
                    ))}
                  </div>

                  {density !== 'overview' && scope !== 'natal' && (
                    <div
                      style={{
                        marginTop: 8,
                        paddingTop: 7,
                        borderTop: '1px solid var(--brass-hairline)',
                        fontSize: 11.5,
                        color: 'var(--ink-secondary)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: 4,
                      }}
                    >
                      <span>
                        流運基準：<strong className="font-mono-num">{formatZhDate(chart.horoscope.targetDate)}</strong>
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
        </div>
      </ChartViewport>
    </section>
  );
}
