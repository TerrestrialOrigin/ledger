import type { Account } from '../../accounts/accountSchema.js';
import type { JournalEntry, JournalLine } from '../../journal/entrySchema.js';
import { compareText } from '../journalOrder.js';
import type { LedgerStores } from '../ports.js';

/** A broken guarantee: the message starts with the name of the check that found it. */
export class StoreContractViolation extends Error {
  override readonly name = 'StoreContractViolation';
  readonly check: string;

  constructor(check: string, detail: string, options?: ErrorOptions) {
    super(`${check}: ${detail}`, options);
    this.check = check;
  }
}

/** One named check: plain async code that throws a `StoreContractViolation` when the store breaks its guarantee. */
export interface StoreContractCheck {
  readonly name: string;
  run(): Promise<void>;
}

/** Makes a fresh, empty pair of stores for each check. */
export type LedgerStoresFactory = () => LedgerStores | Promise<LedgerStores>;

/** How a check reports a broken guarantee. */
export interface Verdict {
  fail(detail: string): never;
  require(condition: boolean, detail: string): void;
}

export interface CheckDefinition {
  readonly name: string;
  readonly exercise: (stores: LedgerStores, verdict: Verdict) => Promise<void>;
}

export function toStoreContractCheck(definition: CheckDefinition, makeStores: LedgerStoresFactory): StoreContractCheck {
  return {
    name: definition.name,
    run: async () => {
      try {
        await definition.exercise(await makeStores(), verdictFor(definition.name));
      } catch (error) {
        throw asViolation(definition.name, error);
      }
    },
  };
}

function verdictFor(check: string): Verdict {
  const fail = (detail: string): never => {
    throw new StoreContractViolation(check, detail);
  };
  return {
    fail,
    require: (condition, detail) => {
      if (!condition) fail(detail);
    },
  };
}

function asViolation(check: string, error: unknown): StoreContractViolation {
  if (error instanceof StoreContractViolation) {
    return error;
  }
  const detail = error instanceof Error ? error.message : String(error);
  return new StoreContractViolation(check, `the store threw: ${detail}`, { cause: error });
}

/** True when two entries hold the same data, whatever the key order of their objects. */
export function sameEntry(left: JournalEntry, right: JournalEntry): boolean {
  return entryFingerprint(left) === entryFingerprint(right);
}

export function sameAccount(left: Account, right: Account): boolean {
  return accountFingerprint(left) === accountFingerprint(right);
}

function entryFingerprint(entry: JournalEntry): string {
  return JSON.stringify([
    entry.id,
    entry.sourceKey,
    entry.date,
    entry.description,
    entry.postedAt,
    entry.reversesEntryId ?? null,
    Object.entries(entry.references).sort(([left], [right]) => compareText(left, right)),
    entry.lines.map(lineFingerprint),
  ]);
}

function lineFingerprint(line: JournalLine): readonly (string | number | null)[] {
  return [line.accountCode, line.side, line.amountMinor, line.currency, line.subaccount ?? null, line.memo ?? null];
}

function accountFingerprint(account: Account): string {
  return JSON.stringify([
    account.code,
    account.name,
    account.type,
    account.contra,
    account.active,
    account.description ?? null,
  ]);
}
