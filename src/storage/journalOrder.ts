import type { JournalEntry } from '../journal/entrySchema.js';
import type { EntryQuery } from './ports.js';

/** The fields that fix an entry's place in the journal. */
export type JournalPosition = Pick<JournalEntry, 'date' | 'postedAt' | 'id'>;

export type EntryFilter = Pick<EntryQuery, 'fromDate' | 'toDate' | 'accountCode'>;

/** Plain code-unit order, the same on every machine and locale. */
export function compareText(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/** Journal order: by date, then posting time, then id. */
export function compareJournalOrder(left: JournalPosition, right: JournalPosition): number {
  return (
    compareText(left.date, right.date) || compareText(left.postedAt, right.postedAt) || compareText(left.id, right.id)
  );
}

/** True when the entry falls in the filter's date range and, if an account is named, has a line on it. */
export function matchesEntryFilter(entry: JournalEntry, filter: EntryFilter): boolean {
  const afterStart = filter.fromDate === undefined || entry.date >= filter.fromDate;
  const beforeEnd = filter.toDate === undefined || entry.date <= filter.toDate;
  return afterStart && beforeEnd && touchesAccount(entry, filter.accountCode);
}

function touchesAccount(entry: JournalEntry, accountCode: string | undefined): boolean {
  return accountCode === undefined || entry.lines.some((line) => line.accountCode === accountCode);
}
