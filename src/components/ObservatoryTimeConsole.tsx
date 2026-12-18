import { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { BirthProfile } from '../types/archive';
import { formatZhDate, formatZhDateTime } from '../utils/formatters';

export type TimePlaySpeed = 'day' | 'week' | 'month' | 'year';

interface ObservatoryTimeConsoleProps {
  observationDate: Date;
  realNow: Date;
  activeProfile: BirthProfile;
  isPlaying: boolean;
  playSpeed: TimePlaySpeed;
  onChangeObservationDate: (next: Date) => void;
  onTogglePlay: () => void;
  onChangePlaySpeed: (speed: TimePlaySpeed) => void;
  onResetToNow: () => void;
  onJumpToBirth: () => void;
  onClose?: () => void;
}

export function dateToIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateToTimeStr(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function shiftObservationDate(
  base: Date,
  delta: { days?: number; months?: number; years?: number }
): Date {
  const next = new Date(base.getTime());
  if (delta.years) next.setFullYear(next.getFullYear() + delta.years);
  if (delta.months) next.setMonth(next.getMonth() + delta.months);
  if (delta.days) next.setDate(next.getDate() + delta.days);
  return next;
}

const SPEED_OPTIONS: Array<{ id: TimePlaySpeed; label: string }> = [
  { id: 'day', label: '1日/步' },
  { id: 'week', label: '7日/步' },
  { id: 'month', label: '1月/步' },
  { id: 'year', label: '1年/步' },
];

/**
 * Classical Astronomical Clock & Shared Global Observation Time Console.
 * Drives deterministic ephemeris & Zi Wei horoscope calculations across the entire Observatory.
 */
export function ObservatoryTimeConsole({
  observationDate,
  realNow,
  activeProfile,
  isPlaying,
  playSpeed,
  onChangeObservationDate,
  onTogglePlay,
  onChangePlaySpeed,
  onResetToNow,
  onJumpToBirth,
  onClose,
}: ObservatoryTimeConsoleProps) {
  const obsIso = dateToIsoDate(observationDate);
  const obsTime = dateToTimeStr(observationDate);
  const nowIso = dateToIsoDate(realNow);

  const timeStatus = useMemo(() => {
    if (obsIso === activeProfile.birthDate) {
      return { label: '出生那一刻', tone: 'gold' as const };
    }
    const diffDays = Math.abs(observationDate.getTime() - realNow.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays < 1.1 && obsIso === nowIso) {
      return { label: '即時真實天象', tone: 'live' as const };
    }
    return observationDate.getTime() < realNow.getTime()
      ? { label: '回溯過往觀測', tone: 'travel' as const }
      : { label: '推演未來觀測', tone: 'travel' as const };
  }, [obsIso, nowIso, activeProfile.birthDate, observationDate, realNow]);

  // Scrubber maps across birthYear .. birthYear + 85 in monthly steps (1020 months)
  const birthYear = Math.max(1900, Number(activeProfile.birthDate.slice(0, 4)) || 1990);
  const minYear = Math.min(birthYear, 1950);
  const maxYear = Math.max(birthYear + 85, 2080);
  const totalMonths = (maxYear - minYear) * 12;
  const currentMonthOffset = Math.max(
    0,
    Math.min(
      totalMonths,
      (observationDate.getFullYear() - minYear) * 12 + observationDate.getMonth()
    )
  );

  // Subtle brass astrolabe dial rotation angle derived from day-of-year + hour
  const dayOfYear = Math.floor(
    (observationDate.getTime() - new Date(observationDate.getFullYear(), 0, 0).getTime()) /
      (1000 * 60 * 60 * 24)
  );
  const dialAngle = ((dayOfYear / 365.25) * 360) % 360;
  const hourAngle = ((observationDate.getHours() + observationDate.getMinutes() / 60) / 24) * 360;

  const handleDateInput = (val: string) => {
    if (!val) return;
    const [y, m, d] = val.split('-').map(Number);
    if (!y || !m || !d) return;
    const next = new Date(observationDate.getTime());
    next.setFullYear(y, m - 1, d);
    onChangeObservationDate(next);
  };

  const handleTimeInput = (val: string) => {
    if (!val) return;
    const [hh, mm] = val.split(':').map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) return;
    const next = new Date(observationDate.getTime());
    next.setHours(hh, mm, 0, 0);
    onChangeObservationDate(next);
  };

  const handleScrub = (monthOffset: number) => {
    const targetYear = minYear + Math.floor(monthOffset / 12);
    const targetMonth = monthOffset % 12;
    const next = new Date(observationDate.getTime());
    next.setFullYear(targetYear, targetMonth, Math.min(next.getDate(), 28));
    onChangeObservationDate(next);
  };

  return (
    <section
      id="global-time-console"
      className="folio-panel folio-fiducial time-console-bar animate-enter"
      aria-label="全站共用觀測時間控制台"
    >
      {/* Left: Classical Astronomical Clock Dial + 3-Way Time Legend */}
      <div className="time-console-dial-col">
        <svg
          viewBox="0 0 68 68"
          className="astro-clock-dial"
          role="img"
          aria-label="古典天文鐘刻度盤"
        >
          <circle cx="34" cy="34" r="31" fill="rgba(7, 11, 22, 0.92)" stroke="rgba(223,196,141,0.48)" strokeWidth="1" />
          <circle cx="34" cy="34" r="24" fill="none" stroke="rgba(223,196,141,0.22)" strokeWidth="0.7" strokeDasharray="1.8 2.4" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            const x1 = 34 + Math.cos(a) * 26.5;
            const y1 = 34 + Math.sin(a) * 26.5;
            const x2 = 34 + Math.cos(a) * 30.2;
            const y2 = 34 + Math.sin(a) * 30.2;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(223,196,141,0.55)"
                strokeWidth={i % 3 === 0 ? 1.1 : 0.6}
              />
            );
          })}
          {/* Solar / Seasonal hand */}
          <g transform={`rotate(${dialAngle - 90} 34 34)`}>
            <line x1="34" y1="34" x2="55" y2="34" stroke="#DFC48D" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="55" cy="34" r="2.2" fill="#EFE0BC" />
          </g>
          {/* Diurnal hour hand */}
          <g transform={`rotate(${hourAngle - 90} 34 34)`}>
            <line x1="34" y1="34" x2="48" y2="34" stroke="#7FB2D9" strokeWidth="1.1" strokeLinecap="round" />
          </g>
          <circle cx="34" cy="34" r="2.6" fill="#DFC48D" />
        </svg>

        <div className="time-console-readout">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="eyebrow">全站天文鐘觀測控制台</span>
            <span
              className={`tag ${
                timeStatus.tone === 'live'
                  ? 'tag-muted'
                  : timeStatus.tone === 'gold'
                    ? ''
                    : 'tag-warning'
              }`}
              style={{ fontSize: 11, padding: '1px 7px' }}
            >
              {isPlaying ? '推演播放中…' : timeStatus.label}
            </span>
          </div>

          <div className="time-three-way-strip">
            <span className="time-ref-item is-primary">
              <strong style={{ color: 'var(--gold-bright)' }}>指定觀測：</strong>
              <span className="font-mono-num">
                {formatZhDate(obsIso)} · {obsTime}
              </span>
            </span>
            <span className="time-ref-sep">｜</span>
            <span className="time-ref-item">
              <strong style={{ color: 'var(--ink-secondary)' }}>人物出生：</strong>
              <span className="font-mono-num">
                {formatZhDateTime(
                  activeProfile.birthDate,
                  activeProfile.birthTime,
                  activeProfile.timeUnknown
                )}
              </span>
            </span>
            <span className="time-ref-sep">｜</span>
            <span className="time-ref-item">
              <strong style={{ color: 'var(--ink-secondary)' }}>真實現在：</strong>
              <span className="font-mono-num">
                {formatZhDate(nowIso)} · {dateToTimeStr(realNow)}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Right: Controls Row (Inputs, Stepper, Play/Speed, Now/Birth, Scrubber) */}
      <div className="time-console-controls-col">
        <div className="time-console-row">
          {/* Date & Time pickers */}
          <div className="time-input-pair">
            <input
              id="global-obs-date"
              type="date"
              aria-label="自訂觀測日期"
              className="field-input font-mono-num"
              style={{ width: 140, padding: '5px 8px', fontSize: 12.5 }}
              value={obsIso}
              onChange={(e) => handleDateInput(e.target.value)}
            />
            <input
              id="global-obs-time"
              type="time"
              aria-label="自訂觀測時間"
              className="field-input font-mono-num"
              style={{ width: 96, padding: '5px 8px', fontSize: 12.5 }}
              value={obsTime}
              onChange={(e) => handleTimeInput(e.target.value)}
            />
          </div>

          {/* Step Backward / Forward */}
          <div className="segmented" role="group" aria-label="時間步進調整">
            <button
              type="button"
              id="time-step-prev-year"
              className="segmented-btn"
              onClick={() => onChangeObservationDate(shiftObservationDate(observationDate, { years: -1 }))}
              title="倒退一年"
            >
              -1年
            </button>
            <button
              type="button"
              id="time-step-prev-month"
              className="segmented-btn"
              onClick={() => onChangeObservationDate(shiftObservationDate(observationDate, { months: -1 }))}
              title="倒退一個月"
            >
              -1月
            </button>
            <button
              type="button"
              id="time-step-prev-day"
              className="segmented-btn"
              onClick={() => onChangeObservationDate(shiftObservationDate(observationDate, { days: -1 }))}
              title="倒退一天"
            >
              <ChevronLeft size={12} />1日
            </button>
            <button
              type="button"
              id="time-step-next-day"
              className="segmented-btn"
              onClick={() => onChangeObservationDate(shiftObservationDate(observationDate, { days: 1 }))}
              title="前進一天"
            >
              1日<ChevronRight size={12} />
            </button>
            <button
              type="button"
              id="time-step-next-month"
              className="segmented-btn"
              onClick={() => onChangeObservationDate(shiftObservationDate(observationDate, { months: 1 }))}
              title="前進一個月"
            >
              +1月
            </button>
            <button
              type="button"
              id="time-step-next-year"
              className="segmented-btn"
              onClick={() => onChangeObservationDate(shiftObservationDate(observationDate, { years: 1 }))}
              title="前進一年"
            >
              +1年
            </button>
          </div>

          {/* Play / Pause & Speed */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              id="time-play-toggle"
              className={`btn btn-sm ${isPlaying ? 'btn-ceremony' : ''}`}
              onClick={onTogglePlay}
              title={isPlaying ? '暫停自動演進' : '自動播放時間演進（即時重算星曆與紫微）'}
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              <span>{isPlaying ? '暫停' : '播放'}</span>
            </button>

            <select
              id="time-play-speed"
              aria-label="播放速度"
              className="field-select font-mono-num"
              style={{ width: 88, padding: '5px 8px', fontSize: 12 }}
              value={playSpeed}
              onChange={(e) => onChangePlaySpeed(e.target.value as TimePlaySpeed)}
            >
              {SPEED_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* One-click Now & Birth */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              id="time-reset-now"
              className="btn btn-sm"
              onClick={onResetToNow}
              title="一鍵返回目前真實時間"
            >
              <RotateCcw size={12} /> 現在
            </button>
            <button
              type="button"
              id="time-jump-birth"
              className="btn btn-sm"
              onClick={onJumpToBirth}
              title={`一鍵返回 ${activeProfile.name} 的出生那一刻`}
            >
              <Sparkles size={12} /> 出生日
            </button>
            {onClose && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onClose}
                aria-label="收合時間控制台"
                title="收合時間控制台"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Continuous Timeline Scrubber */}
        <div className="time-scrubber-row">
          <Clock size={12} color="var(--gold-champagne)" />
          <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
            {minYear}
          </span>
          <input
            id="global-time-scrubber"
            type="range"
            min={0}
            max={totalMonths}
            value={currentMonthOffset}
            onChange={(e) => handleScrub(Number(e.target.value))}
            style={{ flex: 1, accentColor: '#DFC48D', cursor: 'pointer' }}
            aria-label="全站觀測時間軸拖曳拉桿"
          />
          <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
            {maxYear}
          </span>
          <span className="time-scrubber-hint" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
            同步連動：行運・紫微流運・合盤・人生長廊
          </span>
        </div>
      </div>
    </section>
  );
}
