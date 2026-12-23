import { describe, expect, it } from 'vitest';
import { galleryChart } from '../testSupport/galleryChart.js';
import { problemsOf } from '../testSupport/results.js';
import { createTestLedger } from '../testSupport/testLedger.js';

describe('ledger accounts', () => {
  it('ensuring a template twice creates once and then reports unchanged', async () => {
    const { ledger } = await createTestLedger({ chart: [] });
    expect(galleryChart).toHaveLength(40);

    const first = await ledger.ensureAccounts(galleryChart);
    expect(first).toEqual({ ok: true, created: galleryChart.map((account) => account.code), unchanged: [], differs: [] });

    const second = await ledger.ensureAccounts(galleryChart);
    expect(second).toEqual({ ok: true, created: [], unchanged: galleryChart.map((account) => account.code), differs: [] });
    expect(await ledger.listAccounts()).toHaveLength(40);
  });

  it('a renamed account keeps its name and is reported as differing', async () => {
    const { ledger } = await createTestLedger();
    const renamed = await ledger.updateAccount('4000', { name: 'Commissions' });
    expect(renamed.ok && renamed.account).toEqual(expect.objectContaining({ code: '4000', name: 'Commissions', type: 'income' }));

    const result = await ledger.ensureAccounts(galleryChart);
    expect(result).toEqual(expect.objectContaining({ ok: true, created: [], differs: ['4000'] }));
    const accounts = await ledger.listAccounts();
    expect(accounts.find((account) => account.code === '4000')?.name).toBe('Commissions');
  });

  it('a template that changes a type or contra flag is refused whole', async () => {
    const { ledger } = await createTestLedger({ chart: [{ code: '4300', name: 'Card surcharge income', type: 'income' }] });

    const typeChange = await ledger.ensureAccounts([
      { code: '1000', name: 'Bank — operating', type: 'asset' },
      { code: '4300', name: 'Card surcharge income', type: 'expense', contra: true },
    ]);
    expect(problemsOf(typeChange)).toEqual([expect.objectContaining({ code: 'accountTypeChange', path: [1, 'type'] })]);

    const contraChange = await ledger.ensureAccounts([{ code: '4300', name: 'Card surcharge income', type: 'income', contra: true }]);
    expect(problemsOf(contraChange)).toEqual([expect.objectContaining({ code: 'accountTypeChange' })]);

    const accounts = await ledger.listAccounts();
    expect(accounts.map((account) => account.code)).toEqual(['4300']);
    expect(accounts[0]).toEqual(expect.objectContaining({ type: 'income', contra: false }));
  });

  it('updating an account changes only its name, description and active flag', async () => {
    const { ledger } = await createTestLedger();
    const result = await ledger.updateAccount('6300', { description: 'Policy 2027', active: false });
    expect(result).toEqual({
      ok: true,
      account: {
        code: '6300',
        name: 'Insurance (including consigned works)',
        type: 'expense',
        contra: false,
        active: false,
        description: 'Policy 2027',
      },
    });
    expect(problemsOf(await ledger.updateAccount('9999', { active: false }))).toEqual([
      expect.objectContaining({ code: 'unknownAccount', path: ['code'] }),
    ]);
    expect(problemsOf(await ledger.updateAccount('6300', { name: '' }))).toEqual([
      expect.objectContaining({ code: 'invalidInput', path: ['name'] }),
    ]);
  });
});
