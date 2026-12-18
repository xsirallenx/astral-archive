import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { computeDailyObservatory } from '../engines/transits';
import { formatPalaceTitle } from '../engines/ziwei';
import type {
  BirthProfile,
  CalculationSettings,
  JournalAlignment,
  JournalEntry,
} from '../types/archive';
import { formatZhDate } from '../utils/formatters';
import { dateToIsoDate } from './ObservatoryTimeConsole';
import { TermHint } from './TermHint';

interface TodayViewProps {
  profile: BirthProfile;
  settings: CalculationSettings;
  journalEntries: JournalEntry[];
  onSaveJournalEntry: (entry: JournalEntry) => void;
  onDeleteJournalEntry: (id: string) => void;
  onOpenGlossaryTerm: (termId: string) => void;
  observationDate?: Date;
  onChangeObservationDate?: (next: Date) => void;
}

const ALIGNMENT_OPTIONS: Array<{ id: JournalAlignment; label: string }> = [
  { id: 'aligned', label: '有共鳴／符合' },
  { id: 'partial', label: '部分有感' },
  { id: 'not-aligned', label: '不太符合' },
  { id: 'unsure', label: '尚無法判斷' },
];

const MOOD_PRESETS = ['平靜澄明', '思緒活躍', '略有壓力', '靈感湧現', '溫和滿足', '需要獨處'];

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

/**
 * Renders an astronomically accurate lunar phase disc SVG from phaseAngle (0=New, 90=First Qtr, 180=Full, 270=Last Qtr).
 */
function MoonPhaseDisc({ phaseAngle }: { phaseAngle: number }) {
  const a = ((phaseAngle % 360) + 360) % 360;
  const r = 34;
  const cx = 40;
  const cy = 40;
  const waxing = a <= 180;
  const cosPhase = Math.cos((a * Math.PI) / 180);
  const rx = Math.abs(cosPhase) * r;
  // Lit limb on right if waxing, left if waning
  const sweepOuter = waxing ? 1 : 0;
  const sweepInner = waxing ? (a < 90 ? 0 : 1) : a < 270 ? 0 : 1;
  const litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${sweepOuter} ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`;

  return (
    <svg viewBox="0 0 80 80" className="moon-disc-svg" role="img" aria-label={`月相 ${Math.round(a)} 度`}>
      <circle cx={cx} cy={cy} r={r + 4} fill="none" stroke="rgba(223, 196, 141, 0.25)" strokeWidth="0.8" strokeDasharray="2 3" />
      <circle cx={cx} cy={cy} r={r} fill="#0b1122" stroke="rgba(223, 196, 141, 0.48)" strokeWidth="1" />
      {a > 3 && a < 357 && <path d={litPath} fill="#e8d5ab" opacity="0.92" />}
    </svg>
  );
}

export function TodayView({
  profile,
  settings,
  journalEntries,
  onSaveJournalEntry,
  onDeleteJournalEntry,
  onOpenGlossaryTerm,
  observationDate,
  onChangeObservationDate,
}: TodayViewProps) {
  const [localDate, setLocalDate] = useState<string>(() => todayIsoDate());
  const selectedDate = observationDate ? dateToIsoDate(observationDate) : localDate;

  const setSelectedDate = (nextIso: string) => {
    setLocalDate(nextIso);
    if (onChangeObservationDate) {
      const [y, m, d] = nextIso.split('-').map(Number);
      if (y && m && d) {
        const base = observationDate ? new Date(observationDate.getTime()) : new Date();
        base.setFullYear(y, m - 1, d);
        onChangeObservationDate(base);
      }
    }
  };

  const daily = useMemo(
    () => computeDailyObservatory(profile, settings, selectedDate),
    [profile, settings, selectedDate]
  );

  const profileJournal = useMemo(
    () =>
      journalEntries
        .filter((e) => e.profileId === profile.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [journalEntries, profile.id]
  );

  const existingEntry = useMemo(
    () => profileJournal.find((e) => e.date === selectedDate) ?? null,
    [profileJournal, selectedDate]
  );

  const [mood, setMood] = useState('');
  const [summary, setSummary] = useState('');
  const [alignment, setAlignment] = useState<JournalAlignment>('partial');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (existingEntry) {
      setMood(existingEntry.mood);
      setSummary(existingEntry.summary);
      setAlignment(existingEntry.alignment);
    } else {
      setMood('');
      setSummary('');
      setAlignment('partial');
    }
    setSavedNotice(false);
  }, [existingEntry, selectedDate]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() && !mood.trim()) return;
    const now = new Date().toISOString();
    onSaveJournalEntry({
      id: existingEntry?.id ?? `journal-${profile.id}-${selectedDate}`,
      profileId: profile.id,
      date: selectedDate,
      mood: mood.trim() || '日常觀察',
      summary: summary.trim(),
      alignment,
      createdAt: existingEntry?.createdAt ?? now,
      updatedAt: now,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const sun = daily.skyPlanets.find((p) => p.id === 'sun');
  const moon = daily.skyPlanets.find((p) => p.id === 'moon');
  const mutagenLabels = ['祿', '權', '科', '忌'] as const;

  return (
    <div className="phase2-stack animate-enter">
      {/* Header & Time-Travel Date Switcher */}
      <div className="workspace-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">今日天象與時間旅行</div>
          <h1 className="workspace-h1" style={{ marginTop: 4 }}>
            {profile.name} 的每日星象觀測台
          </h1>
          <div className="workspace-meta" style={{ marginTop: 4 }}>
            <span>農曆 {daily.ziwei.horoscope.lunarDate}</span>
            <span>·</span>
            <span>
              流年 {daily.ziwei.horoscope.yearly.heavenlyStem}
              {daily.ziwei.horoscope.yearly.earthlyBranch} · 流月 {daily.ziwei.horoscope.monthly.heavenlyStem}
              {daily.ziwei.horoscope.monthly.earthlyBranch} · 流日 {daily.ziwei.horoscope.daily.heavenlyStem}
              {daily.ziwei.horoscope.daily.earthlyBranch}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSelectedDate(shiftIsoDate(selectedDate, -1))}
          >
            <ChevronLeft size={14} /> 前一日
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={14} color="var(--brass-antique)" />
            <input
              id="today-date-picker"
              type="date"
              className="field-input font-mono-num"
              style={{ padding: '5px 10px', fontSize: 12.5, width: 148 }}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
            />
          </label>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSelectedDate(shiftIsoDate(selectedDate, 1))}
          >
            後一日 <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSelectedDate(todayIsoDate())}
          >
            <RotateCcw size={13} /> 今日
          </button>
        </div>
      </div>

      {/* Hero Celestial Summary Card */}
      <section className="folio-panel folio-fiducial phase2-hero">
        <div className="today-hero-left">
          <MoonPhaseDisc phaseAngle={daily.moonPhase.angle} />
          <div>
            <div className="eyebrow">
              {formatZhDate(selectedDate)} · {daily.moonPhase.name}（照度 {daily.moonPhase.illuminationPercent}%）
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {sun && (
                <span className="tag">
                  <span className="astro-glyph">☉</span> 太陽 {sun.sign.name} {sun.formattedDegree}
                </span>
              )}
              {moon && (
                <span className="tag">
                  <span className="astro-glyph">☽</span> 月亮 {moon.sign.name} {moon.formattedDegree}
                </span>
              )}
              <span className="tag">紫微流日：{formatPalaceTitle(daily.dailyPalaceName)}</span>
              {daily.retrogradePlanets.length > 0 ? (
                <span className="tag tag-warning">
                  ℞ 逆行中：{daily.retrogradePlanets.map((p) => p.name).join('・')}
                </span>
              ) : (
                <span className="tag tag-muted">今日主要行星皆為順行</span>
              )}
            </div>
            <p className="today-quote">「{daily.reflectionLine}」</p>
          </div>
        </div>
      </section>

      {/* Three Curated Daily Observation Themes */}
      <section className="phase2-grid-3" aria-label="今日觀察主題">
        {daily.themes.map((t) => (
          <article key={t.title} className="folio-panel phase2-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="eyebrow">今日觀測主題</span>
              <span className="tag font-mono-num">{t.source}</span>
            </div>
            <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 16, color: 'var(--gold-bright)' }}>
              {t.title}
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
              {t.note}
            </p>
          </article>
        ))}
      </section>

      {/* Dual Ephemeris Row: Today's Sky vs Personal Transits + Zi Wei Daily */}
      <div className="phase2-grid-2">
        {/* Left: Today's Real Planetary Positions & Sky Aspects */}
        <section className="folio-panel phase2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div className="eyebrow">當日真實天象</div>
              <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 17 }}>
                行星黃經與逆行狀態
              </h2>
            </div>
            <TermHint termId="retrograde" label="逆行說明" onOpenTerm={onOpenGlossaryTerm} compact />
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="ephemeris-table">
              <thead>
                <tr>
                  <th>天體</th>
                  <th>回歸黃道位置</th>
                  <th>日速</th>
                  <th>狀態</th>
                </tr>
              </thead>
              <tbody>
                {daily.skyPlanets.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="astro-glyph" style={{ color: 'var(--gold-champagne)', marginRight: 6 }}>
                        {p.glyph}
                      </span>
                      {p.name}
                    </td>
                    <td className="font-mono-num">
                      <span className="astro-glyph">{p.sign.glyph}</span> {p.sign.name} {p.formattedDegree}
                    </td>
                    <td className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                      {p.speedDegPerDay >= 0 ? '+' : ''}
                      {p.speedDegPerDay.toFixed(2)}°
                    </td>
                    <td>
                      {p.retrograde ? (
                        <span className="tag tag-warning">℞ 逆行</span>
                      ) : (
                        <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>順行</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {daily.skyAspects.length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                當日天象重要相位（{daily.skyAspects.length}）
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {daily.skyAspects.slice(0, 8).map((a) => (
                  <span key={a.id} className="tag tag-muted font-mono-num">
                    {a.planetAName} {a.type.glyph} {a.planetBName} ({a.orb.toFixed(1)}°)
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: Personal Transits (Western) + Zi Wei Daily/Monthly/Yearly Horoscope */}
        <section className="folio-panel phase2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div className="eyebrow">個人行運與流日</div>
              <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 17 }}>
                行運對本命共振 × 紫微流運
              </h2>
            </div>
            <TermHint termId="daxian" label="流日說明" onOpenTerm={onOpenGlossaryTerm} compact />
          </div>

          {/* Zi Wei Horoscope Summary */}
          <div className="inspector-synthesis-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
              <strong style={{ color: 'var(--gold-bright)' }}>
                <Compass size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                紫微流運座標
              </strong>
              <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--gold-champagne)' }}>
                流年 {daily.yearlyPalaceName} · 流月 {daily.monthlyPalaceName} · 流日 {daily.dailyPalaceName}
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 12 }}>
              <span style={{ color: 'var(--ink-muted)' }}>流日四化：</span>
              {daily.ziwei.horoscope.daily.mutagen.map((starName, idx) => (
                <span key={`${starName}-${idx}`} className="tag">
                  <span className={`mutagen-badge mutagen-${mutagenLabels[idx]}`} style={{ width: 15, height: 15, fontSize: 10 }}>
                    {mutagenLabels[idx]}
                  </span>
                  {starName}
                </span>
              ))}
            </div>
          </div>

          {/* Western Transit-to-Natal List */}
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <span className="eyebrow">西洋行運對 {profile.name} 本命相位（{daily.transitToNatal.length}）</span>
              <TermHint termId="orb" label="容許度" onOpenTerm={onOpenGlossaryTerm} compact />
            </div>
            {daily.transitToNatal.length === 0 ? (
              <div className="tag tag-muted" style={{ padding: '8px 10px', width: '100%' }}>
                這一天沒有緊密的行運主要相位，是相對平靜、適合照著自己步調生活的日子。
              </div>
            ) : (
              <div className="inspector-list">
                {daily.transitToNatal.slice(0, 8).map((t) => (
                  <div key={t.id} className="synastry-aspect-row">
                    <span>
                      <strong style={{ color: 'var(--gold-bright)' }}>
                        行運{t.transitPlanet.name}
                      </strong>{' '}
                      <span className="astro-glyph" style={{ color: 'var(--gold-champagne)' }}>
                        {t.type.glyph}
                      </span>{' '}
                      本命{t.natalPlanet.name}（{t.type.name}）
                    </span>
                    <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      {t.orb.toFixed(1)}° · {t.applying ? '入相' : '出相'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Observation Journal (命理觀察日記) */}
      <section className="folio-panel folio-fiducial phase2-card" aria-label="命理觀察日記">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <BookMarked size={12} /> OBSERVATION JOURNAL · 命理觀察日記
            </div>
            <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
              記錄 {selectedDate} 的真實感受與對照
            </h2>
          </div>
          <span className="tag tag-muted">誠實記錄「符合／不符合／無法判斷」，累積自己的長期觀星實證</span>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>快速心情標記：</span>
            {MOOD_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                className={`filter-pill ${mood === m ? 'is-on' : ''}`}
                onClick={() => setMood(m)}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="ledger-grid-2">
            <div className="field-group">
              <label htmlFor="journal-mood" className="field-label">
                今日心情關鍵詞
              </label>
              <input
                id="journal-mood"
                type="text"
                className="field-input"
                placeholder="例如：平靜專注、有點焦躁、靈感很好"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
              />
            </div>

            <div className="field-group">
              <span className="field-label">與今日天象／流日解讀的對照體感</span>
              <div className="alignment-pill-row">
                {ALIGNMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`filter-pill ${alignment === opt.id ? 'is-on' : ''}`}
                    onClick={() => setAlignment(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="journal-summary" className="field-label">
              實際發生的事件、想法與觀察備註
            </label>
            <textarea
              id="journal-summary"
              rows={3}
              className="field-textarea"
              placeholder="寫下今天發生的關鍵小事或心境變化，日後隨時可以回到這個日期對照當時的天象與紫微流日..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="submit" id="save-journal-btn" className="btn">
              <Sparkles size={14} /> {existingEntry ? '更新本日日記' : '儲存至觀察手札'}
            </button>
            {savedNotice && (
              <span style={{ fontSize: 12, color: 'var(--gold-bright)' }}>
                已儲存 {selectedDate} 的觀察紀錄！
              </span>
            )}
          </div>
        </form>

        {profileJournal.length > 0 && (
          <>
            <hr className="hairline-divider" />
            <div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                已留存的觀察日記（{profileJournal.length} 篇 · 點擊可回到該日天象）
              </div>
              <div className="inspector-list">
                {profileJournal.slice(0, 8).map((entry) => (
                  <div
                    key={entry.id}
                    className="synastry-aspect-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedDate(entry.date)}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong className="font-mono-num" style={{ color: 'var(--gold-bright)' }}>
                          {entry.date}
                        </strong>
                        <span className="tag">{entry.mood}</span>
                        <span className="tag tag-muted">
                          {ALIGNMENT_OPTIONS.find((o) => o.id === entry.alignment)?.label}
                        </span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                        {entry.summary}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteJournalEntry(entry.id);
                      }}
                      aria-label="刪除日記"
                    >
                      <Trash2 size={13} />
                    </button>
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
