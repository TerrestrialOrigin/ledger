import { describe, expect, it } from 'vitest';
import { storedFromInput } from '../testSupport/entryBuilders.js';
import { galleryAccounts } from '../testSupport/galleryChart.js';
import { artistPayment, consignedSale, payout, taxRemittance } from '../testSupport/galleryEvents.js';
import { reportOf } from '../testSupport/results.js';
import { fixedInstant } from '../testSupport/seams.js';
import { createTestLedger } from '../testSupport/testLedger.js';
import { buildTrialBalance } from './trialBalance.js';

describe('trial balance', () => {
  it('an empty ledger gives a trial balance with no sections', async () => {
    const { ledger } = await createTestLedger();
    const result = await ledger.trialBalance({ asOf: '2026-12-31' });
    expect(result).toEqual({
      ok: true,
      report: { report: 'trialBalance', schemaVersion: 1, generatedAt: fixedInstant, asOf: '2026-12-31', sections: [] },
    });
    expect(reportOf(result).sections).toEqual([]);
  });

  it('nets each account into the debit or credit column and balances', () => {
    const entries = [
      storedFromInput(consignedSale, 'entry-1'),
      storedFromInput(payout, 'entry-2'),
      storedFromInput(artistPayment, 'entry-3'),
      storedFromInput(taxRemittance, 'entry-after-as-of'),
    ];
    const report = buildTrialBalance({ accounts: galleryAccounts(), entries, asOf: '2026-12-30', generatedAt: fixedInstant });
    expect(report.sections).toHaveLength(1);
    const section = report.sections[0];
    expect(section?.currency).toBe('USD');
    expect(section?.rows.map((row) => [row.accountCode, row.debitMinor, row.creditMinor])).toEqual([
      ['1000', 48038, 0],
      ['1050', 0, 0],
      ['2100', 0, 0],
      ['2200', 0, 8000],
      ['4000', 0, 40000],
      ['4300', 0, 3000],
      ['6000', 2962, 0],
    ]);
    expect(section).toEqual(
      expect.objectContaining({ totalDebitMinor: 51000, totalCreditMinor: 51000, balanced: true }),
    );
    expect(section?.rows[0]).toEqual(
      expect.objectContaining({ accountName: 'Bank — operating', accountType: 'asset', contra: false }),
    );
  });
});
