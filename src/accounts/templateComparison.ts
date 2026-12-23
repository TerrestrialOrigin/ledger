import { problem } from '../common/problems.js';
import type { Problem } from '../common/problems.js';
import type { Account } from './accountSchema.js';

/** What ensuring a template would do to the chart; nothing is ever overwritten. */
export interface TemplatePlan {
  readonly toCreate: readonly Account[];
  readonly unchanged: readonly string[];
  /** Codes that exist with another name or description: reported, never overwritten. */
  readonly differs: readonly string[];
  /** One `accountTypeChange` problem per account whose type or contra flag the template would change. */
  readonly typeChanges: readonly Problem[];
}

type Classification = 'create' | 'unchanged' | 'differs' | 'typeChange';

export function compareTemplate(existing: readonly Account[], template: readonly Account[]): TemplatePlan {
  const existingByCode = new Map(existing.map((account) => [account.code, account]));
  const toCreate: Account[] = [];
  const unchanged: string[] = [];
  const differs: string[] = [];
  const typeChanges: Problem[] = [];
  template.forEach((definition, index) => {
    const current = existingByCode.get(definition.code);
    const classification = classify(current, definition);
    if (classification === 'create') toCreate.push(definition);
    if (classification === 'unchanged') unchanged.push(definition.code);
    if (classification === 'differs') differs.push(definition.code);
    if (classification === 'typeChange') typeChanges.push(typeChangeProblem(definition, index));
  });
  return { toCreate, unchanged, differs, typeChanges };
}

function classify(current: Account | undefined, definition: Account): Classification {
  if (current === undefined) {
    return 'create';
  }
  if (current.type !== definition.type || current.contra !== definition.contra) {
    return 'typeChange';
  }
  const sameText =
    current.name === definition.name && (current.description ?? '') === (definition.description ?? '');
  return sameText ? 'unchanged' : 'differs';
}

function typeChangeProblem(definition: Account, index: number): Problem {
  return problem(
    'accountTypeChange',
    `Account ${definition.code} already exists with another type or contra flag; an account's type never changes`,
    [index, 'type'],
  );
}
