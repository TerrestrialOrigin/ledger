import { z } from 'zod';
import type { Account } from '../accounts/accountSchema.js';
import { LedgerStoreDataError } from '../common/errors.js';
import { summarizeZodError } from '../common/parse.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import { compareJournalOrder, matchesEntryFilter } from '../storage/journalOrder.js';
import type { EntryFilter } from '../storage/journalOrder.js';
import type { AppendOutcome, EntryQuery, JournalStore, LedgerStores } from '../storage/ports.js';
import { parseAppendOutcome, parseStoredAccounts, parseStoredEntry, parseStoredEntryOrAbsent } from './storedData.js';

/** Reports read the journal in pages of this size until the store reports no next page (design D10). */
export const reportPageSize = 500;

/** The host's stores, with everything they return re-validated. Store rejections pass through unchanged. */
export interface CheckedStores {
  readAccounts(): Promise<readonly Account[]>;
  /** Returns the codes the store actually created. */
  createAccounts(accounts: readonly Account[]): Promise<readonly string[]>;
  updateAccount(account: Account): Promise<void>;
  readEntryById(id: string): Promise<JournalEntry | undefined>;
  appendEntry(entry: JournalEntry): Promise<AppendOutcome>;
  /** Every entry matching the filter, in journal order: complete, or the call fails. */
  readAllEntries(filter: EntryFilter): Promise<readonly JournalEntry[]>;
}

export function createCheckedStores(stores: LedgerStores): CheckedStores {
  return {
    readAccounts: async () => parseStoredAccounts(await stores.accounts.listAccounts()),
    createAccounts: async (accounts) => parseCreatedCodes(await stores.accounts.createAccounts(accounts), accounts),
    updateAccount: (account) => stores.accounts.updateAccount(account),
    readEntryById: async (id) => parseStoredEntryOrAbsent(await stores.journal.findEntryById(id)),
    appendEntry: async (entry) => parseAppendOutcome(await stores.journal.appendEntry(entry)),
    readAllEntries: (filter) => readAllEntries(stores.journal, filter),
  };
}

const createdEnvelope = z.object({ created: z.array(z.string()) });

function parseCreatedCodes(raw: unknown, requested: readonly Account[]): readonly string[] {
  const parsed = createdEnvelope.safeParse(raw);
  if (!parsed.success) {
    throw new LedgerStoreDataError(`The account store returned an invalid creation result: ${summarizeZodError(parsed.error)}`);
  }
  const requestedCodes = new Set(requested.map((account) => account.code));
  const unexpected = parsed.data.created.filter((code) => !requestedCodes.has(code));
  if (unexpected.length > 0) {
    throw new LedgerStoreDataError(`The account store reported creating accounts it was not asked for: ${unexpected.join(', ')}`);
  }
  return parsed.data.created;
}

const pageEnvelope = z.object({ entries: z.array(z.unknown()), nextCursor: z.string().min(1).optional() });

interface CheckedPage {
  readonly entries: readonly JournalEntry[];
  readonly nextCursor: string | undefined;
}

async function readAllEntries(journal: JournalStore, filter: EntryFilter): Promise<readonly JournalEntry[]> {
  const collected: JournalEntry[] = [];
  let cursor: string | undefined;
  do {
    const page = await readPage(journal, { ...filter, cursor, limit: reportPageSize });
    appendInJournalOrder(collected, page.entries, filter);
    cursor = nextCursorAfter(cursor, page.nextCursor);
  } while (cursor !== undefined);
  return collected;
}

async function readPage(journal: JournalStore, query: EntryQuery): Promise<CheckedPage> {
  const envelope = pageEnvelope.safeParse(await journal.listEntries(query));
  if (!envelope.success) {
    throw new LedgerStoreDataError(`The journal store returned an invalid page: ${summarizeZodError(envelope.error)}`);
  }
  if (envelope.data.entries.length > query.limit) {
    throw new LedgerStoreDataError(
      `The journal store returned ${envelope.data.entries.length} entries for a page limit of ${query.limit}`,
    );
  }
  return { entries: envelope.data.entries.map(parseStoredEntry), nextCursor: envelope.data.nextCursor };
}

/** Adds a page to what was read, refusing entries outside the query or out of journal order. */
function appendInJournalOrder(collected: JournalEntry[], entries: readonly JournalEntry[], filter: EntryFilter): void {
  for (const entry of entries) {
    if (!matchesEntryFilter(entry, filter)) {
      throw new LedgerStoreDataError(`The journal store returned entry ${JSON.stringify(entry.id)}, which the query excludes`);
    }
    const previous = collected.at(-1);
    if (previous !== undefined && compareJournalOrder(previous, entry) >= 0) {
      throw new LedgerStoreDataError(`The journal store returned entry ${JSON.stringify(entry.id)} out of journal order`);
    }
    collected.push(entry);
  }
}

function nextCursorAfter(previous: string | undefined, next: string | undefined): string | undefined {
  if (next !== undefined && next === previous) {
    throw new LedgerStoreDataError('The journal store returned the same cursor twice; paging would never end');
  }
  return next;
}
