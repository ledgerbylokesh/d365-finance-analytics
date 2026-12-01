# D365 finance analytics

Use this repo to step through a finance report before wiring up Power BI. The examples cover voucher checks, a chart of accounts, vendor ageing, and the difference between a journal extract and a trial balance snapshot.

## Try it

Use Node.js 24. The demo runs with checked-in fixtures and works without a Microsoft account.

```sh
git clone https://github.com/ledgerbylokesh/d365-finance-analytics.git
cd d365-finance-analytics
npm ci
npm test
npm run demo
```

The demo finds one balanced voucher and one imbalance. It checks two trial-balance snapshots independently, flags the stale one, and nets a vendor credit against the corresponding currency bucket.

## Use it in your own code

Try `analyzeDaybook`, `reconcileSnapshots`, `ageVendorItems`, and `incrementalRows` independently. Each accepts a local data projection and returns results that can be inspected before loading a report.

## Scope and further reading

Amounts stay within each company and currency. This is a reconciliation example. It does not do FX conversion, intercompany elimination, or statutory consolidation. Optional Microsoft adapters use read-only requests and need a licensed sandbox, your own configuration, and separate validation. The examples have only been tested locally.

- [Business rules and implementation guide](docs/implementation.md)
- [Optional Microsoft and Power Automate setup](docs/integrations.md)
- [Contributing](CONTRIBUTING.md)
- [Reporting a security issue](SECURITY.md)

## On lokeshbudhrani.com

- [Try the daybook demo](https://lokeshbudhrani.com/projects/financial-daybook/#demo)
- [Try the vendor analytics demo](https://lokeshbudhrani.com/projects/vendor-transaction-analytics/#demo)
- [Explore the chart of accounts](https://lokeshbudhrani.com/projects/chart-of-accounts-explorer/#demo)
- [Try trial-balance reconciliation](https://lokeshbudhrani.com/projects/multi-entity-trial-balance/#demo)
- [Read the incremental refresh article](https://lokeshbudhrani.com/blog/incremental-refresh-with-odata/)

The original code is [MIT licensed](LICENSE). The [fictional datasets](DATA-LICENSE.md) use CC0 1.0.
