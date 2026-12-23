import { LedgerStoreDataError } from '../common/errors.js';
import { problem, refusal } from '../common/problems.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import { isSamePosting } from '../journal/samePosting.js';
import type { AppendOutcome } from '../storage/ports.js';
import type { PostResult } from './results.js';

/** Turns the store's answer to an append into the caller's result (design D6, D7). */
export function interpretAppendOutcome(outcome: AppendOutcome, candidate: JournalEntry): PostResult {
  switch (outcome.status) {
    case 'created':
      return { ok: true, status: 'posted', entry: candidate };
    case 'duplicateSourceKey':
      return resolveDuplicate(outcome.existing, candidate);
    case 'alreadyReversed':
      return resolveAlreadyReversed(outcome.existing, candidate);
  }
}

/** The same payload is a retry and returns the original; any difference under the same key is a conflict. */
function resolveDuplicate(existing: JournalEntry, candidate: JournalEntry): PostResult {
  if (existing.sourceKey !== candidate.sourceKey) {
    throw new LedgerStoreDataError(
      `The journal store reported entry ${JSON.stringify(existing.id)} as a duplicate, but its source key differs`,
    );
  }
  if (isSamePosting(existing, candidate)) {
    return { ok: true, status: 'duplicate', entry: existing };
  }
  return refusal([
    problem(
      'sourceKeyConflict',
      `Source key ${JSON.stringify(candidate.sourceKey)} was already posted with another payload; ` +
        'reverse that entry and post the correction under a new key',
      ['sourceKey'],
    ),
  ]);
}

/** A retried reversal (same source key) is a duplicate; any other second reversal is refused. */
function resolveAlreadyReversed(existing: JournalEntry, candidate: JournalEntry): PostResult {
  if (candidate.reversesEntryId === undefined || existing.reversesEntryId !== candidate.reversesEntryId) {
    throw new LedgerStoreDataError(
      `The journal store answered alreadyReversed with entry ${JSON.stringify(existing.id)}, which does not reverse the same entry`,
    );
  }
  if (existing.sourceKey === candidate.sourceKey) {
    return resolveDuplicate(existing, candidate);
  }
  return refusal([
    problem(
      'alreadyReversed',
      `Entry ${JSON.stringify(candidate.reversesEntryId)} was already reversed by entry ${JSON.stringify(existing.id)}`,
      ['entryId'],
    ),
  ]);
}
