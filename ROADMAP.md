# CashCompass Roadmap

*The current at-a-glance **priority stack** for CashCompass — the authoritative view of what comes next and in what order.*

**Documentation only.** This document sets **priority and sequence**. The complete numbered pre-Beta inventory, estimates, critical path, and parallel lanes live in `FULL_BETA_REMAINING_PLAN.md`; the detailed **Stage 1–6** roadmap (with per-item effort, dependencies, and history) lives in `TODO.md → Product Maturity Stages`; current technical status lives in `PROJECT_CONTEXT.md`; engineering rules (incl. **Milestone Discipline**) live in `ENGINEERING_STANDARDS.md`. Where the priority stack below and the Stage model disagree on ordering, **this document reflects the latest intent.**

Explainable decisions from **current valid facts** are sequenced in **Decision roadmap**. Manual entry, import, and Plaid coverage remain a **separate** track in **Activity architecture status**; additional imports are not a prerequisite for that decision path.

> Follow **Milestone Discipline** (`ENGINEERING_STANDARDS.md → §11`): finish the current milestone before starting the next; record discoveries here instead of implementing them immediately; close milestones cleanly before opening the next.

---

## Decision roadmap (from current valid facts)

This is the path to CashCompass making **explainable, safe financial decisions** from validated current facts and explicit household policies. It does **not** interrupt the import/Plaid backlog, reopen frozen **This Week** / RFP-3, replace **Rolling Debt Payoff**, or authorize payments or silent writes.

The **debt-free North Star** is a unified household payoff plan on the existing Planning → **Debt Overview** surface. CashCompass uses **current saved facts** to compare payoff paths across all active debts, recommends the fastest interest-saving path **only when it passes affordability and reserve checks**, and **never initiates payments**. Audit and reuse Debt Overview and Rolling Debt Payoff. Do **not** create a duplicate planner, page, tab, or payment flow. If no extra is safe, recommend **$0**. A round extra such as $400/month toward a mortgage is only an **illustrative scenario**, not an agreed target, budget, or default.

**Performance work stays separate.** Exact-candidate Planner/Overview timing (`4a`–`4g` and later replay) is not a Decision-roadmap slice and does not gate this path.

### North Star acceptance

For current validated facts and explicit household policies, CashCompass:

- covers all saved active debts (credit cards, property loans, the car loan, and HELOC);
- uses current saved facts to compare payoff paths;
- recommends the fastest interest-saving path only when it passes affordability and reserve checks;
- explains the recommended next-dollar action and amount, or recommends $0 and why;
- compares keeping released payments as cash with rolling only the payment that actually leaves the household budget;
- shows both interest cost and monthly payment relief as different goals that may favor different orders;
- produces an explainable month-by-month schedule (target and amount, remaining balances, interest, estimated payoff dates, amounts released, reserve path, assumptions, and blockers);
- withholds or labels a scenario unsafe if it would breach the protected reserve or depends on missing facts;
- does not describe a modeled commitments gap as observed bank cash loss, or a cash forecast as complete or safe to spend from, when payment amount or timing is unknown.

It never executes payments or silently changes financial data. Retirement outlook stays a **later** phase after this household debt plan is reliable. **The North Star is not complete** until cash-model items **1–7** below each pass their acceptance criteria and any unresolved data limitation is shown to the user.

### Already in place — do not rebuild

- ✅ **RFP-3 / This Week** — current-week cash allocation exists and remains **frozen**. Do not change that kernel.
- ✅ **Rolling Debt Payoff** — already exists. Do not treat its hardcoded caps as the household extra-payment amount. Reuse it; do not replace it with a second planner.
- ✅ **Debt Overview position** — displays current saved debt balances, APRs, and minimums. Account totals, the payoff chart, and the debt table stay on this page.
- ✅ **Debt Overview strategy comparison** — basic minimum-only, avalanche (highest APR first), and snowball (smallest balance first) on the existing Debt Overview surface. Committed (`71713c7`) and Central-tested with blank ($0.00), $1,000, and rejected negative input. Hypothetical overlay: it does **not** establish affordability, is **not** an affordable-payment recommendation, and does **not** write to accounts.
- ✅ **Optional one-time Cisco bonus overlay** on that comparison — committed (`5425be7`) and Central-tested. Mid/End Year bonuses are opt-in scenario cash with explicit month/year; same amounts and dates in every strategy; baseline is minimums plus those events; interest vs baseline is signed (less / more / same). Not recurring monthly income, not the 90-day reserve, and not auto-added to the extra estimate. Later household bonus/RSU/rental scenarios remain later.
- ✅ **Monthly shortfall explanation and Type-grouped debt minimums** — when recurring commitments exceed income, Debt Overview names the monthly gap and splits debt minimums by saved Type (Credit Cards, HELOC, Loans/Mortgages, Other/Unknown). That Type breakdown has been **runtime-tested in Central**. Missing Type stays Other/Unknown; it is not inferred from the account name. **2026-12-01:** the displayed gap is labeled a **modeled monthly commitments gap**, not cash loss or bank cash flow. The arithmetic is unchanged.
- ✅ **Reserve and upcoming-expense safety checks** — the supported extra is reduced or withheld when usable cash, This Week’s canonical reserve, or a later month in the cash-safety window would fall below the protected reserve. Upcoming already in the reserve is not held twice. If no extra is safe, recommend $0. **Item 2 minimum-payment bank-cash walk is implemented locally and tested:** mixed commitments cannot set `safe` or extra; extra uses the min-payment bank-cash walk when that plan is complete and reserve holds. Item **5** (This Week 90-day) remains open. See **Cash-model item 2**.
- ✅ **Snapshot-aware Debt Overview cash timeline (Slice 4)** — implemented, tested, and Central-checked. Per-account Balance As Of dates and the initial Nov 5, 2026 snapshot are in source. The read-only overlay timeline counts confirmed post-snapshot sale inflows once, shows planned Upcoming outflows, and reuses This Week’s canonical reserve and the existing cash-safety walk. Central validation matched **$0** opening eligible cash, the modeled monthly deficit **$11,066.68**, current November sale cells, and the November/December bridge. **Limitation:** this is a modeled scenario. The deficit is not verified actual monthly loss; the timeline holds it constant. No payment, transfer, or This Week behavior changed. Actual vs modeled reconciliation continues in cash-model items **1–7**.

### Implemented in source — local tests passing; Central end-to-end validation pending

These items are **already implemented**. Local Debt Payoff Strategy, Dashboard UX, and RFP capital-allocation regressions pass. **Central end-to-end validation is pending.**

- **P&I and escrow fields and read paths** for the four property loans (MTB MO 4 Plex, Bank of America Lake Tahoe, Bank of America San Diego, Loan Depot San Jose). Blank is unknown, not $0. The full minimum payment stays the cash-flow amount.
- **Mortgage principal calculations use P&I.** Full minimums remain in budgeting. Escrow is not applied to principal. Missing P&I versus escrow leaves payoff timing and payment relief unknown rather than using the full minimum as principal.
- **Household comparisons** on Debt Overview for minimum-only / keep-cash, highest-APR-first with rollover, smallest-balance-first with rollover, and a hypothetical selected target. Extra stays $0 unless cash-safety checks pass. A round extra such as $400/month is not added as a default.
- **A cash-safety gate that can recommend $0.** The 3-month cash-safety forecast and reserve checks can withhold extra and name the blocker.
- **Debt Overview section and strategy-comparison UI cleanup.** Four sections keep this month’s action, household comparison, debt balances, and calculation details distinct. `$0 extra this month` is the current action when extra is not safe. The modeled lowest-interest result is a conditional scenario, not an affordable recommendation. Monthly extra and one-time extra stay separate results.

Also in source, with the same Central-proof status:

- **Supported recurring extra estimate and automatic monthly extra-payoff recommendation** on Debt Overview, including **variable-bill YTD running averages** and a **3-month cash-safety forecast**. Confirmed Cash Flow Recurring / Frequency / Expected Amount income, minus required bills, known debt minimums, investment policy floors, then This Week’s canonical reserve (including upcoming expenses and property contingency). The recurring extra is then reduced or withheld when a later month in that 3-month horizon would fall below the protected reserve after required payments and known Planned upcoming expenses counted once; the shortfall month and obligation are named. Planned upcoming after that window is named as outside this check. Varies bills use January through the latest completed month this year, known spending ÷ completed months; explicit $0 counts; a blank month withholds that bill. Missing facts, including a Planned upcoming date or amount, a $0 extra after protections, or an incomplete household APR/minimum set withhold a recommendation instead of showing three identical $0-extra results. A $0 recurring extra still reports cash remaining above the reserve after the 3-month forecast. A separate one-time extra from cash above the reserve is sized on a 12-month walk of the current recurring surplus and known Planned upcoming expenses, counted once, while preserving the protected reserve floor each month. If the no-lump baseline later falls below that floor, no lump is labeled safe and the shortfall month is named. Optional Cisco bonuses are not assumed. A missing cash APY stays `CASH_YIELD_DATA_REQUIRED` rather than inventing a winner. Unknown values are not treated as $0. When extra cash can be proven, Debt Overview automatically compares avalanche and snowball using that estimate and recommends a strategy in one monthly recommendation section at the top of Debt Overview; the user does not type an amount for that recommendation. Account totals, the payoff chart, and the debt table stay in a collapsed Debt balances and payoff estimates section. Typed extra and Cisco bonuses remain an optional hypothetical scenario. The estimate is not treated as guaranteed affordable and is not a payment. **Needs revalidation:** the displayed gap is a modeled monthly commitments gap (Slice 4 Central-checked **$11,066.68**; 2026-12-01 audit reconstruction **$11,008.65**), not verified bank cash loss. Cash-model items **1–7** remain. See **Current condition**.
- **Next-dollar allocation comparison** — compare eligible uses of the supported amount, or the explicit missing-fact result: high-APR debt payoff, holding cash/reserve, extra mortgage principal, or investing. Show the amount, timing, interest/return assumptions, liquidity effect, and tradeoffs. Do **not** change This Week’s frozen kernel or initiate payments or transfers. The Debt Overview what-if extra field stays optional and is not auto-filled.
- **Unsaved Debt Overview cash-flow scenarios** — committed (`f8e0ed1`). On the existing optional hypothetical overlay, enter a recurring income increase and/or commitment change. Edits are labeled hypothetical and are not written. The saved monthly baseline still includes standing investment policy floors (weekly × 52 ÷ 12); This Week’s Robinhood pause does not change that baseline. Safe extra is $0 unless both the adjusted recurring cash flow and the reserve forecast support it. One-time bonus income stays out of recurring income and the 90-day reserve. If extra is proven, it is passed into the existing strategy comparison. No bill is marked safe to reduce without explicit user input. RSU/ESPP/rental scenarios remain later. **Needs revalidation:** this overlay still uses the modeled recurring baseline. Do not treat the modeled commitments gap as a reconciled bank-cash conclusion; cash-model items **1–7** remain.

### Current condition (dated, changeable; not a fully reconciled baseline)

The modeled Debt Overview monthly shortfall is **not** a completed reconciliation against 2026 actual Cash Flow, and it is **not** verified bank cash loss. Recalculate from saved facts on each refresh. Do not schedule $400/month or any other extra until affordability and reserve checks, using classified available cash **and confirmed bank-cash facts**, support it.

**Confirmed finding (Debt Overview cash-model audit, 2026-12-01):** **$11,008.65 is a modeled monthly commitments gap, not verified bank cash loss.** Reconstruction from then-current Bills + Cash Flow + Debts + floors: income **$22,033.22** − household bills **$8,983.15** (required **$4,826.51** + variable YTD **$4,156.64**) − debt minimums **$21,877.05** − investments **$2,181.67** (Robinhood floor **$2,166.67** + Stash **$15**). That household-bills total **includes card-funded bills**. Toyota is excluded as a debt-named bill, not as a guessed merchant. The 3-month cash-safety / reserve walk still uses **debt minimums** as the card cash-out, **not** observed full card payments, and **does not model statement due dates**. Some INPUT - Bills **Payment Source** tags **conflict** with Cash Flow **Flow Source** history (examples: DMV Lexus/BMW, Google Storage, ReadyRefresh). **Similar names are not proof** that a bill belongs to a particular card. Do not infer `Southwest Airlines` → `Credit Card - Southwest`. Prefer existing Cash Flow rows and bill/debt facts over new required user inputs; if amount or due date cannot be established from saved facts, mark that obligation incomplete rather than inventing a field.

**Modeled Debt Overview baseline (Slice 4 Central-checked 2026-11-18):** recurring income **$22,033.22**; required bills **$4,653.61**; variable bills **$4,387.57**; debt payments **$21,877.05**; standing investment floors **$2,166.67** (Robinhood $500/week × 52 ÷ 12); other investment bill **$15**; displayed monthly shortfall **$11,066.68**. Opening eligible cash after buffers is **$0** on the supplied SYS - Accounts snapshot. Current safe extra remains **$0**. This Week may pause Robinhood for the current week under a cash constraint; that weekly pause does **not** change this monthly baseline. Current payoff strategies remain **conditional scenarios, not affordable actions**. An earlier displayed $11,128.24 used modeled debt mins $21,938.61. Recalculate on refresh; do not treat $11,066.68 and $11,008.65 as the same snapshot.

**Identified gap vs 2026 Cash Flow (captured 2026-11-11; audit, not a new formula):** the household’s actual Cash Flow is variable and includes positive months, bonuses, a tax refund, and stock-sale proceeds. The 2026 Cash Flow summary shows Jan–Nov net of **−$34,260.67**, plus a December **−$2,922.60** entry, for a displayed total of **−$37,183.27**. December 2026 has not occurred yet, so do **not** describe that full total as realized YTD cash flow. The supplied file shows **Cisco RSU Sale $274,653.43** and **Other Stock Sales $18,608.30** to date; the latter includes a November **$9,895.80** entry that may be the approximately $10,000 sale the user mentioned. An additional approximately **$30,000 Cisco RSU sale is not yet recorded**. Genuine cash inflows, including **settled** stock-sale proceeds, should be considered for debt decisions, but one-time proceeds stay distinct from recurring monthly income. Do **not** assume gross proceeds are settled, net of taxes, or available before that is confirmed. Do **not** label Cash Flow Summary as actual burn.

**Card purchase vs card payment (closed as a model fact, 2026-12-01; not a silent sheet fix):** the commitments gap counts card-funded bills as household bills **and** counts card **minimums** in debt payments. Observed Cash Flow `Credit Card - *` CASH rows are the cash that left banks and are often **higher** than those minimums. That is mixed commitments, not a proven transaction-level double-count. A numerical merchant→card bridge is **not** available without guessing names; do not close it by inference.

**Conclusions that need revalidation**

- **$11,008.65** (2026-12-01 reconstruction) and **$11,066.68** (Slice 4 Central-checked) are modeled monthly commitments gaps, not verified bank cash loss. Cash-model items **1–7** must pass before treating either as a household cash-available conclusion.
- **$0 current extra** remains the Debt Overview action unless existing safety rules support a different action **with confirmed bank-cash data**. Do not raise extra by excluding card purchases from the mixed surplus.
- The Slice 4 timeline’s earliest extra-payment month is a modeled overlay result, not household advice, and holds the modeled deficit constant.
- Conflicting Payment Source vs Flow Source tags stay **unconfirmed** until the owner corrects sheet data. This track does not change tags.

### NEXT — Ordered remaining slices (North Star cash-model items 1–7)

Work these items **one at a time** on **existing Debt Overview, Cash Flow, and Rolling Debt Payoff**. Do not start a later item’s product behavior until the earlier item’s acceptance criteria pass. Keep frozen This Week / RFP-3 unchanged. Do not initiate payments. Do not recommend a HELOC transfer or change debt ordering until a later approved slice explicitly does so. Keep the existing page, navigation, and payment behavior unless a later approved slice explicitly changes them. Prefer **existing** Cash Flow, Bills, and Debts facts over new required user inputs; if a fact cannot be established, show the forecast incomplete rather than adding a field. UI cleanup and performance work stay **deferred**. Do **not** claim the North Star complete until items **1–7** pass and unresolved data limitations are shown to the user.

**Completed earlier in this track:** slices **1–4** (2026 Cash Flow audit, inflow classification, actual-month back-test, and the snapshot-aware timeline). Former remaining slices **4.5–6** (actual-vs-modeled reconciliation, keep/lump/recurring compare, Central validation) are **absorbed into cash-model items 1–7** below — not a second sequence.

**First correction in source (2026-12-01, not Central-pushed):** item **1** labeling plus a bank-cash forecast classifier. Item **2** minimum-payment bank-cash walk is implemented locally and tested; mixed commitments cannot set extra or `safe`; extra can be positive only from a complete min-payment bank-cash walk that also passes reserve. Item **5** remains open. No clasp, commit, or sheet-tag change. See **Cash-model item 2**.

**Illustrative extra only:** $400/month toward a Bank of America mortgage (versus $100/week) may be used in examples to show that monthly and weekly extras are not equivalent. It is **not** an agreed target, household budget, or default extra. The recommendation must calculate any affordable amount from saved facts. If none is safe, recommend $0.

**Standing cash-inflow rules for cash-model items 5–7**

- Settled stock-sale proceeds and other irregular cash inflows are **candidate one-time funds** for debt payoff after any explicitly held-back amount and reserve protections. Unconfirmed gross proceeds are not treated as settled or available.
- Keep those inflows **separate from sustainable recurring monthly income**. Do not inflate the recurring baseline with asset liquidation.
- **Count each inflow exactly once.** If it is already reflected in the opening eligible account balance at the forecast cutoff, do not add the historical Cash Flow row again. Add only post-cutoff inflows that are not already in that balance.
- Compare **one-time cash available for a lump-sum payoff** separately from **sustainable monthly extra**.

#### 1. Reconcile 2026 actual Cash Flow against the Debt Overview baseline — complete

**Status.** Complete as a read-only audit. Findings remain in **Current condition**. The credit-card purchase vs payment mix is now a confirmed **model** fact (commitments gap includes card-funded bills; cash forecast used mins). Merchant→card matching stays forbidden. See cash-model items **1–4**.

**Scope.** Read-only numerical audit. Identify categories, positive-month sources, future-dated entries, transfers, and any credit-card purchase/payment double counting. Produce a numerical bridge from the displayed Cash Flow months to the modeled Debt Overview baseline ($22,033.22 income; $4,653.61 required bills; $4,387.57 variable bills; $21,938.61 debt minimums; $2,166.67 standing floors; $15 other investment bill; $11,128.24 shortfall). Separate Jan–Nov displayed net (−$34,260.67) from the not-yet-occurred December −$2,922.60 entry. Record Cisco RSU Sale $274,653.43, Other Stock Sales $18,608.30 (including November $9,895.80), and the unrecorded approximately $30,000 Cisco RSU sale as **reported file amounts**, not as settled/net/available cash. In the bridge, mark each irregular/sale inflow as already in the opening eligible balance at the forecast cutoff, post-cutoff and not in that balance, or timing unknown — so later slices can count it once and keep it off the recurring income line. **Make no code or workbook changes.**

**Acceptance criteria**

- Every material Cash Flow category and the Debt Overview baseline categories appear in the bridge, with amounts and a named residual.
- Positive-month sources, future-dated entries (including December), and transfers are identified rather than folded into recurring income.
- Irregular and stock-sale inflows are listed separately from the recurring $22,033.22 income line, with each marked as already in opening eligible cash at cutoff, post-cutoff only, or timing unknown.
- The credit-card purchase/payment question is either closed with evidence or left explicitly open.
- Gross stock-sale lines are not labeled settled, net of taxes, or available.
- The $11,128.24 figure is either confirmed as the correct recurring standing-policy gap, or listed as incomplete/misleading for household cash-available decisions, with the missing pieces named.
- No application code, workbook data, clasp push, or deploy.

**Regression tests**

- Working tree for this slice contains no application, workbook, or clasp changes.
- The bridge can be re-derived from the same saved Cash Flow and Debt Overview figures without inventing $0 for blanks.

**Dependencies.** Current saved Cash Flow and Debt Overview facts. No product-code change.

**Must remain unchanged.** This Week / RFP-3, This month’s action, Debt Overview recommendation, Rolling Debt Payoff, page/navigation, payment flows, workbook values, and the first-cut hypothetical timeline code.

#### 2. Define and implement cash-inflow classification — complete

**Status.** Complete. Classified stock-sale Cash Flow rows stay off recurring income and are counted once against the opening snapshot.

**Scope.** After the bridge exists, classify inflows as **recurring income**, **dated irregular income**, or **one-time asset-sale proceeds**. Count each inflow **exactly once**. If it is already reflected in the opening eligible account balance at the forecast cutoff, do not add the historical Cash Flow row again. Add only post-cutoff inflows that are not already in that balance. Settled stock-sale proceeds and other irregular cash inflows are candidate one-time funds for debt payoff after any explicitly held-back amount and reserve protections; they stay separate from sustainable recurring monthly income. Do not inflate recurring income with asset liquidation. Do not infer that reported Cisco or other stock-sale totals are settled, net of taxes, or available until that is confirmed.

**Acceptance criteria**

- Recurring income continues to exclude one-time bonuses and asset-sale proceeds unless a confirmed classification says otherwise.
- An inflow already in the opening eligible balance at the forecast cutoff is not added again from Cash Flow.
- Explicitly available post-cutoff proceeds enter cash only in the specified availability month, once, and only if they are not already in that opening balance.
- Settled irregular inflows remain candidate one-time funds after any explicitly held-back amount and reserve protections; they do not raise recurring income.
- Unconfirmed, gross, or future-dated sale amounts stay unlabeled as available cash.
- The current saved recommendation, This Week, and workbook values do not change unless a later approved slice explicitly consumes classified cash.
- Unknown timing suppresses a precise extra-payment month rather than guessing.

**Regression tests**

- Baseline inputs still reproduce the current saved modeled baseline and do not change the current recommendation by classification alone.
- A historical Cash Flow sale already in opening eligible cash is not double-counted.
- Proceeds excluded by default; a confirmed post-cutoff inflow is counted once in the availability month.
- Recurring income is unchanged when a one-time sale is classified.
- Missing timing does not invent a start month.
- `test:debt-payoff-strategy`, `test:rfp-capital-allocation`, and `test:dashboard-ux` pass.

**Dependencies.** Slice 1 numerical bridge.

**Must remain unchanged.** This Week / RFP-3 kernel, This month’s action until a later slice consumes classified cash, Rolling Debt Payoff, payment initiation, HELOC advice, debt order, page/navigation, and workbook writes.

#### 3. Back-test the monthly forecast against available actual months — complete

**Status.** Complete as a modeled-versus-file audit. The displayed shortfall remains a modeled standing-policy gap, not verified actual monthly loss. Cash-model items **1–7** continue that honesty work.

**Scope.** Compare the monthly forecast with available actual Cash Flow months and explain material variances. Reopen or revise the modeled shortfall interpretation if the reconciliation shows it is incomplete or misleading. Do not silently treat missing values as $0.

**Acceptance criteria**

- Each available actual month is compared with the modeled month, with material variances named (category, amount, and whether the cause is timing, classification, transfer, possible card double-count, or a Cash Flow inflow already in the opening eligible balance).
- Future-dated months, including December 2026, are not treated as realized.
- If the recurring shortfall omits genuine available inflows or double-counts spending, that interpretation is reopened in the roadmap and in the displayed explanation; it is not left as a settled household-cash fact.
- Unknowns remain unknown.

**Regression tests**

- Modeled baseline still calculates from the same saved recurring inputs unless the interpretation change is explicit.
- Blank or unknown actuals do not become $0.
- This Week, current monthly recommendation, and payoff comparisons remain unchanged until cash-model item 6.
- `test:debt-payoff-strategy`, `test:rfp-capital-allocation`, and `test:dashboard-ux` pass.

**Dependencies.** Slices 1 and 2.

**Must remain unchanged.** Frozen This Week / RFP-3, payment flows, HELOC advice, debt order, page/navigation, and workbook values.

#### 4. Finalize the forward cash-flow and reserve timeline — implemented, tested, Central-checked

**Status.** Complete. See **Already in place**. Per-account Balance As Of dates and the initial Nov 5, 2026 snapshot are in source. The read-only overlay timeline counts confirmed post-snapshot sale inflows once, shows planned Upcoming outflows, and reuses the existing reserve logic. Central validation matched **$0** opening eligible cash, modeled monthly deficit **$11,066.68**, current November sale cells, and the November/December bridge.

**Limitation.** This is a modeled scenario. The deficit is not verified actual monthly loss; the timeline holds it constant. No payment, transfer, or This Week behavior changed.

**Scope.** Finish the first-cut Debt Overview timeline. Include irregular inflows on their availability dates **only when they are not already in the opening eligible balance at the forecast cutoff**. Settled stock-sale proceeds and other irregular cash inflows are candidate one-time funds for a lump-sum payoff after any explicitly held-back amount and reserve protections. Compare that one-time cash separately from **sustainable monthly extra**. Continue to reuse This Week’s canonical reserve floor and the existing cash-safety walk. Do not create a competing reserve formula.

**Acceptance criteria**

- Each projected month still shows starting eligible cash, recurring surplus/deficit, reserve target, projected ending eligible cash, and reserve pass/fail.
- Classified irregular inflows already in opening eligible cash at cutoff are not added again; confirmed post-cutoff inflows appear only on their availability dates.
- One-time lump-sum-capable cash (after held-back amount and reserve) and sustainable monthly extra are labeled as different results.
- A precise earliest extra-payment month is shown only when surplus, classified timing, and the reserve test all support it; otherwise the reason is named.
- Modeled extra stays separate from the current recommendation until cash-model item 6.

**Regression tests**

- Hypothetical overlay still does not write or change This month’s action by itself.
- Proceeds default to $0 until confirmed and dated.
- A sale already in opening eligible cash is not added again from Cash Flow.
- Cash is not available for extra before the reserve test passes.
- A monthly deficit does not create phantom accumulating cash.
- Existing payoff comparisons remain unchanged.
- `test:debt-payoff-strategy`, `test:rfp-capital-allocation`, and `test:dashboard-ux` pass.

**Dependencies.** Slices 1–3. Builds on the first-cut timeline already in source; do not rewrite unrelated overlay work.

**Must remain unchanged.** This Week / RFP-3, This month’s action, workbook values, payment flows, HELOC advice, and debt order.

#### Cash-model item 1. Separate commitments from bank cash — in source; Central pending

**Status.** Implemented in source on **2026-12-01**. Local `npm run test:debt-payoff-strategy` and `npm run test:rfp-capital-allocation` passed. Not Central-pushed. Not North Star complete.

**Evidence.** `buildDebtPayoffCashPicture_` arithmetic is unchanged. UI/Help label the shortfall **Modeled monthly commitments gap** — not cash loss or bank cash flow. Reconstruction test locks **$11,008.65** = |22033.22 − 8983.15 − 21877.05 − 2181.67|. A separate `bankCashForecast` classifies confirmed cash bills vs card purchases vs unconfirmed methods vs observed card cash payments. Card-funded bills stay in the commitments picture. Extra is not raised by dropping card purchases from mixed surplus.

**Acceptance criteria**

- The current commitments calculation is preserved and still recalculates from saved facts.
- The displayed gap is labeled modeled commitments, never observed cash flow, cash loss, or bank cash flow.
- Card-funded bills remain in household bills for that picture.
- The app does not use this figure as verified bank cash available to spend.
- No sheet data or Payment Source / Flow Source tags are rewritten to make the label true.

**Blockers.** Central end-to-end proof of the new labels is pending (owner clasp). This Week’s 90-day reserve still mixes Payment Source (item **5**, open). Item **2** mixed-walk safety guard is in source; the real bank-cash walk is still open.

**Must remain unchanged.** Frozen This Week / RFP-3 kernel, Rolling Debt Payoff, payment flows, workbook values, and the $11,008.65 / $11,066.68 arithmetic unless saved facts change.

#### Cash-model item 2. Make cash-safety limits honest — implemented in source

**Status.** **Implemented in source** on **2026-12-01**, with Upcoming `Credit Cards` synonym coverage and a provisional Upcoming `Cash + Credit Card` 50/50 split on **2026-12-02**. Local `npm run test:debt-payoff-strategy` and `npm run test:rfp-capital-allocation` passed. Not Central-pushed. Not North Star complete. Mixed commitments cannot set `cashSafety.safe=true`, a positive extra, or a lump labeled safe. Extra and `safe` now come from the **minimum-payment bank-cash walk** when that plan is complete and existing reserve safeguards hold; otherwise extra stays **$0**. Item **5** (This Week’s 90-day reserve) remains **open** and was not changed.

**Evidence.** Modeled commitments gap is unchanged: income − household bills (including card-funded) − debt minimums − investments. Audit reconstruction **$11,008.65** = |**$22,033.22** − **$8,983.15** − **$21,877.05** − **$2,181.67**|. Fixture mixed surplus **$2,575** (4000 − 1000 rent − 400 Costco − 25 min) stays the commitments picture and is **not** extra. Bank-cash surplus **$2,975** = 4000 − 1000 CASH rent − 25 saved min; extra **$2,975** / `safe` true only on that complete walk. `evaluateDebtPayoffFutureCashSafety_` kernel is unchanged. `applyDebtPayoffCashSafetyHonesty_` withholds extra/`safe` unless `bankCashWalkReady`. Standing **Payment Source** classifies bills (CASH = bank outflow; CREDIT_CARD = card-funded, still in commitments). Flow Source does not override. Blank/invalid Payment Source → incomplete (`FUNDING_METHOD_UNKNOWN`). Active in-balance debts use the **saved minimum once** on the Debts due-day cycle; Cash Flow YTD is historical only. Duplicate debt-named bills are not added again. Upcoming `Cash` is counted once; Upcoming `Credit Card` and `Credit Cards` (case-insensitive, surrounding whitespace ignored) are card-funded, not statement payments and not unknown methods. Upcoming `Cash + Credit Card` uses a **provisional 50/50 split**: half cash outflow, half card-funded spending, full amount represented once. That split is an assumed allocation, not confirmed payment data; forecast impact is conditional on the potential expense happening. No card account or APR is inferred. Other unknown/custom Upcoming sources stay incomplete. Bills and debt minimums are not split this way. Incomplete method/amount/timing, or a reserve breach, keeps extra **$0**. The 50/50 assumption does not override reserve safeguards.

**Acceptance criteria**

- Every obligation that affects the cash-safety or 90-day result names whether payment **amount** and **timing** are known.
- If unknown amount or timing affects the result, the forecast is shown **incomplete** and is not described as accurate, complete, or safe to spend from.
- Confirmed card purchases are not treated as that month’s bank cash outflow; confirmed cash payments are.
- Do not use the blanket rule “exclude card charges whenever any card has a minimum.”
- Extra stays $0 unless existing safety rules support a different action **with confirmed data**.
- No new required user input unless a named fact cannot be read from existing sheets.
- `cashSafety.safe=true` and a positive extra must not be produced from the mixed-commitments walk alone.

**Blockers.** This is a **modeled minimum-payment plan**, not an exact actual-cash forecast: income, variable-bill averages, timing, and future user choices may still be modeled. Paying more than the saved minimum remains discretionary and is reflected at the next monthly account update. Exact next statement amounts are still missing (item **4**). Live households with blank Payment Source or missing due days stay incomplete, so extra stays **$0** there. Item **5** remains open: This Week’s canonical reserve still sums bills and debt minimums without Payment Source. Do not rewrite that frozen kernel without an explicit later instruction.

**Dependencies.** Item 1 (labeling in source).

**Must remain unchanged.** Frozen This Week / RFP-3 kernel until item 5 explicitly reviews it; workbook tags; payment initiation.

#### Cash-model item 3. Resolve payment-method conflicts

**Status.** Detection in source; sheet tags **not** changed (correct). Conflicts stay unconfirmed (`FUNDING_METHOD_CONFLICT`). Not closed until the owner sees named conflicts and either corrects tags or accepts incomplete.

**Evidence.** Audit examples: DMV Lexus/BMW, Google Storage, ReadyRefresh (Payment Source vs Flow Source disagree). Classifier does not silently pick CASH or CREDIT_CARD. Similar names are not used to assign a bill to a card. Local regressions cover conflicting tags.

**Acceptance criteria**

- Conflicting bill Payment Source vs Cash Flow Flow Source are reported by name, with both values.
- Neither method is chosen silently.
- The app does not guess which card paid the bill from similar names.
- Sheet data and tags are not auto-corrected.
- Until the owner resolves a conflict, that obligation stays unconfirmed and cannot make the bank-cash forecast “accurate.”

**Blockers.** Owner-only sheet-tag edits. No agent permission to change Payment Source or Flow Source. If existing rows cannot decide the method, accuracy is impossible without that missing fact — show incomplete rather than adding a new required input by default.

**Dependencies.** Items 1–2.

**Must remain unchanged.** INPUT - Bills and Cash Flow cells unless the owner edits them.

#### Cash-model item 4. Define card-payment forecasting

**Status.** Open for future card cash-out. Cash Flow YTD CASH averages are **historical facts**, not confirmed next statement amounts. Upcoming can store a calendar due date and amount, but it is **not** a first-class per-card statement-payment record, and Debt Overview cannot consume it without double-counting card purchases or debt minimums. Extra stays **$0**. Classifier still lists observed YTD CASH; that must not be walked as the next payment.

**Evidence.** Debts snapshot ~2026-11-05 (`Last Updated`). Cash Flow 2026 Expense Jan–Nov as pasted 2026-12-01. Identity = `INPUT - Debts` **Account Name** + **Type** = Credit Card, **Active** = Yes. Debts **Due Date** is day-of-month 1–31, not a statement calendar date. YTD averages in the table below are historical Cash Flow cash-out, not future expected payments. **Minimum Payment** is not the full payment. **Account Balance** is not the next cash-out. Documented account aliases only: Debts `Credit Card - SW` ↔ Cash Flow `Credit Card - Southwest`; Debts originalName `Credit Card - AA` ↔ Cash Flow `Credit Card - AA`; `normalizeBillName_` `CapOne` → `Capital One`. No merchant inference.

**Upcoming path (2026-12-01, read-only; Debt Overview classifier 2026-12-02).** `INPUT - Upcoming Expenses` fields: Expense Name, Category (free text), Payee, **Due Date** (yyyy-mm-dd), **Amount**, **Account / Source** (`Cash`, `Credit Card`, `Credit Cards`, `Cash + Credit Card`, `Loan / Financing`, `Other / Unknown`, or custom). Dashboard Add/Edit require Amount **> 0**; a statement with a date but no amount cannot be saved from the form. `Account / Source` = `Credit Card` means a **card-funded purchase** on Rolling Debt Payoff (increases modeled card balance; does not reduce cash today), not a statement payment that leaves the bank. Debt Overview treats `Credit Cards` the same way (trim, case-insensitive); it is not an unrecognized method. Upcoming `Cash + Credit Card` uses a provisional 50/50 allocation in the Debt Overview bank-cash forecast (half cash outflow, half card-funded; labeled assumed and conditional on the work happening). Custom source can name a card; Rolling may map it, including a fuzzy Debts-name match that cash-model work must not copy. Other unknown/custom sources stay incomplete. Debt Overview `readDebtPayoffUpcomingObligations_` reads Name, Payee, Status, Due Date, Amount, and Account / Source. Cash Upcoming is a bank outflow; Credit Card / Credit Cards Upcoming is card-funded, not a statement payment. Mixed-walk Planned rows with known date and amount still sit **on top of** household bills (including card purchases) and debt minimums. Recurring bills and mins “are not subtracted again” only because they already sit in surplus; Upcoming is additive. This Week 90-day dedupes Upcoming against **Bills** payee+date only, not against Debts minimums. Blank sheet Amount: Debt Overview withholds extra (`UPCOMING_AMOUNT_UNKNOWN`); This Week and Rolling skip `$0` silently.

| Account Name | Identity | Historical CF CASH YTD avg (not a future statement) | Date cash leaves the bank |
|---|---|---|---|
| Credit Card - Corporate AMEX | Debts Account Name + Type | **Missing** as bank cash. Cash Flow Payee exact, but Flow Source = CREDIT_CARD (not CASH). Min $0.00 is not a full payment. | Debts Due Date = **10** |
| Macys CC - Luma | Debts Account Name + Type | Observed YTD avg **$137.39** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00 so current classifier skips it. | Debts Due Date = **2** |
| Credit Card - Home Depot Luma | Debts Account Name + Type | Observed YTD avg **$7.91** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00; classifier skips. | Debts Due Date = **4** |
| Credit Card - American Express | Debts Account Name + Type | Observed YTD avg **$8,516.28** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Min $1,474.87 is not the full payment. In-balance **$40,000.00**. | Debts Due Date = **6** |
| TJ Maxx CC - Luma | Debts Account Name + Type | Observed YTD avg **$227.26** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00; classifier skips. | Debts Due Date = **6** |
| Credit Card - Capital One | Debts Account Name + Type | Observed YTD avg **$9.00** only via documented `CapOne` → `Capital One` alias (exact Debts name ≠ exact Payee `Credit Card - CapOne`). Flow Source = CASH, Jan–Nov known. Balance $0.00; classifier skips. | Debts Due Date = **10** |
| Credit Card - Marriott | Debts Account Name + Type | Observed YTD avg **$1,309.15** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Min $239.95 is not the full payment. In-balance **$7,998.30**. | Debts Due Date = **11** |
| Target CC - Luma | Debts Account Name + Type | Observed YTD avg **$285.04** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00; classifier skips. | Debts Due Date = **11** |
| Kohl's CC - Luma | Debts Account Name + Type | Observed YTD avg **$9.81** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00; classifier skips. | Debts Due Date = **11** |
| Macys CC - Samer | Debts Account Name + Type | Observed YTD avg **$0.00** (Cash Flow Payee exact, Flow Source = CASH, eleven explicit $0.00 months). Balance $0.00; classifier skips. | Debts Due Date = **13** |
| Credit Card - Amazon | Debts Account Name + Type | Observed YTD avg **$1,326.34** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Min $16.57 is not the full payment. In-balance **$552.49**. | Debts Due Date = **16** |
| Credit Card - United | Debts Account Name + Type | Observed YTD avg **$927.22** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Min $210.00 is not the full payment. In-balance **$7,000.00**. | Debts Due Date = **16** |
| Credit Card - Home Depot Samer | Debts Account Name + Type | Observed YTD avg **$4.60** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00; classifier skips. | Debts Due Date = **17** |
| Target CC - Samer | Debts Account Name + Type | Observed YTD avg **$160.96** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00; classifier skips. | Debts Due Date = **20** |
| Credit Card - SW | Debts Account Name + Type | Observed YTD avg **$5,501.63** (Cash Flow Payee `Credit Card - Southwest` via documented SW alias, Flow Source = CASH, Jan–Nov known; Aug is a credit +$2,421.19). Min $965.00 is not the full payment. In-balance **$31,745.69**. | Debts Due Date = **22** |
| Credit Card - Lowes | Debts Account Name + Type | Observed YTD avg **$411.25** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Balance $0.00; classifier skips. | Debts Due Date = **27** |
| Credit Card - AA | Debts Account Name + Type | Observed YTD avg **$1,694.26** (Cash Flow Payee exact on originalName `Credit Card - AA`, Flow Source = CASH, Jan–Nov known). Min $154.36 is not the full payment. In-balance **$5,145.18**. | Debts Due Date = **28** |
| Credit Card - Costco | Debts Account Name + Type | Observed YTD avg **$684.45** (Cash Flow Payee exact, Flow Source = CASH, Jan–Nov known). Do not infer a Costco merchant bill onto this card. Balance $0.00; classifier skips. | Debts Due Date = **28** |

There is **no Chase credit card** on Debts. **Expected future statement amount is missing for every card.** YTD averages above are historical cash-out only (American Express Jan–Nov from $1,078.72 to $25,364.59). They are not confirmed next payments and must not be walked as extra or `safe`.

**Acceptance criteria**

- For each active credit card, state whether existing Cash Flow + Debts data establish **expected cash amount** and **due date**.
- If both are established, the cash forecast uses that observed/scheduled cash payment, not a guessed merchant mapping.
- If either is missing, that obligation is incomplete; do not assume minimum payment equals full payment.
- Document the **minimum additional fact** required only when existing data cannot establish amount and due date. Prefer no new required user input; if accuracy is impossible without a missing fact, say so and keep the forecast incomplete.
- Do not infer card identity from similar bill names.

**Blockers.** Exact next statement payments cannot be represented as a dedicated Upcoming type, and existing Upcoming rows cannot replace mins without double-counting. Keep the bank-cash forecast **incomplete** and extra **$0**. Do not add a pays-in-full field yet. Do not walk YTD averages as future amounts. Statement closing date is not saved. Item **5** (90-day) stays open and frozen.

**Dependencies.** Items 1–3.

**Must remain unchanged.** Debt minimums in the commitments picture; Rolling Debt Payoff; workbook schema unless a later approved instruction adds a field.

#### Cash-model item 5. Validate reserve and upcoming-expense timing

**Status.** Not started as a dedicated pass. Absorbs the former slice 4.5 reserve/upcoming honesty work.

**Evidence.** This Week canonical 90-day reserve (`readCapitalAllocationForecast90_` / `readCapitalAllocationFutureBills_`) still sums bills and debt minimums without Payment Source. Debt Overview cash-safety upcoming rows are dated; card cash payments are not placed on statement due dates. Slice 4 timeline still holds the modeled commitments deficit constant.

**Acceptance criteria**

- Dated cash obligations (Upcoming, confirmed cash bills, loan/HELOC mins) are counted once in the reserve window.
- Card payment timing is included only when item 4 established amount and due date; otherwise the reserve/cash-safety result is incomplete, not guessed.
- Reserve-floor treatment still reuses This Week’s canonical reserve; do not create a competing formula.
- Irregular income, one-time sales, and lumpy expenses stay named separately from the recurring commitments gap.
- Cash Flow Summary is not labeled as actual burn.
- Do not change This Week’s frozen kernel unless this item’s evidence shows a reserve bug that the owner approves fixing in place.

**Blockers.** Item 4 incomplete cards. Frozen This Week / RFP-3. Mixed Balance As Of dates already documented on Slice 4.

**Dependencies.** Items 1–4.

**Must remain unchanged.** This Week kernel unless explicitly approved; workbook values; payment flows.

#### Cash-model item 6. Validate the recommendation

**Status.** Local audit regressions added **2026-12-01**; Central not run. Absorbs former slice 5 (keep / lump / recurring) and former slice 6 (Central validation). Keep-cash / lump / recurring comparison is already in source; it still reads mixed commitments surplus.

**Evidence.** Focused cases in `scripts/checkDebtPayoffStrategyComparisonRegressions.mjs`: card-funded bills, cash-paid card rows with observed pay > min, conflicting Payment Source/Flow Source, missing card due date/amount, no merchant→card inference. Suites on 2026-12-01: `test:debt-payoff-strategy` **ok**; `test:rfp-capital-allocation` **ok**. Extra remains **$0.00** on the live commitments-deficit picture. Safe/unsafe reserve outcomes from the existing $0 cash-safety gate still need Central re-check after items 2–5. **2026-12-04:** Near the top of Your plan, two large cards choose the plan: **No bonus** and **Include scheduled bonuses**. The selected card has a strong border, checkmark, and Selected plan label; **Recommendations below use** names that plan. The selected scenario is the single source for this-month extra, cash and reserve forecast, one-time and recurring extra, payoff strategy and target, payoff dates, income details, and explanations. **No bonus** is the default until a choice is made; the tab-session selection survives re-render, financial-plan refresh, and page reload via session storage and is not written to the workbook. Side-by-side figures live in a collapsed **Compare scenarios** section rather than as a second displayed plan. Bonus income is ordinary one-time income in its scheduled month, counted once, not set aside or assigned to a debt, and not available before arrival. Recurring extra stays on recurring income and commitments. Bonus-dependent results are labeled conditional. The selected-plan three-month cash summary uses the same selected-scenario walk as the 12-month table (month 3), including a February bonus when that month is in the window. **This Week 90-day reserve** and **protected month-end floor** are labeled as distinct measures (floor = 90-day reserve minus upcoming already counted there). The forecast column is **Bonus income this month** (bonus inflows only). Calculation details’ 3-month extra-safety check stays on the This Week kernel and is labeled as not the selected-scenario forecast. Reserve safeguards, incomplete-input withhold, and the Upcoming 50/50 assumption are unchanged. **2026-12-05 (local, not Central-pushed):** the selected plan shows cash **before the extra**, **If you choose this extra**, and a conservative walk with later bonuses missing or delayed. The extra is modeled with the existing cash-flow and debt-payoff engine, including later debt balances, interest, and minimums. **Currently safe to act on now stays $0.00** until future income that extra depends on has actually arrived and the plan is refreshed from saved cash. A future bonus is not treated as cash before it arrives. The controlled regression keeps identical inputs except the September bonus: February extra stays **$37,249.79**, February **$20,000** is counted once, and dropping only September **$50,000** changes September and November ending cash by exactly **$50,000** ($65,761.62 → $15,761.62). Local `npm run test:debt-payoff-strategy` **ok** and `npm run test:rfp-capital-allocation` passed. This does **not** close cash-model items **1–7**.

**Acceptance criteria**

- Audit-example regressions stay green: card-funded bills, cash-paid card rows, conflicting tags, missing card timing, no name guessing.
- Safe reserve and unsafe reserve outcomes still recommend extra only when confirmed bank-cash data and existing safety rules both support it; otherwise $0 with the named reason.
- Keep-cash, lump-sum (classified one-time cash, counted once), and recurring extra stay separate results. HELOC transfer is out of scope.
- Local `test:debt-payoff-strategy`, `test:rfp-capital-allocation`, and `test:dashboard-ux` pass on the reviewed source.
- Central refresh matches that source for at least one positive month, one negative month, one confirmed sale already in opening eligible cash (not added again), one post-cutoff confirmed sale counted once, a missing-timing withhold, and the audit card/cash examples.
- Roadmap status updates only after that Central evidence. Owner-operated clasp only.

**Blockers.** Items 2–5 incomplete. Owner clasp/Central. Administrator identity unchanged.

**Dependencies.** Items 1–5.

**Must remain unchanged.** This Week kernel, Rolling Debt Payoff, payment initiation, HELOC recommendation, debt order, bounded-workbook safety.

#### Cash-model item 7. Review long-range payoff assumptions

**Status.** Not closed. Mortgage payoff dates remain **conditional estimates**. MTB’s known March 2027 rate change and April 2027 P&I change are **not modeled**. **2026-12-02 (local):** when CREDIT_CARD household spending is not assigned to a debt, the payoff simulation still omits those charges from projected balances; extra from the complete min-payment bank-cash walk is unchanged, and debt-free dates are labeled conditional and **not proven**. Local `npm run test:debt-payoff-strategy` and `npm run test:rfp-capital-allocation` passed. Not Central-pushed. No merchant-to-card mapping or invented APR.

**Evidence.** Help and household-plan copy: MTB current-rate estimate is not a reliable long-term date; no future rate or payment is invented. Data-reconciliation example below remains read-only (saved MTB balance $101,450.59; do not overwrite). Fixture: commitments surplus **$2,575**, bank-cash extra **$2,975**, Costco $400 unassigned; recommendation stays **RECOMMENDED** at $2,975; `debtFreeDateProven=false` / `payoffTimingReliable=false` with reason that ongoing card-funded spending is not in projected balances. Live modeled commitments gap remains a deficit (**$11,008.65** reconstruction; **$11,066.68** Slice 4); extra **$0**. Those figures are modeled, not observed cash flow.

**Acceptance criteria**

- Known rate or payment changes, including MTB, are listed as assumptions or blockers, not silently applied.
- Payoff dates stay labeled **conditional** until those changes are modeled with saved facts.
- Saved APR, minimum, balance, and term are not changed to force a match.
- Extra principal is not shown as lowering a scheduled payment unless a recast or refinance is saved.

**Blockers.** No saved future MTB rate/P&I schedule in Debts. Do not invent those values. Modeling them needs explicit saved facts or a later approved field.

**Dependencies.** Items 1–6 (do not present long-range dates as affordable advice while cash-model honesty is open).

**Must remain unchanged.** Saved Debts cells; Rolling Debt Payoff; no second planner.

**Verified status of cash-model items 1–7 (2026-12-05, local only).** Do **not** mark unverified items complete. The North Star stays open until each item’s acceptance criteria pass, including Central evidence where required.

1. **In source; Central pending.** Commitments-gap labeling and bank-cash classifier are local. Not North Star complete.
2. **In source; Central pending.** Minimum-payment bank-cash walk and mixed-walk guard are local. Item **5** remains open.
3. **Not closed.** Conflict detection is in source; Payment Source / Flow Source tags are owner-only. Conflicts stay unconfirmed.
4. **Open.** Next card statement cash-out is not established. Extra stays **$0** when that fact is missing.
5. **Not started** as a dedicated pass. This Week’s 90-day reserve kernel remains frozen.
6. **Local regressions passing; Central not run.** Recommendation, keep/lump/recurring, and bonus-aware cash-safety work are in source. Blocked on items **2–5** plus owner clasp.
7. **Not closed.** Mortgage dates stay conditional estimates. MTB’s March 2027 rate change and April 2027 P&I change are not modeled.

### Later — Debt Overview UX simplification

Present a clear weekly/monthly plan using **only existing sheet and account data**. Make actions, amounts, and reasons easy to find. Move detail and assumptions into optional disclosures. Avoid duplicate data and new required user inputs. Preserve safe withholding when source data is incomplete. Do not start this until cash-model items **1–7** have closed the cash-flow track unless a later approved instruction says otherwise. This is deferred UI cleanup, not cash-model item 2 or 6, and does not add a HELOC transfer recommendation.

### Still remaining after this cash-flow track

Do not start these until cash-model item **6** has Central evidence, except for shared fact-audit notes that a later item must still display:

- **Read-only reconciliation of saved debt facts** — every active debt’s saved balance, Type, APR, and minimum, or a named blocker; P&I versus escrow known or payment relief unknown; term/maturity as a cross-check, including MTB’s unconfirmed future rate/payment. No workbook overwrites.
- **Combined payoff schedule and payment direction** — natural payoff order versus rolled-payment targets; released amount equals the contractual debt payment that stops, not escrow/T&I; keep-cash versus rollover remain different benefits.
- **Monthly actual-versus-plan review of balances, payments, and rate changes** — compare saved balances and known rate/payment changes with the last plan without treating the plan as a payment instruction. Distinct from remaining slice 3’s Cash Flow back-test.
- **In-source extra recommendation and $0 cash-safety gate** — already implemented; re-check after cash-model items **2–6**, rather than treating the modeled $11,008.65 / $11,066.68 commitments gap as verified bank cash loss.

### Data-reconciliation example — MTB (not permission to change workbook data)

Use these lender details only to **flag** disagreements with CashCompass. Do not overwrite saved cells from this note.

- CashCompass saved balance: **$101,450.59**.
- CashCompass saved APR and minimum payment remain authoritative until verified otherwise.
- Lender detail: **119 payments remaining through September 2036**; monthly escrow payment **$873.73**.
- If the saved **$2,047.21** monthly payment includes that escrow, derived principal-and-interest is **$1,173.48**. Flag the roughly **$5/month** mismatch against the saved APR and 119-payment term for verification; do not silently change the saved APR, minimum, or balance.
- The pasted **$1,485.20** taxes-and-insurance amount has no confirmed period; do not treat it as monthly.

### LATER — Household and variable-income scenarios

**2026-12-04 (local, not Central-pushed).** Near the top of Your plan, two large cards choose **No bonus** or **Include scheduled bonuses**; that choice is the single source for every displayed plan result. The selected card is marked Selected plan, and **Recommendations below use** names it. **No bonus** is the default until a choice is made. The selection is kept in this browser tab with session storage through re-render, refresh, and page reload, and is not written to the workbook. **Include scheduled bonuses as income** adds each saved Mid Year / End Year bonus to income only in its scheduled month (February / September Expected Amount) as ordinary one-time income, then runs the same cash-safety and debt-payoff plan. Bonus cash is counted once as income and is not set aside, assigned to a named debt, or applied again as leftover. A collapsed **Compare scenarios** section can show both side by side; lower sections no longer present no-bonus figures as the selected plan. Recommendations are advisory. No payment is made automatically. **Sustainable recurring extra is identical in both scenarios** and uses recurring income and commitments only; leftover bonus cash is not later-month surplus. If a bonus makes a later month safer, the selected with-bonuses plan shows that reserve outcome and any month-specific extra the existing plan supports after obligations and the reserve, including the plan’s target debt. A future extra that depends on a bonus is labeled conditional and is not treated as cash before it arrives. The selected-plan three-month summary agrees with that scenario’s month-3 table row. **This Week 90-day reserve** and **protected month-end floor** are named separately; the floor subtracts upcoming already in This Week so it is not held twice. **Bonus income this month** lists bonus inflows only. Missing or invalid bonus, cash, obligation, reserve, APR, or minimum facts withhold the extra or the target rather than treating unknown as $0. Upcoming Cash + Credit Card stays an assumed 50/50 split with conditional labeling. Local `npm run test:debt-payoff-strategy` and `npm run test:rfp-capital-allocation` passed.

**2026-12-05 (local, not Central-pushed).** Bonus-aware cash-safety planning is in source: before-extra forecast, if-you-choose-this-extra forecast, and a conservative later-bonus-missing walk using the same extra and payoff engine. **Currently safe to act on now stays $0.00** while the extra depends on future income that has not been received. The September-bonus regression uses identical inputs except that later bonus: extra **$37,249.79** in February 2027, February **$20,000** counted once, September **$50,000** removed only in the missing-bonus walk; September and November ending cash each fall by exactly **$50,000**. Local `npm run test:debt-payoff-strategy` **ok** and `npm run test:rfp-capital-allocation` passed. This labeled comparison does **not** complete cash-model items **1–7** or the remaining household scenarios.

The optional Cisco overlay, the unsaved recurring income/commitment hypothetical, and the Slice 4 snapshot-aware timeline on Debt Overview do not complete this item. Remaining **Decision-roadmap cash-model items 1–7** still separate modeled commitments from bank cash, make cash-safety honest, and re-validate extra, without inflating recurring income. After that track, remaining work is **RSU/ESPP vesting**, **rental-surplus**, **HELOC-use** (not HELOC as a debt already in the household plan), **bonus-timing** beyond this labeled comparison, and **mortgage extra-principal scenarios**. Keep **variable income** and one-time proceeds **separate from recurring income**. Mortgage extra-principal scenarios may illustrate a calculated extra or a labeled hypothetical; they do not install a fixed monthly extra.

### LATER — Connect the debt plan to retirement decisions

After the household debt-payoff model is reliable (Decision-roadmap cash-model items **1–7** complete, including Central validation of classified cash and an honest cash-safety forecast), use the debt plan’s extra, timing, and residual cash-flow as inputs to retirement tradeoffs. Use editable Education inputs for each child’s 529 and school costs, and include future RSUs and retirement contribution/match assumptions in retirement scenarios. Keep estimates labeled and editable; do not hardcode financial values. Education forecasts are not calculated yet. This phase stays **separate** from the current debt implementation.

---

## Activity architecture status (2026-09-19; investment imports reconciled 2026-10-01)

This is the current import and review model. It does not reopen frozen Planning
Overview or This Week / RFP-3, does not change Rolling Debt Payoff, and does
not create a second import system. Decision work from current facts is a
**separate** track (**Decision roadmap**); remaining imports are not a
prerequisite for it. CSV/PDF file adapters and Connected Plaid retrieval are
separate sources that must converge on preview-first, explicit confirmation,
and CashCompass INPUT/SYS authority until the user confirms.

### Completed foundations

- Manual **Update / Add new / Manage** for Bank Accounts, Investments, Houses, and Debts: Update records a confirmed monthly (or field) value; Add new creates the account or property; Manage edits identity/settings or stops tracking.
- Explicit **$0.00** is valid confirmed evidence. Unknown or blank is not $0 and does not create evidence (Bank Update/Add new, Investments **Update** / **Add new**, Houses Add/Update). Statement import and investment CSV money follow the same rule: blank/missing stays unknown; explicit `0` / `$0.00` stays zero.
- Bank monthly-balance saves leave **Available Now**, **Minimum Buffer**, **Use Policy**, and **Priority** unchanged unless the user explicitly opts in. Planning continues to use CashCompass INPUT/SYS values.
- **Investments → Portfolio activity** is the only investment import/review surface. Do not invent a second import page. Preview does not write until an explicit save/apply in that drawer. Runtime-validated customer paths:
  - **Samer Robinhood** — activity CSV; writes `SYS - Investment Activity` and derived `SYS - Investment Holdings`. `INPUT - Investments` remains the account-total authority. Robinhood → Unified remains deferred.
  - **M1 Account - Gmail** and **M1 Account - yahoo** — grouped statement PDF; Preview → Review → explicit confirmation → Apply to `SYS - Investment Holdings Unified`. Child statement partitions stay under their parent group (max five children each). Grouped Apply does not write the parent monthly INPUT value.
  - **Charles Schwab - Personal** — brokerage statement PDF detailed holdings Apply to `SYS - Investment Holdings Unified`. Trusted Apply may fill a **blank** `INPUT - Investments` statement month only and must not overwrite an occupied cell, including explicit $0. October runtime validation of that blank-only monthly behavior is **deferred**.
  - **Stash Account** — brokerage statement PDF detailed holdings Apply to `SYS - Investment Holdings Unified`. This import does **not** update monthly `INPUT - Investments` values.
  - **E\*TRADE Cisco Statement — RSU/ESPP + Future** — one E*TRADE/Morgan Stanley client-statement PDF supports both Cisco backend accounts. The picker uses one combined import profile. **Etrade Cisco - RSU/ESPP** maps the actual brokerage value to `BROKERAGE_ACCOUNT_VALUE`. **Etrade Cisco - Future** maps the potential/unvested summary value to `POTENTIAL_UNVESTED_STOCK_PLAN`. Statement date formats including `8/31/26` normalize correctly. PDF text extraction uses the existing browser pdf.js path. Grant-detail $0 values, hypothetical-plan $0 values, holdings sums, and brokerage value reuse are excluded. Apply writes only `INPUT - Investments`. No holdings, CSCO shares, tax lots, transactions, dividends, or `SYS - Investment Activity` rows are created. Activity logging uses `LOG - Activity`. Central no-write runtime validation passed with the real statement. The two standalone Cisco picker entries were removed because the combined profile replaces them.
  - **Samer Etrade Account** — runtime-validated in the same Portfolio activity drawer: monthly `INPUT - Investments` value plus Unified holdings from one `ETRADE_CLIENT_STATEMENT_PDF`. Exact account identity only. Keep/Replace monthly decisions, stale-cell protection, and `LOG - Activity` reuse the shared contracts. Statement activity, dividends, tax lots, and realized gains are not imported. Owner Central Preview/Apply of the real client statement is complete. Do not treat the Cisco statement profile as covering this account.
- **Planning → Education** saves school, cost, and contribution inputs for the exact accounts **Lutfi 529** and **Laith 529**. Live balances come from Investments / `SYS - Assets` and are not copied. Forecasts and coverage math are not calculated yet. Education does not carry Retirement messaging.
- **Retirement current investable assets** exclude `SYS - Assets` rows typed **Education** or **529** (Type metadata only, not account-name matching). Overview Retirement outlook uses that same filtered total. Net worth and other Planning asset totals still include those balances. Remaining Education/Retirement work is coverage timing and cash-flow projection, not this filter.

#### Customer-facing investment account inventory (2026-10-01)

This is the complete active investment list. Imports stay in the common **Investments → Portfolio activity** drawer. Provider-specific parsers stay behind adapters. Do **not** create duplicate provider pages. Each named row is its own CashCompass account partition.

| Account name | Provider | Current status |
|---|---|---|
| **401K Account** | Fidelity | Source implemented: blank-month ending-balance Apply to `INPUT - Investments`. Occupied cells, including explicit $0, must not be overwritten. Not a holdings/Unified import. Central runtime proof is **deferred** (owner will run later) |
| **Charles Schwab - Personal** | Schwab | Runtime-validated detailed holdings Apply to Unified. Blank-only monthly INPUT fill **October** runtime validation is deferred. Occupied cells, including explicit $0, must not be overwritten |
| **Etrade Cisco - Future** | E*TRADE | Potential/unvested stock-plan monthly value from the combined **E\*TRADE Cisco Statement — RSU/ESPP + Future** picker profile only. Exact account identity stays **Etrade Cisco - Future**. Not a standalone picker option. Not vested holdings |
| **Etrade Cisco - RSU/ESPP** | E*TRADE | Brokerage ending-total monthly value from the same combined Cisco statement-import profile only. Exact account identity stays **Etrade Cisco - RSU/ESPP**. Not a standalone picker option |
| **Laith 529** | None detected | Manual Update/Add only until a reliable source exists. Do not invent a 529 adapter. Planning → Education already holds saved inputs for this exact account; forecasts are not calculated yet. Retirement investable assets exclude this row when Type is Education or 529 |
| **Laith Etrade Account** | E*TRADE | No production customer import path. Keep as its own partition. Client-statement PDF/OCR remains deferred |
| **Lutfi 529** | None detected | Manual Update/Add only until a reliable source exists. Do not invent a 529 adapter. Planning → Education already holds saved inputs for this exact account; forecasts are not calculated yet. Retirement investable assets exclude this row when Type is Education or 529 |
| **Lutfi Etrade Account** | E*TRADE | No production customer import path. Keep as its own partition. Client-statement PDF/OCR remains deferred |
| **Lutfi Robinhood** | Robinhood | Not runtime-validated. Eligibility (Income-Producing + Investment Id, same CSV drawer) and a real import proof are **on hold**. Do not treat **Samer Robinhood** evidence as covering this account |
| **M1 Account - Gmail** | M1 | Runtime-validated grouped statement PDF Apply to Unified. Child partitions stay under this parent (max five). Grouped Apply does not write the parent monthly INPUT value |
| **M1 Account - yahoo** | M1 | Runtime-validated grouped statement PDF Apply to Unified. Child partitions stay under this parent (max five). Grouped Apply does not write the parent monthly INPUT value |
| **Samer Etrade Account** | E*TRADE | Runtime-validated: monthly `INPUT - Investments` value plus Unified holdings from `ETRADE_CLIENT_STATEMENT_PDF`. Exact account identity only. Owner Central Preview/Apply of the real client statement is complete. Statement activity, dividends, tax lots, and realized gains are not imported |
| **Samer Robinhood** | Robinhood | Runtime-validated activity CSV. Writes `SYS - Investment Activity` and derived `SYS - Investment Holdings`. Robinhood → Unified remains deferred |
| **Stash Account** | Stash | Runtime-validated detailed holdings Apply to Unified. Does **not** update monthly `INPUT - Investments` values |

The five E*TRADE accounts are **Etrade Cisco - Future**, **Etrade Cisco - RSU/ESPP**, **Laith Etrade Account**, **Lutfi Etrade Account**, and **Samer Etrade Account**. Do not group them.

- **Bank Accounts → Account activity** is the CSV and Connected provider/Plaid review surface. CSV paste remains feature-flagged off. Review pending imports supports explicit Add as new, Match, Ignore, preview, and confirmed apply. Staging and ingest do not auto-match-write a balance.
- Account activity **Connected provider / Plaid** previews **Current balance** for already-connected, already-mapped bank accounts and can apply a selected, confirmed Current balance through `plaidImportApplyCashUpdatesFromAccountActivity` → `plaidImportApplyCashUpdates_`. Preview still does not write. Available Now, Minimum Buffer, Use Policy, and Priority are not updated.
- **Debt activity** is a moved/shared version of the Connected debt review for already-connected, already-mapped debts. Connected **Import Data** opens this drawer with Connected provider / Plaid selected and preserves the triggering institution/account. It reuses `plaidMainBuildDomainReview_` / `plaidMainRenderPreviewAccount_` field mappings, labels, Same/New/Changed status, technical details, and apply safeguards. Preview does not write. Matching fields show Same and cannot be selected. Debt activity is the user-facing preview, review, and apply path. Changed fields apply only after explicit account, field, and value confirmation through `plaidImportApplyDebtUpdatesFromAccountActivity` → `plaidImportApplyDebtUpdates_` → `updateDebtField`. Credit Left and Provider Available Credit stay derived or informational. `debt_import.js` stays shadow-only. Compatibility apply functions may remain; Connected does not present **Apply Selected Updates**.
- **Connected** bank accounts are connection and mapping management: Connect, Reload, mapping, reconnect, and disconnect. **Import Data** opens Account activity, where you can preview provider data and confirm any balance changes. Debt Connected manages institution connection, mapping, reload, reconnect, and disconnect. Debt **Import Data** opens Debt activity with Connected provider / Plaid selected and preserves the triggering institution/account. Connected is not the CSV/PDF import surface. Optional provider data does not create a Data Readiness action by itself.
- Data Readiness treats a valid current monthly CashCompass value as Current even when provider evidence is stale, unmatched, or unused.

### Current in-progress work

- Keep CSV and Plaid distinct inside Account activity.
- Do not enable CSV paste for customers until the Account activity CSV workflow is accepted as complete.
- Do not start Property valuations or a second provider-apply workflow in this cluster. Houses → Update remains the only manual house-value entry path; do not present an empty Property valuations button or drawer.

### Next implementation slices

These are planned, not complete:

- **a. CSV enablement and full Account activity workflow** — turn on Paste CSV only after preview, link, apply, and ignore coverage is accepted in the drawer.
- **b. Debt provider/file review and explicit apply** — later sources (CSV/OFX/PDF) wait for Balance-preview parity. Connected Import Data already opens Debt activity. `debt_import.js` stays shadow-only. Provider facts must not write `INPUT - Debts` until the user confirms in Debt activity.
- **c. Property valuations drawer** — returns when an external evidence source is implemented. Until then, Houses → Update remains the only manual house-value entry path. Do not present an empty drawer or a second manual valuation form. No live listing APIs in this slice. No new house valuation source and no Zillow/Redfin scraping.
- **e. Remaining E\*TRADE accounts** — **Laith Etrade Account** and **Lutfi Etrade Account** have no production customer import tab. Keep each as its **own** partition. Do not group them. Do **not** enable Lutfi Etrade. **Etrade Cisco - RSU/ESPP** and **Etrade Cisco - Future** stay separate INPUT identities and are filled together only from **E\*TRADE Cisco Statement — RSU/ESPP + Future**. **Samer Etrade Account** monthly value + Unified holdings is runtime-validated.
- **e3. Laith 529** and **Lutfi 529** — remain **manual investment Update/Add** until a reliable source is available. No 529 import adapter. Planning → Education is the saved-input surface for these exact accounts; do not invent a second Education import page. Forecasts stay deferred.

### Deferred / future work

- **f. Optional Zillow/Redfin or uploaded valuation evidence** — provider-neutral property evidence only if later approved. No live Zillow/Redfin APIs are in the current product.
- **g. Remaining investment imports** — Production customer import path for remaining E\*TRADE accounts (**Laith Etrade Account**, **Lutfi Etrade Account**; client-statement PDF/OCR **deferred**); **Laith 529** and **Lutfi 529** stay manual until a reliable source exists; any account without a reliable supported export stays deferred. The combined **E\*TRADE Cisco Statement — RSU/ESPP + Future** monthly-value profile is complete. **Samer Etrade Account** monthly value + Unified holdings is runtime-validated and is not a remaining build. **401K Account** blank-month Apply is implemented in source; Central runtime proof is **deferred**. **Lutfi Robinhood** eligibility and runtime validation are **on hold**. **Charles Schwab - Personal** holdings Apply is runtime-validated; blank-only monthly INPUT **October** validation is **deferred**. **Samer Robinhood**, **M1 Account - Gmail**, **M1 Account - yahoo**, **Charles Schwab - Personal**, and **Stash Account** detailed holdings are no longer in this remaining list. Robinhood → Unified stays deferred. Stash does not gain monthly INPUT writes in this sequence. No auto-mapping and no silent Apply.
- **h. Income, debt payoff, HELOC, mortgage, tax, and portfolio decision features** — a **separate** decision track, not an import prerequisite. Residual Rolling Financial Plan / Multi-Broker Portfolio Intelligence ranking, Whole-Household Debt Freedom Planner, and related north-star work do not interrupt the activity-drawer sequence. See **Decision roadmap** for the debt-free North Star, implemented household payoff comparison, and remaining cash-model items **1–7** (honest commitments vs bank cash first; HELOC-use later). Performance work stays separate. **LATER** remaining HELOC-use / mortgage-acceleration / debt-to-retirement after those items. A round extra such as $400/month is illustrative only, not a target. The modeled $11,008.65 / $11,066.68 gap is not verified bank cash loss.
- **i. Education forecasts** — Planning → Education currently saves inputs only. Coverage, overlap, and projection math stay deferred. Do not mix 529 balances back into Retirement investable assets.
- **j. 401K Account Central proof** — blank-month ending-balance Apply already exists in source. Occupied cells, including explicit $0, must not be overwritten. Owner will run Central Preview/Apply later. Do not treat this as current in-progress.
- **k. Lutfi Robinhood** — CSV eligibility and runtime validation in the existing Portfolio activity drawer are **on hold**. Do not copy **Samer Robinhood** proof onto this account. Do not treat this as current in-progress.
- **l. Charles Schwab - Personal October monthly validation** — holdings Apply is already runtime-validated. Blank-only `INPUT - Investments` fill for October is **deferred**. Occupied cells, including explicit $0, must not be overwritten. Do not treat this as current in-progress.

---

## Current status (2026-09-09)

**Completed:**

- ✅ **Golden/Canonical engineering convergence** — `AdoptGolden = 0` for the audited families (Operational, Financial Ledger, SYS, Special); remaining diffs are intentional (KeepCentral / ProductDecision / IgnoreNoise). See `GOLDEN_WORKBOOK.md`, `WORKBOOK_PARITY_CHECKLIST.md`.
- ✅ **Validator Phase 1** — read-only Golden↔Central formatting parity + recommendation engine + scoped family runners, admin-gated and default-off. See `VALIDATOR_ARCHITECTURE.md`.
- ✅ **Central migration Phase 1** — user-facing paths resolve the correct workbook via `getUserSpreadsheet_()` (no `getActiveSpreadsheet()` null bugs on the audited paths).
- ✅ **Validator Phase 2 + Test Harness / Release Readiness foundation** — Provisioning, Workbook Drift, Schema Evolution V1, the formal schema, Formula / Conditional-Formatting / Named-Range modules, aggregate Workbook Health, the disposable-workbook harness, required non-performance scenario packs, and the bounded Validation console are complete and runtime-proven through isolated Central `@141`.
- ✅ **P0 Documentation Cleanup / Project Stabilization** — closed 2026-07-20 after synchronized documentation, ProductDecision closeout, Central Tier-2 verification, the full Recovery 6F matrix, and two-track isolated `@114` blank/fresh plus representative populated-workbook runtime validation.
- ✅ **Unified-source bounded smoke + signed-currency polish** — after creating a safety copy, the same source was pushed to the bounded Apps Script project. Overview loaded materially faster; sampled balances, Upcoming, Bills, weekly change, and several pages reconciled; no rollback was required. Negative deltas now render as `-$…` consistently, with bounded runtime proof and permanent dashboard regression coverage.
- ✅ **House Financial Accuracy V1** — commit `96d0ebe` is on `origin/main`. Additive final `Linked Property` debt schema, Loan/HELOC-only managed links, actual selected-year Cash Flow loan payments, fail-closed ambiguity guards, and after-financing Property Performance totals passed exact isolated Central `@145` run `20260722-124210-bc23` (27/27 assertions, Restricted sharing, verified Trash) and a user-approved bounded comparison made under a workbook backup. Existing Overview values, property equity, rent, and operating expenses remained unchanged; no Harness run targeted the bounded workbook.
- ✅ **Financial Integrity Phase 3** — commit `9b97c4d` is on `origin/main`. The approved active-owned-position basis, shared Planner/Rolling/Dashboard path, five read-only audits, canonical History freshness, and Release Readiness inventory passed isolated Validation `@156` suite `20260722-164849-6081` 53/53 with all safety gates and verified Trash.
- ✅ **Performance Planner percentile gate for `@318`** — exact-owner campaign `PERF-e75d61db-7f46-446b-a4cd-93c84e893a8a`, bound to source `8aa4bf5bf58259598289d79368eea944e015d43e`, isolated `@318`, and Release Readiness run `RR-18146129-6e3c-4389-8599-01cbb627b95d`, passed 20/20 pairs and 40 Planner executions. First, repeat, and combined p50/p95 were 12.890/16.773 s, 12.350/16.034 s, and 12.600/16.773 s against the ratified 30/60 s budgets. All fixtures were Restricted, all cleanups were verified, and the suite recorded `PASS`, `ACCEPT`, `releaseEligible: true`, and `budgetRatified: true`. The owning overall run was intentionally archived `NOT_READY` because unrelated required suites were not run; the disposable runner returned OFF.
- ✅ **Cross-flow performance measurement `4d` on `@319`** — diagnostic Populated Dashboard V9 run `FR-47ef0c44-68c8-4cff-a745-828677acf353` passed every browser assertion with Restricted single-owner sharing and verified Trash cleanup. Ordinary Bank Save acknowledged in 1 ms and completed in 8.332 s; 12 loaded-navigation samples measured 17/18 ms p50/p95; representative populated Overview after Planner history completed in 11.776 s. Navigation and Overview were within candidate targets. Save acknowledgement passed, while the 6 s completion miss opened the now-complete `4f` follow-up below.
- ✅ **Ordinary Save investigation `4f` on `@322`** — Populated Dashboard V10 run `FR-afc35e3b-77ff-4c91-88cb-88f28c55fa0f` passed 24/24 with five exact Saves, Restricted single-owner sharing, zero browser errors, and verified Trash cleanup. Same-call workbook and Bank/SYS read-context reuse reduced completion p50/p95 from 11.060/17.568 s to 6.520/9.418 s; acknowledgement p95 was 1 ms. The strict 6 s completion budget remains a documented near-miss and is not claimed passed. The investigation/justified optimization is closed; no required history, synchronization, or immutable audit stage is weakened.
- ✅ **Combined UX closeout `3e`–`3i` and `3m` on isolated `@325`** — Properties context, Activity filters/narrow layout, Setup progress/next action, contextual Help, medium/390px composition, form readiness, and customer language now share permanent Dashboard regressions. Populated run `FR-51e0f9a0-0d1b-4049-9eea-36b1107a0976` passed 24/24 on `@324`; First-Run run `FR-78d9e3b6-a907-4959-bbca-db0966f623f1` passed 16/16 on `@325`. Both used Restricted single-owner disposable workbooks and verified Trash cleanup. The only source difference between those deployments is the First-Run copy-contract correction found by the initial clean run. Beta stayed `@106`; bounded was untouched. `3j` remains a separate accessibility task.
- ✅ **Tracked Manage loading truth `REG-065` on isolated `@326`** — Bank, Investment, and House Manage views now show loading or retryable failure before considering a confirmed empty result. Populated run `FR-91155508-65ef-436c-9e3a-fb46fe4177ad` passed 24/24 with Restricted single-owner sharing, zero failed assertions, and verified Trash cleanup; the user visually confirmed the corrected transition. Genuine new workbooks still route to Add new only after a successful empty response.
- ✅ **Retirement selected-first performance `4g` / `REG-066` on isolated `@328`** — Overview's authoritative selected payload paints immediately while two alternatives background-load through stale-response-safe read-only paths. Populated V11 run `FR-72b047d7-4f26-469a-9287-2bfda293023e` passed 25/25; selected/all-comparison timings improved from 8.626/13.167 s at `@327` to 1 ms/5.648 s, with Restricted sharing, verified cleanup, and user visual approval.
- ✅ **Money-format consistency `3n` / `REG-067` on isolated `@331`** — normal-path finite money now uses grouped `$x.xx` with signs before `$`; percentages, counts, ages, dates, numeric-entry behavior, stored values, schemas, and writers are unchanged. Populated V12 run `FR-f7719f23-9248-41fa-9f5c-7327db963ce3` passed 26/26, including the cross-surface money sweep and clean console, with Restricted single-owner sharing and verified cleanup. Source commit `d1278ef` is on `origin/main`. Beta stayed `@106`; bounded was untouched.
- ✅ **Debt Edit/Rename convergence `3o.1` / `REG-068` on isolated `@334`** — user validation correctly rejected the initial two-save interaction on `@332`. The corrected contract uses one **Save changes** action for account name and every other debt field; the server keeps the Central-safe user lock, linked Cash Flow updates, rollback, and Activity evidence behind that action. The first corrected run on `@333` failed closed on the inherited null document-lock assumption and verified Trash cleanup; the permanent Central-lock regression and `@334` fix followed. Diagnostic Populated run `FR-2abc5049-2b4a-4f3b-b938-10f78ddc9244` passed 26/26, including a real rename-and-restore through Save changes, both immutable rename events, clean console, Restricted sharing, and verified cleanup. Residual House, Income, and Debt implementation-language leaks remain removed. Beta stayed `@106`; bounded was untouched.
- ✅ **Bank Account Edit/Rename/lifecycle convergence `3o.2` / `REG-069` through isolated `@338`** — Manage now exposes one **Edit → Save changes** action for Account name, Type, Use policy, Priority, Available now, and Minimum buffer; Update remains the dated-balance workflow. A guarded coordinator updates the existing `SYS - Accounts` row and every matching Bank history block under a Central-safe user lock, preserving month values, formulas, import staging, `External Account Id`, and immutable Activity history, with stale/duplicate/ambiguous-history guards and rollback. Inactive inventory and Reactivate complete the lifecycle. Populated retry `FR-02e19b9d-9757-4847-afe0-55fd5a03be32` on `@335` passed the exact Bank rename/restore plus Stop/Reactivate assertion and Activity labels before an unrelated credit-card correction timed out after Apps Script `HTTP 0`; the marker-verified fixture was then explicitly trashed and state returned to `active: null`. Shared presentation behavior is recorded separately under completed `3p` / `REG-070`. Beta stayed `@106`; bounded was untouched.
- ✅ **Shared dynamic changed-column fit `3p` / `REG-070` on isolated `@341`** — one best-effort helper now fits every text or numeric column changed by supported Debt, Bill, Bank, Investment, House, and Income add/edit/rename/value-save paths, including linked Cash Flow columns. It adds a 24 px rendering gutter, caps width at 1000 px, and never converts a presentation failure into a failed financial/entity write. Disposable Bills integrity run `20260807-154251-d5e9` passed 14/14 in 24 s, including linked Payee, large formatted currency, and exact-gutter assertions; the fixture was trashed and the runner returned OFF. Manual sheet edits and unrelated non-entity writers remain outside this app-triggered contract. Beta stayed `@106`; bounded was untouched.
- ✅ **Investment Edit/Rename/lifecycle convergence `3o.3` / `REG-071` on isolated `@343`** — Manage now uses one Edit/Save for Account name and Type, guarded stable-row Stop/Reactivate, and a current-year-plus-active-SYS predicate so older-year-only names such as Lending Club appear under Inactive rather than masquerading as current editable accounts. Populated run `FR-ec5cf708-d20a-4bd2-a539-2a3cc139aefc` passed 26/26, including Investment rename/restore and Stop/Reactivate, with Restricted single-owner sharing, zero browser errors, verified Trash cleanup, and `active: null`. The user visually confirmed name propagation in `INPUT - Investments` and `SYS - Assets`. Beta stayed `@106`; bounded was untouched.
- ✅ **Tracked-editor single-entry cleanup `REG-072` on isolated `@352`** — House, Bank Account, and Investment Manage views no longer repeat the primary **Add new** action already provided by their segmented mode control. Manage retains only lifecycle-specific controls such as Edit, Stop tracking, Show inactive, Reactivate, and guarded import tools. Permanent Dashboard UX coverage enforces one standard Add entry point, the full local suite passes, and the owner visually approved the common-source presentation on the bounded app. No writer, formula, financial rule, workbook schema, or workbook data changed. Central Beta stayed `@106`.
- ✅ **Bills lifecycle convergence** — commit `bb20008` is on `origin/main`. Bills now use CashCompass-owned confirmations, counted inactive discovery, exact preserved-row Reactivate with stale/duplicate guards, Add refusal for active or inactive identities, and non-monetary `bill_reactivate` evidence. The Bills Regression suite passed on isolated Central `@387` with verified fixture cleanup and the runner OFF; the owner also completed bounded review. Central Beta stayed `@106`.
- ✅ **House tracking/recovery lifecycle convergence** — commit `0bf7610` is on `origin/main`. Stop tracking preserves House Values, House Assets, the `HOUSES - <name>` history sheet, linked-debt evidence, and immutable Activity; counted inactive discovery and exact stale/duplicate-safe Reactivate restore the same logical House. Isolated Central `@391` passed 2/2 House Financial Accuracy scenarios and 50/50 assertions with both Restricted fixtures TRASHED and the runner OFF. House metadata Edit/Rename is a separate open product gap.
- ✅ **Income tracking/recovery lifecycle convergence** — commit `cdbef99` is on `origin/main`. Current income, Add income, and Manage income now separate ordinary review, creation, and lifecycle maintenance; Stop preserves all Cash Flow values/history, explicit Reactivate changes only the guarded Active cells, Add refuses an inactive logical identity, and `income_reactivate` remains non-monetary evidence. Permanent local lifecycle and Dashboard UX regressions pass. This exact final source has owner acceptance and full local regression evidence; no post-change isolated Income writer run is claimed. Income Edit/Rename remains separately unclaimed.
- ✅ **CashCompass confirmation and inactive-recovery consistency** — customer-facing web actions no longer depend on browser-native `alert`, `confirm`, or `prompt`. One CashCompass-owned confirmation surface covers the reviewed Stop/Reactivate/Skip actions. Bank, Debt, Investment, House, Bill, and Income recovery affordances start hidden, appear only for an authoritative positive inactive count, remain hidden for zero or unknown/error, and collapse after the last reactivation. Administrative `SpreadsheetApp.getUi()` utilities are not customer browser dialogs and remain outside this closure.
- ✅ **Multi-Broker Portfolio Foundation v1** — commit `e52645f` on `origin/main`. Canonical contracts in `investment_portfolio_foundation.js` and `investment_adapters.js`; Robinhood production path unchanged; synthetic regression suite `test:portfolio-foundation`. Authoritative model: `MULTI_BROKER_PORTFOLIO_DATA_MODEL.md`.
- ✅ **Bounded Unified Holdings Apply (superseded 2026-10-01)** — Preview → Review → explicit confirmation → Apply writes detailed holdings to **`SYS - Investment Holdings Unified`** only. Runtime-validated customer paths: **M1 Account - Gmail**, **M1 Account - yahoo**, **Charles Schwab - Personal**, **Stash Account**, and **Samer Etrade Account**. **Samer Robinhood** remains on `SYS - Investment Activity` + derived `SYS - Investment Holdings`; Robinhood → Unified is deferred. **Lutfi Robinhood** is not covered by that proof. **Stash Account** Apply does not update monthly `INPUT - Investments`. **Charles Schwab - Personal** may fill a blank INPUT statement month only; that monthly **October** validation is deferred. The combined **E\*TRADE Cisco Statement — RSU/ESPP + Future** monthly-value profile is complete and is not a Unified holdings path. **Samer Etrade Account** monthly value + Unified holdings is runtime-validated (owner Central Preview/Apply of the real client statement). **Laith Etrade Account**, **Lutfi Etrade Account**, **Lutfi Robinhood**, **Laith 529**, **Lutfi 529**, and any account without a reliable supported export remain deferred. No silent Apply.
- ✅ **SYS sheet repository audit (read-only — local engineering)** — complete inventory of all 16 `SYS -` sheets in `test/fixtures/sys-sheet-audit-inventory.json`; Robinhood holdings trace; unified schema verification; cleanup classifications (`KEEP_ACTIVE` / `KEEP_EMPTY_RESERVED`; zero `SAFE_REMOVAL_CANDIDATE`). Regressions: `test:sys-sheet-audit`. No workbook writes/deletes/renames/migrations.
- ✅ **SYS sheet runtime snapshot diagnostic (read-only — local engineering)** — admin entry points `adminGetSysSheetRuntimeSnapshot()` / `adminUiGetSysSheetRuntimeSnapshot()` and Validator `vtRunSysSheetRuntimeSnapshot(spreadsheetId)` report exists/rows/headers/formula flags/safe focus metadata without exposing body values. Schema fixture + regressions: `test:sys-sheet-runtime-snapshot`. **Pending:** owner push and bounded-workbook runtime run to resolve live M1 row counts and cash display.
- ✅ **E*TRADE Source Inspection (documentation only)** — **complete** 2026-08-28. Owner-supplied sources inspected outside Git: **Transactions CSV** (activity), **Expanded Positions PDF** (open lots), **Gains & Losses PDF** (realized closed lots for a selected closing-date period only). Authoritative mapping: `ETRADE_SOURCE_MAPPING.md`. Structured Positions/Gains CSV availability **remains unresolved**. No adapter, persistence, or workbook changes.

**Now / next:**

- **Frozen Planning checkpoint:** **Overview FROZEN · This Week / RFP-3 kernel
  FROZEN · 30/90-day post-decision safety PROVEN · Planning foundation STABLE.**
  Commit `9a6cb96` contains the canonical required-first/exact-once plan,
  recurrence and payment-evidence corrections, independent reserve and Balanced-
  pacing protections, gross current-cash 30/90-day solvency checks, and the
  accepted Overview/This Week presentation. **Rolling Debt Payoff already
  exists.** **Debt Overview strategy comparison** (minimum-only / avalanche /
  snowball) is a completed hypothetical overlay on that frozen surface:
  committed, Central-tested with blank ($0.00), $1,000, and rejected negative
  input; it does not write and does not establish affordability. The optional
  Cisco bonus overlay is committed (`5425be7`) and Central-tested. Do not reopen
  ordinary Overview UX or the frozen This Week kernel. Debt Overview
  now uses the supported extra automatically for a monthly extra-payoff
  recommendation and a next-dollar use of that extra (local tests; Central
  proof separate); the optional hypothetical extra field is not auto-filled.
  Next *decision* work is Decision-roadmap cash-model items **1–7** on Debt
  Overview (next: item 2 remaining bank-cash walk; mixed-walk guard in source). Do not treat the modeled
  $11,008.65 / $11,066.68 commitments gap as verified bank cash loss. Do not create a second
  planner. A round extra such as $400/month is illustrative only. Performance
  replay stays separate. See **Decision roadmap**.
- **Completed lifecycle cluster:** Bills, House tracking/recovery, and Income
  tracking/recovery are complete. Safe soft-delete existed before full recovery
  parity; the completed contract now includes counted inactive discovery,
  explicit Reactivate of the preserved identity, duplicate/stale protection,
  Activity evidence, CashCompass confirmation, and zero-count hiding. House
  metadata Edit/Rename remains a separate `3o` gap; Income Edit/Rename is not
  claimed by the tracking/recovery closure.
- **Authority boundary:** the frozen checkpoint certifies calculation semantics,
  not institution-current balances. The existing manual facts are known stale.
  This next slice does not silently switch Planning authority, execute payments,
  or broadly import transactions. Any authority migration requires a later
  explicit checkpoint.
- **Current milestone cluster:** **Connected Accounts — Plaid Import, Review, and
  Controlled Apply, with Account activity as the Bank CSV/Plaid review host.**
  See **Activity architecture status (2026-09-19)** for completed vs planned
  slices. Trial backend revision `cashcompass-plaid-backend-00006-lgd` and
  isolated Central `@403` established read-only import and comparison.
  **Bounded runtime has proven controlled Debt Apply** (Chase / Credit Card - SW:
  Current Balance and Credit Limit) through the canonical `updateDebtField`
  writer with server-side revalidation, Activity Log provenance `source=PLAID`,
  and review-table refresh without full reconnect.   **Bank Current balance apply lives in Account activity** through
  `plaidImportApplyCashUpdatesFromAccountActivity`. Connected bank **Import Data**
  opens that drawer; the duplicate Connected bank apply UI is removed. **Investment Apply**
  remains out of scope for this cluster. **PLAID IS A REVIEWED IMPORT CHANNEL,
  NOT A FILE IMPORT:** Plaid retrieves candidate data; CSV/PDF stay file
  adapters in the domain activity drawer. CashCompass previews values, the user
  selects approved fields, and Apply writes only through reviewed canonical
  writers; no silent overwrite. Central remains on GCP Default, Beta stays
  `@106`, bounded deployment is owner-operated, Sandbox remains intact, and
  `cashcompass-application` remains **PREPARED BUT UNATTACHED / PARKED**.
  Existing Part 2A-1 through 2A-5 remain enabling foundation, not
  production-ready Planning authority for all domains.
- **E*TRADE customer import (2026-10-01):** One Portfolio activity picker profile, **E\*TRADE Cisco Statement — RSU/ESPP + Future**, imports one `ETRADE_CLIENT_STATEMENT_PDF` into two independent monthly-value proposals: **Etrade Cisco - RSU/ESPP** (`BROKERAGE_ACCOUNT_VALUE`) and **Etrade Cisco - Future** (`POTENTIAL_UNVESTED_STOCK_PLAN`). One E*TRADE/Morgan Stanley PDF supports both Cisco backend accounts. Statement dates including `8/31/26` normalize correctly. PDF text extraction uses the existing browser pdf.js path. Grant-detail $0 values, hypothetical-plan $0 values, holdings sums, and brokerage value reuse are excluded. Apply writes only `INPUT - Investments`. No holdings, CSCO shares, tax lots, transactions, dividends, or `SYS - Investment Activity` rows are created. Activity logging uses `LOG - Activity`. Central no-write runtime validation passed with the real statement. The two standalone Cisco picker entries were removed because the combined profile replaces them. Do not create a combined backend account named `Etrade Cisco - RSU/ESPP + Future`. The Future value is not vested and is not current brokerage holdings. **Samer Etrade Account** monthly value + Unified holdings from the same client-statement PDF type is runtime-validated (owner Central Preview/Apply of the real client statement), using the selected picker identity only. Statement activity, dividends, tax lots, and realized gains are not imported. **Laith Etrade Account**, **Lutfi Etrade Account**, **Lutfi Robinhood**, **Laith 529**, **Lutfi 529**, and any account without a reliable supported export remain deferred. Keep each as its own partition. Transactions CSV / Positions / Gains parsers and labs are not a production drawer path except this Cisco statement profile and the Samer brokerage holdings/monthly path. Source mapping: `ETRADE_SOURCE_MAPPING.md`.
  **Unified holdings Apply** is runtime-validated for **M1 Account - Gmail**, **M1 Account - yahoo**, **Charles Schwab - Personal**, **Stash Account**, and **Samer Etrade Account**. **Samer Robinhood** still writes Activity + derived `SYS - Investment Holdings` only; Robinhood → Unified is not started.
  Broader direction: `MULTI_BROKER_PORTFOLIO_INTELLIGENCE.md` Phase 1.
- **SYS sheet cleanup (audit-first):** repository audit + runtime snapshot diagnostic are complete locally. **Next:** owner runs `adminGetSysSheetRuntimeSnapshot()` on the bounded workbook after push; then cleanup decisions follow inventory classifications — no sheet deletion based on empty state alone. See `test/fixtures/sys-sheet-audit-inventory.json`.
- **Open lifecycle-adjacent gaps:** House metadata Edit/Rename remains required
  before broad Beta. Income Edit/Rename is a known unclaimed capability and must
  be explicitly scoped or deferred; it is not part of the completed
  Stop/Reactivate contract. Financial follow-up `5n` remains a separate
  reporting-basis audit and closes only on its own reconciliation criteria.
- Customer-facing operations/support/privacy work (`6a`–`6f`) and the broad
  `3j` responsive/accessibility closeout remain deferred, not waived. Beta
  remains `@106`; bounded deployment and workbook control remain with the user.
- **Independent advocate gate added 2026-07-23:** the approved isolated interactive writer journey confirmed P1 trust defects in formatted bank-amount replacement, Income/Setup classification consistency, Bills Pay handoff/occurrence feedback, and normal-path implementation terminology. The bank replacement defect is runtime-closed on isolated `@175`, the Income/Setup fix on `@176`/`@178`, the contained language/responsive wave on `@177`, `REG-017` on `@179`, exact-owner `REG-015` on `@181`, readiness-refresh `REG-019` on `@182`, Bills completion semantics on `@193`, controlled failure evidence through `@203`, and Retirement runtime truth on `@211`. The last formal advocate score is **8.3/10** pending a fresh full-score run. Medium/narrow replay and accessibility remain open. No Beta, mapped-user, Golden, or configured-default workbook was used by the Harness; bounded inspection remained user-controlled. These findings are sequenced in `TODO.md → UX Backlog (Version 1) → Independent advocate priorities`.
- **Tracked-editor consistency polish completed 2026-07-24:** Bills use **Due · Add · Manage**. Houses, Bank Accounts, Investments, and Debts use **Update · Add · Manage**, with explicit Setup Add/Manage handoffs, responsive active-item inventories, and a shared UI layer for mode selection, list rendering, focus, and empty states. Update is Save-only; Manage is the single lifecycle-maintenance surface for guarded Stop tracking. Bank CSV and Connected provider review live in **Account activity** under Manage; Connected remains connection management and provider retrieval, not the CSV/PDF import surface. First-Run V4 run `FR-a1df6d9b-c123-4759-b08e-438d4047bf4c` passed 10/10 and Populated V3 run `FR-158bd6a2-bcb9-41b3-addc-180369266010` passed 13/13 on isolated Central `@195`, each with Restricted single-owner sharing, zero browser errors, and verified Trash cleanup.
- **Activity correction elevated to the broad-Beta gate 2026-07-26:** Activity must distinguish audit evidence from correctable financial operations. The first slice (`5g`) replaces the misleading Remove-for-every-row presentation with an **Action** column, shows **Remove donation** only for eligible Donation rows, exposes no action control for Planner/email/import or other unsupported rows, and preserves the server-side donation-only rejection. Later slices add immutable, precondition-gated correction for Quick Add, linked Bill occurrences, Upcoming payments/lifecycle, and compound House Expenses; entity lifecycle events route to their owning Manage workflow and system/import rows remain audit-only. Full scope and estimates: `FULL_BETA_REMAINING_PLAN.md → 5g–5m`; safety contract: `TODO.md → Activity — Correction / reverse transaction`.
- **Isolated `@196` advocate reconciliation:** `5g` passed interactively. The read-only **7.2/10** run is evidence-limited and does not replace the formal writer-inclusive **8.3/10** score. The resulting Beta work is mapped as `3l` Overview health prerequisite/freshness trust, expanded `3j` programmatic labels and target sizes, `3m` form readiness/customer language, plus `3b`, `3c`, `3h`, and `3i`; `2d` is now closed as `REG-026`. Each fix must add or extend the exact permanent UI/server/browser regression described in `FULL_BETA_REMAINING_PLAN.md`; generic page-load coverage is not sufficient.
- **Isolated `@197` Overview trust closure:** First-Run V5 run `FR-23fd31cb-df7b-4f2e-8202-586e70254af0` passed 11/11 and Populated V4 run `FR-9a7b266a-681e-467d-8489-cf8218be666f` passed 14/14. Both used a new Restricted, single-owner disposable workbook, passed `health_prerequisite_truth`, recorded zero errors, and verified exact-fixture Trash cleanup. The console-owned disposable-runner flag returned to **OFF**. Beta remained `@106`; no bounded, mapped-user, configured-default, Golden, or administrator workbook was a writer target.
- **Then:** execute the remaining score-by-score program in `TODO.md → Advocate 10/10 score-improvement program`: controlled error/safety journeys → transition/language cleanup → page-level ease/navigation/visual polish → responsive/accessibility → exact-candidate rescore. Each criterion requires isolated runtime evidence and an advocate rescore before closure. The core Bills decision and payment journey are no longer open.
- **Remaining performance work:** `4a`–`4g` are complete for their current evidence candidates. Any source or deployment change before the frozen-candidate `8b` gate requires a fresh Performance replay because exact-candidate evidence cannot be inherited.
- **Release policy:** CashCompass is **quality-gated, not date-gated**. A small supervised cohort may validate work during P1–P3, but a broad Beta Release Candidate must satisfy `BETA_10_OUT_OF_10_PLAN.md`: score ≥95/100, no dimension below 9/10, no unresolved Severity 1 or Severity 2 defect, and every non-negotiable release gate passing.

---

## Reconciled remaining-work inventory (2026-08-23)

Import and review sequencing is superseded by **Activity architecture status
(2026-09-19)** above. This table remains the broader Beta inventory. Detailed
IDs and estimates remain in `FULL_BETA_REMAINING_PLAN.md`.

| Category | Item | Current status | Broad-Beta blocker? | Dependency / timing |
|---|---|---|---|---|
| A — current milestone | Credit Card Import Correctness Boundaries | In progress: inactive-target refusal and caller-independent OFX APR applicability are implemented with permanent local/registered regressions; representative real-institution export inspection remains pending | Yes, for the customer import milestone | Inspect one approved real institution export before customer workflow work |
| A — current milestone | Cash + Credit Card Import / Refresh customer slice | Foundation exists in Part 2A-1 through 2A-5; production-ready import does not | Yes | After correctness boundaries and real-export inspection; revolving debt first, bank/cash second, shadow-only |
| B — Beta readiness | Responsive/accessibility closeout `3j` and final UI consistency audit `3q` | Open | Yes | After intended UI changes; before `8a` freeze |
| B — Beta readiness | Safe correction families `5j`–`5m` | Direct Quick Add/Donation correction is complete; Bill, Upcoming, House Expense, and audit disposition remain | Yes | Return after the current import correctness milestone |
| B — Beta readiness | Final financial/workbook/recovery proof `5a`–`5f`, `5n` | Open | Yes | Exact candidate; includes orphan/recovery disposition and unified-source bounded-safety evidence |
| B — Beta readiness | Operations/support/privacy `6a`–`6f` | Open | Yes | May advance in parallel with runtime waits |
| B — Beta readiness | Monetization-ready policy/architecture `7a`–`7f` | Open; no billing activation | Yes under the current release plan | Before final advocate/release gate; may advance in parallel |
| B — Beta readiness | Freeze/evidence/score `8a`–`8f`, `3k`; cohort/promotion `9a`–`9e` | Open | Yes | Last: exact candidate, ≥95/100, no dimension below 9, then supervised cohort and explicit promotion approval |
| C — known product gap | House metadata Edit/Rename | Open; tracking/recovery is complete | Yes under current `3o` broad-Beta scope | Separate focused slice; do not reopen House Stop/Reactivate |
| C — known product gap | Income Edit/Rename | Not claimed; tracking/recovery is complete | Decision required before freeze: implement or explicitly defer | Scope separately from Stop/Reactivate |
| C — known product gap | Central planner-email debounce/trigger noise | Open historical Central design issue; no financial-data impact | Must be dispositioned in known limitations/operations; implementation priority depends on cohort impact | Re-qualify before implementation; do not mix into import work |
| C — known product gap | AutoPay creation of a missing exact Cash Flow payee row | Open product/financial decision; current behavior fails closed to manual handling | No unless cohort evidence promotes it | Separate higher-risk Bills decision; not part of completed lifecycle |
| D — deferred strategic | Residual `RFP-4`/`RFP-5`, shared sheet-write utilities, Income Expected/Due, Money Plan Phase 2, debt aliases/merge, refresh awareness | Deferred | No, except exact evidence already represented elsewhere | Re-qualify after current Beta-critical work |
| E — future/north star | **Complete financial decision engine** (source-neutral evidence → history → explainable payoff/investment recommendations), plus Strategic Capital Allocation, Whole-Household Debt Freedom Planner, **Multi-Broker Portfolio Intelligence** (`MULTI_BROKER_PORTFOLIO_INTELLIGENCE.md` Phases 1–8), rewards/spend optimization, recurring schedule/gap modeling, Recurring Bill & Subscription Discovery, Property Value / AVM Refresh, broader transaction/provider ingestion, Chat/Assistant, billing activation | Sequenced separately from import: strategy comparison, Cisco bonus overlay, Type-grouped minimums, and Slice 4 snapshot-aware timeline **complete**; extra estimate, next-dollar comparison, household keep-cash vs rollover, P&I/escrow paths, and Debt Overview UI cleanup in source (Central end-to-end validation pending for those earlier items); **NEXT** is Decision-roadmap cash-model items **1–7** (item 2 remaining bank-cash walk; mixed-walk guard in source; item 5 open). The modeled $11,066.68 shortfall is not verified actual monthly loss | No | Does not interrupt the Import / Refresh cluster, frozen This Week / RFP-3, Rolling Debt Payoff, performance replay, or bounded-workbook safety. Additional imports are **not** a prerequisite. See **Decision roadmap** and **Complete financial decision engine**. Current account list and statuses: Activity architecture inventory (2026-10-01). Combined **E\*TRADE Cisco Statement — RSU/ESPP + Future** monthly-value import is complete. **Samer Etrade Account** monthly value + Unified holdings is runtime-validated. **Laith Etrade Account**, **Lutfi Etrade Account**, **Lutfi Robinhood**, **Laith 529**, **Lutfi 529**, and any account without a reliable supported export remain deferred. **401K Account** blank-month Apply is implemented in source; Central runtime proof is deferred. |
| F — obsolete/stale | Bills/House/Income recovery listed as open; native browser confirmation migration listed as open; zero-count recovery listed as missing; old Bank Import Step 2a “not started”; old bounded deployment cleanup item | Closed or superseded | No | Retain only as clearly labeled history |

The Planning Overview and This Week / RFP-3 kernel remain frozen. **Rolling Debt
Payoff** already exists. **Debt Overview strategy comparison** and the optional
Cisco bonus overlay are completed hypothetical overlays (not affordability
recommendations and not writes). Next decision work is Decision-roadmap cash-model items **1–7**
on that same Debt Overview surface, starting with item **2** remaining bank-cash
walk (mixed-walk guard in source; item **5** open). The displayed $11,008.65 / $11,066.68 gap is not
verified bank cash loss. Import work improves the quality
and freshness of facts they consume; it does not authorize another UX redesign,
an authority switch, or a second product design. Additional imports are **not**
a prerequisite for the **Decision roadmap**. Performance work stays separate.

---

## Broad invited-Beta forecast

**Calendar requires rebaseline.** The former 2026-09-24 target and 2026-10-02
contingency boundary are retained only as historical planning references, not
current commitments. Controlled Family Beta can continue for the existing
supervised cohort; it does not authorize a Central Beta or bounded deployment
change. Deferring `5j` changes the critical-path order, so a new decision date
must be based on measured compound-operation evidence after its focused redesign.

| Window | Planned scope and exit |
|---|---|
| Completed through Jul 27 | Closed HTTP 0 recovery, exact-candidate ownership, core Bills Pay, tracked-editor convergence, Activity action truth, Overview prerequisite/freshness trust, unattended browser orchestration, controlled Bank/Debt loading, Bill Skip/Stop safety, and Retirement runtime through isolated `@211`. Wave 1 is complete. |
| Completed early Jul 28–29 | Closed `5h` durable correction identity/preconditions and `5i` direct Cash Flow/Donation correction through commits `d040a34` and `16b6a8f`; isolated Central advanced only to `@240`, while Beta remained `@106` and bounded remained user-controlled. |
| Completed through Jul 31 | Closed UX `3c`, `3a`, and `3b` in `7c0e2ac`, `be76bdb`, and `3e2db4f`; isolated Central advanced to `@298`, while Beta remained `@106` and bounded remained user-controlled. |
| Completed Aug 1 | Closed `REG-041` styled Bill Skip and `REG-042` Bills Due source authority in `433bfed`; user-verified on isolated Central `@299`, while Beta and bounded remained unchanged. |
| Completed Aug 5 | Closed `4a`–`4c`, `4e`, and `4f` for source `8aa4bf5` on isolated `@318`; exact-owner Performance passed 20/20 with ratified Planner p50/p95 budgets, Restricted fixtures, verified cleanup, Beta `@106`, and bounded untouched. |
| Completed Aug 6 | Closed combined UX items `3e`–`3i` and `3m` on isolated `@325`; Populated 24/24 and First-Run 16/16 passed with Restricted fixtures and verified cleanup. |
| Completed Aug 22 | House Stop/Reactivate is runtime-complete on isolated `@391`: 2/2 scenarios, 50/50 assertions, both Restricted fixtures TRASHED, runner OFF, and the shared confirmation visible from every workspace. |
| Completed Aug 23 | Commit `cdbef99` completes Income Stop/Reactivate, Current/Add/Manage separation, uniform CashCompass confirmation behavior, and authoritative zero-count inactive-recovery controls. Full local regressions pass; no final isolated Income writer run is claimed. |
| Current milestone | Cash + Credit Card Import / Refresh, starting with Credit Card Import Correctness Boundaries, permanent regressions, and one representative real institution OFX/QFX inspection before a customer vertical slice. |
| Candidate preparation | Close financial/workbook/recovery proof `5a`–`5f`, operations/support `6a`–`6f`, and monetization-ready architecture `7a`–`7f`. |
| Frozen candidate | Complete `8a`–`8f`, the exact-candidate advocate rerun `3k`, and full Release Readiness; rerun Performance under `8b` if the frozen source/deployment differs from `8aa4bf5` / `@318`. |
| Promotion | Complete `9a`–`9e`: five-to-seven-day supervised cohort, final scorecard, go/no-go, and separately approved Beta promotion. |

Any failed financial, safety, privacy, performance, Severity 1/2, ≥95/100, or
no-dimension-below-9 gate moves the eventual decision. Assumptions and full exit evidence
are maintained in `PROJECT_CONTEXT.md → Beta delivery forecast` and
`BETA_10_OUT_OF_10_PLAN.md`. Execution IDs, estimates, the critical path, and
parallel work lanes are maintained in `FULL_BETA_REMAINING_PLAN.md`.

---

## Focused Beta execution sequence

This is the operating order from the current state to broad invited Beta. Work
one numbered wave at a time. A discovery from a later wave is recorded in the
appropriate plan but does not interrupt the active wave unless it is a Severity
1/2 defect or blocks the active work. Every fix must receive exact regression
coverage and isolated evidence before its item closes.

### Wave 1 — Trust foundation

**Wave complete on isolated `@211`.**

1. ~~`1f` — establish guarded unattended browser-suite orchestration.~~
   **Complete on isolated `@201`; First-Run and Populated suites self-started
   under the fixed disposable identity with verified cleanup (`REG-022`).**
2. ~~`1c` — prove Bank/Debt stale, failure, retry, disabled-action, and recovery
   behavior.~~ **Complete on isolated `@203`; Populated V5 16/16 PASS.**
3. ~~`1d` — prove Skip and Stop tracking consequences, confirmations, preserved
   history, stale protection, and cleanup.~~ **Complete on isolated `@206`;
   Populated V6 17/17 PASS (`REG-024`).**
4. ~~`1e` — prove Retirement not-ready guidance and ready-state results.~~
   **Complete on isolated `@211`; First-Run V6 12/12 and Populated V7 18/18
   PASS (`REG-025`).**

**Exit:** all four items pass permanent regressions and isolated runtime
validation. Do not begin Activity correction implementation before this exit.

### Wave 2 — Daily-task language

**Complete in commit `168a49b`; exact-candidate Central replay remains part of
the final release evidence wave rather than an open implementation item.**

1. ~~`2d` — state Quick Add add/update/replace behavior precisely.~~
   **Complete with `REG-026`: Quick Add explicitly says the entered
   amount is added to the selected-month total and does not replace an existing
   amount.**
2. ~~`2e` — state Upcoming Dismiss consequences and preserved history
   precisely.~~ **Complete with `REG-027`: the action surface,
   success message, and Help say Dismiss records no payment, changes no Cash
   Flow value, and preserves the Upcoming row plus Activity history.**

**Exit:** copy contracts pass Dashboard UX assertions and the applicable
interactive journey.

Measured result: the original **1–2 day** combined placeholder closed in about
**0.5 focused hour** after audit showed both production behaviors were already
correct. Future language/cosmetic items with an existing regression home start
at **1–3 focused hours**; runtime queues and external review are tracked
separately from engineering effort.

### Wave 3 — Safe Activity correction

1. `5h` — establish the production-wide end-to-end financial operation envelope:
   one server-generated `operationId` for the complete action, one `eventId` per
   Activity row, versioned target descriptors and before/after state, preview,
   exact-state preconditions, and an immutable correction event. Reuse the
   existing Quick Add UUID/workbook/CAS seams; do not migrate Activity columns.
2. `5i` — direct Cash Flow correction. **Complete in commit `16b6a8f`.**
   The Activity Action column exposes **Change amount** and **Remove entry**
   only for eligible direct Quick Add and Donation operations. Preview and the
   locked writer restore recorded before-state; created rows require a complete
   untouched-row fingerprint; optional credit-card balance is part of the same
   preflight; linked, legacy, changed, or already-corrected operations fail
   closed. The original event becomes non-actionable **Reversed** and a separate
   non-actionable correction event is appended. Final isolated Central `@218`
   run `FR-34e460e8-9421-47f8-a59f-9f3319070483` passed 19/19 with `REG-031`
   completion-state reconciliation and verified cleanup. Subsequent manual use
   exposed `REG-032`–`REG-039`; their contained language, feedback,
   eventual-consistency, latency, date, and full-sequence fixes pass the local
   suite and isolated Central `@223`. Guarded run
   `FR-f78afc2b-7807-4d72-83b1-b30ea398062f` passed 19/19 with newest, middle,
   earlier, and post-correction reversal, later-value preservation,
   same-target receipt retirement, zero browser errors, and verified Trash
   cleanup. The final compact **Change amount / Remove entry** design, positive
   customer expense amounts, eligible Donation correction, and same-page
   refreshed values then passed clean isolated `@240` run
   `FR-d75843e0-486e-4faa-8967-05ee40b73e25` 21/21 in 383.006 s with verified
   cleanup.
3. `5j` — Bill payment, Skip, and AutoPay occurrence correction — **deferred for later redesign**.
4. `5k` — Upcoming payment/lifecycle correction.
5. `5l` — compound House Expense and optional Cash Flow correction.
6. `5m` — entity events route to Manage; Planner/email/import remain
   audit-only; complete permanent evidence.

**Exit:** each supported family corrects atomically or fails closed on a
harness-created disposable workbook; original Activity evidence remains intact.

**Audit rebaseline (2026-07-27):** the pre-audit 12.5–25-day placeholder assumed
a new accounting platform. Source inspection found Quick Add already has an
operation UUID, workbook identity, before/after receipt, lock, and compare/set
inspection; Upcoming and House also retain stable target evidence. The
end-to-end program is now **7–12 focused days including integrated runtime
validation**. Begin `5h` with a one-day cap, review the envelope, and re-estimate
before `5i`. The forecast keeps the recovered margin as quality contingency.

### Wave 4 — Page-by-page UX closeout

Complete in this order:

1. `3a` — loading states — **✅ complete in `be76bdb` through isolated Central `@294` read-only validation and permanent automated coverage**.
2. `3b` — empty/error and guided-Add states — **✅ complete in `3e2db4f` through isolated Central `@298`, guarded First-Run 14/14 baseline, fresh-workbook visual confirmation of the contextual Upcoming/Bills refinements, and permanent automated coverage**.
3. `3c` — Debt destination relationships — **✅ complete in `7c0e2ac` through isolated Central `@293` and user-approved visual validation**.
4. `3e` — Properties context.
5. `3f` — Activity filters and responsive review.
6. `3g` — Setup progress and recommended next step.
7. `3h` — Help and contextual links.
8. `3i` — medium-width visual balance.
9. `3m` — form readiness and remaining customer language.
10. `3j` — programmatic labels, keyboard/focus, target sizes, contrast,
    reduced motion, and desktop/medium/390px evidence.
11. `3q` — final cross-surface UI consistency audit after intended UI changes
    are complete and before candidate freeze. Compare equivalent pages for
    Current/Add/Manage structure, action placement, lifecycle terminology,
    CashCompass confirmations, loading/empty/error states, focus, and responsive
    behavior; resolve or explicitly document every divergence.

**Exit:** no unresolved Severity 1/2 UX defect and every advocate category has a
documented path to at least 9/10. The final score remains deferred until the
candidate is frozen.

### Wave 5 — Financial, workbook, and recovery proof

Complete `5a`–`5f`: exact-candidate Financial Integrity, fixture matrix, workbook
visual review, orphan/recovery disposition, and unified-source bounded-safety
evidence.

**Exit:** all release-critical financial/workbook gates pass without using the
bounded workbook as a test target.

### Wave 6 — Performance and candidate preparation

1. `4a`–`4c` — **complete** through isolated `@317` with chart retirement,
   Dashboard-format batching, and snapshot optimization proved.
2. `4f` — **complete on isolated `@322`**; ordinary Save p50/p95 improved from 11.060/17.568 s to 6.520/9.418 s, with the strict 6 s budget retained as an explicit near-miss;
   initial Overview plus provisioning/first-create evidence is already captured.
3. `4e`–`4f` — **complete for `8aa4bf5` / `@318`** with 20/20 exact-owner
   pairs and ratified 30/60 s Planner budgets.
4. Finish all candidate prerequisites, then freeze once. Rerun the Performance
   suite under `8b` if the frozen source/deployment differs.

**Exit:** performance is a passing exact-candidate gate, not diagnostic evidence.

### Parallel lane — Operations and product foundation

Advance `6a`–`6f` and `7a`–`7f` only during runtime waits and review gaps. This
lane must not interrupt Waves 1–6, but must finish before the final advocate and
go/no-go verdict.

### Wave 7 — Frozen candidate and final gate

Complete `8a`–`8f` plus `3k`: freeze exact identity, run every required suite,
resolve warnings, run the full writer-inclusive advocate scorecard, confirm no
Severity 1/2 defects, and archive the reproducible READY verdict and rollback
target.

**Exit:** weighted readiness is at least 95/100, no dimension is below 9/10, and
every non-negotiable gate passes.

### Wave 8 — Supervised cohort and launch decision

Complete `9a`–`9e`: prepare the cohort, observe for five to seven calendar days,
repair and revalidate defects, make the broad-Beta go/no-go decision, and promote
Central Beta only after separate explicit approval. The bounded deployment
remains user-controlled.

**Focused-effort forecast:** **34–50 working days best case** or **47–74
conservatively**, with operations/product work parallelized, plus the five-to-
seven-day cohort and any repair cycle. Dates never override a failed gate.

---

## Priority stack (P0–P4)

### Priority 0 — Project stabilization — ✅ complete 2026-07-20

- **Documentation** — keep architecture docs, roadmap, and standards in sync with the current state (this milestone).
- **Regression Discovery (process)** — every meaningful bug fix / feature / schema / dashboard / financial-calc change runs the **Regression Discovery Policy** and appends the reusable **Regression Discovery** prompt block (`REGRESSION_SUITE_PLAN.md → Regression Discovery Policy` + `§A`) so test coverage grows as the product evolves.
- **Product decisions — ✅ current P0 inventory resolved.** The final known P0 item, Settings header/body typography, was ratified 2026-07-20 as 16pt / 14pt and implemented first-create only. Future Validator discoveries follow the normal record-and-defer rule.
- **Beta readiness — ✅ stabilization evidence complete.** On isolated Central `@114`, the canonical blank/fresh pass and a Central-owned representative populated fixture both passed Setup, navigation, editor gating, first-run/populated rendering, Help, and broad workspace checks without console warnings. This closes the stabilization slice; remaining Beta-Gate work stays sequenced under P1 evidence, P2 financial truth, P3 experience/performance, and the final 10/10 Release Candidate gate.
- **Central resolver verification — ✅ static Tier-2 sweep closed 2026-07-20.** All Central user-facing production paths use `getUserSpreadsheet_()`; remaining direct active-spreadsheet calls are intentionally confined to the resolver's bound fallback, bound-only utilities, developer Test Setup, and the harness safety guard.
- **Recovery Validation 6F — ✅ P0 complete 2026-07-20.** Full disposable-account matrix passed, including MEDIUM auto-adopt ON; flags OFF and fixture gate removed. Read-only orphan detection remains P1.

### Priority 1 — Validator Phase 2 + Test Harness / Regression Runner

*(P0 closed 2026-07-20; P1 Release Readiness infrastructure and non-performance evidence are complete. The exact-owner Performance Planner percentile gate closed for `8aa4bf5` / isolated `@318` on 2026-08-05; the full product/final-verdict gate remains open because unrelated exact-candidate suites and scenarios are still required. Other P1 recovery follow-ups—including read-only orphan detection, 6D.2b Create New Workbook, and 6E.2 Admin Set Mapping—remain separately tracked and are not claimed complete here. Detail: `VALIDATOR_ARCHITECTURE.md → §10 Phase 2` (the judge) and `TEST_HARNESS_ARCHITECTURE.md` (the writer), with `REGRESSION_SCENARIOS.md`, `RELEASE_READINESS.md`, and the quality gate in `BETA_10_OUT_OF_10_PLAN.md`.)*

**Sequenced milestone order** (the Validator is the read-only **judge**; the Test Harness is the developer-only **writer/mutator** that drives scenarios against disposable workbooks and asks the Validator to confirm nothing broke):

1. **Validator Phase 2 / Workbook Health — ✅ dedicated runtime evidence complete; isolated Central `@122` PASS 2026-07-21.** The formal schema registry, targeted Formula validation, Conditional-Formatting validation, thin Named-Range validation, Provisioning, Drift, and aggregate Workbook Health ran on a Restricted populated disposable fixture. The first `@121` run safely exposed 25 advisory formula findings: 24 valid Google Sheets-normalized single-cell `SUM` shapes and one Debt fixture row-order defect. Narrow fixes plus permanent regressions were deployed at `@122`; confirmation run `20260721-120759-5dc2` returned aggregate Health PASS with zero warnings, 9/9 functional assertions, CURRENT/FULLY_CURRENT schema, Restricted sharing, and verified Trash cleanup (160.338 s). Beta stayed `@106`; the bounded workbook was untouched.
2. **Test Harness foundation** — **✅ V1 done.** *(disposable-workbook lifecycle + fail-closed guard + `assertDisposableTarget_` + single SMOKE scenario `SMOKE-PROVISION-DONATION` + report; editor runners `testRunSmoke()` / `testRunSmokeTrash()` and the console Test Harness card — `TEST_HARNESS_ARCHITECTURE.md`)*
3. **Disposable populated-fixture hardening** — **✅ complete; isolated Central `@117` PASS 2026-07-21.** Central created a Restricted, owner-only fixture under the intentional `drive.file` boundary; the harness seeded representative Bank / Investment / House / Debt / Bills / Income / Upcoming / Retirement data, passed 9/9 functional assertions plus Provisioning/Schema/Drift checks, and verified Trash cleanup by Drive read-back. Every write received the disposable spreadsheet explicitly; owner/bounded workbooks were untouched. The 119.7-second harness duration is recorded as test-infrastructure performance evidence, not a product-flow regression.
4. **Scenario packs — ✅ Performance percentile evidence complete for `@318`; other final-candidate replay remains.** The historical exact `@141` evidence run passed First-Run UX, Populated Dashboard, Recovery Live, Workbook Health, and 13/13 server checks. On 2026-08-05, exact-owner Performance campaign `PERF-e75d61db-7f46-446b-a4cd-93c84e893a8a` passed 20/20 pairs and ratified the Planner budgets for source `8aa4bf5` on isolated `@318`. The production-path audit remains enforced by `npm test`; `8b` must rerun stale suites after any final-candidate change.
5. **Release Readiness gate — ✅ orchestration/runtime controls and `@318` Performance proof complete; full verdict still open.** The single Validation console starts, resumes, pauses, and finalizes bounded runs; each writer check creates and safely trashes its own disposable workbook; browser evidence is accepted only for the exact source/deployment candidate; compact evidence is archived; and a console-owned Harness flag returns OFF at finalization. Run `RR-18146129-6e3c-4389-8599-01cbb627b95d` recorded Performance PASS/Verified, then intentionally archived `NOT_READY` because First-Run, Populated Dashboard, Recovery Live, and 24 required server checks were not part of the performance-only run. The disposable runner is OFF.
6. **Validation & Testing admin console — ✅ Release Readiness controls complete.** Workbook Health, the suite inventory, guarded browser adapters, resumable bounded checks, saved status, privacy-safe evidence export, and final READY/NOT READY controls now start and end from the single console.

**Latest completed item:** `RFP-6a`, the broker-activity and holdings foundation,
passed isolated disposable runtime proof on Central `@351`. Run
`20260814-070625-5dbc` passed both integration scenarios and 40/40 assertions in
136.0 seconds; both Restricted fixtures passed provisioning and drift checks,
were verified Trashed, and the disposable runner is OFF. The activity proof
includes safe exclusion of Robinhood's blank disclaimer footer while preserving
fail-closed rejection of genuine undated transactions. It adds
preview-first Robinhood CSV import for explicitly designated
**Income-Producing Accounts**, a duplicate-safe normalized activity ledger, and
derived holdings reconciliation. Options, unrelated holdings, brokerage fees,
and cash-administration rows are excluded; raw CSV is not retained; `INPUT -
Investments` remains the account-total authority. This slice does not yet issue
Hold/Add/Reduce/Sell advice or execute trades.

The owner subsequently pushed and deployed this source to the bounded app and
completed the first real import. It saved 104 Samer Robinhood activities and
produced JEPQ, QQQ, QQQI, and SPYI holdings that reconcile to the later broker
view after the next weekly purchases and dividend reinvestment. This is bounded
acceptance evidence, not Harness evidence; the bounded workbook was never used
as a test target by Codex.

Post-proof foundation commit `529ce88` adds the account-first Portfolio activity
drawer, editable recurring plans that remain separate from imported facts, and
checkpointed ticker review. A ticker marked as not part of the portfolio for now
stays quiet for already reviewed history, returns after a later purchase, and
does not retroactively import activity behind its boundary if later included.
The owner reviewed and accepted the bounded presentation. This is a common-source
foundation extension; it is not retroactively claimed as isolated `@351` evidence.

**RFP-3 / This Week — complete and frozen.** The read-only Capital Allocation
Queue and weekly recommendation engine exist. They use an in-memory read model
with two classes: hard constraints such as obligations, protected cash, and
debt minimums; and ranked discretionary candidates such as extra debt,
Income-Producing Account funding, reserve restoration, or waiting. Every result
must be deterministic, provenance-backed, confidence-labeled, and exactly
reconciled. They may not transfer funds, place trades, post payments, or write
recommendations into the workbook. **Do not change this frozen kernel.** The
next *decision* slice after in-source next-dollar comparison is **later HELOC /
mortgage-acceleration work**
(**Decision roadmap**), not a new This Week allocation engine. Import/Plaid
coverage remains a separate track.

**RFP-3a complete on isolated Central `@353`:** the first contained slice defines the
spreadsheet-scoped read-only fact seam and pure Capital Allocation Queue kernel.
It emits hard constraints and stable discretionary candidates but deliberately
does not rank or allocate them. Account buffers and Do Not Touch cash are
protected, every active positive-balance debt remains eligible regardless of
APR, Income-Producing funding stays account-scoped, holding cash is explicit,
and unsupported timing/reconciliation inputs fail closed through data-quality
findings. Permanent local regressions pass, and isolated run
`20260814-112123-c4fd` passed its PURE scenario and 16/16 assertions in 5.7 s
with Provisioning/Drift PASS, verified Trash cleanup, and the runner returned
OFF. Ranking and allocation were delivered in the completed, **frozen** RFP-3b
kernel. Do not reopen that slice.

**RFP-3 Part 1 Capital Deployment Pace candidate:** the optimizer no longer
hands every dollar above the hard reserve to the ranker. A disclosed preferred
liquidity target first caps the current-period deployment budget. `BALANCED`
adds the greatest of one normalized month of forecast operating outflows,
monthly active-debt service, or monthly property contingency, plus configured
stability/volatility/event cushions; `LIQUIDITY_FIRST` retains more and
`AGGRESSIVE_DEBT_REDUCTION` can deploy more without breaching the hard floor.
The existing Robinhood policy floor, reserve restoration, source protection,
and serial APR avalanche are unchanged. Same-week proposal identity and
confirmed/awaiting period deductions prevent additive refreshes when tracking
inputs are supplied. Capital above preferred liquidity is only potential
capacity. The approved calendar-month Balanced tranche is the lesser of that
potential excess and the calculated Balanced liquidity cushion, reduced by
confirmed and awaiting-confirmation optional deployment. It is a maximum, never
a target or fixed percentage. The final recommendation is constrained again by
required uses, account protections, the hard reserve, preferred liquidity, and
post-decision 30/90-day coverage using current cash only. Missing cushion inputs
fail closed as `PACING_DATA_REQUIRED`; cash-yield ordering remains explicitly
deferred as `CASH_YIELD_DATA_REQUIRED`.

**Pre-travel Planning checkpoint — 2026-08-18:** Overview and Debt have reached
an owner-accepted, stable customer-facing checkpoint. The user performed bounded
visual testing and confirmed the current presentation looked correct. This is
visual acceptance, not Codex writer evidence and not final financial
certification. Current checkpoint evidence is: required payments this month
`$21,980.49`; already covered `$20,322.08`; still to cover `$1,658.41`; extra
payoff `$41,895.78`; remaining debt payments this month `$43,554.19`; current
credit-card debt `$98,712.16`; expected card debt after the recommendation
`$55,827.97`; potentially available over time `$90,117.54`; recommended extra
now `$41,895.78`; and `$48,221.76` staged for future decisions. The actionable
required items shown were Southwest `$988.41` due Aug 22, CitiAA `$270.00` due
Aug 28, and Meriwest `$400.00` due Aug 28. The recommendation applies
`$39,790.53` to pay off Amex and `$2,105.25` as extra CitiAA payoff, with
`$1,193.72/month` expected to be freed only after the Amex payoff is confirmed.
These figures are checkpoint evidence, never hard-coded future expectations.

Checkpoint status is **Overview UX: ACCEPTED / STABLE CHECKPOINT** and **Debt
UX: ACCEPTED / STABLE CHECKPOINT**. **Financial safety certification is PASS /
COMPLETE (2026-08-21)**. The canonical fail-closed packet proves account
buffers, current requirements, next-30-day and next-90-day gross obligations,
hard reserve, preferred liquidity, staged capital, current-cash-only coverage,
recurrence correctness, unique obligation ownership, payment-evidence
deduplication, and canonical Overview/Debt reconciliation. Isolated Central
`@387` passed 2/2 scenarios and 124/124 assertions with Restricted Provisioning
and Drift PASS, both fixtures TRASHED, and the runner OFF. A genuine financial
correctness defect may reopen a frozen surface when necessary; cosmetic
preference alone may not.
Final bounded reconciliation confirmed that the `$41,818.31` protected reserve
is the net floor after a capped `$83,636.61` forecast-income offset from
`$125,454.92` gross obligations, while the independent current-cash test uses
the full gross amount. Post-decision cash of `$133,010.14` leaves `$7,555.22`
headroom (`1.06x`), so optional deployment requires no unreceived future income.
Checkpoint `9a6cb96` is committed and pushed. Import / Refresh remains a
**separate** track under the debt-risk-first sequence in
`PART_2A_FINANCIAL_FACTS_CONTRACT.md → §§11–15`. It is not a prerequisite for
the **Decision roadmap**. Next-dollar comparison is in source (Central proof
separate). The next *decision* slice is later HELOC / mortgage-acceleration work.

The same `@387` source also fixes a newly tracked AutoPay bill inheriting a
false prior-month overdue occurrence when its row-level effective date is
blank. Bills Due now uses the immutable `bill_add` creation month as a read-only
fallback before recurrence generation. Bills Regression passed 15/15 scenarios
and 123/123 assertions with every Restricted fixture TRASHED; the runner
returned OFF.

**RFP-3b completed checkpoint (implementation detail retained):** the deterministic kernel
now orders required actions, a rolling 90-day operating reserve, account-buffer
restoration, extra debt by APR, confirmed Income-Producing funding pace, and explicit held cash; caps extra principal
after same-week minimums; and reconciles every cash use to ending cash. A
read-only **This Week** experience renders the weekly ledger, ranked choices,
blockers, protected cash, and a current-week-only monthly rollup as Planning's
default tool. Planning uses one selector: This week, Rolling
debt payoff, Debt overview, Retirement, Purchase simulator, and Education. The legacy Next
Actions reader/panel remains compatible, while its routes and Setup completion
resolve to This week → Overview; the common app has no alternate Planning URL.
The Bills occurrence
reader has an explicit no-write mode, so plan reads cannot trigger AutoPay.
Variable Bills use their saved estimates as protected required amounts with one
visible estimate warning; a genuinely missing estimate still fails closed. The
90-day reserve includes future Bills, debt minimums, Upcoming expenses, and an
irregular-property contingency,
offset by estimated recurring income without treating future income as current
cash or dropping below a one-month
operating floor.
Episodic healthcare Bills may remain at $0 when no expense is scheduled. Debt
minimums represented by tracked Bill aliases are counted once. Recurring gross
rent supplies property income; Bills/debts/Upcoming own scheduled mortgages,
HOA, management, insurance, utilities, tax, cleaning, and warranty costs once.
Only trailing Repair/Maintenance/Appliance/Other history, net of matching
Upcoming items, supplies additional property contingency. The aggregate
Property Performance gap is not used in this forecast.
The default view presents grouped household and plan cards, keeps zero-dollar
choices under What waits, and moves the full ledger behind calculation details.
Recurring investment contributions recorded through Bills are separated from
household Bills and displayed for review without double counting. Samer
Robinhood receives a distinct user-defined `$500/week` `POLICY_FLOOR`; its
scheduled contribution fulfills that policy, while acceleration above it remains
optional. Higher APR debt alone cannot pause the floor. An override requires an
exact liquidity or solvency violation and names the violated constraint. Future
normal-policy payments are disclosed separately from the operating reserve.
All positive revolving balances receive remaining goal money from highest APR to
lowest with no arbitrary cutoff; loans are compared using relative economics.
Delivery 1
adds the Capital Source Ladder, deterministic contribution redirection,
After Action → Next Dollar recomputation, released-minimum snowballing, and a
Why-not comparison. Stopping M1 funding, reviewing an in-kind transfer, and
reviewing a taxable sell/redeploy are distinct; sales remain `TAX_DATA_REQUIRED`.
The current correction adds recommendation lifecycle state: current actions are
`PROPOSED`, while projected payoff effects, released minimums, and the next plan
remain `AWAITING_CONFIRMATION` until refreshed balances confirm them;
`CONFIRMED` and `SUPERSEDED` are reserved lifecycle states. Eligible Cash
Sources exposes every account's balance, Use Policy, minimum buffer, usable
amount, Planning Role, and inclusion decision, and prominently warns when an
eligible positive-balance account has a $0 protected buffer.
The Part 1 freeze blocks rather than silently overrides a Samer
Ally `DO_NOT_TOUCH` mismatch, keeps children-owned cash protected, explains the
exact Robinhood policy-floor override and reserve surplus, removes behavioral APR
thresholds, keeps a 25% unknown-property-repair contingency floor,
requires visible stable identity for brokerage pools, and removes retirement or
custodial assets from actionable Capital Source Ladder candidates.
The final source is committed as `9a6cb96`; isolated Central `@387`, owner
visual acceptance, and the 30/90-day proof close this RFP-3b foundation.

**Rolling Financial Plan sequence:** `RFP-1` read-only contract → `RFP-2`
optional funding-purpose metadata → `RFP-6a` broker activity/holdings foundation
(prioritized after granular data arrived) → `RFP-3` read-only recommendation
engine **complete and frozen** → `RFP-4` completed **This Week** decision detail
with deterministic **Why not?** counterfactuals → `RFP-5` disposable-workbook
and isolated runtime proof. **Next remaining import slices** (separate track):
remaining E\*TRADE accounts (**Laith Etrade Account**, **Lutfi Etrade Account**;
client-statement PDF/OCR deferred); **Laith 529** and **Lutfi 529** stay manual;
any account without a reliable supported export stays deferred. Combined
**E\*TRADE Cisco Statement — RSU/ESPP + Future** monthly-value import is
complete. **Samer Etrade Account** monthly value + Unified holdings is
runtime-validated and is not a remaining build. **401K Account** blank-month
Apply is implemented in source; Central runtime proof is deferred. **Lutfi
Robinhood** eligibility and runtime validation are on hold. **Samer Robinhood**,
**M1 Account - Gmail**, **M1 Account - yahoo**, **Charles Schwab - Personal**
detailed holdings, and **Stash Account** detailed holdings are
runtime-validated. Schwab monthly blank-only INPUT fill **October** validation
is deferred. Stash does not write monthly INPUT. Robinhood → Unified remains
deferred. Broader multi-broker direction:
`MULTI_BROKER_PORTFOLIO_INTELLIGENCE.md` Phase 1. `RFP-6b` allocation analysis
and `RFP-7` tax-lot analysis are later portfolio layers (Phases 5–6 of that
doc); the household plan must work without either. Each slice has a separate
review and commit boundary. Existing Rolling Debt Payoff behavior stays
unchanged until a reviewed composition seam is introduced, and no slice may
automatically transfer cash, sell securities, or post debt payments. The next
*decision* slice after in-source next-dollar comparison is later HELOC /
mortgage-acceleration work (**Decision
roadmap**); it does not wait on remaining import slices.

`RFP-6c` is the product-wide data-import framework follow-up. It extracts the
safe workflow established by the Robinhood adapter—source detection,
account/entity mapping, Preview, validation, confirmation, provenance/as-of
status, import history, duplicate reporting, actionable row-level errors,
audit/rollback, and safe overlapping re-imports—for reuse by Investments, Bank
Accounts, Debts, Bills, Income, Houses/valuations, and future domains. Each
domain keeps its own normalized contract, business rules, permissions, and
adapter registry; brokerage trades, bank transactions, balances, bills, and
property valuations are not forced into one universal schema. **Samer Robinhood** remains
the first runtime-validated adapter; **M1 Account - Gmail**, **M1 Account - yahoo**,
**Charles Schwab - Personal**, and **Stash Account** now use Portfolio activity PDF
Apply for Unified holdings. Combined **E\*TRADE Cisco Statement — RSU/ESPP + Future**
monthly-value import is complete. **Samer Etrade Account** monthly value + Unified holdings is runtime-validated.
**Lutfi Etrade Account**, **Laith Etrade Account**,
**Lutfi Robinhood**,
**Laith 529**, **Lutfi 529**,
bank exports, valuation sources, and
other approved formats are added incrementally. Raw source files remain
non-retained by default. Any future direct provider connection requires its own
read-only security, consent, token-storage, privacy, and support review. This
work does not block the base household plan or expand the current `RFP-6a`
runtime-validation boundary.

**RFP-6c sequencing clarification (2026-08-21):** RFP-6c is reusable import
infrastructure, not authority to ingest every domain at once. The canonical
long-term order is revolving debt → bank/cash → loans/mortgages → investment
accounts → holdings/tax-aware data → Bills, income, property, retirement, known
commitments, and targeted transaction evidence → later authority migration.
See `PART_2A_FINANCIAL_FACTS_CONTRACT.md → §§11–15`. Where the older RFP-6c
adapter list appears broader, this ordered Part 2A lifecycle controls
implementation.

### Part 2A normalized financial data foundation

- **2A-0 — Contracts:** complete in
  `PART_2A_IDENTITY_CONTRACT.md`. Authority and freshness are fact-level;
  Effective As Of and Observed At remain distinct; adapters never overwrite
  household policy.
- **2A-1 — Stable identity:** complete in commit `9dc7c5a`, with additive
  `SYS - Financial Accounts` and `SYS - Account Source Links` registries,
  adoption of existing Investment IDs, fail-closed owner/registration matching,
  source-scoped protected identifiers, and no Planning authority switch. Isolated
  Central `@356` run `20260815-115249-7301` passed 7/7 with verified cleanup.
- **2A-2 — Financial Facts Foundation:** complete on isolated Central `@357`. Adds
  lazy append-only `SYS - Financial Facts`; the original foundation/debt set is
  now 24 typed value contracts after Chase Phase A added `STATEMENT_BALANCE`; versioned
  provenance/freshness/selection policy, conflict-preserving current selection,
  decision-specific model/action confidence, legacy UNKNOWN-date representation,
  idempotent supersession, and an in-memory rebuildable projection. Part 1
  Planning remains authoritative; no persisted Current Facts sheet or production
  import is introduced. Two scenarios passed 25/25 assertions in 18.8 seconds
  with Provisioning/Drift PASS, both marker-verified fixtures verified TRASHED,
  and the disposable runner OFF. Contract: `PART_2A_FINANCIAL_FACTS_CONTRACT.md`.
- **2A-3 — First Authoritative Cash Import:** runtime-proven on isolated Central
  `@358`. Adds the
  source-neutral `CASH_EVIDENCE_V1` boundary, first OFX/QFX statement adapter,
  fail-closed account matching, deterministic Preview/Apply, append-only cash
  facts, sanitized `SYS - Import Runs`, exact timestamps, duplicate no-op,
  verified-manual fallback, exact currency-minor-unit shadow reconciliation
  separated from not-yet-decided planning materiality, and
  explicit cash-yield diagnostics. Planning remains on its existing reader.
  Run `20260816-200938-c001` passed the registered scenario and 24/24 assertions
  in 23.8 seconds with Provisioning/Drift PASS, verified Trash cleanup, and the
  disposable runner OFF. Real Ally/Bank of America exports remain unproven; no
  bounded evidence is claimed.
- **2A-4 — Authoritative Revolving Debt Import:** runtime-proven on isolated
  Central `@363`. Adds `DEBT_EVIDENCE_V1`, OFX/QFX and
  structured/manual adapters, separate debt/APR component facts, deterministic
  Preview/Apply, protected identity, granular balance/ranking/payment/payoff
  readiness, and shadow reconciliation. Planning APR is selected only when the
  source proves economic applicability to the carried balance; ambiguity stays
  Review Required. Current zero balances do not release minimums. Planning
  remains on `INPUT - Debts` and no authority switch is included. Run
  `20260817-074631-0fb6` passed 1/1 scenario and 33/33 assertions in 44.7 seconds
  with restricted sharing, Provisioning/Drift PASS, verified Trash cleanup, and
  the disposable runner OFF.
- **2A-5 — Data Refresh & Plan Readiness UI:** runtime-proven on isolated Central
  `@369`. Adds one compact
  Planning Overview status and a dedicated This Week → Data subview for cash and
  revolving-debt freshness, exact differences, actionable review items, and
  verified-manual carried-balance APR review. This is a shadow-only customer
  review surface; it does not change Part 1 calculations or Planning authority.
  The customer-state contract now distinguishes **Not connected**, **More data
  needed**, **Needs review**, and **Ready for review**; empty domains never render
  as `Ready 0 / 0`. Run `20260817-100909-59f7` passed 1/1 scenario and 35/35
  assertions in 29.8 seconds with Restricted sharing, Provisioning/Drift PASS, verified Trash
  cleanup, and the disposable runner OFF. Central Beta and the bounded workbook
  were untouched. Companion Capital Allocation run `20260817-102943-17fd`
  passed 2/2 scenarios and 99/99 assertions after the proposed/awaiting/confirmed
  customer-language correction, with both fixtures verified TRASHED.
  Deferred UX note: bounded testing showed that top-level **Planning → Cash**
  can be confused with the internal **Data → Cash** section. This does not
  reopen the frozen Overview/Debt checkpoint and is outside the next accuracy
  milestone; any future label change requires its own focused approval.
- **Planning foundation checkpoint after 2A-5:** Overview and Debt are frozen,
  30/90-day safety is proven, and calculation semantics are stable. Manually
  maintained cash/card facts are nevertheless known to be stale. Real customer
  Cash + Credit Card Import / Refresh is the current financial-facts accuracy
  milestone, initially shadow-only, with effective
  dates, freshness, provenance, and exact comparison against current Planning
  values. The combined authority switch,
  persisted Current Facts, payment execution, broad transaction import, and
  authority migration remain stopped behind later explicit review.
- **Canonical long-term import/data model:**
  `PART_2A_FINANCIAL_FACTS_CONTRACT.md → §§11–15` owns the shared evidence →
  normalization → stable-identity match → shadow comparison → review → later
  authority → recalculation lifecycle. The first slice does not cross the
  authority boundary. After revolving debt and cash, the planned order is
  loans/mortgages; investment accounts; holdings/tax-aware data; Bills/income/
  property/retirement/known commitments plus targeted transaction evidence;
  then a separately approved authority migration.

**Remaining broad-Beta sequence:** preserve the frozen Planning foundation;
open Cash + Credit Card Import / Refresh with the credit-card correctness
boundaries, regressions, and real-export inspection; then implement the reviewed
shadow-only customer slice. Close House metadata Edit/Rename and explicitly
scope or defer Income Edit/Rename without reopening their completed recovery
lifecycles. Retain residual `RFP-4`/`RFP-5` broader-experience and evidence work
as separate future items rather than reopening Overview/Debt UX; close `3j` and
the final `3q` consistency audit; return to deferred `5j`–`5m` correction
families; finish `5a`–`5f`/`5n` financial/workbook/recovery proof; finish
`6a`–`6f` operations and `7a`–`7f` product foundation; then complete
frozen-candidate evidence `8a`–`8f` plus advocate rerun `3k`, followed by
supervised cohort/promotion `9a`–`9e`.
Retirement runtime proof (`1e` / `REG-025`) is complete on isolated `@211`;
Bill Skip/Stop-tracking safety (`1d` / `REG-024`) remains complete on `@206`.
Preserve the exact-owner rule: diagnostic browser runs are never release
evidence, and a final candidate different from `8aa4bf5` / `@318` must rerun
Performance under `8b`. Preserve Beta `@106` plus the user-controlled bounded deployment.

### Priority 2 — Financial Model Accuracy — complete

**✅ House Financial Accuracy V1 complete 2026-07-22.** This product-model milestone followed Validator Phase 2 and closed before the broad Beta Release Candidate. Full scope and evidence are recorded below and in `HOUSE_FINANCIAL_ACCURACY_PLAN.md`.

- **House Financial Accuracy V1** — rental-property cash-flow accuracy now includes actual linked financing payments in Property Performance while preserving operating expenses and equity sources. Broader house-model expansion is deferred.
- **Financial Integrity Phase 3 — complete.** Commit `9b97c4d`; isolated Validation `@156` suite `20260722-164849-6081` passed 53/53. Planner, Rolling, Dashboard, History, and all five audits share and prove the authoritative active-owned-position basis.

### Priority 3 — Performance, finished-feeling UX, and scalability

- Beta-critical performance and experience pass before broad release: provisioning + dashboard/planner latency, bulk-API and caching passes, long-running-action feedback, terminology/loading consistency, responsive/accessibility review, and measured scale toward more users/workbooks.
- **Activity correction / recorded-payment correction — broad-Beta gate.** Execute
  `FULL_BETA_REMAINING_PLAN.md → 5g–5m`: truthful actions first, then immutable
  precondition-gated correction for direct Cash Flow, linked Bill occurrences,
  Upcoming, and compound House Expenses. A specific recorded occurrence may be
  corrected or reopened only when its affected state reconciles; preserve the
  original Activity event and append a correction event with before/after state.
- **Web Dashboard page-by-page polish** — execute the ordered `UX-01` through `UX-10` passes in `TODO.md → UX Backlog (Version 1)`, beginning with the Overview information architecture and balanced-grid pass. Each ID is a separate reviewable/validatable change; preserve calculations, schemas, and write behavior.
- **Tracked-editor navigation consistency — runtime-validated through isolated `@195`.** Long-lived financial items now use one recognizable hierarchy: Bills **Due · Add · Manage**; Houses / Bank Accounts / Investments / Debts **Update · Add · Manage**. Setup deep-links preserve whether the customer chose Add or Manage. Update is Save-only; Manage owns active-item inventories and guarded Stop tracking actions with confirmation. Bank import workflows are secondary Manage tools. Shared UI primitives prevent each asset editor from reimplementing mode, focus, list, and empty-state behavior; writers remain feature-specific. First-Run V4 passed 10/10 and Populated V3 passed 13/13 with zero browser errors, Restricted ownership, and verified Trash cleanup.
- **Final cross-surface UI consistency audit (`3q`) — required before `8a` freeze.** Re-inventory every equivalent app surface after all intended UI changes and verify shared navigation structure, action location, lifecycle wording, confirmation treatment, loading/empty/error states, focus/keyboard behavior, and desktop/medium/390px composition. Any divergence must be corrected or documented with a product reason and regression evidence; prior surface-by-surface passes do not waive this final sweep.
- **Independent advocate trust gate** — close the confirmed P1 Bank money-editor, Income/Setup truth, Bills Pay/occurrence feedback, and customer-language findings before claiming Core Experience or 10/10 UX readiness. Preserve the advocate as an independent evidence role and retest every writer fix only on a newly guarded disposable workbook.
- **Financial Plan refresh latency — Planner gate closed for `@318`; cross-flow measurement closed on `@319`; ordinary Save investigation closed on `@322`.** Isolated blank/fresh `@114` took 143 seconds; profiling and focused optimization through `@317` retired generated charts, reduced repeat `format_dashboard` from 18.303 s to 0.378 s, and reduced snapshot construction from 13.026 s to 4.867 s. Exact-owner `@318` campaign `PERF-e75d61db-7f46-446b-a4cd-93c84e893a8a` then passed 20/20 pairs against ratified 30/60 s budgets. V10 `@322` reduced ordinary Save completion p50/p95 from 11.060/17.568 s to 6.520/9.418 s and passed 24/24 functional assertions; the strict 6 s budget remains a documented near-miss. All fixtures were Restricted and cleanup-verified. `8b` reruns Performance if the final source/deployment differs.
- **10/10 Beta Release Candidate gate** — after P1 evidence, P2 financial truth, and P3 experience/performance work, run the exact candidate through the full scorecard and release gates in `BETA_10_OUT_OF_10_PLAN.md`. A supervised cohort may run earlier; broad or monetized beta does not.

### Priority 4 — Future features

- **Complete financial decision engine** *(north star; sequence in **Decision roadmap**; recorded 2026-09-17; does not interrupt import/Beta work)* — a source-neutral engine that uses current valid facts (manual or imported) to produce **explainable** payoff and investment recommendations. Next-dollar allocation comparison is in source (Central proof separate); remaining engine areas stay later. Additional imports are not a prerequisite. Existing M1, Robinhood, common investment drawer, Data readiness, frozen This Week, Rolling Debt Payoff, and bounded-workbook behavior stay as they are. One common drawer; provider-specific adapters behind it; no duplicate provider pages. Full areas: **Complete financial decision engine** below.
- **Multi-Broker Portfolio Intelligence** *(Foundation v1 complete; current
  account statuses are the Activity architecture inventory 2026-10-01;
  **Samer Robinhood**, **M1 Account - Gmail**, **M1 Account - yahoo**,
  **Charles Schwab - Personal**, and **Stash Account** are runtime-validated;
  combined **E\*TRADE Cisco Statement — RSU/ESPP + Future** monthly-value import
  is complete; **Samer Etrade Account** monthly value + Unified holdings is runtime-validated; **Laith Etrade Account**, **Lutfi Etrade Account**,
  **Lutfi Robinhood**, **Laith 529**, and **Lutfi 529** remain deferred)* — normalized multi-broker portfolio
  data and, later, recommendation-only cash-funding and reinvestment optimizers.
  Extends `RFP-6a` Robinhood foundation through source-agnostic adapters (Plaid
  optional). Robinhood remains **protected** from
  default sell-for-cash recommendations; tax-lot detail preserved where sources
  provide it; aggregate holdings alone are insufficient for optimization. Phases
  1–4 data; Phases 5–7 intelligence; Phase 8 execution out of scope until
  separately approved. Authoritative direction:
  `MULTI_BROKER_PORTFOLIO_INTELLIGENCE.md`.
- **Strategic Capital Allocation and Portfolio Growth** *(overarching north-star
  capability; **LATER** after the Decision roadmap NEXT/THEN slices; uses current
  valid facts and does not wait on remaining imports)* — continuously answer
  where the household's next available dollar should go across debt reduction,
  liquidity, strategic contributions, brokerage accounts, mortgages/term debt,
  property, retirement, taxes, and known commitments. Compare guaranteed
  interest avoided with uncertain return, liquidity value, tax, risk, timing,
  and optionality; pace only genuinely excess capital; and refresh the decision
  as facts change. Samer Robinhood remains a current approved strategic
  destination, not the ultimate objective: household portfolio allocation, tax
  placement, fees, risk, liquidity, income generation, retirement constraints,
  and financial independence control custodian choice. Confirmed released debt
  payments become new allocation capacity, while contribution redirects,
  in-kind transfers, and tax-aware sales remain distinct future paths.
  Canonical contract:
  `ROLLING_FINANCIAL_PLAN_DECISION_CONTRACT.md → Future north star — Strategic Capital Allocation and Portfolio Growth`.
- **Whole-Household Debt Freedom Planner** *(north-star capability; **LATER** on
  the Decision roadmap, integrated with Strategic Capital Allocation; uses
  current valid facts and does not wait on remaining imports)* — continuously construct the safest
  high-confidence path from today's next dollar to debt freedom across credit
  cards, HELOCs, mortgages, auto/personal/credit-union loans, and other debt.
  Compare More Liquidity, Balanced, Faster Debt-Free, and Custom strategies;
  answer five-year versus seven-year target questions; roll confirmed freed
  payments into the next best use; evaluate refinance/HELOC, investing,
  property-equity, and known liquidity-event tradeoffs; and continuously
  reforecast a confidence-labeled date as authoritative facts change. It may
  never accelerate the date by violating required obligations, liquidity,
  30/90-day safety, taxes, retirement restrictions/match economics, or other
  household protections. It is the liability/timeline view of the same
  next-dollar optimization, allowing portfolio growth to accelerate as
  expensive debt disappears. Canonical future contract:
  `ROLLING_FINANCIAL_PLAN_DECISION_CONTRACT.md → Future north star — Whole-Household Debt Freedom Planner`.
- **Credit Card Rewards & Spend Optimization** *(later phase, only after debt-data
  authority and debt optimization are complete)* — answer “Which credit card
  should I use for this purchase/category right now?” from reward multipliers,
  rotating categories, merchant restrictions, promo dates, caps, annual fees and
  statement credits, foreign-transaction fees, point valuation, revolving
  balances, expected payoff behavior, and interest risk. Safety is authoritative:
  rewards never override debt or interest risk. First exclude or penalize cards
  whose new spend is likely to revolve at expensive APR; only then rank net reward
  among financially safe cards and explain the winner. The future surface may say
  “Use Costco for gas this quarter” or “Do not use Southwest while its balance is
  revolving.” No schema, UI, or reward recommendation logic belongs in Part 2A.
- **Recurring Bill Schedule & Gap Modeling** *(later phase, only after current
  Part 2A data-authority and debt work)* — model bills and expenses that are
  monthly, every other month, every N months, quarterly, semiannual, annual,
  seasonal/custom-month, irregular-but-known, or one-time. Preserve three
  different meanings in every period: `0.00` means the schedule proves nothing
  is due; an amount means an actual or expected bill belongs in the period; blank
  or Unknown means Cash Compass lacks enough evidence and must not silently infer
  zero. Future rules should cover frequency/interval, due months and dates,
  expected versus actual amounts, start/end dates, next occurrence, exceptions,
  skips, and amount changes, with optional sinking-fund/accrual planning for large
  periodic costs. Historical actuals and future expectations remain separate.
  Prefer rendering derived zero values from the recurrence rule instead of
  physically filling workbook cells with artificial zero records. No recurrence
  schema, zero-fill behavior, sinking-fund logic, or UI change belongs in Part 2A.
- **Recurring Bill & Subscription Discovery** *(future capability, only after a
  proven safe source of transaction-level credit-card/bank evidence)* — normalize
  merchant/source evidence, detect plausible recurrence, compare it with existing
  Bills, and classify a candidate as a match, conflict, duplicate, stale amount or
  cadence, or possibly overlooked obligation. The customer reviews the supporting
  transactions near **Cash Flow → Bills** and may choose Add as bill, Link to an
  existing bill, Review/update, Ignore, Not recurring, or Review later. Stable
  pattern/evidence identity must retain resolved decisions so rejected suggestions
  do not repeatedly return. Imported patterns are discovery evidence, never Bill
  authority: CashCompass must not silently create, edit, deactivate, or reactivate
  a Bill or change its amount, cadence, due date, AutoPay, or payment source.
  Detection must distinguish variable, quarterly/semiannual/annual, installment,
  ordinary repeated-purchase, refund/reversal, pending/posted, duplicate-import,
  descriptor-variation, intermediary, and cross-account cases; unsupported
  recurrence remains Unknown, and missing observations cannot imply cancellation
  without sufficiently complete source coverage. This is a separate
  transaction-ingestion milestone, not part of account-facts Credit Card Import /
  Refresh Phase 1. Current import architecture should avoid unnecessarily blocking
  the later capability, but account-level facts alone are not sufficient.
- **Property Value Import / AVM Refresh** *(future House/Property data capability;
  after lifecycle cleanup and core Financial Facts/import foundations)* — obtain
  current residential valuation evidence through a supported, licensed
  property-data API; normalize it as explicit `AVM_ESTIMATE` evidence; match it
  to one stable CashCompass House identity; show a shadow comparison against the
  customer-maintained value; and allow the customer to Keep current value,
  Accept imported estimate, or Enter another reviewed value. External evidence
  must preserve provider, provider property identity, estimate, valuation/effective
  date, observed/import timestamp, provenance, freshness, and genuine confidence
  range when supplied. It must remain distinct from customer-entered value,
  tax-assessed value, recent sale price, and appraisal. No estimate may silently
  overwrite the authoritative House value; a large difference triggers review,
  and an accepted value should reuse the existing House Values update/history
  path rather than create a parallel authority. Matching must use reviewed stable
  evidence such as normalized address, provider property ID, APN/parcel identity,
  and CashCompass House identity—never display name alone—and ambiguity fails
  closed. When implementation is explicitly opened, assess ATTOM and other
  supported providers without committing a vendor in advance, comparing API and
  licensing terms, U.S. coverage, property identity quality, AVM/range/comps,
  freshness/history, stability, low-volume pricing, and retention restrictions.
  Do not build production automation on Zillow/Redfin scraping. Start with
  customer-triggered or low-frequency refresh to avoid unnecessary provider
  calls, and keep raw AVM observations/provenance separate from accepted
  authoritative House history. This does not block Income lifecycle work,
  Credit Card Import hardening, or real-source card-import proof.
- **AutoPay Pending Confirmation UX** *(future product enhancement — after Test Harness / Release Readiness)* — visually distinguish AutoPay bills that are **awaiting payment confirmation** from bills that **require manual action**, without hiding them or inferring payment from the due date. Keeps current behavior; adds an "AutoPay Pending" state/badge and a future auto-transition **Pending → Confirmed → Completed** once a matching payment is detected via manual entry / bank import / future bank sync (then removed from the Bills Due attention queue). Never auto-complete AutoPay bills without payment evidence. Full spec: `ENHANCEMENTS.md → Future — AutoPay Pending Confirmation UX`.
- Money Plan Phase 2; broad provider-connected Account Aggregation & Transaction
  Import beyond the current shadow fact milestone; Chat / Assistant; Paid
  Product framework; and other post-beta product direction (`PRODUCT_VISION.md`,
  `ENHANCEMENTS.md`).
- **Monetization preparation begins before billing:** define customer/value proposition, packaging hypotheses, entitlement seams, owned-data guarantees, privacy/terms/support posture, cost metrics, and billing architecture during beta hardening. Actual payment collection remains gated on demonstrated trust, repeated use, supportability, and the 10/10 release standard.

---

## Complete financial decision engine *(north star — sequence in Decision roadmap)*

**Documentation only.** This section expands the destination and remaining
areas. Ordered next/later work lives in **Decision roadmap**. This section does
**not** change the Import / Refresh cluster, frozen This Week / RFP-3 kernel,
Rolling Debt Payoff, Data readiness four-status contract, common investment
drawer, Robinhood production path, runtime-validated M1/Schwab/Stash Unified
holdings Apply, **401K Account** blank-month Apply (Central runtime proof
deferred), remaining E*TRADE/529 tabs, or bounded-workbook safety rules.
Additional imports are **not** a prerequisite. Next-dollar allocation
comparison is in source (Central proof separate). Next *decision* work is
Decision-roadmap cash-model items **1–7**, starting with item **2** remaining
bank-cash walk (mixed-walk guard in source; item **5** open). HELOC / mortgage-acceleration stay later.
This is not a new Planning surface and does not auto-fill the scenario extra.
The modeled $11,008.65 / $11,066.68 commitments gap is not verified bank cash loss.

**Objective.** CashCompass becomes a **source-neutral financial decision engine**
that can use current valid facts (manual or imported), historical values,
holdings, debts, income, expenses, and tax-sensitive information to produce
explainable payoff and investment recommendations. Recommendations remain
advisory. The user must explicitly approve any financial action. There is no
automatic trading, no automatic debt payment, no automatic account matching, and
no automatic imported-data application. Acceptance is the **North Star
acceptance** definition in **Decision roadmap**.

**Product-surface constraint.** Keep **one common drawer** and put
provider-specific parsers behind adapters. Do **not** create duplicate
provider-specific pages. Preserve current **Samer Robinhood**, **M1 Account - Gmail** / **yahoo**,
**Charles Schwab - Personal**, **Stash Account**, drawer, readiness,
frozen This Week / RFP-3, Rolling Debt Payoff, and bounded-workbook behavior
while this engine is sequenced.

Related contracts already in the repository (do not replace them):
`PART_2A_FINANCIAL_FACTS_CONTRACT.md`, `MULTI_BROKER_PORTFOLIO_INTELLIGENCE.md`,
`ROLLING_FINANCIAL_PLAN_DECISION_CONTRACT.md`, `ETRADE_SOURCE_MAPPING.md`.

### Area 1 — Complete account coverage

Normalize every present household account into the shared identity and facts
model. Add a provider only when the household actually holds it. Record
supported formats and required fields before an adapter ships.

The canonical current household list and statuses are in
**Activity architecture status → Customer-facing investment account inventory
(2026-10-01)**. Do not maintain a second account inventory here. Keep **one
common drawer**; provider-specific parsers stay behind adapters; do **not**
create duplicate provider pages.

North-star coverage still includes unused wrappers (HSA, additional IRAs) only
when the household actually holds them. **Laith 529** and **Lutfi 529** are
present and remain **manual** until a reliable source exists.

| Provider / account | Supported or planned formats | Required fields (minimum) | Notes |
|---|---|---|---|
| **See inventory (2026-10-01)** | Per that table | Per that table | Runtime-validated: **Samer Robinhood**, **M1 Account - Gmail**, **M1 Account - yahoo**, **Charles Schwab - Personal**, **Stash Account**, **Samer Etrade Account**. Combined **E\*TRADE Cisco Statement — RSU/ESPP + Future** monthly-value import is complete. **401K Account** blank-month Apply is implemented in source; Central runtime proof is deferred. **Lutfi Robinhood** eligibility/runtime validation is on hold. **Charles Schwab - Personal** blank-only monthly INPUT October validation is deferred. **Lutfi Etrade Account**, **Laith 529**, **Lutfi 529**, and any account without a reliable supported export remain deferred |
| **IRA, HSA, other unused wrappers** | Only when present | Account type / tax wrapper, identity, as-of, balance | Do not pre-build unused account types |

Every adapter writes through the shared identity, Financial Facts, and (where
investments) unified holdings contracts. Source type remains a label.

### Area 2 — Source-neutral evidence

Valid monthly values count equally from:

- manual entry;
- Plaid;
- CSV;
- PDF;
- other approved adapters.

Track, for every fact: **account identity**, **source**, **as-of date**,
**freshness**, **provenance**, and **confidence**. Manual and imported evidence
do not create a second Planning authority. Current Data readiness statuses
remain **Not connected**, **More data needed**, **Needs review**, and **Ready
for review**. Explicit zero remains valid evidence.

### Area 3 — Historical data foundation

Build auditable history before multi-year optimization:

- monthly account snapshots;
- holdings history;
- cost basis and tax lots;
- cash history;
- debt and mortgage history;
- income and expense history;
- duplicate / replay protection;
- auditable source lineage.

History is append-only or superseding with provenance. Re-imports must not
duplicate facts. Raw source files remain non-retained by default.

### Area 4 — Debt-payoff optimizer

**Completed:** household minimum-only / avalanche / snowball comparison on
**Debt Overview**, using one explicit hypothetical monthly extra. Committed
(`71713c7`) and Central-tested with blank ($0.00), $1,000, and rejected
negative input. Optional one-time Cisco bonus overlay committed (`5425be7`)
and Central-tested. Neither writes to accounts nor establishes affordability.

**In source — local tests passed; Central runtime proof separate:** supported
recurring extra estimate after required bills, known debt minimums, policy
floors, buffers, and the canonical reserve, including Varies bills as a YTD
running average. That extra is then checked with a 3-month cash-safety
forecast: known Planned upcoming expenses in that window are counted once,
and upcoming already in the canonical reserve is not held again in the
month-end floor. If a later month would fall below the protected reserve,
the extra is reduced or withheld and the month and obligation are named.
Planned expenses after the window are named as outside this check. Missing facts or a $0 extra
withhold a recommendation. A separate one-time extra from cash above the
reserve is sized on a 12-month walk of current recurring surplus and known
Planned upcoming; if the no-lump baseline later breaches the reserve, no lump
is labeled safe. Missing cash APY is not invented into a winner.
When extra can be proven, Debt Overview
automatically recommends avalanche or snowball using that estimate. When
recurring commitments exceed income, Debt Overview names the monthly gap to
break even from the same supported category totals, splits debt minimums by
saved Type, and does not invent a declining card minimum or a loan recast.
Local source can compare keeping freed payments as cash with rolling them
highest-APR-first, smallest-balance-first, or a labeled hypothetical selected
order. P&I and escrow fields, P&I-only principal math, the cash-safety $0
gate, and the Debt Overview section/strategy-comparison UI cleanup are
implemented in source with local tests passing. Unsaved cash-flow scenarios
are committed; the Slice 4 snapshot-aware cash timeline is implemented, tested,
and Central-checked. That is **not** the completed North Star. Remaining work
is Decision-roadmap cash-model items **1–7**: separate modeled commitments from
bank cash, make cash-safety honest, then Central validation in item **6**.
The displayed **$11,008.65** / **$11,066.68** figures are modeled commitments
gaps, not verified bank cash loss. Extra stays $0 unless classified available
cash, confirmed bank-cash facts, and cash-safety pass. A round extra such as $400/month is illustrative only, not a default.
**Central end-to-end validation is pending.** Typed extra remains an optional
hypothetical scenario and is not auto-filled. The estimate is not guaranteed
affordable. Next-dollar comparison of that extra is in Area 6.

**LATER in this area:** **RSU/ESPP vesting**, **rental-surplus**, **HELOC-use**,
further **bonus-timing**, and **mortgage extra-principal scenarios**, only with
explicit timing and assumptions, after cash-model items **1–7**. Classification
of confirmed sale proceeds is complete in remaining slice 2. The Cisco overlay
and the 2026-12-05 bonus-aware cash-safety comparison do not complete those
items. **Variable income** and one-time proceeds stay **separate from recurring
income**.

Must not violate required obligations, liquidity, or 30/90-day safety. Must not
auto-pay any debt. Builds on frozen Planning invariants and the Whole-Household
Debt Freedom Planner north star. Does **not** wait on additional imports.

### Area 5 — Tax-aware portfolio action analysis

Recommendation-only analysis of:

- candidate stocks or lots to sell;
- short-term versus long-term gains;
- cost basis;
- RSU / ESPP rules;
- concentration risk;
- taxable versus retirement accounts;
- estimated tax impact.

**No automatic trading or selling.** Aggregate holdings without lots are
insufficient for tax-lot advice (`TAX_DATA_REQUIRED`). Robinhood remains
protected from default sell-for-cash recommendations unless policy changes.

### Area 6 — Idle-cash allocation

**In source — local tests passed; Central runtime proof separate:** Debt
Overview compares the supported extra across paying high-APR debt, keeping
cash, extra mortgage principal, and investing. The primary recommendation
shows amount, action, why, liquidity, and estimated payoff or growth.
Detailed alternatives and assumptions stay collapsed. A separate one-time extra
from cash above the protected reserve is sized on a 12-month walk of current
recurring surplus and known Planned upcoming expenses. If the no-lump baseline
later falls below the protected reserve, no lump is labeled safe. Missing cash
APY stays `CASH_YIELD_DATA_REQUIRED` and does not invent a cash-versus-debt
winner. Investing uses a saved Retirement expected return
when present and otherwise stays conditional. Tax deductibility and HELOC
extra are not invented. No This Week kernel change, no auto-filled scenario
extra, and no payment or transfer.

**LATER:** broader idle-cash pacing across more accounts once cash yield and
tax facts are authoritative.

### Area 7 — Robinhood funding optimization

Model recurring contribution amount, cash-flow capacity, target allocation,
dividend schedule, total return, taxes, concentration, and time to income
goals. **Do not optimize on dividend yield alone.** Preserve the current
`$500/week` policy-floor semantics unless the owner later changes policy.
Do not recommend selling Robinhood holdings to fund contributions.

### Area 8 — HELOC analysis

Compare using cash, using HELOC, or staged use. Include variable-rate risk,
repayment requirements, reserve floor, liquidity risk, and tax treatment.
**Never recommend HELOC use solely because credit is available.**

### Area 9 — Mortgage acceleration

Model extra principal, refinancing, interest savings, cash-flow effects,
opportunity cost, rental-property treatment, and prepayment constraints.
Property Performance financing accuracy is already V1; this layer is decision
support, not a second mortgage calculator.

Extra mortgage principal is a **calculated** amount from saved facts and
reserve checks, or $0. A round extra such as $400/month toward a Bank of
America mortgage (versus $100/week) is only an illustrative scenario showing
that monthly and weekly extras are not equivalent. It is not an agreed target,
budget, or default. Current Debt Overview facts show a **modeled** dated
shortfall of $11,066.68 and $0 usable cash; that picture is **not verified
actual monthly loss**, so extra stays withheld until classified available cash
and reserve checks prove otherwise. Reuse existing Debt Overview and scheduling
surfaces; do not create a payment flow or automate payments. See
**Decision roadmap → NEXT — Ordered remaining slices**.

### Area 10 — Retirement and income planning

Extend current Retirement analysis with:

- 401(k) balance, contributions, match, allocation, and return assumptions;
- taxable and tax-deferred assets;
- RSU / ESPP income;
- rental income;
- retirement age;
- withdrawal sequencing;
- Social Security / pension inputs when available;
- retirement cash-flow gap.

Variable RSU/ESPP income stays tagged variable and must not be treated as a
stable paycheck.

**Future RSU treatment** *(roadmap only; not implemented or runtime-tested)* —
model expected RSU vesting as variable, uncertain compensation with timing.
Unvested awards must not count as guaranteed retirement income and must not be
double-counted with other income or assets.

**Education and 529 treatment**
- **Done in source:** Planning → Education saves Lutfi 529 / Laith 529 inputs (no forecast yet). Retirement current investable assets, including Overview Retirement outlook, exclude `SYS - Assets` rows typed Education or 529. Classification uses Type only. Net worth still includes those balances.
- **LATER — after the household debt-payoff model is reliable:** connect the debt plan to retirement decisions using those editable Education inputs for each child’s 529 and school costs, and include future RSUs and retirement contribution/match assumptions in retirement scenarios. Keep estimates labeled and editable; do not hardcode financial values. Remaining coverage/projection math stays later. Keep this phase separate from the current debt implementation.

### Area 11 — Explainable recommendations

Every recommendation must show:

- proposed action;
- amount;
- expected savings or benefit;
- assumptions;
- tax impact;
- liquidity impact;
- risks;
- missing data;
- confidence level.

Recommendations remain advisory and require **explicit user approval**. Missing
data fails closed (`TAX_DATA_REQUIRED`, `PACING_DATA_REQUIRED`, identity review,
and similar) instead of inventing values.

### Area 12 — Safety and governance

Standing rules for every milestone in this engine:

- no automatic trades;
- no automatic debt payments;
- no automatic account matching;
- no automatic imported-data application;
- explicit scenario assumptions;
- audit trail;
- user approval before any financial action;
- no bounded, mapped-user, Golden, or configured-default workbook as a test
  writer target;
- Central and bounded keep one product design.

### Milestones and dependencies

Import/Plaid milestones (**DE-1**, **DE-2**, **DE-3**) remain a **separate**
coverage track. They do **not** gate the **Decision roadmap**. Decision slices
use **current valid facts** and fail closed when a needed fact or policy is
missing. They do not preempt Credit Card Import correctness, Bank/Investment
Apply (when separately opened), House/Income Edit/Rename disposition, or
frozen-candidate evidence `8a`–`8f`.

| ID | Milestone | Depends on | Delivers |
|---|---|---|---|
| **DE-0** | Preservation gate (constraint, not a feature build) | Current **Samer Robinhood**, **M1 Account - Gmail** / **yahoo**, **Charles Schwab - Personal**, **Stash Account**, common drawer, Data readiness, frozen This Week / RFP-3, Rolling Debt Payoff, bounded-workbook rules | Written non-regression: no duplicate provider UI; adapters behind the common drawer; no second product design |
| **DE-1** | Source-neutral evidence completeness | Part 2A-0–2A-5; current four-status readiness; no Planning authority switch | Identity, source, as-of, freshness, provenance, confidence on cash/card and then later domains; manual/Plaid/CSV/PDF count equally; explicit zero valid. **Separate import track** — not a prerequisite for DE-4 remaining slices |
| **DE-2** | Account-coverage adapters | DE-0, DE-1; per-provider format inspection | Remaining (not current): remaining E\*TRADE partitions (**Laith Etrade Account**, **Lutfi Etrade Account**; OCR deferred); **Laith 529** / **Lutfi 529** only if a reliable source appears. Combined Cisco monthly-value import is complete. **Samer Etrade Account** monthly value + Unified holdings is runtime-validated. **401K Account** blank-month Apply is implemented in source; Central runtime proof is deferred. **Lutfi Robinhood** eligibility/runtime validation is on hold. **Charles Schwab - Personal** blank-only monthly INPUT October validation is deferred. Do not rebuild runtime-validated Robinhood/M1/Schwab/Stash/Samer E\*TRADE holdings paths |
| **DE-3** | Historical data foundation | DE-1; duplicate/replay-safe import | Monthly snapshots, holdings/lots, cash/debt/mortgage/income/expense history, lineage. **Separate import track** |
| **DE-4** | Debt-payoff optimizer | Current valid facts; frozen This Week / RFP-3 safety; existing Rolling Debt Payoff unchanged | **Completed:** Debt Overview min/avalanche/snowball comparison and optional Cisco bonus overlay (hypothetical; Central-tested; non-writing; not affordability); Type-grouped shortfall minimums runtime-tested in Central; Slice 4 snapshot-aware cash timeline (Central-checked modeled $0 opening eligible cash, $11,066.68 deficit, November sale cells, and Nov/Dec bridge; deficit is not verified actual monthly loss). **In source, local tests; Central end-to-end validation pending:** supported extra estimate including Varies YTD running average; automatic monthly extra-payoff recommendation from that estimate; optional hypothetical extra not auto-filled; withhold $0/missing-fact results; name the monthly gap to break even from the same category totals without inventing a safe reduction; P&I and escrow fields/read paths; P&I-only mortgage principal; household keep-cash vs rollover comparison; cash-safety gate that can recommend $0; Debt Overview section and strategy-comparison UI cleanup; unsaved cash-flow scenarios. **NEXT — cash-model items 1–7:** item 1 labeling is in source; item 2 mixed-walk guard is implemented locally and tested; remaining item 2 work is the bank-cash walk (item **5** open). $11,008.65 is a modeled commitments gap, not verified bank cash loss. Do not label Cash Flow Summary as actual burn. Keep-cash / lump / recurring extra stay in item 6 (no HELOC). Saved-debt fact audit, combined-schedule verification, balance actual-versus-plan, and a later Debt Overview UX simplification remain deferred after that track. Do not create a second planner. A round extra such as $400/month is illustrative only. **LATER:** RSU/ESPP vesting, rental-surplus, HELOC-use, further bonus-timing, and mortgage extra-principal scenarios with explicit timing; keep variable income separate from recurring income |
| **DE-5** | Idle-cash / next-dollar allocation | Supported extra estimate or explicit missing-fact result; hard reserve + preferred liquidity | **In source, local tests; Central proof separate:** compare high-APR payoff, holding cash/reserve, extra mortgage principal, or investing on Debt Overview; show amount, timing, interest/return assumptions, liquidity, and tradeoffs. A separate one-time extra from cash above reserve is sized on a 12-month walk of current recurring surplus and known Planned upcoming; if the no-lump baseline later breaches the reserve, no lump is labeled safe. Missing cash APY is not invented into a winner. Does not change This Week’s frozen kernel, auto-fill the scenario extra, or initiate payments/transfers. Does **not** wait on DE-3 history |
| **DE-6** | HELOC analysis | Remaining DE-4 cash-model items 1–7; house financing identity | **LATER, not cash-model item 5 or 6:** cash vs HELOC vs staged use; variable-rate, repayment, collateral, reserve, liquidity, tax; never “because credit exists” |
| **DE-7** | Mortgage acceleration | Remaining DE-4 Decision-roadmap slices; Property Performance V1 | **LATER, after cash-model items 1–7:** extra principal, refinance, interest, cash-flow, opportunity cost, rental treatment, prepayment limits. Extra principal is calculated from saved facts and reserve checks, or $0. A $400/month versus $100/week mortgage extra is an illustrative scenario only, not a target or budget. The modeled $11,008.65 / $11,066.68 commitments gap / $0 extra withholds extra until classified available cash, confirmed bank-cash facts, and reserve checks prove otherwise. See **Decision roadmap** |
| **DE-8** | Tax-aware portfolio actions | DE-2, DE-3 tax lots; Robinhood protection policy | Candidate lots, ST/LT, basis, RSU/ESPP, concentration, taxable vs retirement, estimated tax; no auto-sell |
| **DE-9** | Robinhood funding optimization | DE-3, DE-5; current Robinhood policy floor | Contribution, capacity, allocation, dividends, total return, tax, concentration, time-to-income; not yield-only |
| **DE-10** | Retirement and income planning | Household debt-payoff cash-model items 1–7 complete, including classified-cash Central validation; current Retirement and Education surfaces; current valid facts | **LATER — after the debt-payoff model is reliable:** connect the household debt plan to retirement decisions. Editable Education 529/school-cost inputs, future RSUs, contribution/match assumptions; estimates labeled and editable; no hardcoded financial values. Remaining: wrappers, sequencing, SS/pension when present, cash-flow gap. Already done: Retirement investable assets exclude SYS - Assets rows typed Education or 529; Overview uses that filtered total; Education saved inputs exist without forecasts. Additional 401(k)/history imports are **not** a prerequisite. Keep this phase separate from the current debt implementation |
| **DE-11** | Explainable recommendation packet | Required output of remaining DE-4 through DE-10 | Action, amount, benefit, assumptions, tax, liquidity, risks, missing data, confidence; explicit approval. Withhold when facts are missing |
| **DE-12** | Safety and governance evidence | Cross-cutting | No auto-trade/pay/match/apply; assumptions; audit trail; user approval; bounded-workbook writer prohibition |

**Decision sequence (current valid facts; imports stay parallel, not ahead):**
Completed: frozen RFP-3 / This Week → existing Rolling Debt Payoff → DE-4
strategy comparison, Cisco bonus overlay, and Central-tested Type-grouped
minimums.
In source (Central end-to-end validation pending): DE-4 supported extra
estimate including Varies YTD averages, the automatic monthly extra-payoff
recommendation, household keep-cash vs rollover comparison, P&I/escrow paths,
cash-safety $0 gate, Debt Overview UI cleanup, unsaved cash-flow scenarios,
Slice 4 snapshot-aware cash timeline (Central-checked; modeled deficit not
actual loss), and DE-5 next-dollar allocation.
**NEXT:** DE-4 cash-model items **1–7** (item 2 remaining bank-cash walk; mixed-walk guard in source; item 5 open).
The modeled $11,008.65 / $11,066.68 commitments gap is not verified bank cash loss.
Performance replay stays separate.
**LATER:** RSU/ESPP vesting, rental-surplus, HELOC-use, further bonus-timing,
and mortgage extra-principal scenarios, keeping variable income separate from
recurring income → DE-10 debt-to-retirement after the household debt plan is reliable
→ DE-8 / DE-9 as tax-lot and funding data allow → DE-11 / DE-12 as the
standing packet and governance output.

**Import sequence (separate track, not a decision prerequisite):**
DE-0/DE-1 (evidence) → DE-2 (coverage, one adapter at a time) → DE-3 (history).

**Explicit non-goals for these milestones:** automatic execution, silent
Planning-authority switch, provider-specific duplicate UIs, optimizing Robinhood
on dividend yield alone, recommending HELOC use only because credit is
available, treating RSU/ESPP as stable salary, counting unvested awards as
guaranteed retirement income, and treating 529 balances as unrestricted
retirement assets.

---

## House Financial Accuracy *(Priority 2 — High)*

**Execution plan:** `HOUSE_FINANCIAL_ACCURACY_PLAN.md` — completed additive V1
direction, canonical fresh/evolved schema, implementation slices, regression
matrix, approved bounded validation, and rollback boundaries. Manual Golden
workbook alignment remains separately approval-gated.

Sequenced **immediately after Validator Phase 2 and before major new user features.**

> **This is a financial-model improvement, not a UI enhancement.**

**Goal.** Improve the financial accuracy of rental-property cash-flow calculations.

**Delivered result.** Property Performance now preserves operating income and expenses while separately including actual selected-year mortgage/loan/HELOC payments and truthful after-financing net cash flow.

**Delivered V1 work.**

- Include actual selected-year **mortgage / loan / HELOC payments** in Property Performance cash flow without mixing them into operating expenses.
- **Separate** expense classes:
  - **Operating Expenses**
  - **Financing Expenses**
- **Calculate**:
  - internal **Operating Cash Flow**
  - **Loan Payments**
  - **Net Property Cash Flow**
- Reconcile Property Performance to the existing House Values, House Expenses, Debts, and Cash Flow sources without changing their established values.

**Still outside V1:** full Planner / Dashboard / Rolling Debt convergence belongs to Financial Integrity Phase 3; principal-vs-interest, escrow, HOA, refinancing, and variable-rate modeling remain future enhancements.

**Future-proof the design for:** escrow · HOA · refinancing · variable-rate loans · interest-vs-principal reporting · multiple loans per property.

**Engineering goals.**

- **One shared house cash-flow calculation helper.**
- **No duplicated mortgage calculations.**
- **Validator checks** that property totals **reconcile across all house-related sheets**.

*(Related existing work to build on / reconcile: `property_performance.js` (Property Performance module + `getInactiveHousesSet_`), the `HOUSES - <Property>` expense sheets, House Values year-block ledgers, and the Upcoming Expenses "Loan / Financing excluded from cash reserve" behavior in `rolling_debt_payoff.js`. This milestone **unifies** the financing model rather than adding another one.)*

---

## Related documents

- `ROADMAP.md → Decision roadmap` — sequenced path from current valid facts:
  completed This Week / Rolling / Debt Overview comparison, Cisco bonus
  overlay, and Type-grouped minimums; extra estimate, next-dollar comparison,
  household keep-cash vs rollover, P&I/escrow paths, cash-safety $0 gate,
  Debt Overview UI cleanup, and unsaved cash-flow scenarios in source
  (Central end-to-end validation pending); Slice 4 snapshot-aware cash
  timeline implemented, tested, and Central-checked. The modeled $11,008.65 /
  $11,066.68 commitments gap is not verified bank cash loss. **NEXT** cash-model
  items **1–7** (item 2 remaining bank-cash walk; mixed-walk guard in source; item 5 open); **LATER** Debt Overview
  UX simplification, remaining variable-income, HELOC-use, and
  debt-to-retirement after that debt plan is reliable.
  Performance work stays separate. Imports are a separate
  track, not a prerequisite. A round extra such as $400/month is illustrative
  only, not a target.
- `ROADMAP.md → Complete financial decision engine` — remaining source-neutral
  areas (account coverage, history, payoff/investment/retirement, explainability,
  and governance). Documentation only; does not change the import/Beta sequence
  or unfreeze This Week.
- `MULTI_BROKER_PORTFOLIO_INTELLIGENCE.md` — later Investment intelligence:
  multi-broker normalization, tax lots, passive income, and recommendation-only
  optimizers (Robinhood protected). Current customer import status is
  `ROADMAP.md → Activity architecture status`.
- `MULTI_BROKER_PORTFOLIO_DATA_MODEL.md` — Foundation v1 canonical contracts
  (CSV-first adapter model, replay/reconciliation, retirement registration).
  **Samer Robinhood** still uses Activity + derived holdings; Unified migration
  remains deferred.
- `ETRADE_SOURCE_MAPPING.md` — E*TRADE source inspection **complete**
  (Transactions CSV + Expanded Positions PDF + Gains & Losses PDF).
  All five E\*TRADE accounts remain separate partitions.
  **Etrade Cisco - RSU/ESPP** and **Etrade Cisco - Future** share one customer picker
  profile, **E\*TRADE Cisco Statement — RSU/ESPP + Future**, and stay separate INPUT identities.
  Standalone Cisco picker entries were removed because that combined profile replaces them.
  **Samer Etrade Account** monthly value + Unified holdings is runtime-validated.
  Client-statement PDF/OCR remains deferred for **Laith Etrade Account** and
  **Lutfi Etrade Account**. Canonical names:
  **Etrade Cisco - Future**, **Etrade Cisco - RSU/ESPP**, **Laith Etrade Account**,
  **Lutfi Etrade Account**, **Samer Etrade Account**.
- `TODO.md → Product Maturity Stages` — the detailed Stage 1–6 roadmap (effort, dependencies, history, Beta Gate).
- `PROJECT_CONTEXT.md` — current architecture + project status.
- `ENGINEERING_STANDARDS.md` — engineering rules, canonical styling, and **Milestone Discipline (§11)**.
- `VALIDATOR_ARCHITECTURE.md` — the Validator subsystem (Phase 1 and the Phase 2 foundation complete; remaining Phase 2 scope planned).
- `BETA_10_OUT_OF_10_PLAN.md` — quality scorecard, non-negotiable release gates, supervised-cohort boundary, and monetization-ready delivery map.
- `GOLDEN_WORKBOOK.md` / `WORKBOOK_PARITY_CHECKLIST.md` — the Canonical workbook standard + per-sheet convergence status.
