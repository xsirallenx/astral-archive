import { useMemo, useState } from 'react';
import { BookOpen, Calendar, Clock, Compass, Download, Plus, Sparkles, Trash2, Users } from 'lucide-react';
import { ZIWEI_PALACE_KNOWLEDGE } from '../data/knowledge';
import {
  computeDailyObservatory,
  computeLifeTimeline,
  computeTransitForecast,
} from '../engines/transits';
import { computeZiWeiChart, formatPalaceTitle } from '../engines/ziwei';
import type {
  BirthProfile,
  CalculationSettings,
  JournalEntry,
  LifeEvent,
  LifeEventCategory,
} from '../types/archive';
import { formatZhDate } from '../utils/formatters';
import { dateToIsoDate } from './ObservatoryTimeConsole';
import { TermHint } from './TermHint';

interface TimelineViewProps {
  profile: BirthProfile;
  profiles?: BirthProfile[];
  settings: CalculationSettings;
  lifeEvents: LifeEvent[];
  journalEntries?: JournalEntry[];
  onAddLifeEvent: (event: LifeEvent) => void;
  onDeleteLifeEvent: (id: string) => void;
  onOpenGlossaryTerm: (termId: string) => void;
  observationDate?: Date;
  onChangeObservationDate?: (next: Date) => void;
  onInspectDateInChart?: (date: Date) => void;
}

const ALIGNMENT_LABEL: Record<string, string> = {
  aligned: '高度契合',
  partial: '部分吻合',
  'not-aligned': '不太相符',
  unsure: '尚難判斷',
};

const EVENT_CATEGORIES: LifeEventCategory[] = [
  '求學',
  '畢業',
  '工作',
  '轉職',
  '入伍',
  '旅行',
  '搬家',
  '認識重要的人',
  '感情關係變化',
  '其他自訂事件',
];

export function TimelineView({
  profile,
  profiles = [],
  settings,
  lifeEvents,
  journalEntries = [],
  onAddLifeEvent,
  onDeleteLifeEvent,
  onOpenGlossaryTerm,
  observationDate,
  onChangeObservationDate,
  onInspectDateInChart,
}: TimelineViewProps) {
  const currentYear = new Date().getFullYear();
  const [viewTab, setViewTab] = useState<'corridor' | 'almanac'>('corridor');
  const timeline = useMemo(
    () => computeLifeTimeline(profile, settings),
    [profile, settings]
  );

  const [localYear, setLocalYear] = useState<number>(() =>
    Math.max(timeline.birthYear, Math.min(timeline.birthYear + 80, currentYear))
  );
  const [localDateStr, setLocalDateStr] = useState<string>(
    () =>
      `${currentYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`
  );

  // Sync directly with the shared Global Observation Time Console when provided
  const inspectDateStr = observationDate ? dateToIsoDate(observationDate) : localDateStr;
  const rawObsYear = observationDate ? observationDate.getFullYear() : localYear;
  const selectedYear = Math.max(timeline.birthYear, Math.min(timeline.birthYear + 80, rawObsYear));

  // New life event form state
  const [evDate, setEvDate] = useState<string>(() => inspectDateStr);
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<LifeEventCategory>('工作');
  const [evMood, setEvMood] = useState('');
  const [evDecision, setEvDecision] = useState('');
  const [evNotes, setEvNotes] = useState('');
  const [evObservationNote, setEvObservationNote] = useState('');
  const [evRelatedIds, setEvRelatedIds] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const nominalAge = Math.max(1, selectedYear - timeline.birthYear + 1);
  const currentNominalAge = Math.max(1, currentYear - timeline.birthYear + 1);

  const activeDecadal = useMemo(
    () =>
      timeline.decadals.find((d) => nominalAge >= d.ageStart && nominalAge <= d.ageEnd) ??
      timeline.decadals[0],
    [timeline.decadals, nominalAge]
  );

  const activeObsDateObj = useMemo(() => {
    const [y, m, d] = inspectDateStr.split('-').map(Number);
    return new Date(y || selectedYear, (m || 6) - 1, d || 15, 12, 0, 0);
  }, [inspectDateStr, selectedYear]);

  const yearZiWei = useMemo(
    () => computeZiWeiChart(profile, settings.ziwei, activeObsDateObj),
    [profile, settings.ziwei, activeObsDateObj]
  );

  const yearSkySnapshot = useMemo(
    () => computeDailyObservatory(profile, settings, inspectDateStr),
    [profile, settings, inspectDateStr]
  );

  // Stage 5: Personal Annual Almanac deterministic calculation (computed lazily in almanac tab)
  const yearlyForecast = useMemo(
    () =>
      viewTab === 'almanac'
        ? computeTransitForecast(profile, settings, `${selectedYear}-01-01`, 'year')
        : null,
    [viewTab, profile, settings, selectedYear]
  );

  const yearEvents = useMemo(
    () =>
      lifeEvents
        .filter((e) => e.profileId === profile.id && e.date.startsWith(String(selectedYear)))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [lifeEvents, profile.id, selectedYear]
  );

  const yearJournals = useMemo(
    () =>
      journalEntries
        .filter((j) => j.profileId === profile.id && j.date.startsWith(String(selectedYear)))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [journalEntries, profile.id, selectedYear]
  );

  const yearCycles = useMemo(
    () => timeline.westernCycles.filter((c) => Math.abs(c.year - selectedYear) <= 1),
    [timeline.westernCycles, selectedYear]
  );

  const profileEvents = useMemo(
    () =>
      lifeEvents
        .filter((e) => e.profileId === profile.id)
        .filter((e) => categoryFilter === 'all' || e.category === categoryFilter)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [lifeEvents, profile.id, categoryFilter]
  );

  const allProfileEventCount = useMemo(
    () => lifeEvents.filter((e) => e.profileId === profile.id).length,
    [lifeEvents, profile.id]
  );

  const otherProfiles = useMemo(
    () => profiles.filter((p) => p.id !== profile.id),
    [profiles, profile.id]
  );

  const handleJumpYear = (year: number, fullDate?: string) => {
    const targetIso = fullDate ?? `${year}-${inspectDateStr.slice(5, 10) || '06-15'}`;
    setLocalYear(year);
    setLocalDateStr(targetIso);
    if (onChangeObservationDate) {
      const [y, m, d] = targetIso.split('-').map(Number);
      const next = observationDate ? new Date(observationDate.getTime()) : new Date();
      next.setFullYear(y || year, (m || 6) - 1, Math.min(d || 15, 28));
      onChangeObservationDate(next);
    }
  };

  const toggleRelatedProfile = (id: string) => {
    setEvRelatedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evDate) return;
    onAddLifeEvent({
      id: `life-ev-${Date.now()}`,
      profileId: profile.id,
      date: evDate,
      title: evTitle.trim(),
      category: evCategory,
      mood: evMood.trim() || undefined,
      decision: evDecision.trim() || undefined,
      notes: evNotes.trim() || undefined,
      relatedProfileIds: evRelatedIds.length > 0 ? evRelatedIds : undefined,
      observationNote: evObservationNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
    const yr = Number(evDate.slice(0, 4));
    if (yr >= timeline.birthYear && yr <= timeline.birthYear + 85) {
      handleJumpYear(yr, evDate);
    }
    setEvTitle('');
    setEvMood('');
    setEvDecision('');
    setEvNotes('');
    setEvObservationNote('');
    setEvRelatedIds([]);
  };

  const yearlyPalace = yearZiWei.palaces[yearZiWei.horoscope.yearly.palaceIndex];
  const yearlyPalaceEntry = yearlyPalace ? ZIWEI_PALACE_KNOWLEDGE[yearlyPalace.name] : null;
  const decadalPalaceEntry = activeDecadal ? ZIWEI_PALACE_KNOWLEDGE[activeDecadal.palaceName] : null;
  const mutagenLabels = ['祿', '權', '科', '忌'] as const;

  const handleExportAlmanacMarkdown = () => {
    const forecast =
      yearlyForecast ?? computeTransitForecast(profile, settings, `${selectedYear}-01-01`, 'year');
    const lines: string[] = [
      `# 《星籍 Astral Archive》個人命理年鑑 — ${profile.name}（${selectedYear} 年）`,
      '',
      `> 匯出日期：${formatZhDate(dateToIsoDate(new Date()))}  `,
      `> 出生資料：${formatZhDate(profile.birthDate)} ${profile.timeUnknown ? '（時辰不明）' : profile.birthTime} · ${profile.birthPlace.name}  `,
      `> 觀測年度：西元 ${selectedYear} 年（虛歲 ${nominalAge} 歲）  `,
      `> 計算聲明：本年鑑之星象與曆法均由本地引擎依真實天文星曆與固定派別規則解算；真實人生事件與觀測筆記獨立分區呈現，不混淆命理象徵與已發生事實。`,
      '',
      '---',
      '',
      '## 一、紫微斗數年度流運',
      '',
      `- **所處大限**：${activeDecadal ? `${formatPalaceTitle(activeDecadal.palaceName)}（${activeDecadal.heavenlyStem}${activeDecadal.earthlyBranch}，${activeDecadal.ageStart}–${activeDecadal.ageEnd} 歲）` : '—'}`,
      `- **流年命宮**：${yearlyPalace ? `${formatPalaceTitle(yearlyPalace.name)}（${yearZiWei.horoscope.yearly.heavenlyStem}${yearZiWei.horoscope.yearly.earthlyBranch}）` : '—'}`,
      `- **流年四化**：${yearZiWei.horoscope.yearly.mutagen.map((s, i) => `化${mutagenLabels[i]}：${s}`).join(' ／ ')}`,
      ...(decadalPalaceEntry ? [`- **十年大限主舞台**：${decadalPalaceEntry.summary}`] : []),
      ...(yearlyPalaceEntry ? [`- **本年焦點主題**：${yearlyPalaceEntry.manifestation}`] : []),
      '',
      '### 十二流月節奏',
      ...forecast.ziweiPulses.map((p) => `- ${p.label}（${p.stemBranch}）：落於本命「${p.palaceName}」`),
      '',
      '---',
      '',
      '## 二、西洋占星年度行運與週期',
      '',
      ...(yearCycles.length > 0
        ? [
            '### 重大生命週期',
            ...yearCycles.map((c) => `- **${c.title}**（${c.year}）：${c.description}`),
            '',
          ]
        : []),
      '### 年度重點外行星行運高峰',
      ...(forecast.transitPeaks.length > 0
        ? forecast.transitPeaks.map(
            (pk) =>
              `- **${formatZhDate(pk.date)}**｜行運${pk.transitPlanet.name} ${pk.aspect.glyph} 本命${pk.natalPlanet.name}（${pk.aspect.name}，容許 ${pk.orb.toFixed(1)}°）— ${pk.note}`
          )
        : ['- 本年度無嚴格容許度內之主要外行星精準相位高峰。']),
      '',
      '### 行星逆行觀測窗',
      ...(forecast.retrogrades.length > 0
        ? forecast.retrogrades.map(
            (r) => `- ${r.planetGlyph} **${r.planetName}逆行**：${formatZhDate(r.startDate)} ～ ${formatZhDate(r.endDate)}`
          )
        : ['- 本年度採樣點未見長期外行星逆行區間。']),
      '',
      '### 年度新月與滿月',
      ...forecast.lunarPeaks.map(
        (l) => `- ${formatZhDate(l.date)}｜${l.phase}於 ${l.signGlyph} ${l.signName} ${l.degree}`
      ),
      '',
      '---',
      '',
      '## 三、真實人生事件紀錄（與命理計算獨立典藏）',
      '',
      ...(yearEvents.length > 0
        ? yearEvents.flatMap((ev) => [
            `### ${formatZhDate(ev.date)} · [${ev.category}] ${ev.title}`,
            ...(ev.mood ? [`- 心情體感：${ev.mood}`] : []),
            ...(ev.decision ? [`- 重要決定：${ev.decision}`] : []),
            ...(ev.notes ? [`- 事件細節：${ev.notes}`] : []),
            ...(ev.observationNote ? [`- 個人星象觀測筆記：${ev.observationNote}`] : []),
            '',
          ])
        : ['（尚未於本年度記錄真實人生事件，可隨時至「人生時間軸」補登。）', '']),
      '---',
      '',
      '## 四、年度命理觀測日誌',
      '',
      ...(yearJournals.length > 0
        ? yearJournals.map(
            (j) =>
              `- **${formatZhDate(j.date)}**［${ALIGNMENT_LABEL[j.alignment] ?? j.alignment}${j.mood ? ` · ${j.mood}` : ''}］：${j.summary}`
          )
        : ['（本年度尚無每日觀測日誌紀錄，可於「今日天象」寫下日常觀察。）']),
      '',
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `星籍個人年鑑-${profile.name}-${selectedYear}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="phase2-stack animate-enter">
      {/* Header */}
      <div className="workspace-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">
            {viewTab === 'almanac' ? '個人命理年鑑與年度典藏冊' : '人生長廊與星辰紀事軸'}
          </div>
          <h1 className="workspace-h1" style={{ marginTop: 4 }}>
            {viewTab === 'almanac'
              ? `${profile.name} 的 ${selectedYear} 個人命理年鑑`
              : `${profile.name} 的人生長廊`}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>
            {viewTab === 'almanac'
              ? '完整彙整指定西元年的紫微流運、西洋年度外行星行運高峰、真實人生事件與觀測日誌，支援一鍵匯出典藏年鑑。'
              : '與全站天文鐘同步連動：拖曳年份或點擊任何過往人生事件，即可回到當日的紫微大限、流年與西洋行運星象。'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="segmented" role="tablist" aria-label="人生長廊視圖切換">
            <button
              type="button"
              id="timeline-tab-corridor"
              role="tab"
              aria-selected={viewTab === 'corridor'}
              className={`segmented-btn ${viewTab === 'corridor' ? 'is-active' : ''}`}
              onClick={() => setViewTab('corridor')}
            >
              人生時間軸
            </button>
            <button
              type="button"
              id="timeline-tab-almanac"
              role="tab"
              aria-selected={viewTab === 'almanac'}
              className={`segmented-btn ${viewTab === 'almanac' ? 'is-active' : ''}`}
              onClick={() => setViewTab('almanac')}
            >
              <BookOpen size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
              個人命理年鑑
            </button>
          </div>
          {onInspectDateInChart && (
            <button
              type="button"
              id="timeline-open-in-chart-btn"
              className="btn btn-sm"
              onClick={() => onInspectDateInChart(activeObsDateObj)}
              title="帶著目前觀測日期前往個人命盤查看完整盤面與流運"
            >
              <Compass size={13} /> 前往此日個人命盤 →
            </button>
          )}
          <TermHint termId="daxian" label="大限與流年說明" onOpenTerm={onOpenGlossaryTerm} />
        </div>
      </div>

      {viewTab === 'almanac' && yearlyForecast ? (
        <div className="phase2-stack animate-enter" id="personal-annual-almanac">
          {/* Almanac Year Selector & Export Bar */}
          <section className="folio-panel folio-fiducial phase2-card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleJumpYear(Math.max(timeline.birthYear, selectedYear - 1))}
                >
                  ← {Math.max(timeline.birthYear, selectedYear - 1)}
                </button>
                <span
                  className="font-mono-num"
                  style={{ fontSize: 26, color: 'var(--gold-bright)', fontWeight: 500, minWidth: 74, textAlign: 'center' }}
                >
                  {selectedYear}
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleJumpYear(Math.min(timeline.birthYear + 80, selectedYear + 1))}
                >
                  {Math.min(timeline.birthYear + 80, selectedYear + 1)} →
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleJumpYear(currentYear, dateToIsoDate(new Date()))}
                >
                  <Clock size={12} /> 今年 ({currentYear})
                </button>
              </div>

              <button
                type="button"
                id="export-almanac-md-btn"
                className="btn btn-ceremony btn-sm"
                onClick={handleExportAlmanacMarkdown}
                title="匯出本年度紫微流運、西洋行運高峰、人生事件與日誌為 Markdown 典藏檔"
              >
                <Download size={14} /> 匯出年度年鑑 (.md)
              </button>
            </div>

            {/* 4 Archival Annual KPI Cards */}
            <div className="almanac-stat-strip">
              <div className="almanac-stat-card">
                <div className="eyebrow">觀測年份與虛歲</div>
                <strong className="font-mono-num" style={{ fontSize: 20, color: 'var(--gold-bright)' }}>
                  {selectedYear} · 虛歲 {nominalAge}
                </strong>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {yearZiWei.horoscope.yearly.heavenlyStem}
                  {yearZiWei.horoscope.yearly.earthlyBranch}流年
                </span>
              </div>

              <div className="almanac-stat-card">
                <div className="eyebrow">紫微大限 × 流年</div>
                <strong className="font-serif-zh" style={{ fontSize: 16, color: 'var(--ink-ivory)' }}>
                  {activeDecadal ? formatPalaceTitle(activeDecadal.palaceName) : '—'} ×{' '}
                  {yearlyPalace ? formatPalaceTitle(yearlyPalace.name) : '—'}
                </strong>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  流年四化：{yearZiWei.horoscope.yearly.mutagen.map((s, i) => `${mutagenLabels[i]}${s}`).join(' · ')}
                </span>
              </div>

              <div className="almanac-stat-card">
                <div className="eyebrow">本年真實事件紀錄</div>
                <strong className="font-mono-num" style={{ fontSize: 20, color: 'var(--ink-ivory)' }}>
                  {yearEvents.length} 筆
                </strong>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  與星象計算獨立分開儲存
                </span>
              </div>

              <div className="almanac-stat-card">
                <div className="eyebrow">本年觀測日誌</div>
                <strong className="font-mono-num" style={{ fontSize: 20, color: 'var(--ink-ivory)' }}>
                  {yearJournals.length} 篇
                </strong>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  外行星行運高峰 {yearlyForecast.transitPeaks.length} 個
                </span>
              </div>
            </div>
          </section>

          {/* East & West Annual Compendium */}
          <div className="phase2-grid-2">
            {/* Eastern Zi Wei Annual Compendium */}
            <section className="folio-panel phase2-card">
              <div className="eyebrow">紫微斗數 · {selectedYear} 年度流運總覽</div>
              <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18, color: 'var(--gold-bright)' }}>
                {activeDecadal ? formatPalaceTitle(activeDecadal.palaceName) : ''}大限（
                {activeDecadal?.ageStart}–{activeDecadal?.ageEnd}歲） ×{' '}
                {yearlyPalace ? formatPalaceTitle(yearlyPalace.name) : ''}流年
              </h2>

              {decadalPalaceEntry && (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
                  <strong style={{ color: 'var(--ink-ivory)' }}>大限底層主題：</strong>
                  {decadalPalaceEntry.summary}
                </p>
              )}

              {yearlyPalaceEntry && (
                <div className="inspector-tip-box">
                  <strong style={{ color: 'var(--gold-champagne)' }}>
                    {selectedYear} 年度焦點（{yearlyPalaceEntry.title}）：
                  </strong>
                  {yearlyPalaceEntry.manifestation}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 12.5 }}>
                <span style={{ color: 'var(--ink-muted)' }}>流年四化：</span>
                {yearZiWei.horoscope.yearly.mutagen.map((starName, idx) => (
                  <span key={`alm-${starName}-${idx}`} className="tag">
                    <span className={`mutagen-badge mutagen-${mutagenLabels[idx]}`} style={{ width: 15, height: 15, fontSize: 10 }}>
                      {mutagenLabels[idx]}
                    </span>
                    {starName}
                  </span>
                ))}
              </div>

              <div>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  {selectedYear} 年十二流月宮位節奏（點擊跳至該月）
                </div>
                <div className="forecast-grid">
                  {yearlyForecast.ziweiPulses.map((pulse) => (
                    <button
                      key={pulse.date}
                      type="button"
                      className="synastry-aspect-row"
                      style={{ cursor: 'pointer', textAlign: 'left' }}
                      onClick={() => {
                        handleJumpYear(selectedYear, pulse.date);
                        setViewTab('corridor');
                      }}
                    >
                      <span style={{ color: 'var(--gold-champagne)', fontWeight: 500 }}>
                        {pulse.label}（{pulse.stemBranch}）
                      </span>
                      <strong className="font-serif-zh" style={{ color: 'var(--ink-ivory)' }}>
                        {pulse.palaceName}
                      </strong>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Western Annual Transit & Cycle Compendium */}
            <section className="folio-panel phase2-card">
              <div className="eyebrow">西洋占星 · {selectedYear} 年度行運與星象週期</div>
              <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18, color: 'var(--gold-bright)' }}>
                外行星行運高峰、逆行窗與重要月相
              </h2>

              {yearCycles.map((c) => (
                <div key={`alm-c-${c.id}`} className="inspector-synthesis-box">
                  <strong style={{ color: 'var(--gold-bright)' }}>
                    <span className="astro-glyph">{c.planetGlyph}</span> {c.title}
                  </strong>
                  <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    {c.description}
                  </p>
                </div>
              ))}

              {yearlyForecast.retrogrades.length > 0 && (
                <div>
                  <div className="eyebrow" style={{ marginBottom: 6 }}>本年行星逆行觀測窗</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {yearlyForecast.retrogrades.map((r) => (
                      <span key={r.planetId} className="tag tag-muted" style={{ color: '#dfa69c' }}>
                        <span className="astro-glyph">{r.planetGlyph}</span> {r.planetName}逆行{' '}
                        <span className="font-mono-num">
                          {r.startDate.slice(5)}～{r.endDate.slice(5)}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="eyebrow" style={{ marginBottom: 6 }}>
                  年度重要行運高峰（點擊日期跳轉觀測）
                </div>
                <div className="inspector-list" style={{ maxHeight: 310, overflowY: 'auto' }}>
                  {yearlyForecast.transitPeaks.map((pk) => (
                    <button
                      key={pk.id}
                      type="button"
                      className="synastry-aspect-row"
                      style={{ cursor: 'pointer', textAlign: 'left', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}
                      onClick={() => {
                        handleJumpYear(selectedYear, pk.date);
                        if (onInspectDateInChart) {
                          const [py, pm, pd] = pk.date.split('-').map(Number);
                          onInspectDateInChart(new Date(py, pm - 1, pd, 12, 0, 0));
                        }
                      }}
                    >
                      <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ color: 'var(--ink-ivory)', fontSize: 13 }}>
                          <span className="font-mono-num" style={{ color: 'var(--gold-champagne)', marginRight: 6 }}>
                            {formatZhDate(pk.date)}
                          </span>
                          行運{pk.transitPlanet.name} {pk.aspect.glyph} 本命{pk.natalPlanet.name}（{pk.aspect.name}）
                        </strong>
                        <span className="font-mono-num" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          容許 {pk.orb.toFixed(1)}°
                        </span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{pk.note}</span>
                    </button>
                  ))}
                  {yearlyForecast.transitPeaks.length === 0 && (
                    <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      本年度外行星行運平穩，未觸發狹窄容許度之精準對位。
                    </span>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Strictly Separated Real-Life Year Chronicle & Journal Entries */}
          <div className="phase2-grid-2">
            <section className="folio-panel phase2-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div className="eyebrow">真實人生紀事（獨立典藏區）</div>
                  <h3 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 16 }}>
                    {selectedYear} 年已記錄的人生事件（{yearEvents.length}）
                  </h3>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setViewTab('corridor')}
                >
                  <Plus size={12} /> 前往補登事件
                </button>
              </div>
              {yearEvents.length > 0 ? (
                <div className="inspector-list">
                  {yearEvents.map((ev) => (
                    <div key={ev.id} className="synastry-aspect-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong className="font-mono-num" style={{ color: 'var(--gold-bright)' }}>
                          {formatZhDate(ev.date)}
                        </strong>
                        <span className="tag">{ev.category}</span>
                        <strong>{ev.title}</strong>
                      </div>
                      {(ev.decision || ev.notes) && (
                        <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                          {ev.decision ? `決定：${ev.decision}` : ''}
                          {ev.decision && ev.notes ? ' · ' : ''}
                          {ev.notes ?? ''}
                        </div>
                      )}
                      {ev.observationNote && (
                        <div style={{ fontSize: 12, color: 'var(--gold-champagne)' }}>
                          觀測筆記：{ev.observationNote}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)', lineHeight: 1.7 }}>
                  目前尚未在 {selectedYear} 年建立真實人生事件。切換回「人生時間軸」即可補登該年重要時刻，與當年星象對照保存。
                </p>
              )}
            </section>

            <section className="folio-panel phase2-card">
              <div className="eyebrow">日常觀測紀錄彙整</div>
              <h3 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 16 }}>
                {selectedYear} 年命理觀測日誌（{yearJournals.length}）
              </h3>
              {yearJournals.length > 0 ? (
                <div className="inspector-list">
                  {yearJournals.map((j) => (
                    <div key={j.id} className="synastry-aspect-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong className="font-mono-num" style={{ color: 'var(--gold-champagne)' }}>
                          {formatZhDate(j.date)}
                        </strong>
                        <span className="tag tag-muted">{ALIGNMENT_LABEL[j.alignment] ?? j.alignment}</span>
                        {j.mood && <span className="tag">{j.mood}</span>}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                        {j.summary}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)', lineHeight: 1.7 }}>
                  {selectedYear} 年尚無每日觀測日誌。於「今日天象」寫下日常感受與對照標記後，將會自動彙整進對應年份的年鑑中。
                </p>
              )}
            </section>
          </div>
        </div>
      ) : (
        <>
          {/* Interactive Year Scrubber + Zi Wei Decadal Corridor */}
      <section className="folio-panel folio-fiducial phase2-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <span className="font-mono-num" style={{ fontSize: 28, color: 'var(--gold-bright)', fontWeight: 500 }}>
              {selectedYear}
            </span>
            <span className="tag font-mono-num">{formatZhDate(inspectDateStr)}</span>
            <span className="tag">虛歲 {nominalAge} 歲</span>
            {activeDecadal && (
              <span className="tag tag-muted">
                大限：{formatPalaceTitle(activeDecadal.palaceName)}（{activeDecadal.ageStart}–{activeDecadal.ageEnd}歲）
              </span>
            )}
            {yearlyPalace && (
              <span className="tag">
                流年：{yearZiWei.horoscope.yearly.heavenlyStem}
                {yearZiWei.horoscope.yearly.earthlyBranch} · {formatPalaceTitle(yearlyPalace.name)}
              </span>
            )}
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleJumpYear(currentYear, dateToIsoDate(new Date()))}
          >
            <Clock size={13} /> 回到今年（{currentYear}）
          </button>
        </div>

        {/* Scrubber Range */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="font-mono-num" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
            {timeline.birthYear}
          </span>
          <input
            id="life-year-slider"
            type="range"
            min={timeline.birthYear}
            max={timeline.birthYear + 80}
            value={selectedYear}
            onChange={(e) => handleJumpYear(Number(e.target.value))}
            style={{ flex: 1, accentColor: '#DFC48D', cursor: 'pointer' }}
            aria-label="選擇人生年份"
          />
          <span className="font-mono-num" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
            {timeline.birthYear + 80}
          </span>
        </div>

        {/* Zi Wei Decadal Blocks Horizontal Rail */}
        <div>
          <div className="eyebrow" style={{ marginBottom: 6 }}>
            紫微十年大限長廊（點擊切換人生階段）
          </div>
          <div className="corridor-rail">
            {timeline.decadals.slice(0, 8).map((dec) => {
              const isSelected = activeDecadal?.palaceIndex === dec.palaceIndex;
              const isNow = currentNominalAge >= dec.ageStart && currentNominalAge <= dec.ageEnd;
              return (
                <button
                  key={dec.palaceIndex}
                  type="button"
                  className={`decadal-card ${isSelected ? 'is-active' : ''} ${isNow ? 'is-current-age' : ''}`}
                  onClick={() => handleJumpYear(Math.max(timeline.birthYear, dec.yearStart))}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--gold-champagne)' }}>
                      {dec.ageStart}–{dec.ageEnd}歲
                    </span>
                    <span className="font-serif-zh" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      {dec.heavenlyStem}
                      {dec.earthlyBranch}
                    </span>
                  </div>
                  <strong className="font-serif-zh" style={{ fontSize: 15, color: 'var(--ink-ivory)' }}>
                    {formatPalaceTitle(dec.palaceName)}大限
                  </strong>
                  <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                    {dec.majorStars.length > 0 ? dec.majorStars.join('・') : '空宮'}
                  </span>
                  <span className="font-mono-num" style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>
                    {dec.yearStart}–{dec.yearEnd}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Western Major Life Cycle Milestones */}
        <div>
          <div className="eyebrow" style={{ marginBottom: 6 }}>
            西洋占星重大週期里程碑（依真實天文星曆計算 · 點擊跳轉年份）
          </div>
          <div className="cycle-chip-row">
            {timeline.westernCycles.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`filter-pill ${Math.abs(selectedYear - c.year) <= 1 ? 'is-on' : ''}`}
                onClick={() => handleJumpYear(c.year)}
                title={c.description}
              >
                <span className="astro-glyph" style={{ color: 'var(--gold-champagne)' }}>
                  {c.planetGlyph}
                </span>
                <span>
                  {c.year} · {c.title}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Selected Year Dual Lens Inspection */}
      <div className="phase2-grid-2">
        <section className="folio-panel phase2-card">
          <div className="eyebrow">{selectedYear} 年紫微階段主題（純曆法計算）</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 17, color: 'var(--gold-bright)' }}>
            {activeDecadal ? formatPalaceTitle(activeDecadal.palaceName) : ''}大限 ×{' '}
            {yearlyPalace ? formatPalaceTitle(yearlyPalace.name) : ''}流年
          </h2>
          {decadalPalaceEntry && (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
              <strong style={{ color: 'var(--ink-ivory)' }}>十年主舞台（{decadalPalaceEntry.title}）：</strong>
              {decadalPalaceEntry.summary}
            </p>
          )}
          {yearlyPalaceEntry && (
            <div className="inspector-tip-box">
              <strong style={{ color: 'var(--gold-champagne)' }}>
                {selectedYear} 年度焦點（{yearlyPalaceEntry.title}）：
              </strong>
              {yearlyPalaceEntry.manifestation}
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 12.5 }}>
            <span style={{ color: 'var(--ink-muted)' }}>流年四化：</span>
            {yearZiWei.horoscope.yearly.mutagen.map((starName, idx) => (
              <span key={`${starName}-${idx}`} className="tag">
                <span className={`mutagen-badge mutagen-${mutagenLabels[idx]}`} style={{ width: 15, height: 15, fontSize: 10 }}>
                  {mutagenLabels[idx]}
                </span>
                {starName}
              </span>
            ))}
          </div>
        </section>

        <section className="folio-panel phase2-card">
          <div className="eyebrow">{formatZhDate(inspectDateStr)} 行運與生命週期（真實星曆）</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 17, color: 'var(--gold-bright)' }}>
            當期外行星行運與週期對照
          </h2>

          {timeline.westernCycles
            .filter((c) => Math.abs(c.year - selectedYear) <= 1)
            .map((c) => (
              <div key={c.id} className="inspector-synthesis-box">
                <strong style={{ color: 'var(--gold-bright)' }}>
                  <span className="astro-glyph">{c.planetGlyph}</span> {c.title}
                </strong>
                <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  {c.description}
                </p>
              </div>
            ))}

          <div className="inspector-list">
            {yearSkySnapshot.transitToNatal.slice(0, 6).map((t) => (
              <div key={t.id} className="synastry-aspect-row">
                <span>
                  行運{t.transitPlanet.name} {t.type.glyph} 本命{t.natalPlanet.name}（{t.type.name}）
                </span>
                <span className="font-mono-num" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  容許 {t.orb.toFixed(1)}°
                </span>
              </div>
            ))}
            {yearSkySnapshot.transitToNatal.length === 0 && (
              <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                此時段行運相對平穩，適合依照內在累積穩步推進。
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Life Events Archive CRUD (Strictly Separated from Astrological Calculations) */}
      <section className="folio-panel folio-fiducial phase2-card" aria-label="人生事件紀錄">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <div className="eyebrow">私人人生事件典藏</div>
            <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
              將真實人生記憶寫進星辰索引
            </h2>
          </div>
          <span className="tag tag-muted">真實事件與命理計算分開儲存</span>
        </div>

        <form onSubmit={handleSubmitEvent} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="synastry-event-form" style={{ display: 'grid', gridTemplateColumns: '155px 1fr 160px', gap: 10 }}>
            <div className="field-group">
              <label htmlFor="life-ev-date" className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Calendar size={12} /> 事件日期
                </span>
              </label>
              <input
                id="life-ev-date"
                type="date"
                required
                className="field-input font-mono-num"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="life-ev-title" className="field-label">
                事件名稱
              </label>
              <input
                id="life-ev-title"
                type="text"
                required
                className="field-input"
                placeholder="例如：大學畢業、入伍報到、轉職新團隊、搬到新城市、認識某位重要夥伴..."
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="life-ev-cat" className="field-label">
                事件分類
              </label>
              <select
                id="life-ev-cat"
                className="field-select"
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value as LifeEventCategory)}
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ledger-grid-2">
            <div className="field-group">
              <label className="field-label">當時心情與體感（選填）</label>
              <input
                type="text"
                className="field-input"
                placeholder="例如：既忐忑又興奮、有種終於卸下包袱的感覺"
                value={evMood}
                onChange={(e) => setEvMood(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label">做出的重要決定（選填）</label>
              <input
                type="text"
                className="field-input"
                placeholder="例如：決定換跑道、開始長期創作計畫"
                value={evDecision}
                onChange={(e) => setEvDecision(e.target.value)}
              />
            </div>
          </div>

          {/* Related People Picker from Star Archive */}
          {otherProfiles.length > 0 && (
            <div className="field-group">
              <label className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Users size={12} /> 相關人物（選填 · 可複選群星名冊人物）
                </span>
              </label>
              <div className="group-chip-picker">
                {otherProfiles.map((p) => {
                  const active = evRelatedIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`filter-pill ${active ? 'is-on' : ''}`}
                      onClick={() => toggleRelatedProfile(p.id)}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="ledger-grid-2">
            <div className="field-group">
              <label className="field-label">事件描述與私人備註（選填）</label>
              <textarea
                rows={2}
                className="field-textarea"
                placeholder="記錄這個日子值得多年後回頭翻閱的真實細節..."
                value={evNotes}
                onChange={(e) => setEvNotes(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label">個人星象觀測筆記（選填 · 與真實事件分開記錄）</label>
              <textarea
                rows={2}
                className="field-textarea"
                placeholder="例如：回看當時土星正好進入十宮，對工作責任特別有感..."
                value={evObservationNote}
                onChange={(e) => setEvObservationNote(e.target.value)}
              />
            </div>
          </div>

          <div>
            <button type="submit" id="add-life-event-btn" className="btn">
              <Plus size={14} /> 新增人生事件至時間軸
            </button>
          </div>
        </form>

        {allProfileEventCount > 0 && (
          <>
            <hr className="hairline-divider" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div className="eyebrow">
                  已典藏的人生事件（{profileEvents.length} · 點擊立即回溯當日星象與全站時間）
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  <button
                    type="button"
                    className={`filter-pill ${categoryFilter === 'all' ? 'is-on' : ''}`}
                    onClick={() => setCategoryFilter('all')}
                  >
                    全部
                  </button>
                  {EVENT_CATEGORIES.filter((cat) =>
                    lifeEvents.some((e) => e.profileId === profile.id && e.category === cat)
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`filter-pill ${categoryFilter === cat ? 'is-on' : ''}`}
                      onClick={() => setCategoryFilter(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="inspector-list">
                {profileEvents.map((ev) => {
                  const relatedNames = (ev.relatedProfileIds ?? [])
                    .map((rid) => profiles.find((p) => p.id === rid)?.name)
                    .filter(Boolean);
                  const isCurrentDate = ev.date === inspectDateStr;
                  return (
                    <div
                      key={ev.id}
                      className={`synastry-aspect-row ${isCurrentDate ? 'is-highlighted' : ''}`}
                      style={{
                        cursor: 'pointer',
                        borderColor: isCurrentDate ? 'var(--brass-hairline-strong)' : undefined,
                      }}
                      onClick={() => handleJumpYear(Number(ev.date.slice(0, 4)), ev.date)}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong className="font-mono-num" style={{ color: 'var(--gold-bright)' }}>
                            {formatZhDate(ev.date)}
                          </strong>
                          <span className="tag">{ev.category}</span>
                          <strong>{ev.title}</strong>
                          {ev.mood && <span className="tag tag-muted">{ev.mood}</span>}
                          {relatedNames.length > 0 && (
                            <span className="tag tag-muted" style={{ color: '#9CC7E8' }}>
                              <Users size={10} /> {relatedNames.join('、')}
                            </span>
                          )}
                        </div>
                        {(ev.decision || ev.notes) && (
                          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                            {ev.decision ? `決定：${ev.decision}` : ''}
                            {ev.decision && ev.notes ? ' · ' : ''}
                            {ev.notes ?? ''}
                          </div>
                        )}
                        {ev.observationNote && (
                          <div style={{ fontSize: 12, color: 'var(--gold-champagne)' }}>
                            觀測筆記：{ev.observationNote}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <span className="tag tag-muted">
                          <Sparkles size={10} /> 回溯星象
                        </span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLifeEvent(ev.id);
                          }}
                          aria-label={`刪除 ${ev.title}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </section>
        </>
      )}
    </div>
  );
}
