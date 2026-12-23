// Decorators over a working store: spy on it, make it fail, or make it return tampered data.
// Type-only imports: usable with the built package too.
import type { Account } from '../accounts/accountSchema.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import type { AccountStore, AppendOutcome, EntryPage, EntryQuery, JournalStore } from '../storage/ports.js';

/** Replacement journal operations (function-typed properties, so they can be passed around unbound). */
export interface JournalOverrides {
  readonly appendEntry?: (entry: JournalEntry) => Promise<AppendOutcome>;
  readonly findEntryById?: (id: string) => Promise<JournalEntry | undefined>;
  readonly findEntryBySourceKey?: (sourceKey: string) => Promise<JournalEntry | undefined>;
  readonly listEntries?: (query: EntryQuery) => Promise<EntryPage>;
}

export interface AccountOverrides {
  readonly listAccounts?: () => Promise<readonly Account[]>;
  readonly createAccounts?: (accounts: readonly Account[]) => Promise<{ readonly created: readonly string[] }>;
  readonly updateAccount?: (account: Account) => Promise<void>;
}

export function delegateJournal(inner: JournalStore, overrides: JournalOverrides = {}): JournalStore {
  return {
    appendEntry: overrides.appendEntry ?? ((entry) => inner.appendEntry(entry)),
    findEntryById: overrides.findEntryById ?? ((id) => inner.findEntryById(id)),
    findEntryBySourceKey: overrides.findEntryBySourceKey ?? ((sourceKey) => inner.findEntryBySourceKey(sourceKey)),
    listEntries: overrides.listEntries ?? ((query) => inner.listEntries(query)),
  };
}

export function delegateAccounts(inner: AccountStore, overrides: AccountOverrides = {}): AccountStore {
  return {
    listAccounts: overrides.listAccounts ?? (() => inner.listAccounts()),
    createAccounts: overrides.createAccounts ?? ((accounts) => inner.createAccounts(accounts)),
    updateAccount: overrides.updateAccount ?? ((account) => inner.updateAccount(account)),
  };
}

/** Records every `listEntries` query into `queries`. */
export function recordingListQueries(inner: JournalStore, queries: EntryQuery[]): JournalStore {
  return delegateJournal(inner, {
    listEntries: (query) => {
      queries.push(query);
      return inner.listEntries(query);
    },
  });
}

/** Appending and listing reject with `error`, as a store that is down would. */
export function failingJournal(inner: JournalStore, error: Error): JournalStore {
  return delegateJournal(inner, {
    appendEntry: () => Promise.reject(error),
    listEntries: () => Promise.reject(error),
  });
}

/** Listed entries pass through `tamper`, as rows edited outside the library would. */
export function tamperingListedEntries(inner: JournalStore, tamper: (entry: JournalEntry) => JournalEntry): JournalStore {
  return delegateJournal(inner, {
    listEntries: async (query) => {
      const page = await inner.listEntries(query);
      return { ...page, entries: page.entries.map(tamper) };
    },
  });
}
