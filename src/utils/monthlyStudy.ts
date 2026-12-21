import type { StudySession } from '../types';
import { jalaliLeaderboardBoundsAt } from './leaderboardPeriod';

export type StudyPeriod = { start: string; end: string };
const iranMonth = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit'
});

// Keep the existing accounting convention: a complete session belongs to its end month.
// This is read-only and never deletes, rewrites or resets study records.
export function validStudySessions(rows: readonly StudySession[], userId: string): StudySession[] {
  const unique = new Map<string, StudySession>();
  for (const row of rows) {
    if (row.userId !== userId || !row.id) continue;
    const previous = unique.get(row.id);
    if (!previous || row.updatedAt > previous.updatedAt || (row.updatedAt === previous.updatedAt && row.deletedAt)) unique.set(row.id, row);
  }
  return [...unique.values()].filter(row => {
    if (row.deletedAt || !Number.isFinite(row.studySeconds) || row.studySeconds <= 0) return false;
    const start = Date.parse(row.startTime), end = Date.parse(row.endTime);
    return Number.isFinite(start) && Number.isFinite(end) && end > start;
  });
}

export function sessionsInPeriod(rows: readonly StudySession[], userId: string, period: StudyPeriod) {
  const start = Date.parse(period.start), end = Date.parse(period.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new RangeError('Invalid study period');
  return validStudySessions(rows, userId).filter(row => {
    const at = Date.parse(row.endTime);
    return at >= start && at < end;
  });
}

export function monthlyHistory(rows: readonly StudySession[], userId: string, now: number | Date) {
  const current = jalaliLeaderboardBoundsAt(now);
  const totals = new Map<string, { seconds: number; sessions: number }>();
  for (const row of validStudySessions(rows, userId)) {
    const parts = iranMonth.formatToParts(new Date(row.endTime));
    const year = parts.find(part => part.type === 'year')?.value;
    const month = parts.find(part => part.type === 'month')?.value;
    if (!year || !month) continue;
    const key = `${year}-${month.padStart(2, '0')}`;
    if (key > current.monthKey) continue;
    const prev = totals.get(key) ?? { seconds: 0, sessions: 0 };
    totals.set(key, { seconds: prev.seconds + row.studySeconds, sessions: prev.sessions + 1 });
  }
  // Include zero-activity months, including the new month immediately at rollover.
  let period = current;
  for (let i = 0; i < 12; i++) {
    if (!totals.has(period.monthKey)) totals.set(period.monthKey, { seconds: 0, sessions: 0 });
    period = jalaliLeaderboardBoundsAt(Date.parse(period.start) - 1);
  }
  return [...totals.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([key, total]) => ({
    key, ...total, current: key === current.monthKey
  }));
}

/** Existing explicitly selected Gregorian reward months stay local; Jalali rewards use the league's Tehran boundary. */
export function rewardMonthBoundsAt(now: number | Date, calendar: 'gregorian' | 'jalali') {
  if (calendar === 'jalali') return jalaliLeaderboardBoundsAt(now);
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new RangeError('Invalid reward date');
  const year = date.getFullYear(), month = date.getMonth();
  return {
    monthKey: `${year}-${String(month + 1).padStart(2, '0')}`,
    start: new Date(year, month, 1).toISOString(),
    end: new Date(year, month + 1, 1).toISOString()
  };
}
