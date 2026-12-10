import { env } from '../config/env.js';

/** Format a Date as YYYY-MM-DD in the business timezone. */
export function formatBusinessDate(date: Date, timeZone = env.businessTimezone): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Current business date as YYYY-MM-DD. */
export function currentBusinessDate(timeZone = env.businessTimezone): string {
  return formatBusinessDate(new Date(), timeZone);
}

/** Parse YYYY-MM-DD into a UTC Date at midnight (date-only storage). */
export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid date: ${value}`);
  }
  const [, y, m, d] = match;
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
}

export function startOfWeek(dateStr: string, weekStart = env.weekStart): string {
  const date = parseDateOnly(dateStr);
  const day = date.getUTCDay(); // 0 Sun .. 6 Sat
  const startDow = weekStart === 'sunday' ? 0 : 1;
  const diff = (day - startDow + 7) % 7;
  date.setUTCDate(date.getUTCDate() - diff);
  return formatBusinessDate(date, 'UTC');
}

export function endOfWeek(dateStr: string, weekStart = env.weekStart): string {
  const start = parseDateOnly(startOfWeek(dateStr, weekStart));
  start.setUTCDate(start.getUTCDate() + 6);
  return formatBusinessDate(start, 'UTC');
}

export function monthRange(year: number, month: number): { from: string; to: string } {
  const from = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(year, month, 0));
  const to = formatBusinessDate(last, 'UTC');
  return { from, to };
}

export function isoWeekLabel(dateStr: string): string {
  const date = parseDateOnly(dateStr);
  // ISO week: Thursday-based
  const tmp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}
