import type { Account } from '../../accounts/accountSchema.js';
import type { JournalEntry, JournalLine } from '../../journal/entrySchema.js';
import type { EntryFilter } from '../journalOrder.js';
import type { JournalStore } from '../ports.js';
import type { Verdict } from './contractSupport.js';

export const contractBank: Account = { code: 'contract-bank', name: 'Contract bank', type: 'asset', contra: false, active: true };
export const contractSales: Account = {
  code: 'contract-sales',
  name: 'Contract sales',
  type: 'income',
  contra: false,
  active: true,
  description: 'Created by the ledger store contract',
};
export const contractFees: Account = { code: 'contract-fees', name: 'Contract fees', type: 'expense', contra: false, active: true };
export const contractAccounts: readonly Account[] = [contractBank, contractSales, contractFees];

/** Most pages the contract follows before deciding a store never reaches its last page. */
const maxPagesFollowed = 1000;

export interface ContractEntryOptions {
  readonly sourceKey: string;
  readonly date?: string;
  readonly postedAt?: string;
  readonly amountMinor?: number;
  readonly creditAccountCode?: string;
  readonly reversesEntryId?: string;
}

/** A small balanced entry with a fresh UUID id (hosts may store ids in a UUID column). */
export function contractEntry(options: ContractEntryOptions): JournalEntry {
  const amountMinor = options.amountMinor ?? 1000;
  return {
    id: globalThis.crypto.randomUUID(),
    sourceKey: options.sourceKey,
    date: options.date ?? '2026-03-01',
    description: 'Store contract entry',
    postedAt: options.postedAt ?? '2026-03-01T10:00:00.000Z',
    references: {},
    lines: [
      { accountCode: contractBank.code, side: 'debit', amountMinor, currency: 'USD' },
      { accountCode: options.creditAccountCode ?? contractSales.code, side: 'credit', amountMinor, currency: 'USD' },
    ],
    ...(options.reversesEntryId === undefined ? {} : { reversesEntryId: options.reversesEntryId }),
  };
}

/** An entry that uses every optional field, to prove a store keeps them all. */
export function detailedContractEntry(): JournalEntry {
  const lines: readonly JournalLine[] = [
    { accountCode: contractBank.code, side: 'debit', amountMinor: 108038, currency: 'USD', memo: 'Net of fee' },
    { accountCode: contractFees.code, side: 'debit', amountMinor: 2962, currency: 'USD' },
    { accountCode: contractSales.code, side: 'credit', amountMinor: 111000, currency: 'USD', subaccount: 'artist:A-1' },
    { accountCode: contractBank.code, side: 'debit', amountMinor: 500, currency: 'EUR' },
    { accountCode: contractSales.code, side: 'credit', amountMinor: 500, currency: 'EUR' },
  ];
  return {
    ...contractEntry({ sourceKey: 'contract:detailed:1', date: '2026-02-28' }),
    description: 'Every optional field — façade',
    references: { saleId: 'sale-1', squarePaymentId: 'payment-1' },
    lines,
  };
}

/** Appends entries one by one; each must be created. */
export async function appendAllCreated(
  journal: JournalStore,
  entries: readonly JournalEntry[],
  verdict: Verdict,
): Promise<void> {
  for (const entry of entries) {
    const outcome = await journal.appendEntry(entry);
    verdict.require(
      outcome.status === 'created',
      `appending a new entry (source key ${entry.sourceKey}) was answered ${outcome.status}, not created`,
    );
  }
}

/** Follows every page of a query; each page must respect the limit and the pages must end. */
export async function listAllPages(
  journal: JournalStore,
  filter: EntryFilter,
  limit: number,
  verdict: Verdict,
): Promise<readonly JournalEntry[]> {
  const collected: JournalEntry[] = [];
  let cursor: string | undefined;
  for (let pageNumber = 0; pageNumber < maxPagesFollowed; pageNumber += 1) {
    const page = await journal.listEntries({ ...filter, cursor, limit });
    verdict.require(page.entries.length <= limit, `a page held ${page.entries.length} entries for limit ${limit}`);
    collected.push(...page.entries);
    if (page.nextCursor === undefined) {
      return collected;
    }
    cursor = page.nextCursor;
  }
  return verdict.fail(`listing never reached a last page after ${maxPagesFollowed} pages`);
}

export function sourceKeysOf(entries: readonly JournalEntry[]): string {
  return entries.map((entry) => entry.sourceKey).join(', ');
}
