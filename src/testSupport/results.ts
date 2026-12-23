// Unwrapping helpers for ledger results. Type-only imports: usable with the built package too.
import type { Problem, Refusal } from '../common/problems.js';
import type { EntryInput, JournalEntry } from '../journal/entrySchema.js';
import type { Ledger } from '../ledger/ledgerApi.js';
import type { PostResult, ReportResult } from '../ledger/results.js';

export function postedEntry(result: PostResult): JournalEntry {
  if (!result.ok) {
    throw new Error(`Expected the entry to post, but it was refused: ${JSON.stringify(result.problems)}`);
  }
  return result.entry;
}

export function reportOf<Report>(result: ReportResult<Report>): Report {
  if (!result.ok) {
    throw new Error(`Expected a report, but the query was refused: ${JSON.stringify(result.problems)}`);
  }
  return result.report;
}

export function problemsOf(result: { readonly ok: true } | Refusal): readonly Problem[] {
  if (result.ok) {
    throw new Error('Expected a refusal, but the call succeeded');
  }
  return result.problems;
}

/** Posts each input in order; every one must post. */
export async function postAll(ledger: Pick<Ledger, 'post'>, inputs: readonly EntryInput[]): Promise<readonly JournalEntry[]> {
  const entries: JournalEntry[] = [];
  for (const input of inputs) {
    entries.push(postedEntry(await ledger.post(input)));
  }
  return entries;
}
