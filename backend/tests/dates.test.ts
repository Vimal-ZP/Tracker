import { describe, it, expect } from 'vitest';
import { startOfWeek, endOfWeek, monthRange, parseDateOnly, formatBusinessDate } from '../src/utils/dates.js';

describe('date helpers', () => {
  it('computes Monday-based week', () => {
    // 2026-12-10 is Thursday
    expect(startOfWeek('2026-12-10')).toBe('2026-12-07');
    expect(endOfWeek('2026-12-10')).toBe('2026-12-13');
  });

  it('computes month range', () => {
    expect(monthRange(2026, 12)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('parses date-only as UTC midnight', () => {
    const d = parseDateOnly('2026-12-10');
    expect(formatBusinessDate(d, 'UTC')).toBe('2026-12-10');
  });
});
