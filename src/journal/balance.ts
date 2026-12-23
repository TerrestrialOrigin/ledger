import { addMinor } from '../common/money.js';
import { problem } from '../common/problems.js';
import type { Problem } from '../common/problems.js';
import type { JournalLine } from './entrySchema.js';

export interface CurrencyImbalance {
  readonly currency: string;
  readonly debitMinor: number;
  readonly creditMinor: number;
  /** Debits minus credits: positive when the debits are larger. */
  readonly differenceMinor: number;
}

export interface BalanceSummary {
  readonly imbalances: readonly CurrencyImbalance[];
  /** Currencies whose debits or credits add up beyond the safe integer range. */
  readonly overflowCurrencies: readonly string[];
}

interface CurrencyTotals {
  readonly debitMinor: number;
  readonly creditMinor: number;
}

/** Checks every currency on its own: an entry balances when debits equal credits in each currency it touches. */
export function summarizeBalance(lines: readonly JournalLine[]): BalanceSummary {
  const totals = new Map<string, CurrencyTotals>();
  const overflowCurrencies = new Set<string>();
  for (const line of lines) {
    if (overflowCurrencies.has(line.currency)) continue;
    const added = addLine(totals.get(line.currency) ?? { debitMinor: 0, creditMinor: 0 }, line);
    if (added === undefined) overflowCurrencies.add(line.currency);
    else totals.set(line.currency, added);
  }
  const imbalances = [...totals]
    .filter(([currency]) => !overflowCurrencies.has(currency))
    .map(([currency, currencyTotals]) => toImbalance(currency, currencyTotals))
    .filter((imbalance) => imbalance.differenceMinor !== 0);
  return { imbalances, overflowCurrencies: [...overflowCurrencies] };
}

/** `unbalanced` and `amountOverflow` problems for an entry's lines; empty when it balances. */
export function balanceProblems(lines: readonly JournalLine[]): readonly Problem[] {
  const summary = summarizeBalance(lines);
  return [
    ...summary.overflowCurrencies.map((currency) =>
      problem('amountOverflow', `The ${currency} amounts add up beyond the safe integer range`, ['lines']),
    ),
    ...summary.imbalances.map(unbalancedProblem),
  ];
}

function addLine(totals: CurrencyTotals, line: JournalLine): CurrencyTotals | undefined {
  if (line.side === 'debit') {
    const debitMinor = addMinor(totals.debitMinor, line.amountMinor);
    return debitMinor === undefined ? undefined : { ...totals, debitMinor };
  }
  const creditMinor = addMinor(totals.creditMinor, line.amountMinor);
  return creditMinor === undefined ? undefined : { ...totals, creditMinor };
}

function toImbalance(currency: string, totals: CurrencyTotals): CurrencyImbalance {
  return { currency, ...totals, differenceMinor: totals.debitMinor - totals.creditMinor };
}

function unbalancedProblem(imbalance: CurrencyImbalance): Problem {
  const larger = imbalance.differenceMinor > 0 ? 'debits exceed credits' : 'credits exceed debits';
  return problem(
    'unbalanced',
    `The entry does not balance in ${imbalance.currency}: ${larger} by ${Math.abs(imbalance.differenceMinor)} ` +
      `minor units (debits ${imbalance.debitMinor}, credits ${imbalance.creditMinor})`,
    ['lines'],
  );
}
