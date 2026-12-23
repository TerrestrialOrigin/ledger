import { parsePair, parseWith } from '../common/parse.js';
import { accepted, problem, refusal } from '../common/problems.js';
import type { Checked } from '../common/problems.js';
import { balanceProblems } from '../journal/balance.js';
import { entryIdSchema, entryInputSchema } from '../journal/entrySchema.js';
import type { EntryBody, JournalEntry } from '../journal/entrySchema.js';
import { buildReversal, reversalInputSchema } from '../journal/reversal.js';
import { interpretAppendOutcome } from './appendOutcome.js';
import { readClock, readNewId } from './dependencies.js';
import type { Ledger } from './ledgerApi.js';
import type { LedgerContext } from './ledgerContext.js';
import { lineAccountProblems } from './lineAccounts.js';
import type { PostResult } from './results.js';

export function postingOperations(context: LedgerContext): Pick<Ledger, 'post' | 'reverse'> {
  return {
    post: (input) => post(context, input),
    reverse: (entryId, input) => reverse(context, entryId, input),
  };
}

/*
 * Runs twice? The store keeps one entry per source key; a retry with the same payload returns the original as a
 * duplicate and stores nothing.
 * Crashes halfway? Appending is one atomic write: before it nothing is stored, after it a retry is a duplicate.
 * Interleaves? Two posts of one key race on the store's unique index; the loser compares payloads and returns the
 * winner's entry as a duplicate, or a sourceKeyConflict.
 */
async function post(context: LedgerContext, input: unknown): Promise<PostResult> {
  const parsed = parseWith(entryInputSchema, input);
  if (!parsed.ok) return parsed;
  const accounts = await context.stores.readAccounts();
  const problems = [
    ...balanceProblems(parsed.value.lines),
    ...lineAccountProblems(parsed.value.lines, accounts, { allowInactive: false }),
  ];
  if (problems.length > 0) return refusal(problems);
  return appendPosting(context, parsed.value);
}

/*
 * Runs twice? A retry under the same source key is a duplicate; any other second reversal is refused, because the
 * store keeps one reversal per entry. Crashes halfway and interleaving: as for `post`, one atomic append.
 */
async function reverse(context: LedgerContext, entryId: unknown, input: unknown): Promise<PostResult> {
  const parsed = parsePair(parseWith(entryIdSchema, entryId, ['entryId']), parseWith(reversalInputSchema, input));
  if (!parsed.ok) return parsed;
  const [originalId, reversalInput] = parsed.value;
  const original = await findReversibleEntry(context, originalId);
  if (!original.ok) return original;
  const body = buildReversal(original.value, reversalInput);
  const problems = lineAccountProblems(body.lines, await context.stores.readAccounts(), { allowInactive: true });
  if (problems.length > 0) return refusal(problems);
  return appendPosting(context, body);
}

async function findReversibleEntry(context: LedgerContext, entryId: string): Promise<Checked<JournalEntry>> {
  const original = await context.stores.readEntryById(entryId);
  if (original === undefined) {
    return refusal([problem('entryNotFound', `No entry has the id ${JSON.stringify(entryId)}`, ['entryId'])]);
  }
  if (original.reversesEntryId !== undefined) {
    return refusal([
      problem('cannotReverseReversal', `Entry ${JSON.stringify(entryId)} is a reversal; post a new entry instead`, ['entryId']),
    ]);
  }
  return accepted(original);
}

async function appendPosting(context: LedgerContext, body: EntryBody): Promise<PostResult> {
  const entry: JournalEntry = { id: readNewId(context.ids), postedAt: readClock(context.clock), ...body };
  return interpretAppendOutcome(await context.stores.appendEntry(entry), entry);
}
