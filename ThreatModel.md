# Threat model — @terrestrialorigin/ledger

The library runs inside a host application with the host's privileges; it has no network, file or environment access
of its own. Its job is to keep the books exact and append-only whatever the host passes in.

| Id | Threat | Mitigation | Tests |
|---|---|---|---|
| L1 | History edited or deleted through the API | No update or delete operation exists; corrections are reversals (at most one per entry); hosts deny UPDATE/DELETE in their database (README) | `ledger/ledger.reversal.test.ts`, `storage/storeContract.test.ts` |
| L2 | Double posting from retried webhooks or double clicks | Idempotent posting on `sourceKey`, unique in the store; a different payload under a used key is refused | `ledger/ledger.posting.test.ts` |
| L3 | Malformed or hostile input (huge strings, thousands of lines, floats, unsafe integers, `__proto__` keys) | Zod schemas with size caps; positive safe-integer amounts; code patterns that exclude `__proto__`; an explicit refusal of a `__proto__` reference key (Zod records would drop it silently); strict objects refuse unknown fields; `Map`-based accumulation | `journal/entrySchema.test.ts`, `accounts/accountSchema.test.ts` |
| L4 | Store data tampered outside the library | Every account and entry read back is re-validated (schema and balance); an invalid one fails the call loudly with a `LedgerStoreDataError` naming it; clock and id seam values are validated before they are stored | `ledger/ledger.reports.test.ts` |
| L5 | Injection when a host renders or exports report text | Descriptions, memos and references are returned as untrusted text; README: escape in HTML, guard spreadsheet cells starting with `=`, `+`, `-`, `@` | README review |
| L6 | Personal data in the books (GDPR) | No fields for names, contact or bank details; people appear only as opaque host ids (`subaccount`, `references`) | `journal/entrySchema.test.ts` (patterns) |
| L7 | Supply chain | One runtime dependency (`zod`, MIT), pinned exactly; no install scripts; `npm audit` clean | `npm audit` in validate notes |
| L8 | Silent wrong reports (truncation, swallowed store errors) | Reports page until the store has no next page; a page over its limit, an entry outside the query or out of journal order, or a repeated cursor fails the call; store errors reject the call unchanged | `ledger/ledger.reports.test.ts`, `ledger/ledger.posting.test.ts` |
