import { z } from 'zod';
import { accountCodeSchema } from '../accounts/accountSchema.js';
import { calendarDaySchema } from '../common/calendarDay.js';
import { subaccountSchema } from '../journal/entrySchema.js';

const periodRule = {
  check: (period: { readonly fromDate: string; readonly toDate: string }) => period.fromDate <= period.toDate,
  params: { error: 'toDate must not be before fromDate', path: ['toDate'] },
};

export const asOfQuerySchema = z.strictObject({ asOf: calendarDaySchema });

export const periodQuerySchema = z
  .strictObject({ fromDate: calendarDaySchema, toDate: calendarDaySchema })
  .refine(periodRule.check, periodRule.params);

export const accountStatementQuerySchema = z
  .strictObject({
    accountCode: accountCodeSchema,
    fromDate: calendarDaySchema,
    toDate: calendarDaySchema,
    subaccount: subaccountSchema.optional(),
  })
  .refine(periodRule.check, periodRule.params);

export const subaccountBalancesQuerySchema = z.strictObject({ accountCode: accountCodeSchema, asOf: calendarDaySchema });
