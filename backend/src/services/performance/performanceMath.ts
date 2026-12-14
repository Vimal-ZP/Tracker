export const DEFAULT_POINT_MIN = 0.1;
export const DEFAULT_POINT_MAX = 10;

export const DEFAULT_CATEGORIES = [
  'Quality of Work',
  'Ownership and Accountability',
  'Collaboration and Teamwork',
  'Delivery and Commitment',
  'Initiative and Problem Solving',
  'Customer / Stakeholder Feedback',
  'Communication',
  'Process and Compliance',
  'Learning and Knowledge Sharing',
  'Other',
] as const;

export type PointDirection = 'POSITIVE' | 'NEGATIVE';

/** Convert a reviewer-entered magnitude into integer hundredths. */
export function toHundredths(value: number, min = DEFAULT_POINT_MIN, max = DEFAULT_POINT_MAX): number {
  if (!Number.isFinite(value)) {
    throw new Error('Point value must be a number.');
  }
  const scaled = value * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-6) {
    throw new Error('Point values accept at most two decimal places.');
  }
  const hundredths = Math.round(scaled);
  const minH = Math.round(min * 100);
  const maxH = Math.round(max * 100);
  if (hundredths < minH || hundredths > maxH) {
    throw new Error(`Point value must be between ${formatMagnitude(minH)} and ${formatMagnitude(maxH)}.`);
  }
  return hundredths;
}

export function hundredthsToNumber(hundredths: number): number {
  return Number((hundredths / 100).toFixed(2));
}

/** 150 -> "1.5", 100 -> "1.0", 25 -> "0.25". */
export function formatMagnitude(hundredths: number): string {
  const abs = Math.abs(hundredths);
  return abs % 10 === 0 ? (abs / 100).toFixed(1) : (abs / 100).toFixed(2);
}

export function formatSigned(hundredths: number, direction: PointDirection): string {
  const text = formatMagnitude(hundredths);
  if (hundredths === 0) return '0.0';
  return direction === 'NEGATIVE' ? `-${text}` : `+${text}`;
}

export function formatNet(positiveHundredths: number, negativeHundredths: number): string {
  const net = positiveHundredths - negativeHundredths;
  const text = formatMagnitude(net);
  if (net === 0) return '0.0';
  return net < 0 ? `-${text}` : `+${text}`;
}

export function quarterRange(year: number, quarter: number): { from: string; to: string; label: string } {
  if (quarter < 1 || quarter > 4) {
    throw new Error('Quarter must be 1, 2, 3, or 4.');
  }
  const startMonth = (quarter - 1) * 3 + 1;
  const from = `${year}-${String(startMonth).padStart(2, '0')}-01`;
  const endMonth = startMonth + 2;
  const last = new Date(Date.UTC(year, endMonth, 0));
  const to = last.toISOString().slice(0, 10);
  return { from, to, label: `Q${quarter} ${year}` };
}

export function isLateEntry(effectiveDate: string, recordedAt: Date, timeZone: string): boolean {
  const recorded = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(recordedAt);
  return recorded.slice(0, 7) > effectiveDate.slice(0, 7);
}

export function formatRecordedAt(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}
