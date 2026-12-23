import { describe, expect, it } from 'vitest';
import { parseWith } from '../common/parse.js';
import { problemsOf } from '../testSupport/results.js';
import { createTestLedger } from '../testSupport/testLedger.js';
import { accountInputSchema } from './accountSchema.js';

describe('account schema', () => {
  it('refuses a __proto__ code, an empty name and an unknown type with their paths', async () => {
    const definition = { code: '__proto__', name: '', type: 'revenue' };
    const problems = problemsOf(parseWith(accountInputSchema, definition));
    expect(problems.map((found) => [found.code, found.path])).toEqual(
      expect.arrayContaining([
        ['invalidInput', ['code']],
        ['invalidInput', ['name']],
        ['invalidInput', ['type']],
      ]),
    );

    const { ledger } = await createTestLedger({ chart: [] });
    const refused = problemsOf(
      await ledger.ensureAccounts([
        { code: '4000', name: 'Commission income', type: 'income' },
        { code: '__proto__', name: '', type: 'income' },
      ]),
    );
    expect(refused.map((found) => [found.code, found.path])).toEqual([
      ['invalidInput', [1, 'code']],
      ['invalidInput', [1, 'name']],
    ]);
    expect(await ledger.listAccounts()).toEqual([]);
  });
});
