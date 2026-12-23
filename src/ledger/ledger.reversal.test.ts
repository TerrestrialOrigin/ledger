import { describe, expect, it } from 'vitest';
import { credit, debit } from '../testSupport/entryBuilders.js';
import { consignedSale } from '../testSupport/galleryEvents.js';
import { postedEntry, problemsOf, reportOf } from '../testSupport/results.js';
import { createTestLedger } from '../testSupport/testLedger.js';

const suppliesBookedAsAdvertising = {
  sourceKey: 'bill:supplies:1',
  date: '2026-12-02',
  description: 'Gallery supplies',
  lines: [debit('6400', 5000), credit('1000', 5000)],
};

function reversalOf(sourceKey: string): { sourceKey: string; date: string; description: string } {
  return { sourceKey, date: '2026-12-03', description: 'Reversal of a mistaken entry' };
}

describe('ledger reversals', () => {
  it('a reversal mirrors every line and restores the balances', async () => {
    const { ledger, store } = await createTestLedger();
    const sale = postedEntry(await ledger.post(consignedSale));
    const mistaken = postedEntry(await ledger.post(suppliesBookedAsAdvertising));

    const reversal = postedEntry(await ledger.reverse(mistaken.id, reversalOf('bill:supplies:1:reversal')));
    expect(reversal).toEqual(
      expect.objectContaining({
        reversesEntryId: mistaken.id,
        sourceKey: 'bill:supplies:1:reversal',
        date: '2026-12-03',
        lines: [credit('6400', 5000), debit('1000', 5000)],
      }),
    );
    const saleReversal = postedEntry(await ledger.reverse(sale.id, reversalOf('square:payment:P1:reversal')));
    expect(saleReversal.lines).toEqual(
      sale.lines.map((line) => ({ ...line, side: line.side === 'debit' ? 'credit' : 'debit' })),
    );

    postedEntry(await ledger.post({ ...suppliesBookedAsAdvertising, sourceKey: 'bill:supplies:1:corrected', lines: [debit('6700', 5000), credit('1000', 5000)] }));
    expect((await store.listEntries({ limit: 10 })).entries).toHaveLength(5);
    const rows = reportOf(await ledger.trialBalance({ asOf: '2026-12-31' })).sections[0]?.rows ?? [];
    expect(rows.find((row) => row.accountCode === '6400')).toEqual(expect.objectContaining({ debitMinor: 0, creditMinor: 0 }));
    expect(rows.find((row) => row.accountCode === '6700')).toEqual(expect.objectContaining({ debitMinor: 5000, creditMinor: 0 }));
    expect(rows.find((row) => row.accountCode === '4000')).toEqual(expect.objectContaining({ debitMinor: 0, creditMinor: 0 }));
  });

  it('an entry is reversed at most once', async () => {
    const { ledger } = await createTestLedger();
    const mistaken = postedEntry(await ledger.post(suppliesBookedAsAdvertising));
    postedEntry(await ledger.reverse(mistaken.id, reversalOf('reversal:1')));
    expect(problemsOf(await ledger.reverse(mistaken.id, reversalOf('reversal:2')))).toEqual([
      expect.objectContaining({ code: 'alreadyReversed', path: ['entryId'] }),
    ]);
  });

  it('a retried reversal under the same source key returns it as duplicate', async () => {
    const { ledger } = await createTestLedger();
    const mistaken = postedEntry(await ledger.post(suppliesBookedAsAdvertising));
    const reversal = postedEntry(await ledger.reverse(mistaken.id, reversalOf('reversal:1')));
    expect(await ledger.reverse(mistaken.id, reversalOf('reversal:1'))).toEqual({ ok: true, status: 'duplicate', entry: reversal });
  });

  it('a reversal cannot be reversed', async () => {
    const { ledger } = await createTestLedger();
    const mistaken = postedEntry(await ledger.post(suppliesBookedAsAdvertising));
    const reversal = postedEntry(await ledger.reverse(mistaken.id, reversalOf('reversal:1')));
    expect(problemsOf(await ledger.reverse(reversal.id, reversalOf('reversal:of-reversal')))).toEqual([
      expect.objectContaining({ code: 'cannotReverseReversal', path: ['entryId'] }),
    ]);
  });

  it('a reversal is accepted on an account retired since', async () => {
    const { ledger } = await createTestLedger();
    const premium = postedEntry(
      await ledger.post({ sourceKey: 'bill:insurance:1', date: '2026-12-01', lines: [debit('6300', 12000), credit('1000', 12000)] }),
    );
    expect((await ledger.updateAccount('6300', { active: false })).ok).toBe(true);
    const result = await ledger.reverse(premium.id, reversalOf('bill:insurance:1:reversal'));
    expect(result).toEqual(expect.objectContaining({ ok: true, status: 'posted' }));
  });

  it('reversing an unknown id is entryNotFound', async () => {
    const { ledger } = await createTestLedger();
    expect(problemsOf(await ledger.reverse('entry-999999', reversalOf('reversal:unknown')))).toEqual([
      expect.objectContaining({ code: 'entryNotFound', path: ['entryId'] }),
    ]);
  });
});
