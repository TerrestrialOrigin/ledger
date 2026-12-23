import { z } from 'zod';
import { boundedText } from '../common/text.js';

export const accountTypes = ['asset', 'liability', 'equity', 'income', 'expense'] as const;

export type AccountType = (typeof accountTypes)[number];

/** The most accounts one chart holds, so that listing the chart is always bounded. */
export const maxChartSize = 2000;

/** An account of the host's chart. Its type and contra flag never change once defined. */
export interface Account {
  readonly code: string;
  readonly name: string;
  readonly type: AccountType;
  /** Flips the normal side: accumulated depreciation, owner's drawings, sales returns. */
  readonly contra: boolean;
  /** An inactive account takes no new postings but stays in every report. */
  readonly active: boolean;
  readonly description?: string | undefined;
}

/** An account as a host defines it in a template: `contra` defaults to false, `active` to true. */
export interface AccountInput {
  readonly code: string;
  readonly name: string;
  readonly type: AccountType;
  readonly contra?: boolean | undefined;
  readonly active?: boolean | undefined;
  readonly description?: string | undefined;
}

/** The only fields of an account that may change. */
export interface AccountChanges {
  readonly name?: string | undefined;
  readonly description?: string | undefined;
  readonly active?: boolean | undefined;
}

/** Letters, digits, `.`, `_`, `-`, starting with a letter or digit: never `__proto__` or `constructor.prototype`. */
export const accountCodeSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/,
    'Expected 1 to 32 letters, digits, ".", "_" or "-", starting with a letter or digit',
  );

const accountNameSchema = boundedText({ min: 1, max: 120 });
const accountDescriptionSchema = boundedText({ min: 0, max: 500 });
const accountTypeSchema = z.enum(accountTypes);

export const accountSchema = z.strictObject({
  code: accountCodeSchema,
  name: accountNameSchema,
  type: accountTypeSchema,
  contra: z.boolean(),
  active: z.boolean(),
  description: accountDescriptionSchema.optional(),
});

export const accountInputSchema = z.strictObject({
  code: accountCodeSchema,
  name: accountNameSchema,
  type: accountTypeSchema,
  contra: z.boolean().default(false),
  active: z.boolean().default(true),
  description: accountDescriptionSchema.optional(),
});

export const accountChangesSchema = z.strictObject({
  name: accountNameSchema.optional(),
  description: accountDescriptionSchema.optional(),
  active: z.boolean().optional(),
});

export const accountTemplateSchema = z
  .array(accountInputSchema)
  .min(1, 'A template needs at least one account')
  .max(maxChartSize, `A chart holds at most ${maxChartSize} accounts`)
  .superRefine((template, context) => {
    duplicateCodeIndexes(template).forEach((index) => {
      context.addIssue({ code: 'custom', message: 'This code appears earlier in the template', path: [index, 'code'] });
    });
  });

function duplicateCodeIndexes(template: readonly { readonly code: string }[]): readonly number[] {
  const seen = new Set<string>();
  const duplicates: number[] = [];
  template.forEach((account, index) => {
    if (seen.has(account.code)) {
      duplicates.push(index);
    }
    seen.add(account.code);
  });
  return duplicates;
}
