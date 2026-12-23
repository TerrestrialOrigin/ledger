import { z } from 'zod';
import type { Account } from '../accounts/accountSchema.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import { compareJournalOrder, matchesEntryFilter } from './journalOrder.js';
import type { JournalPosition } from './journalOrder.js';
import { maxEntryPageLimit } from './ports.js';
import type { AccountStore, AppendOutcome, EntryPage, EntryQuery, JournalStore } from './ports.js';

/** One object that is both stores, for tests and small hosts. */
export type MemoryLedgerStore = AccountStore & JournalStore;

interface JournalState {
  /** Kept in journal order. */
  readonly ordered: JournalEntry[];
  readonly byId: Map<string, JournalEntry>;
  readonly bySourceKey: Map<string, JournalEntry>;
  readonly byReversedEntryId: Map<string, JournalEntry>;
}

/**
 * An in-memory store that keeps every guarantee of the storage ports. Everything goes in and comes out as a copy,
 * so no caller can change stored history through a reference.
 */
export function createMemoryLedgerStore(): MemoryLedgerStore {
  return { ...createMemoryAccountStore(), ...createMemoryJournalStore() };
}

function createMemoryAccountStore(): AccountStore {
  const accountsByCode = new Map<string, Account>();
  return {
    listAccounts: () => runAsync(() => [...accountsByCode.values()].map((account) => structuredClone(account))),
    createAccounts: (accounts) => runAsync(() => ({ created: insertMissingAccounts(accountsByCode, accounts) })),
    updateAccount: (account) =>
      runAsync(() => {
        replaceAccount(accountsByCode, account);
      }),
  };
}

function insertMissingAccounts(accountsByCode: Map<string, Account>, accounts: readonly Account[]): string[] {
  const created: string[] = [];
  for (const account of accounts) {
    if (accountsByCode.has(account.code)) continue;
    accountsByCode.set(account.code, structuredClone(account));
    created.push(account.code);
  }
  return created;
}

function replaceAccount(accountsByCode: Map<string, Account>, account: Account): void {
  if (!accountsByCode.has(account.code)) {
    throw new Error(`No account with code ${JSON.stringify(account.code)} to update`);
  }
  accountsByCode.set(account.code, structuredClone(account));
}

function createMemoryJournalStore(): JournalStore {
  const state: JournalState = { ordered: [], byId: new Map(), bySourceKey: new Map(), byReversedEntryId: new Map() };
  return {
    appendEntry: (entry) => runAsync(() => appendToJournal(state, entry)),
    findEntryById: (id) => runAsync(() => copyIfPresent(state.byId.get(id))),
    findEntryBySourceKey: (sourceKey) => runAsync(() => copyIfPresent(state.bySourceKey.get(sourceKey))),
    listEntries: (query) => runAsync(() => listJournalPage(state, query)),
  };
}

function appendToJournal(state: JournalState, entry: JournalEntry): AppendOutcome {
  const sameSourceKey = state.bySourceKey.get(entry.sourceKey);
  if (sameSourceKey !== undefined) {
    return { status: 'duplicateSourceKey', existing: structuredClone(sameSourceKey) };
  }
  const earlierReversal =
    entry.reversesEntryId === undefined ? undefined : state.byReversedEntryId.get(entry.reversesEntryId);
  if (earlierReversal !== undefined) {
    return { status: 'alreadyReversed', existing: structuredClone(earlierReversal) };
  }
  if (state.byId.has(entry.id)) {
    throw new Error(`An entry with id ${JSON.stringify(entry.id)} already exists`);
  }
  insertEntry(state, structuredClone(entry));
  return { status: 'created' };
}

function insertEntry(state: JournalState, entry: JournalEntry): void {
  state.byId.set(entry.id, entry);
  state.bySourceKey.set(entry.sourceKey, entry);
  if (entry.reversesEntryId !== undefined) {
    state.byReversedEntryId.set(entry.reversesEntryId, entry);
  }
  const position = state.ordered.findIndex((other) => compareJournalOrder(entry, other) < 0);
  state.ordered.splice(position === -1 ? state.ordered.length : position, 0, entry);
}

function listJournalPage(state: JournalState, query: EntryQuery): EntryPage {
  assertPageLimit(query.limit);
  const after = query.cursor === undefined ? undefined : decodeCursor(query.cursor);
  const matching = state.ordered.filter(
    (entry) => matchesEntryFilter(entry, query) && (after === undefined || compareJournalOrder(entry, after) > 0),
  );
  const entries = matching.slice(0, query.limit).map((entry) => structuredClone(entry));
  const lastEntry = entries.at(-1);
  if (matching.length > query.limit && lastEntry !== undefined) {
    return { entries, nextCursor: encodeCursor(lastEntry) };
  }
  return { entries };
}

function assertPageLimit(limit: number): void {
  if (!Number.isInteger(limit) || limit < 1 || limit > maxEntryPageLimit) {
    throw new RangeError(`limit must be an integer from 1 to ${maxEntryPageLimit}`);
  }
}

const cursorSchema = z.tuple([z.string(), z.string(), z.string()]);

function encodeCursor(position: JournalPosition): string {
  return JSON.stringify([position.date, position.postedAt, position.id]);
}

function decodeCursor(cursor: string): JournalPosition {
  const parsed = cursorSchema.safeParse(readCursorJson(cursor));
  if (!parsed.success) {
    throw new Error('The cursor was not issued by this store');
  }
  const [date, postedAt, id] = parsed.data;
  return { date, postedAt, id };
}

function readCursorJson(cursor: string): unknown {
  try {
    return JSON.parse(cursor);
  } catch (error) {
    throw new Error('The cursor was not issued by this store', { cause: error });
  }
}

function copyIfPresent(entry: JournalEntry | undefined): JournalEntry | undefined {
  return entry === undefined ? undefined : structuredClone(entry);
}

/** Runs synchronous work as a promise, so a thrown error becomes a rejection like a real store's. */
function runAsync<T>(work: () => T): Promise<T> {
  return new Promise<T>((resolve) => {
    resolve(work());
  });
}
