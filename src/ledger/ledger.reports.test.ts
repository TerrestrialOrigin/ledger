import { describe, expect, it } from 'vitest';
import { LedgerStoreDataError } from '../common/errors.js';
import type { EntryQuery } from '../storage/ports.js';
import { credit, debit } from '../testSupport/entryBuilders.js';
import { consignedSale } from '../testSupport/galleryEvents.js';
import { postedEntry, problemsOf, reportOf } from '../testSupport/results.js';
import { recordingListQueries, tamperingListedEntries } from '../testSupport/storeDecorators.js';
import { createTestLedger } from '../testSupport/testLedger.js';
import { reportPageSize } from './checkedStores.js';

describe('ledger reports', () => {
  it('a report reads every page of 1,203 entries in pages of at most 500', async () => {
    const queries: EntryQuery[] = [];
    const { ledger } = await createTestLedger({ wrapJournal: (journal) => recordingListQueries(journal, queries) });
    for (let index = 0; index < 1203; index += 1) {
      postedEntry(
        await ledger.post({ sourceKey: `cash-sale:${index}`, date: '2026-12-01', lines: [debit('1010', 100), credit('4200', 100)] }),
      );
    }

    const trialBalance = reportOf(await ledger.trialBalance({ asOf: '2026-12-31' }));
    expect(trialBalance.sections[0]?.rows).toEqual([
      expect.objectContaining({ accountCode: '1010', debitMinor: 120300, creditMinor: 0 }),
      expect.objectContaining({ accountCode: '4200', debitMinor: 0, creditMinor: 120300 }),
    ]);
    expect(reportPageSize).toBe(500);
    expect(queries).toHaveLength(3);
    expect(queries.every((query) => query.limit <= 500)).toBe(true);
  });

  it('a stored entry that no longer balances fails the report naming the entry', async () => {
    const { ledger, store } = await createTestLedger({
      wrapJournal: (journal) =>
        tamperingListedEntries(journal, (entry) => ({
          ...entry,
          lines: entry.lines.map((line, index) => (index === 0 ? { ...line, amountMinor: line.amountMinor + 1 } : line)),
        })),
    });
    const sale = postedEntry(await ledger.post(consignedSale));
    expect(await store.findEntryById(sale.id)).toEqual(sale);

    const report = ledger.trialBalance({ asOf: '2026-12-31' });
    await expect(report).rejects.toBeInstanceOf(LedgerStoreDataError);
    await expect(report).rejects.toThrow(sale.id);
  });

  it('refuses report queries with impossible dates, reversed periods or unknown accounts', async () => {
    const { ledger } = await createTestLedger();
    expect(problemsOf(await ledger.trialBalance({ asOf: '2026-02-30' }))).toEqual([
      expect.objectContaining({ code: 'invalidInput', path: ['asOf'] }),
    ]);
    expect(problemsOf(await ledger.incomeStatement({ fromDate: '2026-12-31', toDate: '2026-12-01' }))).toEqual([
      expect.objectContaining({ code: 'invalidInput', path: ['toDate'] }),
    ]);
    expect(
      problemsOf(await ledger.accountStatement({ accountCode: '9999', fromDate: '2026-12-01', toDate: '2026-12-31' })),
    ).toEqual([expect.objectContaining({ code: 'unknownAccount', path: ['accountCode'] })]);
  });
});
