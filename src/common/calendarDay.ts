import { z } from 'zod';

const calendarDayPattern = /^\d{4}-\d{2}-\d{2}$/;
const thirtyDayMonths: ReadonlySet<number> = new Set([4, 6, 9, 11]);

/**
 * True for a day that exists, written `YYYY-MM-DD` (the host's local business day; no time, no time zone).
 * Plain arithmetic, no `Date`, so the answer never depends on the machine's time zone.
 */
export function isCalendarDay(text: string): boolean {
  if (!calendarDayPattern.test(text)) {
    return false;
  }
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(5, 7));
  const day = Number(text.slice(8, 10));
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return thirtyDayMonths.has(month) ? 30 : 31;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export const calendarDaySchema = z
  .string()
  .refine(isCalendarDay, 'Expected a calendar day that exists, written YYYY-MM-DD');
