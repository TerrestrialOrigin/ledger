import type { Account } from '../accounts/accountSchema.js';
import type { Refusal } from '../common/problems.js';
import type { JournalEntry } from '../journal/entrySchema.js';

/** `posted`: stored now. `duplicate`: the same posting was stored before under this source key; nothing new stored. */
export type PostResult =
  | { readonly ok: true; readonly status: 'posted' | 'duplicate'; readonly entry: JournalEntry }
  | Refusal;

export type EnsureAccountsResult =
  | {
      readonly ok: true;
      /** Codes this call inserted. */
      readonly created: readonly string[];
      /** Codes that already existed as the template defines them (or were created meanwhile by another caller). */
      readonly unchanged: readonly string[];
      /** Codes that exist with another name or description; the existing account was kept. */
      readonly differs: readonly string[];
    }
  | Refusal;

export type UpdateAccountResult = { readonly ok: true; readonly account: Account } | Refusal;

export type ReportResult<Report> = { readonly ok: true; readonly report: Report } | Refusal;
