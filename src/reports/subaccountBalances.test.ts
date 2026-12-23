import { describe, expect, it } from 'vitest';
import { credit, debit, storedEntry } from '../testSupport/entryBuilders.js';
import { galleryAccounts } from '../testSupport/galleryChart.js';
import { fixedInstant } from '../testSupport/seams.js';
import { buildSubaccountBalances } from './subaccountBalances.js';

const dueToArtists = galleryAccounts().find((account) => account.code === '2100');

describe('sub-account balances', () => {
  it("groups an account's balance by sub-account, null for lines without one", () => {
    if (dueToArtists === undefined) throw new Error('The gallery chart needs account 2100');
    const entries = [
      storedEntry({ id: 'e1', date: '2026-12-01', lines: [debit('1050', 60000), credit('2100', 60000, { subaccount: 'artist:A' })] }),
      storedEntry({ id: 'e2', date: '2026-12-02', lines: [debit('1050', 25000), credit('2100', 25000, { subaccount: 'artist:B' })] }),
      storedEntry({ id: 'e3', date: '2026-12-03', lines: [debit('1050', 1000), credit('2100', 1000)] }),
      storedEntry({ id: 'e4', date: '2026-12-15', lines: [debit('2100', 60000, { subaccount: 'artist:A' }), credit('1000', 60000)] }),
      storedEntry({ id: 'e5', date: '2027-01-02', lines: [debit('1050', 900), credit('2100', 900, { subaccount: 'artist:B' })] }),
      storedEntry({ id: 'e6', date: '2026-12-04', lines: [debit('1050', 700, { currency: 'EUR' }), credit('2100', 700, { currency: 'EUR', subaccount: 'artist:C' })] }),
    ];
    const report = buildSubaccountBalances({ account: dueToArtists, entries, asOf: '2026-12-31', generatedAt: fixedInstant });
    expect(report).toEqual(
      expect.objectContaining({ report: 'subaccountBalances', schemaVersion: 1, accountCode: '2100', normalSide: 'credit' }),
    );
    expect(report.sections).toEqual([
      { currency: 'EUR', rows: [{ subaccount: 'artist:C', balanceMinor: 700 }], totalMinor: 700 },
      {
        currency: 'USD',
        rows: [
          { subaccount: null, balanceMinor: 1000 },
          { subaccount: 'artist:A', balanceMinor: 0 },
          { subaccount: 'artist:B', balanceMinor: 25000 },
        ],
        totalMinor: 26000,
      },
    ]);
  });
});
