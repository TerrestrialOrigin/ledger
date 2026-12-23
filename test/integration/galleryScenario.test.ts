// The research's gallery scenario (report §2.3) end to end, through the BUILT package's public entry, no mocks.
import { describe, expect, it } from 'vitest';
import { createLedger, createMemoryLedgerStore } from '@terrestrialorigin/ledger';
import type { EntryInput, Ledger, TrialBalanceReport } from '@terrestrialorigin/ledger';
import { galleryChart } from '../../src/testSupport/galleryChart.js';
import {
  artistA,
  artistB,
  artistBSale,
  artistPayment,
  cardFeeLater,
  consignedSale,
  consignedSaleBeforeFee,
  fullRefund,
  galleryOwnedSale,
  inventoryPurchase,
  ownerCapital,
  partialRefund,
  payout,
  taxRemittance,
} from '../../src/testSupport/galleryEvents.js';
import { postAll, postedEntry, reportOf } from '../../src/testSupport/results.js';
import { createFixedClock, createSequentialIds } from '../../src/testSupport/seams.js';

async function galleryLedger(entries: readonly EntryInput[] = []): Promise<Ledger> {
  const store = createMemoryLedgerStore();
  const ledger = createLedger({ accounts: store, journal: store, clock: createFixedClock(), ids: createSequentialIds() });
  expect((await ledger.ensureAccounts(galleryChart)).ok).toBe(true);
  await postAll(ledger, entries);
  return ledger;
}

/** `[code, debit, credit]` for every row of the only (USD) section. */
function trialBalanceRows(report: TrialBalanceReport): readonly (readonly [string, number, number])[] {
  expect(report.sections.map((section) => section.currency)).toEqual(['USD']);
  return (report.sections[0]?.rows ?? []).map(
    (row): readonly [string, number, number] => [row.accountCode, row.debitMinor, row.creditMinor],
  );
}

function nonZeroRows(report: TrialBalanceReport): readonly (readonly [string, number, number])[] {
  return trialBalanceRows(report).filter(([, debitMinor, creditMinor]) => debitMinor !== 0 || creditMinor !== 0);
}

async function trialBalanceAt(ledger: Ledger, asOf: string): Promise<TrialBalanceReport> {
  return reportOf(await ledger.trialBalance({ asOf }));
}

describe('gallery scenario', () => {
  it('sets up the gallery chart once', async () => {
    const store = createMemoryLedgerStore();
    const ledger = createLedger({ accounts: store, journal: store });
    const first = await ledger.ensureAccounts(galleryChart);
    const second = await ledger.ensureAccounts(galleryChart);
    expect(first.ok && first.created).toHaveLength(40);
    expect(second).toEqual({ ok: true, created: [], unchanged: galleryChart.map((account) => account.code), differs: [] });
  });

  it('a consigned card sale splits into fee, artist share, commission, surcharge and tax', async () => {
    const ledger = await galleryLedger();
    const entry = postedEntry(await ledger.post(consignedSale));
    expect(entry.lines.map((line) => [line.accountCode, line.side, line.amountMinor, line.subaccount ?? null])).toEqual([
      ['1050', 'debit', 108038, null],
      ['6000', 'debit', 2962, null],
      ['2100', 'credit', 60000, artistA],
      ['4000', 'credit', 40000, null],
      ['4300', 'credit', 3000, null],
      ['2200', 'credit', 8000, null],
    ]);
    expect(reportOf(await ledger.trialBalance({ asOf: '2026-12-01' })).sections[0]?.totalDebitMinor).toBe(111000);
  });

  it('a repeated Square payment posts once', async () => {
    const ledger = await galleryLedger();
    const original = postedEntry(await ledger.post(consignedSale));
    expect(await ledger.post(consignedSale)).toEqual({ ok: true, status: 'duplicate', entry: original });
    const statement = reportOf(await ledger.accountStatement({ accountCode: '1050', fromDate: '2026-12-01', toDate: '2026-12-31' }));
    expect(statement.sections[0]?.lines).toHaveLength(1);
  });

  it('the trial balance after sale, payout and artist payment matches the worked example', async () => {
    const ledger = await galleryLedger([consignedSale, payout, artistPayment]);
    const report = await trialBalanceAt(ledger, '2026-12-31');
    expect(nonZeroRows(report)).toEqual([
      ['1000', 48038, 0],
      ['2200', 0, 8000],
      ['4000', 0, 40000],
      ['4300', 0, 3000],
      ['6000', 2962, 0],
    ]);
    expect(report.sections[0]).toEqual(expect.objectContaining({ totalDebitMinor: 51000, totalCreditMinor: 51000, balanced: true }));
  });

  it('due to artists shows what each artist is owed', async () => {
    const ledger = await galleryLedger([consignedSale, artistBSale, artistPayment]);
    const report = reportOf(await ledger.subaccountBalances({ accountCode: '2100', asOf: '2026-12-31' }));
    expect(report.sections).toEqual([
      {
        currency: 'USD',
        rows: [
          { subaccount: artistA, balanceMinor: 0 },
          { subaccount: artistB, balanceMinor: 25000 },
        ],
        totalMinor: 25000,
      },
    ]);
  });

  it('a gallery-owned sale books cost of goods and nets 280.42', async () => {
    const ledger = await galleryLedger([ownerCapital, inventoryPurchase, consignedSale, galleryOwnedSale]);
    const report = reportOf(await ledger.incomeStatement({ fromDate: '2026-12-10', toDate: '2026-12-10' }));
    expect(report.sections).toHaveLength(1);
    expect(report.sections[0]).toEqual(
      expect.objectContaining({ totalIncomeMinor: 51500, totalExpensesMinor: 23458, netIncomeMinor: 28042 }),
    );
    const inventory = nonZeroRows(await trialBalanceAt(ledger, '2026-12-10')).find(([code]) => code === '1200');
    expect(inventory).toBeUndefined();
  });

  it('the fee arriving later (E1a, E1b) leaves the same balances as one entry', async () => {
    const oneEntry = await galleryLedger([consignedSale]);
    const feeLater = await galleryLedger([consignedSaleBeforeFee, cardFeeLater]);
    const afterSaleDay = nonZeroRows(await trialBalanceAt(feeLater, '2026-12-01'));
    expect(afterSaleDay.find(([code]) => code === '1050')).toEqual(['1050', 111000, 0]);
    expect(nonZeroRows(await trialBalanceAt(feeLater, '2026-12-02'))).toEqual(
      nonZeroRows(await trialBalanceAt(oneEntry, '2026-12-02')),
    );
    const statement = reportOf(await feeLater.accountStatement({ accountCode: '1050', fromDate: '2026-12-01', toDate: '2026-12-31' }));
    expect(statement.sections[0]?.lines.map((line) => line.runningBalanceMinor)).toEqual([111000, 108038]);
  });

  it('a full refund keeps the fee as the gallery\'s only cost', async () => {
    const ledger = await galleryLedger([consignedSale, fullRefund]);
    expect(nonZeroRows(await trialBalanceAt(ledger, '2026-12-31'))).toEqual([
      ['1050', 0, 2962],
      ['6000', 2962, 0],
    ]);
    const income = reportOf(await ledger.incomeStatement({ fromDate: '2026-12-01', toDate: '2026-12-31' }));
    expect(income.sections[0]).toEqual(expect.objectContaining({ totalIncomeMinor: 0, netIncomeMinor: -2962 }));
  });

  it('a partial refund returns a tenth of the price, tax and surcharge', async () => {
    const ledger = await galleryLedger([consignedSale, partialRefund]);
    expect(nonZeroRows(await trialBalanceAt(ledger, '2026-12-31'))).toEqual([
      ['1050', 96938, 0],
      ['2100', 0, 54000],
      ['2200', 0, 7200],
      ['4000', 0, 36000],
      ['4300', 0, 2700],
      ['6000', 2962, 0],
    ]);
  });

  it('the tax remittance clears sales tax payable', async () => {
    const opening = [ownerCapital, inventoryPurchase];
    const remitted = await galleryLedger([...opening, consignedSale, galleryOwnedSale, taxRemittance]);
    const taxRow = trialBalanceRows(await trialBalanceAt(remitted, '2026-12-31')).find(([code]) => code === '2200');
    expect(taxRow).toEqual(['2200', 0, 0]);

    const afterFullRefund = await galleryLedger([...opening, consignedSale, fullRefund, galleryOwnedSale]);
    expect(nonZeroRows(await trialBalanceAt(afterFullRefund, '2026-12-30')).find(([code]) => code === '2200')).toEqual(['2200', 0, 4000]);
    const afterPartialRefund = await galleryLedger([...opening, consignedSale, partialRefund, galleryOwnedSale]);
    expect(nonZeroRows(await trialBalanceAt(afterPartialRefund, '2026-12-30')).find(([code]) => code === '2200')).toEqual(['2200', 0, 11200]);
  });

  it('the balance sheet balances through the whole scenario', async () => {
    const ledger = await galleryLedger([
      ownerCapital,
      inventoryPurchase,
      consignedSale,
      payout,
      galleryOwnedSale,
      artistPayment,
      taxRemittance,
    ]);
    const report = reportOf(await ledger.balanceSheet({ asOf: '2026-12-31' }));
    expect(report.sections[0]).toEqual(
      expect.objectContaining({
        totalAssetsMinor: 1068080,
        totalLiabilitiesMinor: 0,
        totalEquityMinor: 1000000,
        currentEarningsMinor: 68080,
        balanced: true,
      }),
    );
    expect(report.sections[0]?.assets.map((row) => [row.accountCode, row.balanceMinor])).toEqual([
      ['1000', 1014038],
      ['1050', 54042],
      ['1200', 0],
    ]);
  });
});
