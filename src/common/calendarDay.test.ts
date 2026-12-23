import { describe, expect, it } from 'vitest';
import { calendarDaySchema, isCalendarDay } from './calendarDay.js';

describe('calendar days', () => {
  it('refuses impossible days and times', () => {
    const refused = [
      '2026-02-30',
      '2026-12-23T10:00',
      '2025-02-29',
      '1900-02-29',
      '2026-04-31',
      '2026-13-01',
      '2026-00-10',
      '2026-01-00',
      '26-12-23',
      '2026-1-5',
      '',
    ];
    for (const text of refused) {
      expect(isCalendarDay(text), text).toBe(false);
      expect(calendarDaySchema.safeParse(text).success, text).toBe(false);
    }
  });

  it('accepts existing days, leap days included', () => {
    for (const text of ['2026-12-23', '2024-02-29', '2000-02-29', '2026-04-30', '2026-01-31']) {
      expect(isCalendarDay(text), text).toBe(true);
    }
  });
});
