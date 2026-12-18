/**
 * Traditional Chinese date & time display formatters
 * Ensures consistent 「YYYY 年 MM 月 DD 日 · 24 小時制」 presentation across the Observatory.
 */

export function formatZhDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${y} 年 ${m.padStart(2, '0')} 月 ${d.padStart(2, '0')} 日`;
}

export function formatZhDateTime(
  isoDate: string,
  time24: string,
  timeUnknown?: boolean
): string {
  const datePart = formatZhDate(isoDate);
  if (timeUnknown) return `${datePart} · 出生時間不明`;
  return `${datePart} · ${time24 || '12:00'}`;
}

export function formatZhTimestamp(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${y} 年 ${m} 月 ${d} 日 ${hh}:${mm}`;
}
