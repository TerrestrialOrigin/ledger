import { accountChangesSchema, accountCodeSchema, accountTemplateSchema, maxChartSize } from '../accounts/accountSchema.js';
import type { Account, AccountChanges } from '../accounts/accountSchema.js';
import { compareTemplate } from '../accounts/templateComparison.js';
import { parsePair, parseWith } from '../common/parse.js';
import { problem, refusal } from '../common/problems.js';
import type { Problem } from '../common/problems.js';
import type { Ledger } from './ledgerApi.js';
import { findAccountOrRefuse } from './ledgerContext.js';
import type { LedgerContext } from './ledgerContext.js';
import type { EnsureAccountsResult, UpdateAccountResult } from './results.js';

export function accountOperations(context: LedgerContext): Pick<Ledger, 'ensureAccounts' | 'updateAccount' | 'listAccounts'> {
  return {
    ensureAccounts: (template) => ensureAccounts(context, template),
    updateAccount: (code, changes) => updateAccount(context, code, changes),
    listAccounts: () => context.stores.readAccounts(),
  };
}

/*
 * Runs twice? Existing accounts are never overwritten, so a second run creates nothing and reports them unchanged.
 * Crashes halfway? The store inserts the missing accounts in one transaction: all of them or none.
 * Interleaves? Insert-if-absent keeps one definition per code; `created` lists only what the store says it inserted,
 * and a code another caller inserted meanwhile is reported as unchanged (its definition was not overwritten).
 */
async function ensureAccounts(context: LedgerContext, template: unknown): Promise<EnsureAccountsResult> {
  const parsed = parseWith(accountTemplateSchema, template);
  if (!parsed.ok) return parsed;
  const existing = await context.stores.readAccounts();
  const plan = compareTemplate(existing, parsed.value);
  const problems = [...plan.typeChanges, ...chartSizeProblems(existing.length, plan.toCreate.length)];
  if (problems.length > 0) return refusal(problems);
  const created = plan.toCreate.length === 0 ? [] : await context.stores.createAccounts(plan.toCreate);
  return {
    ok: true,
    created,
    unchanged: [...plan.unchanged, ...createdMeanwhile(plan.toCreate, created)],
    differs: plan.differs,
  };
}

function chartSizeProblems(existingCount: number, newCount: number): readonly Problem[] {
  if (existingCount + newCount <= maxChartSize) return [];
  return [problem('invalidInput', `A chart holds at most ${maxChartSize} accounts; this template would make it ${existingCount + newCount}`)];
}

function createdMeanwhile(planned: readonly Account[], created: readonly string[]): readonly string[] {
  const createdCodes = new Set(created);
  return planned.map((account) => account.code).filter((code) => !createdCodes.has(code));
}

/*
 * One write of one account. Runs twice: the same change lands twice with the same result. Interleaves: the later
 * update of a name or description wins; type and contra flag can never change, so no history moves.
 */
async function updateAccount(context: LedgerContext, code: unknown, changes: unknown): Promise<UpdateAccountResult> {
  const parsed = parsePair(parseWith(accountCodeSchema, code, ['code']), parseWith(accountChangesSchema, changes));
  if (!parsed.ok) return parsed;
  const [accountCode, accountChanges] = parsed.value;
  const found = await findAccountOrRefuse(context, accountCode, ['code']);
  if (!found.ok) return found;
  const account = applyAccountChanges(found.value, accountChanges);
  await context.stores.updateAccount(account);
  return { ok: true, account };
}

function applyAccountChanges(current: Account, changes: AccountChanges): Account {
  const description = changes.description ?? current.description;
  return {
    code: current.code,
    name: changes.name ?? current.name,
    type: current.type,
    contra: current.contra,
    active: changes.active ?? current.active,
    ...(description === undefined ? {} : { description }),
  };
}
