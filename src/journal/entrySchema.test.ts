import { describe, expect, it } from 'vitest';
import { parseWith } from '../common/parse.js';
import { credit, debit } from '../testSupport/entryBuilders.js';
import { problemsOf } from '../testSupport/results.js';
import { entryInputSchema } from './entrySchema.js';

function entryWithAmount(amountMinor: number): unknown {
  return { sourceKey: 'test:amount', date: '2026-12-01', lines: [debit('1000', amountMinor), credit('3000', 100)] };
}

describe('entry input schema', () => {
  it('refuses 10.5, 0, -5 and unsafe amounts', () => {
    for (const amountMinor of [10.5, 0, -5, 2 ** 53, Number.NaN, Number.POSITIVE_INFINITY]) {
      const problems = problemsOf(parseWith(entryInputSchema, entryWithAmount(amountMinor)));
      expect(problems, String(amountMinor)).toContainEqual(
        expect.objectContaining({ code: 'invalidInput', path: ['lines', 0, 'amountMinor'] }),
      );
    }
    expect(parseWith(entryInputSchema, entryWithAmount(Number.MAX_SAFE_INTEGER)).ok).toBe(true);
  });

  it('refuses impossible dates and dates with times at the date path', () => {
    for (const date of ['2026-02-30', '2026-12-23T10:00']) {
      const input = { sourceKey: 'test:date', date, lines: [debit('1000', 100), credit('3000', 100)] };
      expect(problemsOf(parseWith(entryInputSchema, input))).toEqual([
        expect.objectContaining({ code: 'invalidInput', path: ['date'] }),
      ]);
    }
  });

  it('refuses a __proto__ reference key, control characters, too many lines and extra fields', () => {
    const lines = Array.from({ length: 201 }, (_unused, index) => debit('1000', index + 1));
    const input: unknown = JSON.parse(
      JSON.stringify({
        sourceKey: 'test:hostile',
        date: '2026-12-01',
        description: 'Line one\nline two',
        lines,
        extra: true,
      }).replace('"sourceKey"', '"references":{"__proto__":"x"},"sourceKey"'),
    );
    const paths = problemsOf(parseWith(entryInputSchema, input)).map((found) => found.path);
    expect(paths).toEqual(expect.arrayContaining([['description'], ['lines'], ['references', '__proto__'], []]));
  });

  it('refuses a sub-account or reference value that is not an opaque key or short text', () => {
    const input = {
      sourceKey: 'test:keys',
      date: '2026-12-01',
      lines: [debit('2100', 100, { subaccount: 'Jane Doe <jane@example.com>' }), credit('1000', 100)],
      references: { saleId: 'x'.repeat(201) },
    };
    const paths = problemsOf(parseWith(entryInputSchema, input)).map((found) => found.path);
    expect(paths).toEqual(expect.arrayContaining([['lines', 0, 'subaccount'], ['references', 'saleId']]));
  });

  it('stores text in NFC and fills the defaults', () => {
    const decomposed = 'Cafe\u0301';
    const parsed = parseWith(entryInputSchema, {
      sourceKey: 'test:nfc',
      date: '2026-12-01',
      description: decomposed,
      lines: [debit('1000', 100), credit('3000', 100)],
    });
    expect(parsed.ok && parsed.value).toEqual(
      expect.objectContaining({ description: 'Caf\u00e9', references: {} }),
    );
  });
});
