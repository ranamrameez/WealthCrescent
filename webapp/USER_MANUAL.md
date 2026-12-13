# WealthCrescent — User Manual

[Open the supported live web app](https://ranamrameez.github.io/WealthCrescent/) · [Publishing and version details](../docs/APP_LINKS.md)

This is the end-user guide — how to actually use the app. For project status/backlog see
`README.md`; for developer/AI-continuity notes see the repo root's `CLAUDE.md`; for the
future-modules design see `MODULES_PLAN.md`. **This manual is kept up to date alongside
the app itself — if a feature described here changes, this file changes with it.**

---

## 1. What this app does

WealthCrescent tracks your investments and broader personal finances across multiple
exchanges and account types. It covers two stock exchanges — **QSE** (Qatar Stock Exchange)
and **PSX** (Pakistan Stock Exchange) — each with its own portfolio, transactions,
watchlist, analytics, and settings — plus seven more modules: Cash, Personal Loans, Banking,
EMI/Loans, Funds, Rentals, and Subscriptions (see §14-§22 below). See `MODULES_PLAN.md` for
the design notes behind each module and any future refinements.

**Before anything else**: on your first visit, you'll see a one-time disclaimer screen.
Read it and check the box to continue — it explains that all calculations here are
**estimates**, not guarantees, and you should always verify against your real broker
statement before making financial decisions. You can revisit the full text any time via
**Disclaimer & Privacy** at the bottom of the sidebar.

---

## 2. Browsing vs. saving

### Editing several records together

Open a Bank Account or Personal Loan detail page, then choose **Batch edit** from
the Transactions, Payments, or Plans card's Actions menu. Transactions/payments use
the current page filters across all pages of results. Bank plans use the selected
date range; Personal Loan plans include every plan for that loan.

Edit cells in the fullscreen sheet. Changed cells are highlighted and the header
counts unsaved rows and cells. Bank amounts are signed: positive is a deposit,
negative is a withdrawal. Personal Loan amounts must be positive for both borrowed
and lent loans. Currency, account/loan identity, source and sequence stay fixed.

Amount cells accept basic formulas such as **=5*986.5** (4932.5), **=(10+5)/3**,
and **100-25**. A result preview appears below the input; invalid formulas must be
corrected before saving. Edited column headers are highlighted and marked **Edited**.

Use **Period**, **From**, and **To** to narrow the opening selection. The first 50
matching rows load initially; scroll down or use **Load 50 more rows** for more.
Edits outside the visible period remain staged and are included in **Save all changes**;
the sheet shows how many changed rows are outside the current view.

Use Tab / Shift+Tab between cells, or Enter / Shift+Enter to move down/up the same
column. Arrow keys retain their normal behavior within a field. **Save all changes**
validates every changed row before saving; correct any errors shown under cells.
**Cancel / Discard** and Escape ask you to discard if there are unsaved changes.
If another session changes or removes an edited record, saving stops: discard and
reopen to load the latest records.

Linked transfers are locked: use their existing single **Edit** action to decide
how both sides should be handled. Executed plans are locked. Recurring Bank plans
use the plan editor; generated plans use their source schedule. Choose existing
categories in the sheet; create new categories through the existing category flow.
No changes are saved until you press **Save all changes**, and saving requires sign-in.

You can browse every page and use the Trade Calculator **without an account**. The moment
you try to *save* something (add a transaction, update a price, change a setting), you'll
be prompted to sign in (email/password, or Google). This is by design — there's no
"local-only" mode where data exists before it's tied to an account.

Your data is private to your account and stored securely (Google Firebase). It syncs
automatically between your devices once you're signed in on each of them.

---

## 3. Switching between modules, and between QSE and PSX

The sidebar's top section is an always-visible **category list** — Dashboard, Stock Exchanges,
Funds, Banking, Cash, Personal Loans, EMI/Loans, Rentals, Subscriptions, Planning — with the
one you're currently in highlighted. Click any entry to jump straight to it; there's no need
to open anything first, it's just a normal list of links.

**Planning** is the shared place to organize expected future activity. Choose **Create plan**
to make a named plan, open it, then use **Add payment** to add several payments with their own
dates, amounts, directions, categories, and paying finances. Use **Save and add another** to
enter payments in sequence. Each pending payment can be edited or deleted independently.
Fulfilled payments remain as history, and a parent plan with fulfilled history cannot be
deleted.

Inside **Stock Exchanges**, the list expands in place to show a **QSE / PSX** switcher (two
chips) and a collapsible **▸ Pages** list of that exchange's own pages, nested directly under
the "Stock Exchanges" entry — click **Pages** to expand or collapse it (this choice is
remembered). Which exchange is "active" always matches whichever page you're on.

On a desktop-width screen, click the **«** button next to the "WealthCrescent" title to
slide the sidebar off-screen and reclaim the space — a small **»** tab stays in the top-left
corner to bring it back. This choice is remembered, so it stays collapsed (or expanded) the
next time you load the app. On a narrow/mobile screen the sidebar instead works as a normal
off-canvas menu opened via the **☰ Menu** button, unaffected by this setting.

Each exchange's pages, data, and settings are completely separate — QSE holdings don't mix
with PSX holdings, and each has its own fee model (see §7).

### Broker profiles and changing defaults

Stock Exchanges supports separate broker profiles so trades and related history can be kept with the appropriate broker. QSE starts with The Group; PSX includes JS Zindigi and AL Habib Capital Markets profiles. The published fee schedules used as initial defaults may not list every levy or remain current, so compare the editable fee settings with your actual broker contract notes. When a newer broker-default version is available and your profile differs, choose whether to **apply the current defaults** or **keep your custom settings**; accepting new defaults must not delete your transaction history.

Use **Reset appearance to app defaults** to restore only UI/appearance preferences. Use **Reset all settings to app defaults** on the Account page to restore settings across modules, including appearance, while retaining financial records and user-created financial entities. These are reset actions, not a way to delete your transaction history.

The **✦ Appearance** button (sidebar) controls font, text size, color theme, density, light/
dark mode, and **Number display** — choose "shortened" (large stat-card numbers show as
"10k"/"1.23M", with the exact figure available as a hover tooltip) or "full" (every stat card
always shows the complete, un-abbreviated number). This is a global, app-wide preference, not
per-module — change it once and it applies everywhere. Use **Reset appearance to app defaults** in the same panel to restore the current built-in appearance defaults; this does not delete your financial records.

On the **Account** page, **Reset all settings to app defaults** restores broker fee schedules, module settings, currency filters, module visibility, and appearance to the current app defaults. It preserves transactions, balances, accounts, properties, categories, plans, and other financial records. You can customize settings again afterward.

---

## 4. Dashboard

### Home Dashboard — Net Worth

The sidebar's **Dashboard** opens the cross-module Net Worth home page. The pinned top bar's **Date range** control provides the reporting period and previous/next period navigation; choose a preset or **Custom** to enter exact dates. The selected range is stored in the page URL, so it can be bookmarked or shared. **Dashboard filters** opens the source and section filters separately.

The **Estimated net worth** and per-currency balances remain your live current balances. **Period net flow** and **Net worth change in period** are historical measures: cleared Cash/Bank movement and the difference between real net worth at the period endpoints. **Upcoming planned activity (30 days)** is a separate forward-looking figure; the Plans section has its own projection-horizon controls. A period change is shown only when there is a real opening baseline before the selected start date.

The **Recent Transactions** section shows lifetime activity across modules, newest first, with pagination; it is independent of the historical reporting range. The Analytics section uses the selected date range for monthly income/expense, category-group activity, rental net income, and the insight cards. The monthly cash-flow totals and their drill-downs respect the exact dates, including partial first and last months. Net-worth chart points are month-end balances for completed months and today's balance for the current month, not daily snapshots.

Insights are shown per currency so unlike currencies are never compared as if they were the same unit. They identify the largest asset and liability contributors and cleared activity for the period. If an FX rate is missing, that currency remains visible in its own section and the dashboard warns that it is excluded from converted totals/charts. The reporting filter does not edit or reconcile source transactions.

### Exchange Dashboard

Your at-a-glance summary for the current exchange: net worth, cash balance, portfolio
value, realized/unrealized P/L, total fees, rewards, open positions, and portfolio ROI —
plus a Holdings preview, an allocation chart, a P/L-by-ticker chart, a realized-P/L-over-time
chart, and an Alerts panel (flags positions moving more than ±5%, or watchlist items near
their target price — shown once per session as a toast, then listed at the page bottom).
Click a slice of the allocation chart or a bar in the P/L-by-ticker chart to jump straight to
that stock's own page.

Large money amounts on stat cards (here and on every other module's summary cards) display
abbreviated — e.g. "12.35M PKR" instead of "12,345,678.90 PKR" — for a cleaner look (switch
to full numbers in Appearance, see §3). Hover, or tap on a touchscreen, any abbreviated
number or other underlined-looking stat to see a popup with the exact figure or an
explanation.

The Holdings preview groups related numbers into one column each instead of a separate
column per fact: **Stock** (ticker + company name), **Cost** (avg cost, with break-even
underneath colored green/red against the current price), **Value** (current worth, with
invested and a ▲/▼ indicator underneath), and **P/L** (amount, with the percentage
underneath).

On a wide enough screen, a right-hand rail sits alongside the Dashboard's main content with
two cross-module panels: **Net worth** (your net worth in whichever currency you have the
biggest exposure in, broken down by module, with a link to the full Net Worth page) and
**Upcoming plans** (the next few not-yet-executed entries from Cash's and Banking's Planning
features, merged together). On a narrower screen, this rail moves below the main content
instead of squeezing beside it.

---

## 5. Portfolio

Two tabs:
- **Holdings** — every open position, grouped into scannable columns: **Stock** (ticker +
  name), Shares, **Cost** (avg cost with break-even underneath, colored against the current
  market price), Market Price (editable), **P/L** (amount + percentage), **Exit targets**
  (the price you'd need to hit a +1%/+2%/+5% profit, stacked in one cell), and Status.
- **History** — every closed position (fully sold tickers), with realized P/L.

Click any ticker to open its dedicated stock page (price chart, buy/sell history, and —
on PSX, if you've turned on FIFO cost basis in Settings — an **Open lots** table showing
each remaining buy lot separately). Its stat cards are grouped and color-coded the same way:
"Cost" carries avg cost + break-even; "Bought / Sold" and "Trade dates" each carry a pair of
related figures; if you've sold any of this ticker, "Sell price" shows both your average and
most recent sell price. In "Price range," **Median (fair value)** is a simple fair-value
estimate — the middle price across every price you've recorded for this ticker — useful as
a sanity check when deciding whether to buy more or sell. PSX pages also overlay the latest
public psxdata screener prices from the shared market cache automatically once market sync
is enabled. The scheduled service refreshes that snapshot every 15 minutes; the browser
keeps a fallback copy for reloads and outages and never writes those
live observations into your private manual history. A newer manual observation continues to
take priority. Under "Recent updates," click **Export price history CSV** to download
every price update you've ever recorded for this ticker (not just the recent few shown on
screen) as a spreadsheet file. On the stock page, the transaction/history filter defaults to **All time** so older activity is included unless you narrow the date range. The **Price comparison** chart also includes the latest recorded day's low/high and the lifetime recorded low/high when price history exists. On the stock page's **Transactions** tab, optionally set a from/to date range and click **Export CSV** to download that ticker's own trade history separately. Legacy unmatched SELLs are flagged for reconciliation: excess shares and their proportional SELL fees are shown separately, and neither is treated as matched realized profit.

---

## 6. Transactions

QSE and PSX use one persisted same-day accounting sequence across trades, cash transfers, rewards/adjustments and dividends. The sequence is shared across event types, so a trade can be moved before or after a same-day deposit, withdrawal, reward or dividend. Use the existing row arrows; the date and transaction identity remain unchanged, and the affected calculations and cash ledger are rebuilt from the corrected order. In QSE, turn on **Modify** to reveal the arrows; PSX shows its row arrows beside the records. The Batch Editor does not change sequence. Fees remain part of their owning trade or transfer event and move with that event.


The Transactions page has several sections. Each one is a collapsible card, and the chip row
at the top is a *jump-to* nav, not a switch — clicking a chip scrolls to that section and opens
it if it was collapsed, but it doesn't hide any of the others. Primary sections such as Summary and frequently used entity sections start expanded by
default; you can still collapse them, and the other sections' open/closed state is preserved.
This applies across shared finance pages — nothing is hidden behind a chip, just collapsed
further down the same page.

### Add transaction(s)
Enter one or more BUY/SELL rows at once (date, ticker, action, shares, price) and save them
together. On PSX, each row also has a **Fee mode** dropdown with three options:
- **Auto** — the fee is fully computed from your Settings. Same-day round trips (buy and sell
  the same ticker on the same date) are auto-detected: the larger side pays full commission,
  the smaller side is netted to government levies only (matches real PSX same-day
  square-off rules — one side only pays commission, not both).
- **Semi** — you decide whether *this* leg counts as the netted one via a "Netted" checkbox,
  but the amount is still computed from Settings. Use this when your statement shows a
  same-day netting that the date you entered doesn't quite match (e.g. you logged the
  settlement date instead of the trade date). Every new row starts in **Auto**, including a
  same-day BUY — there's no way to know in advance whether it'll end up being the charged or
  netted side until you also log the matching sell (that depends on the sell's quantity, which
  doesn't exist yet), so Auto's own same-day detection is left to figure it out once both legs
  are there, exactly as described above.
- **Manual** — type the exact fee from your account statement, bypassing computation
  entirely (useful for reconciling against real broker charges down to the last rupee).

Switching modes clears whatever the other mode was using, so there's no way for a leftover
checkbox and a leftover fee number to silently conflict with each other.

Before saving, the app checks SELL quantities against shares currently available, accounting
for earlier rows in the same batch. It blocks an oversell rather than silently recording it.
When a saved market price exists, a trade price more than the configured percentage away from
that price prompts for confirmation (default **±10%**). You can change **Price warning (%)**
in the exchange's Settings → Fees & amounts; set it to 0 to warn on any difference. The same
checks apply when editing historical transactions, while existing legacy unmatched sells can
still be corrected without increasing the discrepancy.

### Transaction list
Split into two collapsible sections — **Open positions** (tickers you're still holding) and
**Closed positions** (tickers you've fully exited) — so a stock you sold out of months ago
doesn't clutter the same view as what you're actively holding. Every transaction is sortable
and filterable/groupable by ticker, action, or month, same as before — the filter/sort just
applies before the split, so picking one ticker shows it in whichever section it belongs to.
Click **Edit** on any row to fix a mistaken entry (date, ticker, shares, price, and on PSX the
same-day/fee-override fields too) — nothing here is add/delete-only. The Fee column shows
`(netted)`, `(netted, manual)`, or `(override)` tags to explain how that fee was calculated.

### Cash transfers
Log deposits/withdrawals into your trading account's cash balance. Editable and deletable.
A **Balance** column shows the running net cash you've contributed so far (deposits net of
fee, minus withdrawals plus their fee) — always in true date order regardless of which column
you've sorted the table by. This is separate from the Cash ledger's balance below, which also
factors in trading activity.

### Rewards & adjustments
Any other cash-affecting event that isn't a trade or transfer — a broker reward, a
correction, etc. Editable and deletable.

### Cash ledger
A view of every cash-affecting event (trades, transfers and adjustments) with a running
balance. On QSE, columns show Date, Type, Count, Unit, Price, Amount and Balance.
Blue Buy and orange Sell cells identify trades, and Unit shows the stock logo/name
or cash currency. Expand a row to see its fee and any user-entered description or note.

Use the central **Filters** button to filter QSE transactions. Open a table's header
options menu for **Import CSV**, **Export filtered**, **Export all**, **Batch edit**
or **Modify**. Modify reveals editing, deletion and eligible reorder controls; editing
a ledger event updates its original trade, transfer or adjustment. Linked transfers
follow the existing linked-record editing flow.
When modification controls appear, **Actions** is the last column, after Balance.
Use the row arrows beside a transaction to change its shared same-day sequence; the
Batch Editor is for editing record fields and does not reorder events. It opens above
the popup or fullscreen table that launched it.

Click a data row to see its full source details, including values hidden or shortened
in the table. You can also focus the row and press Enter or Space. Links, buttons and
inputs within a row continue to work independently. Use **Edit** in the detail popup
to open that record's form. Calculated summaries show their inputs; change the source
records to update computed balances and totals. Where a row previously navigated to
an account or stock, **Open** in its details keeps that destination available.

Adding and editing QSE, PSX and Funds transfers use the same Transfer form, including
fees, date, time, timezone and description. Linked transfers opened from Bank or Cash
also use this form. The account identities stay fixed during an edit. For a linked
record, choose whether to update both sides or just the current entry. Same-currency
amount changes applied to both sides stay aligned; cross-currency amounts remain
independently entered. If either record changes while you edit, reopen the form to
avoid overwriting the newer values.
New transaction rows start with the outgoing action selected (such as Withdrawal or
Charge). Changing the date does not alter the time you've entered.

QSE Trade list and Cash ledger also offer **Import The Group statement** for the
broker's Cash statement in XLSX or CSV format. The importer reads prices and share
counts, uses deposit gross/fee detail rows and avoids importing commissions twice.
Before the import confirmation, a separate warning explains that rounded Excel
figures may produce incorrect balances and calculations. Cancel there to stop
without changing any records, or continue to review the import counts.
Existing combined fills are retained. If existing quantities conflict or a nearby
trade has a different date, resolve that record before importing. The Group's XLSX
may store cash values rounded to whole riyals: check transfer precision against your
receipt. Rounded reward rows are excluded; existing exact rewards stay in place.
Add missing reward amounts from an exact broker record.

For corrections, import a native CSV with the original **id** column. Matching IDs
are updated, new IDs are added, and unrelated records remain. The confirmation shows
the number of additions and updates. Keep those IDs to make re-importing safe.
Linked transfer fee/description corrections can be imported; change a linked gross
amount, direction or date through single-record Modify so both accounts stay aligned.

In the shared Transfer form, QSE/PSX deposits start with that module's saved deposit
fee. You can change the fee, including setting it explicitly to zero. Amount means
gross: a deposit receives gross minus the module fee; a withdrawal debits gross plus
the fee. Fees appear for each selected exchange/fund side, even when the form starts
from a bank account. Date inputs use the browser's built-in date control and calendar;
dates are stored as ISO values. Appearance preferences still format displayed dates.

Click a sortable Date header to switch between newest and oldest first. Arrowheads
show the direction. Sorting changes the display order; each event retains its balance
calculated in chronological order. Shared table cards elsewhere in the app expose
their available actions in the header; unavailable actions are disabled.

### Dividends
Log dividends received (by ticker, per-share rate, and/or a flat total), see your
dividends log with a running total, edit or delete any entry, and set an estimated annual
per-share rate for each currently-held ticker to see a projected yearly dividend income
table.

---

## 7. PSX-specific: fees, CGT, and cost basis

### Reconcile PSX cash transfers

Open **Trade Transactions → Cash transfers** under the relevant PSX broker profile.

- **Import cash statement** reads AHL account activity as HTML (including saved `.html.txt`), CSV, or XLSX with Date, Description, Debit and Credit columns. It reads labeled cash movements from the activity and skips trades, balances and standalone fees. A transfer export with Date, Type (`DEPOSIT` or `WITHDRAWAL`) and Gross also works, with optional Description and Fee. Use ISO dates (YYYY-MM-DD) when slash dates are ambiguous.
- **Sync bank transfers** appears on the Al Habib broker profile. It finds cleared same-currency Banking entries whose description contains PSX and AHL, Al Habib, or AHCML, plus any entries already linked to this broker. A bank debit becomes a broker deposit and a bank credit becomes a broker withdrawal. Check the bank description when an eligible transfer is missing from the review. Saving updates the broker ledger and records the bank source for repeat sync.
- Compare new, matched, ambiguous and existing-only entries. Select all new rows or choose individually. For an overlap, keep the existing values, use the incoming values, or add a separate transfer when offered. Existing-only rows remain available in the ledger for manual review. To change the values of a transfer that already has a link, edit it through the linked transfer workflow.

### Fees, CGT, and cost basis

PSX has a more detailed fee model than QSE (commission, SST, PSX fee, NCCPL fee, SECP levy,
CDC, CVT — all configurable in Settings, see §9) plus capital gains tax. A few things worth
understanding:

- **Same-day netting**: if you buy and sell the same ticker on the same date, the smaller
  side only pays government levies, not full commission — this happens automatically.
- **CGT (capital gains tax)**: shown as an estimate on stock pages and the Trade Calculator,
  based on your Settings' Filer/Non-filer status and rates. It's an estimate for your
  awareness — it isn't deducted from any number automatically.
- **Cost basis method** (Settings → Fees & amounts): **Average cost** (default) blends
  every buy into one running average — a sell can't be tied to a specific lot. **FIFO**
  consumes the oldest buy lot first; **Lowest cost first** consumes the cheapest open lot
  first. The selected method controls position calculations and per-SELL realized P/L.
  When Average cost is selected, the transaction page does not show open/closed lot-attribution
  tables because those individual-lot reports are not valid for weighted-average accounting.
  Switching methods recalculates dependent results from the full history; it does not rewrite
  your transactions. Compare the results before making any real-world trading decision.

---

## 8. Watchlist

Track tickers you don't currently hold (or hold and want to keep an eye on). Add a ticker
with a target price and optional current price; both Target and Current are editable
in-place any time (just click into the field and type). The Gap column shows how far the
current price is from your target. A ticker's name field itself isn't editable — if you
mistype a ticker, remove it and re-add it correctly.

---

## 9. Settings

- **Account** — your display name and avatar, sign-in status, cloud sync status, and
  (if the cloud looks completely empty for your account) an explicit "upload local data to
  cloud" button — this never happens automatically, to protect against accidentally
  overwriting real cloud data with an empty local session.
- **Data management** — export your entire workbook as a JSON file (a personal backup you
  control), import a previously-exported file, or clear all local data (irreversible —
  export a backup first if unsure).
- **Fees & amounts** (PSX) / general settings (QSE) — commission rates, government levies,
  CGT rates and filer status, cost-basis method, tick size, currency, and default deposit
  fee. Change these to match your actual broker's schedule.

### Broker profiles

Application defaults are versioned by the app. If a later app release updates a default and this profile still differs from it, the page offers **Use app defaults** or **Keep my settings**. The app never silently replaces a custom broker fee schedule. Applying defaults changes that profile's settings only; transaction and portfolio history are preserved.


Use the **Broker** selector in the stock top bar or the stock-exchange side menu to switch the active account. Open **Brokers** in the exchange's side menu to add a profile, edit its name/account label, or archive it. A profile owns its own trades, transfers, adjustments, dividends, trade plans, and fee/cost-basis settings. Switching profiles loads that account's history; it does not transfer trades between accounts. Profiles with history are archived rather than permanently deleted; empty profiles can be deleted.

- **QSE** starts with **The Group**.
- **PSX** starts with **JS Zindagi** selected and **AL Habib Capital Markets** available as a second profile. The latter is the securities broker subsidiary of Bank AL Habib.
- Initial PSX commission rates are prefilled from the brokers' published material: [Zindigi stock charges](https://zindigi.pk/features/stocks/) and [AL Habib Capital Markets' account-opening tariff](https://ahcml.com/assets/uploads/Normal_AOF.pdf). Both JS Zindigi and AL Habib Capital Markets default to the higher-value-side commission rule for same-day buy/sell pairs, based on the user's broker-specific clarification. You can change the active profile's **Same-day commission rule** in Settings → Fees & amounts if your contract note confirms a different policy. New PSX profiles use defaults for the recognized broker name instead of copying whichever profile is active; unknown brokers start from generic defaults with same-day netting off. Other levies/taxes are estimates or configurable fields; check your current broker contract note and update the active profile's Settings → Fees & amounts before relying on net P/L or break-even estimates.

---

## 10. Trade Calculator

A floating 🧮 button, available on Stock Exchanges pages (QSE and PSX). Model a hypothetical
BUY, SELL, or (PSX "Cycle" mode) a buy-then-planned-sell — see break-even price, current P/L,
estimated fees, and (PSX) estimated CGT — before you actually commit to a trade. You can log
the modeled trade straight from here once you're ready. The separate **Buy/sell stock** action opens the trade-entry popup; after a successful save it closes automatically. If saving fails, your entered values remain in the popup so you can retry. It doesn't appear on other modules
(Cash, Banking, etc.) since a stock trade calculator wouldn't mean anything there.

Opening it from a specific stock's own page pre-selects that ticker automatically — you don't
need to re-pick it from the dropdown. Opening it from anywhere else (Dashboard, Portfolio,
Transactions) still defaults to your first held position.

---

## 11. Risk Analysis

Under Stock Exchanges' page nav (QSE and PSX each have their own, since they use different
fee models). Models **averaging down** into an existing open position — adding capital at
the current price to lower your average cost — and shows whether it's actually worth it:

- **Current position**: your invested amount, break-even price, how much recovery (%) is
  needed at the current price, and current net P/L.
- **Target buy price / Target shares to buy / Target amount**: a linked trio — type any two
  and the third fills in automatically (same as the Trade Calculator's price/shares/amount
  fields). The target buy price doesn't have to match "Current price" above — use it to model
  a specific limit order below (or above) today's price, not just today's live price.
- **Meaningful averaging points**: a table of "if you add this much capital" scenarios, priced
  at your target buy price — new average cost, new break-even, recovery needed, and net P/L
  if you later sell at your target sell price. One row is marked **✓ Selected** (closest to
  the target amount you entered).
- **Diminishing returns**: once adding more capital stops meaningfully improving your
  break-even (less than a quarter percentage point per step), that row is flagged
  **⚠ Diminishing** so you know where more capital stops being worth it. Hover any stat
  card's label, or a table header, for a plain-language explanation of what it means.
- **Stress test**: shows what your P/L would look like after the selected averaging, if the
  price fell further (a fixed set of drops, plus your own chosen "stress" percentage).

**This is planning support, not a recovery guarantee** — averaging down doesn't guarantee a
stock recovers, and the calculator says so directly. Only shows tickers you currently hold
(there's nothing to "average into" without an existing position).

---

## 12. Trade Planner (PSX)

For planning multi-leg trades ahead of time, separate from the one-shot Trade Calculator:

1. **Save a plan** — give it a name, optional notes, and a **ticker**. A plan covers exactly
   one stock (a stock can have several plans, but not the other way around), so there's no
   per-leg ticker to fill in — just add one or more legs (action, shares, price, date).
2. **Edit anytime** — rename the plan or change its ticker (any not-yet-executed leg updates
   to match automatically — executed legs, which already created a real transaction, are left
   alone), add a new leg to an already-saved plan ("Add leg" below the table), or edit/remove
   any individual leg that hasn't been executed yet. Click any column header (Date, Ticker,
   Action, Shares, Price, Amount, Status) to sort the legs table.
3. **Per-ticker plan analysis**: below each plan's legs, a row of colored summary cards gives
   an at-a-glance read (average cost, break-even, shares after the plan, planned P/L), and the
   detailed table underneath shows — for every ticker in the plan — how many shares are
   already executed vs. still planned (shown separately so
   they're never conflated), your average cost (blending this plan's own *pending* buy legs
   with any shares you already hold, so planning to sell existing stock works correctly even
   with no buy legs in the plan), a fee-aware break-even price, shares remaining once the
   plan executes, and planned profit/loss from the plan's pending sell legs. A "Total planned
   P/L" also shows in the summary line once any leg is a sell — this is the actual point of a
   *planner*: not just listing trades, but seeing whether the cycle as a whole is expected to
   be profitable.
4. **What if?**: right below the analysis table, type a hypothetical exit price per ticker to
   see what selling would actually net after fees — shown two ways: just what's left after
   this plan's own pending sells, and the full position as if those pending sells hadn't
   happened. A quick way to check whether your planned exit price is actually the best one,
   or a different price/quantity would net more — a sandbox for testing exit combinations
   before committing to one.
5. **Mark a leg done** once you've actually executed that trade — this logs it straight
   into your real Transaction history (with an estimated fee shown per leg beforehand) so
   you don't have to re-type it into the Transactions tab. Once executed, the plan row stays
   **synced** to that transaction — if you later edit its shares/price/date from the
   Transactions tab or a stock page, the plan row updates to match automatically, so you're
   never looking at stale data in the planner. You can also click **Edit** right on that row
   in the planner to change its shares/price/date without leaving the page at all. If a leg
   shows **Executed (unlinked)** with a ⚠ next to its date instead (this only happens for
   legs executed a long time ago, before this syncing existed), click **Link…** to manually
   pick which of your real transactions it corresponds to — after that it syncs normally too.
   A pending leg's estimated fee shows both possibilities side by side — "Full" (regular
   commission) and "Same-day netted" (PSX's same-day round-trip rule — the larger side pays
   commission, the smaller side pays government levies only) — so you can see the potential
   saving before deciding whether to time it as a same-day trade.
6. **Delete a plan** any time — this only removes the plan, not any transactions already
   logged from marking legs done.
7. **Collapse** a plan (button in its header) to shrink it down to just the name/summary line
   — handy once you have several plans and only want to focus on one. **Full screen** a plan
   to expand it to fill the whole page for distraction-free editing; click "Exit full screen"
   (or the dimmed backdrop) to return to the normal view.

QSE doesn't have this page yet, but the same functionality is available underneath
(technically shared) if a QSE Trade Planner page ever gets built.

---

## 13. Analytics

Deeper charts across four category tabs (exact set depends on the exchange) — allocation,
performance, fees, and (QSE only, for now) fundamentals. See individual chart tooltips for
details on what each one shows.

**Filtering**: a filter bar at the top lets you narrow the charts to specific tickers (click
one or more ticker chips, or "All" to reset) and/or a month range. Per-ticker charts (ROI%,
allocation, P/L by symbol, holding period, dividends by ticker) and monthly charts (trading
activity, dividends by month, fees by month) respect the filter. A handful of whole-portfolio
totals — realized vs unrealized P/L, cash vs stocks split, fees breakdown, deposits vs
invested, and the cumulative cash-balance line — always show your full history: narrowing
those to a ticker or date window wouldn't mean what it looks like it means (your *current*
holdings aren't a function of which window you're looking at).

---

When two categories are merged, the source category is removed from the registry even if it originally came from the bundled app defaults. Its records are reassigned to the destination category.

## 14. Cash

The first non-stock-exchange module (pick **Cash** from the sidebar's category list).
Tracks physical/informal cash — cash in hand, gifts, small informal amounts — as a simple
ledger, separate from any exchange.

- **Add an entry**: date, Cash in/Cash out, amount, currency, an optional free-text category
  (type anything — it's never a fixed list, and previously-used categories show up as
  autocomplete suggestions), and an optional note.
- **Every entry is editable and deletable** from the Ledger list.
- **Balances and category totals are shown per currency**, never blended into one number —
  if you've logged cash in both USD and PKR, you'll see two separate balance figures, since
  there's no reliable exchange rate to convert them with. If a currency has any upcoming
  (not-yet-marked-done) plans from the Planning tab below, the balance card shows a note
  with the count and net amount right there, so you don't have to open Planning to see it.
- **Click a currency balance card** to open its Banking-style detail page. It has its own
  Summary, Transactions, Analytics, and Categories sections. Use the fixed top-bar currency
  selector to move between cash currencies, or **All** to expand every section.
- **Analytics tab**: a category-breakdown chart, an income-vs-expense-by-month chart, and a
  balance-over-time chart. If you've logged entries in more than one currency, a currency
  picker at the top switches which currency's charts you're looking at.
- **Planning tab**: a "what if I spend on this" scenario planner, meant as a guardrail
  against overspending. Add a **plan** (an expected future cash in/out that hasn't happened
  yet) and see a **Real balance** (from your actual entries) alongside a **Planned balance**
  (Real plus every plan you haven't marked done yet) — a realistic look at where you'd end up
  if everything you've planned actually happens. Two checkboxes at the top let you choose
  which of the two balances you want to see (both are on by default). Edit or delete a plan
  any time while it's still pending; **"Mark as done"** turns it into a real Ledger entry
  while keeping the plan itself around (now shown as "Done") as a record of what you'd
  planned — it doesn't disappear or get merged into the real entry.
- **Import tab**: import a CSV export of cash entries — pick which column is Date and which
  is Amount (a positive amount is cash in, negative is cash out; check "Flip sign" if your
  export does the opposite), optionally map a Category column too, pick the currency for the
  whole imported batch, preview the first 5 rows, then import. Imported entries show
  "Import (filename)" in the ledger's Source column so you can tell them apart from entries
  you typed in by hand.
- **Settings tab**: pick a default currency (only pre-fills new entries — never converts
  existing ones), plus the same export/import/clear-all data management as other modules.

On a QSE or PSX stock page, the fixed section bar provides **Summary**, **Trades**,
**Analytics**, and (for an open position) **Risk Analysis**. Analytics includes monthly
trading value, buy/sell share mix, shares held over time, and monthly shares traded. The
top-right selectors switch stock or exchange without returning to the portfolio first.

---

## 15. Personal Loans

Informal loans with another person — money you lent out, or money you owe — tracked in
**either direction** in one place. Pick **Personal Loans** from the category list.

- **Add a loan**: person/lender name, direction (lent out / I owe), currency, principal
  amount, date, optional note.
- **Net position summary** at the top shows, per currency, whether you're net owed money or
  net owe money across all your personal loans combined.
- **Click a loan to open it**: see principal, outstanding balance, edit the loan itself
  (person, direction, currency, principal, date, note), or delete it (this also deletes its
  logged repayments).
- **Payoff planner**, inside a loan's detail view: enter a planned monthly repayment amount
  and see how many months it would take to clear what's left, and roughly when. This is a
  live "what if" estimate — nothing is saved, and there's no interest involved (an informal
  loan just gets paid down at whatever rate you type in).
- **Log repayments** against a loan any time — date + amount — and edit or delete any
  repayment later. Outstanding = principal minus all repayments logged so far. The repayments
  list has a **Remaining** column showing the loan's running balance after each repayment, in
  true date order regardless of how you've sorted the table.
- No interest or repayment-schedule automation here by design — if a "personal loan"
  actually has a real repayment schedule, it belongs in EMI/Loans (§18 below) instead.
- **Analytics tab** (back on the main Personal Loans page, alongside the loan list): an
  outstanding-by-loan chart (green for money lent out, red for money you owe) and a
  repayments-by-month chart. A currency picker appears if you have loans in more than one
  currency.
- A repayment created from the **Transfers** page (§23) is linked to a Bank or Cash entry —
  deleting it there also removes the matching Bank/Cash record; see §23 for details.
- **Import repayments (CSV)**: inside a loan's detail view, below its repayments table, import
  a CSV of past repayments — map which column is Date and which is Amount, preview the first
  5 rows, then import. Amounts are always treated as positive (a repayment doesn't have a
  direction to flip). Imported repayments show "Import (filename)" in the Source column.
- **Export repayments (CSV)**: below the repayments table, optionally set a from/to date
  range and click **Export CSV** to download that loan's repayment history (with the same
  running Remaining balance shown on screen) as a spreadsheet file.

---

## 16. Banking

Bank account balances and transaction history, entered manually or imported from a CSV
statement. Pick **Banking** from the category list. No live bank connection (regulator
licensing is required for that, so it's manual entry or statement import only).

- **Accounts tab**: add one or more accounts (name, currency, opening balance). Each
  account has exactly one currency. Edit or delete any account (deleting an account also
  deletes its transactions). A "Total balance" summary at the top groups accounts by
  currency, and shows a note underneath if that currency has any upcoming (not-yet-marked-
  done) plans from the Planning tab. Click **Details** on any account for its current
  balance, upcoming plans, and 20 most recent transactions in one view, plus a "Download
  statement" section — pick an optional From/To date range and click **Export CSV** to
  download that account's transactions (with running balance) as a CSV file. The same
  Details view has an **Account details** section to optionally save an account number and
  the SMS sender ID/number your bank's alert texts arrive from — nothing reads these yet,
  they're saved for a possible future feature that imports transactions straight from those
  SMS alerts.
- **Transactions tab**: pick an account, then log transactions with a multi-row form (date,
  description, a signed amount — negative for spend/debit, positive for deposit/credit —
  and an optional free-form category with autocomplete over your own previous categories).
  The list shows a running balance and every entry is editable/deletable. A category
  breakdown card shows net spend/income per category.
- **Planning tab**: the same "what if I spend on this" scenario planner as Cash's (see §14)
  — pick an account, add a plan (expected date, description, a signed amount), and see a
  **Real** vs. **Planned** total balance for that account's currency, with the same two
  display checkboxes. "Mark as done" turns a plan into a real transaction on that account
  while keeping the plan around, now shown as "Done."
- **Import transactions**: open the target bank account, go to its Transactions section,
  and choose **Import transactions**. Browse or drop a supported CSV, TSV, TXT, XLSX/XLSM,
  HTML, JSON or selectable-text PDF file. Dates may be ISO or month-name forms such as
  01 Nov 2026. Map Date and Description, then choose either a signed Amount column or
  separate Debit and Credit columns. Debit imports negative and
  Credit positive; ambiguous rows with both columns non-zero are rejected. Review the
  scrollable preview and the fixed action footer before confirming.
  Choose **Import Unique Only** to add rows not matched one-to-one by posting date, signed
  amount and exact normalized narration, or **Import All Rows** to add every valid reviewed
  row. Both choices are additive; existing transactions are never overwritten. UBL-style
  PDF statements with separate Debit and Credit columns are supported: debits become
  negative amounts, credits become positive amounts, wrapped particulars are joined, and
  opening/running balances are excluded.
- **Analytics tab**: pick an account (each chart is scoped to it, not a currency, since a
  bank account's history is naturally one account's own data) — a balance-over-time chart, a
  category breakdown of your spend (income categories aren't mixed in, since a doughnut of
  credit and debit together wouldn't mean anything), and income vs. spend by month. Below the
  charts, a **budget** tool: set a monthly spend target per category (type an amount, press
  Enter to save) and see this month's actual spend against it — over-budget shows in red. A
  category you've spent in but haven't set a target for still shows up with its actual spend
  and a blank target, so nothing gets hidden just because you haven't budgeted for it yet.
- **Settings tab**: same account/cloud-sync status and export/import/clear data management
  as other modules.

### Credit cards

Credit cards live inside Banking but keep their own debt ledger and billing rules. The Banking
Summary includes current card debt and available credit by currency. Card tiles resemble an
issuer card and always show Outstanding, Used, Available, and Limit.
On a card detail page, Favorite remains visible on the card itself; its adjacent action menu
contains Edit, Close/Reopen, and Delete. The Summary groups the completed locked bill and the
currently open billing cycle into two Account-style cards rather than scattering their figures.

In a card's setup, enter the actual **Last billing date**, **Last minimum-payment date**, and
**Last full-payment due date** shown by the issuer. The app keeps their monthly schedule updated
internally, so you do not need to translate statement dates into raw day numbers. Once a cut-off
passes, that bill is locked: later purchases belong to the new open cycle and cannot inflate it.
Payments entered after cut-off and on or before the full-amount due date reduce the locked total
due and the markup base, and do not appear as active-cycle payments. A payment after that due
date belongs to the active cycle and does not rewrite the earlier bill. The
Current Statement section shows the locked bill, how much post-cutoff payment was applied, and
the separate open-cycle spending total.
Card details are available from the card's action menu in a popup, keeping the page focused on
the financial summary. Transactions support search, type/date filters, and pagination. Each row also shows the running **Consumed limit**, the card's **Allowed limit**, and the remaining **Available limit** after that transaction. These values are calculated from the complete chronological ledger (including opening debt), so filtering or changing the display sort does not reset the running balance. Use **Modify** for individual row actions or **Batch edit** to update, add, or remove multiple transactions in one validated save. The batch editor respects the current transaction filters; linked transactions and their source/card identity are protected. Plans show
Current balance and Expected final balance summary cards; Monthly history is grouped by month;
Analytics includes utilization and payment coverage alongside balance, spending, category, and
projection charts.

---

## 18. EMI / Loans

For a loan you're repaying on a fixed schedule — a mortgage, car financing, or similar. Pick
**EMI / Loans** from the category list. Distinct from Banking (which just tracks account
transactions) and Personal Loans (informal, no schedule).

- **Add a loan**: click the floating **+** button (bottom-right of the page) to open the
  add-loan popup — name, lender, currency, principal, tenure (months), installment start date
  (when the first installment is due, not necessarily when you took out the loan), and one
  of two repayment types:
  - **Interest rate (reducing balance)** — the standard EMI calculation: enter an annual
    interest rate.
  - **Fixed total to return (no-interest / Sharia)** — enter the total amount your lender
    says you'll pay back overall instead of a rate; the markup is spread evenly across the
    tenure with straight-line principal reduction, not compounding.
  - **Payment day of month (optional)**: which day of the month every installment is due on
    (e.g. 28), independent of the start date's own day. Leave blank to use the start date's
    day instead. A day that doesn't exist in a shorter month (like 31 in a 30-day month)
    automatically clamps to that month's actual last day.
- **Open a loan** to see its full amortization schedule (installment, interest/markup,
  principal, remaining balance, due date, and status) plus summary stats, grouped into three
  zones:
  - **Origination** — what was agreed at the start: total amount sanctioned, markup
    percentage (the real annual rate for interest-rate loans; an equivalent derived
    percentage for fixed-total loans, which have no rate at all), and net to return (the
    total cost — principal plus every future markup payment).
  - **Current status** — where things stand right now: net remaining (outstanding), net paid
    to date, and the current monthly EMI (can differ from the original if you've set a custom
    monthly payment or a per-month override).
  - **Timeline** — what's coming and what's already happened: next due date, expected
    completion date, and how many installments are paid vs. remaining.

  **"Net remaining (outstanding)" means something different depending on the loan type**: for
  an interest-rate loan it's the remaining principal only (future interest that hasn't
  accrued yet isn't counted — the same way a bank reports an outstanding balance); for a
  fixed-total (no-interest) loan it's the FULL remaining amount, including whatever markup is
  still owed, since that kind of loan has no real interest-accrual concept to separate out.
  Hover the label for a reminder of which applies.

  The Schedule table shows the next 12 installments by default; check **"Show the full
  schedule, start to end"** to see every installment from the loan's start to its final month
  instead.
- **Installment status**: each row in the Schedule table shows **Paid** (already past, based
  on elapsed time since the start date), **Planned** (an upcoming installment with a
  not-yet-done plan generated via **Link to bank**, below), or **Upcoming** (everything else
  still ahead).
- **Edit or delete** a loan any time; editing recalculates the whole schedule immediately.
- **Link to bank**: pick one of your Banking accounts and click **Link to bank** to generate
  a planned entry (in that account's Planning tab) for every installment you haven't paid
  yet, dated on this loan's own schedule. Once linked, the button becomes **Re-link /
  regenerate plans** — use it after editing the loan's terms, or to switch which account
  pays it; this replaces only this loan's own not-yet-done planned installments, leaving
  anything you've already marked done untouched.
- Outstanding balance and paid-so-far assume **on-schedule payment** based on elapsed time
  since the start date — there's no tracking of individually missed or late payments in
  this version.
- **Amortization schedule chart**: a stacked bar chart on the loan's page showing how much
  of each month's payment goes to principal vs. interest/markup — principal grows and
  interest shrinks over time for an interest-rate loan; both stay flat for a fixed-total
  loan (no compounding).
- **What if: extra payment**: enter a fixed extra amount you'd pay on top of the normal
  installment every month to see how much sooner the loan would clear and how much
  interest/markup you'd save. This is a live, unsaved estimate — nothing is recorded until
  you actually change your real payments.
- **Export full schedule (CSV)**: below the Schedule table, click **Export full schedule
  CSV** to download every remaining installment (not just the next 12 shown on screen) as a
  spreadsheet file, with each installment's due date.
- **Custom installments**: if your real loan isn't a flat amount every month — e.g. a
  property installment plan where you pay a bigger amount every 6th month — click the pencil
  icon next to any upcoming installment in the Schedule table to set a different amount (and,
  optionally, a different due date) for just that month. Every later month recalculates
  automatically from what you actually paid, and the loan's remaining balance/months-
  remaining/end-date all update to match. An overridden month shows an "(custom)" tag; click
  the X next to it to reset that month back to the regular calculated installment/date. If a
  bigger payment pays off the loan completely, the schedule simply stops there — you won't
  see extra $0 installments after payoff. Check the **"Link this to a Bank account or Cash"**
  box while setting an amount to also create a matching entry there at the same time (see §23
  below).
- **Big EMI every N months**: for a loan with an occasional bigger payment on a regular cycle
  — e.g. a property installment plan with a larger payment every 6 months — open this section
  (inside the Schedule card) instead of setting each big month by hand. Enter how often (every
  N months, default 6) and the amount, and choose whether that amount is the *whole* payment
  for that month or an *extra* amount stacked on top of the regular installment. Unlike the
  "What if: extra payment" planner below, this keeps the loan's original tenure rather than
  finishing it early — the **"Add unreconciled amount to last month"** checkbox (on by
  default) automatically tops up the final installment with whatever's still owed once every
  big payment is applied, so the loan still zeroes out exactly at its declared end date. Click
  **Generate** to apply it — this uses the same per-month custom-installment mechanism above,
  so every generated month can still be edited or reset individually afterward.
- **Custom monthly payment**: if you'd rather pay one fixed amount every month instead of
  the computed installment — e.g. a round number that's easier to remember, or lower than
  the "correct" EMI — set it in the **"Custom monthly payment"** field on the add-loan form
  or in Edit. Every month charges that fixed amount, except the very last one: since a
  round custom number usually doesn't divide the loan evenly, the final installment
  automatically "true's up" to whatever's actually still left owing (shown with a
  "(final payment)" tag) instead of repeating the custom amount and over- or under-paying.
  You can still set a per-month custom installment (above) on top of this for any specific
  month, including the final one — a manually-set month always wins over the automatic
  final payment.
- **Repayment log**: below the Schedule table, a list of every actual payment recorded
  against this loan (the same data the Schedule table's pencil icon edits, shown here as one
  reviewable list covering every month, not just the upcoming ones). Edit an amount or
  delete an entry directly here. This is also what a linked Bank/Cash transfer (§23 below)
  points to when you link a real payment to a specific installment.

---

## 20. Funds

Mutual fund unit holdings and performance. Pick **Funds** from the category list.
Structurally the closest of the new modules to QSE/PSX (buy/sell units at a NAV per unit is the same shape as buy/
sell shares at a price), so it shares the same underlying calculation engine.

- **Add a fund**: name, code, "invested via" platform, category (Equity/Debt/Hybrid/
  International/Other), currency, and optionally an initial investment (amount + NAV) to
  create the first transaction right away.
- **Fund list**: units held, current value, net profit (amount and %), and **XIRR** — a
  return measure that accounts for *when* each investment happened, not just the total, so
  it's more accurate than a flat percentage when you've invested at different times.
- **Open a fund** to see full stats (units, average NAV cost, invested, current value, net
  profit, XIRR), update its current NAV (like a stock's market price), and log or edit/
  delete Invest/Withdraw transactions (units + NAV per unit).
- Edit or delete the fund itself any time (deleting also removes its transactions).
- **Export statement (CSV)**: below the Transactions table, optionally set a from/to date
  range and click **Export CSV** to download that fund's buy/sell history as a spreadsheet
  file.
- **Analytics tab**: pick a fund (and a currency, if you hold funds in more than one) to see
  its NAV over time, and a "Contribution vs. value" chart comparing what you've put in against
  what the position is actually worth at each point — useful for spotting when a fund
  genuinely pulled ahead of (or fell behind) your own money. There's also an "Allocation by
  category" chart showing how your total holdings split across fund categories. If you've
  never manually updated a fund's NAV, its NAV-over-time chart stays empty until you do — but
  the Contribution vs. value chart still works, using the price from your buy/sell
  transactions themselves.
- **Cash ledger tab**: one uninvested cash account per currency. It combines deposits,
  withdrawals, valid BUY/SELL cash movements, and the running balance. A deposit increases
  cash; BUY moves cash into NAV-valued units; SELL returns proceeds to cash; a withdrawal
  reduces cash. Transfer fees are applied once. The currency balances are never blended.
- **Transfers tab**: cash moved into or out of your Funds cash account, separate from buying/
  selling fund units — e.g. topping up before a purchase, or withdrawing after a redemption.
  Log a deposit/withdrawal here, edit or delete one later, or check the linking checkbox to
  create a matching entry in Bank/Cash at the same time (see §23 below). Each new transfer
  stores its currency. Older transfers that predate currency storage are kept under the
  one-time snapshot of the Funds default currency; the Cash ledger warns you about these.
  Edit a legacy transfer to assign its actual currency if it was different.
- **Summary** distinguishes invested cost basis, current holdings value, cash on hand, and
  total Funds value. Net Worth adds Funds cash to holdings once, and its Filters popup has
  an independent **Funds cash** inclusion switch. Individual fund inclusion switches affect
  holdings; they do not rewrite the portfolio-level cash ledger.
- **Import tab**: two different ways to load fund data, picked via the chip toggle at the top.
  - **Daily history (XLSX)** — recommended if you track each fund's balance day by day (a
    workbook with one sheet per fund, a row per update: Date / PrvBlc / NewBlc / Profit-Loss).
    This is the richer option: it reconstructs your fund's real buy/sell/NAV path — separating
    actual deposits and withdrawals from organic growth — so average monthly and annual P&L
    are computed from your real update history, not guessed from a single ending number, and
    holidays/off-days (where nothing was updated) correctly contribute nothing rather than
    being smoothed over. Choose the .xlsx file; each recognized sheet gets its own preview card
    showing the date range, detected deposits/withdrawals, reconstructed value vs. any matching
    balance found on a Summary-style sheet in the same file, and average monthly/annual P&L.
    Pick whether each sheet becomes a **new fund** (editable name/code/platform) or is matched
    to a fund you **already have** — matching to an existing fund **replaces that fund's
    transactions entirely** with the reconstructed history, which is the point (it stops
    discarding your day-by-day data), but it is genuinely destructive to whatever was there
    before, so a clear warning shows the exact number of transactions being replaced, and the
    final Import click asks you to confirm before doing anything. When a sheet's ending balance
    doesn't uniquely match one fund (e.g. two of your funds both closed at zero), the app
    won't guess — it defaults to "create new fund" and lets you manually pick the right
    existing one from the list instead.
  - **Snapshot (CSV)** — for a spreadsheet that only tracks each fund's Total Invested /
    Withdrawn / Current Balance (no day-by-day history), a common lighter-weight way to track
    mutual funds. Choose the CSV file, set a single "as-of" date, currency, and default
    category for any brand-new funds it introduces, then review the preview table before
    importing — platform/code/name are editable right there, so a typo or a misfiled row in
    your source file can be fixed without re-exporting it. Since a snapshot has no real
    per-trade dates, this reconstructs one buy (and, if you've withdrawn from it, one sell) per
    fund dated on your chosen as-of date, at whatever price reproduces your reported balances —
    it's an approximation of your real history, not a replay of it. If the same fund code
    appears more than once in the file, each row still becomes its own entry (useful if they're
    genuinely two separate positions) with a warning shown so you can catch a real duplicate
    before importing. Re-importing into a fund that already has transactions adds another
    entry rather than replacing anything — if you have the fuller daily-history file for a
    fund, prefer the Daily History import instead, which replaces cleanly.

---

## 21. Rentals

Rental property income and expenses. Pick **Rentals** from the category list. Not
discrete buy/sell trades like the other modules — recurring rent received and costs (maintenance, property
tax, management fees) against one or more properties.

- **Properties tab**: add a property (name, currency, optional purchase price for future
  reference). Edit or delete any property (deleting also removes its income/expense
  entries). A net-income summary at the top groups properties by currency.
- **Details**: click **Details** on any property to record lease and tenant info (monthly
  rent, the day of the month rent is due, lease start/end dates, whether utilities are
  included, tenant name/contact) and security deposit info (amount, type — cash, cheque,
  bank transfer, other — date, and whether it's been returned). Fill in monthly rent, a
  cycle day, and a lease start date, then click **Generate projected rent** to create a
  projected income plan for every upcoming rent cycle (through the lease end date, or 12
  months ahead for an open-ended lease) — each shows in the same view with **Mark done**
  (logs it to the Income & expenses tab as a real entry) or **Remove**. Click **Generate
  projected rent** again any time (after editing lease terms, say) to regenerate — this
  replaces only this property's own not-yet-done projected plans, leaving anything already
  marked done untouched. Only rent income is auto-planned, not expenses (those are too
  irregular to project reliably) — log expenses manually in the Income & expenses tab.
- **Rent collection (in the same Details view)**: a simpler, separate way to stay on top of
  collecting rent, for when you don't want to project a whole lease's worth of cycles up
  front. Pick a **Collection cycle** (daily, weekly, monthly, or annual) and set a **Last
  collection date** — a "Rent collection" card then shows the next due date and amount
  (pre-filled from your monthly rent, editable), which you approve with **Approve & log**.
  Nothing is ever created automatically — you always get to adjust the date or the amount
  before it's logged. If a tenant only pays part of what's due, just enter the lower amount
  you actually received; the shortfall carries forward and is added on top of the next
  proposal automatically, so you don't lose track of what's still owed.
- **Income & expenses tab**: pick a property, then log rent income or an expense (with a
  free-form, autocompleted category for expenses — "Maintenance", "Property tax", etc.).
  See a category breakdown and a monthly income/expense/net rollup table, plus the full
  entry list with edit/delete. Below that list, optionally set a from/to date range and
  click **Export CSV** to download that property's income/expense history as a spreadsheet
  file.
- No property valuation tracking or mortgage/loan tracking in this version — a property's
  mortgage, if you have one, belongs in EMI/Loans (§18) instead.
- **Analytics tab**: pick a currency (if you hold properties in more than one) to see a
  "Net income by property" chart comparing all your properties side by side — profitable
  ones in green, properties running at a loss in red. Pick a property to see its category
  breakdown (how much of its income/expense came from where) and its monthly income vs.
  expense trend as charts, alongside the same tables already available in the Income &
  expenses tab.
- **Import tab**: import a CSV of income/expense entries for one selected property — map
  Date/Amount/an optional Category column; a positive amount is rent income, negative is an
  expense (check "Flip sign" if your export does the opposite). Imported entries show
  "Import (filename)" in the entry list's Source column.
- **Settings tab**: same account/cloud-sync status and export/import/clear data management
  as other modules.

This completes the six modules originally planned in `MODULES_PLAN.md` — Cash, Personal
Loans, Banking, EMI/Loans, Funds, and Rentals are all built alongside the original QSE/PSX
stock exchange modules. Subscriptions (§22 below) was added afterward as a seventh module.

---

## 22. Subscriptions

Recurring payments — streaming, gym memberships, software, anything you're billed for on a
schedule. Pick **Subscriptions** from the category list.

- **Add a subscription**: name, amount, currency, billing cycle (Monthly/Yearly/Weekly, or
  Custom with your own number of days), start date, and an optional free-form category.
- **Subscription list**: shows each one's raw amount and cycle, its **monthly-equivalent**
  cost (so a $120/year subscription and a $10/month one are directly comparable), category,
  next renewal date, and whether it's active or cancelled.
- **Open a subscription** to edit any field, see its monthly/yearly equivalent cost and next
  renewal date, and a 12-month preview of upcoming renewal dates.
- **Cancel** (instead of delete) keeps the subscription's history visible with a "Cancelled"
  status and the date it was cancelled — use **Reactivate** to undo, or **Delete** if you
  want it gone entirely.
- **Link to a paying account**: pick whichever Bank account or Cash actually pays this
  subscription, then click **Generate renewal plans** to create a planned (not-yet-done)
  entry for every renewal in the next 12 months in that account's Planning tab — same
  pattern as EMI/Loans' "Link to bank." Re-linking (to a different account, or after editing
  the amount/cycle) replaces only the not-yet-done plans; anything already marked done is
  left alone.
- **Analytics tab**: total monthly recurring spend by currency, upcoming renewals in the
  next 30 days, spend by category, and spend by paying account.

---

## 23. Transfers (linking money between modules)

Use the full-screen control for more room when entering transfers. Related fields stay grouped, and the groups wrap onto the next line as the popup narrows. The inward-arrow control exits full screen.

Normally, moving money between two modules — say, withdrawing cash from your bank account —
means entering it twice: a withdrawal in Banking and a cash-in entry in Cash. Do that and the
two records have no idea they're related; edit or delete one later and the other silently
goes stale. **Transfers** fixes that for the most common moves by creating **one linked
transfer** that writes a real record on both sides at once, and keeps them in sync afterward.

There's no separate Transfers page to navigate to — click the floating **+**/menu button in
the bottom-right corner and pick **Transfers** from the panel that fans out. This button (and
the Transfers action inside it) is available on Cash, Banking, Personal Loans, EMI/Loans,
Rentals, Funds, and QSE/PSX's Trade Transactions page — open it from whichever module you're
adding the record to, and it opens the same popup either way.

**Supported so far**: Cash ↔ Banking (including moving money between two of your own bank
accounts), Banking ↔ your QSE or PSX cash balance (a deposit or withdrawal), Banking/Cash ↔ a
specific Rentals property (rent received, or an expense paid), Banking/Cash ↔ a specific
Personal Loan (a repayment logged against that loan), Banking/Cash ↔ Funds (a deposit into or
withdrawal from Funds' cash balance), and Banking/Cash ↔ a specific EMI/Loans loan (a payment
logged against that loan's next installment). Other pairings (e.g. Cash directly to a stock
exchange) aren't wired up yet — the popup tells you if a pairing isn't supported instead of
silently doing something wrong.

- **Create a link**: pick which side you're on, an amount, a direction (Deposit/Withdrawal,
  Cash in/out, etc. — whichever wording matches that module), a date, and check **"Link to
  another finance (a transfer between two accounts)"**. A second picker appears for the
  **other** side (for Banking, also pick which account; for Rentals, which property; for
  Personal Loans or EMI/Loans, which loan) — fill it in and save. This writes a matching entry
  to both modules' own ledgers at once — you'll see it appear in Cash's ledger, Banking's
  transaction list, a property's income/expenses, a loan's repayment list (Personal Loans' or
  EMI/Loans' — see its Repayment log, §18), or Funds' own transaction history, exactly like
  anything else you'd entered by hand there. It also remembers which account/loan/property you
  last linked to from that same module, so it's usually already picked for you next time. A
  Personal Loans or EMI/Loans repayment created this way is always a positive amount against
  the chosen loan, regardless of which side of the link it's on — for EMI/Loans specifically,
  it always applies to whichever installment is next due (not yet covered by an actual
  payment), matching your loan's own schedule automatically rather than asking you to pick a
  month.
- **Different currencies**: if the two sides use different currencies, an "Amount" field for
  the other side appears automatically — pre-filled from a cached exchange rate when one's
  available (editable), or left blank for you to fill in yourself (from your bank's rate, a
  cash exchange receipt, etc.) when there's no cached rate for that pair. An optional "Rate
  source" note lets you record where the rate came from, for your own future reference.
- **Finding the other side**: a linked record shows a "🔗 [module] → [module]" tag naming
  both sides — click it to jump straight to the other side's own record.
- **Deleting a linked record** (from either side, in its own native module) always cascades —
  it removes **both** sides' records together, so you never end up with one half of a
  transfer left dangling.
- **Editing a linked record's amount/date/etc.** only ever changes that one side — there's no
  single "edit both sides" action. The app warns you before saving an edit to a linked record,
  so you know the other side won't update to match; if you need both sides to change together,
  delete the link (from either side) and create a fresh one instead.

---

## 24. Dashboard

The app opens on **Dashboard**, also the first sidebar entry: a single page summarizing
everything recorded across modules. Stock Exchanges keeps its own QSE dashboard at `/qse`.
Overall summaries come first, followed immediately by **Per currency summary**, then
**Plans** and **Analytics**. Existing `/net-worth` bookmarks continue to work.
Each currency you use gets its own collapsible section (click
its header to expand/collapse, or use the responsive grid to see 2-3 side by side on a wide
screen) showing your real, unconverted **Assets**, **Liabilities**, and **Net** total in that
currency — plus a "By module" breakdown of exactly which modules contributed to it. Cash and
Banking balances, your QSE/PSX portfolio value plus cash, Funds' current market value, and
Personal Loans' net position all count as assets (or a liability, if you owe more than you're
owed); EMI/Loans' outstanding balance always counts as a liability. **Rental income is shown
separately below, not included in the total** — property values aren't tracked in this app,
and the rent you've collected already landed in whichever Cash/Bank account you deposited it
to, so adding it again here would count it twice.

- **Overall summary**: separate cards show converted totals for your enabled and held
  currencies. Every section with a known exchange rate contributes to each total, alongside **Total
  debts**, **Today's net flow**, **This month's net flow** (money moved in/out of Cash and
  Banking), and **This month's change** (your real net worth right now vs. the end of last
  month, across every module — a stock's price moving or an EMI loan being paid down counts
  here even though it's never "flow") — all converted sums alongside the real per-currency
  figures, never a replacement for them.
- **Click any number to see what's behind it.** Every stat card and every "Today"/"This
  month"/"Δ vs. last month" chip throughout this page opens a small pop-up: the summary cards
  and the per-currency Assets/Liabilities/Net cards show a per-currency breakdown; a Today/This
  month chip lists the real Cash entries and Bank transactions that make up that figure; a Δ
  chip shows a module-by-module table of what changed since last month. Each pop-up also
  explains in plain words what the number does and doesn't include.
- **Page filters**: use **Filters** in the top bar to show or hide Per currency summary,
  Plans, and Analytics, and choose which sources contribute to the dashboard. These view
  choices stay in the page URL. **Reset** restores the default view. The same popup contains
  **Include in Net Worth** preferences; these saved account choices require sign-in and
  are not cleared by Reset.
- **Exchange rates popup**: open the **Exchange rates** floating button. Rates come from a free exchange-rate service, refreshed
  automatically at most once a day (never on every page load) and cached — click **Refresh
  rates** to force an update. If the automatic fetch ever fails (no internet, the service
  being unreachable), or a currency you use simply isn't covered, set a rate yourself between
  **any two of your own currencies** (not just against USD) — the page works exactly the same
  either way, and it never blocks you from seeing your real per-currency totals even with no
  rate at all (only the converted grand-total/debt/flow figures depend on having a rate). A
  read-only table below shows every known rate between the currencies you actually hold.
- **Capital split by currency chart**: each currency's net worth converted to your preferred
  currency, shown as a doughnut for an at-a-glance comparison — a currency with negative net
  worth doesn't get a slice (a doughnut can't show a negative value meaningfully) but is still
  fully visible in its own card above.
- **Assets vs. liabilities by currency chart**: a bar chart comparing your total assets
  against your total liabilities within each currency you hold, side by side — unlike the
  doughnut above, this one does show a currency whose liabilities outweigh its assets.
- **Breakdown by module chart**: for whichever currency you're most exposed in, a bar chart
  of the same per-module figures the small colored "By module" cards above already show.
- **Monthly summary**: below the charts, a per-currency section (one grid entry per currency
  you hold) with a combined bar/line chart — assets and liabilities as stacked bars, net worth
  as an overlaid line — plus a scrollable table of Income/Expense/Net/Net worth by month.
  **◀ Earlier** / **Today** / **Later ▶** slide a shared 6-month window (3 past, current, 2
  future) backwards or forwards; it won't scroll further back than your own earliest recorded
  activity. Past months are computed for real from your actual history (no saved snapshot
  needed); future months are a projection from today's real figures plus your Planning-tab
  plans and EMI/Loans' own repayment schedules — a forecast, not a guarantee.
- **Save snapshot**: click **Save snapshot** any time to log today's net worth (in every
  currency you hold) — clicking it again later the same day updates that day's entry instead
  of creating a duplicate. This also happens automatically once a day in the background while
  you're signed in, so you don't have to remember to click it. A saved snapshot is a frozen
  record of that day — editing old transactions later never
  rewrites a past snapshot's number, only your live current totals above change.

---

## 25. A note on accuracy

Every number in this app is an **estimate** computed from settings you configure — it is
not a substitute for your actual broker/exchange statement, and it is not financial advice.
See **Disclaimer & Privacy** (linked at the bottom of the sidebar) for the full legal text.
If a number here ever disagrees with your official statement, trust the statement.
# Shared finance page sections

Cash: select a date range and other ledger filters, then choose **Batch edit** beside the currency ledger. Rentals: choose a property and date period, then **Batch edit** above its income/expense entries. Use positive amounts and the direction checkbox (Cash in or Rent income). Formula amounts such as `=5*986.5` work in either editor. Save applies the whole validated batch; discard leaves the ledger unchanged. Linked transfers use the existing single-record editing flow.

EMI, Funds, brokers, and Subscriptions now use the same section navigation and fullscreen cards as Banking. Funds and Brokers are peer sections rather than one being nested under the other. Cash and Rentals have separate Summary sections. Primary sections (including Summary and frequently used entity sections) start expanded by default; users can still collapse them. Use the section chips to jump to details, plans, activity, or analytics where available.

Standardized table cards show only actions that have a real handler for that table. Long tables use shared pagination (25 rows by default, with 50 or 100 available). Filtering and sorting happen before pagination, while exports and financial calculations continue to use the complete filtered dataset rather than only the visible page. Summary views use the same light-border inline subsection layout as Portfolio Item, with groups tailored to each entity.


### Row details and navigation
Click a plain table cell to view the complete record. Ticker links and cells with their own actions open their destination directly. Supporting metrics use consistent compact cards in ticker pages, portfolios, and detail popups. New pages and newly opened sections show a subtle loading mask until their content is ready, then fade it away. The mask does not move or stretch the content. Reduced-motion preferences disable the shimmer and fade. Changing section selections preserves other sections' open/closed state.

The All tickers section on QSE Market Prices starts collapsed. PSX Market Prices groups
tickers by sector, with every sector closed initially. Favourites stay open initially;
use a ticker's star to keep it there. Signed-in favourites sync across devices, and
signed-out favourites remain in the current browser. Search and the portfolio/all-tickers
filter narrow sector cards. Symbols without sector membership appear under Unclassified.

PSX Market Prices labels provider rows as **Snapshot · psxdata** and shows when the
snapshot was checked in Pakistan time. This timestamp is not the time of the last trade.
If fresh prices are unavailable, the last cached snapshot remains visible with a warning;
manually saved and trade-derived prices remain available as fallback.

Expand the supporting sections for quotes, historical daily open/high/low/close prices
and volume, company disclosures, indices and their constituents, sector summaries,
the market screener, debt instruments, eligible scrips and service status. The selected
ticker and date range control ticker history; the index selection is retained in the URL.
These tables show 50 records at a time. Company disclosures contain published documents;
they are not a financial-ratio dataset.

Data comes from a shared scheduled cache. If a requested dataset has not been cached,
sign in to request it; it becomes available after a scheduled refresh, usually within
15 minutes. Open sections check again automatically. **Market data sync** shows reference
status and provides a refresh request action. A request confirmation means the refresh
was queued; the saved timestamp changes only after the service writes fresh data.

Loading masks use small rounded stat placeholders and large 600px section cards containing smaller stat cards and a content panel with a few lines across the loading area. Opening a different page starts at the top, including when using browser Back or Forward; section and filter changes on the same page retain your scroll position.


## Mutual Funds — editing transactions and balance history

- Invest and Withdraw remain separate transaction actions. Editing an Invest/Withdraw row lets you edit Amount; units are recalculated from the row's NAV. Editing the units or NAV retains the same transaction model.
- Balance History shows the effective valuation date. When a historical date is changed, the history and latest NAV are ordered by that date; the original timestamp is retained only as audit/intraday metadata and as a same-day tie-breaker.
- Profit/Loss is derived performance, not a separate transaction row. The Funds cash ledger now reconciles transfer cash with BUY/SELL movements per currency; see §20 above.


## Import Al Habib records and open the trading tools

Select Al Habib on the PSX Dashboard. Use **Import AHL order history** to review executed fills or **Import AHL account statement (cash)** to reconcile deposits and withdrawals. Use **Review full AHL statement in Trade Journal** to inspect settlements, charges and order-to-ledger differences.

Open **Trade Journal** from Stocks under either exchange. Open **PSX Profiler** under PSX for the Al Habib break-even calculator, stock profiles and return comparisons. See the [trading tools guide and original app links](docs/trading-tools.md).

## Stock broker profiles

QSE and PSX portfolios are separated by broker profile. Each broker owns its own trades, cash transfers, adjustments, dividends, trade plans, settings and derived P/L. Select the broker profile before adding activity. A cash transfer linked to QSE or PSX must target the specific broker profile; its own currency and deposit-fee settings are used, not the parent exchange defaults. Market prices, price history and watchlists remain shared for the exchange. Archived profiles remain available as read-only history; deactivated profiles are hidden from normal activity and cannot be selected for new activity. Legacy PSX records are assigned to the default JS Zindigi/JS Zindagi profile during the versioned migration. Review your backup/export after migration before relying on the new profile separation.


## Planning currency totals (PR #51)

The Monthly Budget Plan keeps each currency separate in both Budget by category and Module plan details. The same category in QAR and PKR appears as two rows; amounts are not converted or added across currencies. Category and direction filters also apply to the monthly budget totals. Editing or relinking a payment checks whether it changed since you opened the editor. Reopen the editor if it reports a change.

Auto-pay and its pending-payment/settlement controls are not available in this checkpoint.

### Financial calculation clarification (2026-11-04)

Net worth is valued from native actual ledgers through one calculation engine. Pending entries and future-dated actuals do not count as cleared balances at today's cutoff. Historical stock values include dividends recorded by that date; unfilled BUY prices do not replace an executed holding's fallback price. Personal-loan assets and debts appear separately before calculating net worth.

A period change can show unavailable when exchange rates or dated opening-balance evidence are missing. This avoids reporting an unknown opening as new wealth. Current opening balances are still shown. Month-end recurring plans clamp to the last real day of a short month and return to their original billing day afterwards (January 31, February 28, March 31). Existing fulfilled snapshots remain intact.

### Dashboard reporting consistency (2026-11-05)

Insights and monthly/category drilldowns exclude pending activity just like their displayed totals. The capital-split chart reflects the selected period-end date; current net worth remains live. Planning forecasts include recurring plans throughout the chosen 30/90/365-day horizon and stop at the exact displayed end date. A planned currency can appear even when it has no current balance. Dashboard inclusion controls now include native credit cards.

### Recent source records (2026-11-05)

Recent Transactions retains archived broker history, includes transfer fees in withdrawal outflows, and shows an EMI payment plus its separately recorded fine as the amount paid. Trade rows show recorded trade value before trading fees. This is a lifetime list of native source records; linked records can appear on both sides and must not be summed as a combined cash-flow report.

### Banking balances and reports (2026-11-05)

Bank, account-directory and account-detail balances now share a current cutoff. Future-dated records remain visible in the table and are labeled; they do not enter current actual balances/cleared flow. Account charts retain the real native closing balance when category/source filters hide unrelated flow rows. Bank-specific card summaries show that bank's cards, historical debt respects the selected end date, and available credit is summed independently per card. Closed records retain their balances.

## Current delivery scope (2026-11-05)

See [the detailed delivery checklist](docs/DELIVERY_CHECKLIST.md) for completed implementation, pending work, planned dependencies, dashboard/app UI acceptance and validation evidence. General app categories coexist with custom categories; existing personal labels keep their IDs, and older name-only records retain compatibility mappings. The app-wide engine migration and dashboard/UI acceptance are not complete.

## Full cloud backup and reviewed restore

On **App Data**, use **Export full cloud backup** after your edits finish syncing. It downloads one account snapshot containing the native financial workbooks and payment execution history together. **Export device recovery data** creates a separate archive of current in-memory workbooks and legacy browser snapshots/preferences for owner review. The current web app does not save financial edits offline; this archive is not a cloud backup and cannot be restored automatically. It does not contain cloud payment execution history.

Choose a JSON file to restore, then review the signed-in target account and modules shown in the confirmation. A backup containing execution history must include every module. An older workbook-only backup can still be restored when it would not overwrite existing payment execution history; otherwise use a full cloud backup. QSE’s raw cloud `workbook` key is also recognized.

Restore applies the selected workbooks and included history in one acknowledged cloud operation, then refreshes the restored workbooks. Unsynced drafts in unrelated modules are retained. If another device changes the selected data or history during review, restore stops and asks for a fresh review. Failed writes do not replace local workbooks. Appearance, login and unrelated account data are preserved.

## Removing all financial app data

On App Data, export a full backup first. Finish editing on other devices, then type DELETE ALL DATA in the removal section and choose Remove all app data. Review the signed-in account and confirm. This clears all financial modules, accounts, transactions, plans, transfers, custom categories and history from that account and this device, restoring app defaults. Your login account, appearance preferences and shared market data remain. The action cannot be undone from the app; restoring requires a backup. If cloud removal fails, an error is shown.

The App Data topbar includes a Remove all app data section shortcut. Select it to reveal the warning and confirmation field. New custom categories require sign-in; use the existing category when its name is already listed.

Legacy Funds workbooks without an explicit cash-inclusion setting contribute holdings value to the dashboard. The dashboard explains this and leaves Funds cash disabled until you reconcile deposits and withdrawals and explicitly enable it in Dashboard filters. No missing funding is invented. Dashboard exchange totals include every included broker account, independently of the selected trading-screen broker.

Appearance retains the existing Comfortable, Compact and Console density modes. Their spacing follows the saved reference examples; no new mode is added. Dismiss an informational alert with its × button. Dashboard Plans lets you select a calendar month and compare 1, 3, 6 or 12 months; its currency-specific charts and tables distinguish cleared actual, pending and remaining planned activity. The selected month is retained in the URL.

Analytics shows monthly stat widgets with dated balances and explicitly labelled activity totals. Each native-currency overview includes a current balance-by-module chart. Change indicators use arrows; missing baselines remain unavailable. These balance charts are distinct from income/spending reports.

Money in/out shows the selected date range and currently covers Cash, Bank and Rentals. Select cleared actual, pending or remaining plans, then break down by category, module, account/source or plan group. Each currency has its own inflow/outflow chart and table. Select a group row and open its contributing-record view for details. Unallocated means no explicit plan link is stored; account movements are not automatically classified as earned income or consumption.

Upcoming shows one reminder when a bank plan explicitly represents the same loan installment on the same due date, in the same currency and full amount. Partial or unlinked plans remain distinct. This display deduplication never marks a payment settled or rewrites the loan schedule.

Analytics monthly inflow/outflow widgets and tables show cleared actual activity only, through today and within the selected dates. Pending records and remaining plans are separate in Plans and Money in/out. Net worth snapshot means completed month-end for historical months or today for the current month.


### Dashboard movement coverage — 2026-11-06
Money in/out now includes cards, recorded loan repayments, Funds and all exchange brokers as well as Cash/Bank/Rentals. Choose Movement kind to separate income/spending, financing, investments, unclassified movement and internal transfer legs. Combined movement excludes internal transfers. Explicit rental/loan links count their domain record once. Unknown account movement is not silently classified as earnings; contracts and renewal schedules are not actual payments. Actual, pending and remaining plans stay separate. Older Analytics/Plans/headline flow views retain their stated Cash/Bank/Rentals coverage until their migration is complete.

Money in/out includes monthly widgets, a local trend chart and matching monthly table for the same activity/kind filters and exact selected dates. Outflow is shown as an amount paid in monthly widgets/table. Empty months remain visible; pending/planned do not become actuals.

Manual Cash, Bank and card plan completion now preserves an explicit plan/occurrence/group link on its actual ledger record. New actuals appear under their named plan in Money in/out; historical records without provenance remain Unallocated. Completed recurrence snapshots and the original monthly anchor are preserved. This is user-triggered Mark as done, not automatic payment execution.

Rental plan completion preserves its explicit plan/group link on the property record and linked Cash/Bank record. Reporting counts that rental event once, including the plan allocation. The service checks sign-in, reviewed-plan changes, active source and currency before writing. No automatic settlement or inferred historical allocation.

Dashboard actual movement totals now cover the same included sources in the headline, currency details, Analytics, monthly widgets and Money in/out. They include financing and investment movements; use Movement kind for a narrower breakdown. Movement is not earned income or investment growth. Pending/planned amounts stay separate from cleared actuals.

### Currency budgets in Planning
Use Currency budgets to add a native-currency monthly limit, optional categories and a named plan. Choose reset, positive-surplus carry or full-balance carry. Modify exposes Month limit for an override to just one month, and definition editing for scope/start/end changes. The monthly table and chart show the same cleared records. Select a record to review/allocate it; split portions across budgets, or explicitly identify a positive receipt as a refund. Empty splits restore automatic matching. Unknown or multiply-matching records remain unallocated. Native transactions are not changed by allocation. Budget balances include earlier days of their calendar months through the selected end date and all native sources, independently of Net Worth inclusion. Pending/planned values do not become cleared usage. Pending and planned outflows reserve funds when one budget matches their native currency, calendar month, and scope. Compare cleared remaining with the amount after reservations. Open a month for the contributing records. Reservations do not change rollover.


### EMI balances, booking and schedule changes

Loan editing separates booking/agreement date, advance/booking amount, first installment date and months between installments. Choose total price before booking to subtract the advance once, or financed principal when the entered amount already excludes it. Booking metadata does not create a real Cash/Bank transaction. Fixed-total installment repayment totals exclude booking; existing historical booking records need explicit review before reclassifying them.

Saving refreshes open linked installments while preserving completed history. Bigger-installment generation changes plans only; it does not record repayments. Recorded-balance tracking requires complete fixed-total repayment history and excludes future-dated records and fines. Schedule estimates assume on-time payment and are labelled; interest-loan balances remain estimates. Existing future-dated or inconsistent records stay visible for review.

### Restore an installment receipt archive

Open a loan’s **Contract & payments** section and choose **Receipt archive**. Select and review a saved snapshot, including the archived obligations and receipt amounts. Check the review box and type the loan’s current name to restore. The current ledger is kept in a new archive entry. Resolve linked receipts and budget allocations through their existing workflows before restoring.

### Review trades from The Group statements

From **QSE → Transactions → Trade list**, choose **Import The Group statement**. Verify the broker shown in the review. Compare existing and statement values on matched rows, and use the filter to find new trades or items that need manual review. Select individual trades, all new trades, or statement values for all matches. Unchecked matches retain their existing values. Click **Import selected trades** to apply the selection.

### Reverse an installment receipt

In **Contract & payments**, choose **Reverse payment** on an unlinked receipt. Enter the date and amount actually reversed by the lender. The app keeps the original receipt and records a separate reversal that reopens the loan balance from that date. The reversal covers the installment only. Linked receipts require coordinated corrections in their funding ledger.

### Export currency budget reports

Open the **Currency budgets** card menu in Planning and choose **Export monthly balances** or **Export allocation details**. The CSV uses the selected calendar months and the report's cleared-record cutoff. Each row includes its native currency.

### Quick import from The Group

Choose **Import QSE trades** on the main Dashboard or the QSE Dashboard. Open a statement, confirm the broker shown in the popup, and review the existing and statement values. Select individual trades or use the bulk selection controls, then choose **Import selected trades**.

### Import budget definitions

From **Currency budgets** choose **Import budget definitions** and use the column order shown in the popup. Each row needs a unique ID, a native currency, a monthly limit, a start month, and a rollover policy. Review the list and select **Import reviewed budgets** to add the batch.

### Compare movement with the previous calendar month

In **Money in/out**, select **Cleared actual** and open **Compare with**. Use **Previous calendar month** for a range starting on the first day of one month. Completed months compare in full. A month-to-date range compares through the same day of the previous month, or through its last day if it was shorter.

Use **Batch edit monthly limits** in the **Currency budgets** menu to edit limits for the report's displayed months. Saving the batch creates month-specific overrides and retains each budget's default limit and currency.

Use **Batch edit budget definitions** to update names, default limits, and rollover policies together. Changes to default limits or rollover recalculate results throughout each budget period. Monthly overrides, native currency, categories, plan scope, and allocations are preserved.


### Repairing a missed transfer link

Open Edit on an existing QSE, PSX or Funds cash transfer, or a personal-loan payment, and enable Link to another finance. Choose the other finance. For Bank and Cash, Other finance record can select an existing unlinked counterpart or create a new one. Saving retains the original record ID and import metadata. Existing counterparts keep their original posting dates and values.

Linked rows in a finance batch editor offer Edit linked transfer. Save the coordinated popup to refresh that row. Other unsaved batch edits stay in the grid.

Credit-card transactions and transfers use the shared Transfers form. Card transaction type includes purchases, payments, fees, markup and cash advances. Related form fields stay grouped and wrap into adjacent groups as the popup grows. Exit full screen uses inward-facing corners.

### Browse and manage categories

Open **Organize → Categories** and select a category to see its transactions from your synced workbooks. The currency-separated tables show each native amount and transaction type. Amounts retain the original ledger signs; a missing amount is shown as a dash. Select a transaction to open its native account view. Custom categories can be added, renamed, or deleted after your category workbook syncs. App categories are shared reference categories.


### Review suggested links

Use **Suggested links** or **Scan now** in the global toolbar, or open **Organize → Suggested links**. The app scans after synced native ledgers change while it is open. Enable **Open a popup for new suggestions** if desired; the full inbox remains available with popups disabled.

Review the original records, dates, currency, amounts and reasons before choosing **Accept** or **Reject**. Competing candidates remain pending until reviewed. Subscription approval marks the existing payment against its renewal without creating another payment. Transfer approval joins two existing records and preserves their original values and posting dates. Changed or already-linked records require a fresh scan. Rejections and popup preferences are saved per signed-in account on the current device.

The scanner covers subscription payments from Bank, Cash and card charges, plus supported transfers between Bank, Cash, card repayments and QSE, PSX or Funds cash ledgers. Transfer suggestions require the same currency and amount within three days, plus matching keywords, account/broker names, identifiers or category. Cross-currency and unmatched-fee transfers can still be linked manually after review; the scanner does not guess conversion rates or fees.

For a phone recharge every 28 days, create a Subscription with a **Custom** billing cycle and **28** days. Include a recognizable name or masked identifier, such as `SIM [5678]`, so payment descriptions can be matched to renewal occurrences.


## Data Management

Open **Organize → Data Management** and choose **Import**, **Export** or **Clear**. Each action opens a module-selection workspace and requires review/confirmation before changing or exporting data.

- **Import → Bank transactions**: choose the destination Bank account, then browse or drop a supported CSV, TSV, TXT, XLSX/XLSM, HTML, JSON or selectable-text PDF file. Map a signed Amount column or separate Debit/Credit columns and review the preview. **Import Unique Only** adds rows not matched one-to-one; **Import All Rows** adds all valid reviewed rows. Both are additive and never overwrite existing transactions.
- **Import → Full account backup**: choose a JSON cloud backup, review the signed-in target and included modules, then confirm restore.
- **Export → Bank transactions**: choose an account and confirm to download all its transactions as CSV.
- **Export → Full account backup**: confirm to download the signed-in account's complete cloud snapshot.
- **Clear → All financial data**: type **DELETE ALL DATA**. The app downloads a full cloud backup first and asks for a final confirmation before resetting the account. Login, appearance preferences and shared market data remain.
- **Module-specific Clear** is not yet available. It remains disabled until the app can create a durable account-scoped recovery copy and preserve the other side of linked transfers as a standalone record.

Scanned PDFs (OCR), legacy binary XLS and multi-sheet workbook selection are not supported by the statement reader.
