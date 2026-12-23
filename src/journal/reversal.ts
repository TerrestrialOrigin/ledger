import { z } from 'zod';
import { calendarDaySchema } from '../common/calendarDay.js';
import { oppositeSide } from '../common/side.js';
import { entryDescriptionSchema, sourceKeySchema } from './entrySchema.js';
import type { EntryBody, JournalEntry, JournalLine } from './entrySchema.js';

/** How the host files a reversal: its own source key, business day and description. */
export interface ReversalInput {
  readonly sourceKey: string;
  readonly date: string;
  readonly description?: string | undefined;
}

export const reversalInputSchema = z.strictObject({
  sourceKey: sourceKeySchema,
  date: calendarDaySchema,
  description: entryDescriptionSchema.default(''),
});

export type ParsedReversalInput = z.output<typeof reversalInputSchema>;

/** The exact mirror of `original`: every side swapped; accounts, amounts, currencies, sub-accounts and memos kept. */
export function buildReversal(original: JournalEntry, input: ParsedReversalInput): EntryBody {
  return {
    sourceKey: input.sourceKey,
    date: input.date,
    description: input.description,
    lines: original.lines.map(mirrorLine),
    references: { ...original.references },
    reversesEntryId: original.id,
  };
}

function mirrorLine(line: JournalLine): JournalLine {
  return { ...line, side: oppositeSide(line.side) };
}
