<div align="center">

# 💼 Subscription Revenue Lifecycle

**Quote to cash to close for an enterprise software company, modeled on NetSuite Advanced Revenue Management**

<img src="https://img.shields.io/badge/ASC%20606-Revenue%20Recognition-0F4C81?style=flat-square"/>
<img src="https://img.shields.io/badge/NetSuite-ARM-0F4C81?style=flat-square"/>
<img src="https://img.shields.io/badge/Order%20to%20Cash-0F4C81?style=flat-square"/>
<img src="https://img.shields.io/badge/Record%20to%20Report-0F4C81?style=flat-square"/>
<img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black"/>

**[Open the live demo](https://likithkumara11.github.io/subscription-revenue-lifecycle/)**

</div>

![Overview](docs/screenshots/overview.png)

<sub>All companies, contracts and amounts are fictional sample data.</sub>

## Overview

Enterprise software companies sell term licenses, SaaS subscriptions, perpetual licenses with maintenance, usage-based overage and professional services, often several of these in one deal. Finance has to turn each signed deal into the right invoices, the right revenue in the right months, clean general ledger entries and a month-end close that ties out.

This project models that whole flow end to end. A sales order becomes a revenue arrangement, the price is allocated across the obligations by standalone selling price, revenue plans and billing schedules run month by month, and every event posts to the general ledger. The close screen then proves the balances with a deferred revenue rollforward and reports ARR, remaining performance obligations and a revenue waterfall. Pick any month from April 2026 to March 2030 and every screen updates.

## What it covers

| Area | What you can see |
|---|---|
| **Price book and SSP** | List price, standalone selling price, revenue rule, billing rule and revenue account for each item |
| **Quote builder** | Build your own deal and preview the revenue allocation before creating the sales order |
| **Contract and allocation** | Revenue elements, relative SSP allocation, carve in / carve out and the ASC 606 five steps for each contract |
| **Revenue plans** | Point in time, ratable, as-performed and usage plans by month, with recognized vs forecast |
| **Billing and invoices** | Annual in advance, upfront, milestone and monthly-in-arrears usage billing; invoice register with status |
| **Cash and AR aging** | Payments, open receivables and aging buckets |
| **General ledger** | Invoice, revenue recognition, payment and reclassification entries; trial balance |
| **Renewals and changes** | Co-termed upsell and renewal handled as separate contracts; prospective merge and catch-up explained |
| **Month-end close** | Close checklist, deferred revenue rollforward, contract assets and liabilities, ARR, RPO, 12-month revenue waterfall |
| **Multi-book** | Same contracts in a second accounting book with a different term license rule |
| **NetSuite ARM mapping** | How each step maps to NetSuite records and processes, and the automation I would build around it |

## The flow

```mermaid
flowchart LR
  A[Price book and SSP] --> B[Quote]
  B --> C[Sales order]
  C --> D[Revenue arrangement]
  D --> E[SSP allocation]
  E --> F[Revenue plans]
  C --> G[Billing schedules]
  G --> H[Invoices]
  H --> I[Cash and AR]
  F --> J[Revenue JEs]
  H --> K[AR and deferred revenue]
  J --> L[Reclassification]
  L --> M[Close: rollforward, ARR, RPO]
```

## Screens

| Contract and allocation | Revenue plans |
|---|---|
| ![Contract and allocation](docs/screenshots/contracts.png) | ![Revenue plans](docs/screenshots/plans.png) |
| **General ledger** | **Month-end close** |
| ![General ledger](docs/screenshots/ledger.png) | ![Month-end close](docs/screenshots/close.png) |

## Accounting points it demonstrates

- **Allocation by SSP:** bundle discounts are shared across obligations in proportion to standalone selling price, so a line's revenue differs from its invoice amount.
- **Contract asset vs liability:** multi-year term licenses recognized at delivery but billed annually create unbilled receivable; SaaS and support billed in advance create deferred revenue. A month-end reclassification nets each contract.
- **Variable consideration:** usage overage is kept out of the allocation and recognized as it is billed each month.
- **Contract changes:** a co-termed upsell priced at SSP is a separate contract; the app explains when a prospective merge or catch-up applies instead.
- **SaaS metrics:** ARR annualizes active recurring contracts (including term licenses), while RPO shows contracted revenue not yet recognized.

## Verified

`tools/verify.js` runs the engine for all 48 months and checks that:

- every journal entry balances and the trial balance has debits equal to credits
- deferred revenue, unbilled receivable, AR and cash in the trial balance tie to the contract-level balances
- the deferred revenue rollforward ties every month
- each contract bills exactly what it recognizes over its life, and each revenue plan equals its allocation
- RPO plus revenue recognized equals the contracted price, and the current RPO equals the next 12 months of the waterfall

```bash
node tools/verify.js
```

## Finance design

[docs/finance-design.md](docs/finance-design.md) covers the business model, ASC 606 application with a worked example, journal entries by event, contract assets and liabilities, contract changes, the month-end close order, controls and simplifications.

## Project structure

```
index.html            App shell
css/styles.css        Layout and styling
js/data.js            Price book, chart of accounts, sample contracts
js/engine.js          Allocation, revenue plans, billing, journals, close metrics
js/app.js             Screens and interactions
tools/verify.js       Accounting checks
docs/                 Finance design document and screenshots
```

## Run locally

Open `index.html` in a browser. No build step or server needed.

## Built with

Plain JavaScript, HTML and CSS. Hosted on GitHub Pages.
