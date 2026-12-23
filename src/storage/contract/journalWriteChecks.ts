import type { JournalEntry } from '../../journal/entrySchema.js';
import type { JournalStore, LedgerStores } from '../ports.js';
import { appendAllCreated, contractAccounts, contractEntry, detailedContractEntry, listAllPages } from './contractFixtures.js';
import { sameEntry } from './contractSupport.js';
import type { CheckDefinition, Verdict } from './contractSupport.js';

async function prepare(stores: LedgerStores): Promise<JournalStore> {
  await stores.accounts.createAccounts(contractAccounts);
  return stores.journal;
}

async function requireStoredUnchanged(journal: JournalStore, expected: JournalEntry, verdict: Verdict): Promise<void> {
  const byId = await journal.findEntryById(expected.id);
  verdict.require(byId !== undefined && sameEntry(byId, expected), `findEntryById(${expected.id}) did not return the entry as appended`);
  const bySourceKey = await journal.findEntryBySourceKey(expected.sourceKey);
  verdict.require(
    bySourceKey !== undefined && sameEntry(bySourceKey, expected),
    `findEntryBySourceKey(${expected.sourceKey}) did not return the entry as appended`,
  );
}

export const roundTripCheck: CheckDefinition = {
  name: 'round trip',
  exercise: async (stores, verdict) => {
    const journal = await prepare(stores);
    const entry = detailedContractEntry();
    await appendAllCreated(journal, [entry], verdict);
    await requireStoredUnchanged(journal, entry, verdict);
    const listed = await listAllPages(journal, {}, 10, verdict);
    verdict.require(listed.length === 1 && listed.every((stored) => sameEntry(stored, entry)), 'listEntries did not return the entry as appended');
    verdict.require((await journal.findEntryById(globalThis.crypto.randomUUID())) === undefined, 'findEntryById found an unknown id');
    verdict.require((await journal.findEntryBySourceKey('contract:unknown')) === undefined, 'findEntryBySourceKey found an unknown key');
  },
};

export const uniqueSourceKeyCheck: CheckDefinition = {
  name: 'unique source key',
  exercise: async (stores, verdict) => {
    const journal = await prepare(stores);
    const original = contractEntry({ sourceKey: 'contract:payment:1' });
    const second = contractEntry({ sourceKey: original.sourceKey, amountMinor: 999 });
    await appendAllCreated(journal, [original], verdict);
    const outcome = await journal.appendEntry(second);
    if (outcome.status !== 'duplicateSourceKey') {
      return verdict.fail(`a second entry with source key ${original.sourceKey} was answered ${outcome.status}, not duplicateSourceKey`);
    }
    verdict.require(sameEntry(outcome.existing, original), 'the duplicateSourceKey outcome did not carry the original entry');
    verdict.require((await journal.findEntryById(second.id)) === undefined, 'the second entry with the same source key was stored');
  },
};

export const uniqueReversalCheck: CheckDefinition = {
  name: 'unique reversal',
  exercise: async (stores, verdict) => {
    const journal = await prepare(stores);
    const original = contractEntry({ sourceKey: 'contract:sale:1' });
    const firstReversal = contractEntry({ sourceKey: 'contract:reversal:1', reversesEntryId: original.id });
    const secondReversal = contractEntry({ sourceKey: 'contract:reversal:2', reversesEntryId: original.id });
    await appendAllCreated(journal, [original, firstReversal], verdict);
    const outcome = await journal.appendEntry(secondReversal);
    if (outcome.status !== 'alreadyReversed') {
      return verdict.fail(`a second reversal of entry ${original.id} was answered ${outcome.status}, not alreadyReversed`);
    }
    verdict.require(sameEntry(outcome.existing, firstReversal), 'the alreadyReversed outcome did not carry the first reversal');
    verdict.require((await journal.findEntryById(secondReversal.id)) === undefined, 'the second reversal was stored');
  },
};

export const appendOnlyCheck: CheckDefinition = {
  name: 'append-only',
  exercise: async (stores, verdict) => {
    const journal = await prepare(stores);
    const original = contractEntry({ sourceKey: 'contract:sale:2' });
    await appendAllCreated(journal, [original], verdict);
    await journal.appendEntry(contractEntry({ sourceKey: original.sourceKey, amountMinor: 5 }));
    await tamperWithCopy(journal, original.id);
    await requireStoredUnchanged(journal, original, verdict);
  },
};

/** Changes an object the store handed out; a store that shares references with its callers lets history change. */
async function tamperWithCopy(journal: JournalStore, id: string): Promise<void> {
  const copy = await journal.findEntryById(id);
  if (copy === undefined) return;
  Reflect.set(copy, 'description', 'changed by a caller');
  const firstLine = copy.lines[0];
  if (firstLine !== undefined) Reflect.set(firstLine, 'amountMinor', 1);
}
