import { describe, expect, it } from 'vitest';
import { credit, debit, storedEntry } from '../testSupport/entryBuilders.js';
import { galleryAccounts } from '../testSupport/galleryChart.js';
import { fixedInstant } from '../testSupport/seams.js';
import { buildBalanceSheet } from './balanceSheet.js';

describe('balance sheet', () => {
  it('a contra asset reduces total assets and the sheet balances with current earnings', () => {
    const entries = [
      storedEntry({ id: 'equipment', date: '2026-01-05', lines: [debit('1500', 500000), credit('3000', 500000)] }),
      storedEntry({ id: 'depreciation', date: '2026-12-31', lines: [debit('7000', 100000), credit('1550', 100000)] }),
      storedEntry({ id: 'next-year', date: '2027-01-02', lines: [debit('1500', 1), credit('3000', 1)] }),
    ];
    const report = buildBalanceSheet({ accounts: galleryAccounts(), entries, asOf: '2026-12-31', generatedAt: fixedInstant });
    expect(report).toEqual(expect.objectContaining({ report: 'balanceSheet', schemaVersion: 1, asOf: '2026-12-31' }));
    const section = report.sections[0];
    expect(section?.assets).toEqual([
      expect.objectContaining({ accountCode: '1500', contra: false, balanceMinor: 500000 }),
      expect.objectContaining({ accountCode: '1550', contra: true, balanceMinor: 100000 }),
    ]);
    expect(section).toEqual(
      expect.objectContaining({
        currency: 'USD',
        totalAssetsMinor: 400000,
        totalLiabilitiesMinor: 0,
        totalEquityMinor: 500000,
        currentEarningsMinor: -100000,
        balanced: true,
      }),
    );
  });
});
