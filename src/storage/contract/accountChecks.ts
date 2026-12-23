import { compareText } from '../journalOrder.js';
import { contractBank, contractFees, contractSales } from './contractFixtures.js';
import { sameAccount } from './contractSupport.js';
import type { CheckDefinition } from './contractSupport.js';

function sortedCodes(codes: readonly string[]): string {
  return [...codes].sort(compareText).join(', ');
}

export const createIfAbsentCheck: CheckDefinition = {
  name: 'accounts create-if-absent',
  exercise: async ({ accounts }, verdict) => {
    const first = await accounts.createAccounts([contractBank, contractSales]);
    verdict.require(
      sortedCodes(first.created) === sortedCodes([contractBank.code, contractSales.code]),
      `creating two new accounts reported [${sortedCodes(first.created)}] as created`,
    );
    const second = await accounts.createAccounts([{ ...contractBank, name: 'Renamed by the contract' }, contractFees]);
    verdict.require(
      sortedCodes(second.created) === contractFees.code,
      `creating one existing and one new account reported [${sortedCodes(second.created)}] as created`,
    );
    const listed = await accounts.listAccounts();
    verdict.require(
      sortedCodes(listed.map((account) => account.code)) === sortedCodes([contractBank.code, contractSales.code, contractFees.code]),
      'the chart does not hold each created account exactly once',
    );
    const bank = listed.find((account) => account.code === contractBank.code);
    verdict.require(bank !== undefined && sameAccount(bank, contractBank), 'an existing account was overwritten');
  },
};

export const accountUpdateCheck: CheckDefinition = {
  name: 'account update',
  exercise: async ({ accounts }, verdict) => {
    await accounts.createAccounts([contractBank, contractSales]);
    const updated = { ...contractSales, name: 'Contract sales (retired)', active: false, description: 'Updated' };
    await accounts.updateAccount(updated);
    const listed = await accounts.listAccounts();
    const sales = listed.find((account) => account.code === contractSales.code);
    verdict.require(sales !== undefined && sameAccount(sales, updated), 'updateAccount did not store the new name, description and active flag');
    const bank = listed.find((account) => account.code === contractBank.code);
    verdict.require(bank !== undefined && sameAccount(bank, contractBank), 'updateAccount changed another account');
  },
};
