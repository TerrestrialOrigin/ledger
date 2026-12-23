// Line and entry builders shared by every spec. Type-only imports: usable with the built package too.
import type { Side } from '../common/side.js';
import type { EntryInput, JournalEntry, JournalLine } from '../journal/entrySchema.js';
import { fixedInstant } from './seams.js';

export interface LineOptions {
  readonly currency?: string;
  readonly subaccount?: string;
  readonly memo?: string;
}

function lineOn(side: Side) {
  return (accountCode: string, amountMinor: number, options: LineOptions = {}): JournalLine => ({
    accountCode,
    side,
    amountMinor,
    currency: options.currency ?? 'USD',
    ...(options.subaccount === undefined ? {} : { subaccount: options.subaccount }),
    ...(options.memo === undefined ? {} : { memo: options.memo }),
  });
}

/** A debit line, in USD unless the options name another currency. */
export const debit = lineOn('debit');

/** A credit line, in USD unless the options name another currency. */
export const credit = lineOn('credit');

export interface StoredEntryOptions {
  readonly id: string;
  readonly date: string;
  readonly lines: readonly JournalLine[];
  readonly sourceKey?: string;
  readonly description?: string;
  readonly references?: Readonly<Record<string, string>>;
  readonly reversesEntryId?: string;
  readonly postedAt?: string;
}

/** A journal entry as a store would hold it, for the pure report builders. */
export function storedEntry(options: StoredEntryOptions): JournalEntry {
  return {
    id: options.id,
    sourceKey: options.sourceKey ?? `test:${options.id}`,
    date: options.date,
    description: options.description ?? '',
    lines: options.lines,
    references: options.references ?? {},
    postedAt: options.postedAt ?? fixedInstant,
    ...(options.reversesEntryId === undefined ? {} : { reversesEntryId: options.reversesEntryId }),
  };
}

/** The stored form of a posting input, as the ledger would store it with `id`. */
export function storedFromInput(input: EntryInput, id: string): JournalEntry {
  return storedEntry({
    id,
    date: input.date,
    lines: input.lines,
    sourceKey: input.sourceKey,
    description: input.description ?? '',
    references: input.references ?? {},
  });
}
