import type { Account } from '../accounts/accountSchema.js';
import { problem } from '../common/problems.js';
import type { Problem } from '../common/problems.js';
import type { JournalLine } from '../journal/entrySchema.js';

export interface InactiveAccountPolicy {
  /** True for reversals: a mistake can always be undone, even on an account retired since. */
  readonly allowInactive: boolean;
}

/** `unknownAccount` and `inactiveAccount` problems, each at its line's path. */
export function lineAccountProblems(
  lines: readonly JournalLine[],
  accounts: readonly Account[],
  policy: InactiveAccountPolicy,
): readonly Problem[] {
  const accountsByCode = new Map(accounts.map((account) => [account.code, account]));
  return lines.flatMap((line, index) => lineAccountProblem(line, accountsByCode.get(line.accountCode), index, policy) ?? []);
}

function lineAccountProblem(
  line: JournalLine,
  account: Account | undefined,
  index: number,
  policy: InactiveAccountPolicy,
): Problem | undefined {
  const path = ['lines', index, 'accountCode'];
  if (account === undefined) {
    return problem('unknownAccount', `Account ${line.accountCode} is not in the chart`, path);
  }
  if (!account.active && !policy.allowInactive) {
    return problem('inactiveAccount', `Account ${line.accountCode} is inactive and takes no new postings`, path);
  }
  return undefined;
}
