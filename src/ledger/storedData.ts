import { z } from 'zod';
import { accountSchema, maxChartSize } from '../accounts/accountSchema.js';
import type { Account } from '../accounts/accountSchema.js';
import { LedgerStoreDataError } from '../common/errors.js';
import { summarizeZodError } from '../common/parse.js';
import { balanceProblems } from '../journal/balance.js';
import { journalEntrySchema } from '../journal/entrySchema.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import type { AppendOutcome } from '../storage/ports.js';

/*
 * Everything a host store returns is outside the library, so it is parsed with the same schemas as input. An invalid
 * value fails the call loudly, naming what was wrong, instead of producing a wrong answer.
 */

const withId = z.object({ id: z.string() });
const withCode = z.object({ code: z.string() });
const storedAccountList = z.array(z.unknown()).max(maxChartSize);
const appendOutcomeEnvelope = z.discriminatedUnion('status', [
  z.object({ status: z.literal('created') }),
  z.object({ status: z.literal('duplicateSourceKey'), existing: z.unknown() }),
  z.object({ status: z.literal('alreadyReversed'), existing: z.unknown() }),
]);

/** A stored entry, checked against the entry schema and the balance rule. */
export function parseStoredEntry(raw: unknown): JournalEntry {
  const parsed = journalEntrySchema.safeParse(raw);
  if (!parsed.success) {
    throw new LedgerStoreDataError(`Stored entry ${describeId(raw)} is invalid: ${summarizeZodError(parsed.error)}`);
  }
  const problems = balanceProblems(parsed.data.lines);
  if (problems.length > 0) {
    const details = problems.map((found) => found.message).join('; ');
    throw new LedgerStoreDataError(`Stored entry ${JSON.stringify(parsed.data.id)} breaks the balance rule: ${details}`);
  }
  return parsed.data;
}

export function parseStoredEntryOrAbsent(raw: unknown): JournalEntry | undefined {
  return raw === undefined ? undefined : parseStoredEntry(raw);
}

/** The stored chart: at most 2,000 valid accounts. */
export function parseStoredAccounts(raw: unknown): readonly Account[] {
  const list = storedAccountList.safeParse(raw);
  if (!list.success) {
    throw new LedgerStoreDataError(`The account store returned an invalid chart: ${summarizeZodError(list.error)}`);
  }
  return list.data.map(parseStoredAccount);
}

function parseStoredAccount(raw: unknown): Account {
  const parsed = accountSchema.safeParse(raw);
  if (!parsed.success) {
    const code = withCode.safeParse(raw);
    const name = code.success ? JSON.stringify(code.data.code) : '(without a readable code)';
    throw new LedgerStoreDataError(`Stored account ${name} is invalid: ${summarizeZodError(parsed.error)}`);
  }
  return parsed.data;
}

export function parseAppendOutcome(raw: unknown): AppendOutcome {
  const envelope = appendOutcomeEnvelope.safeParse(raw);
  if (!envelope.success) {
    throw new LedgerStoreDataError(`The journal store returned an invalid append outcome: ${summarizeZodError(envelope.error)}`);
  }
  const outcome = envelope.data;
  if (outcome.status === 'created') {
    return { status: 'created' };
  }
  return { status: outcome.status, existing: parseStoredEntry(outcome.existing) };
}

function describeId(raw: unknown): string {
  const parsed = withId.safeParse(raw);
  return parsed.success ? JSON.stringify(parsed.data.id) : '(without a readable id)';
}
