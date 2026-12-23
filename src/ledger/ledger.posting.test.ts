import { describe, expect, it } from 'vitest';
import { credit, debit } from '../testSupport/entryBuilders.js';
import { consignedSale } from '../testSupport/galleryEvents.js';
import { postedEntry, problemsOf, reportOf } from '../testSupport/results.js';
import { fixedInstant } from '../testSupport/seams.js';
import { failingJournal } from '../testSupport/storeDecorators.js';
import { createTestLedger } from '../testSupport/testLedger.js';

const insurancePremium = {
  sourceKey: 'bill:insurance:1',
  date: '2026-12-01',
  description: 'Insurance premium',
  lines: [debit('6300', 12000), credit('1000', 12000)],
};

describe('ledger posting', () => {
  it('posts a balanced entry with id, posting time and lines', async () => {
    const { ledger, store } = await createTestLedger();
    const result = await ledger.post(consignedSale);
    expect(result).toEqual({
      ok: true,
      status: 'posted',
      entry: {
        id: 'entry-000001',
        postedAt: fixedInstant,
        sourceKey: 'square:payment:P1',
        date: '2026-12-01',
        description: 'Consigned sale paid by card',
        references: { saleId: 'sale-1', squarePaymentId: 'P1' },
        lines: consignedSale.lines,
      },
    });
    expect(await store.findEntryById('entry-000001')).toEqual(postedEntry(result));
  });

  it('an inactive account takes no new postings but still counts in reports', async () => {
    const { ledger } = await createTestLedger();
    postedEntry(await ledger.post(insurancePremium));
    expect((await ledger.updateAccount('6300', { active: false })).ok).toBe(true);

    const refused = await ledger.post({ ...insurancePremium, sourceKey: 'bill:insurance:2' });
    expect(problemsOf(refused)).toEqual([
      expect.objectContaining({ code: 'inactiveAccount', path: ['lines', 0, 'accountCode'] }),
    ]);

    const trialBalance = reportOf(await ledger.trialBalance({ asOf: '2026-12-31' }));
    expect(trialBalance.sections[0]?.rows).toContainEqual(
      expect.objectContaining({ accountCode: '6300', debitMinor: 12000, creditMinor: 0 }),
    );
    const incomeStatement = reportOf(await ledger.incomeStatement({ fromDate: '2026-12-01', toDate: '2026-12-31' }));
    expect(incomeStatement.sections[0]?.totalExpensesMinor).toBe(12000);
  });

  it('an unknown account is refused at the line\'s path', async () => {
    const { ledger, store } = await createTestLedger();
    const result = await ledger.post({
      sourceKey: 'test:typo',
      date: '2026-12-01',
      lines: [debit('1000', 100), credit('9999', 100)],
    });
    expect(problemsOf(result)).toEqual([
      expect.objectContaining({ code: 'unknownAccount', path: ['lines', 1, 'accountCode'] }),
    ]);
    expect((await store.listEntries({ limit: 10 })).entries).toEqual([]);
  });

  it('lists every problem of a refused entry and stores nothing', async () => {
    const { ledger, store } = await createTestLedger();
    const result = await ledger.post({
      sourceKey: 'test:many-problems',
      date: '2026-12-01',
      lines: [debit('1000', 500), credit('9999', 400)],
    });
    expect(problemsOf(result).map((found) => found.code)).toEqual(['unbalanced', 'unknownAccount']);
    expect((await store.listEntries({ limit: 10 })).entries).toEqual([]);
  });

  it('the same key and payload returns the original as duplicate', async () => {
    const { ledger, store } = await createTestLedger();
    const original = postedEntry(await ledger.post(consignedSale));
    const repeat = await ledger.post(consignedSale);
    expect(repeat).toEqual({ ok: true, status: 'duplicate', entry: original });
    expect((await store.listEntries({ limit: 10 })).entries).toHaveLength(1);
  });

  it('two concurrent posts of one key store one entry and both return it', async () => {
    const { ledger, store } = await createTestLedger();
    const [first, second] = await Promise.all([ledger.post(consignedSale), ledger.post(consignedSale)]);
    const statuses = [first, second].map((result) => (result.ok ? result.status : 'refused')).sort();
    expect(statuses).toEqual(['duplicate', 'posted']);
    expect(postedEntry(first)).toEqual(postedEntry(second));
    expect((await store.listEntries({ limit: 10 })).entries).toHaveLength(1);
  });

  it('the same key with another payload is a sourceKeyConflict', async () => {
    const { ledger, store } = await createTestLedger();
    const original = postedEntry(await ledger.post(consignedSale));
    const otherFee = {
      ...consignedSale,
      lines: [debit('1050', 108037), debit('6000', 2963), ...consignedSale.lines.slice(2)],
    };
    expect(problemsOf(await ledger.post(otherFee))).toEqual([
      expect.objectContaining({ code: 'sourceKeyConflict', path: ['sourceKey'] }),
    ]);
    expect(await store.findEntryBySourceKey(consignedSale.sourceKey)).toEqual(original);
  });

  it('a store failure rejects the call with the store\'s error', async () => {
    const storeDown = new Error('connection refused');
    const { ledger } = await createTestLedger({ wrapJournal: (journal) => failingJournal(journal, storeDown) });
    await expect(ledger.post(consignedSale)).rejects.toBe(storeDown);
    await expect(ledger.trialBalance({ asOf: '2026-12-31' })).rejects.toBe(storeDown);
  });
});
