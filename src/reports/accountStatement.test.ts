import { describe, expect, it } from 'vitest';
import { credit, debit, storedEntry } from '../testSupport/entryBuilders.js';
import { galleryAccounts } from '../testSupport/galleryChart.js';
import { fixedInstant } from '../testSupport/seams.js';
import { buildAccountStatement } from './accountStatement.js';

const clearing = galleryAccounts().find((account) => account.code === '1050');

const entries = [
  storedEntry({ id: 'nov-1', date: '2026-11-10', lines: [debit('1050', 10000), credit('4200', 10000)] }),
  storedEntry({ id: 'nov-2', date: '2026-11-20', lines: [debit('1000', 3000), credit('1050', 3000)] }),
  storedEntry({
    id: 'dec-1',
    date: '2026-12-01',
    sourceKey: 'square:payment:P1',
    description: 'Consigned sale',
    references: { saleId: 'sale-1' },
    lines: [debit('1050', 111000, { memo: 'gross' }), credit('2100', 60000, { subaccount: 'artist:A' }), credit('4000', 51000)],
  }),
  storedEntry({ id: 'dec-2', date: '2026-12-02', lines: [debit('6000', 2962), credit('1050', 2962)] }),
  storedEntry({ id: 'dec-3', date: '2026-12-03', lines: [debit('1000', 108038), credit('1050', 108038)] }),
  storedEntry({ id: 'jan-1', date: '2027-01-04', lines: [debit('1050', 500), credit('4200', 500)] }),
];

describe('account statement', () => {
  it('opening balance before the range, running balance per line, closing balance', () => {
    if (clearing === undefined) throw new Error('The gallery chart needs account 1050');
    const report = buildAccountStatement({
      account: clearing,
      entries,
      fromDate: '2026-12-01',
      toDate: '2026-12-31',
      generatedAt: fixedInstant,
    });
    expect(report).toEqual(
      expect.objectContaining({ report: 'accountStatement', accountCode: '1050', normalSide: 'debit', subaccount: null }),
    );
    expect(report.sections).toHaveLength(1);
    const section = report.sections[0];
    expect(section?.openingBalanceMinor).toBe(7000);
    expect(section?.lines.map((line) => [line.entryId, line.side, line.amountMinor, line.runningBalanceMinor])).toEqual([
      ['dec-1', 'debit', 111000, 118000],
      ['dec-2', 'credit', 2962, 115038],
      ['dec-3', 'credit', 108038, 7000],
    ]);
    expect(section?.closingBalanceMinor).toBe(7000);
    expect(section?.lines[0]).toEqual({
      entryId: 'dec-1',
      date: '2026-12-01',
      description: 'Consigned sale',
      sourceKey: 'square:payment:P1',
      side: 'debit',
      amountMinor: 111000,
      subaccount: null,
      memo: 'gross',
      references: { saleId: 'sale-1' },
      reversesEntryId: null,
      runningBalanceMinor: 118000,
    });
  });

  it('with a sub-account, shows only that sub-account\'s lines', () => {
    const dueToArtists = galleryAccounts().find((account) => account.code === '2100');
    if (dueToArtists === undefined) throw new Error('The gallery chart needs account 2100');
    const withSecondArtist = [
      ...entries,
      storedEntry({ id: 'dec-4', date: '2026-12-04', lines: [debit('1050', 25000), credit('2100', 25000, { subaccount: 'artist:B' })] }),
    ];
    const report = buildAccountStatement({
      account: dueToArtists,
      entries: withSecondArtist,
      fromDate: '2026-12-01',
      toDate: '2026-12-31',
      subaccount: 'artist:B',
      generatedAt: fixedInstant,
    });
    expect(report.subaccount).toBe('artist:B');
    expect(report.sections[0]?.lines.map((line) => [line.entryId, line.runningBalanceMinor])).toEqual([['dec-4', 25000]]);
  });
});
