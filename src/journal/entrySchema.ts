import { z } from 'zod';
import { accountCodeSchema } from '../accounts/accountSchema.js';
import { calendarDaySchema } from '../common/calendarDay.js';
import { amountMinorSchema, currencySchema } from '../common/money.js';
import { sideSchema } from '../common/side.js';
import type { Side } from '../common/side.js';
import { boundedText, printableKey } from '../common/text.js';

export const maxLinesPerEntry = 200;
export const maxReferencesPerEntry = 20;

export interface JournalLine {
  readonly accountCode: string;
  readonly side: Side;
  /** A positive safe integer in the currency's minor unit. */
  readonly amountMinor: number;
  /** ISO 4217 code. */
  readonly currency: string;
  /** An opaque host key that splits the account, e.g. `artist:<uuid>` inside "Due to artists". */
  readonly subaccount?: string | undefined;
  readonly memo?: string | undefined;
}

/** What a host posts. */
export interface EntryInput {
  /** The caller's idempotency key, e.g. `square:payment:<id>`. */
  readonly sourceKey: string;
  /** The business day, `YYYY-MM-DD`. */
  readonly date: string;
  readonly description?: string | undefined;
  readonly lines: readonly JournalLine[];
  /** Up to 20 links to host records, e.g. `{ saleId: '…' }`. Ids only, never personal data. */
  readonly references?: Readonly<Record<string, string>> | undefined;
}

/** A validated posting, before the ledger stamps it with an id and a posting time. */
export interface EntryBody {
  readonly sourceKey: string;
  readonly date: string;
  readonly description: string;
  readonly lines: readonly JournalLine[];
  readonly references: Readonly<Record<string, string>>;
  readonly reversesEntryId?: string | undefined;
}

/** A stored journal entry. Never edited or deleted. */
export interface JournalEntry extends EntryBody {
  readonly id: string;
  /** ISO 8601 instant in UTC from the clock seam. */
  readonly postedAt: string;
}

export const sourceKeySchema = printableKey(200);
export const entryIdSchema = printableKey(200);
export const entryDescriptionSchema = boundedText({ min: 0, max: 500 });

export const subaccountSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9:._-]{0,99}$/,
    'Expected 1 to 100 letters, digits, ":", ".", "_" or "-", starting with a letter or digit',
  );

const referenceKeySchema = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/, 'Expected a reference key of 1 to 40 letters, digits or "_", starting with a letter');

/** Zod records drop a `__proto__` key silently; the ledger refuses it instead, so hostile input never passes unseen. */
const withoutPrototypeKey = z
  .unknown()
  .refine((value) => typeof value !== 'object' || value === null || !Object.hasOwn(value, '__proto__'), {
    error: 'Must not use the key __proto__',
    path: ['__proto__'],
  });

export const referencesSchema = withoutPrototypeKey.pipe(
  z
    .record(referenceKeySchema, boundedText({ min: 0, max: 200 }))
    .refine((references) => Object.keys(references).length <= maxReferencesPerEntry, {
      error: `At most ${maxReferencesPerEntry} references`,
    }),
);

export const lineSchema = z.strictObject({
  accountCode: accountCodeSchema,
  side: sideSchema,
  amountMinor: amountMinorSchema,
  currency: currencySchema,
  subaccount: subaccountSchema.optional(),
  memo: boundedText({ min: 0, max: 200 }).optional(),
});

const linesSchema = z
  .array(lineSchema)
  .min(2, 'An entry needs at least two lines')
  .max(maxLinesPerEntry, `An entry holds at most ${maxLinesPerEntry} lines`);

export const entryInputSchema = z.strictObject({
  sourceKey: sourceKeySchema,
  date: calendarDaySchema,
  description: entryDescriptionSchema.default(''),
  lines: linesSchema,
  references: referencesSchema.default(() => ({})),
});

export const journalEntrySchema = z.strictObject({
  id: entryIdSchema,
  sourceKey: sourceKeySchema,
  date: calendarDaySchema,
  description: entryDescriptionSchema,
  lines: linesSchema,
  references: referencesSchema,
  reversesEntryId: entryIdSchema.optional(),
  postedAt: z.iso.datetime('Expected an ISO 8601 instant in UTC, e.g. 2026-12-23T10:00:00.000Z'),
});
