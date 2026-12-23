// Deliberately broken stores, one per guarantee, to prove the store contract can fail.
// Type-only imports: the integration test builds them over the published memory store.
import type { JournalEntry } from '../journal/entrySchema.js';
import type { StoreContractCheck } from '../storage/contract/contractSupport.js';
import type { AccountStore, AppendOutcome, JournalStore, LedgerStores } from '../storage/ports.js';
import { delegateAccounts, delegateJournal } from './storeDecorators.js';
import type { AccountOverrides, JournalOverrides } from './storeDecorators.js';

export interface BrokenStoreCase {
  /** What the store does wrong. */
  readonly brokenGuarantee: string;
  /** The contract check that must catch it. */
  readonly failingCheck: string;
  readonly makeStores: () => LedgerStores;
}

type JournalBreaker = (inner: JournalStore) => JournalOverrides;
type AccountBreaker = (inner: AccountStore) => AccountOverrides;

function answeringCreatedInsteadOf(status: AppendOutcome['status']): JournalBreaker {
  return (inner) => ({
    appendEntry: async (entry) => {
      const outcome = await inner.appendEntry(entry);
      return outcome.status === status ? { status: 'created' } : outcome;
    },
  });
}

const reversingPages: JournalBreaker = (inner) => ({
  listEntries: async (query) => {
    const page = await inner.listEntries(query);
    return { ...page, entries: [...page.entries].reverse() };
  },
});

const exceedingLimit: JournalBreaker = (inner) => ({
  listEntries: (query) => inner.listEntries({ ...query, limit: query.limit + 1 }),
});

const ignoringDates: JournalBreaker = (inner) => ({
  listEntries: (query) => inner.listEntries({ ...query, fromDate: undefined, toDate: undefined }),
});

const ignoringAccount: JournalBreaker = (inner) => ({
  listEntries: (query) => inner.listEntries({ ...query, accountCode: undefined }),
});

const droppingOptionalFields: JournalBreaker = (inner) => ({
  appendEntry: (entry) =>
    inner.appendEntry({
      ...entry,
      references: {},
      lines: entry.lines.map((line) => ({
        accountCode: line.accountCode,
        side: line.side,
        amountMinor: line.amountMinor,
        currency: line.currency,
      })),
    }),
});

/** Answers a duplicate source key correctly but lets the new payload replace the stored entry. */
const replacingOnDuplicate: JournalBreaker = (inner) => {
  const replacementsById = new Map<string, JournalEntry>();
  const replacementsBySourceKey = new Map<string, JournalEntry>();
  return {
    appendEntry: async (entry) => {
      const outcome = await inner.appendEntry(entry);
      if (outcome.status === 'duplicateSourceKey') {
        replacementsById.set(outcome.existing.id, entry);
        replacementsBySourceKey.set(outcome.existing.sourceKey, entry);
      }
      return outcome;
    },
    findEntryById: async (id) => replacementsById.get(id) ?? (await inner.findEntryById(id)),
    findEntryBySourceKey: async (sourceKey) =>
      replacementsBySourceKey.get(sourceKey) ?? (await inner.findEntryBySourceKey(sourceKey)),
  };
};

const overwritingAccounts: AccountBreaker = (inner) => ({
  createAccounts: async (accounts) => {
    const existingCodes = new Set((await inner.listAccounts()).map((account) => account.code));
    for (const account of accounts.filter((candidate) => existingCodes.has(candidate.code))) {
      await inner.updateAccount(account);
    }
    return inner.createAccounts(accounts);
  },
});

const ignoringUpdates: AccountBreaker = () => ({ updateAccount: () => Promise.resolve() });

export function brokenStoreCases(makeWorkingStores: () => LedgerStores): readonly BrokenStoreCase[] {
  const breakJournal = (breaker: JournalBreaker) => (): LedgerStores => {
    const stores = makeWorkingStores();
    return { accounts: stores.accounts, journal: delegateJournal(stores.journal, breaker(stores.journal)) };
  };
  const breakAccounts = (breaker: AccountBreaker) => (): LedgerStores => {
    const stores = makeWorkingStores();
    return { accounts: delegateAccounts(stores.accounts, breaker(stores.accounts)), journal: stores.journal };
  };
  return [
    { brokenGuarantee: 'accepts a duplicate source key', failingCheck: 'unique source key', makeStores: breakJournal(answeringCreatedInsteadOf('duplicateSourceKey')) },
    { brokenGuarantee: 'accepts a second reversal', failingCheck: 'unique reversal', makeStores: breakJournal(answeringCreatedInsteadOf('alreadyReversed')) },
    { brokenGuarantee: 'returns entries out of order', failingCheck: 'ordering', makeStores: breakJournal(reversingPages) },
    { brokenGuarantee: 'returns more than the limit', failingCheck: 'paging and limit', makeStores: breakJournal(exceedingLimit) },
    { brokenGuarantee: 'ignores the date range', failingCheck: 'date filter', makeStores: breakJournal(ignoringDates) },
    { brokenGuarantee: 'ignores the account', failingCheck: 'account filter', makeStores: breakJournal(ignoringAccount) },
    { brokenGuarantee: 'drops memos, sub-accounts and references', failingCheck: 'round trip', makeStores: breakJournal(droppingOptionalFields) },
    { brokenGuarantee: 'replaces an entry on a duplicate source key', failingCheck: 'append-only', makeStores: breakJournal(replacingOnDuplicate) },
    { brokenGuarantee: 'overwrites existing accounts', failingCheck: 'accounts create-if-absent', makeStores: breakAccounts(overwritingAccounts) },
    { brokenGuarantee: 'ignores account updates', failingCheck: 'account update', makeStores: breakAccounts(ignoringUpdates) },
  ];
}

/** The check called `name`; a missing check fails the test instead of passing it silently. */
export function checkNamed(checks: readonly StoreContractCheck[], name: string): StoreContractCheck {
  const check = checks.find((candidate) => candidate.name === name);
  if (check === undefined) {
    throw new Error(`The store contract has no check named ${JSON.stringify(name)}`);
  }
  return check;
}

/** The working store's own factory, adapted to the contract's input. */
export function storesFrom(makeStore: () => AccountStore & JournalStore): () => LedgerStores {
  return () => {
    const store = makeStore();
    return { accounts: store, journal: store };
  };
}
