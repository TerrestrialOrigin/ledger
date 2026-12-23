import { describe, expect, it } from 'vitest';
import { credit, debit, storedEntry, storedFromInput } from '../testSupport/entryBuilders.js';
import { galleryAccounts } from '../testSupport/galleryChart.js';
import { consignedSale, galleryOwnedSale } from '../testSupport/galleryEvents.js';
import { fixedInstant } from '../testSupport/seams.js';
import { buildIncomeStatement } from './incomeStatement.js';

describe('income statement', () => {
  it('income, expenses and net income for the period', () => {
    const entries = [
      storedFromInput(consignedSale, 'before-the-period'),
      storedFromInput(galleryOwnedSale, 'in-the-period'),
      storedEntry({ id: 'after-the-period', date: '2026-12-11', lines: [debit('6100', 90000), credit('1000', 90000)] }),
    ];
    const report = buildIncomeStatement({
      accounts: galleryAccounts(),
      entries,
      fromDate: '2026-12-10',
      toDate: '2026-12-10',
      generatedAt: fixedInstant,
    });
    expect(report).toEqual(expect.objectContaining({ report: 'incomeStatement', fromDate: '2026-12-10', toDate: '2026-12-10' }));
    const section = report.sections[0];
    expect(section?.income.map((row) => [row.accountCode, row.balanceMinor])).toEqual([
      ['4100', 50000],
      ['4300', 1500],
    ]);
    expect(section?.expenses.map((row) => [row.accountCode, row.balanceMinor])).toEqual([
      ['5000', 22000],
      ['6000', 1458],
    ]);
    expect(section).toEqual(
      expect.objectContaining({ currency: 'USD', totalIncomeMinor: 51500, totalExpensesMinor: 23458, netIncomeMinor: 28042 }),
    );
  });

  it('a contra income account reduces total income', () => {
    const entries = [
      storedEntry({ id: 'sale', date: '2026-12-10', lines: [debit('1000', 50000), credit('4100', 50000)] }),
      storedEntry({ id: 'allowance', date: '2026-12-11', lines: [debit('4900', 5000), credit('1000', 5000)] }),
    ];
    const report = buildIncomeStatement({
      accounts: galleryAccounts(),
      entries,
      fromDate: '2026-12-01',
      toDate: '2026-12-31',
      generatedAt: fixedInstant,
    });
    expect(report.sections[0]?.income).toEqual([
      expect.objectContaining({ accountCode: '4100', contra: false, balanceMinor: 50000 }),
      expect.objectContaining({ accountCode: '4900', contra: true, balanceMinor: 5000 }),
    ]);
    expect(report.sections[0]).toEqual(expect.objectContaining({ totalIncomeMinor: 45000, netIncomeMinor: 45000 }));
  });
});
