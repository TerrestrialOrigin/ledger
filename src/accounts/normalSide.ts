import { oppositeSide } from '../common/side.js';
import type { Side } from '../common/side.js';
import type { Account, AccountType } from './accountSchema.js';

/** Debit for assets and expenses, credit for liabilities, equity and income. */
export function baseSideOf(type: AccountType): Side {
  return type === 'asset' || type === 'expense' ? 'debit' : 'credit';
}

/** The side on which the account's balance grows; a contra account takes the opposite of its type's side. */
export function normalSide(account: Pick<Account, 'type' | 'contra'>): Side {
  const baseSide = baseSideOf(account.type);
  return account.contra ? oppositeSide(baseSide) : baseSide;
}
