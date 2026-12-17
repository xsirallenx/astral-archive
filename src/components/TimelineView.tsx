import { useMemo, useState } from 'react';
import { Calendar, Clock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { ZIWEI_PALACE_KNOWLEDGE } from '../data/knowledge';
import { computeDailyObservatory, computeLifeTimeline } from '../engines/transits';
import { computeZiWeiChart, formatPalaceTitle } from '../engines/ziwei';
import type {
  BirthProfile,
  CalculationSettings,
  LifeEvent,
  LifeEventCategory,
} from '../types/archive';
import { TermHint } from './TermHint';

interface TimelineViewProps {
  profile: BirthProfile;
  settings: CalculationSettings;
  lifeEvents: LifeEvent[];
  onAddLifeEvent: (event: LifeEvent) => void;
  onDeleteLifeEvent: (id: string) => void;
  onOpenGlossaryTerm: (termId: string) => void;
}

const EVENT_CATEGORIES: LifeEventCategory[] = [
  '學業',
  '職涯',
  '關係',
  '旅行',
  '創作',
  '轉折',
  '生活',
];

export function TimelineView({
  profile,
  settings,
  lifeEvents,
  onAddLifeEvent,
  onDeleteLifeEvent,
  onOpenGlossaryTerm,
}: TimelineViewProps) {
  const currentYear = new Date().getFullYear();
  const timeline = useMemo(
    () => computeLifeTimeline(profile, settings),
    [profile, settings]
  );

  const [selectedYear, setSelectedYear] = useState<number>(() =>
    Math.max(timeline.birthYear, Math.min(timeline.birthYear + 80, currentYear))
  );
  const [inspectDateStr, setInspectDateStr] = useState<string>(
    () => `${currentYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`
  );

  // New life event form state
  const [evDate, setEvDate] = useState<string>(
    () => `${currentYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`
  );
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<LifeEventCategory>('轉折');
  const [evMood, setEvMood] = useState('');
  const [evDecision, setEvDecision] = useState('');
  const [evNotes, setEvNotes] = useState('');

  const nominalAge = Math.max(1, selectedYear - timeline.birthYear + 1);
  const currentNominalAge = Math.max(1, currentYear - timeline.birthYear + 1);

  const activeDecadal = useMemo(
    () =>
      timeline.decadals.find((d) => nominalAge >= d.ageStart && nominalAge <= d.ageEnd) ??
      timeline.decadals[0],
    [timeline.decadals, nominalAge]
  );

  const yearZiWei = useMemo(
    () => computeZiWeiChart(profile, settings.ziwei, new Date(selectedYear, 5, 15)),
    [profile, settings.ziwei, selectedYear]
  );

  const yearSkySnapshot = useMemo(
    () => computeDailyObservatory(profile, settings, inspectDateStr),
    [profile, settings, inspectDateStr]
  );

  const profileEvents = useMemo(
    () =>
      lifeEvents
        .filter((e) => e.profileId === profile.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [lifeEvents, profile.id]
  );

  const handleJumpYear = (year: number, fullDate?: string) => {
    setSelectedYear(year);
    setInspectDateStr(fullDate ?? `${year}-06-15`);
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
  };

  const yearlyPalace = yearZiWei.palaces[yearZiWei.horoscope.yearly.palaceIndex];
  const yearlyPalaceEntry = yearlyPalace ? ZIWEI_PALACE_KNOWLEDGE[yearlyPalace.name] : null;
  const decadalPalaceEntry = activeDecadal ? ZIWEI_PALACE_KNOWLEDGE[activeDecadal.palaceName] : null;
  const mutagenLabels = ['祿', '權', '科', '忌'] as const;

  return (
    <div className="phase2-stack animate-enter">
      {/* Header */}
      <div className="workspace-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">LIFE CORRIDOR · 人生長廊與星辰紀事軸</div>
          <h1 className="workspace-h1" style={{ marginTop: 4 }}>
            {profile.name} 的人生長廊
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
            拖曳時間軸橫跨過去、現在與未來，同步觀照紫微十年大限、流年與西洋重要行星週期，並把屬於你的真實人生事件典藏在星辰座標之上。
          </p>
        </div>
        <TermHint termId="daxian" label="大限與流年說明" onOpenTerm={onOpenGlossaryTerm} />
      </div>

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
            onClick={() => handleJumpYear(currentYear)}
          >
            <Clock size={13} /> 回到今年（{currentYear}）
          </button>
        </div>

        {/* Scrubber Range */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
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
          <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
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
                    {dec.palaceName}大限
                  </strong>
                  <span style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    {dec.majorStars.length > 0 ? dec.majorStars.join('・') : '空宮'}
                  </span>
                  <span className="font-mono-num" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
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
          <div className="eyebrow">EASTERN LENS · {selectedYear} 年紫微階段主題</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 17, color: 'var(--gold-bright)' }}>
            {activeDecadal?.palaceName}大限 × {yearlyPalace?.name}流年
          </h2>
          {decadalPalaceEntry && (
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 12 }}>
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
          <div className="eyebrow">WESTERN LENS · {inspectDateStr} 行運與生命週期</div>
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
                <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                  容許 {t.orb.toFixed(1)}°
                </span>
              </div>
            ))}
            {yearSkySnapshot.transitToNatal.length === 0 && (
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                此時段行運相對平穩，適合依照內在累積穩步推進。
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Life Events Archive CRUD */}
      <section className="folio-panel folio-fiducial phase2-card" aria-label="人生事件紀錄">
        <div>
          <div className="eyebrow">LIFE CHRONICLE · 私人人生事件典藏</div>
          <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
            將重要記憶寫進星辰索引
          </h2>
        </div>

        <form onSubmit={handleSubmitEvent} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '155px 1fr 140px', gap: 10 }}>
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
                placeholder="例如：畢業典禮、入職新團隊、獨自旅行、認識某位重要夥伴..."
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

          <div className="field-group">
            <label className="field-label">心得與私人備註（選填）</label>
            <textarea
              rows={2}
              className="field-textarea"
              placeholder="記錄這個日子值得多年後回頭翻閱的細節..."
              value={evNotes}
              onChange={(e) => setEvNotes(e.target.value)}
            />
          </div>

          <div>
            <button type="submit" id="add-life-event-btn" className="btn">
              <Plus size={14} /> 新增人生事件至時間軸
            </button>
          </div>
        </form>

        {profileEvents.length > 0 && (
          <>
            <hr className="hairline-divider" />
            <div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                已典藏的人生事件（{profileEvents.length} · 點擊跳轉查看當日星象與大限）
              </div>
              <div className="inspector-list">
                {profileEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="synastry-aspect-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => handleJumpYear(Number(ev.date.slice(0, 4)), ev.date)}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong className="font-mono-num" style={{ color: 'var(--gold-bright)' }}>
                          {ev.date}
                        </strong>
                        <span className="tag">{ev.category}</span>
                        <strong>{ev.title}</strong>
                        {ev.mood && <span className="tag tag-muted">{ev.mood}</span>}
                      </div>
                      {(ev.decision || ev.notes) && (
                        <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                          {ev.decision ? `決定：${ev.decision}` : ''}
                          {ev.decision && ev.notes ? ' · ' : ''}
                          {ev.notes ?? ''}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
