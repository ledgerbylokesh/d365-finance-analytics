# D365 finance analytics implementation

## Business requirements and architecture

- Build a chart of accounts with a unique code and classification. Validate
  daybook references, one positive debit/credit per line, and voucher balance.
- Read authoritative trial balance snapshots independently of daybook
  transaction rows. Reconcile account movement and full snapshot totals at
  company, period and currency scope. Flag stale snapshots and mismatched rows.
- Age open vendor items at a supplied date, with signed credits and buckets
  for current, 1–30, 31–60, 61–90 and 91+ days. Days due exactly at the cutoff
  count as current.
- Advance incremental extraction by a canonical UTC timestamp and a stable
  tie-breaking row ID. Store the checkpoint only after downstream persistence.
  Use overlap/backfill in a real pipeline to account for late corrections.

## Implementation steps and limits

1. Model each analytics view from the supplied JSON contract and recreate
   the list fields only if a staging list is useful. Amounts use exact strings.
2. Run the demo and review reconciliations and stale snapshot markers.
3. Compare entity availability, field types and company permissions in the
   licensed sandbox. Some analytics projections are BYOD or export dependent.
   Results are per currency and legal entity. FX, elimination journals,
   account dimensions, multiple ledgers and consolidated statutory reporting
   require additional source keys and policies.

[General ledger account balances](https://learn.microsoft.com/en-us/dynamics365/finance/general-ledger/general-ledger-account-balances) ·
[Power BI incremental refresh](https://learn.microsoft.com/en-us/power-bi/connect-data/incremental-refresh-overview) ·
[Data entities overview](https://learn.microsoft.com/en-us/dynamics365/fin-ops-core/dev-itpro/data-entities/data-entities)
