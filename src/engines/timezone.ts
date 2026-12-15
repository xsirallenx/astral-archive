export interface ResolvedBirthInstant {
  utcDate: Date;
  offsetMinutes: number;
  offsetLabel: string;
  isDstActive: boolean;
  timeZone: string;
  ziweiTimeIndex: number; // 0 (早子時) .. 12 (晚子時)
  ziweiShichenLabel: string;
}

const SHICHEN_LABELS = [
  '早子時 (00:00–00:59)',
  '丑時 (01:00–02:59)',
  '寅時 (03:00–04:59)',
  '卯時 (05:00–06:59)',
  '辰時 (07:00–08:59)',
  '巳時 (09:00–10:59)',
  '午時 (11:00–12:59)',
  '未時 (13:00–14:59)',
  '申時 (15:00–16:59)',
  '酉時 (17:00–18:59)',
  '戌時 (19:00–20:59)',
  '亥時 (21:00–22:59)',
  '晚子時 (23:00–23:59)',
];

/**
 * Extracts wall-clock parts for a given UTC Date in an IANA timezone.
 */
function getZonedParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const lookup = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');

  return {
    year: lookup('year'),
    month: lookup('month'),
    day: lookup('day'),
    hour: lookup('hour') % 24,
    minute: lookup('minute'),
    second: lookup('second'),
  };
}

/**
 * Returns timezone offset in minutes (UTC+8 => +480) for a given UTC instant.
 */
function getTimezoneOffsetMinutes(utcInstant: Date, timeZone: string): number {
  const parts = getZonedParts(utcInstant, timeZone);
  const asUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return Math.round((asUtcMs - utcInstant.getTime()) / 60000);
}

/**
 * Converts a local wall-clock date/time in an IANA timezone to the exact UTC Date,
 * accurately respecting historical Daylight Saving Time (e.g. Taiwan 1945–1979 DST, US/EU DST).
 */
export function resolveBirthInstant(
  dateStr: string,
  timeStr: string,
  timeZone: string,
  timeUnknown: boolean
): ResolvedBirthInstant {
  const [year, month, day] = dateStr.split('-').map(Number);
  const effectiveTime = timeUnknown ? '12:00' : timeStr || '12:00';
  const [hour, minute] = effectiveTime.split(':').map(Number);

  // Start with a naive UTC guess of the wall clock time, then iteratively converge offset.
  const targetWallUtcMs = Date.UTC(year, (month || 1) - 1, day || 1, hour || 0, minute || 0, 0);
  let guessUtc = new Date(targetWallUtcMs);

  let resolvedOffset = 0;
  for (let i = 0; i < 3; i++) {
    try {
      resolvedOffset = getTimezoneOffsetMinutes(guessUtc, timeZone);
    } catch {
      resolvedOffset = 480; // fallback UTC+8 if invalid IANA zone
      break;
    }
    guessUtc = new Date(targetWallUtcMs - resolvedOffset * 60000);
  }

  // Detect whether historical DST is active compared to January/July standard offset of that year
  let isDstActive = false;
  try {
    const janOffset = getTimezoneOffsetMinutes(new Date(Date.UTC(year, 0, 15, 12, 0)), timeZone);
    const julOffset = getTimezoneOffsetMinutes(new Date(Date.UTC(year, 6, 15, 12, 0)), timeZone);
    const stdOffset = Math.min(janOffset, julOffset);
    isDstActive = resolvedOffset > stdOffset;
  } catch {
    isDstActive = false;
  }

  const sign = resolvedOffset >= 0 ? '+' : '-';
  const absMins = Math.abs(resolvedOffset);
  const offH = String(Math.floor(absMins / 60)).padStart(2, '0');
  const offM = String(absMins % 60).padStart(2, '0');
  const offsetLabel = `UTC${sign}${offH}:${offM}`;

  // Zi Wei Dou Shu shichen index:
  // 0: 00:00-00:59 (早子), 1: 01:00-02:59 (丑), ..., 11: 21:00-22:59 (亥), 12: 23:00-23:59 (晚子)
  const h = Number.isFinite(hour) ? hour : 12;
  let ziweiTimeIndex = 6; // default 午時 if unknown
  if (!timeUnknown) {
    if (h === 0) ziweiTimeIndex = 0;
    else if (h === 23) ziweiTimeIndex = 12;
    else ziweiTimeIndex = Math.floor((h + 1) / 2);
  }

  return {
    utcDate: guessUtc,
    offsetMinutes: resolvedOffset,
    offsetLabel,
    isDstActive,
    timeZone,
    ziweiTimeIndex,
    ziweiShichenLabel: timeUnknown
      ? '出生時辰不明（暫以午時參考干支）'
      : SHICHEN_LABELS[ziweiTimeIndex] ?? SHICHEN_LABELS[6],
  };
}

export function formatCoordinates(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lng).toFixed(2)}°${ew}`;
}
