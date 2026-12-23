/** Every reason the ledger refuses a request (design D5). Refusals are values, never exceptions. */
export const problemCodes = [
  'invalidInput',
  'unknownAccount',
  'inactiveAccount',
  'unbalanced',
  'amountOverflow',
  'sourceKeyConflict',
  'entryNotFound',
  'alreadyReversed',
  'cannotReverseReversal',
  'accountTypeChange',
] as const;

export type ProblemCode = (typeof problemCodes)[number];

/** Where in the caller's input a problem was found, e.g. `['lines', 2, 'amountMinor']`. */
export type ProblemPath = readonly (string | number)[];

export interface Problem {
  readonly code: ProblemCode;
  readonly message: string;
  readonly path?: ProblemPath;
}

/** An expected refusal: nothing was stored and every problem is listed. */
export interface Refusal {
  readonly ok: false;
  readonly problems: readonly Problem[];
}

export function problem(code: ProblemCode, message: string, path?: ProblemPath): Problem {
  return path === undefined ? { code, message } : { code, message, path };
}

export function refusal(problems: readonly Problem[]): Refusal {
  return { ok: false, problems };
}

/** A value that passed the ledger's checks, or the refusal that lists why not. */
export type Checked<Value> = { readonly ok: true; readonly value: Value } | Refusal;

export function accepted<Value>(value: Value): Checked<Value> {
  return { ok: true, value };
}
