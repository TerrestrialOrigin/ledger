import type { EntryBody, JournalLine } from './entrySchema.js';

/**
 * True when a candidate posting repeats a stored one: same date, description, references, reversed entry and lines in
 * the same order. A repeat is a duplicate; any difference under the same source key is a conflict.
 */
export function isSamePosting(stored: EntryBody, candidate: EntryBody): boolean {
  return (
    stored.date === candidate.date &&
    stored.description === candidate.description &&
    stored.reversesEntryId === candidate.reversesEntryId &&
    sameReferences(stored.references, candidate.references) &&
    sameLines(stored.lines, candidate.lines)
  );
}

function sameReferences(left: Readonly<Record<string, string>>, right: Readonly<Record<string, string>>): boolean {
  const leftKeys = Object.keys(left);
  return (
    leftKeys.length === Object.keys(right).length &&
    leftKeys.every((key) => Object.hasOwn(right, key) && right[key] === left[key])
  );
}

function sameLines(left: readonly JournalLine[], right: readonly JournalLine[]): boolean {
  return (
    left.length === right.length &&
    left.every((line, index) => {
      const other = right[index];
      return other !== undefined && sameLine(line, other);
    })
  );
}

function sameLine(left: JournalLine, right: JournalLine): boolean {
  return (
    left.accountCode === right.accountCode &&
    left.side === right.side &&
    left.amountMinor === right.amountMinor &&
    left.currency === right.currency &&
    left.subaccount === right.subaccount &&
    left.memo === right.memo
  );
}
