import type { Account } from '../accounts/accountSchema.js';
import { normalSide } from '../accounts/normalSide.js';
import { addMinorOrThrow } from '../common/money.js';
import type { Side } from '../common/side.js';
import type { JournalEntry, JournalLine } from '../journal/entrySchema.js';
import { accountIdentity, entriesThrough, signedLineAmount, sortedCurrencies } from './accumulate.js';
import { reportSchemaVersion } from './reportShapes.js';
import type { AccountStatementReport, AccountStatementSection, StatementLine } from './reportShapes.js';

export interface AccountStatementInput {
  readonly account: Account;
  /** In journal order; only lines on `account` count, and entries after `toDate` are ignored. */
  readonly entries: readonly JournalEntry[];
  readonly fromDate: string;
  readonly toDate: string;
  /** When given, only that sub-account's lines. */
  readonly subaccount?: string | undefined;
  readonly generatedAt: string;
}

interface StatementState {
  openingBalanceMinor: number;
  balanceMinor: number;
  readonly lines: StatementLine[];
}

interface PlacedLine {
  readonly entry: JournalEntry;
  readonly line: JournalLine;
}

/** Per currency: the balance before `fromDate`, every line in the range with its running balance, the closing balance. */
export function buildAccountStatement(input: AccountStatementInput): AccountStatementReport {
  const side = normalSide(input.account);
  const states = new Map<string, StatementState>();
  for (const placed of statementLines(input)) {
    const state = states.get(placed.line.currency) ?? { openingBalanceMinor: 0, balanceMinor: 0, lines: [] };
    applyLine(state, placed, { side, inRange: placed.entry.date >= input.fromDate });
    states.set(placed.line.currency, state);
  }
  return {
    report: 'accountStatement',
    schemaVersion: reportSchemaVersion,
    generatedAt: input.generatedAt,
    ...accountIdentity(input.account),
    normalSide: side,
    subaccount: input.subaccount ?? null,
    fromDate: input.fromDate,
    toDate: input.toDate,
    sections: sortedCurrencies(states).map(([currency, state]) => toSection(currency, state)),
  };
}

function statementLines(input: AccountStatementInput): readonly PlacedLine[] {
  const isWanted = (line: JournalLine): boolean =>
    line.accountCode === input.account.code && (input.subaccount === undefined || line.subaccount === input.subaccount);
  return entriesThrough(input.entries, input.toDate).flatMap((entry) =>
    entry.lines.filter(isWanted).map((line) => ({ entry, line })),
  );
}

function applyLine(state: StatementState, placed: PlacedLine, placement: { readonly side: Side; readonly inRange: boolean }): void {
  state.balanceMinor = addMinorOrThrow(state.balanceMinor, signedLineAmount(placed.line, placement.side), 'a running balance');
  if (placement.inRange) {
    state.lines.push(statementLine(placed, state.balanceMinor));
  } else {
    state.openingBalanceMinor = state.balanceMinor;
  }
}

function statementLine({ entry, line }: PlacedLine, runningBalanceMinor: number): StatementLine {
  return {
    entryId: entry.id,
    date: entry.date,
    description: entry.description,
    sourceKey: entry.sourceKey,
    side: line.side,
    amountMinor: line.amountMinor,
    subaccount: line.subaccount ?? null,
    memo: line.memo ?? null,
    references: entry.references,
    reversesEntryId: entry.reversesEntryId ?? null,
    runningBalanceMinor,
  };
}

function toSection(currency: string, state: StatementState): AccountStatementSection {
  return {
    currency,
    openingBalanceMinor: state.openingBalanceMinor,
    lines: state.lines,
    closingBalanceMinor: state.balanceMinor,
  };
}
