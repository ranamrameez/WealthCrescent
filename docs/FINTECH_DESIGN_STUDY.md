# Android fintech design study

Review date: November 29, 2026. This review uses published product walkthroughs. Validate the proposed WealthCrescent screens in Compose with fixtures.

| Reference | Observed pattern | WealthCrescent application |
| --- | --- | --- |
| [Revolut Analytics](https://help.revolut.com/help/accounts/budget-and-analytics/what-is-the-analytics-dashboard/) | Home links to cashflow, assets and liabilities, and date-range controls. | Put total balance and financial position on Overview. Place reporting controls next to the affected figures and drill through to the contributing accounts. |
| [Monzo Trends](https://monzo.com/help/budgeting-overdrafts-savings/trends-spending-and-balance-web) | Balance shows inflows, outflows, and remaining spend after upcoming payments. | Keep current balance, upcoming commitments, and available-to-spend figures visibly distinct. Let each figure open its supporting ledger or forecast. |
| [YNAB Reflect](https://support.ynab.com/en_us/spending-breakdown-H1H7YxmD0) | Spending categories are ranked and can be filtered by account and category. | Use a ranked category drilldown with an explicit scope and period. Keep filters reachable when a list is long. |

Start with the repository's wealth dashboard and cash/credit prototypes. Use Compose navigation, clear currency labels, and an Overview-to-Accounts drilldown. Verify touch targets, TalkBack reading order, large text, dark mode and preserved filters before expanding to investing or planning screens.

Use a static tint derived from the active theme on the page canvas. Keep dense financial content on solid surfaces. Web and Android share this visual principle and use their own platform components.
