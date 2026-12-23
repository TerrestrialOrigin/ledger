import { z } from 'zod';

/** ISO 4217 alphabetic code. The library never formats, so it needs no table of minor-unit decimals. */
export const currencySchema = z.string().regex(/^[A-Z]{3}$/, 'Expected an ISO 4217 currency code such as USD');

/** A positive safe integer in the currency's minor unit (cents for USD); the line's side carries the direction. */
export const amountMinorSchema = z
  .int('Expected a whole number of minor units within the safe integer range')
  .positive('Expected an amount greater than zero; the side carries the direction');

/** Adds two safe integers; `undefined` when the sum leaves the safe integer range. */
export function addMinor(left: number, right: number): number | undefined {
  const sum = left + right;
  return Number.isSafeInteger(sum) ? sum : undefined;
}

/** Adds two safe integers or throws a `RangeError` naming `context` (for report arithmetic). */
export function addMinorOrThrow(left: number, right: number, context: string): number {
  const sum = addMinor(left, right);
  if (sum === undefined) {
    throw new RangeError(`amountOverflow: ${context} leaves the safe integer range`);
  }
  return sum;
}
