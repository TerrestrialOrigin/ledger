import { z } from 'zod';

const controlCharacter = /\p{Cc}/u;

function hasNoControlCharacters(text: string): boolean {
  return !controlCharacter.test(text);
}

/** Free text: stored in Unicode NFC, length-capped, without control characters. */
export function boundedText(limits: { readonly min: number; readonly max: number }): z.ZodString {
  return z
    .string()
    .normalize('NFC')
    .min(limits.min, `Must be at least ${limits.min} characters`)
    .max(limits.max, `Must be at most ${limits.max} characters`)
    .refine(hasNoControlCharacters, 'Must not contain control characters');
}

/** An identifier chosen by the host: 1 to `maxLength` printable characters, kept exactly as given. */
export function printableKey(maxLength: number): z.ZodString {
  return z
    .string()
    .min(1, 'Must not be empty')
    .max(maxLength, `Must be at most ${maxLength} characters`)
    .refine(hasNoControlCharacters, 'Must contain only printable characters');
}
