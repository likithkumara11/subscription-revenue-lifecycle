# Finance Design: Subscription Revenue Lifecycle

This document describes the finance process, accounting rules, journal entries, close steps and controls behind the Subscription Revenue Lifecycle app. All companies and amounts are fictional and come straight from the app's sample data, so every number here can be checked in the app.

## 1. Business model

Demo Company sells data protection software to enterprises in five ways:

| Revenue stream | What the customer buys | Typical contract | Revenue rule | Billing rule |
|---|---|---|---|---|
| Term license | Right to use the software on premises for a fixed term | 1 to 3 years | Point in time, at delivery | Annual in advance |
| Support on term licenses | Updates and technical support for the term | Same term as the license | Ratable over the term | Annual in advance |
| SaaS | Hosted cloud backup | 1 to 3 years | Ratable over the term | Annual in advance |
| Usage overage | Capacity used above the committed TB | Monthly | As consumed | Monthly in arrears |
| Perpetual license + maintenance | License forever, plus yearly maintenance | Maintenance renews yearly | License at delivery, maintenance ratable | Upfront, then annual in advance |
| Professional services | Deployment hours | 1 to 3 months | As performed (hours delivered) | 50% at kickoff, 50% at completion |

The fiscal year runs April to March, so April 2026 is the first month of FY27.

## 2. Process flow

```mermaid
flowchart LR
  A[Price book and SSP] --> B[Quote]
  B --> C[Sales order]
  C --> D[Revenue arrangement and elements]
  D --> E[SSP allocation]
  E --> F[Revenue plans]
  C --> G[Billing schedules]
  G --> H[Invoices]
  H --> I[Payments and AR]
  F --> J[Revenue recognition JEs]
  H --> K[GL: AR and deferred revenue]
  J --> L[Reclassification JEs]
  L --> M[Close: rollforward, ARR, RPO]
```

Order to cash covers price book through payments. Record to report covers revenue journal entries through close.

## 3. ASC 606 applied

| Step | How the app applies it |
|---|---|
| 1. Identify the contract | Each approved sales order is a contract. Upsells and renewals that add distinct goods at standalone selling price are separate contracts. |
| 2. Identify performance obligations | Each sales order line is a distinct obligation and becomes a revenue element. |
| 3. Determine the transaction price | Sum of the fixed line amounts. Usage overage is variable consideration and is left out. |
| 4. Allocate the transaction price | By relative standalone selling price (SSP) across the fixed elements. The difference between a line's sales amount and its allocated revenue is the carve in or carve out. |
| 5. Recognize revenue | Licenses at delivery, support, SaaS and maintenance evenly over the term, services by hours delivered, usage as billed each month. |

### Worked example: Northwind Health (SO-1001)

3-year term license for 500 TB, premium support for 500 TB, 120 hours of deployment. Starts April 2026.

| Element | Sales amount | SSP amount | SSP share | Allocated revenue | Carve in / (out) |
|---|---:|---:|---:|---:|---:|
| Term license | 168,750.00 | 180,000.00 | 71.43% | 174,107.14 | 5,357.14 |
| Premium support | 45,000.00 | 45,000.00 | 17.86% | 43,526.79 | (1,473.21) |
| Deployment services | 30,000.00 | 27,000.00 | 10.71% | 26,116.07 | (3,883.93) |
| **Total** | **243,750.00** | **252,000.00** | **100%** | **243,750.00** | **0.00** |

The deal is priced 3.3% below total SSP, so the discount is shared in proportion to SSP. The license line was discounted more heavily on the quote than its share, so it gains allocated revenue, while support and services give some up. Total revenue still equals the contract price.

## 4. Journal entries

Four entry types carry the whole flow into the general ledger.

| Event | Debit | Credit | Source |
|---|---|---|---|
| Invoice | 1200 Accounts Receivable | 2400 Deferred Revenue | Billing schedule |
| Revenue recognition | 2400 Deferred Revenue | 4000 to 4400 Revenue by type | Revenue plans, monthly |
| Payment | 1000 Cash | 1200 Accounts Receivable | Customer payment |
| Reclassification | 1250 Unbilled Receivable | 2400 Deferred Revenue | Month-end, per contract, reverses next month |

### Northwind Health, April and May 2026

**April: invoice INV-2001 (year 1 license and support, 50% services milestone)**

| Account | Debit | Credit |
|---|---:|---:|
| 1200 Accounts Receivable | 86,250.00 | |
| 2400 Deferred Revenue | | 86,250.00 |

**April: revenue recognition**

| Account | Debit | Credit |
|---|---:|---:|
| 2400 Deferred Revenue | 185,762.65 | |
| 4000 License Revenue | | 174,107.14 |
| 4200 Support and Maintenance Revenue | | 1,209.08 |
| 4300 Professional Services Revenue | | 10,446.43 |

Revenue (185,762.65) is more than billing (86,250.00), so deferred revenue for this contract has a debit balance of 99,512.65.

**April: reclassification (reverses on May 1)**

| Account | Debit | Credit |
|---|---:|---:|
| 1250 Unbilled Receivable (Contract Asset) | 99,512.65 | |
| 2400 Deferred Revenue | | 99,512.65 |

**May: payment of INV-2001**

| Account | Debit | Credit |
|---|---:|---:|
| 1000 Cash | 86,250.00 | |
| 1200 Accounts Receivable | | 86,250.00 |

Over the 3-year term the unbilled receivable is drawn down by the year 2 and year 3 invoices: 113,482.17 at March 2027, 43,441.25 after the April 2027 invoice, and zero at the end of the contract, when total billing equals total revenue.

### Bluefin Logistics SaaS (SO-1003), June 2026

The first annual SaaS invoice of 17,000.00 plus 60.00 of overage posts to AR and deferred revenue. Revenue in June is 1,416.67 of SaaS (17,000 / 12) and 60.00 of usage. The remaining 15,583.33 stays in deferred revenue and is released at 1,416.67 a month.

## 5. Contract assets and liabilities

The same contract can never be both an asset and a liability at once. At each month-end the reclassification step nets billing against revenue for each contract:

- Billed more than recognized: the net is deferred revenue, a contract liability (SaaS, support, maintenance billed annually in advance).
- Recognized more than billed: the net is unbilled receivable, a contract asset (multi-year term licenses billed one year at a time).

In NetSuite ARM this is the reclassification journal entry process, which is run every month after the revenue recognition journal entries.

## 6. Contract changes

| Case in the app | Treatment | Why |
|---|---|---|
| SO-1004: Bluefin adds 20 TB in October 2026, co-termed to May 2029 | Separate contract | The extra TB is distinct and priced at 170.00 per TB per year, equal to SSP |
| SO-1005: Granite Bank renews maintenance in May 2027 | Separate contract | New service period at the standard rate |

Co-term proration for SO-1004: 20 TB x 200.00 list x 32/12 x (1 - 15%) = 9,066.67.

Other change types and their NetSuite ARM handling:

| Change | Accounting | NetSuite ARM |
|---|---|---|
| Distinct goods, not at SSP | Prospective: remaining unrecognized amount plus new consideration reallocated | Prospective merge |
| Goods not distinct from what was delivered | Cumulative catch-up | Combined (retrospective) arrangement |
| Cancellation or downgrade | Future revenue and billing removed from the change date | Update arrangement and plans going forward |

## 7. Month-end close

| Order | Step | Check |
|---|---|---|
| 1 | Update revenue arrangements and revenue plans | All approved orders have arrangements and current plans |
| 2 | Bill from billing schedules, rate and bill usage | Invoices match the schedule for the period |
| 3 | Create revenue recognition journal entries | Revenue equals the sum of the period's plan amounts |
| 4 | Create reclassification journal entries | Unbilled receivable equals the sum of contracts with debit balances |
| 5 | Trial balance | Debits equal credits |
| 6 | Deferred revenue rollforward | Opening + billings - revenue = closing, and ties to the GL |
| 7 | Report ARR, RPO and revenue waterfall | Metrics agree to contracts and plans |

### Rollforward, December 2026

| | Amount |
|---|---:|
| Opening net contract balance (liability less asset) | (88,201.79) |
| Add: billings | 200.00 |
| Less: revenue recognized | (4,646.23) |
| **Closing net contract balance** | **(92,648.02)** |
| Presented as deferred revenue | 17,206.91 |
| Presented as unbilled receivable | 109,854.93 |

## 8. Subscription metrics

- **ARR**: each active recurring line's contract value divided by its term in months, times 12. A 3-year term license counts in ARR each year even though its revenue was recognized at delivery. As of December 2026: subscription ARR 108,750 (term license 69,750, support 18,600, SaaS 20,400) and maintenance ARR 15,000.
- **RPO (remaining performance obligations)**: contracted revenue not yet recognized, from contracts signed to date, split into the next 12 months and later. Usage is variable and excluded. As of December 2026: 42,482.55 current and 47,036.10 non-current.

## 9. Multi-book

The secondary book in the app is an illustrative management or local book that recognizes term licenses ratably over the term instead of at delivery. All other rules match the primary ASC 606 book. FY27 revenue: 349,136.71 in the primary book and 226,225.29 in the secondary book. In NetSuite, Multi-Book Accounting with ARM lets each book carry its own revenue rules and revenue plans for the same arrangement.

## 10. Controls

| Risk | Control |
|---|---|
| Wrong SSP drives wrong allocation | SSP list reviewed and approved each year; changes logged |
| Orders change after revenue is set up | Changed orders held for revenue review before arrangements update |
| Billing and revenue drift apart | Monthly contract-level billing vs revenue reconciliation (the reclassification) |
| Unbalanced or missing entries | Trial balance and rollforward tie-out before close sign-off |
| Usage billed incorrectly | Usage import totals reconciled to the platform report before invoicing |
| Collections risk | AR aging reviewed at close; past-due accounts followed up |

## 11. Simplifications

- Monthly granularity; no daily proration.
- One currency and one subsidiary; no tax.
- Each contract is paid in full on a fixed number of days after the invoice.
- Contract signing date is treated as the start date.
- Commissions (contract acquisition costs) are not modeled.
