import type { Account } from '../accounts/accountSchema.js';
import type { JournalEntry } from '../journal/entrySchema.js';

/** The most entries one `listEntries` call may return. */
export const maxEntryPageLimit = 1000;

/**
 * The host's chart of accounts. Accounts are never deleted.
 * Everything returned is re-validated by the ledger.
 */
export interface AccountStore {
  /** Every account (a chart holds at most 2,000). */
  listAccounts(): Promise<readonly Account[]>;
  /** Inserts the accounts whose code is absent, in one transaction; returns the codes it inserted. */
  createAccounts(accounts: readonly Account[]): Promise<{ readonly created: readonly string[] }>;
  /** Replaces the stored account with the same code. */
  updateAccount(account: Account): Promise<void>;
}

/** What happened when the ledger asked to append an entry. */
export type AppendOutcome =
  | { readonly status: 'created' }
  | { readonly status: 'duplicateSourceKey'; readonly existing: JournalEntry }
  | { readonly status: 'alreadyReversed'; readonly existing: JournalEntry };

export interface EntryQuery {
  /** First business day to include, `YYYY-MM-DD`. */
  readonly fromDate?: string | undefined;
  /** Last business day to include, `YYYY-MM-DD`. */
  readonly toDate?: string | undefined;
  /** Only entries with at least one line on this account. */
  readonly accountCode?: string | undefined;
  /** The `nextCursor` of the previous page. */
  readonly cursor?: string | undefined;
  /** 1 to 1,000. */
  readonly limit: number;
}

export interface EntryPage {
  readonly entries: readonly JournalEntry[];
  /** Absent on the last page. */
  readonly nextCursor?: string | undefined;
}

/**
 * The host's journal. Guarantees (checked by `ledgerStoreContract`): one entry per `sourceKey`; one entry per
 * `reversesEntryId`; entries are never updated or deleted; `listEntries` orders by date, then `postedAt`, then `id`,
 * filters by date range and account, pages with an opaque cursor and never returns more than `limit`.
 */
export interface JournalStore {
  /** One atomic write: either the entry is stored, or the existing entry that blocks it is returned. */
  appendEntry(entry: JournalEntry): Promise<AppendOutcome>;
  findEntryById(id: string): Promise<JournalEntry | undefined>;
  findEntryBySourceKey(sourceKey: string): Promise<JournalEntry | undefined>;
  listEntries(query: EntryQuery): Promise<EntryPage>;
}

/** Both stores, as a host wires them into `createLedger` or the store contract. */
export interface LedgerStores {
  readonly accounts: AccountStore;
  readonly journal: JournalStore;
}
