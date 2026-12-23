import { describe, expect, it } from 'vitest';
import { credit, debit } from '../testSupport/entryBuilders.js';
import { balanceProblems, summarizeBalance } from './balance.js';

describe('balance check', () => {
  it('reports the currency and the difference of an unbalanced entry', () => {
    const lines = [debit('1050', 1100), credit('4000', 1000)];
    expect(summarizeBalance(lines).imbalances).toEqual([
      { currency: 'USD', debitMinor: 1100, creditMinor: 1000, differenceMinor: 100 },
    ]);
    const problems = balanceProblems(lines);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toEqual(expect.objectContaining({ code: 'unbalanced', path: ['lines'] }));
    expect(problems[0]?.message).toContain('USD');
    expect(problems[0]?.message).toContain('by 100 minor units');
    expect(balanceProblems([debit('1050', 1000), credit('4000', 1000)])).toEqual([]);
  });

  it('checks each currency on its own', () => {
    const lines = [
      debit('1000', 5000),
      credit('3000', 5000),
      debit('1000', 700, { currency: 'EUR' }),
      credit('3000', 650, { currency: 'EUR' }),
    ];
    expect(summarizeBalance(lines).imbalances).toEqual([
      { currency: 'EUR', debitMinor: 700, creditMinor: 650, differenceMinor: 50 },
    ]);
    const problems = balanceProblems(lines);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.message).toContain('EUR');
    expect(problems[0]?.message).not.toContain('USD');
    expect(balanceProblems([debit('1000', 500), credit('3000', 500, { currency: 'EUR' })])).toHaveLength(2);
  });

  it('reports amountOverflow when a currency adds up beyond the safe integer range', () => {
    const lines = [
      debit('1000', Number.MAX_SAFE_INTEGER),
      debit('1000', 1),
      credit('3000', Number.MAX_SAFE_INTEGER),
      credit('3000', 1),
    ];
    expect(balanceProblems(lines)).toEqual([expect.objectContaining({ code: 'amountOverflow', path: ['lines'] })]);
  });
});
