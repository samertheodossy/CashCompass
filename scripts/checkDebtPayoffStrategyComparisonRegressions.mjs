import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const projection = fs.readFileSync(new URL('../debt_payoff_projection.js', import.meta.url), 'utf8');
const plannerCore = fs.readFileSync(new URL('../planner_core.js', import.meta.url), 'utf8');
const plannerHelpers = fs.readFileSync(new URL('../planner_helpers.js', import.meta.url), 'utf8');
const body = fs.readFileSync(new URL('../Dashboard_Body.html', import.meta.url), 'utf8');
const client = fs.readFileSync(new URL('../Dashboard_Script_PlanningDebtPayoff.html', import.meta.url), 'utf8');
const thisWeekClient = fs.readFileSync(
  new URL('../Dashboard_Script_PlanningCapitalAllocation.html', import.meta.url), 'utf8');
const rollingClient = fs.readFileSync(
  new URL('../Dashboard_Script_RollingDebtPayoff.html', import.meta.url), 'utf8');
const rolling = fs.readFileSync(new URL('../rolling_debt_payoff.js', import.meta.url), 'utf8');
const capital = fs.readFileSync(new URL('../capital_allocation.js', import.meta.url), 'utf8');
const help = fs.readFileSync(new URL('../Dashboard_Help.html', import.meta.url), 'utf8');
const dashboardData = fs.readFileSync(new URL('../dashboard_data.js', import.meta.url), 'utf8');
const cashflowSetup = fs.readFileSync(new URL('../cashflow_setup.js', import.meta.url), 'utf8');
const incomeSources = fs.readFileSync(new URL('../income_sources.js', import.meta.url), 'utf8');
const incomeClient = fs.readFileSync(new URL('../Dashboard_Script_Income.html', import.meta.url), 'utf8');

function sliceFunction(source, name) {
  const start = source.indexOf(`function ${name}`);
  assert.ok(start >= 0, `${name} is missing`);
  const end = source.indexOf('\nfunction ', start + 1);
  return source.slice(start, end < 0 ? source.length : end);
}

function sliceFrom(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing ${startMarker}`);
  const end = endMarker ? source.indexOf(endMarker, start + startMarker.length) : source.length;
  assert.ok(end > start, `missing end for ${startMarker}`);
  return source.slice(start, end < 0 ? source.length : end);
}

const planningTools = body.slice(
  body.indexOf('class="tabs planning-primary-tools"'),
  body.indexOf('id="debts"')
);
const debtOverview = body.slice(
  body.indexOf('id="debtPayoff"'),
  body.indexOf('id="rollingDebtPayoff" class="panel"')
);

assert.match(planningTools,
  /data-tab="capitalAllocationPreview"[\s\S]*?This week[\s\S]*?data-tab="rollingDebtPayoff"[\s\S]*?Rolling debt payoff[\s\S]*?data-tab="debtPayoff"[\s\S]*?Debt overview[\s\S]*?data-tab="retirement"/,
  'comparison must reuse Debt Overview rather than add a Planning tab');
assert.equal((body.match(/id="planning_tool_/g) || []).length, 6,
  'Planning must still expose exactly six tool buttons');
assert.match(debtOverview,
  /id="debt_payoff_strategy_wrap"[\s\S]*?Your plan/,
  'the monthly recommendation belongs inside Debt Overview');
assert.doesNotMatch(debtOverview, /Household strategy comparison/);
assert.match(debtOverview,
  /related-view-nav[\s\S]*id="debt_payoff_strategy_wrap"[\s\S]*id="debt_payoff_recommendation"[\s\S]*id="debt_payoff_household_wrap"[\s\S]*Debt balances and payoff estimates[\s\S]*id="debt_payoff_read_summary"[\s\S]*id="debt_payoff_read_chart_wrap"[\s\S]*id="debt_payoff_read_table_wrap"[\s\S]*id="debt_payoff_calc_wrap"/,
  'the monthly recommendation must appear before the debt chart and account table');
assert.match(debtOverview,
  /<details class="debt-payoff-details debt-payoff-position"[^>]*>[\s\S]*<summary[^>]*>Debt balances and payoff estimates<\/summary>/);
assert.doesNotMatch(debtOverview, /debt-payoff-position[^>]*\sopen/);
assert.match(debtOverview,
  /id="debt_payoff_read_chart_wrap"[\s\S]*id="debt_payoff_read_table_wrap"/);
assert.match(debtOverview,
  /This is a recommendation; no payment is made automatically/,
  'Your plan must be a recommendation, not an automatic payment');
assert.equal((debtOverview.match(/no payment is made automatically/g) || []).length, 1,
  'the automatic-payment caveat must appear once');
assert.doesNotMatch(debtOverview, /debt-payoff-what-if[^>]*\sopen/);
assert.match(debtOverview,
  /not taken from This Week[\s\S]*?does not model a cash reserve/,
  'the typed extra overlay must not infer This Week extra or claim a future reserve');
assert.match(debtOverview, /id="debt_payoff_scenario_income_increase"/);
assert.match(debtOverview, /id="debt_payoff_scenario_commitment_reduction"/);
assert.match(debtOverview, /id="debt_payoff_scenario_commitment_increase"/);
assert.match(debtOverview, /id="debt_payoff_scenario_one_time_bonus"/);
assert.match(debtOverview, /id="debt_payoff_scenario_pause_policy_floors"/);
assert.match(debtOverview, /id="debt_payoff_scenario_share_sale_proceeds"/);
assert.match(debtOverview, /id="debt_payoff_scenario_share_sale_month"/);
assert.match(debtOverview, /id="debt_payoff_scenario_share_sale_year"/);
assert.match(debtOverview, /id="debt_payoff_scenario_holdback"/);
assert.match(debtOverview, /id="debt_payoff_scenario_inflow_reflections"/);
assert.doesNotMatch(debtOverview, /id="debt_payoff_scenario_opening_snapshot_month"/);
assert.match(debtOverview, /Already reflected in opening eligible cash/);
assert.match(debtOverview, /Balance As Of/);
assert.match(debtOverview, /Reported sales are\s+not treated as settled/);
assert.match(debtOverview, /Hypothetical and unsaved/);
assert.match(debtOverview, /does not pick a bill to cut/);
assert.doesNotMatch(debtOverview, /safe to reduce/);
assert.doesNotMatch(planningTools,
  /planning_tool_[^"]+"[^>]*>[\s\S]*?Strategy comparison/,
  'must not add a separate strategy-comparison Planning tool');

assert.match(client,
  /getDebtPayoffStrategyComparison\(\{[\s\S]*monthlyExtra:\s*parsed\.amount[\s\S]*bonusSelections:\s*bonusSelections[\s\S]*cashFlowScenario:\s*cashFlow\.scenario/,
  'the client must send the explicit monthly extra, optional bonus selections, and hypothetical cash-flow scenario');
assert.match(body, /id="debt_payoff_scenario_bonus_wrap"/);
assert.match(client, /function collectDebtPayoffScenarioBonusSelections_/);
assert.match(client, /function validateDebtPayoffScenarioBonusSelections_/);
assert.match(help, /optional comparison overlay can include a bonus/);
assert.match(help, /RSU\/ESPP sales, Other Stock Sales, and tax refunds stay excluded/);
assert.match(sliceFunction(client, 'runDebtPayoffStrategyComparison'),
  /if \(!parsed\.ok\)[\s\S]*?wrap\.innerHTML = ''[\s\S]*?setStatus\(statusId, parsed\.error, true\)[\s\S]*?return;/,
  'invalid extra must show an error and must not run Compare');
assert.match(sliceFunction(client, 'runDebtPayoffStrategyComparison'),
  /if \(!bonusCheck\.ok\)[\s\S]*?wrap\.innerHTML = ''[\s\S]*?setStatus\(statusId, bonusCheck\.error, true\)[\s\S]*?return;/,
  'invalid bonus timing must show an error and must not run Compare');
assert.match(sliceFunction(client, 'runDebtPayoffStrategyComparison'),
  /if \(!cashFlow\.ok\)[\s\S]*?wrap\.innerHTML = ''[\s\S]*?setStatus\(statusId, cashFlow\.error, true\)[\s\S]*?return;/,
  'invalid hypothetical cash-flow amounts must show an error and must not run Compare');
assert.doesNotMatch(client, /\*\s*4/,
  'the extra must not be inferred by multiplying a weekly amount by four');
assert.doesNotMatch(client, /weeklyExtra|getCapitalAllocation|saveDebt\(|PropertiesService/);
assert.doesNotMatch(client, /setValue\(|appendRow\(|PAY_EXTRA_DEBT/);
assert.match(client, /Not within forecast horizon/);
assert.match(client, /less interest than baseline/);
assert.match(client, /more interest than baseline/);
assert.match(client, /Same interest as baseline/);
assert.doesNotMatch(sliceFunction(projection, 'summarizeDebtPayoffScenario_'),
  /Math\.max\(0,\s*Number\(minOnlyInterest/);
assert.match(sliceFunction(client, 'debtPayoffStrategyTitle_'), /data\.baselineLabel/);
assert.match(sliceFunction(client, 'renderDebtPayoffComparisonTableHtml_'),
  /debtPayoffStrategyTitle_\(key, options\.data\)/);
assert.match(sliceFunction(client, 'renderDebtPayoffComparisonTableHtml_'),
  /formatDebtPayoffInterestVsBaseline_\(row\)/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffComparisonTableHtml_'),
  /fmtCurrency\(row\.interestSavedVsMinimumOnly\)/);
assert.match(sliceFunction(client, 'renderDebtPayoffStrategyCard_'),
  /renderDebtPayoffComparisonTableHtml_/);
assert.match(help, /additional interest, not \$0 saved/);
assert.match(debtOverview, /additional interest is shown rather than \$0 saved/);
assert.match(help, /not “minimum payments only\.”/);
assert.match(projection, /DEBT_PAYOFF_SCENARIO_BASELINE_WITH_BONUS_LABEL_/);
assert.match(client, /minimumPaymentKnown === false \? '—' : fmtCurrency/);
assert.match(client, /interestRateKnown === false \? '—' : fmtPercent/);

const comparisonSource = sliceFrom(
  projection,
  'var DEBT_PAYOFF_SCENARIO_HORIZON_MONTHS_',
  ''
);
assert.doesNotMatch(comparisonSource, /ROLLING_DP_|CitiAA|Southwest|Marriott|100000|50000/);
assert.doesNotMatch(comparisonSource, /getCapitalAllocation|getRollingDebtPayoffPlan/);
assert.doesNotMatch(comparisonSource, /should_draw_from_heloc|max_heloc_draw|heloc_recommended_now/);
assert.match(comparisonSource, /HELOC extra is not included/);
assert.doesNotMatch(comparisonSource, /\.setValue\(|\.appendRow\(|PropertiesService|CacheService/);
assert.doesNotMatch(comparisonSource, /payload\.weeklyExtra|weeklyActions|\*\s*4/);
assert.match(comparisonSource, /function buildDebtPayoffSupportedMonthlyExtra_/);
assert.match(comparisonSource, /function buildDebtPayoffBankCashForecast_/);
assert.match(comparisonSource, /function debtPayoffCashSafetyAffectingUnknowns_/);
assert.match(comparisonSource, /function applyDebtPayoffCashSafetyHonesty_/);
assert.match(comparisonSource, /MIXED_COMMITMENTS_WALK_UNCONFIRMED/);
assert.doesNotMatch(sliceFunction(projection, 'evaluateDebtPayoffFutureCashSafety_'),
  /applyDebtPayoffCashSafetyHonesty_|buildDebtPayoffBankCashForecast_/,
  'the mixed-commitments 3-month walk kernel stays unchanged');
assert.match(comparisonSource, /function debtPayoffBuildCashFlowExpenseFundingIndex_/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffBankCashForecast_'),
  /exclude card|whenever any card has a minimum|any card has a min/i);
assert.match(sliceFunction(projection, 'readDebtPayoffSupportedMonthlyExtraBills_'),
  /Payment Source/);
assert.match(client, /function renderDebtPayoffBankCashForecastHtml_/);
assert.match(client, /Modeled monthly commitments gap/);
assert.match(client, /not cash loss or bank cash flow/);
assert.match(client, /not confirmed bank cash and is not a basis to spend/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffBankCashForecastHtml_'),
  /accurate bank cash|safe to spend from/);
assert.match(comparisonSource, /\*\s*52\s*\/\s*12/);
assert.doesNotMatch(comparisonSource, /buildCapitalAllocationPlan_/);
assert.doesNotMatch(comparisonSource, /classifyIncomeGroupsInSheet_/);
assert.doesNotMatch(comparisonSource, /three months of recurring bills/);
assert.match(comparisonSource, /readCapitalAllocationFacts_/);
assert.match(comparisonSource, /futureUpcomingAmount/);
assert.match(comparisonSource, /propertyContingencyAmount/);
assert.match(comparisonSource, /DEBT_PAYOFF_CASH_SAFETY_HORIZON_MONTHS_ = 3/);
assert.match(comparisonSource, /3-month cash-safety forecast/);
assert.match(comparisonSource, /function evaluateDebtPayoffFutureCashSafety_/);
assert.match(comparisonSource, /function readDebtPayoffUpcomingObligations_/);
assert.doesNotMatch(sliceFunction(projection, 'readDebtPayoffUpcomingObligations_'),
  /getOrCreateUpcomingExpensesSheet_|setValue\(|appendRow\(|insertSheet/);
assert.doesNotMatch(sliceFunction(projection, 'evaluateDebtPayoffFutureCashSafety_'),
  /pendingImport|PENDING_IMPORT|buildCapitalAllocationPlan_/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffSupportedMonthlyExtra_'),
  /pendingImport|PENDING_IMPORT|buildCapitalAllocationPlan_|emergencyInvestmentOverride|weeklyActions/);
assert.doesNotMatch(sliceFunction(projection, 'collectDebtPayoffSupportedMonthlyExtraInput_'),
  /emergencyInvestmentOverride|weeklyActions|buildCapitalAllocationPlan_/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffHypotheticalCashFlowScenario_'),
  /setValue\(|appendRow\(|PropertiesService|buildCapitalAllocationPlan_|emergencyInvestmentOverride/);
assert.match(projection, /function parseDebtPayoffHypotheticalCashFlowScenario_/);
assert.match(projection, /STANDING_WEEKLY_FLOOR_TIMES_52_DIV_12/);
assert.match(client, /function collectDebtPayoffHypotheticalCashFlowScenarioFromInput_/);
assert.match(client, /function renderDebtPayoffInflowReflectionControls_/);
assert.match(client, /classifiedInflowReflections/);
assert.match(client, /function renderDebtPayoffCashFlowScenarioHtml_/);
assert.match(client, /function renderDebtPayoffCashFlowTimelineHtml_/);
assert.match(projection, /function buildDebtPayoffCashFlowTimeline_/);
assert.match(projection, /function collectDebtPayoffClassifiedStockSaleInflows_/);
assert.match(projection, /function debtPayoffClassifyOpeningInclusion_/);
assert.match(projection, /function parseDebtPayoffOpeningSnapshotCutoff_/);
assert.match(projection, /function debtPayoffOpeningSnapshotFromAccounts_/);
assert.match(projection, /function debtPayoffAccountSnapshotKey_/);
assert.match(projection, /function debtPayoffResolveInflowConfirmation_/);
assert.match(client, /data-account-snapshot-key/);
assert.match(sliceFunction(client, 'renderDebtPayoffInflowReflectionControls_'),
  /prev\.snapshotKey === snapshotKey/);
assert.match(sliceFunction(client, 'collectDebtPayoffHypotheticalCashFlowScenarioFromInput_'),
  /accountSnapshotKey/);
assert.match(help, /tied to the account-balance snapshot/);
assert.match(help, /returns to unknown until you mark it again/);
assert.match(debtOverview, /returns to\s+unknown until you mark it again/);
assert.doesNotMatch(sliceFunction(projection, 'collectDebtPayoffClassifiedStockSaleInflows_'),
  /debtPayoffScenarioMonthKey_|asOfKey/,
  'classified collection must not use the forecast month as an inclusion cutoff');
assert.match(projection, /DEBT_PAYOFF_CASH_FLOW_TIMELINE_HORIZON_MONTHS_ = 36/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffCashFlowTimeline_'),
  /setValue\(|appendRow\(|PropertiesService|buildCapitalAllocationPlan_|should_draw_from_heloc|40000/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffMonthlyRecommendation_'),
  /cashFlowTimeline|shareSaleProceeds/);
assert.match(help, /standing investment policy floors \(weekly amount × 52 ÷ 12\)/);
assert.match(help, /one-time bonus stays out of recurring monthly income and the 90-day reserve/);
assert.match(help, /forward cash-flow and reserve timeline/);
assert.match(help, /reported sales are not treated as settled/);
assert.match(help, /Lump-sum-eligible cash after holdback/);
assert.match(help, /already reflected in that opening eligible cash are not added again/);
assert.match(help, /not the forecast month/);
assert.match(help, /Unknown inclusion withholds the lump-sum result/);
assert.match(help, /Balance As Of date/);
assert.match(help, /A later date on some other account does not absorb them/);
assert.match(help, /mixed-date sum/);
assert.match(help, /Inclusion is not inferred from the earliest date/);
assert.match(help, /For the 2026-11-05 snapshot/);
assert.match(help, /timeline reserve target is This Week’s canonical reserve minus Upcoming/);
assert.match(help, /not treated as observed cash loss/);
assert.match(help, /Starting eligible cash is the sum of max\(0, Current Balance − Min Buffer\)/);
assert.match(debtOverview, /mixed-date sum/);
assert.match(debtOverview, /For the 2026-11-05 snapshot/);
assert.match(client, /Account balances paired with Balance As Of dates/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashFlowTimelineHtml_'),
  /Usable after buffer/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashFlowTimelineHtml_'),
  /DO_NOT_TOUCH is excluded/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashFlowTimelineHtml_'),
  /Planned upcoming/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashFlowTimelineHtml_'),
  /Classified inflows/);
assert.match(sliceFunction(client, 'renderDebtPayoffInflowReflectionControls_'),
  /For the 2026-11-05 snapshot/);
assert.match(sliceFunction(projection, 'getDebtPayoffStrategyComparison'),
  /ensureAccountsBalanceAsOfColumn_/);
assert.doesNotMatch(sliceFunction(projection, 'getDebtPayoffStrategyComparison'),
  /applySuppliedNovember5BalanceAsOfSnapshot_|runSuppliedNovember5BalanceAsOfSnapshot|inspectSysAccountsBalanceAsOf/);
assert.doesNotMatch(sliceFunction(projection, 'collectDebtPayoffSupportedMonthlyExtraInput_'),
  /ensureAccountsBalanceAsOfColumn_|applySuppliedNovember5BalanceAsOfSnapshot_/);
assert.doesNotMatch(capital, /evaluateDebtPayoffFutureCashSafety_|readDebtPayoffUpcomingObligations_/);
assert.doesNotMatch(rolling, /evaluateDebtPayoffFutureCashSafety_|readDebtPayoffUpcomingObligations_/);
assert.match(help, /3-month cash-safety forecast/);
assert.match(help, /Cash Flow → Upcoming/);
assert.match(help, /counted once/);
assert.match(help, /outside this check/);
assert.match(help, /expected, subject to change/);
assert.match(help, /Cisco pay every two weeks/);
assert.match(help, /Cisco bonuses in February and September/);
assert.match(help, /does not recommend a HELOC transfer/);
assert.match(help, /one-time extra from cash above the protected reserve/);
assert.match(help, /12-month month-by-month projection/);
assert.match(help, /no lump is labeled safe/);
assert.match(help, /monthly shortfall/);
assert.match(help, /cannot identify a safe reduction from the saved facts/);
assert.match(help, /Extra debt payments remain \$0\.00 until recurring commitments are covered/);
assert.match(help, /Above reserve at month 3 — not safe to spend/);
assert.match(help, /Mixed commitments cannot set extra or a safe status/);
assert.match(help, /minimum-payment bank-cash walk/);
assert.match(help, /This Week’s 90-day reserve path is unchanged in this pass/);
assert.match(help, /Upcoming Cash \+ Credit Card uses an assumed 50\/50 allocation/);
assert.match(help, /conditional on the work happening/);
assert.match(help, /not available to spend/);
assert.match(help, /continuing monthly deficit is shown as a currency amount/);
assert.doesNotMatch(help, /Projected cash above reserve is not labeled or colored as spendable/);
assert.match(help, /limited to three months/);
assert.match(help, /CASH_YIELD_DATA_REQUIRED/);
assert.doesNotMatch(help, /One-time use of cash above the reserve is not evaluated here/);
assert.doesNotMatch(help, /not recommended as a one-time extra payment/);
assert.doesNotMatch(client, /not recommended as a one-time extra payment/);
assert.doesNotMatch(client, /No recurring extra to compare/);
assert.match(client, /function renderDebtPayoffOneTimeAllocationHtml_/);
assert.match(client, /function renderDebtPayoffKeepLumpRecurringHtml_/);
assert.doesNotMatch(client, /One-time use of cash above the reserve is not evaluated here/);
assert.match(projection, /function buildDebtPayoffOneTimeAllocation_/);
assert.match(projection, /function buildDebtPayoffExpectedIncomePlan_/);
assert.match(projection, /function buildDebtPayoffBonusIncomeScenarioAnalysis_/);
assert.match(projection, /function debtPayoffNormalizeBonusScenarioKey_/);
assert.match(projection, /function debtPayoffBonusScenarioSelectedPlan_/);
assert.match(client, /function renderDebtPayoffBonusScenarioHtml_/);
assert.match(client, /function renderDebtPayoffBonusPlanSelectorHtml_/);
assert.match(client, /name="debt_payoff_bonus_plan"/);
assert.match(help, /two comparable cash and payoff scenarios/);
assert.match(help, /same forecast horizon, protected reserve, obligations, and payoff plan/);
assert.match(help, /No bonus/);
assert.match(help, /Include scheduled bonuses as income/);
assert.match(help, /counted once as income/);
assert.match(help, /You choose which scenario drives the displayed plan/);
assert.match(help, /is the default displayed plan/);
assert.match(help, /Compare scenarios/);
assert.match(help, /Conservative plan. Excludes scheduled bonuses/);
assert.match(help, /Counts saved bonuses in their scheduled months. Conditional on receiving them/);
assert.match(help, /Recommendations below use/);
assert.match(help, /selected plan name on its own line/);
assert.match(help, /not an amount allocated or paid directly from the bonus/);
assert.match(help, /session storage/);
assert.match(help, /Bonus income this month/);
assert.match(help, /protected month-end floor/);
assert.match(help, /selected-scenario forecast/);
assert.match(help, /If you choose this extra/);
assert.match(help, /lowest projected month-end cash/);
assert.match(projection, /function buildDebtPayoffBonusScenarioPayoffPlan_/);
assert.match(sliceFunction(projection, 'compareDebtPayoffStrategies_'),
  /oneTimeExtraMonthIndex/);
assert.match(sliceFunction(projection, 'buildDebtPayoffBonusScenarioPayoffPlan_'),
  /bonusEvents: \[\]/);
assert.match(help, /Sustainable recurring extra uses recurring income and recurring commitments only/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusScenarioHtml_'),
  /recurring income and commitments only/);
assert.match(projection, /function buildDebtPayoffKeepLumpRecurringComparison_/);
assert.match(projection, /function collectDebtPayoffIrregularIncomeReceipts_/);
assert.match(projection, /function debtPayoffMaxOneTimePreservingReserve_/);
assert.match(projection, /function debtPayoffMaxOneTimeFromMonthPreservingReserve_/);
assert.match(projection, /function buildDebtPayoffExtraChoiceCashForecast_/);
assert.match(projection, /function attachDebtPayoffExtraChoiceForecasts_/);
assert.match(projection, /function debtPayoffLaterBonusEvents_/);
assert.match(projection, /function debtPayoffInflowsOnOrBeforeMonth_/);
assert.match(help, /Currently safe to act on now stays separate/);
assert.match(help, /later bonuses missing or delayed/);
assert.match(projection, /function debtPayoffBonusScenarioFirstInflowIndex_/);
assert.match(projection, /function evaluateDebtPayoffOneTimeHorizon_/);
assert.match(projection, /function buildDebtPayoffBreakEvenExplanation_/);
assert.match(projection, /function debtPayoffClassifySavedDebtType_/);
assert.match(projection, /function collectDebtPayoffSupportedMinimums_/);
assert.doesNotMatch(sliceFunction(projection, 'debtPayoffClassifySavedDebtType_'),
  /debt\.name|originalName/);
assert.doesNotMatch(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /\.minimumPayment\s*=/);
assert.match(client, /function renderDebtPayoffBreakEvenHtml_/);
assert.match(client, /function renderDebtPayoffDebtMinimumDetailsHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /Debt minimums by account/);
assert.match(help, /split by saved Type into Credit Cards, HELOC, Loans\/Mortgages, and Other\/Unknown/);
assert.match(help, /not estimated as a percentage of a declining balance/);
assert.match(help, /recast or refinance/);
assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /renderDebtPayoffWhyThisPlanHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_'),
  /renderDebtPayoffBreakEvenHtml_/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffBreakEvenHtml_'),
  /optional|adjustable|safe to reduce/i);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffWhyExtraStaysHtml_'),
  /optional|adjustable|safe to reduce/i);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffBreakEvenExplanation_'),
  /optional|adjustable|safe to reduce/i);
assert.match(projection, /DEBT_PAYOFF_ONE_TIME_HORIZON_MONTHS_ = 12/);
assert.doesNotMatch(sliceFunction(projection, 'evaluateDebtPayoffOneTimeHorizon_'),
  /bonusEvents/);
assert.match(sliceFunction(projection, 'evaluateDebtPayoffOneTimeHorizon_'),
  /Optional Cisco bonuses are not assumed/);
assert.match(projection, /function debtPayoffFormatCashSafetyCurrency_/);
assert.match(projection, /function debtPayoffCashSafetySurplusContinuation_/);
assert.match(sliceFunction(projection, 'evaluateDebtPayoffOneTimeHorizon_'),
  /debtPayoffCashSafetySurplusContinuation_/);
assert.doesNotMatch(sliceFunction(projection, 'evaluateDebtPayoffOneTimeHorizon_'),
  /when required payments and the protected reserve is due/);
assert.match(sliceFunction(projection, 'compareDebtPayoffStrategies_'),
  /options.oneTimeExtra/);
assert.match(sliceFunction(projection, 'compareDebtPayoffStrategies_'),
  /parseDebtPayoffScenarioMonthlyExtra_/);
assert.doesNotMatch(capital, /buildDebtPayoffOneTimeAllocation_|debtPayoffMaxOneTimePreservingReserve_/);
assert.doesNotMatch(rolling, /buildDebtPayoffOneTimeAllocation_|debtPayoffMaxOneTimePreservingReserve_/);
assert.doesNotMatch(projection, /not recommended as a one-time extra payment/);
assert.match(client, /function renderDebtPayoffCashSafetyHtml_/);
assert.match(client, /function renderDebtPayoffCashSafetyReconciliationHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /renderDebtPayoffCashSafetyHtml_/);
assert.match(client, /function renderDebtPayoffNestedDetailsHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /Monthly income and commitments/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /Upcoming expenses/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /Variable bills/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffNestedDetailsHtml_'),
  /\sopen/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /The cash-safety check covers three months/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /not a payment and is not saved/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetyHtml_'),
  /Outside this 3-month check/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashSafetyHtml_'),
  /<strong>Horizon:<\/strong>/);
assert.match(client, /function renderDebtPayoffCashSafetySummaryHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Projected cash after three months/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Modeled mixed-commitments walk after three months/);
assert.match(sliceFunction(client, 'renderDebtPayoffBankCashForecastHtml_'),
  /Assumed 50\/50 allocation/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Assumed 50\/50 allocation/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Above reserve at month 3 — not safe to spend/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Projected cash above reserve/);
assert.match(sliceFunction(client, 'renderDebtPayoffOneTimeAllocationHtml_'),
  /required payments and the protected reserve/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /debt-payoff-cash-summary-item[\s\S]*debt-payoff-summary-label[\s\S]*debt-payoff-summary-value/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Available after the three-month check/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /debt-payoff-tone-available/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Projected; one-time use is not evaluated/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /One-time use of cash above the reserve is not evaluated here/);
assert.match(client, /debt-payoff-tone-label/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetyReconciliationHtml_'),
  /In canonical reserve/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetyReconciliationHtml_'),
  /debt-payoff-upcoming-discrepancy/);
assert.match(help, /canonical reserve[\s\S]*?upcoming expenses and property contingency/);
assert.doesNotMatch(debtOverview, /id="debt_payoff_supported_extra"/);
assert.doesNotMatch(debtOverview, /Supported monthly extra/);
assert.match(debtOverview, /id="debt_payoff_recommendation"/);
assert.match(debtOverview, /<details class="debt-payoff-details debt-payoff-what-if">/);
assert.doesNotMatch(debtOverview, /debt-payoff-what-if[^>]*\sopen/);
assert.match(debtOverview, /Optional hypothetical scenario/);
assert.match(debtOverview, /This is a separate hypothetical scenario/);
assert.match(debtOverview, /Monthly extra \(hypothetical only\)/);
assert.doesNotMatch(debtOverview, /Use this amount in a what-if/);
assert.doesNotMatch(client, /Use this amount in a what-if/);
assert.doesNotMatch(client, /function useDebtPayoffSupportedMonthlyExtra_/);
assert.doesNotMatch(client, /function renderDebtPayoffSupportedMonthlyExtra_/);
assert.match(client, /function renderDebtPayoffMonthlyRecommendation_/);
assert.match(client, /<summary>How this was calculated<\/summary>/);
assert.doesNotMatch(client, /<summary>How this amount was calculated<\/summary>/);
assert.match(help, /estimated recurring monthly extra[\s\S]*?monthly recommendation uses it when extra cash can be proven/);
assert.doesNotMatch(help, /Use this amount in a what-if/);
assert.match(help, /recommended extra is computed from saved facts/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffReadData_'),
  /runDebtPayoffStrategyComparison\(\)/,
  'the monthly recommendation must not require a second Compare RPC on load');
assert.match(help, /Active recurring bills marked Varies are not forecast from Default Amount/);
assert.match(help, /YTD running average/);
assert.match(help, /January through the latest completed month this year/);
assert.match(help, /January ÷ 1, January–February ÷ 2/);
assert.match(help, /blank or missing month withholds that bill/);
assert.match(help, /annual or seasonal costs can make it swing/i);
assert.match(client, /function renderDebtPayoffVariableBillEstimatesHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffVariableBillEstimatesHtml_'),
  /YTD window:/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffVariableBillEstimatesHtml_'),
  /YTD running average for/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffVariableBillEstimatesHtml_'),
  /explicit \$0 counts and a blank month withholds this bill/);
assert.match(client, /<th scope="col">Bill<\/th>/);
assert.match(client, /<th scope="col" class="debt-payoff-num">YTD total<\/th>/);
assert.match(client, /<th scope="col" class="debt-payoff-num">Months<\/th>/);
assert.match(client, /<th scope="col" class="debt-payoff-num">Monthly average/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffVariableBillEstimatesHtml_'),
  /rows\.forEach\([\s\S]*Annual or seasonal costs can make this average swing/,
  'the seasonal-cost explanation must not repeat on every variable-bill row');
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /Use this amount in a what-if|useDebtPayoffSupportedMonthlyExtra_|debt-payoff-use-supported-extra|debt_payoff_scenario_extra/,
  'the monthly recommendation must not copy itself into the hypothetical scenario');
assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /renderDebtPayoffCalculationDetailsHtml_/);
assert.doesNotMatch(client, /<summary>View estimate details<\/summary>/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffReadData_'),
  /renderDebtPayoffSupportedMonthlyExtra_/);
assert.match(sliceFunction(client, 'renderDebtPayoffReadData_'),
  /renderDebtPayoffMonthlyRecommendation_\([\s\S]*supportedMonthlyExtra/);
assert.doesNotMatch(sliceFunction(client, 'runDebtPayoffStrategyComparison'),
  /renderDebtPayoffMonthlyRecommendation_|renderDebtPayoffSupportedMonthlyExtra_/,
  'a hypothetical Compare must not overwrite this month’s recommendation');
assert.match(client, /<summary>Calculation assumptions<\/summary>/);
assert.match(client, /<summary>Payoff order and allocation<\/summary>/);
assert.match(client, /<th scope="col">Debt-free<\/th>/);
assert.match(client, /<th scope="col" class="debt-payoff-num">Total interest<\/th>/);
assert.match(client, /<th scope="col" class="debt-payoff-num">vs baseline<\/th>/);
assert.match(client, /function renderDebtPayoffComparisonTableHtml_/);
assert.match(client, /<summary>Payment releases and payoff order<\/summary>/);
assert.match(client, /<summary>View income sources<\/summary>/);
assert.match(client, /<summary>View household bills<\/summary>/);
assert.match(client, /<summary>View debt accounts<\/summary>/);
assert.match(client, /<summary>View investment sources<\/summary>/);
assert.match(client, /Monthly cash picture/);
assert.match(client, /No extra payment this month/);
assert.doesNotMatch(sliceFunction(client, 'formatDebtPayoffRecommendedExtraAmount_'),
  /\$0 extra this month/);
assert.match(sliceFunction(client, 'renderDebtPayoffYourPlanAction_'),
  /No extra payment this month/);
assert.match(sliceFunction(client, 'renderDebtPayoffYourPlanAction_'),
  /Pay extra this month using/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffYourPlanAction_'),
  /Pay an extra /);
assert.match(sliceFunction(client, 'renderDebtPayoffYourPlanBriefWhy_'),
  /Cash after buffers is/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /debt-payoff-timing/);
assert.match(sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_'),
  /<summary>Why this plan\?<\/summary>/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_'),
  /debt-payoff-why-plan[^>]*\sopen/);
assert.match(sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_'),
  /Monthly cash picture/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /This is a recommendation to review/);
assert.match(client, /Lowest modeled interest/);
assert.match(client, /Conditional lowest-interest scenario/);
assert.match(client, /Not affordable or recommended for this month under current facts/);
assert.match(client, /Other modeled strategies/);
assert.match(client, /function debtPayoffLowestModeledInterestKey_/);
assert.match(client, /function debtPayoffCashPictureIsVisible_/);
assert.match(client, /function debtPayoffCashPictureExclusiveOpen_/);
assert.match(sliceFunction(client, 'debtPayoffCashPictureExclusiveOpen_'), /other\.open = false/);
assert.doesNotMatch(client, /<summary>View details<\/summary>/);
assert.match(client, /<summary>Why extra stays \$0\.00<\/summary>/);
assert.match(client, /<td colspan="4">/);
assert.doesNotMatch(client, /<th scope="col">Details<\/th>/);
assert.match(debtOverview, /debt-payoff-panel-title-row[\s\S]*class="small-btn"[\s\S]*loadDebtPayoffReadSection\(\)/);
assert.match(debtOverview, /aria-label="Refresh Debt Overview"/);
assert.doesNotMatch(debtOverview, /<div class="panel-head">[\s\S]*onclick="loadDebtPayoffReadSection\(\)">Refresh<\/button>/);
assert.doesNotMatch(client, /function renderDebtPayoffDatedBonusScenarioHtml_/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /Cisco Mid Year Bonus and Cisco End Year Bonus/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffScenarioBonusForm_'),
  /annualizedMonthlyEquivalent|Annualized monthly equivalent/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffStrategyComparison_'),
  /Avalanche applies monthly extra and bonus payments highest APR first/);
assert.match(debtOverview,
  /id="debt_payoff_recommendation"[\s\S]*Optional hypothetical scenario[\s\S]*id="debt_payoff_scenario_bonus_wrap"[\s\S]*id="debt_payoff_scenario_extra"[\s\S]*Compare strategies[\s\S]*id="debt_payoff_strategy_results"/,
  'Debt Overview must keep one recommendation section and a separate optional scenario');
assert.match(debtOverview, /class="debt-payoff-strategy-controls"[\s\S]*debt_payoff_scenario_extra[\s\S]*Compare strategies/);
assert.match(debtOverview, /class="debt-payoff-bonus-caveat"/);
assert.equal((debtOverview.match(/not used for the 90-day cash reserve/g) || []).length, 1,
  'the optional bonus caveat must appear once in the main flow');
assert.equal((debtOverview.match(/Optional Cisco bonus/g) || []).length, 1);
assert.doesNotMatch(debtOverview, /Annualized monthly equivalent/);
assert.match(help, /one Your plan card is at the top[\s\S]*optional hypothetical scenario/);
assert.doesNotMatch(sliceFunction(projection, 'debtPayoffParseKnownCashFlowSpend_'),
  /Math\.abs/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /el\.value\s*=/);
assert.doesNotMatch(sliceFunction(projection, 'attachDebtPayoffVariableBillHistory_'),
  /setValue\(|appendRow\(|insertColumn|insertCashFlowRow_|ensureCashFlowYearSheet_/);
assert.doesNotMatch(sliceFunction(projection, 'estimateDebtPayoffVariableBillHistory_'),
  /setValue\(|appendRow\(|getRange\(/);
assert.doesNotMatch(sliceFunction(projection, 'readDebtPayoffSupportedMonthlyExtra_'),
  /setValue\(|appendRow\(|insertColumn|insertCashFlowRow_/);
assert.doesNotMatch(sliceFunction(projection, 'collectDebtPayoffSupportedMonthlyExtraInput_'),
  /setValue\(|appendRow\(|insertColumn|insertCashFlowRow_/);
assert.doesNotMatch(capital, /attachDebtPayoffVariableBillHistory_|estimateDebtPayoffVariableBillHistory_/);
assert.doesNotMatch(rolling, /attachDebtPayoffVariableBillHistory_|estimateDebtPayoffVariableBillHistory_/);
assert.match(projection,
  /function getDebtPayoffStrategyComparison\(payload\)[\s\S]*?parseDebtPayoffScenarioMonthlyExtra_\(payload\.monthlyExtra\)/);
assert.match(projection, /recommendationState: 'HYPOTHETICAL'/);
assert.match(projection, /function buildDebtPayoffMonthlyRecommendation_/);
assert.match(projection, /monthlyRecommendation: buildDebtPayoffMonthlyRecommendation_/);
assert.match(projection, /extraIsAffordable: null/);
assert.match(projection, /persisted: false/);
assert.match(projection, /reserveModeled: false/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffMonthlyRecommendation_'),
  /setValue\(|appendRow\(|PAY_EXTRA|PropertiesService|google\.script\.run/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffMonthlyRecommendation_'),
  /bonusSelections|datedBonusScenario|cashFlowScenario|pausePolicyFloors|hypotheticalCommitmentReduction|cashFlowTimeline|shareSaleProceeds/);
assert.match(projection, /function buildDebtPayoffNextDollarComparison_/);
assert.match(projection, /rec.nextDollar = buildDebtPayoffNextDollarComparison_/);
assert.match(projection, /extraTargetNames/);
assert.match(sliceFunction(projection, 'readDebtPayoffSavedPlanningAssumptions_'),
  /CASH_YIELD_DATA_REQUIRED/);
assert.doesNotMatch(sliceFunction(projection, 'readDebtPayoffSavedPlanningAssumptions_'),
  /getOrCreateRetirementSheet_|insertSheet|setValue\(/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffNextDollarComparison_'),
  /CAPITAL_ALLOCATION_DEFAULT_EXPECTED_INVESTMENT_RETURN_|readCapitalAllocationFacts_|buildCapitalAllocationNextDollar_/);
assert.doesNotMatch(capital, /buildDebtPayoffNextDollarComparison_|readDebtPayoffSavedPlanningAssumptions_/);
assert.doesNotMatch(rolling, /buildDebtPayoffNextDollarComparison_|readDebtPayoffSavedPlanningAssumptions_/);
assert.doesNotMatch(thisWeekClient, /buildDebtPayoffNextDollarComparison_/);
assert.match(client, /Compare other uses of this extra/);
assert.match(client, /<strong>Liquidity:<\/strong>/);
assert.match(help, /paying high-APR debt, keeping cash, extra mortgage principal, and investing/);
assert.match(help, /CASH_YIELD_DATA_REQUIRED/);
assert.match(plannerCore, /interestRateKnown: interestRateKnown/);
assert.match(plannerCore, /function debtInterestRateCellIsKnown_/);

assert.match(capital, /coverage: 'CURRENT_WEEK_ONLY'/);
assert.doesNotMatch(capital, /compareDebtPayoffStrategies_|getDebtPayoffStrategyComparison/);
assert.match(rolling, /var ROLLING_DP_RESERVE_DEFAULT_ = 100000;/);
assert.match(rolling, /ROLLING_DP_EXEC_PLAN_SMALL_BALANCE_SNOWBALL_MAX_/);
assert.doesNotMatch(rolling, /getDebtPayoffStrategyComparison|compareDebtPayoffStrategies_/);
assert.doesNotMatch(thisWeekClient, /getDebtPayoffStrategyComparison|debt_payoff_scenario_extra|debt_payoff_scenario_income_increase|cashFlowScenario|share_sale_proceeds/);
assert.doesNotMatch(rollingClient, /getDebtPayoffStrategyComparison|debt_payoff_scenario_extra|debt_payoff_scenario_income_increase|cashFlowScenario|share_sale_proceeds/);
assert.match(help, /hypothetical overlay[\s\S]*?avalanche[\s\S]*?snowball/);

const context = vm.createContext({
  Date,
  Math,
  Number,
  String,
  Array,
  Object,
  JSON,
  isFinite,
  console
});
vm.runInContext(
  sliceFunction(plannerHelpers, 'toNumber_') +
  '\n' + sliceFunction(plannerHelpers, 'fmtCurrency_') +
  '\n' + sliceFunction(plannerHelpers, 'round2_') +
  '\n' + sliceFunction(plannerHelpers, 'formatBalanceAsOfIso_') +
  '\n' + sliceFunction(plannerHelpers, 'parseMonthHeader_') +
  '\n' + sliceFunction(plannerCore, 'debtMinimumPaymentCellIsKnown_') +
  '\n' + sliceFunction(dashboardData, 'normalizeBillName_') +
  '\n' + sliceFunction(dashboardData, 'normalizeYesNo_') +
  '\n' + sliceFunction(dashboardData, 'normalizeFrequency_') +
  '\n' + sliceFrom(incomeSources, 'var CISCO_MID_YEAR_BONUS_PAYEE_', '\nfunction incomeIsExcludedName_') +
  '\n' + sliceFunction(incomeSources, 'incomeIsExcludedName_') +
  '\n' + sliceFunction(incomeSources, 'parseIncomeRecurringStatusFromDashboard_') +
  '\n' + sliceFunction(incomeSources, 'parseIncomeFrequencyFromDashboard_') +
  '\n' + sliceFunction(incomeSources, 'parseIncomeExpectedAmountFromDashboard_') +
  '\n' + sliceFunction(incomeSources, 'applyIncomeForecastFieldsToRow_') +
  '\n' + sliceFrom(incomeSources, 'function ciscoBonusHistoryValueIsFormula_', '\nfunction listCiscoBonusIncomeEntries_') +
  '\n' + sliceFunction(cashflowSetup, 'detectCashFlowLayout_') +
  '\n' + sliceFunction(cashflowSetup, 'cashFlowIsSummaryHeader_') +
  '\n' + sliceFunction(cashflowSetup, 'cashFlowLastSummaryColumnIndex_') +
  '\n' + sliceFrom(cashflowSetup, 'var CASH_FLOW_INCOME_FORECAST_HEADERS_', '\nfunction ensureCashFlowIncomeForecastSchema_') +
  '\n' + sliceFrom(projection, 'var DEBT_PAYOFF_SCENARIO_HORIZON_MONTHS_', ''),
  context
);

function usableDebt(name, balance, apr, min) {
  return {
    name: name,
    active: true,
    balance: balance,
    interestRate: apr,
    minimumPayment: min,
    minimumPaymentKnown: true,
    interestRateKnown: true
  };
}

const asOf = new Date(2026, 9, 7);
const extra = 50;
const debts = [
  usableDebt('High APR Card', 400, 24, 20),
  usableDebt('Small Balance Card', 200, 12, 20)
];
const comparison = context.compareDebtPayoffStrategies_(debts, extra, { asOfDate: asOf });

assert.equal(comparison.persisted, false);
assert.equal(comparison.extraIsAffordable, null);
assert.equal(comparison.reserveModeled, false);
assert.equal(comparison.householdComparisonComplete, true);
assert.equal(comparison.monthlyExtra, extra);
assert.equal(comparison.strategies.avalanche.monthlyExtra, extra);
assert.equal(comparison.strategies.snowball.monthlyExtra, extra);
assert.equal(comparison.strategies.minimum_only.monthlyExtra, 0,
  'minimum-only must not receive the extra amount');
assert.equal(Array.from(comparison.strategies.avalanche.extraPriorityOrder).join('|'),
  'High APR Card|Small Balance Card');
assert.equal(Array.from(comparison.strategies.snowball.extraPriorityOrder).join('|'),
  'Small Balance Card|High APR Card');
assert.equal(comparison.strategies.avalanche.payoffOrder[0].name, 'High APR Card');
assert.equal(comparison.strategies.snowball.payoffOrder[0].name, 'Small Balance Card');
assert.ok(comparison.strategies.avalanche.totalInterest <= comparison.strategies.snowball.totalInterest);
assert.ok(comparison.strategies.snowball.totalInterest <= comparison.strategies.minimum_only.totalInterest);
assert.ok(comparison.strategies.avalanche.interestSavedVsMinimumOnly >=
  comparison.strategies.snowball.interestSavedVsMinimumOnly);
assert.equal(comparison.strategies.minimum_only.interestSavedVsMinimumOnly, 0);
assert.equal(comparison.strategies.minimum_only.debtFreeWithinHorizon, true);
assert.equal(comparison.strategies.avalanche.debtFreeWithinHorizon, true);
assert.match(String(comparison.strategies.avalanche.debtFreeMonthKey), /^\d{4}-\d{2}$/);
assert.ok(comparison.assumptions.some(function(line) {
  return /hypothetical/i.test(line) && /not proof that the extra is affordable/i.test(line);
}));
assert.ok(comparison.assumptions.some(function(line) {
  return /does not model future income, expenses, cash reserves, or changing rates/.test(line);
}));
assert.ok(comparison.assumptions.some(function(line) {
  return /APR ÷ 100 ÷ 12/.test(line);
}));
assert.ok(comparison.assumptions.some(function(line) {
  return /600 months/.test(line);
}));

const zeroExtra = context.compareDebtPayoffStrategies_(debts, 0, { asOfDate: asOf });
assert.equal(zeroExtra.strategies.avalanche.monthlyExtra, 0);
assert.equal(zeroExtra.strategies.snowball.monthlyExtra, 0);
assert.equal(zeroExtra.strategies.avalanche.totalInterest, zeroExtra.strategies.minimum_only.totalInterest);
assert.equal(zeroExtra.strategies.snowball.totalInterest, zeroExtra.strategies.minimum_only.totalInterest);

assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_(50).ok, true);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_(50).amount, 50);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_('').ok, true);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_('').amount, 0);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_(null).amount, 0);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_('1,200.50').amount, 1200.5);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_(-25).ok, false);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_(-25).amount, null);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_('abc').ok, false);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_(Number.NaN).ok, false);
assert.equal(context.parseDebtPayoffScenarioMonthlyExtra_(Number.POSITIVE_INFINITY).ok, false);
assert.notEqual(context.parseDebtPayoffScenarioMonthlyExtra_(50).amount, 200,
  'weekly extra must not be multiplied by four');

assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_(null).applied, false);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({}).applied, false);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  recurringIncomeIncrease: 12000
}).applied, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  recurringIncomeIncrease: 12000
}).useForComparison, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  oneTimeBonusIncome: 50000
}).applied, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  oneTimeBonusIncome: 50000
}).useForComparison, false,
  'a one-time bonus alone must not replace the typed extra comparison');
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  shareSaleProceeds: 25000,
  shareSaleMonth: 11,
  shareSaleYear: 2026
}).applied, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  shareSaleProceeds: 25000,
  shareSaleMonth: 11,
  shareSaleYear: 2026
}).useForComparison, false,
  'share-sale proceeds must not replace the current extra comparison');
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  shareSaleProceeds: 25000
}).proceedsTimingUnknown, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_(null).holdbackKnown, false);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  holdbackAmount: 0
}).holdbackKnown, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  holdbackAmount: 0
}).holdbackAmount, 0);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  holdbackAmount: 5000
}).holdbackAmount, 5000);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  holdbackAmount: 5000
}).useForComparison, false,
  'holdback must not replace the current extra comparison');
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_(null).openingSnapshotMonthKey, '');
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_(null).openingInflowsAlreadyIncluded, null);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_(null).classifiedInflowReflections.length, 0);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  openingInflowsAlreadyIncluded: 'no'
}).openingInflowsAlreadyIncluded, false);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  openingInflowsAlreadyIncluded: 'yes'
}).openingInflowsAlreadyIncluded, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  classifiedInflowReflections: [{
    source: 'Cisco RSU Sale', monthKey: '2026-11', alreadyReflected: 'no'
  }]
}).classifiedInflowReflections[0].alreadyReflected, false);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  classifiedInflowReflections: [{
    source: 'Cisco RSU Sale', monthKey: '2026-11', alreadyReflected: 'no',
    accountSnapshotKey: 'Checking|5000|2026-11-05'
  }]
}).classifiedInflowReflections[0].accountSnapshotKey, 'Checking|5000|2026-11-05');
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  openingSnapshotMonth: 11,
  openingSnapshotYear: 2026
}).openingSnapshotMonthKey, '',
  'overlay month/year must not become the opening snapshot cutoff');
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  classifiedInflowReflections: [{
    source: 'Cisco RSU Sale', monthKey: '2026-11', alreadyReflected: 'no'
  }]
}).useForComparison, false,
  'per-inflow inclusion confirmation must not replace the current extra comparison');
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  shareSaleProceeds: 25000,
  shareSaleMonth: 11
}).ok, false);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  pausePolicyFloors: true
}).pausePolicyFloors, true);
assert.equal(context.parseDebtPayoffHypotheticalCashFlowScenario_({
  recurringIncomeIncrease: -8
}).ok, false);
assert.throws(function() {
  context.getDebtPayoffStrategyComparison({
    monthlyExtra: 0,
    cashFlowScenario: { recurringIncomeIncrease: -8 }
  });
}, /hypothetical recurring income increase/i);
assert.equal(
  context.debtPayoffStrategyComparisonMonthlyExtra_(125, { useForComparison: true, amount: 40 }),
  40);
assert.equal(
  context.debtPayoffStrategyComparisonMonthlyExtra_(125, { useForComparison: false, amount: 40 }),
  125);

assert.throws(function() {
  context.compareDebtPayoffStrategies_(debts, -25, { asOfDate: asOf });
}, /valid monthly extra/i);
assert.throws(function() {
  context.getDebtPayoffStrategyComparison({ monthlyExtra: -25 });
}, /valid monthly extra/i);
assert.throws(function() {
  context.getDebtPayoffStrategyComparison({ monthlyExtra: 'nope' });
}, /valid monthly extra/i);

let compareInvoked = 0;
const originalCompare = context.compareDebtPayoffStrategies_;
context.compareDebtPayoffStrategies_ = function() {
  compareInvoked += 1;
  return originalCompare.apply(this, arguments);
};
compareInvoked = 0;
assert.throws(function() {
  context.getDebtPayoffStrategyComparison({ monthlyExtra: -1 });
}, /valid monthly extra/i);
assert.equal(compareInvoked, 0,
  'invalid extra must not return or invoke a $0 scenario comparison');
context.compareDebtPayoffStrategies_ = originalCompare;

const clientContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite
});
vm.runInContext(sliceFunction(client, 'parseDebtPayoffScenarioExtraText_'), clientContext);
assert.equal(clientContext.parseDebtPayoffScenarioExtraText_('').amount, 0);
assert.equal(clientContext.parseDebtPayoffScenarioExtraText_('   ').amount, 0);
assert.equal(clientContext.parseDebtPayoffScenarioExtraText_('75').ok, true);
assert.equal(clientContext.parseDebtPayoffScenarioExtraText_('75').amount, 75);
assert.equal(clientContext.parseDebtPayoffScenarioExtraText_('-10').ok, false);
assert.equal(clientContext.parseDebtPayoffScenarioExtraText_('abc').ok, false);

let rpcPayloads = [];
let statusCalls = [];
const extraInputEl = { value: '-40' };
const resultsEl = { innerHTML: 'stale' };
const runContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  __debtPayoffReadInFlight_: false,
  __debtPayoffReadRequestId_: 0,
  __debtPayoffStrategyRequestId_: 0,
  document: {
    getElementById: function(id) {
      if (id === 'debt_payoff_scenario_extra') return extraInputEl;
      if (id === 'debt_payoff_strategy_results') return resultsEl;
      return null;
    }
  },
  setStatus: function(id, message, isError) {
    statusCalls.push({ id: id, message: message, isError: isError });
  },
  loadingIndicatorHtml: function() { return 'loading'; },
  google: {
    script: {
      run: {
        withSuccessHandler: function() {
          return {
            withFailureHandler: function() {
              return {
                getDebtPayoffStrategyComparison: function(payload) {
                  rpcPayloads.push(payload);
                }
              };
            }
          };
        }
      }
    }
  }
});
vm.runInContext(
  sliceFunction(client, 'parseDebtPayoffScenarioExtraFromInput_') +
  '\n' + sliceFunction(client, 'parseDebtPayoffScenarioExtraText_') +
  '\n' + sliceFunction(client, 'parseDebtPayoffHypotheticalMoneyFromInput_') +
  '\n' + sliceFunction(client, 'collectDebtPayoffHypotheticalCashFlowScenarioFromInput_') +
  '\n' + sliceFunction(client, 'collectDebtPayoffScenarioBonusSelections_') +
  '\n' + sliceFunction(client, 'debtPayoffScenarioForecastStartMonthKey_') +
  '\n' + sliceFunction(client, 'validateDebtPayoffScenarioBonusSelections_') +
  '\n' + sliceFunction(client, 'runDebtPayoffStrategyComparison'),
  runContext
);
runContext.runDebtPayoffStrategyComparison();
assert.equal(rpcPayloads.length, 0, 'invalid extra must not call the comparison RPC');
assert.equal(resultsEl.innerHTML, '',
  'invalid extra must not display a $0 scenario');
assert.equal(statusCalls.some(function(row) {
  return row.isError && /valid monthly extra/i.test(row.message);
}), true);

extraInputEl.value = '';
rpcPayloads = [];
statusCalls = [];
resultsEl.innerHTML = '';
runContext.runDebtPayoffStrategyComparison();
assert.equal(rpcPayloads.length, 1, 'blank extra must still run the $0 scenario');
assert.equal(rpcPayloads[0].monthlyExtra, 0);
assert.deepEqual(Array.from(rpcPayloads[0].bonusSelections || []), [],
  'bonuses stay off unless explicitly included');
assert.equal(rpcPayloads[0].cashFlowScenario.recurringIncomeIncrease, 0,
  'blank cash-flow fields must not invent a hypothetical change');
assert.equal(rpcPayloads[0].cashFlowScenario.commitmentReduction, 0);
assert.equal(rpcPayloads[0].cashFlowScenario.commitmentIncrease, 0);
assert.equal(rpcPayloads[0].cashFlowScenario.oneTimeBonusIncome, 0);
assert.equal(rpcPayloads[0].cashFlowScenario.shareSaleProceeds, 0);
assert.equal(rpcPayloads[0].cashFlowScenario.shareSaleMonth, '');
assert.equal(rpcPayloads[0].cashFlowScenario.shareSaleYear, '');
assert.equal(rpcPayloads[0].cashFlowScenario.holdbackAmount, '');
assert.equal(rpcPayloads[0].cashFlowScenario.holdbackKnown, false);
assert.equal(rpcPayloads[0].cashFlowScenario.openingInflowsAlreadyIncluded, '');
assert.equal(rpcPayloads[0].cashFlowScenario.classifiedInflowReflections.length, 0);
assert.equal(rpcPayloads[0].cashFlowScenario.pausePolicyFloors, false);
assert.equal(statusCalls.some(function(row) { return row.isError; }), false);

extraInputEl.value = '125.50';
rpcPayloads = [];
runContext.runDebtPayoffStrategyComparison();
assert.equal(rpcPayloads.length, 1);
assert.equal(rpcPayloads[0].monthlyExtra, 125.5);
assert.deepEqual(Array.from(rpcPayloads[0].bonusSelections || []), []);

assert.match(help, /recommendation can appear before the payoff chart/);
assert.match(help, /does not reuse a stored snapshot/);
assert.match(client, /function failDebtPayoffReadLoad_/);
assert.match(client, /function loadDebtPayoffPositionSection_/);
assert.match(sliceFunction(client, 'loadDebtPayoffReadSection'),
  /requestId !== __debtPayoffReadRequestId_/);
assert.match(sliceFunction(client, 'loadDebtPayoffReadSection'),
  /getDebtPayoffRecommendationData\(\)/);
assert.match(sliceFunction(client, 'loadDebtPayoffReadSection'),
  /maybeLoadDebtPayoffPositionIfOpen_\(requestId\)/);
assert.doesNotMatch(sliceFunction(client, 'loadDebtPayoffReadSection'),
  /loadDebtPayoffPositionSection_\(requestId\)/);
assert.doesNotMatch(sliceFunction(client, 'loadDebtPayoffReadSection'),
  /getDebtPayoffReadData\(\)/);
assert.match(client, /function bindDebtPayoffPositionLazyLoad_/);
assert.match(client, /function loadDebtPayoffHouseholdSection_/);
assert.match(body, /id="debt_payoff_position_details"/);
assert.match(sliceFunction(projection, 'getDebtPayoffRecommendationData'),
  /includeHouseholdPlan:\s*false/);
assert.doesNotMatch(sliceFunction(projection, 'getDebtPayoffRecommendationData'),
  /buildDebtPayoffHouseholdPlan_/);
assert.match(sliceFunction(client, 'loadDebtPayoffPositionSection_'),
  /getDebtPayoffPositionData\(\)/);
assert.match(sliceFunction(client, 'loadDebtPayoffPositionSection_'),
  /Payoff data could not be loaded/);
assert.match(sliceFunction(client, 'failDebtPayoffReadLoad_'),
  /setStatus\(\s*'debt_payoff_read_status'[\s\S]*true\s*\)/);
assert.doesNotMatch(sliceFunction(client, 'failDebtPayoffReadLoad_'),
  /Loading payoff data/);
assert.doesNotMatch(sliceFunction(projection, 'getDebtPayoffRecommendationData'),
  /sumExpensePaymentsForDebtPayees_|cash_flow_paid/);
assert.match(sliceFunction(projection, 'getDebtPayoffRecommendationData'),
  /debt_payoff\.recommendation/);
assert.match(sliceFunction(projection, 'getDebtPayoffPositionData'),
  /debt_payoff\.position/);
assert.match(sliceFunction(projection, 'buildDebtPayoffPositionFromFacts_'),
  /sumExpensePaymentsForDebtPayees_/);
assert.match(sliceFunction(projection, 'buildDebtPayoffPositionFromFacts_'),
  /estimateDebtPayoffPositionMonths_/);
assert.match(sliceFunction(projection, 'estimateDebtPayoffPositionMonths_'),
  /debtPayoffContractualPrincipalPayment_/);
assert.match(sliceFunction(projection, 'estimateDebtPayoffPositionMonths_'),
  /debtPayoffModeledPayoffMonths_/);
assert.match(sliceFunction(projection, 'estimateDebtPayoffPositionMonths_'),
  /estimateRoughPayoffMonths_/);
assert.match(sliceFunction(client, 'formatPayoffMonths_'), /Incomplete/);
assert.match(client, /Property loans: months use principal-and-interest only/);
assert.match(help, /Property-loan payoff months in that summary use principal-and-interest only/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffRecommendationFromFacts_'),
  /sumExpensePaymentsForDebtPayees_/);
assert.doesNotMatch(sliceFunction(projection, 'getDebtPayoffRecommendationData'),
  /CacheService|PropertiesService/);
assert.doesNotMatch(sliceFunction(projection, 'getDebtPayoffPositionData'),
  /CacheService|PropertiesService/);
assert.match(sliceFunction(client, 'runDebtPayoffStrategyComparison'),
  /__debtPayoffReadInFlight_/);
assert.match(sliceFunction(client, 'runDebtPayoffStrategyComparison'),
  /requestId !== __debtPayoffStrategyRequestId_/);

const payoffTableWrap = { innerHTML: '' };
const payoffRecWrap = { innerHTML: '' };
const payoffPositionDetails = {
  open: false,
  listeners: [],
  addEventListener: function(name, fn) {
    if (name === 'toggle') this.listeners.push(fn);
  }
};
function openPayoffPositionDetails_() {
  payoffPositionDetails.open = true;
  payoffPositionDetails.listeners.forEach(function(fn) { fn(); });
}
const payoffStatusCalls = [];
const payoffRecRenderCalls = [];
const payoffPosRenderCalls = [];
let pendingPayoffSuccess = null;
let pendingPayoffFailure = null;
let recSuccess = null;
let recFailure = null;
let posSuccess = null;
let posFailure = null;
let recRpcCalls = 0;
let posRpcCalls = 0;
const payoffLoadContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  __debtPayoffReadCache: null,
  __debtPayoffReadRequestId_: 0,
  __debtPayoffStrategyRequestId_: 0,
  __debtPayoffReadInFlight_: false,
  __debtPayoffRecInFlight_: false,
  __debtPayoffPositionInFlight_: false,
  __debtPayoffPositionLoadedRequestId_: 0,
  __debtPayoffPositionBound_: false,
  __debtPayoffHouseholdLoadedRequestId_: 0,
  __debtPayoffRecFailed_: false,
  __debtPayoffBonusPlanSelection_: 'base',
  __debtPayoffLastRec_: null,
  __debtPayoffLastSupported_: null,
  document: {
    getElementById: function(id) {
      if (id === 'debt_payoff_read_table_wrap') return payoffTableWrap;
      if (id === 'debt_payoff_read_status') return { textContent: '', className: '' };
      if (id === 'debt_payoff_read_summary') return { innerHTML: '' };
      if (id === 'debt_payoff_read_recommendations') return { innerHTML: '' };
      if (id === 'debt_payoff_read_meta') return { textContent: '' };
      if (id === 'debt_payoff_read_filter_note') return { textContent: '' };
      if (id === 'debt_payoff_read_chart_wrap') return { innerHTML: '' };
      if (id === 'debt_payoff_strategy_results') return { innerHTML: 'comparison' };
      if (id === 'debt_payoff_recommendation') return payoffRecWrap;
      if (id === 'debt_payoff_position_details') return payoffPositionDetails;
      if (id === 'debt_payoff_scenario_extra') return { value: '25' };
      return null;
    }
  },
  setStatus: function(id, message, isError) {
    payoffStatusCalls.push({ id: id, message: message, isError: isError });
  },
  loadingIndicatorHtml: function(label) { return 'LOADING:' + label; },
  renderDebtPayoffMonthlyRecommendation_: function(rec, supported) {
    payoffRecRenderCalls.push({ rec: rec, supported: supported });
    payoffRecWrap.innerHTML = 'REC';
  },
  renderDebtPayoffScenarioBonusForm_: function() {},
  renderDebtPayoffPositionData_: function(data) {
    payoffPosRenderCalls.push(data);
    payoffTableWrap.innerHTML = 'TABLE';
  },
  google: {
    script: {
      run: {
        withSuccessHandler: function(handler) {
          pendingPayoffSuccess = handler;
          return this;
        },
        withFailureHandler: function(handler) {
          pendingPayoffFailure = handler;
          return this;
        },
        getDebtPayoffRecommendationData: function() {
          recRpcCalls += 1;
          recSuccess = pendingPayoffSuccess;
          recFailure = pendingPayoffFailure;
        },
        getDebtPayoffPositionData: function() {
          posRpcCalls += 1;
          posSuccess = pendingPayoffSuccess;
          posFailure = pendingPayoffFailure;
        }
      }
    }
  }
});
vm.runInContext(
  sliceFunction(client, 'settleDebtPayoffReadInFlight_') +
  '\n' + sliceFunction(client, 'debtPayoffLoadingHtml_') +
  '\n' + sliceFunction(client, 'failDebtPayoffReadLoad_') +
  '\n' + sliceFunction(client, 'clearDebtPayoffRecommendationSurfaces_') +
  '\n' + sliceFunction(client, 'failDebtPayoffRecommendationLoad_') +
  '\n' + sliceFunction(client, 'bindDebtPayoffPositionLazyLoad_') +
  '\n' + sliceFunction(client, 'maybeLoadDebtPayoffPositionIfOpen_') +
  '\n' + sliceFunction(client, 'loadDebtPayoffReadSection') +
  '\n' + sliceFunction(client, 'loadDebtPayoffPositionSection_'),
  payoffLoadContext
);

payoffLoadContext.loadDebtPayoffReadSection();
assert.match(payoffRecWrap.innerHTML, /LOADING:Loading recommendation…/);
assert.equal(payoffTableWrap.innerHTML, '',
  'position tables must not load until Debt balances is opened');
assert.equal(payoffLoadContext.__debtPayoffReadInFlight_, true);
assert.equal(recRpcCalls, 1);
assert.equal(posRpcCalls, 0, 'position must not start until the debt-balances section is opened');
assert.equal(typeof recSuccess, 'function');
assert.equal(typeof recFailure, 'function');

recFailure(new Error('offline'));
assert.equal(payoffRecWrap.innerHTML, '',
  'recommendation failure must clear the recommendation spinner');
assert.equal(payoffTableWrap.innerHTML, '',
  'recommendation failure must not start the position RPC');
assert.equal(posRpcCalls, 0, 'position stays idle after a recommendation failure');
assert.equal(payoffLoadContext.__debtPayoffReadInFlight_, false);
assert.equal(payoffStatusCalls.some(function(row) {
  return row.id === 'debt_payoff_read_status' && row.isError === true && /offline/.test(row.message);
}), true, 'recommendation failure must report a visible error');
assert.equal(payoffRecRenderCalls.length, 0);
assert.equal(payoffPosRenderCalls.length, 0);

payoffStatusCalls.length = 0;
payoffRecRenderCalls.length = 0;
payoffPosRenderCalls.length = 0;
payoffPositionDetails.open = false;
payoffLoadContext.loadDebtPayoffReadSection();
assert.equal(payoffTableWrap.innerHTML, '');
recSuccess({
  monthlyRecommendation: { state: 'RECOMMENDED', monthlyExtra: 50 },
  supportedMonthlyExtra: { available: true, amount: 50 }
});
assert.equal(payoffRecRenderCalls.length, 1);
assert.equal(payoffRecWrap.innerHTML, 'REC',
  'recommendation must paint without waiting for position data');
assert.equal(payoffTableWrap.innerHTML, '',
  'table must stay idle until the debt-balances section is opened');
assert.equal(posRpcCalls, 0);
assert.equal(payoffPosRenderCalls.length, 0);
assert.equal(payoffLoadContext.__debtPayoffReadInFlight_, false);
openPayoffPositionDetails_();
assert.equal(posRpcCalls, 1, 'opening Debt balances must start the position RPC');
assert.match(payoffTableWrap.innerHTML, /LOADING:Loading payoff data…/);
assert.equal(payoffLoadContext.__debtPayoffReadInFlight_, true);
posSuccess({ debts: [{ name: 'Card' }] });
assert.equal(payoffPosRenderCalls.length, 1);
assert.equal(payoffTableWrap.innerHTML, 'TABLE',
  'position success must replace the loading spinner with payoff data');
assert.equal(payoffLoadContext.__debtPayoffReadInFlight_, false);
assert.equal(payoffStatusCalls.some(function(row) {
  return row.id === 'debt_payoff_read_status' && row.isError === true;
}), false);

payoffStatusCalls.length = 0;
payoffRecRenderCalls.length = 0;
payoffPosRenderCalls.length = 0;
payoffPositionDetails.open = false;
payoffLoadContext.loadDebtPayoffReadSection();
recSuccess(null);
assert.equal(payoffRecRenderCalls.length, 0);
assert.equal(payoffRecWrap.innerHTML, '');
assert.equal(payoffTableWrap.innerHTML, '');
assert.equal(payoffStatusCalls.some(function(row) {
  return row.isError === true && /Recommendation could not be loaded/.test(row.message);
}), true, 'empty recommendation success must report a visible error');
openPayoffPositionDetails_();
posSuccess(null);
assert.equal(payoffPosRenderCalls.length, 0);
assert.equal(payoffTableWrap.innerHTML, '',
  'empty position success must not leave Loading payoff data… on screen');
assert.equal(payoffStatusCalls.some(function(row) {
  return row.isError === true && /Payoff data could not be loaded/.test(row.message);
}), true, 'empty position success must report a visible error');

payoffStatusCalls.length = 0;
payoffRecRenderCalls.length = 0;
payoffPosRenderCalls.length = 0;
payoffPositionDetails.open = false;
payoffLoadContext.renderDebtPayoffPositionData_ = function() {
  throw new Error('chart failed');
};
payoffLoadContext.loadDebtPayoffReadSection();
recSuccess({ monthlyRecommendation: { monthlyExtra: 0 }, supportedMonthlyExtra: {} });
assert.equal(payoffRecWrap.innerHTML, 'REC');
openPayoffPositionDetails_();
posSuccess({ debts: [{ name: 'Card' }] });
assert.equal(payoffTableWrap.innerHTML, '',
  'a thrown position handler must clear the loading spinner');
assert.equal(payoffRecWrap.innerHTML, 'REC',
  'a thrown position handler must keep the already-painted recommendation');
assert.equal(payoffStatusCalls.some(function(row) {
  return row.isError === true && /chart failed/.test(row.message);
}), true, 'a thrown position handler must surface the failure');

const firstReadId = payoffLoadContext.__debtPayoffReadRequestId_;
payoffStatusCalls.length = 0;
payoffRecRenderCalls.length = 0;
payoffPosRenderCalls.length = 0;
payoffPositionDetails.open = false;
payoffLoadContext.renderDebtPayoffPositionData_ = function(data) {
  payoffPosRenderCalls.push(data);
  payoffTableWrap.innerHTML = 'TABLE';
};
payoffLoadContext.loadDebtPayoffReadSection();
const staleRecSuccess = recSuccess;
const staleRecFailure = recFailure;
payoffLoadContext.loadDebtPayoffReadSection();
assert.ok(payoffLoadContext.__debtPayoffReadRequestId_ > firstReadId);
staleRecSuccess({ monthlyRecommendation: { monthlyExtra: 9 }, supportedMonthlyExtra: {} });
assert.equal(payoffRecRenderCalls.length, 0,
  'a stale recommendation success must not paint over a newer load');
assert.match(payoffRecWrap.innerHTML, /LOADING:Loading recommendation…/);
assert.equal(payoffTableWrap.innerHTML, '');
staleRecFailure(new Error('stale offline'));
assert.match(payoffRecWrap.innerHTML, /LOADING:Loading recommendation…/,
  'a stale recommendation failure must not clear a newer load');
assert.equal(payoffStatusCalls.some(function(row) {
  return row.isError === true && /stale offline/.test(row.message);
}), false);
recSuccess({ monthlyRecommendation: { monthlyExtra: 25 }, supportedMonthlyExtra: {} });
assert.equal(payoffRecRenderCalls.length, 1);
assert.equal(payoffRecWrap.innerHTML, 'REC');
assert.equal(payoffTableWrap.innerHTML, '');
openPayoffPositionDetails_();
assert.match(payoffTableWrap.innerHTML, /LOADING:Loading payoff data…/);
posSuccess({ debts: [{ name: 'Fresh' }] });
assert.equal(payoffPosRenderCalls.length, 1);
assert.equal(payoffTableWrap.innerHTML, 'TABLE');

const monthHeadersForYear = function(year) {
  const yy = String(year).slice(-2);
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(function(mon) {
    return mon + '-' + yy;
  });
};
const cfPaidDebtNames = ['Card A', 'Card B', 'Loan Depot', 'HELOC'];
const makeCfPaidRows = function(year, amountsByDebt) {
  const header = monthHeadersForYear(year).concat(['Type', 'Payee']);
  const rows = [header];
  cfPaidDebtNames.forEach(function(name) {
    const amount = amountsByDebt[name] || 0;
    const row = [];
    for (let i = 0; i < 12; i++) row.push(i === 0 ? -amount : 0);
    row.push('Expense', name);
    rows.push(row);
  });
  rows.push(['', '', '', '', '', '', '', '', '', '', '', '', 'Income', 'Salary']);
  return rows;
};
const cfPaidStats = {
  lastColumn: 0,
  headerRange: 0,
  dataValues: 0,
  dataDisplay: 0,
  sheetOpens: 0
};
const makeCfPaidSheet = function(rows) {
  return {
    getLastColumn: function() {
      cfPaidStats.lastColumn += 1;
      return rows[0].length;
    },
    getRange: function() {
      cfPaidStats.headerRange += 1;
      return { getDisplayValues: function() { return [rows[0]]; } };
    },
    getDataRange: function() {
      return {
        getValues: function() {
          cfPaidStats.dataValues += 1;
          return rows;
        },
        getDisplayValues: function() {
          cfPaidStats.dataDisplay += 1;
          return rows;
        }
      };
    }
  };
};
const cfPaidSheets = {
  2025: makeCfPaidSheet(makeCfPaidRows(2025, {
    'Card A': 100, 'Card B': 40, 'Loan Depot': 200, 'HELOC': 80
  })),
  2026: makeCfPaidSheet(makeCfPaidRows(2026, {
    'Card A': 50, 'Card B': 10, 'Loan Depot': 25, 'HELOC': 5
  }))
};
const cfPaidContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  getCashFlowSheetName_: function(year) { return 'Cash Flow ' + year; },
  getCashFlowSheet_: function(ss, year) {
    cfPaidStats.sheetOpens += 1;
    const sheet = cfPaidSheets[year];
    if (!sheet) throw new Error('Missing cash flow sheet: Cash Flow ' + year);
    return sheet;
  },
  normalizeName_: function(name) { return String(name || '').trim(); },
  round2_: function(n) {
    return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
  }
});
vm.runInContext(
  sliceFunction(plannerHelpers, 'parseMonthHeader_') +
  '\n' + sliceFunction(plannerHelpers, 'toNumber_') +
  '\n' + sliceFunction(
    fs.readFileSync(new URL('../quick_add_payment.js', import.meta.url), 'utf8'),
    'getCashFlowHeaderMapFromHeaders_') +
  '\n' + sliceFunction(projection, 'sumExpensePaymentsForDebtPayees_') +
  '\n' + sliceFunction(projection, 'sumExpensePaymentsForDebtPayee_'),
  cfPaidContext
);

const beforeCfPaidFullReads = cfPaidDebtNames.length * 2 * 2;
const cfPaidTotals = cfPaidContext.sumExpensePaymentsForDebtPayees_(
  {}, cfPaidDebtNames, [2025, 2026], {}, []);
assert.equal(cfPaidTotals['Card A'], 150);
assert.equal(cfPaidTotals['Card B'], 50);
assert.equal(cfPaidTotals['Loan Depot'], 225);
assert.equal(cfPaidTotals.HELOC, 85);
assert.equal(cfPaidStats.sheetOpens, 2,
  'batched CF paid must open each year sheet once');
assert.equal(cfPaidStats.dataValues, 2,
  'batched CF paid must read each year grid once');
assert.equal(cfPaidStats.dataDisplay, 0,
  'batched CF paid must reuse the header row instead of a second full-sheet display read');
assert.equal(cfPaidStats.headerRange, 2);
assert.equal(beforeCfPaidFullReads, 16,
  'legacy path was 4 debts × 2 years × (values + display) = 16 full-sheet reads');
console.log(
  'Debt Overview CF paid full-sheet reads: before=' +
    beforeCfPaidFullReads +
    ' after=' +
    cfPaidStats.dataValues
);

function makeCountingSheet(rows) {
  const stats = { dataRange: 0, values: 0, display: 0 };
  const range = {
    getValues: function() {
      stats.values += 1;
      return rows;
    },
    getDisplayValues: function() {
      stats.display += 1;
      return rows;
    }
  };
  return {
    stats: stats,
    getLastRow: function() { return rows.length; },
    getLastColumn: function() { return (rows[0] || []).length; },
    getDataRange: function() {
      stats.dataRange += 1;
      JSON.parse(JSON.stringify(rows));
      return range;
    }
  };
}
function elapsedMs_(fn) {
  const start = process.hrtime.bigint();
  fn();
  return Number(process.hrtime.bigint() - start) / 1e6;
}

const recRangeSheets = {
  retirement: makeCountingSheet([
    ['Selected Scenario', 'Base', '', ''],
    ['Expected Annual Return %', 5, 7, 9]
  ]),
  upcoming: makeCountingSheet([
    ['Expense Name', 'Due Date', 'Amount', 'Status', 'Payee']
  ]),
  income: makeCountingSheet([
    ['Name', 'Jan-26', 'Type', 'Payee', 'Recurring', 'Frequency', 'Expected Amount'],
    ['Cisco Pay', 1, 'Income', 'Cisco Pay', 'Yes', 'Biweekly', 1000]
  ]),
  bills: makeCountingSheet([
    ['Payee', 'Default Amount', 'Active', 'Frequency', 'Category', 'Varies'],
    ['Internet', 80, 'Yes', 'Monthly', 'Utilities', 'No']
  ]),
  variable: makeCountingSheet([
    ['Name', 'Jan-26', 'Type', 'Payee'],
    ['Power', -40, 'Expense', 'Power']
  ])
};
const recRangeContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  DEBT_PAYOFF_CASH_SAFETY_LOCATION_: 'Cash Flow → Upcoming',
  toNumber_: function(n) { return Number(n) || 0; },
  round2_: function(n) {
    return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
  },
  normalizeYesNo_: function(value) {
    return String(value || '').trim().toLowerCase() === 'yes' ? 'yes' : 'no';
  },
  normalizeFrequency_: function(value) { return String(value || '').trim() || 'unknown'; },
  debtMinimumPaymentCellIsKnown_: function(value, display) {
    return String(display == null ? value : display).trim() !== '';
  },
  getSheetNames_: function() { return { BILLS: 'INPUT - Bills' }; },
  findLatestCashFlowYearWithIncome_: function() { return 2026; },
  getCashFlowSheet_: function() { return recRangeSheets.income; },
  debtPayoffParseCiscoBonusScenario_: function() { return null; },
  debtPayoffParseConfirmedCashFlowIncome_: function() {
    return { cadenceUnconfirmed: false, incompleteRows: [], sources: [] };
  },
  debtPayoffTryCashFlowSheet_: function() { return recRangeSheets.variable; },
  debtPayoffBillIsVaries_: function() { return true; },
  debtPayoffYtdCompletedMonthKeys_: function() { return ['2026-01']; },
  estimateDebtPayoffVariableBillHistory_: function() { return { ok: true }; }
});
vm.runInContext(
  sliceFunction(projection, 'readDebtPayoffSavedPlanningAssumptions_') +
  '\n' + sliceFunction(projection, 'readDebtPayoffUpcomingObligations_') +
  '\n' + sliceFunction(projection, 'readDebtPayoffSupportedMonthlyExtraIncome_') +
  '\n' + sliceFunction(projection, 'readDebtPayoffSupportedMonthlyExtraBills_') +
  '\n' + sliceFunction(projection, 'attachDebtPayoffVariableBillHistory_'),
  recRangeContext
);

const recRangeBeforeFetches = 5 * 2;
const recAssumption = recRangeContext.readDebtPayoffSavedPlanningAssumptions_({
  getSheetByName: function() { return recRangeSheets.retirement; }
});
assert.equal(recAssumption.expectedInvestmentReturnKnown, true);
assert.equal(recAssumption.expectedInvestmentReturnPct, 7);
assert.equal(recRangeSheets.retirement.stats.dataRange, 1,
  'Retirement assumptions must reuse one getDataRange()');
assert.equal(recRangeSheets.retirement.stats.values, 1);
assert.equal(recRangeSheets.retirement.stats.display, 1);

const upcomingRead = recRangeContext.readDebtPayoffUpcomingObligations_({
  getSheetByName: function() { return recRangeSheets.upcoming; }
});
assert.equal(upcomingRead.ok, true);
assert.equal(recRangeSheets.upcoming.stats.dataRange, 1,
  'Upcoming obligations must reuse one getDataRange()');

const incomeRead = recRangeContext.readDebtPayoffSupportedMonthlyExtraIncome_({});
assert.equal(incomeRead.unavailable, false);
assert.equal(recRangeSheets.income.stats.dataRange, 1,
  'Income Cash Flow must reuse one getDataRange()');

const billsRead = recRangeContext.readDebtPayoffSupportedMonthlyExtraBills_({
  getSheetByName: function() { return recRangeSheets.bills; }
}, []);
assert.equal(billsRead.unavailable, false);
assert.equal(recRangeSheets.bills.stats.dataRange, 1,
  'Bills must reuse one getDataRange()');

recRangeContext.attachDebtPayoffVariableBillHistory_({}, [
  { active: true, payee: 'Power', varies: 'Yes' }
], new Date(2026, 9, 7));
assert.equal(recRangeSheets.variable.stats.dataRange, 1,
  'Variable-bill history must reuse one getDataRange() per Cash Flow year');

const recRangeAfterFetches =
  recRangeSheets.retirement.stats.dataRange +
  recRangeSheets.upcoming.stats.dataRange +
  recRangeSheets.income.stats.dataRange +
  recRangeSheets.bills.stats.dataRange +
  recRangeSheets.variable.stats.dataRange;
assert.equal(recRangeAfterFetches, 5,
  'recommendation helpers must fetch each sheet range once');
assert.equal(recRangeBeforeFetches, 10,
  'legacy recommendation helpers fetched values and display as two ranges each');

const largeGrid = [];
for (let r = 0; r < 250; r++) {
  const row = [];
  for (let c = 0; c < 16; c++) row.push(r === 0 ? 'H' + c : r * 16 + c);
  largeGrid.push(row);
}
const duplicateSheet = makeCountingSheet(largeGrid);
const reusedSheet = makeCountingSheet(largeGrid);
const duplicateMs = elapsedMs_(function() {
  duplicateSheet.getDataRange().getValues();
  duplicateSheet.getDataRange().getDisplayValues();
});
const reusedMs = elapsedMs_(function() {
  const range = reusedSheet.getDataRange();
  range.getValues();
  range.getDisplayValues();
});
assert.equal(duplicateSheet.stats.dataRange, 2);
assert.equal(reusedSheet.stats.dataRange, 1);

const wideCfPaidStats = {
  lastColumn: 0,
  headerRange: 0,
  dataValues: 0,
  dataDisplay: 0,
  sheetOpens: 0
};
const wideCfRows = makeCfPaidRows(2026, {
  'Card A': 50, 'Card B': 10, 'Loan Depot': 25, 'HELOC': 5
});
for (let i = 0; i < 180; i++) {
  const row = [];
  for (let m = 0; m < 12; m++) row.push(m === 0 ? -1 : 0);
  row.push('Expense', 'Other ' + i);
  wideCfRows.push(row);
}
const wideCfSheet = {
  getLastColumn: function() {
    wideCfPaidStats.lastColumn += 1;
    return wideCfRows[0].length;
  },
  getRange: function() {
    wideCfPaidStats.headerRange += 1;
    return { getDisplayValues: function() { return [wideCfRows[0]]; } };
  },
  getDataRange: function() {
    JSON.parse(JSON.stringify(wideCfRows));
    return {
      getValues: function() {
        wideCfPaidStats.dataValues += 1;
        return wideCfRows;
      }
    };
  }
};
const wideCfContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  getCashFlowSheetName_: function(year) { return 'Cash Flow ' + year; },
  getCashFlowSheet_: function() {
    wideCfPaidStats.sheetOpens += 1;
    return wideCfSheet;
  },
  normalizeName_: function(name) { return String(name || '').trim(); },
  round2_: function(n) {
    return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
  }
});
vm.runInContext(
  sliceFunction(plannerHelpers, 'parseMonthHeader_') +
  '\n' + sliceFunction(plannerHelpers, 'toNumber_') +
  '\n' + sliceFunction(
    fs.readFileSync(new URL('../quick_add_payment.js', import.meta.url), 'utf8'),
    'getCashFlowHeaderMapFromHeaders_') +
  '\n' + sliceFunction(projection, 'sumExpensePaymentsForDebtPayees_'),
  wideCfContext
);
const cfPaidBlockMs = elapsedMs_(function() {
  wideCfContext.sumExpensePaymentsForDebtPayees_(
    {}, cfPaidDebtNames, [2026], {}, []);
});
assert.equal(wideCfPaidStats.dataValues, 1);
const recTtfBeforeMs = duplicateMs + cfPaidBlockMs;
const recTtfAfterMs = reusedMs;
console.log(
  'Debt Overview recommendation TTF proxy: before=' +
    recTtfBeforeMs.toFixed(1) +
    'ms (blocked on CF paid + duplicate range fetches) after=' +
    recTtfAfterMs.toFixed(1) +
    'ms (independent rec + one range per sheet)'
);
console.log(
  'Debt Overview recommendation range fetches: before=' +
    recRangeBeforeFetches +
    ' after=' +
    recRangeAfterFetches
);
console.log(
  'Debt Overview same-sheet range materializations: before=' +
    duplicateSheet.stats.dataRange +
    ' (' +
    duplicateMs.toFixed(1) +
    'ms) after=' +
    reusedSheet.stats.dataRange +
    ' (' +
    reusedMs.toFixed(1) +
    'ms)'
);
console.log(
  'Debt Overview CF paid work no longer on recommendation TTF: ' +
    cfPaidBlockMs.toFixed(1) +
    'ms'
);

const ttfHouseholdDebts = [
  usableDebt('High APR Card', 400, 24, 20),
  usableDebt('Small Balance Card', 200, 12, 20),
  usableDebt('Car Loan', 12000, 6.5, 280),
  usableDebt('HELOC', 40000, 8, 400),
  usableDebt('Mortgage A', 350000, 4.2, 1800),
  usableDebt('Mortgage B', 210000, 3.9, 1100),
  usableDebt('Card C', 3500, 19.99, 95),
  usableDebt('Card D', 800, 22, 40)
];
const ttfSupported = {
  available: true,
  amount: 0,
  reserveProtects: true,
  deficit: true,
  usableCashAfterBuffers: 0,
  requiredReserveAmount: 44012.19,
  recurringSurplusBeforeReserve: -11066.68,
  cashSafety: {
    oneTimeAllocationEvaluated: true,
    oneTimeAmount: 0,
    remainingAboveReserve: 0
  }
};
const householdPlanMs = elapsedMs_(function() {
  context.buildDebtPayoffHouseholdPlan_(ttfHouseholdDebts, {
    asOfDate: asOf,
    monthlyExtra: 0,
    extraIsSafe: false,
    reserveBreached: true
  });
});
const recWithHousehold = context.buildDebtPayoffMonthlyRecommendation_(
  ttfHouseholdDebts, ttfSupported, { asOfDate: asOf });
const recWithoutHouseholdMs = elapsedMs_(function() {
  context.buildDebtPayoffMonthlyRecommendation_(
    ttfHouseholdDebts, ttfSupported, {
      asOfDate: asOf,
      includeHouseholdPlan: false
    });
});
const recWithoutHousehold = context.buildDebtPayoffMonthlyRecommendation_(
  ttfHouseholdDebts, ttfSupported, {
    asOfDate: asOf,
    includeHouseholdPlan: false
  });
assert.equal(recWithHousehold.monthlyExtra, 0);
assert.equal(recWithoutHousehold.monthlyExtra, recWithHousehold.monthlyExtra);
assert.equal(recWithoutHousehold.state, recWithHousehold.state);
assert.equal(recWithoutHousehold.code, recWithHousehold.code);
assert.equal(recWithoutHousehold.reason, recWithHousehold.reason);
assert.equal(recWithoutHousehold.householdPlanDeferred, true);
assert.equal(recWithoutHousehold.householdPlan, null);
assert.ok(recWithHousehold.householdPlan && recWithHousehold.householdPlan.strategies);
assert.equal(
  recWithoutHousehold.protection && recWithoutHousehold.protection.usableCashAfterBuffers,
  recWithHousehold.protection && recWithHousehold.protection.usableCashAfterBuffers
);
console.log(
  'Debt Overview household plan CPU: ' +
    householdPlanMs.toFixed(1) +
    'ms on first paint before, 0ms after deferral'
);
console.log(
  'Debt Overview Your plan CPU without household simulations: ' +
    recWithoutHouseholdMs.toFixed(1) +
    'ms'
);

rpcPayloads = [];
statusCalls = [];
resultsEl.innerHTML = 'stale';
runContext.__debtPayoffReadInFlight_ = true;
extraInputEl.value = '50';
runContext.runDebtPayoffStrategyComparison();
assert.equal(rpcPayloads.length, 0,
  'Compare must not run a second RPC while payoff data is still loading');
assert.equal(resultsEl.innerHTML, 'stale',
  'Compare during payoff load must not replace results or hide the table spinner');
assert.equal(statusCalls.some(function(row) {
  return !row.isError && /still loading/i.test(row.message);
}), true);
runContext.__debtPayoffReadInFlight_ = false;

const overpay = context.simulateDebtPayoffSchedule_(
  [usableDebt('Tiny', 100, 0, 10)], 1000, 'avalanche', { asOfDate: asOf });
assert.equal(overpay.debtFreeWithinHorizon, true);
assert.equal(overpay.debtFreeMonthIndex, 1);
assert.equal(overpay.remainingBalance, 0);
assert.ok(overpay.totalInterest >= 0);
assert.equal(overpay.payoffOrder.length, 1);

const stuck = usableDebt('Stuck', 10000, 24, 50);
const cannot = context.compareDebtPayoffStrategies_([stuck], 0, {
  asOfDate: asOf,
  horizonMonths: 24
});
assert.equal(Array.from(cannot.strategies.minimum_only.cannotAmortizeAtMinimum).join('|'),
  'Stuck');
assert.equal(cannot.strategies.minimum_only.debtFreeWithinHorizon, false);
assert.equal(cannot.strategies.minimum_only.debtFreeMonthKey, null);

const extraUnsticks = context.compareDebtPayoffStrategies_([stuck], 400, {
  asOfDate: asOf,
  horizonMonths: 120
});
assert.equal(Array.from(extraUnsticks.strategies.avalanche.cannotAmortizeAtMinimum).join('|'),
  'Stuck');
assert.equal(extraUnsticks.strategies.avalanche.debtFreeWithinHorizon, true);

const missingApr = context.compareDebtPayoffStrategies_([
  usableDebt('Known Card', 400, 24, 20),
  {
    name: 'Blank APR Card',
    active: true,
    balance: 900,
    interestRate: 0,
    minimumPayment: 25,
    minimumPaymentKnown: true,
    interestRateKnown: false
  }
], 50, { asOfDate: asOf });
assert.equal(missingApr.householdComparisonComplete, false);
assert.equal(missingApr.blockers.length, 1);
assert.equal(missingApr.blockers[0].name, 'Blank APR Card');
assert.equal(Array.from(missingApr.modeledDebtNames).join('|'), 'Known Card');
assert.equal(missingApr.strategies.avalanche.payoffOrder.some(function(row) {
  return row.name === 'Blank APR Card';
}), false);

const missingMin = context.compareDebtPayoffStrategies_([
  usableDebt('Known Card', 400, 24, 20),
  {
    name: 'Blank Min Card',
    active: true,
    balance: 900,
    interestRate: 19.99,
    minimumPayment: 0,
    minimumPaymentKnown: false,
    interestRateKnown: true
  }
], 50, { asOfDate: asOf });
assert.equal(missingMin.householdComparisonComplete, false);
assert.equal(missingMin.blockers[0].name, 'Blank Min Card');
assert.equal(missingMin.strategies.minimum_only.payoffOrder.some(function(row) {
  return row.name === 'Blank Min Card';
}), false);

const emptyHousehold = context.compareDebtPayoffStrategies_([], 200, { asOfDate: asOf });
assert.equal(emptyHousehold.householdComparisonComplete, false);
assert.equal(emptyHousehold.strategies.avalanche.debtFreeWithinHorizon, false);
assert.equal(emptyHousehold.strategies.avalanche.monthlyExtra, 200);
assert.equal(emptyHousehold.strategies.snowball.monthlyExtra, 200);

const rateContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  DEBT_LEGACY_FALLBACK_: { BALANCE_OR_MIN: 'BALANCE_OR_MIN' },
  isDebtInactive_: function() { return false; },
  normalizeName_: function(name) { return String(name || '').trim(); }
});
vm.runInContext(
  sliceFunction(plannerHelpers, 'toNumber_') +
  '\n' + sliceFunction(plannerHelpers, 'round2_') +
  '\n' + sliceFunction(plannerCore, 'debtMinimumPaymentCellIsKnown_') +
  '\n' + sliceFunction(plannerCore, 'debtInterestRateCellIsKnown_') +
  '\n' + sliceFunction(plannerCore, 'normalizeDebts_'),
  rateContext
);

assert.equal(rateContext.debtInterestRateCellIsKnown_('', ''), false);
assert.equal(rateContext.debtInterestRateCellIsKnown_(0, '0.00%'), true);
assert.equal(rateContext.debtInterestRateCellIsKnown_('n/a', 'n/a'), false);

const normalizedUnknownApr = rateContext.normalizeDebts_([{
  'Account Name': 'Unknown APR Card',
  'Account Balance': 500,
  'Minimum Payment': 25,
  'Int Rate': '',
  '__display__Int Rate': '',
  Active: 'Yes',
  Type: 'Credit Card'
}], {});
assert.equal(normalizedUnknownApr[0].interestRateKnown, false);
assert.equal(normalizedUnknownApr[0].interestRate, 0);
assert.equal(normalizedUnknownApr[0].minimumPaymentKnown, true);

const normalizedZeroApr = rateContext.normalizeDebts_([{
  'Account Name': 'Zero APR Card',
  'Account Balance': 500,
  'Minimum Payment': 25,
  'Int Rate': 0,
  '__display__Int Rate': '0.00%',
  Active: 'Yes',
  Type: 'Credit Card'
}], {});
assert.equal(normalizedZeroApr[0].interestRateKnown, true);
assert.equal(normalizedZeroApr[0].interestRate, 0);

const renderRecommendation = sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_');
assert.doesNotMatch(renderRecommendation, /debt_payoff_scenario_extra/,
  'the estimate must not auto-fill the hypothetical extra field');
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashFlowScenarioHtml_'),
  /debt_payoff_scenario_extra|el\.value\s*=/,
  'a hypothetical extra must be passed into Compare, not typed into the extra field');
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffCashFlowTimelineHtml_'),
  /debt_payoff_scenario_extra|el\.value\s*=/,
  'the timeline must not write a modeled extra into the typed extra field');
assert.doesNotMatch(renderRecommendation, /<button/,
  'the monthly recommendation must not offer a copy-to-scenario button');

function confirmedIncome(name, monthlyAmount) {
  return {
    rawPayee: name,
    name: name,
    recurringConfirmed: true,
    cadenceKnown: true,
    frequency: 'monthly',
    expectedAmount: monthlyAmount,
    amountKnown: true
  };
}

const baseSupported = {
  recurringIncomeSources: [confirmedIncome('Salary', 4000)],
  incomeUnavailable: false,
  debts: [{
    name: 'Card', active: true, balance: 800, minimumPayment: 500,
    minimumPaymentKnown: true
  }],
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No'
  }],
  policyFloors: [],
  usableCashAfterBuffers: 5000,
  usableCashKnown: true,
  reserveKnown: true,
  requiredReserveAmount: 1000
};

const surplus = context.buildDebtPayoffSupportedMonthlyExtra_(baseSupported);
assert.equal(surplus.available, true);
assert.equal(surplus.cashPicture.income.total, 4000);
assert.equal(surplus.cashPicture.income.sources[0].name, 'Salary');
assert.equal(surplus.cashPicture.income.sources[0].amount, 4000);
assert.equal(surplus.cashPicture.householdBills.total, 1000);
assert.equal(surplus.cashPicture.householdBills.required, 1000);
assert.equal(surplus.cashPicture.householdBills.requiredSources[0].name, 'Rent');
assert.equal(surplus.cashPicture.householdBills.requiredSources[0].amount, 1000);
assert.equal(surplus.cashPicture.debtPayments.total, 500);
assert.equal(surplus.cashPicture.debtPayments.accounts[0].name, 'Card');
assert.equal(surplus.cashPicture.debtPayments.accounts[0].amount, 500);
assert.equal(surplus.cashPicture.investments.total, 0);
assert.equal(surplus.cashPicture.shortfall, 0);
assert.equal(surplus.cashPicture.surplus, 2500);
assert.equal(
  context.debtPayoffRecommendationProtection_(surplus).cashPicture.income.total,
  4000
);
assert.equal(surplus.bankCashForecast.accurate, false,
  'blank Payment Source without Cash Flow history stays unconfirmed');
assert.equal(surplus.recurringSurplusBeforeReserve, 2500);
assert.equal(surplus.amount, 0,
  'no-card mixed-commitments walk cannot produce a positive extra');
assert.equal(surplus.cashSafety.safe, false,
  'no-card mixed-commitments walk cannot produce a safe status');
assert.equal(surplus.cashSafety.unconfirmed, true);

const auditCommitmentsPicture = context.buildDebtPayoffCashPicture_({
  components: {
    recurringIncomeMonthly: 22033.22,
    recurringBillsMonthly: 4826.51,
    variableBillsMonthly: 4156.64,
    debtMinimumsMonthly: 21877.05,
    policyFloorMonthly: 2166.67,
    unmatchedInvestmentBillsMonthly: 15
  }
});
assert.equal(auditCommitmentsPicture.householdBills.total, 8983.15);
assert.equal(auditCommitmentsPicture.investments.total, 2181.67);
assert.equal(auditCommitmentsPicture.shortfall, 11008.65);
assert.equal(auditCommitmentsPicture.surplus, -11008.65);

const fundingMonthKeys = ['2026-01', '2026-02'];
const auditFundingDisplay = [
  ['Type', 'Flow Source', 'Payee', 'Active', 'Jan-26', 'Feb-26'],
  ['Expense', 'CREDIT_CARD', 'Costco', 'YES', '-400.00', '-400.00'],
  ['Expense', 'CASH', 'Rent', 'YES', '-1,000.00', '-1,000.00'],
  ['Expense', 'CASH', 'Credit Card - Chase', 'YES', '-400.00', '-400.00'],
  ['Expense', 'CREDIT_CARD', 'DMV Lexus', 'YES', '-50.00', '-50.00'],
  ['Expense', 'CREDIT_CARD', 'Southwest Airlines', 'YES', '-200.00', '-200.00'],
  ['Expense', 'CASH', 'Credit Card - Southwest', 'YES', '-25.00', '-25.00']
];
const auditFundingIndex = context.debtPayoffBuildCashFlowExpenseFundingIndex_(
  auditFundingDisplay, auditFundingDisplay, fundingMonthKeys);
assert.equal(
  auditFundingIndex.byPayeeKey[context.debtPayoffScenarioPayeeKey_('Costco')].flowSource,
  'CREDIT_CARD'
);
assert.equal(
  auditFundingIndex.byPayeeKey[context.debtPayoffScenarioPayeeKey_('Credit Card - Chase')].flowSource,
  'CASH'
);
assert.equal(
  auditFundingIndex.byPayeeKey[context.debtPayoffScenarioPayeeKey_('Southwest Airlines')].flowSource,
  'CREDIT_CARD'
);
assert.notEqual(
  context.debtPayoffScenarioPayeeKey_('Southwest Airlines'),
  context.debtPayoffScenarioPayeeKey_('Credit Card - Southwest')
);

const cardFundedBills = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [
    {
      payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
      active: true, varies: 'No', paymentSource: 'CASH'
    },
    {
      payee: 'Costco', amount: 400, amountKnown: true, frequency: 'monthly',
      active: true, varies: 'No', paymentSource: 'CREDIT_CARD'
    }
  ],
  debts: [{
    name: 'Credit Card - Chase',
    type: 'Credit Card',
    active: true,
    balance: 800,
    minimumPayment: 25,
    minimumPaymentKnown: true,
    dueDay: 15,
    dueDayKnown: true
  }],
  cashFlowExpenseFunding: auditFundingIndex
}));
assert.equal(cardFundedBills.cashPicture.householdBills.total, 1400,
  'card-funded bills stay in the modeled commitments picture');
assert.equal(cardFundedBills.cashPicture.debtPayments.total, 25);
assert.equal(cardFundedBills.bankCashForecast.cardPurchasesMonthly, 400);
assert.equal(cardFundedBills.bankCashForecast.cashPaymentsMonthly, 1000);
assert.equal(cardFundedBills.bankCashForecast.observedCardPaymentsMonthly, 25,
  'the saved credit-card minimum is the planned cash payment');
assert.equal(cardFundedBills.bankCashForecast.observedCardPayments[0].amount, 25);
assert.equal(cardFundedBills.bankCashForecast.observedCardPayments[0].dueDay, 15);
assert.equal(cardFundedBills.bankCashForecast.observedCardPayments[0].source, 'saved_minimum');
assert.equal(cardFundedBills.bankCashForecast.observedCardPayments[0].historicalCashFlowAverage, 400);
assert.notEqual(cardFundedBills.bankCashForecast.observedCardPayments[0].amount, 400,
  'a historical Cash Flow payment above minimum does not replace the planned minimum');
assert.equal(cardFundedBills.bankCashForecast.accurate, true);
assert.equal(cardFundedBills.bankCashForecast.preventsSafeToSpend, false);
assert.equal(cardFundedBills.cashSafety.incomplete, false);
assert.equal(cardFundedBills.cashSafety.bankCashWalkSupported, true);
assert.equal(cardFundedBills.cashSafety.unconfirmed, false);
assert.equal(cardFundedBills.cashPicture.surplus, 2575,
  'modeled commitments gap still includes the card-funded Costco bill');
assert.equal(cardFundedBills.bankCashSurplus, 2975,
  'bank-cash plan excludes the CREDIT_CARD bill from immediate outflow');
assert.equal(cardFundedBills.amount, 2975,
  'extra comes from the minimum-payment bank-cash walk, not mixed surplus');
assert.notEqual(cardFundedBills.amount, 2575);
assert.notEqual(cardFundedBills.amount, 2600);
assert.equal(cardFundedBills.cashSafety.safe, true);
assert.ok(cardFundedBills.cashSafety.remainingAboveReserve > 0);
const cardFundedBillsRec = context.buildDebtPayoffMonthlyRecommendation_(
  [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    interestRate: 24, interestRateKnown: true, minimumPayment: 25, minimumPaymentKnown: true
  }],
  cardFundedBills,
  { asOfDate: asOf }
);
assert.equal(cardFundedBillsRec.state, 'RECOMMENDED');
assert.equal(cardFundedBillsRec.monthlyExtra, 2975);
assert.notEqual(cardFundedBillsRec.state, 'WITHHELD',
  'unassigned CREDIT_CARD purchases must not withhold extra by themselves');
assert.equal(cardFundedBillsRec.omittedCardSpendFromBalances, true);
assert.equal(cardFundedBillsRec.debtFreeDateProven, false);
assert.equal(cardFundedBillsRec.payoffTimingReliable, false);
assert.equal(cardFundedBillsRec.comparison.omittedCardSpendFromBalances, true);
assert.equal(cardFundedBillsRec.comparison.strategies.avalanche.omittedCardSpendFromBalances, true);
assert.equal(cardFundedBillsRec.comparison.strategies.avalanche.payoffTimingReliable, false);
assert.equal(cardFundedBillsRec.comparison.strategies.avalanche.debtFreeDateProven, false);
assert.equal(cardFundedBillsRec.comparison.strategies.avalanche.omittedCardSpendMonthly, 400);
assert.match(String(cardFundedBillsRec.why), /not added to projected balances/);
assert.match(String(cardFundedBillsRec.why), /do not prove debt freedom/);
assert.match(String(cardFundedBillsRec.why), /Costco/);
assert.doesNotMatch(String(cardFundedBillsRec.why), /invent an APR|Southwest Airlines/);
assert.equal(cardFundedBillsRec.householdPlan.omittedCardSpendFromBalances, true);
assert.match(String(cardFundedBillsRec.householdPlan.assumptions.join(' ')),
  /not added to projected balances/);

const conflictSource = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [{
    payee: 'DMV Lexus', amount: 50, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Toyota', type: 'Loan', active: true, balance: 12000,
    minimumPayment: 400, minimumPaymentKnown: true, dueDay: 1, dueDayKnown: true
  }],
  cashFlowExpenseFunding: auditFundingIndex
}));
assert.equal(conflictSource.bankCashForecast.cashPayments[0].method, 'CASH',
  'standing Payment Source is the planned method');
assert.equal(conflictSource.bankCashForecast.cashPayments[0].flowSource, 'CREDIT_CARD');
assert.equal(conflictSource.bankCashForecast.unconfirmed.length, 0,
  'Flow Source does not override a valid standing Payment Source');
assert.equal(conflictSource.bankCashForecast.preventsSafeToSpend, false);

const missingCardTiming = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase',
    type: 'Credit Card',
    active: true,
    balance: 800,
    minimumPayment: 25,
    minimumPaymentKnown: true,
    dueDayKnown: false
  }],
  cashFlowExpenseFunding: auditFundingIndex
}));
assert.ok(missingCardTiming.bankCashForecast.incomplete.some(function(row) {
  return row.code === 'CARD_PAYMENT_DUE_DATE_UNKNOWN';
}));
assert.equal(missingCardTiming.bankCashForecast.accurate, false);
assert.equal(missingCardTiming.bankCashForecast.preventsSafeToSpend, true);
assert.equal(missingCardTiming.amount, 0);
assert.equal(missingCardTiming.deficit, false);
assert.equal(missingCardTiming.cashSafety.safe, false,
  'incomplete card due date cannot produce a safe cash-safety status');
assert.equal(missingCardTiming.cashSafety.incomplete, true);
assert.ok(missingCardTiming.cashSafety.affectingUnknowns.some(function(row) {
  return row.unknown === 'timing';
}));
assert.ok(!(Number(missingCardTiming.cashSafety.oneTimeAmount) > 0.005));
assert.equal(missingCardTiming.keepLumpRecurringComparison.lumpSum.supported, false);
assert.ok(!(Number(missingCardTiming.keepLumpRecurringComparison.lumpSum.amount) > 0.005),
  'incomplete timing withholds a lump labeled safe from the mixed walk');

const missingCardAmount = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Citi',
    type: 'Credit Card',
    active: true,
    balance: 900,
    minimumPayment: 35,
    minimumPaymentKnown: true,
    dueDay: 8,
    dueDayKnown: true
  }],
  cashFlowExpenseFunding: auditFundingIndex
}));
assert.equal(missingCardAmount.bankCashForecast.observedCardPayments[0].amount, 35,
  'a card with a saved minimum and due day uses that minimum even with no Cash Flow history');
assert.equal(missingCardAmount.bankCashForecast.incomplete.length, 0);
assert.equal(missingCardAmount.bankCashForecast.preventsSafeToSpend, false);
assert.equal(missingCardAmount.cashSafety.bankCashWalkSupported, true);
const cashOnlyMinRec = context.buildDebtPayoffMonthlyRecommendation_(
  [{
    name: 'Credit Card - Citi', type: 'Credit Card', active: true, balance: 900,
    interestRate: 22, interestRateKnown: true, minimumPayment: 35, minimumPaymentKnown: true
  }],
  missingCardAmount,
  { asOfDate: asOf }
);
assert.equal(cashOnlyMinRec.state, 'RECOMMENDED');
assert.ok(cashOnlyMinRec.monthlyExtra > 0);
assert.equal(cashOnlyMinRec.omittedCardSpendFromBalances, false,
  'CASH-only bills do not mark payoff dates conditional for omitted card spend');
assert.equal(cashOnlyMinRec.debtFreeDateProven, true);

const hiddenReserveBreach = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Rent', amount: 500, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Hidden',
    type: 'Credit Card',
    active: true,
    balance: 4000,
    minimumPayment: 25,
    minimumPaymentKnown: true,
    dueDay: 12,
    dueDayKnown: true
  }],
  cashFlowExpenseFunding: auditFundingIndex
}));
assert.equal(hiddenReserveBreach.cashPicture.surplus, 3475,
  'the modeled commitments picture still uses the saved minimum');
assert.equal(hiddenReserveBreach.bankCashForecast.observedCardPayments[0].amount, 25);
assert.equal(hiddenReserveBreach.bankCashForecast.preventsSafeToSpend, false);

const noMerchantGuess = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [{
    payee: 'Southwest Airlines', amount: 200, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CREDIT_CARD'
  }],
  debts: [{
    name: 'Credit Card - Southwest',
    type: 'Credit Card',
    active: true,
    balance: 300,
    minimumPayment: 25,
    minimumPaymentKnown: true,
    dueDay: 10,
    dueDayKnown: true
  }],
  cashFlowExpenseFunding: auditFundingIndex
}));
assert.equal(noMerchantGuess.bankCashForecast.cardPurchases[0].name, 'Southwest Airlines');
assert.equal(noMerchantGuess.bankCashForecast.observedCardPayments[0].name, 'Credit Card - Southwest');
assert.equal(noMerchantGuess.bankCashForecast.observedCardPayments[0].amount, 25);
assert.equal(
  noMerchantGuess.bankCashForecast.cardPurchases[0].name ===
    noMerchantGuess.bankCashForecast.observedCardPayments[0].name,
  false
);
assert.equal(noMerchantGuess.bankCashForecast.observedCardPayments[0].source, 'saved_minimum');
const noMerchantRec = context.buildDebtPayoffMonthlyRecommendation_(
  [{
    name: 'Credit Card - Southwest', type: 'Credit Card', active: true, balance: 300,
    interestRate: 22, interestRateKnown: true, minimumPayment: 25, minimumPaymentKnown: true
  }],
  noMerchantGuess,
  { asOfDate: asOf }
);
assert.equal(noMerchantRec.state, 'RECOMMENDED');
assert.ok(noMerchantRec.monthlyExtra > 0);
assert.equal(noMerchantRec.omittedCardSpendFromBalances, true);
assert.doesNotMatch(JSON.stringify(noMerchantRec.comparison.strategies),
  /"name":"Southwest Airlines"/);

const blankPaymentSource = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }]
}));
assert.equal(blankPaymentSource.bankCashForecast.unconfirmed[0].code, 'FUNDING_METHOD_UNKNOWN');
assert.equal(blankPaymentSource.bankCashForecast.preventsSafeToSpend, true);
assert.equal(blankPaymentSource.cashSafety.safe, false);
assert.equal(blankPaymentSource.amount, 0);

const duplicateDebtNamedBill = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [
    {
      payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
      active: true, varies: 'No', paymentSource: 'CASH'
    },
    {
      payee: 'Credit Card - Chase', amount: 25, amountKnown: true, frequency: 'monthly',
      active: true, varies: 'No', paymentSource: 'CASH'
    }
  ],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }]
}));
assert.equal(duplicateDebtNamedBill.cashPicture.householdBills.total, 1000,
  'a duplicate debt-named bill does not add the minimum a second time');
assert.equal(duplicateDebtNamedBill.cashPicture.debtPayments.total, 25);
assert.equal(duplicateDebtNamedBill.bankCashForecast.observedCardPaymentsMonthly, 25);
assert.equal(duplicateDebtNamedBill.bankCashForecast.cashPaymentsMonthly, 1000);

const upcomingCashAndCard = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  upcomingExpenses: [
    {
      name: 'Insurance', dueDate: '2026-10-20', dueDateKnown: true,
      amount: 300, amountKnown: true, accountSource: 'Cash'
    },
    {
      name: 'Furniture', dueDate: '2026-10-20', dueDateKnown: true,
      amount: 800, amountKnown: true, accountSource: 'Credit Card'
    }
  ]
}));
assert.equal(upcomingCashAndCard.bankCashForecast.cashUpcomingMonthly, 300);
assert.equal(upcomingCashAndCard.bankCashForecast.cardUpcomingMonthly, 800);
assert.equal(upcomingCashAndCard.bankCashForecast.observedCardPaymentsMonthly, 25,
  'Upcoming Credit Card is not treated as a statement payment');
assert.equal(upcomingCashAndCard.bankCashForecast.preventsSafeToSpend, false);

const upcomingCreditCardsPlural = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  upcomingExpenses: [{
    name: 'Appliances', dueDate: '2026-10-20', dueDateKnown: true,
    amount: 500, amountKnown: true, accountSource: ' Credit Cards '
  }]
}));
assert.equal(upcomingCreditCardsPlural.bankCashForecast.cardUpcomingMonthly, 500);
assert.equal(upcomingCreditCardsPlural.bankCashForecast.cardUpcoming[0].method, 'CREDIT_CARD');
assert.equal(upcomingCreditCardsPlural.bankCashForecast.unconfirmed.length, 0,
  'Account / Source “Credit Cards” is card-funded, not an unknown method');
assert.equal(upcomingCreditCardsPlural.bankCashForecast.preventsSafeToSpend, false);
assert.ok(!(upcomingCreditCardsPlural.bankCashForecast.unconfirmed || []).some(function(row) {
  return row.code === 'UPCOMING_FUNDING_UNKNOWN';
}));
assert.equal(upcomingCreditCardsPlural.amount, 2975,
  'plural Credit Cards does not withhold extra from a complete min-payment walk');

const upcomingCashPlusCard = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  upcomingExpenses: [{
    name: 'Kitchen remodel', dueDate: '2026-10-20', dueDateKnown: true,
    amount: 4000, amountKnown: true, accountSource: 'Cash + Credit Card'
  }]
}));
assert.equal(upcomingCashPlusCard.bankCashForecast.cashUpcomingMonthly, 2000,
  'Cash + Credit Card contributes 50% as a cash outflow');
assert.equal(upcomingCashPlusCard.bankCashForecast.cardUpcomingMonthly, 2000,
  'Cash + Credit Card contributes 50% as card-funded spending');
assert.equal(
  upcomingCashPlusCard.bankCashForecast.cashUpcomingMonthly +
    upcomingCashPlusCard.bankCashForecast.cardUpcomingMonthly,
  4000,
  'the full $4,000 is represented once across cash and card halves');
assert.equal(upcomingCashPlusCard.bankCashForecast.assumedUpcomingSplitTotal, 4000);
assert.equal(upcomingCashPlusCard.bankCashForecast.unconfirmed.length, 0,
  'Cash + Credit Card is an assumed split, not an unknown method');
assert.equal(upcomingCashPlusCard.bankCashForecast.preventsSafeToSpend, false);
assert.equal(upcomingCashPlusCard.bankCashForecast.assumedUpcomingSplit, true);
assert.match(upcomingCashPlusCard.bankCashForecast.assumedUpcomingSplitReason,
  /assumed 50\/50 allocation/);
assert.match(upcomingCashPlusCard.bankCashForecast.assumedUpcomingSplitReason,
  /conditional on the work happening/);
assert.match(upcomingCashPlusCard.bankCashForecast.cashUpcoming[0].reason,
  /not confirmed payment data/);
assert.equal(upcomingCashPlusCard.bankCashForecast.cashUpcoming[0].fullAmount, 4000);
assert.equal(upcomingCashPlusCard.bankCashForecast.cardUpcoming[0].fullAmount, 4000);
assert.equal(upcomingCashPlusCard.bankCashForecast.cardUpcoming[0].method, 'CREDIT_CARD');
assert.ok(!(upcomingCashPlusCard.bankCashForecast.unconfirmed || []).some(function(row) {
  return row.code === 'UPCOMING_FUNDING_UNKNOWN';
}));
assert.equal(upcomingCashPlusCard.cashPicture.surplus, 2975,
  'commitments-gap arithmetic is unchanged by the Upcoming 50/50 split');
assert.equal(upcomingCashPlusCard.cashSafety.assumedUpcomingSplit, true);
assert.match(upcomingCashPlusCard.cashSafety.reason, /assumed 50\/50 allocation/);
assert.equal(upcomingCashPlusCard.cashSafety.incomplete, false);

const upcomingCashPlusCardRec = context.buildDebtPayoffMonthlyRecommendation_(
  [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    interestRate: 24, interestRateKnown: true, minimumPayment: 25, minimumPaymentKnown: true
  }],
  upcomingCashPlusCard,
  { asOfDate: asOf }
);
assert.equal(upcomingCashPlusCardRec.omittedCardSpendFromBalances, true,
  'the card-funded half is omitted from projected balances');
assert.equal(upcomingCashPlusCardRec.comparison.omittedCardSpendMonthly, 2000);
assert.equal(upcomingCashPlusCardRec.debtFreeDateProven, false);

const upcomingCustomSource = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  upcomingExpenses: [{
    name: 'Custom source project', dueDate: '2026-10-20', dueDateKnown: true,
    amount: 4000, amountKnown: true, accountSource: 'Chase Sapphire'
  }]
}));
assert.equal(upcomingCustomSource.bankCashForecast.unconfirmed[0].code, 'UPCOMING_FUNDING_UNKNOWN');
assert.equal(upcomingCustomSource.bankCashForecast.preventsSafeToSpend, true);
assert.equal(upcomingCustomSource.amount, 0,
  'custom Account / Source stays incomplete and cannot produce extra');
assert.equal(upcomingCustomSource.cashSafety.safe, false);
assert.equal(upcomingCustomSource.bankCashForecast.assumedUpcomingSplit, false);

const upcomingOtherUnknown = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  upcomingExpenses: [{
    name: 'Unknown source project', dueDate: '2026-10-20', dueDateKnown: true,
    amount: 1500, amountKnown: true, accountSource: 'Other / Unknown'
  }]
}));
assert.equal(upcomingOtherUnknown.bankCashForecast.unconfirmed[0].code, 'UPCOMING_FUNDING_UNKNOWN');
assert.equal(upcomingOtherUnknown.bankCashForecast.preventsSafeToSpend, true);
assert.equal(upcomingOtherUnknown.amount, 0);

const billMixedSourceNotSplit = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Costco', amount: 400, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'Cash + Credit Card'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }]
}));
assert.equal(billMixedSourceNotSplit.bankCashForecast.unconfirmed[0].code, 'FUNDING_METHOD_UNKNOWN');
assert.equal(billMixedSourceNotSplit.bankCashForecast.preventsSafeToSpend, true);
assert.equal(billMixedSourceNotSplit.amount, 0,
  'the 50/50 rule does not apply to Bills');

const assumedSplitDoesNotBypassReserve = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 500, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Hidden', type: 'Credit Card', active: true, balance: 4000,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 12, dueDayKnown: true
  }],
  upcomingExpenses: [{
    name: 'Kitchen remodel', dueDate: '2026-10-20', dueDateKnown: true,
    amount: 4000, amountKnown: true, accountSource: 'Cash + Credit Card'
  }]
}));
assert.equal(assumedSplitDoesNotBypassReserve.bankCashForecast.cashUpcomingMonthly, 2000);
assert.equal(assumedSplitDoesNotBypassReserve.amount, 2475,
  'the cash half is walked through reserve; 50/50 does not keep the pre-upcoming extra');
assert.ok(assumedSplitDoesNotBypassReserve.amount + 0.005 < 3475,
  'a 50/50 assumption must not by itself make an unsafe extra payment safe');
assert.equal(assumedSplitDoesNotBypassReserve.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(assumedSplitDoesNotBypassReserve.bonusIncomeScenario.recommendationAmount, 2475,
  'existing 50/50 Upcoming extra stays on the conservative base case');

const bonusScenarioAsOfNov = new Date(2026, 10, 7);
const bonusScenarioAsOfJan = new Date(2026, 0, 14);
const bonusScenarioDebts = [{
  name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
  minimumPayment: 25, minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
}];
const knownBonuses = {
  payments: [
    { name: 'Cisco Mid Year Bonus', amount: 12000, known: true, included: true },
    { name: 'Cisco End Year Bonus', amount: 8000, known: true, included: true }
  ]
};

const bonusBaseExcludes = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebts,
  datedBonusScenario: knownBonuses,
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '2027-02-15', dueDateKnown: true,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
const bonusScene = bonusBaseExcludes.bonusIncomeScenario;
assert.equal(bonusScene.recommendationUses, 'base');
assert.equal(bonusScene.selectedScenarioKey, 'base');
assert.equal(bonusScene.defaultScenarioKey, 'base');
assert.equal(bonusScene.selectedPlan.selectedScenarioKey, 'base');
assert.equal(bonusScene.selectedPlan.choiceLabel, 'No bonus');
assert.equal(bonusScene.recommendationAutomatic, false,
  'the current recommendation is not an automatic payment');
assert.equal(bonusScene.base.label, 'No bonus accounted for');
assert.equal(bonusScene.expectedIncome.label,
  'With saved bonuses included as income');
assert.equal(bonusScene.horizonMonths, 12);
assert.equal(bonusScene.base.horizonMonths, bonusScene.expectedIncome.horizonMonths,
  'both cases use the same forecast horizon');
assert.equal(bonusScene.base.months.length, 12);
assert.equal(bonusScene.expectedIncome.months.length, 12);
assert.equal(bonusScene.protectedReserveFloor, 4000);
assert.equal(bonusScene.base.protectedReserveFloor, bonusScene.expectedIncome.protectedReserveFloor,
  'both cases use the same protected reserve');
assert.equal(bonusScene.base.bonusIncluded, false,
  'base case excludes optional Cisco bonuses');
assert.equal(Object.keys(bonusScene.base.months.reduce(function(map, row) {
  if (Number(row.inflow) > 0.005) map[row.monthKey] = row.inflow;
  return map;
}, {})).length, 0, 'base-case reserve walk has no bonus inflows');
assert.equal(bonusScene.expectedIncome.inflowsByMonth['2027-02'], 12000,
  'expected bonuses include Mid Year Bonus in February, not earlier');
assert.equal(bonusScene.expectedIncome.inflowsByMonth['2027-09'], 8000,
  'expected bonuses include End Year Bonus in September, not earlier');
assert.equal(bonusScene.expectedIncome.inflowsByMonth['2026-11'], undefined,
  'a future bonus is not cash in the snapshot month');
assert.equal(bonusScene.expectedIncome.inflowsByMonth['2026-12'], undefined);
assert.equal(bonusScene.expectedIncome.inflowsByMonth['2027-01'], undefined);
assert.equal(bonusScene.base.breachMonthKey, '2027-02',
  'base case still breaches in February without the bonus');
assert.equal(bonusScene.base.reserveHolds, false);
assert.equal(bonusScene.expectedIncome.reserveHolds, true,
  'the February bonus can clear that later reserve breach only after it arrives');
assert.notEqual(bonusScene.expectedIncome.breachMonthKey, '2027-02');
assert.equal(bonusScene.base.oneTimeAmount, 0);
assert.equal(bonusScene.expectedIncome.oneTimeAmount, 5000,
  'maximum one-time extra after the February bonus arrives, keeping the $4,000 reserve');
assert.equal(bonusScene.expectedIncome.oneTimeMonthKey, '2027-02');
assert.equal(bonusScene.expectedIncome.oneTimeAfterBonusArrival, true);
assert.equal(bonusScene.expectedConditionalRecommendation.amount, 5000);
assert.equal(bonusScene.expectedConditionalRecommendation.monthKey, '2027-02');
assert.equal(bonusScene.expectedConditionalRecommendation.automatic, false);
assert.equal(bonusScene.expectedConditionalRecommendation.uses, 'expected_bonuses');
assert.equal(bonusScene.expectedConditionalRecommendation.targetDebt, '',
  'a missing APR withholds the conditional target without inventing a rate');
assert.equal(bonusScene.expectedConditionalRecommendation.targetStatus, 'WITHHELD');
assert.equal(bonusScene.expectedConditionalRecommendation.withholdCode, 'PAYOFF_INPUTS_MISSING');
assert.match(bonusScene.expectedConditionalRecommendation.withholdReason, /APR/);
assert.equal(bonusScene.base.recurringExtra, bonusScene.expectedIncome.recurringExtra,
  'sustainable recurring extra is identical with and without one-time bonuses');
assert.equal(bonusScene.expectedIncome.recurringExtra, bonusBaseExcludes.amount,
  'bonus income does not inflate sustainable recurring extra');
assert.equal(bonusScene.base.recurringSurplusMonthly, bonusScene.expectedIncome.recurringSurplusMonthly);
assert.equal(bonusBaseExcludes.amount, 0);
assert.equal(bonusScene.recommendationAmount, 0,
  'the current recommendation stays with the conservative base case');
assert.match(bonusScene.expectedIncome.conditionReason,
  /With saved bonuses included as income/);
assert.equal(bonusScene.expectedIncome.payoffPlan.bonusCountedAs, 'income');
assert.equal(bonusScene.expectedIncome.payoffPlan.bonusEventsUsedAsLeftover, false);
const bonusFebMonth = bonusScene.expectedIncome.months.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
const bonusBaseFebMonth = bonusScene.base.months.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
const bonusMarMonth = bonusScene.expectedIncome.months.filter(function(row) {
  return row.monthKey === '2027-03';
})[0];
assert.equal(bonusFebMonth.inflow, 12000);
assert.equal(bonusBaseFebMonth.inflow, 0);
assert.ok(bonusFebMonth.endingCash > bonusBaseFebMonth.endingCash);
assert.equal(bonusMarMonth.inflow, 0,
  'bonus-derived cash is not treated as recurring surplus in later months');
assert.equal(
  context.round2_(bonusMarMonth.endingCash - bonusFebMonth.endingCash),
  bonusScene.expectedIncome.recurringSurplusMonthly,
  'later months add only the recurring surplus, not leftover bonus as new surplus'
);

const bonusInWindow = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfJan,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-01-14',
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 500, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebts,
  datedBonusScenario: knownBonuses,
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '2026-02-15', dueDateKnown: true,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
assert.equal(bonusInWindow.amount, 0,
  'the recommendation stays $0 when the conservative reserve check fails');
assert.equal(bonusInWindow.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(bonusInWindow.bonusIncomeScenario.base.recurringExtra, 0);
assert.equal(bonusInWindow.bonusIncomeScenario.expectedIncome.recurringExtra, 0,
  'a February bonus that covers a February outflow does not become sustainable recurring extra');
assert.equal(
  bonusInWindow.bonusIncomeScenario.base.recurringExtra,
  bonusInWindow.bonusIncomeScenario.expectedIncome.recurringExtra,
  'sustainable recurring extra stays identical when only one-time bonus cash changes');
assert.equal(bonusInWindow.bonusIncomeScenario.horizonMonths,
  bonusInWindow.bonusIncomeScenario.base.horizonMonths);
assert.equal(bonusInWindow.bonusIncomeScenario.protectedReserveFloor,
  bonusInWindow.bonusIncomeScenario.expectedIncome.protectedReserveFloor);
assert.equal(bonusInWindow.bonusIncomeScenario.base.oneTimeAmount, 0);
assert.equal(bonusInWindow.bonusIncomeScenario.expectedIncome.oneTimeAmount, 11950,
  'January fixture one-time capacity is cash above reserve after the February bonus arrives');
assert.equal(bonusInWindow.bonusIncomeScenario.expectedIncome.oneTimeMonthKey, '2026-02');
assert.equal(bonusInWindow.bonusIncomeScenario.expectedIncome.oneTimeAfterBonusArrival, true);
assert.equal(bonusInWindow.bonusIncomeScenario.expectedConditionalRecommendation.amount, 11950);
assert.equal(bonusInWindow.bonusIncomeScenario.expectedConditionalRecommendation.automatic, false);
assert.equal(bonusInWindow.bonusIncomeScenario.expectedConditionalRecommendation.targetStatus, 'WITHHELD');
assert.equal(bonusInWindow.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt, '');
assert.notEqual(bonusInWindow.bonusIncomeScenario.expectedIncome.breachMonthKey, '2026-02');
assert.equal(bonusInWindow.bonusIncomeScenario.expectedIncome.reserveHolds, true);
assert.equal(bonusInWindow.bonusIncomeScenario.base.breachMonthKey, '2026-02');
assert.equal(bonusInWindow.bonusIncomeScenario.base.reserveHolds, false);
assert.equal(bonusInWindow.bonusIncomeScenario.recommendationAmount, 0);
const inWindowMar = bonusInWindow.bonusIncomeScenario.expectedIncome.months.filter(function(row) {
  return row.monthKey === '2026-03';
})[0];
const inWindowFeb = bonusInWindow.bonusIncomeScenario.expectedIncome.months.filter(function(row) {
  return row.monthKey === '2026-02';
})[0];
assert.equal(inWindowMar.inflow, 0);
assert.equal(
  context.round2_(inWindowMar.endingCash - inWindowFeb.endingCash),
  bonusInWindow.bonusIncomeScenario.expectedIncome.recurringSurplusMonthly
);

const bonusUnknownAmount = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebts,
  datedBonusScenario: {
    payments: [{
      name: 'Cisco Mid Year Bonus',
      amount: null,
      known: false,
      included: false,
      withholdReason: 'Cisco Mid Year Bonus Expected Amount is blank (unknown). Blank was not treated as $0.'
    }]
  }
}));
assert.ok(bonusUnknownAmount.bonusIncomeScenario.withheld.some(function(row) {
  return row.code === 'BONUS_AMOUNT_UNKNOWN';
}), 'missing bonus amount is not treated as $0 or as confirmed income');
assert.equal(bonusUnknownAmount.bonusIncomeScenario.expectedIncome.inflowsByMonth['2027-02'], undefined);
assert.equal(bonusUnknownAmount.bonusIncomeScenario.expectedIncome.bonusIncluded, false);
assert.equal(bonusUnknownAmount.bonusIncomeScenario.expectedConditionalRecommendation.amount, 0,
  'an unknown bonus amount withholds the conditional expected-bonus action');
assert.equal(bonusUnknownAmount.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt, '');
assert.equal(bonusUnknownAmount.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(bonusUnknownAmount.amount, bonusUnknownAmount.bonusIncomeScenario.recommendationAmount);

const bonusInvalidDate = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebts,
  datedBonusScenario: {
    payments: [{
      name: 'Unknown Bonus Row',
      amount: 5000,
      known: true,
      included: true
    }]
  }
}));
assert.ok(bonusInvalidDate.bonusIncomeScenario.withheld.some(function(row) {
  return row.code === 'BONUS_SCHEDULE_UNKNOWN';
}), 'a bonus without a February or September schedule is not confirmed income');
assert.equal(Object.keys(bonusInvalidDate.bonusIncomeScenario.expectedIncome.inflowsByMonth || {}).length, 0);
assert.equal(bonusInvalidDate.bonusIncomeScenario.expectedConditionalRecommendation.amount, 0);
assert.equal(bonusInvalidDate.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt, '');

const bonusScenarioDebtsWithApr = [{
  name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
  interestRate: 24, interestRateKnown: true, minimumPayment: 25,
  minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
}];
const bonusExpectedTarget = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebtsWithApr,
  datedBonusScenario: knownBonuses,
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '2027-02-15', dueDateKnown: true,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
const bonusTargetAction = bonusExpectedTarget.bonusIncomeScenario.expectedConditionalRecommendation;
assert.equal(bonusExpectedTarget.amount, 0,
  'the current base recommendation stays bonus-free when debts have usable APRs');
assert.equal(bonusExpectedTarget.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(bonusExpectedTarget.bonusIncomeScenario.recommendationAmount, 0);
assert.equal(bonusExpectedTarget.bonusIncomeScenario.base.recurringExtra, 0);
assert.equal(bonusExpectedTarget.bonusIncomeScenario.expectedIncome.recurringExtra, 0);
assert.equal(bonusExpectedTarget.bonusIncomeScenario.expectedIncome.inflowsByMonth['2026-11'], undefined,
  'expected-case bonus cash is unavailable before its scheduled arrival');
assert.equal(bonusExpectedTarget.bonusIncomeScenario.expectedIncome.oneTimeAmount, 5000);
assert.equal(bonusExpectedTarget.bonusIncomeScenario.expectedIncome.oneTimeMonthKey, '2027-02');
assert.equal(bonusTargetAction.amount, 5000,
  'the conditional payoff amount is calculated only after February obligations and the $4,000 reserve');
assert.equal(bonusTargetAction.monthKey, '2027-02');
assert.equal(bonusTargetAction.automatic, false);
assert.equal(bonusTargetAction.targetStatus, 'READY');
assert.equal(bonusTargetAction.bonusCountedAs, 'income');
assert.equal(bonusTargetAction.bonusEventsUsedAsLeftover, false);
assert.equal(bonusTargetAction.strategyKey, 'avalanche');
assert.equal(bonusTargetAction.targetDebt, 'Credit Card - Chase',
  'the existing payoff plan names the extra target; Chase is not hard-coded');
assert.equal(bonusTargetAction.payoffMonthKey, '2027-02');
assert.equal(bonusTargetAction.minOnlyPayoffMonthKey, '2031-02');
assert.equal(bonusExpectedTarget.bonusIncomeScenario.base.payoffPlan.amount, 0);
assert.equal(bonusExpectedTarget.bonusIncomeScenario.base.payoffPlan.targetStatus, 'NONE');
assert.equal(bonusExpectedTarget.amount, 0);
assert.equal(bonusExpectedTarget.bonusIncomeScenario.recommendationAmount, 0);
assert.equal(bonusExpectedTarget.bonusIncomeScenario.expectedIncome.months.filter(function(row) {
  return row.monthKey === '2027-03';
})[0].inflow, 0,
  'bonus cash and later carryforward do not increase sustainable recurring extra');

const expectedBeforeMonths = bonusExpectedTarget.bonusIncomeScenario.expectedIncome.months;
const expectedAfterExtra = bonusExpectedTarget.bonusIncomeScenario.expectedIncome.extraChoiceForecast;
const baseAfterExtra = bonusExpectedTarget.bonusIncomeScenario.base.extraChoiceForecast;
assert.equal(bonusExpectedTarget.bonusIncomeScenario.expectedIncome.oneTimeAmount, 5000,
  'the extra-choice forecast must not change the recommended extra amount');
assert.equal(expectedAfterExtra.extraAmount, 5000);
assert.equal(expectedAfterExtra.extraMonthKey, '2027-02');
assert.equal(expectedAfterExtra.appliesExtra, true);
assert.equal(expectedAfterExtra.automatic, false);
assert.equal(expectedAfterExtra.advisory, true);
assert.equal(expectedAfterExtra.reserveHolds, true);
assert.equal(expectedAfterExtra.currentlySafe, false,
  'a future February extra is not currently safe to commit');
assert.equal(expectedAfterExtra.currentlySafeAmount, 0);
assert.equal(expectedAfterExtra.extraIsFuture, true);
assert.equal(expectedAfterExtra.actionWithholdCode, 'EXTRA_BONUS_NOT_ARRIVED');
assert.equal(expectedAfterExtra.laterBonusSafetyHolds, true,
  'the $8,000 September bonus is not required to keep this $5,000 extra above reserve');
assert.equal(expectedAfterExtra.dependsOnLaterBonuses, false);
assert.ok(expectedAfterExtra.remainingAboveReserveAtLowest + 0.005 >= 0);
assert.equal(expectedAfterExtra.months.length, expectedBeforeMonths.length);
const expectedFebBefore = expectedBeforeMonths.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
const expectedFebAfter = expectedAfterExtra.months.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
const expectedMarBefore = expectedBeforeMonths.filter(function(row) {
  return row.monthKey === '2027-03';
})[0];
const expectedMarAfter = expectedAfterExtra.months.filter(function(row) {
  return row.monthKey === '2027-03';
})[0];
assert.equal(expectedFebAfter.inflow, expectedFebBefore.inflow,
  'bonus income stays ordinary scheduled income in the after-extra forecast');
assert.ok(expectedFebAfter.endingCash + 0.005 < expectedFebBefore.endingCash,
  'choosing the extra reduces February ending cash');
assert.equal(
  context.round2_(expectedFebBefore.endingCash - expectedFebAfter.endingCash),
  expectedAfterExtra.appliedToDebt,
  'February cash falls by the extra actually applied to debt'
);
assert.ok(expectedAfterExtra.appliedToDebt > 0.005);
assert.ok(expectedAfterExtra.appliedToDebt <= 5000 + 0.005);
assert.equal(
  context.round2_(expectedMarAfter.endingCash - expectedFebAfter.endingCash),
  context.round2_(expectedMarBefore.endingCash - expectedFebBefore.endingCash + 25),
  'after Chase is paid off, later months keep the $25 minimum as household cash'
);
assert.equal(baseAfterExtra.appliesExtra, false);
assert.equal(baseAfterExtra.extraAmount, 0);
assert.equal(baseAfterExtra.months.length, bonusExpectedTarget.bonusIncomeScenario.base.months.length);
bonusExpectedTarget.bonusIncomeScenario.base.months.forEach(function(row, i) {
  assert.equal(baseAfterExtra.months[i].endingCash, row.endingCash,
    'a $0 extra keeps the no-bonus after-extra forecast identical to the before-extra forecast');
  assert.equal(baseAfterExtra.months[i].remainingAboveReserve, row.remainingAboveReserve);
});

const bonusHighestApr = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebtsWithApr.concat([{
    name: 'Store Card', type: 'Credit Card', active: true, balance: 400,
    interestRate: 12, interestRateKnown: true, minimumPayment: 20,
    minimumPaymentKnown: true, dueDay: 20, dueDayKnown: true
  }]),
  datedBonusScenario: knownBonuses,
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '2027-02-15', dueDateKnown: true,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
assert.equal(bonusHighestApr.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(bonusHighestApr.bonusIncomeScenario.recommendationAmount, 0);
assert.equal(
  bonusHighestApr.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt,
  'Credit Card - Chase',
  'the existing payoff plan still prefers the highest APR when two cards are usable'
);
assert.notEqual(
  bonusHighestApr.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt,
  'Store Card'
);
assert.ok(Number(bonusHighestApr.bonusIncomeScenario.expectedConditionalRecommendation.amount) > 0.005);

const bonusHigherAprStore = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    interestRate: 24, interestRateKnown: true, minimumPayment: 25,
    minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }, {
    name: 'Store Card', type: 'Credit Card', active: true, balance: 400,
    interestRate: 29, interestRateKnown: true, minimumPayment: 20,
    minimumPaymentKnown: true, dueDay: 20, dueDayKnown: true
  }],
  datedBonusScenario: knownBonuses,
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '2027-02-15', dueDateKnown: true,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
assert.equal(bonusHigherAprStore.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(bonusHigherAprStore.bonusIncomeScenario.recommendationAmount, 0);
assert.equal(
  bonusHigherAprStore.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt,
  'Store Card',
  'the existing payoff plan names the target from APR order; Chase is not hard-coded'
);
assert.notEqual(
  bonusHigherAprStore.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt,
  'Credit Card - Chase'
);
assert.equal(bonusHigherAprStore.bonusIncomeScenario.expectedConditionalRecommendation.bonusEventsUsedAsLeftover, false);

const bonusMissingCash = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  usableCashAfterBuffers: null,
  usableCashKnown: false,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebtsWithApr,
  datedBonusScenario: knownBonuses
}));
assert.equal(bonusMissingCash.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(bonusMissingCash.bonusIncomeScenario.expectedConditionalRecommendation.amount, 0,
  'missing cash withholds the conditional expected-bonus amount');
assert.equal(bonusMissingCash.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt, '');
assert.match(bonusMissingCash.bonusIncomeScenario.expectedConditionalRecommendation.withholdReason,
  /Usable cash|reserve/i);

const bonusUnknownUpcoming = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfNov,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-07',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebtsWithApr,
  datedBonusScenario: knownBonuses,
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '', dueDateKnown: false,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
assert.ok(!(Number(bonusUnknownUpcoming.amount) > 0.005),
  'an unknown upcoming date withholds extra rather than treating the obligation as $0');
assert.equal(bonusUnknownUpcoming.bonusIncomeScenario.recommendationUses, 'base');
assert.equal(bonusUnknownUpcoming.bonusIncomeScenario.expectedConditionalRecommendation.amount, 0,
  'an unknown obligation date withholds the conditional expected-bonus action');
assert.equal(bonusUnknownUpcoming.bonusIncomeScenario.expectedConditionalRecommendation.targetDebt, '');

const reserveBreachComplete = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 4000,
  bills: [{
    payee: 'Rent', amount: 500, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Hidden', type: 'Credit Card', active: true, balance: 4000,
    minimumPayment: 25, minimumPaymentKnown: true, dueDay: 12, dueDayKnown: true
  }],
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '2026-11-15', dueDateKnown: true,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
assert.equal(reserveBreachComplete.bankCashForecast.preventsSafeToSpend, false);
assert.equal(reserveBreachComplete.amount, 0,
  'a reserve breach on a complete minimum-payment plan prevents positive extra');
assert.equal(reserveBreachComplete.cashSafety.safe, false);
assert.equal(reserveBreachComplete.bonusIncomeScenario.recommendationAmount, 0,
  'existing reserve-breach extra remains $0 after the bonus-scenario analysis');
assert.equal(blankPaymentSource.bonusIncomeScenario.recommendationAmount, 0,
  'an incomplete forecast still withholds extra');
assert.equal(upcomingCashPlusCard.bonusIncomeScenario.base.recurringExtra, upcomingCashPlusCard.amount,
  'existing 50/50 Upcoming extra is unchanged');

assert.equal(context.debtPayoffNormalizeBonusScenarioKey_(), 'base',
  'the selector defaults to the no-bonus scenario');
assert.equal(context.debtPayoffNormalizeBonusScenarioKey_(null), 'base');
assert.equal(context.debtPayoffNormalizeBonusScenarioKey_('garbage'), 'base');
assert.equal(context.debtPayoffBonusScenarioSelectedPlan_(bonusScene).selectedScenarioKey, 'base');
assert.equal(context.debtPayoffBonusScenarioSelectedPlan_(bonusScene, 'base').oneTimeAmount, 0);
const selectedExpected = context.debtPayoffBonusScenarioSelectedPlan_(
  bonusScene, 'expected_bonuses');
assert.equal(selectedExpected.selectedScenarioKey, 'expected_bonuses',
  'selecting the bonus scenario changes the plan basis');
assert.notEqual(selectedExpected.oneTimeAmount,
  context.debtPayoffBonusScenarioSelectedPlan_(bonusScene, 'base').oneTimeAmount);
assert.equal(selectedExpected.oneTimeAmount, 5000);
assert.equal(selectedExpected.oneTimeMonthKey, '2027-02');
assert.equal(selectedExpected.inflowsByMonth['2027-02'], 12000,
  'saved bonuses are used only in their scheduled months');
assert.equal(selectedExpected.inflowsByMonth['2027-09'], 8000);
assert.equal(selectedExpected.inflowsByMonth['2026-11'], undefined);
assert.equal(selectedExpected.inflowsByMonth['2027-03'], undefined);
assert.equal(selectedExpected.bonusCountedAs, 'income',
  'bonus income is counted once and is not assigned to a debt');
assert.equal(selectedExpected.bonusEventsUsedAsLeftover, false);
assert.equal((bonusScene.bonusEvents || []).filter(function(row) {
  return row.monthKey === '2027-02';
}).length, 1);
assert.equal((bonusScene.bonusEvents || []).filter(function(row) {
  return row.monthKey === '2027-09';
}).length, 1);
const selectedChase = context.debtPayoffBonusScenarioSelectedPlan_(
  bonusExpectedTarget.bonusIncomeScenario, 'expected_bonuses');
assert.equal(selectedChase.strategyKey, 'avalanche',
  'normal payoff strategy logic determines the selected-scenario target');
assert.equal(selectedChase.targetDebt, 'Credit Card - Chase');
assert.equal(selectedChase.choiceLabel, 'Include scheduled bonuses as income');
const selectedStore = context.debtPayoffBonusScenarioSelectedPlan_(
  bonusHigherAprStore.bonusIncomeScenario, 'expected_bonuses');
assert.equal(selectedStore.targetDebt, 'Store Card');
assert.notEqual(selectedStore.targetDebt, 'Credit Card - Chase');
assert.equal(selectedExpected.thisMonthAmount, 0,
  'no recommendation spends a future bonus before it arrives');
assert.equal(selectedExpected.spendsFutureBonusThisMonth, false);
assert.equal(selectedExpected.afterBonusArrival, true);
assert.ok(selectedExpected.asOfMonthKey < selectedExpected.oneTimeMonthKey);
assert.equal(selectedExpected.recurringExtra,
  context.debtPayoffBonusScenarioSelectedPlan_(bonusScene, 'base').recurringExtra,
  'sustainable recurring extra is unchanged by one-time bonuses');
assert.equal(bonusScene.base.recurringExtra, bonusScene.expectedIncome.recurringExtra);
const selectedUnknown = context.debtPayoffBonusScenarioSelectedPlan_(
  bonusUnknownAmount.bonusIncomeScenario, 'expected_bonuses');
assert.equal(selectedUnknown.oneTimeAmount, 0,
  'incomplete bonus data withholds the selected-scenario extra');
assert.ok(String(selectedUnknown.withholdReason || '').length > 0);
assert.equal(context.debtPayoffBonusScenarioSelectedPlan_(
  bonusMissingCash.bonusIncomeScenario, 'expected_bonuses').oneTimeAmount, 0);
assert.equal(context.debtPayoffBonusScenarioSelectedPlan_(
  bonusUnknownUpcoming.bonusIncomeScenario, 'expected_bonuses').oneTimeAmount, 0);
assert.equal(reserveBreachComplete.bonusIncomeScenario.recommendationAmount, 0);
assert.equal(
  context.debtPayoffBonusScenarioSelectedPlan_(
    upcomingCashPlusCard.bonusIncomeScenario, 'expected_bonuses').recurringExtra,
  upcomingCashPlusCard.amount,
  'existing 50/50 Upcoming extra remains intact on both scenarios');

const incompleteCardRec = context.buildDebtPayoffMonthlyRecommendation_(
  [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 800,
    interestRate: 24, interestRateKnown: true, minimumPayment: 25, minimumPaymentKnown: true
  }],
  missingCardTiming,
  { asOfDate: asOf }
);
assert.equal(incompleteCardRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(incompleteCardRec.monthlyExtra, 0);
assert.equal(incompleteCardRec.state, 'WITHHELD');
const noCardMixedRec = context.buildDebtPayoffMonthlyRecommendation_(
  [{
    name: 'Card', active: true, balance: 800, interestRate: 24, interestRateKnown: true,
    minimumPayment: 500, minimumPaymentKnown: true
  }],
  surplus,
  { asOfDate: asOf }
);
assert.equal(noCardMixedRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(noCardMixedRec.monthlyExtra, 0);
assert.equal(noCardMixedRec.state, 'WITHHELD');
assert.equal(surplus.cashSafety.safe, false);
assert.ok(!(Number(surplus.amount) > 0.005));
const liveCashPicture = context.buildDebtPayoffCashPicture_({
  components: {
    recurringIncomeMonthly: 22033.22,
    recurringBillsMonthly: 4653.61,
    variableBillsMonthly: 4387.57,
    debtMinimumsMonthly: 22018.49,
    policyFloorMonthly: 2166.67,
    unmatchedInvestmentBillsMonthly: 15
  },
  surplus: -11208.12,
  debtMinimumsByType: {
    subtotals: [
      { key: 'creditCards', amount: 3140.63, accounts: [
        { name: 'Chase card', type: 'Credit Card', amount: 3140.63, minimumPaymentKnown: true }
      ] },
      { key: 'heloc', amount: 400, accounts: [
        { name: 'HELOC', type: 'HELOC', amount: 400, minimumPaymentKnown: true }
      ] },
      { key: 'loansMortgages', amount: 18477.86, accounts: [
        { name: 'MTB Bank - MO 4 Plex', type: 'Loan', amount: 18477.86, minimumPaymentKnown: true }
      ] }
    ]
  },
  incomeSources: [
    { name: 'Cisco Pay', amount: 18000 },
    { name: 'Oakley rent', amount: 4033.22 }
  ],
  requiredBillSources: [{ name: 'Required bills', amount: 4653.61 }],
  variableBillEstimates: [{
    payee: 'Costco',
    ytdTotal: 43875.7,
    completedMonthCount: 10,
    monthlyEquivalent: 4387.57
  }],
  policyFloorSources: [{ name: 'Whole life floor', amount: 2166.67 }],
  unmatchedInvestmentBillSources: [{ name: 'Other investment bill', amount: 15 }]
});
assert.equal(liveCashPicture.income.total, 22033.22);
assert.equal(liveCashPicture.householdBills.total, 9041.18);
assert.equal(liveCashPicture.householdBills.required, 4653.61);
assert.equal(liveCashPicture.householdBills.variable, 4387.57);
assert.equal(liveCashPicture.debtPayments.total, 22018.49);
assert.equal(liveCashPicture.debtPayments.creditCards, 3140.63);
assert.equal(liveCashPicture.debtPayments.heloc, 400);
assert.equal(liveCashPicture.debtPayments.loansMortgages, 18477.86);
assert.equal(liveCashPicture.investments.total, 2181.67);
assert.equal(liveCashPicture.investments.policyFloors, 2166.67);
assert.equal(liveCashPicture.investments.otherBills, 15);
assert.equal(liveCashPicture.shortfall, 11208.12);
assert.equal(
  liveCashPicture.income.sources.reduce((sum, row) => sum + row.amount, 0),
  liveCashPicture.income.total
);
assert.equal(
  liveCashPicture.householdBills.requiredSources.reduce((sum, row) => sum + row.amount, 0) +
    liveCashPicture.householdBills.variableSources.reduce((sum, row) => sum + row.monthlyEquivalent, 0),
  liveCashPicture.householdBills.total
);
assert.equal(
  liveCashPicture.debtPayments.accounts.reduce((sum, row) => sum + row.amount, 0),
  liveCashPicture.debtPayments.total
);
assert.equal(
  liveCashPicture.investments.policyFloorSources.reduce((sum, row) => sum + row.amount, 0) +
    liveCashPicture.investments.otherBillSources.reduce((sum, row) => sum + row.amount, 0),
  liveCashPicture.investments.total
);
assert.equal(surplus.amount, 0);
assert.equal(surplus.recurringSurplusBeforeReserve, 2500);
assert.equal(surplus.label, 'Estimate');
assert.equal(surplus.persisted, false);
assert.equal(surplus.extraIsAffordable, null);
assert.equal(surplus.deficit, false);
assert.equal(surplus.reserveProtects, false);
assert.notEqual(surplus.amount, 1000 * 4,
  'must not invent extra by multiplying a weekly figure by four');

const verifiedBaselineInput = {
  asOfDate: asOf,
  recurringIncomeSources: [confirmedIncome('Salary', 22033.22)],
  debts: [{
    name: 'Household debts', active: true, balance: 100000,
    minimumPayment: 21938.61, minimumPaymentKnown: true, type: 'Credit Card'
  }],
  bills: [
    {
      payee: 'Required bills', amount: 4653.61, amountKnown: true,
      frequency: 'monthly', active: true
    },
    {
      payee: 'Variable proxy', amount: 4387.57, amountKnown: true,
      frequency: 'monthly', active: true
    },
    {
      payee: 'Other investment bill', amount: 15, amountKnown: true,
      frequency: 'monthly', active: true, isInvestmentContribution: true
    },
    {
      payee: 'Samer Robinhood', amount: 500, amountKnown: true,
      frequency: 'weekly', active: true, isInvestmentContribution: true,
      matchedInvestmentAccount: 'Samer Robinhood'
    }
  ],
  policyFloors: [{
    accountName: 'Samer Robinhood', weeklyAmount: 500, requestedWeeklyPace: 500
  }],
  usableCashAfterBuffers: 0,
  usableCashKnown: true,
  reserveKnown: true,
  requiredReserveAmount: 44012.19,
  datedBonusScenario: {
    payments: [{ name: 'Cisco Mid Year Bonus', amount: 12000, known: true }],
    countedInRecurringIncomeMonthly: false,
    countedInReserve: false
  }
};
const verifiedBaseline = context.buildDebtPayoffSupportedMonthlyExtra_(verifiedBaselineInput);
assert.equal(verifiedBaseline.available, true);
assert.equal(verifiedBaseline.cashPicture.shortfall, 11128.24);
assert.equal(verifiedBaseline.amount, 0);
assert.equal(verifiedBaseline.components.policyFloorMonthly, 2166.67);
assert.equal(verifiedBaseline.policyFloorTreatment, 'STANDING_WEEKLY_FLOOR_TIMES_52_DIV_12');
assert.equal(verifiedBaseline.policyFloorsIncluded, true);
assert.equal(verifiedBaseline.usableCashAfterBuffers, 0);
assert.equal(verifiedBaseline.reserveProtects, true);
assert.equal(verifiedBaseline.components.recurringIncomeMonthly, 22033.22,
  'Cisco bonus overlay amounts must not enter recurring monthly income');
assert.equal(verifiedBaseline.requiredReserveAmount, 44012.19,
  'Cisco bonus overlay amounts must not enter the 90-day reserve');

const baselineUnchanged = context.buildDebtPayoffHypotheticalCashFlowScenario_(
  verifiedBaselineInput,
  verifiedBaseline,
  context.parseDebtPayoffHypotheticalCashFlowScenario_({
    recurringIncomeIncrease: 12000
  })
);
assert.equal(verifiedBaseline.cashPicture.shortfall, 11128.24,
  'a hypothetical change must not mutate the saved baseline shortfall');
assert.equal(verifiedBaseline.amount, 0);
assert.equal(verifiedBaseline.components.policyFloorMonthly, 2166.67);
assert.equal(verifiedBaselineInput.recurringIncomeSources.length, 1,
  'hypothetical income must not be written onto saved income sources');
assert.equal(baselineUnchanged.applied, true);
assert.equal(baselineUnchanged.persisted, false);
assert.equal(baselineUnchanged.baseline.shortfall, 11128.24);
assert.equal(baselineUnchanged.baseline.amount, 0);
assert.equal(baselineUnchanged.cashPicture.shortfall, 0);
assert.equal(baselineUnchanged.cashPicture.surplus, 871.76);
assert.equal(baselineUnchanged.amount, 0,
  'an improved monthly surplus cannot authorize extra while usable cash is below the reserve');
assert.equal(baselineUnchanged.reserveProtects, true);
assert.match(baselineUnchanged.blocker, /canonical reserve/i);
assert.equal(baselineUnchanged.result.components.recurringIncomeMonthly, 34033.22);
assert.equal(
  context.debtPayoffStrategyComparisonMonthlyExtra_(400, baselineUnchanged),
  0,
  'when a cash-flow scenario is applied, Compare must use the proven extra rather than a typed overlay'
);

const pausedFloors = context.buildDebtPayoffHypotheticalCashFlowScenario_(
  verifiedBaselineInput,
  verifiedBaseline,
  context.parseDebtPayoffHypotheticalCashFlowScenario_({
    pausePolicyFloors: true
  })
);
assert.equal(verifiedBaseline.components.policyFloorMonthly, 2166.67,
  'pausing floors in a hypothetical must not change the saved standing floor');
assert.equal(pausedFloors.policyFloorsIncludedInBaseline, true);
assert.equal(pausedFloors.policyFloorsPausedInScenario, true);
assert.equal(pausedFloors.policyFloorTreatment, 'HYPOTHETICAL_PAUSE');
assert.equal(pausedFloors.result.components.policyFloorMonthly, 0);
assert.equal(pausedFloors.result.components.unmatchedInvestmentBillsMonthly, 15,
  'pausing the Robinhood floor must not count the matched weekly bill again');
assert.equal(pausedFloors.cashPicture.shortfall, 8961.57);
assert.equal(pausedFloors.amount, 0);
assert.equal(pausedFloors.baseline.shortfall, 11128.24);

const oneTimeBonusOnly = context.buildDebtPayoffHypotheticalCashFlowScenario_(
  verifiedBaselineInput,
  verifiedBaseline,
  context.parseDebtPayoffHypotheticalCashFlowScenario_({
    oneTimeBonusIncome: 50000
  })
);
assert.equal(oneTimeBonusOnly.applied, true);
assert.equal(oneTimeBonusOnly.useForComparison, false);
assert.equal(oneTimeBonusOnly.oneTimeBonusCountedInRecurringIncome, false);
assert.equal(oneTimeBonusOnly.oneTimeBonusCountedInReserve, false);
assert.equal(oneTimeBonusOnly.result.components.recurringIncomeMonthly, 22033.22,
  'one-time bonus income must not become recurring monthly income');
assert.equal(oneTimeBonusOnly.result.requiredReserveAmount, 44012.19,
  'one-time bonus income must not enter the 90-day reserve');
assert.equal(oneTimeBonusOnly.cashPicture.shortfall, 11128.24);
assert.equal(oneTimeBonusOnly.amount, 0);
assert.equal(
  context.debtPayoffStrategyComparisonMonthlyExtra_(125, oneTimeBonusOnly),
  125,
  'a one-time bonus alone must leave the typed extra comparison unchanged'
);

const bothGatesPassInput = Object.assign({}, baseSupported, {
  asOfDate: asOf,
  recurringIncomeSources: [confirmedIncome('Salary', 1200)]
});
const bothGatesBaseline = context.buildDebtPayoffSupportedMonthlyExtra_(bothGatesPassInput);
assert.equal(bothGatesBaseline.amount, 0);
assert.equal(bothGatesBaseline.deficit, true);
const bothGates = context.buildDebtPayoffHypotheticalCashFlowScenario_(
  bothGatesPassInput,
  bothGatesBaseline,
  context.parseDebtPayoffHypotheticalCashFlowScenario_({
    recurringIncomeIncrease: 2800
  })
);
assert.equal(bothGates.cashPicture.surplus, 2500);
assert.equal(bothGates.reserveProtects, false);
assert.equal(bothGates.futureReserveProtects, false);
assert.equal(bothGates.amount, 0,
  'a hypothetical mixed-commitments walk cannot produce a positive extra');
assert.equal(bothGates.result.cashSafety.safe, false);
assert.equal(bothGatesBaseline.amount, 0,
  'the saved baseline extra stays $0 when only the hypothetical passes');
assert.equal(
  context.debtPayoffStrategyComparisonMonthlyExtra_(0, bothGates),
  0);

const reductionInput = Object.assign({}, baseSupported, {
  asOfDate: asOf,
  bills: [{
    payee: 'Rent', amount: 3500, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No'
  }]
});
const reductionBaseline = context.buildDebtPayoffSupportedMonthlyExtra_(reductionInput);
assert.equal(reductionBaseline.amount, 0);
const commitmentCut = context.buildDebtPayoffHypotheticalCashFlowScenario_(
  reductionInput,
  reductionBaseline,
  context.parseDebtPayoffHypotheticalCashFlowScenario_({
    commitmentReduction: 500
  })
);
assert.equal(commitmentCut.cashPicture.surplus, 500);
assert.equal(commitmentCut.amount, 0);
assert.equal(reductionInput.bills[0].amount, 3500,
  'a user-entered commitment reduction must not rewrite saved bills');
assert.doesNotMatch(JSON.stringify(commitmentCut.result.cashPicture.householdBills),
  /safe to reduce|optional bill/i);

const baselineTimeline = context.buildDebtPayoffCashFlowTimeline_({
  supported: verifiedBaseline,
  input: verifiedBaselineInput,
  asOfDate: asOf
});
assert.equal(baselineTimeline.available, true);
assert.equal(baselineTimeline.persisted, false);
assert.equal(baselineTimeline.currentRecommendationUnchanged, true);
assert.equal(baselineTimeline.recurringSurplus, -11128.24);
assert.equal(baselineTimeline.startingEligibleCash, 0);
assert.equal(baselineTimeline.proceedsExcludedByDefault, true);
assert.equal(baselineTimeline.proceedsApplied, false);
assert.equal(baselineTimeline.earliestExtraKnown, false);
assert.equal(verifiedBaseline.amount, 0,
  'the timeline must not change the current $0 recommendation');
assert.equal(baselineTimeline.months[0].startingEligibleCash, 0);
assert.equal(baselineTimeline.months[0].endingEligibleCash, -11128.24);
assert.equal(baselineTimeline.months[0].reservePass, false);
assert.equal(baselineTimeline.months[1].startingEligibleCash, -11128.24,
  'a monthly deficit must not produce phantom accumulating cash');
assert.ok(baselineTimeline.months[1].endingEligibleCash < baselineTimeline.months[0].endingEligibleCash);
assert.match(baselineTimeline.earliestReason, /do not accumulate|exceed recurring income/i);

const scenarioTimeline = context.buildDebtPayoffCashFlowTimeline_({
  supported: baselineUnchanged.result,
  input: verifiedBaselineInput,
  asOfDate: asOf
});
assert.equal(verifiedBaseline.cashPicture.shortfall, 11128.24,
  'scenario-only income must not change the saved baseline shortfall');
assert.equal(scenarioTimeline.recurringSurplus, 871.76);
assert.equal(scenarioTimeline.earliestExtraKnown, false,
  'a surplus below the reserve still cannot start extra inside the window');
assert.equal(scenarioTimeline.months[0].reservePass, false);
assert.equal(scenarioTimeline.months[0].extraEligible, false);

const extraStartInput = Object.assign({}, baseSupported, {
  asOfDate: asOf,
  usableCashAfterBuffers: 0,
  requiredReserveAmount: 3000
});
const extraStartSupported = context.buildDebtPayoffSupportedMonthlyExtra_(extraStartInput);
assert.equal(extraStartSupported.amount, 0);
const extraStartTimeline = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: extraStartInput,
  asOfDate: asOf
});
assert.equal(extraStartTimeline.months[0].extraEligible, false,
  'cash must not become available for extra before the reserve test passes');
assert.equal(extraStartTimeline.earliestExtraKnown, true);
assert.equal(extraStartTimeline.earliestExtraMonthKey, '2026-12');
assert.equal(extraStartTimeline.earliestExtraAmount, 2500);
assert.equal(extraStartSupported.amount, 0,
  'a future extra-start month must stay separate from the current recommendation');

const proceedsDefault = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: extraStartInput,
  asOfDate: asOf,
  proceedsAmount: 0
});
assert.equal(proceedsDefault.proceedsExcludedByDefault, true);
assert.equal(proceedsDefault.months[0].proceedsInflow, 0);

const proceedsTimed = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: extraStartInput,
  asOfDate: asOf,
  proceedsAmount: 3000,
  proceedsMonth: 10,
  proceedsYear: 2026
});
assert.equal(proceedsTimed.proceedsApplied, true);
assert.equal(proceedsTimed.months[0].proceedsInflow, 3000);
assert.equal(proceedsTimed.months[1].proceedsInflow, 0,
  'proceeds must enter only in the specified availability month');
assert.equal(proceedsTimed.earliestExtraMonthKey, '2026-11');

const proceedsMissingMonth = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: extraStartInput,
  asOfDate: asOf,
  proceedsAmount: 3000,
  proceedsTimingUnknown: true
});
assert.equal(proceedsMissingMonth.available, false);
assert.equal(proceedsMissingMonth.earliestExtraKnown, false);
assert.match(proceedsMissingMonth.reason, /without an availability month|not inferred from reported sales/i);

const unknownUpcomingTimeline = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: Object.assign({}, extraStartInput, {
    upcomingExpenses: [{
      name: 'Unknown tax bill',
      dueDate: '',
      dueDateKnown: false,
      amountKnown: false
    }]
  }),
  asOfDate: asOf
});
assert.equal(unknownUpcomingTimeline.earliestExtraKnown, false,
  'missing upcoming timing must suppress a precise extra-payment month');
assert.match(unknownUpcomingTimeline.earliestReason, /no usable due date/i);

const deficit = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  recurringIncomeSources: [confirmedIncome('Salary', 1200)]
}));
assert.equal(deficit.available, true);
assert.equal(deficit.deficit, true);
assert.equal(deficit.amount, 0);
assert.ok(deficit.cashSafety);
assert.equal(deficit.cashSafety.oneTimeAllocationEvaluated, true);
assert.equal(deficit.cashSafety.oneTimeBaselineSafe, false);
assert.equal(deficit.cashSafety.oneTimeLimitedToThreeMonths, false);
assert.equal(deficit.cashSafety.unconfirmed, true);
assert.ok(!(Number(deficit.cashSafety.oneTimeAmount) > 0.005));
assert.ok(deficit.cashSafety.oneTimeAmount <= deficit.cashSafety.remainingAboveReserve);
assert.ok(deficit.cashSafety.remainingAboveReserve > 0);

const deficitProceeds = context.buildDebtPayoffCashFlowTimeline_({
  supported: deficit,
  input: Object.assign({}, baseSupported, {
    asOfDate: asOf,
    recurringIncomeSources: [confirmedIncome('Salary', 1200)]
  }),
  asOfDate: asOf,
  proceedsAmount: 8000,
  proceedsMonth: 11,
  proceedsYear: 2026
});
assert.equal(deficitProceeds.months[0].proceedsInflow, 0);
assert.equal(deficitProceeds.months[1].proceedsInflow, 8000);
assert.ok(deficitProceeds.months[0].endingEligibleCash < deficitProceeds.months[0].startingEligibleCash);
assert.equal(deficitProceeds.earliestExtraKnown, false,
  'a monthly deficit still cannot create a recurring extra from one-time proceeds');

const asOfNov = new Date(2026, 10, 17);
const asOfDec = new Date(2026, 11, 17);
const saleSheet = [
  ['Type', 'Payee', 'Active', 'Jan-26', 'Feb-26', 'Nov-26', 'Dec-26'],
  ['Income', 'Cisco Pay 1', 'YES', 5000, 5000, 5000, 5000],
  ['Income', 'Cisco RSU Sale', 'YES', 0, 18360.47, 46079.93, 0],
  ['Income', 'Other Stock Sales', 'YES', 0, 0, 9895.80, 0],
  ['Income', 'Cisco Mid Year Bonus', 'YES', 0, 22766.25, 0, 0]
];
const collectedSales = context.collectDebtPayoffClassifiedStockSaleInflows_(
  saleSheet, saleSheet);
assert.equal(collectedSales.some(function(row) {
  return /bonus/i.test(row.source);
}), false, 'bonuses are not asset-sale proceeds');
assert.equal(collectedSales.some(function(row) {
  return Math.abs(Number(row.amount) - 30000) < 0.005;
}), false, 'do not invent an extra approximately $30,000 Cisco sale');
assert.equal(collectedSales.every(function(row) {
  return row.alreadyInOpeningEligible == null;
}), true, 'collection must not infer opening inclusion from the forecast month');
assert.equal(collectedSales.filter(function(row) {
  return row.source === 'Cisco RSU Sale' && row.monthKey === '2026-11' &&
    row.amount === 46079.93;
}).length, 1);
assert.equal(collectedSales.filter(function(row) {
  return row.source === 'Other Stock Sales' && row.monthKey === '2026-11' &&
    row.amount === 9895.8;
}).length, 1);

const nov5Accounts = [
  { name: 'Checking', currentBalance: 5000, balanceAsOf: '2026-11-05', usePolicy: 'USE_FOR_BILLS' },
  { name: 'Savings', currentBalance: 8000, balanceAsOf: '2026-11-05', usePolicy: 'DO_NOT_TOUCH' }
];
function inflowReflectionsFor_(accounts, alreadyReflected) {
  const snapshotKey = context.debtPayoffAccountSnapshotKey_(accounts);
  return [
    {
      source: 'Cisco RSU Sale', monthKey: '2026-11',
      alreadyReflected: alreadyReflected, accountSnapshotKey: snapshotKey
    },
    {
      source: 'Other Stock Sales', monthKey: '2026-11',
      alreadyReflected: alreadyReflected, accountSnapshotKey: snapshotKey
    }
  ];
}
const novSalesReflectedNo = inflowReflectionsFor_(nov5Accounts, false);
const novSalesReflectedYes = inflowReflectionsFor_(nov5Accounts, true);

function timelineFromAccountDates_(asOfDate, accountDates, reflections) {
  return context.buildDebtPayoffCashFlowTimeline_({
    supported: verifiedBaseline,
    input: Object.assign({}, verifiedBaselineInput, {
      asOfDate: asOfDate,
      accountBalanceAsOf: accountDates
    }),
    asOfDate: asOfDate,
    classifiedInflows: collectedSales,
    accountBalanceAsOf: accountDates,
    classifiedInflowReflections: reflections || []
  });
}

function appliedNovemberSales_(timeline) {
  return (timeline.classifiedInflowsApplied || []).filter(function(row) {
    return row.monthKey === '2026-11';
  });
}

const snapshotFromAccounts = context.debtPayoffOpeningSnapshotFromAccounts_(nov5Accounts);
assert.equal(snapshotFromAccounts.known, true);
assert.equal(snapshotFromAccounts.mixed, false);
assert.equal(snapshotFromAccounts.date, '2026-11-05');
assert.equal(snapshotFromAccounts.monthKey, '2026-11');
assert.match(snapshotFromAccounts.source, /account Balance As Of \(2026-11-05\)/);
assert.equal(snapshotFromAccounts.accounts[0].currentBalance, 5000);
assert.equal(snapshotFromAccounts.accounts[0].balanceAsOf, '2026-11-05');
assert.equal(snapshotFromAccounts.accounts[0].usePolicy, 'USE_FOR_BILLS');
assert.equal(snapshotFromAccounts.accounts[0].minBuffer, 0);
assert.equal(snapshotFromAccounts.accounts[0].usableAfterBuffer, 5000);
assert.equal(snapshotFromAccounts.accounts[0].includedInEligibleCash, true);
assert.equal(snapshotFromAccounts.accounts[1].usePolicy, 'DO_NOT_TOUCH');
assert.equal(snapshotFromAccounts.accounts[1].usableAfterBuffer, 0);
assert.equal(snapshotFromAccounts.accounts[1].includedInEligibleCash, false);

const nov5DecemberForecast = timelineFromAccountDates_(
  asOfDec, nov5Accounts, novSalesReflectedNo);
assert.equal(nov5DecemberForecast.available, true);
assert.equal(nov5DecemberForecast.currentRecommendationUnchanged, true);
assert.equal(verifiedBaseline.amount, 0,
  'classified November sales must not change the current $0 recommendation');
assert.equal(nov5DecemberForecast.recurringSurplus, -11128.24,
  'stock-sale proceeds must stay out of recurring monthly income');
assert.equal(nov5DecemberForecast.openingSnapshotDate, '2026-11-05');
assert.equal(nov5DecemberForecast.months[0].monthKey, '2026-12');
assert.equal(nov5DecemberForecast.months[0].proceedsInflow, 55975.73,
  'a November 5 opening snapshot must include post-cutoff November sales once when the forecast is December');
assert.equal(nov5DecemberForecast.classifiedInflowTotal, 55975.73);
assert.equal(appliedNovemberSales_(nov5DecemberForecast).length, 2);
assert.equal(appliedNovemberSales_(nov5DecemberForecast).some(function(row) {
  return row.source === 'Cisco RSU Sale' && row.amount === 46079.93;
}), true);
assert.equal(appliedNovemberSales_(nov5DecemberForecast).some(function(row) {
  return row.source === 'Other Stock Sales' && row.amount === 9895.8;
}), true);
assert.equal(nov5DecemberForecast.classifiedInflowsApplied.some(function(row) {
  return row.monthKey === '2026-02';
}), false, 'February RSU must not be added on top of the November 5 opening snapshot');
assert.equal(nov5DecemberForecast.sustainableMonthlyExtra, 0);
assert.match(nov5DecemberForecast.openingSnapshotCutoffSource,
  /account Balance As Of \(2026-11-05\)/);
assert.equal(nov5DecemberForecast.openingSnapshotMixed, false);
assert.equal(nov5DecemberForecast.accountSnapshotKey,
  context.debtPayoffAccountSnapshotKey_(nov5Accounts));

const partialRefreshAccounts = [
  { name: 'Checking', currentBalance: 2200, balanceAsOf: '2026-11-20', usePolicy: 'USE_FOR_BILLS' },
  { name: 'Savings', currentBalance: 8000, balanceAsOf: '2026-11-05', usePolicy: 'DO_NOT_TOUCH' }
];
const staleAfterRefresh = timelineFromAccountDates_(
  asOfNov, partialRefreshAccounts, novSalesReflectedNo);
assert.equal(staleAfterRefresh.openingSnapshotMixed, true,
  'a partial account refresh is a mixed-date household snapshot');
assert.equal(staleAfterRefresh.openingSnapshotDate, '',
  'the earliest Balance As Of date is not a household snapshot date');
assert.equal(staleAfterRefresh.startingEligibleCashMixed, true);
assert.equal(staleAfterRefresh.accountBalances.find(function(row) {
  return row.name === 'Checking';
}).balanceAsOf, '2026-11-20');
assert.equal(staleAfterRefresh.accountBalances.find(function(row) {
  return row.name === 'Checking';
}).currentBalance, 2200);
assert.equal(staleAfterRefresh.accountBalances.find(function(row) {
  return row.name === 'Savings';
}).balanceAsOf, '2026-11-05');
assert.equal(staleAfterRefresh.accountBalances.find(function(row) {
  return row.name === 'Savings';
}).currentBalance, 8000);
assert.notEqual(
  context.debtPayoffAccountSnapshotKey_(nov5Accounts),
  context.debtPayoffAccountSnapshotKey_(partialRefreshAccounts));
assert.equal(context.debtPayoffResolveInflowConfirmation_(
  { source: 'Cisco RSU Sale', monthKey: '2026-11' },
  novSalesReflectedNo,
  null,
  context.debtPayoffAccountSnapshotKey_(partialRefreshAccounts)
).stale, true);
assert.equal(context.debtPayoffResolveInflowConfirmation_(
  { source: 'Cisco RSU Sale', monthKey: '2026-11' },
  novSalesReflectedNo,
  null,
  context.debtPayoffAccountSnapshotKey_(nov5Accounts)
).alreadyIncluded, false);
assert.equal(staleAfterRefresh.classifiedInflowTotal, 0,
  'a sale marked not included for the November 5 snapshot cannot remain not included after a later balance refresh');
assert.equal(appliedNovemberSales_(staleAfterRefresh).length, 0);
assert.equal(staleAfterRefresh.lumpSumEligibleKnown, false,
  'a stale not-included confirmation must withhold the lump-sum result');
assert.match(staleAfterRefresh.lumpSumReason, /previous account-balance snapshot/i);
assert.ok(staleAfterRefresh.classifiedInflowsSkipped.some(function(row) {
  return /previous account-balance snapshot/i.test(row.reason || '');
}));

const refreshConfirmedAbsent = timelineFromAccountDates_(
  asOfNov, partialRefreshAccounts, inflowReflectionsFor_(partialRefreshAccounts, false));
assert.equal(refreshConfirmedAbsent.classifiedInflowTotal, 55975.73,
  'the sale is counted once only after the user verifies it is absent from the refreshed balances');
assert.equal(appliedNovemberSales_(refreshConfirmedAbsent).length, 2);

const confirmedRefresh = timelineFromAccountDates_(
  asOfNov, partialRefreshAccounts, inflowReflectionsFor_(partialRefreshAccounts, true));
assert.equal(confirmedRefresh.months[0].proceedsInflow, 0,
  'a confirmed refresh that includes the sales must not add them again');
assert.equal(confirmedRefresh.classifiedInflowsApplied.length, 0);
assert.equal(confirmedRefresh.classifiedInflowTotal, 0,
  'the sale is not added when the user verifies it is already included in the refreshed balances');
assert.equal(confirmedRefresh.lumpSumEligibleKnown, true);
assert.ok(confirmedRefresh.classifiedInflowsSkipped.length >= 2);

const partialRefreshUnknown = timelineFromAccountDates_(
  asOfNov, partialRefreshAccounts, []);
assert.equal(partialRefreshUnknown.classifiedInflowTotal, 0,
  'unknown inclusion must not add November sales when a refreshed account might contain them');
assert.equal(partialRefreshUnknown.months[0].proceedsInflow, 0);
assert.equal(partialRefreshUnknown.lumpSumEligibleKnown, false,
  'unknown inclusion after a maybe-containing refresh must withhold the lump-sum result');
assert.match(partialRefreshUnknown.lumpSumReason, /may already include this inflow/i);

const unknownInclusion = timelineFromAccountDates_(asOfNov, nov5Accounts, []);
assert.equal(unknownInclusion.classifiedInflowTotal, 55975.73,
  'the 2026-11-05 snapshot treats November sales as after those balances without leaving them unknown');
assert.equal(unknownInclusion.months[0].proceedsInflow, 55975.73);
assert.equal(unknownInclusion.lumpSumEligibleKnown, true);
assert.doesNotMatch(String(unknownInclusion.lumpSumReason),
  /same month as the opening snapshot/i);

const firstCalc = timelineFromAccountDates_(asOfNov, nov5Accounts, novSalesReflectedNo);
const repeatedCalc = timelineFromAccountDates_(asOfNov, nov5Accounts, novSalesReflectedNo);
const advancedForecast = timelineFromAccountDates_(asOfDec, nov5Accounts, novSalesReflectedNo);
assert.equal(firstCalc.classifiedInflowTotal, 55975.73);
assert.equal(repeatedCalc.classifiedInflowTotal, firstCalc.classifiedInflowTotal,
  'recalculating the same snapshot must not add the same inflow again');
assert.equal(advancedForecast.classifiedInflowTotal, firstCalc.classifiedInflowTotal,
  'advancing the forecast month must not drop the post-snapshot November sales');
assert.equal(firstCalc.months[0].proceedsInflow, 55975.73);
assert.equal(repeatedCalc.months[0].proceedsInflow, 55975.73);
assert.equal(advancedForecast.months[0].proceedsInflow, 55975.73);
assert.equal(advancedForecast.months[0].monthKey, '2026-12');

const novSaleTimeline = firstCalc;
assert.equal(novSaleTimeline.lumpSumEligibleKnown, true);
assert.equal(novSaleTimeline.lumpSumEligible, 0);
assert.match(novSaleTimeline.lumpSumReason, /No lump payment is labeled safe/i);
assert.equal(novSaleTimeline.holdbackKnown, false);

const centralCurrentSaleSheet = [
  ['Type', 'Flow Source', 'Active', 'Payee', 'Jan-26', 'Feb-26', 'Mar-26', 'Apr-26', 'May-26', 'Jun-26', 'Jul-26', 'Aug-26', 'Sep-26', 'Oct-26', 'Nov-26', 'Dec-26', 'Totals', 'Yearly Total', 'Recurring'],
  ['Income', 'CASH', 'YES', 'Cisco RSU Sale', 0, 18360.47, 0, 77985.65, 46221.21, 86006.17, 0, 0, 0, 0, 66404.98, 0, 274653.43, '', 'No'],
  ['Income', 'CASH', 'YES', 'Other Stock Sales', 0, 0, 0, 8712.50, 0, 0, 0, 0, 0, 0, 9895.80, 0, 18608.30, '', 'No'],
  ['Income', 'CASH', 'YES', 'Cisco Mid Year Bonus', 0, 0, 22766.25, 0, 0, 0, 0, 0, 0, 0, 0, 0, 22766.25, '', 'Yes']
];
const centralCollectedSales = context.collectDebtPayoffClassifiedStockSaleInflows_(
  centralCurrentSaleSheet, centralCurrentSaleSheet);
const centralNovCisco = centralCollectedSales.filter(function(row) {
  return row.source === 'Cisco RSU Sale' && row.monthKey === '2026-11';
});
const centralNovOther = centralCollectedSales.filter(function(row) {
  return row.source === 'Other Stock Sales' && row.monthKey === '2026-11';
});
assert.equal(centralNovCisco.length, 1);
assert.equal(centralNovCisco[0].amount, 66404.98,
  'the current Nov-26 Cisco RSU Sale cell is the recorded value');
assert.equal(centralNovCisco[0].cellHeader, 'Nov-26');
assert.equal(centralCollectedSales.filter(function(row) {
  return row.source === 'Cisco RSU Sale' && row.monthKey === '2026-02' &&
    row.amount === 18360.47 && row.cellHeader === 'Feb-26';
}).length, 1);
assert.equal(centralCollectedSales.filter(function(row) {
  return row.source === 'Cisco RSU Sale' && row.monthKey === '2026-10';
}).length, 0, 'blank Oct-26 is not treated as the November cell');
assert.equal(centralNovOther.length, 1);
assert.equal(centralNovOther[0].amount, 9895.8);
assert.equal(centralCollectedSales.filter(function(row) {
  return row.amount === 46079.93;
}).length, 0, 'the earlier Nov extract is not added on top of the current cell');
assert.equal(centralCollectedSales.some(function(row) {
  return Math.abs(Number(row.amount) - 30000) < 0.005;
}), false, 'do not invent another approximate $30,000 Cisco sale');
assert.equal(centralCollectedSales.filter(function(row) {
  return row.amount === 274653.43;
}).length, 0, 'the Totals column is not a sale month');
assert.equal(centralCollectedSales.some(function(row) {
  return /bonus/i.test(row.source);
}), false);

function suppliedSysAccount_(name, currentBalance, minBuffer, usePolicy) {
  return {
    name: name,
    currentBalance: currentBalance,
    minBuffer: minBuffer,
    usePolicy: usePolicy,
    balanceAsOf: '2026-11-05'
  };
}
const suppliedSysAccounts = [
  suppliedSysAccount_('Ally - Samer Savings Account - 0393', 30640.38, 0, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Ally - Lutfi Savings Account - 1219', 17868.59, 0, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Ally - Laith Savings Account - 1367', 17868.59, 0, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Cash Maximizer - 8747', 52376.99, 52376.99, 'USE_FOR_BILLS'),
  suppliedSysAccount_('Checking - 1198', 941.71, 941.71, 'USE_FOR_BILLS'),
  suppliedSysAccount_('Laith Checking Account - 8174', 2068.71, 2068.71, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Munira Account - 1528', 501.40, 501.40, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Rental Account - 0521', 55532.68, 55532.68, 'USE_WITH_CAUTION'),
  suppliedSysAccount_('Savings - 2167', 1626.99, 1626.99, 'USE_FOR_BILLS'),
  suppliedSysAccount_('Laith Account - 3337', 64191.51, 64191.51, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Laith Saving Account - 8187', 185.09, 185.09, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Lutfi Account - 0448', 35629.23, 35629.23, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Pay Your Self Savings - 3117', 36806.84, 36806.84, 'USE_FOR_DEBT'),
  suppliedSysAccount_('Payoff Account - 8588', 14402.60, 14402.60, 'USE_FOR_DEBT'),
  suppliedSysAccount_('BofA - Luma Adv Tiered Interest Chkg - 6198', 447.77, 221.85, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Lutfi Checking - 3425', 82.41, 0, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Lutfi Savings - 3991', 5622.17, 0, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Lutfi Savings To Pay Back - 8371', 1270.05, 0, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Lutfi Bofa Visa Signature - 8830', -107.64, 0, 'DO_NOT_TOUCH'),
  suppliedSysAccount_('Laith Pay YourSelf Savings - 2466', 4305.56, 4305.56, 'DO_NOT_TOUCH')
];
const suppliedEligibleRows = context.debtPayoffOpeningSnapshotFromAccounts_(suppliedSysAccounts).accounts;
const suppliedUsableAfterBuffers =
  context.debtPayoffUsableCashAfterBuffersFromAccounts_(suppliedSysAccounts);
assert.equal(suppliedEligibleRows.length, 20);
assert.equal(suppliedUsableAfterBuffers, 0,
  'the supplied SYS - Accounts snapshot has $0 usable cash after buffers');
function suppliedAccountRow_(name) {
  return suppliedEligibleRows.find(function(row) { return row.name === name; });
}
[
  ['Cash Maximizer - 8747', 'USE_FOR_BILLS', 52376.99, 52376.99],
  ['Checking - 1198', 'USE_FOR_BILLS', 941.71, 941.71],
  ['Savings - 2167', 'USE_FOR_BILLS', 1626.99, 1626.99],
  ['Rental Account - 0521', 'USE_WITH_CAUTION', 55532.68, 55532.68],
  ['Pay Your Self Savings - 3117', 'USE_FOR_DEBT', 36806.84, 36806.84],
  ['Payoff Account - 8588', 'USE_FOR_DEBT', 14402.60, 14402.60]
].forEach(function(expected) {
  const row = suppliedAccountRow_(expected[0]);
  assert.ok(row, expected[0] + ' must be in the supplied snapshot');
  assert.equal(row.usePolicy, expected[1]);
  assert.equal(row.currentBalance, expected[2]);
  assert.equal(row.minBuffer, expected[3]);
  assert.equal(row.usableAfterBuffer, 0,
    expected[0] + ' Current Balance equals Min Buffer, so usable after buffer is $0');
  assert.equal(row.includedInEligibleCash, true);
});
[
  'Ally - Samer Savings Account - 0393',
  'Ally - Lutfi Savings Account - 1219',
  'Ally - Laith Savings Account - 1367',
  'Laith Checking Account - 8174',
  'Munira Account - 1528',
  'Laith Account - 3337',
  'Laith Saving Account - 8187',
  'Lutfi Account - 0448',
  'BofA - Luma Adv Tiered Interest Chkg - 6198',
  'Lutfi Checking - 3425',
  'Lutfi Savings - 3991',
  'Lutfi Savings To Pay Back - 8371',
  'Lutfi Bofa Visa Signature - 8830',
  'Laith Pay YourSelf Savings - 2466'
].forEach(function(name) {
  const row = suppliedAccountRow_(name);
  assert.ok(row, name + ' must be in the supplied snapshot');
  assert.equal(row.usePolicy, 'DO_NOT_TOUCH');
  assert.equal(row.includedInEligibleCash, false);
  assert.equal(row.usableAfterBuffer, 0);
  assert.equal(row.excludedReason, 'DO_NOT_TOUCH');
});
assert.notEqual(suppliedUsableAfterBuffers, 110139.19,
  '$110,139.19 is not the SYS - Accounts usable-after-buffer total');

const centralDebtPayments = 21877.05;
const centralShortfall = 11066.68;
const centralTimelineInput = Object.assign({}, verifiedBaselineInput, {
  asOfDate: asOfNov,
  debts: [{
    name: 'Household debts', active: true, balance: 100000,
    minimumPayment: centralDebtPayments, minimumPaymentKnown: true, type: 'Credit Card'
  }],
  usableCashAfterBuffers: suppliedUsableAfterBuffers,
  requiredReserveAmount: 43137.30,
  reserveUpcomingAmount: 39500,
  upcomingExpenses: [{
    name: 'November planned',
    status: 'Planned',
    dueDate: '2026-11-20',
    dueDateKnown: true,
    amount: 35000,
    amountKnown: true
  }, {
    name: 'December planned',
    status: 'Planned',
    dueDate: '2026-12-10',
    dueDateKnown: true,
    amount: 4500,
    amountKnown: true
  }],
  accountBalanceAsOf: suppliedSysAccounts
});
const centralSupported = context.buildDebtPayoffSupportedMonthlyExtra_(centralTimelineInput);
assert.equal(centralSupported.components.debtMinimumsMonthly, centralDebtPayments,
  'Central Debt Overview debt payments are the snapshot debt minimums');
assert.equal(centralSupported.cashPicture.debtPayments.total, centralDebtPayments);
assert.equal(centralSupported.cashPicture.shortfall, centralShortfall,
  'the monthly shortfall stays the Central Debt Overview displayed amount');
assert.equal(
  context.round2_(centralSupported.components.recurringIncomeMonthly -
    centralSupported.components.recurringBillsMonthly -
    centralSupported.components.variableBillsMonthly -
    centralSupported.components.debtMinimumsMonthly -
    centralSupported.components.policyFloorMonthly -
    centralSupported.components.unmatchedInvestmentBillsMonthly),
  -centralShortfall,
  'shortfall is income minus required bills, variable bills, debt payments, policy floors, and unmatched investment bills'
);
assert.equal(centralSupported.amount, 0);
const centralTimeline = context.buildDebtPayoffCashFlowTimeline_({
  supported: centralSupported,
  input: centralTimelineInput,
  asOfDate: asOfNov,
  classifiedInflows: centralCollectedSales,
  accountBalanceAsOf: suppliedSysAccounts,
  classifiedInflowReflections: []
});
assert.equal(centralTimeline.available, true);
assert.equal(centralTimeline.openingSnapshotDate, '2026-11-05');
assert.equal(centralTimeline.startingEligibleCash, 0,
  'timeline start matches the supplied SYS - Accounts usable cash after buffers');
assert.equal(centralTimeline.startingEligibleCashFromAccounts, 0);
assert.notEqual(centralTimeline.startingEligibleCash, 110139.19);
assert.equal(centralTimeline.recurringSurplus, -centralShortfall);
assert.equal(centralTimeline.canonicalReserveAmount, 43137.30);
assert.equal(centralTimeline.reserveUpcomingAmount, 39500);
assert.equal(centralTimeline.reserveTarget, 3637.30,
  'timeline reserve target is canonical reserve minus Upcoming walked as outflows');
assert.equal(
  context.round2_(centralTimeline.canonicalReserveAmount - centralTimeline.reserveUpcomingAmount),
  centralTimeline.reserveTarget
);
assert.equal(
  context.round2_(43137.30 - 3637.30),
  39500,
  'the $39,500 household-vs-timeline reserve gap is the Upcoming already in the walk'
);
assert.equal(centralTimeline.upcomingInWalkTotal, 39500);
assert.equal(centralTimeline.classifiedInflowTotal, 76300.78,
  'current Nov-26 cells are counted once and not added to the earlier extract or an extra $30,000');
assert.equal(centralTimeline.classifiedInflowsApplied.filter(function(row) {
  return row.source === 'Cisco RSU Sale' && row.amount === 66404.98 &&
    row.monthKey === '2026-11' && row.cellHeader === 'Nov-26';
}).length, 1);
assert.equal(centralTimeline.classifiedInflowsApplied.filter(function(row) {
  return row.source === 'Other Stock Sales' && row.amount === 9895.8;
}).length, 1);
assert.equal(centralTimeline.classifiedInflowsApplied.filter(function(row) {
  return row.monthKey !== '2026-11';
}).length, 0, 'historical sale months stay in the November 5 opening snapshot');
assert.match(String(centralTimeline.reserveTargetExplanation), /43137\.30/);
assert.match(String(centralTimeline.reserveTargetExplanation), /3637\.30/);
assert.match(String(centralTimeline.reserveTargetExplanation), /39500\.00|39,500/);
const centralNov = centralTimeline.months.find(function(row) {
  return row.monthKey === '2026-11';
});
const centralDec = centralTimeline.months.find(function(row) {
  return row.monthKey === '2026-12';
});
assert.ok(centralNov);
assert.ok(centralDec);
assert.equal(centralNov.startingEligibleCash, 0);
assert.equal(centralNov.upcomingAmount, 35000);
assert.equal(centralDec.upcomingAmount, 4500);
assert.equal(centralNov.proceedsInflow, 76300.78);
assert.equal(centralDec.proceedsInflow, 0);
assert.equal(centralNov.reserveTarget, 3637.30);
assert.equal(centralDec.reserveTarget, 3637.30);
assert.equal(centralNov.recurringSurplus, -centralShortfall);
assert.equal(centralDec.recurringSurplus, -centralShortfall);
assert.equal(centralNov.endingEligibleCash, 30234.10,
  'November ending cash is $0 start − $11,066.68 surplus + $76,300.78 inflows − $35,000 Upcoming');
assert.equal(centralDec.startingEligibleCash, 30234.10);
assert.equal(centralDec.endingEligibleCash, 14667.42,
  'December ending cash is November ending − $11,066.68 surplus − $4,500 Upcoming');
assert.equal(
  context.round2_(centralNov.startingEligibleCash + centralNov.recurringSurplus +
    centralNov.proceedsInflow - centralNov.upcomingAmount),
  centralNov.endingEligibleCash,
  'November ending cash is start + surplus + inflows − planned Upcoming'
);
assert.equal(
  context.round2_(centralDec.startingEligibleCash + centralDec.recurringSurplus +
    centralDec.proceedsInflow - centralDec.upcomingAmount),
  centralDec.endingEligibleCash,
  'December ending cash is start + surplus + inflows − planned Upcoming'
);
assert.equal(centralDec.startingEligibleCash, centralNov.endingEligibleCash);
assert.equal(
  context.round2_(centralNov.endingEligibleCash - centralNov.startingEligibleCash -
    centralNov.recurringSurplus - centralNov.proceedsInflow),
  -35000
);
assert.equal(
  context.round2_(centralDec.endingEligibleCash - centralDec.startingEligibleCash -
    centralDec.recurringSurplus - centralDec.proceedsInflow),
  -4500
);
assert.equal(centralSupported.cashPicture.shortfall, centralShortfall,
  'timeline Upcoming does not overwrite the displayed monthly shortfall');

const missingSaleTiming = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: extraStartInput,
  asOfDate: asOf,
  classifiedInflows: [{
    source: 'Cisco RSU Sale', amount: 46079.93,
    alreadyInOpeningEligible: false, timingUnknown: true
  }]
});
assert.equal(missingSaleTiming.earliestExtraKnown, false,
  'missing classified timing must suppress a precise extra-payment month');
assert.match(missingSaleTiming.earliestReason, /availability month/i);
assert.equal(missingSaleTiming.lumpSumEligibleKnown, false);
assert.match(missingSaleTiming.lumpSumReason, /availability month/i);

const holdbackUnknownLump = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: extraStartInput,
  asOfDate: asOf,
  classifiedInflows: [{
    source: 'Other Stock Sales', amount: 8000, monthKey: '2026-10',
    alreadyInOpeningEligible: false
  }]
});
assert.equal(holdbackUnknownLump.months[0].proceedsInflow, 8000);
assert.equal(holdbackUnknownLump.lumpSumEligibleKnown, false,
  'unknown holdback must withhold a lump-sum amount rather than estimating tax');
assert.match(holdbackUnknownLump.lumpSumReason, /holdback is unknown/i);
assert.ok(holdbackUnknownLump.earliestExtraKnown === true ||
  holdbackUnknownLump.months[0].endingEligibleCash > extraStartSupported.requiredReserveAmount);

const holdbackKnownLump = context.buildDebtPayoffCashFlowTimeline_({
  supported: extraStartSupported,
  input: extraStartInput,
  asOfDate: asOf,
  classifiedInflows: [{
    source: 'Other Stock Sales', amount: 8000, monthKey: '2026-10',
    alreadyInOpeningEligible: false
  }],
  holdbackKnown: true,
  holdbackAmount: 1000
});
assert.equal(holdbackKnownLump.holdbackKnown, true);
assert.equal(holdbackKnownLump.lumpSumEligibleKnown, true);
assert.ok(holdbackKnownLump.lumpSumEligible > 0.005);
assert.ok(holdbackKnownLump.lumpSumEligible <= 7000);
assert.match(holdbackKnownLump.lumpSumReason, /not sustainable monthly extra/i);

const missingIncome = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  recurringIncomeSources: [],
  incomeUnavailable: true
}));
assert.equal(missingIncome.available, false);
assert.equal(missingIncome.amount, null);
assert.equal(missingIncome.blockers[0].code, 'INCOME_UNAVAILABLE');

const unknownMin = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  debts: [{
    name: 'Blank Min Card', active: true, balance: 900, minimumPayment: 0,
    minimumPaymentKnown: false
  }]
}));
assert.equal(unknownMin.available, false);
assert.equal(unknownMin.amount, null);
assert.equal(unknownMin.blockers.some(function(row) { return row.code === 'MINIMUM_UNKNOWN'; }), true);
assert.equal(unknownMin.debtMinimumsByType.total, 0);
assert.equal(unknownMin.debtMinimumsByType.unknownMinimums.length, 1);
assert.equal(unknownMin.debtMinimumsByType.unknownMinimums[0].amount, null);
assert.equal(unknownMin.debtMinimumsByType.unknownMinimums[0].minimumPaymentKnown, false);
assert.doesNotMatch(JSON.stringify(unknownMin.debtMinimumsByType.unknownMinimums), /"amount":0/);

const mixedKnownAndUnknownMin = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  debts: [
    Object.assign(usableDebt('Visa', 2000, 22, 75), { type: 'Credit Card' }),
    {
      name: 'Blank Min Card', type: 'Credit Card', active: true, balance: 900,
      minimumPayment: 0, minimumPaymentKnown: false
    }
  ]
}));
assert.equal(mixedKnownAndUnknownMin.available, false);
assert.equal(mixedKnownAndUnknownMin.components.debtMinimumsMonthly, 75);
assert.equal(mixedKnownAndUnknownMin.debtMinimumsByType.total, 75);
assert.equal(mixedKnownAndUnknownMin.debtMinimumsByType.unknownMinimums.length, 1);
assert.equal(mixedKnownAndUnknownMin.debtMinimumsByType.unknownMinimums[0].amount, null);

const unknownFrequency = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [{
    payee: 'Utility', amount: 80, amountKnown: true, frequency: 'unknown',
    active: true
  }]
}));
assert.equal(unknownFrequency.available, false);
assert.equal(unknownFrequency.amount, null);
assert.equal(unknownFrequency.blockers.some(function(row) {
  return row.code === 'BILL_FREQUENCY_UNKNOWN';
}), true);

const reserveProtected = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  usableCashAfterBuffers: 1000,
  requiredReserveAmount: 4000
}));
assert.equal(reserveProtected.available, true);
assert.equal(reserveProtected.reserveProtects, true);
assert.equal(reserveProtected.amount, 0);
assert.ok(reserveProtected.recurringSurplusBeforeReserve > 0);

const cashSafetyAsOf = new Date(2026, 9, 16);
const safeProjection = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-11-15',
    dueDateKnown: true,
    amount: 200,
    amountKnown: true
  }]
}));
assert.equal(safeProjection.available, true);
assert.equal(safeProjection.amount, 0);
assert.equal(safeProjection.futureReserveProtects, false);
assert.equal(safeProjection.cashSafety.safe, false,
  'no-card mixed-commitments walk cannot produce a safe status');
assert.equal(safeProjection.cashSafety.unconfirmed, true);
assert.equal(safeProjection.recurringSurplusBeforeReserve, 2500);
assert.equal(safeProjection.cashSafety.reduced, false);
assert.equal(safeProjection.cashSafety.horizonMonths, 3);
assert.match(String(safeProjection.cashSafety.horizonLabel), /3-month cash-safety forecast/);
assert.match(String(safeProjection.cashSafety.reason), /2026-12/);

const futureReserveBreach = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-12-01',
    dueDateKnown: true,
    amount: 12000,
    amountKnown: true
  }]
}));
assert.equal(futureReserveBreach.available, true);
assert.equal(futureReserveBreach.amount, 0);
assert.equal(futureReserveBreach.futureReserveProtects, true);
assert.ok(futureReserveBreach.recurringSurplusBeforeReserve > 0);
assert.equal(futureReserveBreach.cashSafety.withheld, true);
assert.equal(futureReserveBreach.cashSafety.breachMonthKey, '2026-12');
assert.match(String(futureReserveBreach.cashSafety.breachObligation), /Insurance/);
assert.match(String(futureReserveBreach.cashSafety.reason), /2026-12/);
assert.match(String(futureReserveBreach.cashSafety.reason), /Insurance/);
assert.notEqual(futureReserveBreach.amount, futureReserveBreach.recurringSurplusBeforeReserve);

const upcomingExpenseSafety = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-12-01',
    dueDateKnown: true,
    amount: 4500,
    amountKnown: true
  }, {
    name: 'After-horizon tuition',
    status: 'Planned',
    dueDate: '2027-02-01',
    dueDateKnown: true,
    amount: 8000,
    amountKnown: true
  }]
}));
assert.equal(upcomingExpenseSafety.available, true);
assert.equal(upcomingExpenseSafety.amount, 0);
assert.equal(upcomingExpenseSafety.cashSafety.safe, false);
assert.equal(upcomingExpenseSafety.cashSafety.reduced, true);
assert.equal(upcomingExpenseSafety.cashSafety.breachMonthKey, '2026-12');
assert.match(String(upcomingExpenseSafety.cashSafety.reason), /Insurance \(\$4500\.00\)/);
assert.match(String(upcomingExpenseSafety.cashSafety.reason), /Outside this 3-month check: After-horizon tuition \(due 2027-02-01/);
assert.equal(upcomingExpenseSafety.cashSafety.outsideHorizon.length, 1);
assert.equal(upcomingExpenseSafety.cashSafety.outsideHorizon[0].name, 'After-horizon tuition');
assert.equal(upcomingExpenseSafety.cashSafety.extraBeforeSafety, 2500);
assert.equal(upcomingExpenseSafety.cashSafety.mixedWalkExtraCap, 2333.33);
assert.equal(upcomingExpenseSafety.cashSafety.extraAfterSafety, 0);

const noDoubleCountUpcoming = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  reserveUpcomingAmount: 4500,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-12-01',
    dueDateKnown: true,
    amount: 4500,
    amountKnown: true
  }]
}));
assert.equal(noDoubleCountUpcoming.available, true);
assert.equal(noDoubleCountUpcoming.amount, 0);
assert.equal(noDoubleCountUpcoming.cashSafety.safe, false);
assert.equal(noDoubleCountUpcoming.cashSafety.reduced, false);
assert.equal(noDoubleCountUpcoming.cashSafety.protectedReserveFloor, 0);
assert.equal(noDoubleCountUpcoming.cashSafety.mixedWalkExtraCap, 2500);

const invalidUpcomingDate = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  upcomingExpenses: [{
    name: 'Broken date bill',
    status: 'Planned',
    dueDate: '2026-13-40',
    dueDateKnown: true,
    amount: 900,
    amountKnown: true
  }]
}));
assert.equal(invalidUpcomingDate.available, false);
assert.equal(invalidUpcomingDate.amount, null);
assert.equal(invalidUpcomingDate.blockers.some(function(row) {
  return row.code === 'UPCOMING_DATE_UNKNOWN';
}), true);
assert.match(String(invalidUpcomingDate.blockers[0].reason), /treated as \$0/);

const missingProjectionFacts = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '',
    dueDateKnown: false,
    amount: null,
    amountKnown: false
  }]
}));
assert.equal(missingProjectionFacts.available, false);
assert.equal(missingProjectionFacts.amount, null);
assert.equal(missingProjectionFacts.blockers.some(function(row) {
  return row.code === 'UPCOMING_DATE_UNKNOWN';
}), true);
assert.match(String(missingProjectionFacts.blockers[0].reason), /Cash Flow → Upcoming/);
assert.doesNotMatch(JSON.stringify(missingProjectionFacts.blockers), /"amount":0/);

const missingUpcomingAmount = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-11-20',
    dueDateKnown: true,
    amount: null,
    amountKnown: false
  }]
}));
assert.equal(missingUpcomingAmount.available, false);
assert.equal(missingUpcomingAmount.amount, null);
assert.equal(missingUpcomingAmount.blockers.some(function(row) {
  return row.code === 'UPCOMING_AMOUNT_UNKNOWN';
}), true);
assert.match(String(missingUpcomingAmount.blockers[0].reason), /not treated as \$0/);
assert.equal(missingUpcomingAmount.cashSafety, null,
  'unknown upcoming amounts withhold extra and are not walked as $0');

const laterUnknownUpcoming = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  upcomingExpenses: [{
    name: 'Future tax',
    status: 'Planned',
    dueDate: '2027-04-15',
    dueDateKnown: true,
    amount: null,
    amountKnown: false
  }]
}));
assert.equal(laterUnknownUpcoming.available, true,
  'unknown Planned amounts after month three do not withhold the monthly extra from missing-fact blockers');
assert.equal(laterUnknownUpcoming.amount, 0);
assert.equal(laterUnknownUpcoming.cashSafety.safe, false);
assert.equal(laterUnknownUpcoming.cashSafety.oneTimeAllocationEvaluated, false);
assert.equal(laterUnknownUpcoming.cashSafety.oneTimeAmount, null);
assert.match(String(laterUnknownUpcoming.cashSafety.oneTimeReason), /not treated as \$0/);

const pendingImportDoesNotBlock = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  pendingImport: true,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-11-15',
    dueDateKnown: true,
    amount: 200,
    amountKnown: true
  }]
}));
assert.equal(pendingImportDoesNotBlock.available, true);
assert.equal(pendingImportDoesNotBlock.amount, 0);
assert.equal(pendingImportDoesNotBlock.cashSafety.safe, false);

const negativeSurplusCashAbove = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  recurringIncomeSources: [confirmedIncome('Salary', 1200)],
  usableCashAfterBuffers: 110139.19,
  requiredReserveAmount: 41252.04
}));
assert.equal(negativeSurplusCashAbove.available, true);
assert.equal(negativeSurplusCashAbove.deficit, true);
assert.equal(negativeSurplusCashAbove.amount, 0);
assert.equal(negativeSurplusCashAbove.recurringSurplusBeforeReserve, -300);
assert.ok(negativeSurplusCashAbove.usableCashAfterBuffers > negativeSurplusCashAbove.requiredReserveAmount);
assert.ok(negativeSurplusCashAbove.cashSafety.remainingAboveReserve > 0);
assert.equal(negativeSurplusCashAbove.cashSafety.oneTimeAllocationEvaluated, true);
assert.equal(negativeSurplusCashAbove.cashSafety.oneTimeBaselineSafe, false);
assert.equal(negativeSurplusCashAbove.cashSafety.unconfirmed, true);
assert.ok(!(Number(negativeSurplusCashAbove.cashSafety.oneTimeAmount) > 0.005));
assert.match(String(negativeSurplusCashAbove.cashSafety.reason), /remains above that reserve/);
assert.doesNotMatch(String(negativeSurplusCashAbove.cashSafety.reason),
  /One-time use of cash above the reserve is not evaluated here/);
assert.doesNotMatch(String(negativeSurplusCashAbove.cashSafety.reason),
  /not recommended as a one-time/);
assert.doesNotMatch(String(negativeSurplusCashAbove.cashSafety.reason), /already use available cash/);

const negativeSurplusHeadroom = negativeSurplusCashAbove.cashSafety.remainingAboveReserve;
const negativeSurplusUpcomingReducesHeadroom = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: cashSafetyAsOf,
  recurringIncomeSources: [confirmedIncome('Salary', 1200)],
  usableCashAfterBuffers: 110139.19,
  requiredReserveAmount: 41252.04,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-11-15',
    dueDateKnown: true,
    amount: 8000,
    amountKnown: true
  }]
}));
assert.equal(negativeSurplusUpcomingReducesHeadroom.amount, 0);
assert.equal(negativeSurplusUpcomingReducesHeadroom.deficit, true);
assert.ok(negativeSurplusUpcomingReducesHeadroom.cashSafety.remainingAboveReserve < negativeSurplusHeadroom);
assert.ok(negativeSurplusUpcomingReducesHeadroom.cashSafety.remainingAboveReserve > 0);
assert.equal(
  context.round2_(negativeSurplusHeadroom - negativeSurplusUpcomingReducesHeadroom.cashSafety.remainingAboveReserve),
  8000
);

const displayedUpcoming = [{
  name: 'Home insurance',
  status: 'Planned',
  dueDate: '2026-10-28',
  dueDateKnown: true,
  amount: 5000,
  amountKnown: true
}, {
  name: 'Tuition',
  status: 'Planned',
  dueDate: '2026-11-05',
  dueDateKnown: true,
  amount: 15000,
  amountKnown: true
}, {
  name: 'Property tax',
  status: 'Planned',
  dueDate: '2026-11-20',
  dueDateKnown: true,
  amount: 8000,
  amountKnown: true
}, {
  name: 'HOA special',
  status: 'Planned',
  dueDate: '2026-12-01',
  dueDateKnown: true,
  amount: 7500,
  amountKnown: true
}, {
  name: 'Medical',
  status: 'Planned',
  dueDate: '2026-12-15',
  dueDateKnown: true,
  amount: 4000,
  amountKnown: true
}];
const displayedSafety = context.evaluateDebtPayoffFutureCashSafety_({
  asOfDate: cashSafetyAsOf,
  startingCash: 110139.19,
  surplus: -11233.45,
  requiredReserve: 41252.04,
  reserveUpcomingAmount: 39446.66,
  upcomingExpenses: displayedUpcoming
});
const displayedRecon = displayedSafety.cashSafety.reconciliation;
assert.equal(displayedSafety.ok, true);
assert.equal(displayedRecon.inWindowUpcoming.length, 5);
assert.equal(displayedRecon.inWindowUpcomingTotal, 39500);
assert.equal(displayedRecon.inCanonicalReserveTotal, 39500);
assert.ok(displayedRecon.inWindowUpcoming.every(function(row) {
  return row.inCanonicalReserve === true;
}));
assert.equal(displayedRecon.discrepancy.hasDiscrepancy, true);
assert.equal(displayedRecon.discrepancy.walkVsLump, 53.34);
assert.equal(displayedRecon.discrepancy.identifiedRow, null);
assert.match(String(displayedRecon.discrepancy.label),
  /not identified as a specific Upcoming row/);
assert.doesNotMatch(String(displayedRecon.discrepancy.label), /Near-term fee/);
assert.doesNotMatch(JSON.stringify(displayedRecon.inWindowUpcoming), /53\.34/);
assert.equal(displayedRecon.startingCash, 110139.19);
assert.equal(displayedRecon.recurringSurplusMonthly, -11233.45);
assert.equal(displayedRecon.surplusApplied, -33700.35);
assert.equal(displayedRecon.endingCash, 36938.84);
assert.equal(displayedRecon.canonicalReserve, 41252.04);
assert.equal(displayedRecon.reserveUpcomingAmount, 39446.66);
assert.equal(displayedRecon.protectedReserveFloor, 1805.38);
assert.equal(displayedRecon.remainingAboveReserve, 35133.46);
assert.equal(displayedRecon.cashIdentityOk, true);
assert.equal(displayedRecon.reserveIdentityOk, true);
assert.equal(displayedRecon.remainingIdentityOk, true);
assert.equal(
  context.round2_(displayedRecon.startingCash + displayedRecon.surplusApplied -
    displayedRecon.inWindowUpcomingTotal),
  displayedRecon.endingCash
);
assert.equal(
  context.round2_(displayedRecon.canonicalReserve - displayedRecon.reserveUpcomingAmount),
  displayedRecon.protectedReserveFloor
);
assert.equal(
  context.round2_(displayedRecon.endingCash - displayedRecon.protectedReserveFloor),
  displayedRecon.remainingAboveReserve
);
assert.equal(displayedSafety.cashSafety.oneTimeAllocationEvaluated, true);
assert.equal(displayedSafety.cashSafety.oneTimeAmount, 0);
assert.equal(displayedSafety.cashSafety.oneTimeBaselineSafe, false);
assert.equal(displayedSafety.cashSafety.oneTimeBaselineBreachMonthKey, '2027-04');
assert.equal(displayedSafety.cashSafety.oneTimeThreeMonthAmount, 35133.46);
assert.ok(displayedSafety.cashSafety.oneTimeThreeMonthAmount >
  displayedSafety.cashSafety.oneTimeAmount);
assert.match(String(displayedSafety.cashSafety.oneTimeReason), /2027-04/);
assert.match(String(displayedSafety.cashSafety.oneTimeReason), /No lump payment is labeled safe/);
assert.match(String(displayedSafety.cashSafety.oneTimeReason),
  /as the monthly deficit of \$11,233\.45 continues/);
assert.doesNotMatch(String(displayedSafety.cashSafety.oneTimeReason),
  /required payments and the protected reserve is due/);
assert.doesNotMatch(String(displayedSafety.cashSafety.oneTimeReason), /\$\-11/);
assert.doesNotMatch(String(displayedSafety.cashSafety.oneTimeReason),
  /recurring surplus of -/);
assert.equal(context.debtPayoffFormatCashSafetyCurrency_(-11233.45), '$11,233.45');
assert.equal(
  context.debtPayoffCashSafetySurplusContinuation_(-11233.45),
  'as the monthly deficit of $11,233.45 continues'
);
assert.doesNotMatch(String(displayedSafety.cashSafety.reason),
  /One-time use of cash above the reserve is not evaluated here/);
assert.doesNotMatch(String(displayedSafety.cashSafety.reason), /not recommended as a one-time/);
const displayedMonths3 = context.debtPayoffBuildCashSafetyMonths_(
  cashSafetyAsOf, 3, displayedUpcoming);
const displayedMonths12 = context.debtPayoffBuildCashSafetyMonths_(
  cashSafetyAsOf, 12, displayedUpcoming);
const displayedOneTimeWalk = context.debtPayoffWalkCashSafety_(
  110139.19, -11233.45, 35133.46, 1805.38, displayedMonths3, { oneTime: true });
assert.equal(displayedOneTimeWalk.ok, true,
  'the former 3-month lump still holds through month three');
assert.equal(
  displayedOneTimeWalk.walks.reduce(function(sum, row) {
    return context.round2_(sum + row.upcomingAmount);
  }, 0),
  39500
);
const displayedBaseline12 = context.debtPayoffWalkCashSafety_(
  110139.19, -11233.45, 0, 1805.38, displayedMonths12);
assert.equal(displayedBaseline12.ok, false,
  'continuing the -$11,233.45 deficit breaches the reserve after month three even with no lump');
assert.equal(displayedBaseline12.monthKey, '2027-04');
assert.ok(displayedBaseline12.walks.length >= 7);
assert.equal(displayedBaseline12.walks[2].ok, true,
  'month three still holds on the no-lump baseline');
assert.equal(displayedBaseline12.walks[6].ok, false);
assert.ok(displayedBaseline12.walks.every(function(row, i) {
  if (i === 0) return true;
  return row.endingCash < displayedBaseline12.walks[i - 1].endingCash;
}), 'continuing negative monthly cash flow reduces ending cash every month');
const displayedThreeMonthLumpFailsLater = context.debtPayoffWalkCashSafety_(
  110139.19, -11233.45, 35133.46, 1805.38, displayedMonths12, { oneTime: true });
assert.equal(displayedThreeMonthLumpFailsLater.ok, false,
  'a lump that only holds for three months is not safe through 12 months');
assert.ok(displayedThreeMonthLumpFailsLater.monthKey > '2026-12');
const displayedOneTimeOver = context.debtPayoffWalkCashSafety_(
  110139.19, -11233.45, 35133.47, 1805.38, displayedMonths3, { oneTime: true });
assert.equal(displayedOneTimeOver.ok, false);

const earlierMonthTighter = context.evaluateDebtPayoffFutureCashSafety_({
  asOfDate: cashSafetyAsOf,
  startingCash: 5000,
  surplus: 1000,
  requiredReserve: 4000,
  reserveUpcomingAmount: 0,
  upcomingExpenses: []
});
assert.equal(earlierMonthTighter.ok, true);
assert.equal(earlierMonthTighter.cashSafety.remainingAboveReserve, 4000);
assert.equal(earlierMonthTighter.cashSafety.oneTimeAmount, 2000);
assert.ok(earlierMonthTighter.cashSafety.oneTimeAmount <
  earlierMonthTighter.cashSafety.remainingAboveReserve);

const oneTimeCountsUpcomingOnce = context.evaluateDebtPayoffFutureCashSafety_({
  asOfDate: cashSafetyAsOf,
  startingCash: 5000,
  surplus: 1000,
  requiredReserve: 4000,
  reserveUpcomingAmount: 0,
  upcomingExpenses: [{
    name: 'Insurance',
    status: 'Planned',
    dueDate: '2026-10-28',
    dueDateKnown: true,
    amount: 800,
    amountKnown: true
  }]
});
assert.equal(
  context.round2_(earlierMonthTighter.cashSafety.oneTimeAmount -
    oneTimeCountsUpcomingOnce.cashSafety.oneTimeAmount),
  800
);

const passesThreeFailsLater = context.evaluateDebtPayoffFutureCashSafety_({
  asOfDate: cashSafetyAsOf,
  startingCash: 20000,
  surplus: -500,
  requiredReserve: 2000,
  reserveUpcomingAmount: 0,
  upcomingExpenses: []
});
assert.equal(passesThreeFailsLater.ok, true);
assert.equal(passesThreeFailsLater.cashSafety.oneTimeBaselineSafe, true);
assert.equal(passesThreeFailsLater.cashSafety.remainingAboveReserve, 16500);
assert.equal(passesThreeFailsLater.cashSafety.oneTimeThreeMonthAmount, 16500);
assert.equal(passesThreeFailsLater.cashSafety.oneTimeAmount, 12000);
assert.ok(passesThreeFailsLater.cashSafety.oneTimeThreeMonthAmount >
  passesThreeFailsLater.cashSafety.oneTimeAmount);
const laterMonths = context.debtPayoffBuildCashSafetyMonths_(cashSafetyAsOf, 12, []);
assert.equal(context.debtPayoffWalkCashSafety_(
  20000, -500, 16500, 2000, laterMonths, { oneTime: true }).ok, false);
assert.equal(context.debtPayoffWalkCashSafety_(
  20000, -500, 12000, 2000, laterMonths, { oneTime: true }).ok, true);
assert.equal(context.debtPayoffWalkCashSafety_(
  20000, -500, 16500, 2000,
  context.debtPayoffBuildCashSafetyMonths_(cashSafetyAsOf, 3, []),
  { oneTime: true }).ok, true);

const limitedHorizon = context.evaluateDebtPayoffFutureCashSafety_({
  startingCash: 20000,
  surplus: 500,
  requiredReserve: 2000,
  reserveUpcomingAmount: 0,
  upcomingExpenses: []
});
assert.equal(limitedHorizon.cashSafety.oneTimeLimitedToThreeMonths, true);
assert.equal(limitedHorizon.cashSafety.oneTimeAmount, 0);
assert.equal(limitedHorizon.cashSafety.oneTimeAllocationEvaluated, true);
assert.match(String(limitedHorizon.cashSafety.oneTimeReason), /limited to three months/);

const unknownLaterUpcoming = context.evaluateDebtPayoffFutureCashSafety_({
  asOfDate: cashSafetyAsOf,
  startingCash: 20000,
  surplus: 500,
  requiredReserve: 2000,
  reserveUpcomingAmount: 0,
  upcomingExpenses: [{
    name: 'Summer camp',
    status: 'Planned',
    dueDate: '2027-05-15',
    dueDateKnown: true,
    amount: null,
    amountKnown: false
  }]
});
assert.equal(unknownLaterUpcoming.ok, true);
assert.equal(unknownLaterUpcoming.extraCap, 500);
assert.equal(unknownLaterUpcoming.cashSafety.oneTimeAllocationEvaluated, false);
assert.equal(unknownLaterUpcoming.cashSafety.oneTimeAmount, null);
assert.match(String(unknownLaterUpcoming.cashSafety.oneTimeReason), /Summer camp/);
assert.match(String(unknownLaterUpcoming.cashSafety.oneTimeReason), /12-month/);

const identifiedGapUpcoming = [{
  name: 'Home insurance',
  status: 'Planned',
  dueDate: '2026-10-28',
  dueDateKnown: true,
  amount: 8946.66,
  amountKnown: true
}, {
  name: 'Tuition',
  status: 'Planned',
  dueDate: '2026-11-05',
  dueDateKnown: true,
  amount: 15000,
  amountKnown: true
}, {
  name: 'Property tax',
  status: 'Planned',
  dueDate: '2026-11-20',
  dueDateKnown: true,
  amount: 8000,
  amountKnown: true
}, {
  name: 'HOA special',
  status: 'Planned',
  dueDate: '2026-12-01',
  dueDateKnown: true,
  amount: 7500,
  amountKnown: true
}, {
  name: 'Car registration',
  status: 'Planned',
  dueDate: '2026-10-20',
  dueDateKnown: true,
  amount: 53.34,
  amountKnown: true
}];
const identifiedGapSafety = context.evaluateDebtPayoffFutureCashSafety_({
  asOfDate: cashSafetyAsOf,
  startingCash: 110139.19,
  surplus: -11233.45,
  requiredReserve: 41252.04,
  reserveUpcomingAmount: 39446.66,
  upcomingExpenses: identifiedGapUpcoming
});
assert.equal(identifiedGapSafety.cashSafety.reconciliation.inWindowUpcomingTotal, 39500);
assert.equal(
  identifiedGapSafety.cashSafety.reconciliation.discrepancy.identifiedRow &&
    identifiedGapSafety.cashSafety.reconciliation.discrepancy.identifiedRow.name,
  'Car registration'
);
assert.equal(
  identifiedGapSafety.cashSafety.reconciliation.discrepancy.identifiedRow.dueDate,
  '2026-10-20'
);
assert.match(String(identifiedGapSafety.cashSafety.reconciliation.discrepancy.label),
  /Car registration due 2026-10-20/);

const unknownUpcomingNotWalked = context.evaluateDebtPayoffFutureCashSafety_({
  asOfDate: cashSafetyAsOf,
  startingCash: 110139.19,
  surplus: -11233.45,
  requiredReserve: 41252.04,
  reserveUpcomingAmount: 0,
  upcomingExpenses: [{
    name: 'Unknown bill',
    status: 'Planned',
    dueDate: '2026-11-15',
    dueDateKnown: true,
    amount: null,
    amountKnown: false
  }, {
    name: 'Blank date bill',
    status: 'Planned',
    dueDate: '',
    dueDateKnown: false,
    amount: 900,
    amountKnown: true
  }]
});
assert.equal(unknownUpcomingNotWalked.ok, true);
assert.equal(unknownUpcomingNotWalked.cashSafety.inWindowUpcoming.length, 0);
assert.equal(unknownUpcomingNotWalked.cashSafety.inWindowUpcomingTotal, 0);
assert.equal(unknownUpcomingNotWalked.cashSafety.endingCashAtZeroExtra, 76438.84);
assert.notEqual(unknownUpcomingNotWalked.cashSafety.inWindowUpcomingTotal, 900);

const weeklyFloor = context.debtPayoffScenarioWeeklyToMonthly_(500);
assert.equal(weeklyFloor, 2166.67);
assert.notEqual(weeklyFloor, 2000);

const doubleCount = context.buildDebtPayoffSupportedMonthlyExtra_({
  recurringIncomeSources: [confirmedIncome('Salary', 5000)],
  reserveKnown: true,
  requiredReserveAmount: 500,
  debts: [{
    name: 'Visa', active: true, balance: 1200, minimumPayment: 200,
    minimumPaymentKnown: true
  }],
  bills: [
    { payee: 'Visa', amount: 500, amountKnown: true, frequency: 'monthly', active: true },
    { payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly', active: true },
    {
      payee: 'Samer Robinhood', amount: 500, amountKnown: true, frequency: 'weekly',
      active: true, isInvestmentContribution: true,
      matchedInvestmentAccount: 'Samer Robinhood'
    },
    {
      payee: 'Other IRA', amount: 300, amountKnown: true, frequency: 'monthly',
      active: true, isInvestmentContribution: true, matchedInvestmentAccount: ''
    }
  ],
  policyFloors: [{ accountName: 'Samer Robinhood', weeklyAmount: 500 }],
  usableCashAfterBuffers: 20000,
  usableCashKnown: true
});
assert.equal(doubleCount.available, true);
assert.equal(doubleCount.components.debtMinimumsMonthly, 200);
assert.equal(doubleCount.components.recurringBillsMonthly, 1000);
assert.equal(doubleCount.components.policyFloorMonthly, 2166.67);
assert.equal(doubleCount.components.unmatchedInvestmentBillsMonthly, 300);
assert.notEqual(doubleCount.components.recurringBillsMonthly, 1700,
  'debt-named bills must not be added on top of the contractual minimum');
assert.notEqual(doubleCount.components.policyFloorMonthly, 4333.34,
  'a matching policy-floor bill must not be counted twice');
assert.equal(doubleCount.amount, 0);
assert.equal(doubleCount.cashSafety.safe, false);
assert.equal(doubleCount.recurringSurplusBeforeReserve, 1333.33);

assert.match(plannerCore, /principalAndInterestKnown/);
assert.match(plannerCore, /escrowKnown/);
assert.match(projection, /function buildDebtPayoffEscrowBillCoverage_/);
assert.match(projection, /function debtPayoffSameSavedPropertyLink_/);
assert.match(projection, /ESCROW_COVERAGE_UNKNOWN/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffEscrowBillCoverage_'),
  /keywordKind && propertyDebts\.length/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffEscrowBillCoverage_'),
  /payee\.indexOf|debtPayoffBillMatchesLinkedProperty_/);
assert.match(sliceFunction(projection, 'readDebtPayoffSupportedMonthlyExtraBills_'),
  /Linked Property/);
assert.match(help, /full saved minimum, which may include escrow/);
assert.match(help, /properties with no linked mortgage stay in the bill total/);
assert.match(help, /Blank is unknown, not \$0/);
assert.match(body, /id="debt_edit_principal_interest"/);
assert.match(body, /id="debt_edit_escrow_payment"/);
const debtsSource = fs.readFileSync(new URL('../debts.js', import.meta.url), 'utf8');
const debtsClient = fs.readFileSync(
  new URL('../Dashboard_Script_PlanningDebts.html', import.meta.url), 'utf8');
assert.match(debtsClient, /principalAndInterest/);
assert.match(debtsClient, /escrowPayment/);
assert.match(debtsSource, /DEBTS_PRINCIPAL_AND_INTEREST_HEADER_/);
assert.match(debtsSource, /DEBTS_ESCROW_PAYMENT_HEADER_/);
assert.match(debtsSource, /function appendDebtPrincipalEscrowColumns_/);
assert.match(sliceFunction(debtsSource, 'getDebtsHeaderMap_'),
  /\.map\(function\(h\) \{\s*return String\(h \|\| ''\)\.trim\(\);/);
assert.match(sliceFunction(debtsSource, 'updateTrackedDebtFromDashboard'),
  /could not be saved because INPUT - Debts is missing that column/);
assert.match(sliceFunction(projection, 'debtPayoffHasContinuingPropertyCosts_'),
  /debtPayoffHasSavedPiOrEscrow_/);
assert.match(sliceFunction(debtsSource, 'updateDebtField'),
  /optionalKnownCurrencyFields/);
assert.match(sliceFunction(debtsSource, 'updateDebtField'),
  /blank if unknown/);
assert.doesNotMatch(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /d\.minimumPayment\) \|\| 0\),\s*d\.balance/);

const escrowBase = {
  recurringIncomeSources: [confirmedIncome('Salary', 5000)],
  reserveKnown: true,
  requiredReserveAmount: 500,
  usableCashAfterBuffers: 20000,
  usableCashKnown: true
};
const mtbEscrowDebt = {
  name: 'MTB Bank - MO 4 Plex',
  originalName: 'MTB Bank - MO 4 Plex',
  type: 'Loan',
  linkedProperty: 'MO 4 Plex',
  active: true,
  balance: 101450.59,
  interestRate: 6.875,
  minimumPayment: 2047.21,
  minimumPaymentKnown: true,
  escrowPayment: 873.73,
  escrowKnown: true,
  unverifiedTaxInsuranceAmount: 1485.20
};
const escrowOnce = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, escrowBase, {
  debts: [mtbEscrowDebt],
  bills: [
    {
      payee: 'St. Charles County Collector', amount: 500, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax',
      linkedProperty: 'MO 4 Plex'
    },
    {
      payee: 'State Farm homeowners', amount: 373.73, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Insurance',
      linkedProperty: 'MO 4 Plex'
    },
    {
      payee: 'MO 4 Plex HOA', amount: 200, amountKnown: true,
      frequency: 'monthly', active: true, category: 'HOA'
    },
    {
      payee: 'Geico car insurance', amount: 100, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Insurance'
    }
  ]
}));
assert.equal(escrowOnce.available, true);
assert.equal(escrowOnce.components.debtMinimumsMonthly, 2047.21,
  'full mortgage minimum stays the cash-flow amount');
assert.equal(escrowOnce.components.recurringBillsMonthly, 300,
  'escrow-covered tax/insurance must not be added on top of the full payment');
assert.equal(escrowOnce.escrowCoverage.countedOnce, true);
assert.equal(escrowOnce.escrowCoverage.excludedAmount, 873.73);
assert.notEqual(escrowOnce.components.recurringBillsMonthly, 1173.73,
  'double-counted escrowed property costs were $873.73');
assert.equal(escrowOnce.recurringSurplusBeforeReserve,
  Number((5000 - 2047.21 - 300).toFixed(2)));
assert.notEqual(escrowOnce.recurringSurplusBeforeReserve,
  Number((5000 - 2047.21 - 300 - 873.73).toFixed(2)));

const nonEscrowedCosts = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, escrowBase, {
  debts: [{
    name: 'Bank of America Loan - Lake Tahoe House',
    type: 'Loan',
    linkedProperty: 'Lake Tahoe House',
    active: true,
    balance: 200000,
    minimumPayment: 1500,
    minimumPaymentKnown: true
  }],
  bills: [
    {
      payee: 'Lake Tahoe House HOA', amount: 350, amountKnown: true,
      frequency: 'monthly', active: true, category: 'HOA'
    }
  ]
}));
assert.equal(nonEscrowedCosts.available, true);
assert.equal(nonEscrowedCosts.components.debtMinimumsMonthly, 1500);
assert.equal(nonEscrowedCosts.components.recurringBillsMonthly, 350,
  'non-escrowed property costs such as HOA stay in bills');
assert.equal(nonEscrowedCosts.escrowCoverage.countedOnce, false);

const unknownEscrowCoverage = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, escrowBase, {
  debts: [{
    name: 'Bank of America Loan - Lake Tahoe House',
    type: 'Loan',
    linkedProperty: 'Lake Tahoe House',
    active: true,
    balance: 200000,
    minimumPayment: 1500,
    minimumPaymentKnown: true
  }],
  bills: [
    {
      payee: 'Placer County property tax', amount: 400, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax',
      linkedProperty: 'Lake Tahoe House'
    }
  ]
}));
assert.equal(unknownEscrowCoverage.available, false);
assert.equal(unknownEscrowCoverage.blockers[0].code, 'ESCROW_COVERAGE_UNKNOWN');
assert.equal(unknownEscrowCoverage.components.debtMinimumsMonthly, 1500);
assert.equal(unknownEscrowCoverage.components.recurringBillsMonthly, 400,
  'unknown escrow coverage must not guess by dropping the bill');
assert.match(String(unknownEscrowCoverage.blockers[0].reason), /withheld rather than/);
const unknownRec = context.buildDebtPayoffMonthlyRecommendation_([
  Object.assign(usableDebt('Bank of America Loan - Lake Tahoe House', 200000, 4, 1500), {
    type: 'Loan',
    linkedProperty: 'Lake Tahoe House'
  })
], unknownEscrowCoverage, { asOfDate: asOf });
assert.equal(unknownRec.state, 'WITHHELD');
assert.equal(unknownRec.code, 'FACTS_MISSING');
assert.equal(unknownRec.monthlyExtra, null);

const paidOffOakleyMinnesota = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, escrowBase, {
  debts: [mtbEscrowDebt],
  bills: [
    {
      payee: 'Oakley House property tax', amount: 420, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax',
      linkedProperty: 'Oakley House'
    },
    {
      payee: 'Minnesota House homeowners insurance', amount: 185, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Insurance',
      linkedProperty: 'Minnesota House'
    }
  ]
}));
assert.equal(paidOffOakleyMinnesota.available, true,
  'paid-off Oakley and Minnesota tax/insurance must not withhold the estimate');
assert.equal(paidOffOakleyMinnesota.blockers.length, 0);
assert.equal(paidOffOakleyMinnesota.components.debtMinimumsMonthly, 2047.21,
  'full mortgage minimum is unchanged');
assert.equal(paidOffOakleyMinnesota.components.recurringBillsMonthly, 605,
  'Oakley and Minnesota bills stay in the supported surplus through the bill path');
assert.equal(paidOffOakleyMinnesota.escrowCoverage.countedOnce, false);
assert.equal(paidOffOakleyMinnesota.escrowCoverage.excludedAmount, 0);
assert.equal((paidOffOakleyMinnesota.escrowCoverage.excludedBills || []).length, 0);
assert.equal(paidOffOakleyMinnesota.recurringSurplusBeforeReserve,
  Number((5000 - 2047.21 - 605).toFixed(2)));

const nameHeuristicDoesNotLink = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, escrowBase, {
  debts: [{
    name: 'Bank of America Loan - Lake Tahoe House',
    type: 'Loan',
    linkedProperty: 'Lake Tahoe House',
    active: true,
    balance: 200000,
    minimumPayment: 1500,
    minimumPaymentKnown: true
  }],
  bills: [
    {
      payee: 'Lake Tahoe House property tax', amount: 400, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax'
    }
  ]
}));
assert.equal(nameHeuristicDoesNotLink.available, true,
  'a property-tax payee name must not be treated as a saved mortgage link');
assert.equal(nameHeuristicDoesNotLink.components.recurringBillsMonthly, 400);
assert.equal(nameHeuristicDoesNotLink.escrowCoverage.excludedAmount, 0);

const countedOnceWithPaidOffBills = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, escrowBase, {
  debts: [mtbEscrowDebt],
  bills: [
    {
      payee: 'St. Charles County Collector', amount: 500, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax',
      linkedProperty: 'MO 4 Plex'
    },
    {
      payee: 'State Farm homeowners', amount: 373.73, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Insurance',
      linkedProperty: 'MO 4 Plex'
    },
    {
      payee: 'Oakley House property tax', amount: 420, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax',
      linkedProperty: 'Oakley House'
    },
    {
      payee: 'Minnesota House homeowners insurance', amount: 185, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Insurance',
      linkedProperty: 'Minnesota House'
    },
    {
      payee: 'MO 4 Plex HOA', amount: 200, amountKnown: true,
      frequency: 'monthly', active: true, category: 'HOA'
    },
    {
      payee: 'Geico car insurance', amount: 100, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Insurance'
    }
  ]
}));
assert.equal(countedOnceWithPaidOffBills.available, true);
assert.equal(countedOnceWithPaidOffBills.components.debtMinimumsMonthly, 2047.21);
assert.equal(countedOnceWithPaidOffBills.components.recurringBillsMonthly, 905,
  'Oakley, Minnesota, HOA, and car insurance stay in bills; escrowed T&I is not added again');
assert.equal(countedOnceWithPaidOffBills.escrowCoverage.excludedAmount, 873.73);
assert.equal(countedOnceWithPaidOffBills.escrowCoverage.excludedBills.length, 2);
assert.equal(
  countedOnceWithPaidOffBills.components.recurringBillsMonthly +
    countedOnceWithPaidOffBills.escrowCoverage.excludedAmount,
  1778.73,
  'every bill is counted once: excluded escrowed T&I plus remaining bills');
assert.notEqual(countedOnceWithPaidOffBills.components.recurringBillsMonthly, 1778.73,
  'escrowed T&I must not also remain in the bill total');
assert.notEqual(countedOnceWithPaidOffBills.components.recurringBillsMonthly, 300,
  'paid-off Oakley and Minnesota bills must not be removed from the bill total');
assert.equal(countedOnceWithPaidOffBills.recurringSurplusBeforeReserve,
  Number((5000 - 2047.21 - 905).toFixed(2)));

const mortgagedUnknownStillWithholds = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, escrowBase, {
  debts: [{
    name: 'Bank of America Loan - Lake Tahoe House',
    type: 'Loan',
    linkedProperty: 'Lake Tahoe House',
    active: true,
    balance: 200000,
    minimumPayment: 1500,
    minimumPaymentKnown: true
  }],
  bills: [
    {
      payee: 'Oakley House property tax', amount: 420, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax',
      linkedProperty: 'Oakley House'
    },
    {
      payee: 'Placer County property tax', amount: 400, amountKnown: true,
      frequency: 'monthly', active: true, category: 'Tax',
      linkedProperty: 'Lake Tahoe House'
    }
  ]
}));
assert.equal(mortgagedUnknownStillWithholds.available, false);
assert.equal(mortgagedUnknownStillWithholds.blockers[0].code, 'ESCROW_COVERAGE_UNKNOWN');
assert.equal(mortgagedUnknownStillWithholds.components.recurringBillsMonthly, 820,
  'Oakley and the mortgaged-property bill both stay in the monthly expense total');
assert.equal(mortgagedUnknownStillWithholds.escrowCoverage.excludedAmount, 0,
  'unknown coverage must not remove either bill from expenses');
assert.match(String(mortgagedUnknownStillWithholds.blockers[0].reason), /Placer County property tax/);
assert.doesNotMatch(String(mortgagedUnknownStillWithholds.blockers[0].reason), /Oakley House property tax/);

assert.equal(mtbEscrowDebt.unverifiedTaxInsuranceAmount, 1485.20);
assert.notEqual(escrowOnce.escrowCoverage.excludedAmount, 1485.20);

const recDebts = [
  usableDebt('High APR Card', 3000, 24.99, 75),
  usableDebt('Low APR Card', 800, 8.99, 25)
];
const recSupported = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  debts: recDebts
}));
const monthlyRec = context.buildDebtPayoffMonthlyRecommendation_(recDebts, recSupported, { asOfDate: asOf });
assert.equal(recSupported.available, true);
assert.ok(recSupported.recurringSurplusBeforeReserve > 0);
assert.equal(recSupported.amount, 0);
assert.equal(recSupported.cashSafety.safe, false);
assert.equal(monthlyRec.state, 'WITHHELD');
assert.equal(monthlyRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(monthlyRec.monthlyExtra, 0);
assert.equal(monthlyRec.comparison, null);
assert.equal(monthlyRec.strategyKey, null);
assert.equal(monthlyRec.extraIsAffordable, null);
assert.equal(monthlyRec.persisted, false);
assert.equal(monthlyRec.bonusesIncluded, false);
assert.equal(monthlyRec.refreshesFromSavedFacts, true);
assert.equal(monthlyRec.protection.reserveProtects, false);

const zeroRec = context.buildDebtPayoffMonthlyRecommendation_(recDebts, deficit, { asOfDate: asOf });
assert.equal(zeroRec.state, 'WITHHELD');
assert.equal(zeroRec.code, 'NO_SURPLUS');
assert.equal(zeroRec.monthlyExtra, 0);
assert.equal(zeroRec.comparison, null);
assert.equal(zeroRec.strategyKey, null);
assert.equal(zeroRec.breakEven.state, 'DEFICIT');
assert.equal(zeroRec.breakEven.gapToBreakEven,
  context.round2_(Math.abs(deficit.recurringSurplusBeforeReserve)));
assert.equal(zeroRec.breakEven.income, deficit.components.recurringIncomeMonthly);
assert.equal(zeroRec.breakEven.commitmentsTotal, context.round2_(
  deficit.components.recurringBillsMonthly + deficit.components.debtMinimumsMonthly));
assert.equal(
  context.round2_(zeroRec.breakEven.income - zeroRec.breakEven.commitmentsTotal),
  deficit.recurringSurplusBeforeReserve
);
assert.equal(zeroRec.breakEven.canIdentifySafeReduction, false);
assert.equal(zeroRec.breakEven.noSafeLump, true);
assert.doesNotMatch(JSON.stringify(zeroRec.breakEven), /optional|adjustable|safe to reduce/i);
assert.match(String(zeroRec.reason), /by \$300\.00/);

assert.equal(monthlyRec.breakEven.state, 'BALANCED');
assert.equal(monthlyRec.breakEven.gapToBreakEven, 0);
assert.equal(monthlyRec.breakEven.income, recSupported.components.recurringIncomeMonthly);
assert.equal(monthlyRec.breakEven.canIdentifySafeReduction, false);

const missingRec = context.buildDebtPayoffMonthlyRecommendation_(recDebts, missingIncome, { asOfDate: asOf });
assert.equal(missingRec.state, 'WITHHELD');
assert.equal(missingRec.code, 'FACTS_MISSING');
assert.equal(missingRec.comparison, null);
assert.equal(missingRec.breakEven.state, 'FACTS_MISSING');
assert.equal(missingRec.breakEven.gapToBreakEven, null);
assert.equal(missingRec.breakEven.categories.length, 0);
assert.equal(missingRec.breakEven.canIdentifySafeReduction, false);

const typedMinDebts = [
  Object.assign(usableDebt('Visa', 2000, 22, 75), { type: 'Credit Card' }),
  Object.assign(usableDebt('Figure HELOC', 15000, 8, 120), { type: 'HELOC' }),
  Object.assign(usableDebt('Loan Depot - San Jose House', 400000, 2.25, 1800), { type: 'Loan' }),
  Object.assign(usableDebt('Mystery Account', 500, 19, 40), { type: '' }),
  Object.assign(usableDebt('Named HELOC as Loan', 8000, 7, 90), { type: 'Loan' })
];
const typedMinSupported = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: asOf,
  recurringIncomeSources: [confirmedIncome('Salary', 1200)],
  debts: typedMinDebts
}));
assert.equal(typedMinSupported.available, true);
assert.equal(typedMinSupported.deficit, true);
assert.equal(typedMinSupported.amount, 0);
assert.equal(typedMinSupported.components.debtMinimumsMonthly, 2125);
assert.equal(typedMinSupported.debtMinimumsByType.total, 2125);
assert.equal(typedMinSupported.debtMinimumsByType.reconciles, true);
assert.equal(typedMinSupported.debtMinimumsByType.unknownMinimums.length, 0);
const typedBuckets = {};
typedMinSupported.debtMinimumsByType.subtotals.forEach(function(row) {
  typedBuckets[row.key] = row;
});
assert.equal(typedBuckets.creditCards.amount, 75);
assert.equal(typedBuckets.heloc.amount, 120);
assert.equal(typedBuckets.loansMortgages.amount, 1890);
assert.equal(typedBuckets.otherUnknown.amount, 40);
assert.equal(
  context.round2_(
    typedBuckets.creditCards.amount + typedBuckets.heloc.amount +
    typedBuckets.loansMortgages.amount + typedBuckets.otherUnknown.amount
  ),
  typedMinSupported.components.debtMinimumsMonthly
);
assert.equal(context.debtPayoffClassifySavedDebtType_({ type: 'Loan', name: 'Chase HELOC' }),
  'loansMortgages');
assert.equal(context.debtPayoffClassifySavedDebtType_({ type: '', name: 'House Mortgage' }),
  'otherUnknown');
assert.equal(context.debtPayoffClassifySavedDebtType_({ type: 'HELOC', name: 'Card' }),
  'heloc');
assert.equal(context.debtPayoffClassifySavedDebtType_({ type: 'Credit Card' }), 'creditCards');
const typedMinRec = context.buildDebtPayoffMonthlyRecommendation_(
  typedMinDebts, typedMinSupported, { asOfDate: asOf });
assert.equal(typedMinRec.monthlyExtra, 0);
assert.equal(typedMinRec.breakEven.debtMinimumsByType.total, 2125);
assert.equal(typedMinRec.breakEven.doesNotProjectDecliningCardMinimum, true);
assert.equal(typedMinRec.breakEven.loanExtraDoesNotLowerScheduledPayment, true);
assert.equal(typedMinRec.breakEven.payingOffRequiresCash, true);
assert.equal(typedMinRec.oneTimeAllocation.amount, typedMinSupported.cashSafety.oneTimeAmount);

const minHeldConstant = context.simulateDebtPayoffSchedule_([
  Object.assign(usableDebt('Visa', 200, 24, 50), { type: 'Credit Card' }),
  Object.assign(usableDebt('Mortgage', 10000, 4, 400), { type: 'Loan' })
], 200, 'avalanche', { asOfDate: asOf, horizonMonths: 24 });
assert.ok(minHeldConstant.totalInterest > 0);
assert.doesNotMatch(JSON.stringify(minHeldConstant), /projectedMinimum|decliningMinimum/);

const reserveRec = context.buildDebtPayoffMonthlyRecommendation_(recDebts, reserveProtected, { asOfDate: asOf });
assert.equal(reserveRec.state, 'WITHHELD');
assert.equal(reserveRec.code, 'RESERVE_PROTECTS');
assert.equal(reserveRec.monthlyExtra, 0);
assert.equal(reserveRec.comparison, null);
assert.equal(reserveRec.protection.reserveProtects, true);

const futureBreachRec = context.buildDebtPayoffMonthlyRecommendation_(
  recDebts, futureReserveBreach, { asOfDate: cashSafetyAsOf });
assert.equal(futureBreachRec.state, 'WITHHELD');
assert.equal(futureBreachRec.code, 'FUTURE_RESERVE_BREACH');
assert.equal(futureBreachRec.monthlyExtra, 0);
assert.equal(futureBreachRec.comparison, null);
assert.equal(futureBreachRec.protection.futureReserveProtects, true);
assert.match(String(futureBreachRec.reason), /2026-12/);
assert.match(String(futureBreachRec.reason), /Insurance/);

const reducedRec = context.buildDebtPayoffMonthlyRecommendation_(
  recDebts, upcomingExpenseSafety, { asOfDate: cashSafetyAsOf });
assert.equal(reducedRec.state, 'WITHHELD');
assert.equal(reducedRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(reducedRec.monthlyExtra, 0);

const missingUpcomingRec = context.buildDebtPayoffMonthlyRecommendation_(
  recDebts, missingProjectionFacts, { asOfDate: cashSafetyAsOf });
assert.equal(missingUpcomingRec.state, 'WITHHELD');
assert.equal(missingUpcomingRec.code, 'FACTS_MISSING');
assert.match(String(missingUpcomingRec.reason), /Cash Flow → Upcoming/);
assert.equal(missingUpcomingRec.oneTimeAllocation.evaluated, false);
assert.equal(missingUpcomingRec.oneTimeAllocation.amount, null);
assert.equal(missingUpcomingRec.oneTimeAllocation.actionKey, 'NONE');
assert.match(String(missingUpcomingRec.oneTimeAllocation.why), /treated as \$0/);

const dedupRec = context.buildDebtPayoffMonthlyRecommendation_([
  usableDebt('Visa', 1200, 19.99, 200)
], doubleCount, { asOfDate: asOf });
assert.equal(dedupRec.state, 'WITHHELD');
assert.equal(dedupRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(dedupRec.monthlyExtra, 0);
assert.equal(dedupRec.protection.debtMinimumsMonthly, 200);
assert.equal(dedupRec.protection.recurringBillsMonthly, 1000);
assert.equal(dedupRec.protection.policyFloorMonthly, 2166.67);
assert.notEqual(dedupRec.protection.recurringBillsMonthly, 1700);

const incompleteRec = context.buildDebtPayoffMonthlyRecommendation_([
  usableDebt('Good Card', 500, 19.99, 25),
  {
    name: 'Blank APR Card',
    active: true,
    balance: 400,
    interestRate: 0,
    minimumPayment: 20,
    minimumPaymentKnown: true,
    interestRateKnown: false
  }
], recSupported, { asOfDate: asOf });
assert.equal(incompleteRec.state, 'WITHHELD');
assert.equal(incompleteRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(incompleteRec.comparison, null);
assert.equal(incompleteRec.nextDollar.state, 'WITHHELD');
assert.equal(incompleteRec.nextDollar.actionKey, 'KEEP_CASH');

assert.equal(monthlyRec.nextDollar.actionKey, 'KEEP_CASH');
assert.equal(monthlyRec.nextDollar.amount, 0);
assert.equal(monthlyRec.nextDollar.persisted, false);
assert.equal(monthlyRec.nextDollar.extraIsAffordable, null);
assert.equal(monthlyRec.nextDollar.alternatives.length, 0);

assert.equal(zeroRec.nextDollar.actionKey, 'KEEP_CASH');
assert.equal(zeroRec.nextDollar.amount, 0);
assert.match(String(zeroRec.nextDollar.why), /no extra|no surplus|recurring extra|monthly extra remains/i);
assert.equal(zeroRec.nextDollar.alternatives.length, 0);
assert.equal(zeroRec.nextDollar.oneTimeAllocationEvaluated, true);
assert.equal(zeroRec.oneTimeAllocation.evaluated, true);
assert.equal(zeroRec.oneTimeAllocation.amount, 0);
assert.equal(zeroRec.oneTimeAllocation.actionKey, 'NONE');
assert.equal(zeroRec.oneTimeAllocation.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.doesNotMatch(String(zeroRec.nextDollar.liquidity), /already use available cash/);

const noLumpSumRec = context.buildDebtPayoffMonthlyRecommendation_(
  recDebts, negativeSurplusCashAbove, { asOfDate: cashSafetyAsOf });
assert.equal(noLumpSumRec.state, 'WITHHELD');
assert.equal(noLumpSumRec.code, 'NO_SURPLUS');
assert.equal(noLumpSumRec.monthlyExtra, 0);
assert.equal(noLumpSumRec.nextDollar.alternatives.length, 0);
assert.equal(noLumpSumRec.nextDollar.oneTimeAllocationEvaluated, true);
assert.equal(noLumpSumRec.nextDollar.actionKey, 'KEEP_CASH');
assert.notEqual(noLumpSumRec.nextDollar.actionKey, 'PAY_LUMP');
assert.doesNotMatch(String(noLumpSumRec.reason), /lump-sum|PAY_LUMP|one-time extra payment is recommended/i);
assert.doesNotMatch(JSON.stringify(noLumpSumRec.nextDollar), /lump-sum|PAY_LUMP|one-time extra payment is recommended/i);
assert.ok(noLumpSumRec.keepLumpRecurringComparison,
  'a $0 monthly extra still compares keep cash, lump-sum from cash above reserve, and recurring extra as separate options');
assert.equal(noLumpSumRec.keepLumpRecurringComparison.recurringExtra.amount, 0);
assert.match(String(noLumpSumRec.reason), /no monthly extra remains|no surplus|exceed recurring income/i);
assert.doesNotMatch(String(noLumpSumRec.reason), /not recommended as a one-time/);
assert.equal(noLumpSumRec.nextDollar.liquidity, '');
assert.equal(noLumpSumRec.nextDollar.outcome, '');
assert.doesNotMatch(String(noLumpSumRec.nextDollar.liquidity), /already use available cash/);
assert.equal(noLumpSumRec.oneTimeAllocation.evaluated, true);
assert.equal(noLumpSumRec.oneTimeAllocation.state, 'EVALUATED');
assert.equal(
  noLumpSumRec.oneTimeAllocation.amount,
  negativeSurplusCashAbove.cashSafety.oneTimeAmount
);
assert.equal(noLumpSumRec.oneTimeAllocation.amount, 0);
assert.equal(noLumpSumRec.oneTimeAllocation.actionKey, 'NONE');
assert.equal(noLumpSumRec.oneTimeAllocation.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(noLumpSumRec.oneTimeAllocation.ranked, false);
assert.equal(noLumpSumRec.oneTimeAllocation.payHighApr, null);
assert.doesNotMatch(JSON.stringify(noLumpSumRec.oneTimeAllocation), /buildCapitalAllocationPlan_/);

const displayedHouseholdSupported = Object.assign({}, negativeSurplusCashAbove, {
  amount: 0,
  deficit: true,
  recurringSurplusBeforeReserve: -11233.45,
  usableCashAfterBuffers: 110139.19,
  requiredReserveAmount: 41252.04,
  cashSafety: displayedSafety.cashSafety
});
const displayedHouseholdRec = context.buildDebtPayoffMonthlyRecommendation_(
  recDebts, displayedHouseholdSupported, { asOfDate: cashSafetyAsOf });
assert.equal(displayedHouseholdRec.monthlyExtra, 0);
assert.equal(displayedHouseholdRec.oneTimeAllocation.amount, 0);
assert.equal(displayedHouseholdRec.oneTimeAllocation.code, 'BASELINE_RESERVE_BREACH');
assert.equal(displayedHouseholdRec.oneTimeAllocation.actionKey, 'NONE');
assert.equal(displayedHouseholdRec.oneTimeAllocation.baselineBreachMonthKey, '2027-04');
assert.equal(displayedHouseholdRec.oneTimeAllocation.threeMonthAmount, 35133.46);
assert.equal(displayedHouseholdRec.breakEven.state, 'DEFICIT');
assert.equal(displayedHouseholdRec.breakEven.gapToBreakEven, 11233.45);
assert.equal(displayedHouseholdRec.oneTimeAllocation.amount, 0);
assert.equal(displayedHouseholdRec.oneTimeAllocation.code, 'BASELINE_RESERVE_BREACH');
assert.equal(displayedHouseholdRec.breakEven.noSafeLump, true);
assert.equal(
  displayedHouseholdRec.breakEven.gapToBreakEven,
  context.round2_(Math.abs(displayedHouseholdSupported.recurringSurplusBeforeReserve))
);
assert.match(String(displayedHouseholdRec.oneTimeAllocation.why), /No lump payment is labeled safe/);
assert.match(String(displayedHouseholdRec.oneTimeAllocation.why),
  /as the monthly deficit of \$11,233\.45 continues/);
assert.doesNotMatch(String(displayedHouseholdRec.oneTimeAllocation.why),
  /required payments and the protected reserve is due/);
assert.doesNotMatch(String(displayedHouseholdRec.oneTimeAllocation.why), /still leaves cash at or above/);

const rankedOneTime = context.buildDebtPayoffMonthlyRecommendation_(
  recDebts, negativeSurplusCashAbove, {
    asOfDate: cashSafetyAsOf,
    savedAssumptions: {
      cashYieldKnown: true,
      cashYieldPct: 0.5,
      cashYieldStatus: 'SAVED_APY',
      cashYieldLocation: 'SYS - Financial Facts APY'
    }
  });
assert.equal(rankedOneTime.oneTimeAllocation.ranked, false);
assert.equal(rankedOneTime.oneTimeAllocation.actionKey, 'NONE');
assert.equal(rankedOneTime.oneTimeAllocation.amount, 0);
assert.equal(rankedOneTime.monthlyExtra, 0);

const keepCashOneTime = context.buildDebtPayoffMonthlyRecommendation_(
  recDebts, negativeSurplusCashAbove, {
    asOfDate: cashSafetyAsOf,
    savedAssumptions: {
      cashYieldKnown: true,
      cashYieldPct: 25,
      cashYieldStatus: 'SAVED_APY',
      cashYieldLocation: 'SYS - Financial Facts APY'
    }
  });
assert.equal(keepCashOneTime.oneTimeAllocation.ranked, false);
assert.equal(keepCashOneTime.oneTimeAllocation.actionKey, 'NONE');
assert.equal(keepCashOneTime.oneTimeAllocation.amount, 0);
assert.equal(keepCashOneTime.monthlyExtra, 0);

assert.equal(missingRec.nextDollar.actionKey, 'NONE');
assert.equal(missingRec.nextDollar.amount, null);
assert.match(String(missingRec.nextDollar.why), /income|proven|missing|\$0/i);
assert.equal(missingRec.oneTimeAllocation.evaluated, false);
assert.equal(missingRec.oneTimeAllocation.amount, null);

assert.equal(reserveRec.nextDollar.actionKey, 'KEEP_CASH');
assert.equal(reserveRec.nextDollar.amount, 0);
assert.match(String(reserveRec.nextDollar.why), /reserve/i);
assert.equal(reserveRec.nextDollar.alternatives.length, 0);
assert.equal(reserveRec.oneTimeAllocation.evaluated, true);
assert.equal(reserveRec.oneTimeAllocation.amount, 0);
assert.equal(reserveRec.oneTimeAllocation.actionKey, 'NONE');

const house = usableDebt('Loan Depot - San Jose House', 400000, 2.25, 1800);
house.type = 'Loan';
const mortgageSupported = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  debts: [house]
}));
const mortgageRec = context.buildDebtPayoffMonthlyRecommendation_([house], mortgageSupported, {
  asOfDate: asOf
});
assert.equal(mortgageRec.state, 'WITHHELD');
assert.equal(mortgageRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(mortgageRec.monthlyExtra, 0);
assert.equal(mortgageRec.nextDollar.actionKey, 'KEEP_CASH');
assert.equal(mortgageRec.nextDollar.alternatives.length, 0);

const heloc = usableDebt('Home Equity Line', 20000, 8.5, 200);
heloc.type = 'HELOC';
assert.equal(context.debtPayoffIsHeloc_(heloc), true);
assert.equal(context.debtPayoffIsMortgage_(heloc), false);
assert.equal(context.debtPayoffIsMortgage_(house), true);
const car = usableDebt('Honda Loan', 8000, 6.9, 250);
car.type = 'Loan';
assert.equal(context.debtPayoffIsMortgage_(car), false);

const investedRec = context.buildDebtPayoffMonthlyRecommendation_(recDebts, recSupported, {
  asOfDate: asOf,
  savedAssumptions: {
    cashYieldKnown: false,
    cashYieldStatus: 'CASH_YIELD_DATA_REQUIRED',
    expectedInvestmentReturnKnown: true,
    expectedInvestmentReturnPct: 8.5,
    expectedInvestmentReturnLocation: 'Planning → Retirement (Base Expected Annual Return %)'
  }
});
assert.equal(investedRec.state, 'WITHHELD');
assert.equal(investedRec.code, 'BANK_CASH_FORECAST_INCOMPLETE');
assert.equal(investedRec.nextDollar.actionKey, 'KEEP_CASH');
assert.equal(investedRec.nextDollar.alternatives.length, 0);
assert.notEqual(investedRec.nextDollar.actionKey, 'INVEST');
assert.doesNotMatch(JSON.stringify(investedRec.nextDollar), /"expectedInvestmentReturnPct":7\b/);

const targeted = context.simulateDebtPayoffSchedule_(
  [
    usableDebt('High APR Card', 400, 24, 20),
    Object.assign(usableDebt('Loan Depot - San Jose House', 400000, 2.25, 1800), { type: 'Loan' })
  ],
  50,
  'avalanche',
  {
    asOfDate: asOf,
    horizonMonths: 3,
    extraTargetNames: ['High APR Card']
  }
);
assert.equal(Array.from(targeted.extraPriorityOrder).join('|'), 'High APR Card');
assert.equal(targeted.extraPriorityOrder.indexOf('Loan Depot - San Jose House'), -1);

const blankReturn = context.readDebtPayoffSavedPlanningAssumptions_({
  getSheetByName: function() {
    return {
      getLastRow: function() { return 2; },
      getDataRange: function() {
        return {
          getValues: function() {
            return [['Selected Scenario', 'Base'], ['Expected Annual Return %', '', '']];
          },
          getDisplayValues: function() {
            return [['Selected Scenario', 'Base'], ['Expected Annual Return %', '', '']];
          }
        };
      }
    };
  }
});
assert.equal(blankReturn.expectedInvestmentReturnKnown, false);
assert.equal(blankReturn.expectedInvestmentReturnPct, null);
assert.equal(blankReturn.cashYieldStatus, 'CASH_YIELD_DATA_REQUIRED');

const savedReturn = context.readDebtPayoffSavedPlanningAssumptions_({
  getSheetByName: function() {
    return {
      getLastRow: function() { return 2; },
      getDataRange: function() {
        return {
          getValues: function() {
            return [
              ['Selected Scenario', 'Base', '', ''],
              ['Expected Annual Return %', '', 8.5, '']
            ];
          },
          getDisplayValues: function() {
            return [
              ['Selected Scenario', 'Base', '', ''],
              ['Expected Annual Return %', '', '8.50%', '']
            ];
          }
        };
      }
    };
  }
});
assert.equal(savedReturn.expectedInvestmentReturnKnown, true);
assert.equal(savedReturn.expectedInvestmentReturnPct, 8.5);
assert.equal(savedReturn.expectedInvestmentReturnSource, 'CONFIGURED_FACT');

const oneTimeIncome = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  recurringIncomeSources: [{
    rawPayee: 'Freelance Project',
    name: 'Freelance Project',
    recurringConfirmed: false,
    expectedAmount: 4000,
    frequency: 'monthly'
  }]
}));
assert.equal(oneTimeIncome.available, false);
assert.equal(oneTimeIncome.amount, null);
assert.equal(oneTimeIncome.blockers.some(function(row) {
  return row.code === 'INCOME_CADENCE_UNCONFIRMED';
}), true);

const irregularIncome = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  recurringIncomeSources: [{
    rawPayee: 'Salary',
    name: 'Salary',
    recurringConfirmed: true,
    cadenceKnown: true,
    frequency: 'monthly',
    expectedAmount: 4000,
    inferredFromPositiveMonths: true,
    dropsZeroMonths: true
  }]
}));
assert.equal(irregularIncome.available, false);
assert.equal(irregularIncome.amount, null);
assert.equal(irregularIncome.blockers.some(function(row) {
  return row.code === 'INCOME_CADENCE_UNCONFIRMED';
}), true);

const hiddenRsu = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  recurringIncomeSources: [{
    name: 'Cisco Salary',
    rawPayees: ['Cisco Pay 1', 'Cisco Pay 3 (RSU)'],
    recurringConfirmed: true,
    cadenceKnown: true,
    frequency: 'monthly',
    expectedAmount: 4000
  }]
}));
assert.equal(hiddenRsu.available, false);
assert.equal(hiddenRsu.amount, null);
assert.equal(hiddenRsu.blockers.some(function(row) {
  return row.code === 'INCOME_EXCLUDED_IDENTITY_MIXED';
}), true);
assert.equal(context.debtPayoffRawIncomeIsExcluded_('Cisco Pay 3 (RSU)'), true);
assert.equal(context.debtPayoffRawIncomeIsExcluded_('Cisco Pay 1'), false);

const missingFloorHelpers = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  investmentsUnavailable: true
}));
assert.equal(missingFloorHelpers.available, false);
assert.equal(missingFloorHelpers.amount, null);
assert.equal(missingFloorHelpers.blockers.some(function(row) {
  return row.code === 'INVESTMENTS_UNAVAILABLE';
}), true);

const missingVaries = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  billsUnavailable: true,
  billsUnavailableReason: 'INPUT - Bills is missing the Varies column, so variable bills were not treated as fixed.'
}));
assert.equal(missingVaries.available, false);
assert.equal(missingVaries.amount, null);
assert.equal(missingVaries.blockers.some(function(row) {
  return row.code === 'BILLS_UNAVAILABLE';
}), true);

const asOfJan2026 = new Date(2026, 0, 14);
const asOfFeb2026 = new Date(2026, 1, 14);
const asOfOct2026 = new Date(2026, 9, 14);
const janKeys = context.debtPayoffYtdCompletedMonthKeys_(asOfJan2026);
const febKeys = context.debtPayoffYtdCompletedMonthKeys_(asOfFeb2026);
const windowKeys = context.debtPayoffYtdCompletedMonthKeys_(asOfOct2026);
assert.equal(janKeys.length, 0);
assert.deepEqual(Array.from(febKeys), ['2026-01']);
assert.equal(windowKeys[0], '2026-01');
assert.equal(windowKeys[1], '2026-02');
assert.equal(windowKeys[8], '2026-09');
assert.equal(windowKeys.length, 9);
assert.equal(windowKeys.indexOf('2026-10') === -1, true);
assert.equal(windowKeys.indexOf('2025-12') === -1, true);

function buildCashFlowYear(year, rows) {
  const yy = String(year).slice(-2);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const headers = ['Type', 'Payee'].concat(months.map(function(name) {
    return name + '-' + yy;
  }));
  const display = [headers];
  const values = [headers.slice()];
  (rows || []).forEach(function(row) {
    const d = [row.type || 'Expense', row.payee];
    const v = [row.type || 'Expense', row.payee];
    for (let m = 1; m <= 12; m++) {
      const key = year + '-' + (m < 10 ? '0' + m : String(m));
      if (!Object.prototype.hasOwnProperty.call(row.amounts || {}, key) ||
          row.amounts[key] === '' || row.amounts[key] == null) {
        d.push('');
        v.push('');
        continue;
      }
      const amt = row.amounts[key];
      d.push(amt === 0 ? '0.00' : String(amt));
      v.push(amt);
    }
    display.push(d);
    values.push(v);
  });
  return { display: display, values: values };
}

function sheetsYtd(payee, fillFn, extraRows, keys) {
  const useKeys = keys || windowKeys;
  const amounts = { '2026-10': -5000, '2026-12': -5000 };
  useKeys.forEach(function(key) {
    amounts[key] = fillFn(key);
  });
  return {
    2026: buildCashFlowYear(2026, [{
      payee: payee,
      amounts: amounts
    }].concat(extraRows || []))
  };
}

function variableBill(payee, history, extra) {
  return Object.assign({
    payee: payee,
    amount: 999,
    amountKnown: true,
    frequency: 'monthly',
    active: true,
    varies: 'Yes',
    variableHistory: history
  }, extra || {});
}

const monthlyFill = function() { return -50; };
const monthlyHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Utilities', windowKeys, sheetsYtd('Utilities', monthlyFill), []);
assert.equal(monthlyHistory.ok, true);
assert.equal(monthlyHistory.ytdTotal, 450);
assert.equal(monthlyHistory.completedMonthCount, 9);
assert.equal(monthlyHistory.monthlyEquivalent, 50);
assert.equal(monthlyHistory.label, 'YTD running average');
assert.notEqual(monthlyHistory.ytdTotal, 50 * 11,
  'the current incomplete month and later months must be excluded');

const janHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Utilities', janKeys, sheetsYtd('Utilities', monthlyFill, [], janKeys), []);
assert.equal(janHistory.ok, false);
assert.equal(janHistory.code, 'VARIABLE_BILL_HISTORY_INCOMPLETE');
assert.match(String(janHistory.reason), /no completed Cash Flow month yet this year/);

const febHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Utilities', febKeys, sheetsYtd('Utilities', function() { return -80; }, [], febKeys), []);
assert.equal(febHistory.ok, true);
assert.equal(febHistory.ytdTotal, 80);
assert.equal(febHistory.completedMonthCount, 1);
assert.equal(febHistory.monthlyEquivalent, 80);
assert.equal(febHistory.periodStart, '2026-01');
assert.equal(febHistory.periodEnd, '2026-01');
assert.notEqual(febHistory.ytdTotal, 80 + 5000);

const seasonalFill = function(key) { return key === '2026-03' ? -1200 : 0; };
const seasonalHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Insurance', windowKeys, sheetsYtd('Insurance', seasonalFill), []);
assert.equal(seasonalHistory.ok, true);
assert.equal(seasonalHistory.ytdTotal, 1200);
assert.equal(seasonalHistory.completedMonthCount, 9);
assert.equal(seasonalHistory.monthlyEquivalent, 133.33);
assert.equal(seasonalHistory.explicitZeroMonthCount, 8);
assert.equal(seasonalHistory.label, 'YTD running average');
assert.notEqual(seasonalHistory.monthlyEquivalent, 100);

const blankInWindow = context.estimateDebtPayoffVariableBillHistory_(
  'Insurance', windowKeys, sheetsYtd('Insurance', function(key) {
    return key === '2026-09' ? '' : -50;
  }), []);
assert.equal(blankInWindow.ok, false);
assert.equal(blankInWindow.code, 'VARIABLE_BILL_HISTORY_INCOMPLETE');
assert.match(String(blankInWindow.reason), /blank or missing Cash Flow amount in 2026-09/i);
assert.match(String(blankInWindow.reason), /not treated as \$0 or omitted from the YTD denominator/);

const allBlankHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Insurance', windowKeys, sheetsYtd('Insurance', function() { return ''; }), []);
assert.equal(allBlankHistory.ok, false);
assert.equal(allBlankHistory.code, 'VARIABLE_BILL_HISTORY_INCOMPLETE');

const missingYearHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Insurance', windowKeys, {}, ['2026']);
assert.equal(missingYearHistory.ok, false);
assert.equal(missingYearHistory.code, 'VARIABLE_BILL_HISTORY_INCOMPLETE');
assert.match(String(missingYearHistory.reason), /Cash Flow 2026 is missing/);

const noMatchHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Insurance', windowKeys, sheetsYtd('Water', monthlyFill), []);
assert.equal(noMatchHistory.ok, false);
assert.equal(noMatchHistory.code, 'VARIABLE_BILL_MATCH_MISSING');

const ambiguousSheets = sheetsYtd('PG&E', monthlyFill, [
  { payee: 'PG&E', amounts: { '2026-01': -80 } }
]);
const ambiguousHistory = context.estimateDebtPayoffVariableBillHistory_(
  'PG&E', windowKeys, ambiguousSheets, []);
assert.equal(ambiguousHistory.ok, false);
assert.equal(ambiguousHistory.code, 'VARIABLE_BILL_MATCH_AMBIGUOUS');

const oneTimeSheets = sheetsYtd('Insurance', seasonalFill, [
  { payee: 'Graduation Gift', amounts: { '2026-06': -400 } }
]);
const ignoresOneTime = context.estimateDebtPayoffVariableBillHistory_(
  'Insurance', windowKeys, oneTimeSheets, []);
assert.equal(ignoresOneTime.ytdTotal, 1200);
assert.notEqual(ignoresOneTime.ytdTotal, 1600);

const creditFill = function(key) { return key === '2026-06' ? 20 : -50; };
const creditHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Utilities', windowKeys, sheetsYtd('Utilities', creditFill), []);
assert.equal(creditHistory.ok, true);
assert.equal(creditHistory.ytdTotal, 380);
assert.notEqual(creditHistory.ytdTotal, 420,
  'a documented Expense credit must be netted, not converted with an absolute value');

const netCreditHistory = context.estimateDebtPayoffVariableBillHistory_(
  'Utilities', windowKeys, sheetsYtd('Utilities', function() { return 20; }), []);
assert.equal(netCreditHistory.ok, false);
assert.equal(netCreditHistory.code, 'VARIABLE_BILL_SIGN_AMBIGUOUS');
assert.match(String(netCreditHistory.reason), /not converted with an absolute value/);

const variableSurplus = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [
    baseSupported.bills[0],
    variableBill('Insurance', seasonalHistory)
  ]
}));
assert.equal(variableSurplus.available, true);
assert.equal(variableSurplus.extraIsAffordable, null);
assert.equal(variableSurplus.components.variableBillsMonthly, 133.33);
assert.equal(variableSurplus.components.recurringBillsMonthly, 1000);
assert.equal(variableSurplus.amount, 0);
assert.equal(variableSurplus.cashSafety.safe, false);
assert.equal(variableSurplus.recurringSurplusBeforeReserve, 2366.67);
assert.notEqual(variableSurplus.components.variableBillsMonthly, 999);
assert.equal(variableSurplus.variableBillEstimates.length, 1);
assert.equal(variableSurplus.variableBillEstimates[0].payee, 'Insurance');
assert.equal(variableSurplus.variableBillEstimates[0].ytdTotal, 1200);
assert.equal(variableSurplus.variableBillEstimates[0].completedMonthCount, 9);
assert.equal(variableSurplus.variableBillEstimates[0].monthlyEquivalent, 133.33);
assert.equal(variableSurplus.variableBillEstimates[0].label, 'YTD running average');
assert.match(String(variableSurplus.assumptions.join(' ')), /YTD running average/);
assert.match(String(variableSurplus.variableBillMethod), /annual or seasonal costs can make it swing/i);
assert.match(String(variableSurplus.variableBillMethod), /January ÷ 1/);

const withheldHistory = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [
    baseSupported.bills[0],
    variableBill('Insurance', blankInWindow)
  ]
}));
assert.equal(withheldHistory.available, false);
assert.equal(withheldHistory.amount, null);
assert.equal(withheldHistory.extraIsAffordable, null);
assert.equal(withheldHistory.blockers.some(function(row) {
  return row.code === 'VARIABLE_BILL_HISTORY_INCOMPLETE' && /Insurance/.test(row.reason);
}), true);

const withheldAmbiguous = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [baseSupported.bills[0], variableBill('PG&E', ambiguousHistory)]
}));
assert.equal(withheldAmbiguous.available, false);
assert.equal(withheldAmbiguous.blockers[0].code, 'VARIABLE_BILL_MATCH_AMBIGUOUS');

const debtNamedVaries = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [
    baseSupported.bills[0],
    variableBill('Card', monthlyHistory)
  ]
}));
assert.equal(debtNamedVaries.available, true);
assert.equal(debtNamedVaries.components.variableBillsMonthly, 0);
assert.equal(debtNamedVaries.components.debtMinimumsMonthly, 500);
assert.equal(debtNamedVaries.amount, 0);
assert.equal(debtNamedVaries.cashSafety.safe, false);

const floorNamedVaries = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  bills: [
    baseSupported.bills[0],
    variableBill('Samer Robinhood', monthlyHistory, {
      isInvestmentContribution: true,
      matchedInvestmentAccount: 'Samer Robinhood'
    })
  ],
  policyFloors: [{ accountName: 'Samer Robinhood', weeklyAmount: 500 }]
}));
assert.equal(floorNamedVaries.available, true);
assert.equal(floorNamedVaries.components.variableBillsMonthly, 0);
assert.equal(floorNamedVaries.components.policyFloorMonthly, 2166.67);
assert.notEqual(floorNamedVaries.components.variableBillsMonthly, 50);

const negativeSpend = context.debtPayoffParseKnownCashFlowSpend_(-80, '($80.00)');
assert.equal(negativeSpend.known, true);
assert.equal(negativeSpend.signed, -80);
assert.equal(negativeSpend.cost, 80);
const creditSpend = context.debtPayoffParseKnownCashFlowSpend_(20, '$20.00');
assert.equal(creditSpend.known, true);
assert.equal(creditSpend.signed, 20);
assert.equal(creditSpend.cost, -20);
const explicitZeroSpend = context.debtPayoffParseKnownCashFlowSpend_(0, '0.00');
assert.equal(explicitZeroSpend.known, true);
assert.equal(explicitZeroSpend.cost, 0);
const blankCell = context.debtPayoffParseKnownCashFlowSpend_('', '');
assert.equal(blankCell.known, false);

const missingCadenceHeaders = context.debtPayoffParseConfirmedCashFlowIncome_([
  ['Type', 'Payee', 'Active', 'Jan-26'],
  ['Income', 'Salary', 'Yes', '4000']
]);
assert.equal(missingCadenceHeaders.cadenceUnconfirmed, true);
assert.match(String(missingCadenceHeaders.reason), /Recurring, Frequency, and Expected Amount/);
assert.equal(missingCadenceHeaders.sources.length, 0);
assert.equal(missingCadenceHeaders.incompleteRows.length, 1);
assert.equal(missingCadenceHeaders.incompleteRows[0].payee, 'Salary');
assert.equal(missingCadenceHeaders.incompleteRows[0].sheetRow, 2);

const confirmedCashFlow = context.debtPayoffParseConfirmedCashFlowIncome_([
  ['Type', 'Payee', 'Active', 'Recurring', 'Frequency', 'Expected Amount'],
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', '4000'],
  ['Income', 'Cisco Pay 3 (RSU)', 'Yes', 'Yes', 'Monthly', '2000'],
  ['Income', 'One-time bonus', 'Yes', 'Yes', 'Monthly', '800']
], [
  ['Type', 'Payee', 'Active', 'Recurring', 'Frequency', 'Expected Amount'],
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', 4000],
  ['Income', 'Cisco Pay 3 (RSU)', 'Yes', 'Yes', 'Monthly', 2000],
  ['Income', 'One-time bonus', 'Yes', 'Yes', 'Monthly', 800]
]);
assert.equal(confirmedCashFlow.cadenceUnconfirmed, false);
assert.equal(confirmedCashFlow.sources.length, 1);
assert.equal(confirmedCashFlow.sources[0].rawPayee, 'Salary');

const canonicalReserve = context.debtPayoffReserveFromCanonicalForecast_({
  requiredReserveAmount: 4200,
  futureUpcomingAmount: 600,
  propertyContingencyAmount: 200,
  futureBillsAmount: 2500,
  futureDebtMinimumsAmount: 900
});
assert.equal(canonicalReserve.ok, true);
assert.equal(canonicalReserve.amount, 4200);
assert.equal(canonicalReserve.breakdown.futureUpcomingAmount, 600);
assert.equal(canonicalReserve.breakdown.propertyContingencyAmount, 200);
assert.notEqual(canonicalReserve.amount, (1000 + 500) * 3);

const billsOnlyProxy = context.debtPayoffReserveFromCanonicalForecast_({
  requiredReserveAmount: 4500,
  futureBillsAmount: 3000,
  futureDebtMinimumsAmount: 1500
});
assert.equal(billsOnlyProxy.ok, false);
assert.match(String(billsOnlyProxy.reason), /upcoming expenses or property contingency/);

const missingReserve = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  reserveKnown: false,
  requiredReserveAmount: null,
  reserveUnavailableReason: 'This Week’s canonical reserve, including upcoming expenses and property contingency, could not be proven.'
}));
assert.equal(missingReserve.available, false);
assert.equal(missingReserve.amount, null);
assert.equal(missingReserve.blockers.some(function(row) {
  return row.code === 'RESERVE_UNAVAILABLE';
}), true);

const upcomingReader = context.readDebtPayoffUpcomingObligations_({
  getSheetByName: function(name) {
    if (name !== 'INPUT - Upcoming Expenses') return null;
    return {
      getDataRange: function() {
        return {
          getDisplayValues: function() {
            return [
              ['ID', 'Status', 'Expense Name', 'Category', 'Payee', 'Due Date', 'Amount',
                'Account / Source', 'Auto Add To Cash Flow', 'Added To Cash Flow', 'Notes'],
              ['u1', 'Planned', 'Blank amount bill', '', '', '2026-11-20', '', '', 'No', 'No', ''],
              ['u2', 'Paid', 'Already paid', '', '', '2026-11-05', '900', '', 'No', 'No', '']
            ];
          },
          getValues: function() {
            return [
              ['ID', 'Status', 'Expense Name', 'Category', 'Payee', 'Due Date', 'Amount',
                'Account / Source', 'Auto Add To Cash Flow', 'Added To Cash Flow', 'Notes'],
              ['u1', 'Planned', 'Blank amount bill', '', '', '2026-11-20', '', '', 'No', 'No', ''],
              ['u2', 'Paid', 'Already paid', '', '', '2026-11-05', 900, '', 'No', 'No', '']
            ];
          }
        };
      }
    };
  }
});
assert.equal(upcomingReader.ok, true);
assert.equal(upcomingReader.rows.length, 1);
assert.equal(upcomingReader.rows[0].name, 'Blank amount bill');
assert.equal(upcomingReader.rows[0].amountKnown, false);
assert.equal(upcomingReader.rows[0].dueDateKnown, true);

const incomeReader = sliceFunction(projection, 'readDebtPayoffSupportedMonthlyExtraIncome_');
assert.doesNotMatch(incomeReader, /ensureCashFlowIncomeForecastSchema_|setValue\(|insertColumn/);
assert.match(incomeReader, /Read-only\. Never self-heal schema here/);
assert.match(cashflowSetup,
  /concat\(\['Total'\]\)\s*\.concat\(CASH_FLOW_INCOME_FORECAST_HEADERS_\)/);
assert.match(cashflowSetup, /function ensureCashFlowIncomeForecastSchema_/);
assert.match(cashflowSetup, /function cashFlowIncomeForecastHeadersToAppend_/);
assert.doesNotMatch(cashflowSetup, /CASH_FLOW_REQUIRED_HEADERS_ = \[[^\]]*Recurring/);
assert.doesNotMatch(sliceFunction(incomeSources, 'addIncomeSourceFromDashboard'), /ensureCashFlowIncomeForecastSchema_/);
assert.doesNotMatch(sliceFunction(incomeSources, 'updateIncomeForecastFieldsFromDashboard'), /ensureCashFlowIncomeForecastSchema_/);
assert.match(incomeSources, /function addIncomeForecastColumnsFromDashboard/);
assert.doesNotMatch(sliceFunction(incomeSources, 'addIncomeForecastColumnsFromDashboard'),
  /insertCashFlowRow_|getMonthColumnByDate_|setCashFlowMoneyCellPreserveRowFormat_/);
assert.match(body, /id="income_forecast_schema_btn"/);
assert.match(body, /id="income_forecast_format_btn"/);
assert.match(incomeClient, /addIncomeForecastColumnsFromDashboard/);
assert.match(incomeClient, /function confirmAddIncomeForecastColumns_/);
assert.match(incomeClient, /function confirmFormatIncomeForecastColumns_/);
assert.match(incomeClient, /formatIncomeForecastColumnsFromDashboard/);
assert.match(incomeClient, /schema\.present === true && schema\.needsFormat !== true[\s\S]*?wrap\.style\.display = 'none'/);
assert.match(incomeClient, /schema\.present === true[\s\S]*?formatBtn\.style\.display = ''/);
assert.match(cashflowSetup, /function formatCashFlowIncomeForecastColumns_/);
assert.match(incomeSources, /function formatIncomeForecastColumnsFromDashboard/);
assert.doesNotMatch(sliceFunction(incomeSources, 'formatIncomeForecastColumnsFromDashboard'),
  /ensureCashFlowIncomeForecastSchema_|insertColumn|insertCashFlowRow_|setValue\(/);
assert.doesNotMatch(sliceFunction(cashflowSetup, 'formatCashFlowIncomeForecastColumns_'),
  /setValue\(|insertColumn|applyCashFlowSheetStyling_/);
assert.match(help, /separate Format action/);
assert.match(incomeSources, /headerMap\.recurringCol > 0 && recurring[\s\S]*?headerMap\.frequencyCol > 0 && frequency[\s\S]*?headerMap\.expectedAmountCol > 0 && expected\.known/);
assert.match(incomeSources, /function parseIncomeRecurringStatusFromDashboard_/);
assert.doesNotMatch(sliceFunction(incomeSources, 'parseIncomeRecurringStatusFromDashboard_'), /normalizeYesNo_/);
assert.doesNotMatch(sliceFunction(incomeSources, 'getIncomeSourcesForManagementFromDashboard'), /frequency: 'Monthly'/);
assert.match(body, /id="income_add_recurring"[\s\S]*?id="income_add_frequency"[\s\S]*?id="income_add_expected"/);
assert.match(body, /<option value="" selected>Unknown<\/option>[\s\S]*?<option value="Yes">Yes<\/option>[\s\S]*?<option value="No">No<\/option>/);
assert.match(incomeClient, /recurring: recurring[\s\S]*?frequency: frequency[\s\S]*?expectedAmount: expectedAmount/);
assert.match(incomeClient, /Expected amount is required when Recurring is Yes/);
assert.match(help, /Recurring \(Yes \/ No \/ unknown\), Frequency, and Expected amount/);
assert.doesNotMatch(body, /id="income_add_expected_month"|id="income_expected_month_schema_wrap"/);
assert.match(incomeClient, /updateCiscoBonusForecastFieldsFromDashboard/);
assert.match(incomeClient, /splitCiscoBonusIncomeRowsFromDashboard/);
assert.match(incomeClient, /Split into Cisco Mid Year Bonus and Cisco End Year Bonus/);
assert.match(incomeClient, /first bonus payment of the year/);
assert.match(incomeClient, /confirmProposal: true/);
assert.doesNotMatch(incomeClient, /February history can be assigned/);
assert.match(incomeClient, /kind === 'cisco_annual_bonus'/);
assert.match(sliceFunction(incomeClient, 'renderCiscoBonusOverview_'),
  /Annual income[\s\S]*?income-overview-table[\s\S]*?Expected Amount per year/);
assert.doesNotMatch(sliceFunction(incomeClient, 'renderCiscoBonusOverview_'),
  /income-bonus-review|Stop tracking|recurring monthly income/);
assert.match(sliceFunction(incomeClient, 'renderScheduledBonusSources_'),
  /Stop tracking[\s\S]*?income-manage-table/);
assert.match(sliceFunction(incomeClient, 'renderScheduledBonusSources_'),
  /split\.alreadySplit !== true/);
assert.doesNotMatch(incomeClient, /income-bonus-review/);
assert.doesNotMatch(incomeClient, /addCiscoBonusIncomeEntryFromDashboard|openCiscoBonusAddForm_/);
assert.doesNotMatch(sliceFunction(incomeClient, 'openCiscoBonusEditForm_'), /avgNonZero|src\.amount\b|februaryAmount|expectedMonth/);
assert.match(incomeSources, /function updateCiscoBonusForecastFieldsFromDashboard/);
assert.match(incomeSources, /function splitCiscoBonusIncomeRowsFromDashboard/);
assert.doesNotMatch(sliceFunction(incomeSources, 'updateCiscoBonusForecastFieldsFromDashboard'),
  /getMonthColumnByDate_|setCashFlowMoneyCellPreserveRowFormat_|expectedMonth/);
assert.match(incomeSources, /Cisco Mid Year Bonus and Cisco End Year Bonus are edited as their own annual income rows/);
assert.match(help, /Cisco Mid Year Bonus and Cisco End Year Bonus/);
assert.match(help, /not used for the 90-day cash reserve/);
assert.match(debtOverview, /not cash available each month/);
assert.match(debtOverview, /not used for the 90-day cash reserve/);
assert.doesNotMatch(client, /function renderDebtPayoffDatedBonusScenarioHtml_/);
assert.doesNotMatch(sliceFunction(projection, 'compareDebtPayoffStrategies_'),
  /datedBonusScenario|February Bonus Amount|Expected Month/);
assert.doesNotMatch(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /datedBonusScenario|February Bonus Amount|Expected Month/);
assert.match(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /d\.balance \+ interest[\s\S]*contractualPrincipalPayment[\s\S]*bonusByMonth\[m\]/,
  'bonus cash must apply after interest and contractual principal payments');
assert.match(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /applyDebtPayoffScenarioLeftover_\(\s*remaining, bonusAmount, allocStrategy, null, targetOrder\)/);
assert.match(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /applyDebtPayoffScenarioLeftover_\(\s*remaining, rolledBudget, allocStrategy, extraTargetNames, targetOrder\)/);
assert.match(help, /avalanche applies monthly extra and bonus payments highest APR first/);
assert.match(help, /snowball applies both smallest balance first/);
assert.doesNotMatch(sliceFunction(projection, 'resolveDebtPayoffScenarioBonusEvents_'),
  /setValue\(|appendRow\(|PropertiesService|parseMonthHeader_/);
assert.doesNotMatch(sliceFunction(projection, 'getDebtPayoffStrategyComparison'),
  /setValue\(|appendRow\(|PropertiesService|applySuppliedNovember5BalanceAsOfSnapshot_/);
assert.match(projection, /appliedToComparison: false/);
assert.match(projection, /countedInRecurringIncomeMonthly: false/);
assert.match(projection, /countedInReserve: false/);
assert.doesNotMatch(cashflowSetup, /CASH_FLOW_EXPECTED_MONTH_HEADERS_|Expected Month/);
assert.doesNotMatch(cashflowSetup, /concat\(CASH_FLOW_CISCO_BONUS_HEADERS_\)/);

assert.equal(context.parseIncomeRecurringStatusFromDashboard_(''), '');
assert.equal(context.parseIncomeRecurringStatusFromDashboard_('Yes'), 'Yes');
assert.equal(context.parseIncomeRecurringStatusFromDashboard_('No'), 'No');
assert.equal(context.parseIncomeExpectedAmountFromDashboard_('').known, false);
assert.equal(context.parseIncomeExpectedAmountFromDashboard_(0).known, true);
assert.equal(context.parseIncomeExpectedAmountFromDashboard_(0).value, 0);
assert.equal(context.parseIncomeExpectedAmountFromDashboard_('0').value, 0);

const freqHeaders = ['Type', 'Payee', 'Active', 'Recurring', 'Frequency', 'Expected Amount'];
function parseIncomeRows(rows, valueRows) {
  const display = [freqHeaders].concat(rows);
  const values = [freqHeaders].concat(valueRows || rows.map(function(row) {
    return row.slice(0, 5).concat([row[5] === '' || row[5] == null ? '' : Number(row[5])]);
  }));
  return context.debtPayoffParseConfirmedCashFlowIncome_(display, values);
}

const blankRecurring = parseIncomeRows([
  ['Income', 'Salary', 'Yes', '', 'Monthly', '4000']
], [
  ['Income', 'Salary', 'Yes', '', 'Monthly', 4000]
]);
assert.equal(blankRecurring.cadenceUnconfirmed, true);
assert.match(String(blankRecurring.reason), /Salary \(Cash Flow row 2\) needs Recurring/);
assert.equal(blankRecurring.sources.length, 0);
assert.equal(blankRecurring.incompleteRows.length, 1);
assert.equal(blankRecurring.incompleteRows[0].payee, 'Salary');
assert.equal(blankRecurring.incompleteRows[0].sheetRow, 2);
assert.deepEqual(Array.from(blankRecurring.incompleteRows[0].missing), ['Recurring']);

const recurringNo = parseIncomeRows([
  ['Income', 'Side gig', 'Yes', 'No', 'Monthly', '4000']
], [
  ['Income', 'Side gig', 'Yes', 'No', 'Monthly', 4000]
]);
assert.equal(recurringNo.cadenceUnconfirmed, false);
assert.equal(recurringNo.sources.length, 0);

const recurringYes = parseIncomeRows([
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', '4000']
], [
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', 4000]
]);
assert.equal(recurringYes.cadenceUnconfirmed, false);
assert.equal(recurringYes.sources.length, 1);
assert.equal(recurringYes.sources[0].recurringConfirmed, true);
assert.equal(recurringYes.sources[0].expectedAmount, 4000);

const supportedFreq = {
  Weekly: 'weekly',
  Biweekly: 'biweekly',
  Monthly: 'monthly',
  'Semi-monthly / twice monthly': 'semi_monthly',
  'Every two months': 'bimonthly',
  Bimonthly: 'bimonthly',
  Quarterly: 'quarterly',
  'Semi-annually': 'semi_annually',
  Yearly: 'yearly'
};
const expectedMonthlyFrom100 = {
  weekly: 433.33,
  biweekly: 216.67,
  monthly: 100,
  semi_monthly: 200,
  bimonthly: 50,
  quarterly: 33.33,
  semi_annually: 16.67,
  yearly: 8.33
};
Object.keys(supportedFreq).forEach(function(label) {
  const key = supportedFreq[label];
  const parsed = parseIncomeRows([
    ['Income', 'Salary', 'Yes', 'Yes', label, '100']
  ], [
    ['Income', 'Salary', 'Yes', 'Yes', label, 100]
  ]);
  assert.equal(parsed.sources[0].frequency, key, label + ' must normalize');
  assert.equal(
    context.debtPayoffScenarioScheduledToMonthly_(100, key),
    expectedMonthlyFrom100[key],
    label + ' must convert by payment frequency, not sparse history'
  );
});

const explicitZero = parseIncomeRows([
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', '0']
], [
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', 0]
]);
assert.equal(explicitZero.sources[0].amountKnown, true);
assert.equal(explicitZero.sources[0].expectedAmount, 0);
const zeroClassified = context.debtPayoffClassifySupportedIncomeSource_(explicitZero.sources[0]);
assert.equal(zeroClassified.monthlyAmount, 0);
assert.equal(zeroClassified.blocker, undefined);

const blankExpected = parseIncomeRows([
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', '']
], [
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', '']
]);
assert.equal(blankExpected.cadenceUnconfirmed, true);
assert.equal(blankExpected.sources.length, 0);
assert.equal(blankExpected.incompleteRows[0].payee, 'Salary');
assert.deepEqual(Array.from(blankExpected.incompleteRows[0].missing), ['Expected Amount']);
assert.notEqual(explicitZero.sources[0].amountKnown, false);
const blankClassified = context.debtPayoffClassifySupportedIncomeSource_({
  rawPayee: 'Salary',
  name: 'Salary',
  recurringConfirmed: true,
  cadenceKnown: true,
  frequency: 'monthly',
  expectedAmount: null,
  amountKnown: false
});
assert.equal(blankClassified.blocker.code, 'INCOME_AMOUNT_UNKNOWN');
assert.match(String(blankClassified.blocker.reason), /blank Expected Amount/);

const inactiveIncome = parseIncomeRows([
  ['Income', 'Old job', 'No', '', 'Monthly', '4000'],
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', '3000']
], [
  ['Income', 'Old job', 'No', '', 'Monthly', 4000],
  ['Income', 'Salary', 'Yes', 'Yes', 'Monthly', 3000]
]);
assert.equal(inactiveIncome.cadenceUnconfirmed, false);
assert.equal(inactiveIncome.sources.length, 1);
assert.equal(inactiveIncome.sources[0].rawPayee, 'Salary');

const mixedParser = parseIncomeRows([
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Monthly', '4000'],
  ['Income', 'Cisco Pay 3 (RSU)', 'Yes', 'Yes', 'Monthly', '2000']
], [
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Monthly', 4000],
  ['Income', 'Cisco Pay 3 (RSU)', 'Yes', 'Yes', 'Monthly', 2000]
]);
assert.equal(mixedParser.cadenceUnconfirmed, false);
assert.equal(mixedParser.sources.length, 1);
assert.deepEqual(Array.from(mixedParser.sources[0].rawPayees), ['Cisco Pay 1', 'Cisco Pay 3 (RSU)']);
const mixedClassified = context.debtPayoffClassifySupportedIncomeSource_(mixedParser.sources[0]);
assert.equal(mixedClassified.blocker.code, 'INCOME_EXCLUDED_IDENTITY_MIXED');

const bonusOnly = parseIncomeRows([
  ['Income', 'Annual Bonus', 'Yes', 'Yes', 'Yearly', '8000']
], [
  ['Income', 'Annual Bonus', 'Yes', 'Yes', 'Yearly', 8000]
]);
assert.equal(bonusOnly.sources.length, 0);

const populatedHeaders = [
  'Type', 'Flow Source', 'Payee', 'Active',
  'Jan-26', 'Feb-26', 'Mar-26', 'Apr-26', 'May-26', 'Jun-26',
  'Jul-26', 'Aug-26', 'Sep-26', 'Oct-26', 'Nov-26', 'Dec-26',
  'Total', 'Notes'
];
const populatedMonthValues = ['Income', 'CASH', 'Salary', 'YES',
  5000, 0, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 55000, 'keep me'];
assert.deepEqual(
  Array.from(context.cashFlowIncomeForecastHeadersToAppend_(populatedHeaders)),
  ['Recurring', 'Frequency', 'Expected Amount']
);
const afterAppend = populatedHeaders.concat(['Recurring', 'Frequency', 'Expected Amount']);
assert.deepEqual(Array.from(context.cashFlowIncomeForecastHeadersToAppend_(afterAppend)), []);
assert.deepEqual(
  Array.from(context.cashFlowIncomeForecastHeadersToAppend_(populatedHeaders.concat(['Recurring']))),
  ['Frequency', 'Expected Amount']
);
const layoutWithTrailing = context.detectCashFlowLayout_(afterAppend);
assert.equal(afterAppend[layoutWithTrailing.totalCol0], 'Total');
assert.notEqual(afterAppend[layoutWithTrailing.totalCol0], 'Expected Amount');
assert.notEqual(afterAppend[layoutWithTrailing.totalCol0], 'Notes');
assert.equal(layoutWithTrailing.totalCol0, populatedHeaders.indexOf('Total'));
assert.equal(populatedMonthValues[4], 5000);
assert.equal(populatedMonthValues[5], 0);
assert.equal(populatedMonthValues[populatedHeaders.indexOf('Notes')], 'keep me');
assert.ok(afterAppend.indexOf('Recurring') > afterAppend.indexOf('Total'));
assert.ok(afterAppend.indexOf('Recurring') > afterAppend.indexOf('Notes'));
assert.equal(afterAppend[afterAppend.length - 3], 'Recurring');
assert.equal(afterAppend[afterAppend.length - 1], 'Expected Amount');

const populatedWorkbookHeaders = [
  'Type', 'Flow Source', 'Payee', 'Active',
  'Jan-26', 'Feb-26', 'Mar-26', 'Apr-26', 'May-26', 'Jun-26',
  'Jul-26', 'Aug-26', 'Sep-26', 'Oct-26', 'Nov-26', 'Dec-26',
  'Totals', 'Yearly Total'
];
const populatedWorkbookRow = [
  'Income', 'CASH', 'Salary', 'YES',
  5000, 0, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000,
  '=SUM(E2:P2)', '=Q2'
];
const populatedGrid = [populatedWorkbookHeaders, populatedWorkbookRow];
const populatedLayout = context.detectCashFlowLayout_(populatedWorkbookHeaders);
assert.equal(populatedLayout.totalCol0, -1,
  'existing Totals / Yearly Total sheets must not be treated as a column named Total');
assert.equal(populatedWorkbookHeaders[populatedLayout.lastSummaryCol0], 'Yearly Total');
assert.ok(populatedLayout.lastSummaryCol0 > populatedLayout.lastMonthCol0);
const firstAppend = context.applyCashFlowIncomeForecastHeadersToGrid_(populatedGrid);
assert.deepEqual(Array.from(firstAppend.added), ['Recurring', 'Frequency', 'Expected Amount']);
assert.equal(firstAppend.grid[0][firstAppend.grid[0].length - 3], 'Recurring');
assert.equal(firstAppend.grid[0][firstAppend.grid[0].length - 1], 'Expected Amount');
assert.ok(firstAppend.grid[0].indexOf('Recurring') > firstAppend.grid[0].indexOf('Yearly Total'));
assert.ok(firstAppend.grid[0].indexOf('Recurring') > firstAppend.grid[0].indexOf('Totals'));
assert.equal(firstAppend.grid[1][4], 5000);
assert.equal(firstAppend.grid[1][5], 0);
assert.equal(firstAppend.grid[1][16], '=SUM(E2:P2)');
assert.equal(firstAppend.grid[1][17], '=Q2');
assert.equal(firstAppend.grid[1][18], '');
assert.equal(firstAppend.grid[1][19], '');
assert.equal(firstAppend.grid[1][20], '');
const secondAppend = context.applyCashFlowIncomeForecastHeadersToGrid_(firstAppend.grid);
assert.deepEqual(Array.from(secondAppend.added), []);
assert.deepEqual(Array.from(secondAppend.grid[0]), Array.from(firstAppend.grid[0]));
assert.equal(secondAppend.grid[1][16], '=SUM(E2:P2)');
assert.equal(secondAppend.grid[1][4], 5000);
assert.equal(context.cashFlowIsSummaryHeader_('Totals'), true);
assert.equal(context.cashFlowIsSummaryHeader_('Yearly Total'), true);
assert.equal(context.cashFlowIsSummaryHeader_('Total'), true);
assert.equal(context.cashFlowIsSummaryHeader_('Recurring'), false);

assert.equal(context.normalizeFrequency_('Semi-monthly / twice monthly'), 'semi_monthly');
assert.equal(context.normalizeFrequency_('twice monthly'), 'semi_monthly');
assert.equal(context.normalizeFrequency_('Every two months'), 'bimonthly');
assert.equal(context.normalizeFrequency_('Bimonthly'), 'bimonthly');
assert.equal(context.debtPayoffScenarioScheduledToMonthly_(100, 'semi_monthly'), 200);
assert.equal(context.debtPayoffScenarioScheduledToMonthly_(100, 'bimonthly'), 50);

const blankFrequency = parseIncomeRows([
  ['Income', 'Salary', 'Yes', 'Yes', '', '4000']
], [
  ['Income', 'Salary', 'Yes', 'Yes', '', 4000]
]);
assert.equal(blankFrequency.cadenceUnconfirmed, true);
assert.deepEqual(Array.from(blankFrequency.incompleteRows[0].missing), ['Frequency']);

const twoIncomplete = parseIncomeRows([
  ['Income', 'Salary', 'Yes', '', 'Monthly', '4000'],
  ['Income', 'Consulting', 'Yes', 'Yes', 'Monthly', '']
], [
  ['Income', 'Salary', 'Yes', '', 'Monthly', 4000],
  ['Income', 'Consulting', 'Yes', 'Yes', 'Monthly', '']
]);
assert.equal(twoIncomplete.incompleteRows.length, 2);
assert.equal(twoIncomplete.incompleteRows[0].payee, 'Salary');
assert.equal(twoIncomplete.incompleteRows[0].sheetRow, 2);
assert.equal(twoIncomplete.incompleteRows[1].payee, 'Consulting');
assert.equal(twoIncomplete.incompleteRows[1].sheetRow, 3);
assert.deepEqual(Array.from(twoIncomplete.incompleteRows[1].missing), ['Expected Amount']);

const withheldWithRows = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  incomeCadenceUnconfirmed: true,
  incomeCadenceReason: context.debtPayoffFormatIncompleteIncomeRows_(twoIncomplete.incompleteRows),
  incomeIncompleteRows: twoIncomplete.incompleteRows,
  recurringIncomeSources: []
}));
assert.equal(withheldWithRows.available, false);
const cadenceBlocker = withheldWithRows.blockers.find(function(row) {
  return row.code === 'INCOME_CADENCE_UNCONFIRMED';
});
assert.ok(cadenceBlocker);
assert.equal(cadenceBlocker.incompleteRows.length, 2);
assert.equal(cadenceBlocker.incompleteRows[0].payee, 'Salary');
assert.match(client, /Complete these active Cash Flow income groups from Income → Manage → Edit/);
assert.match(client, /row\.incompleteRows/);
assert.match(client, /incomeRow\.rawPayees/);

const forecastHeaderMap = {
  recurringColZero: afterAppend.indexOf('Recurring'),
  frequencyColZero: afterAppend.indexOf('Frequency'),
  expectedAmountColZero: afterAppend.indexOf('Expected Amount')
};
const existingRow = populatedMonthValues.concat(['', '', '']);
const editedRow = context.applyIncomeForecastFieldsToRow_(existingRow, forecastHeaderMap, {
  recurring: 'Yes',
  frequency: 'Every two months',
  expectedKnown: true,
  expectedAmount: 2500
});
assert.equal(editedRow[4], 5000);
assert.equal(editedRow[5], 0);
assert.equal(editedRow[populatedHeaders.indexOf('Notes')], 'keep me');
assert.equal(editedRow[forecastHeaderMap.recurringColZero], 'Yes');
assert.equal(editedRow[forecastHeaderMap.frequencyColZero], 'Every two months');
assert.equal(editedRow[forecastHeaderMap.expectedAmountColZero], 2500);
assert.notEqual(existingRow[forecastHeaderMap.recurringColZero], 'Yes');

const incomeEditWriter = sliceFunction(incomeSources, 'updateIncomeForecastFieldsFromDashboard');
assert.doesNotMatch(incomeEditWriter, /insertCashFlowRow_|getMonthColumnByDate_|setCashFlowMoneyCellPreserveRowFormat_/);
assert.match(incomeEditWriter, /applyIncomeForecastFieldsToRow_/);
assert.match(incomeEditWriter, /validateIncomeLifecycleReference_/);
assert.match(incomeClient, /function openIncomeEditForm_/);
assert.match(incomeClient, /updateIncomeForecastFieldsFromDashboard/);
assert.match(incomeClient, /function submitIncomeForm_/);
const incomeFreqSelect = body.slice(
  body.indexOf('id="income_add_frequency"'),
  body.indexOf('id="income_add_expected"')
);
assert.match(incomeFreqSelect, /Semi-monthly \/ twice monthly/);
assert.match(incomeFreqSelect, /Every two months/);
assert.doesNotMatch(incomeFreqSelect, />Bimonthly</);
assert.match(body, /Biweekly is 26 times a year \(amount × 26 ÷ 12\)/);
assert.match(body, /Semi-monthly \/ twice monthly is 24 times a year \(amount × 24 ÷ 12\)/);
assert.match(body, /Historical avg is separate and is never used as Expected amount/);
assert.match(incomeClient, /Historical avg is not used as Expected Amount/);
assert.match(incomeClient, /Never prefill Expected Amount from the historical average/);
assert.doesNotMatch(
  sliceFunction(incomeClient, 'openIncomeEditForm_'),
  /avgNonZero|src\.amount\b/
);
assert.match(incomeClient, /expectedKnown === true && src.expectedAmount != null/);
assert.match(help, /Biweekly is 26 times a year/);
assert.match(help, /Semi-monthly \/ twice monthly is 24 times a year/);
assert.match(projection, /Multiple Cash Flow history rows in the same group are not multiplied/);

const ciscoPaycheck = 3200;
const ciscoMonthlyOnce = context.debtPayoffScenarioScheduledToMonthly_(ciscoPaycheck, 'biweekly');
assert.equal(ciscoMonthlyOnce, 6933.33);
assert.notEqual(context.round2_(ciscoPaycheck * 3 * 26 / 12), ciscoMonthlyOnce);

const ciscoGrouped = parseIncomeRows([
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Cisco Pay 3', 'Yes', 'Yes', 'Biweekly', '3200']
], [
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Cisco Pay 3', 'Yes', 'Yes', 'Biweekly', 3200]
]);
assert.equal(ciscoGrouped.cadenceUnconfirmed, false);
assert.equal(ciscoGrouped.sources.length, 1, 'Cisco Pay 1/2/3 must be one forecast source');
assert.equal(ciscoGrouped.sources[0].name, 'Cisco Salary');
assert.equal(ciscoGrouped.sources[0].expectedAmount, ciscoPaycheck);
assert.equal(ciscoGrouped.sources[0].frequency, 'biweekly');
assert.equal(ciscoGrouped.sources[0].historyRowCount, 3);
assert.deepEqual(
  Array.from(ciscoGrouped.sources[0].rawPayees),
  ['Cisco Pay 1', 'Cisco Pay 2', 'Cisco Pay 3']
);
const ciscoClassified = context.debtPayoffClassifySupportedIncomeSource_(ciscoGrouped.sources[0]);
assert.equal(ciscoClassified.monthlyAmount, ciscoMonthlyOnce);
assert.notEqual(ciscoClassified.monthlyAmount, 20800);
assert.notEqual(ciscoClassified.monthlyAmount, context.round2_(ciscoPaycheck * 3 * 26 / 12));

const oakleyRent = 4500;
const oakleyGrouped = parseIncomeRows([
  ['Income', 'Rent Oakley House - Section 8', 'Yes', 'Yes', 'Monthly', '4500'],
  ['Income', 'Rent Oakley House - Tenant Part 1', 'Yes', 'Yes', 'Monthly', '4500'],
  ['Income', 'Rent Oakley House - Tenant Part 2', 'Yes', 'Yes', 'Monthly', '4500'],
  ['Income', 'Rent Oakley House - Tenant Part 3', 'Yes', 'Yes', 'Monthly', '4500']
], [
  ['Income', 'Rent Oakley House - Section 8', 'Yes', 'Yes', 'Monthly', 4500],
  ['Income', 'Rent Oakley House - Tenant Part 1', 'Yes', 'Yes', 'Monthly', 4500],
  ['Income', 'Rent Oakley House - Tenant Part 2', 'Yes', 'Yes', 'Monthly', 4500],
  ['Income', 'Rent Oakley House - Tenant Part 3', 'Yes', 'Yes', 'Monthly', 4500]
]);
assert.equal(oakleyGrouped.sources.length, 1, 'Oakley payer rows must be one forecast source');
assert.equal(oakleyGrouped.sources[0].name, 'Rent Oakley House');
assert.equal(oakleyGrouped.sources[0].expectedAmount, oakleyRent);
assert.equal(oakleyGrouped.sources[0].frequency, 'monthly');
assert.equal(oakleyGrouped.sources[0].historyRowCount, 4);
const oakleyClassified = context.debtPayoffClassifySupportedIncomeSource_(oakleyGrouped.sources[0]);
assert.equal(oakleyClassified.monthlyAmount, oakleyRent);
assert.notEqual(oakleyClassified.monthlyAmount, oakleyRent * 4);

const mixedExcludedHousehold = parseIncomeRows([
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Cisco Pay 3 (RSU)', 'Yes', 'Yes', 'Monthly', '2000'],
  ['Income', 'Annual Bonus', 'Yes', 'Yes', 'Yearly', '8000'],
  ['Income', 'AAPL stock sale', 'Yes', 'Yes', 'Yearly', '15000'],
  ['Income', 'One-time catch-up', 'Yes', 'Yes', 'Monthly', '900']
], [
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Cisco Pay 3 (RSU)', 'Yes', 'Yes', 'Monthly', 2000],
  ['Income', 'Annual Bonus', 'Yes', 'Yes', 'Yearly', 8000],
  ['Income', 'AAPL stock sale', 'Yes', 'Yes', 'Yearly', 15000],
  ['Income', 'One-time catch-up', 'Yes', 'Yes', 'Monthly', 900]
]);
assert.equal(mixedExcludedHousehold.sources.length, 1);
assert.equal(mixedExcludedHousehold.sources[0].name, 'Cisco Salary');
const mixedHouseholdClassified = context.debtPayoffClassifySupportedIncomeSource_(
  mixedExcludedHousehold.sources[0]);
assert.equal(mixedHouseholdClassified.blocker.code, 'INCOME_EXCLUDED_IDENTITY_MIXED');
const mixedHouseholdEstimate = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  recurringIncomeSources: mixedExcludedHousehold.sources
}));
assert.equal(mixedHouseholdEstimate.available, false);
assert.equal(mixedHouseholdEstimate.blockers.some(function(row) {
  return row.code === 'INCOME_EXCLUDED_IDENTITY_MIXED';
}), true);

const ciscoConflict = parseIncomeRows([
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', '4100']
], [
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', 4100]
]);
assert.equal(ciscoConflict.cadenceUnconfirmed, true);
assert.equal(ciscoConflict.sources.length, 0);
assert.equal(ciscoConflict.incompleteRows[0].payee, 'Cisco Salary');
assert.match(String(ciscoConflict.reason), /matching Recurring, Frequency, and Expected Amount/);

const groupedIncomeEstimate = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  recurringIncomeSources: ciscoGrouped.sources.concat(oakleyGrouped.sources)
}));
assert.equal(groupedIncomeEstimate.available, true);
assert.equal(groupedIncomeEstimate.components.recurringIncomeMonthly, context.round2_(ciscoMonthlyOnce + oakleyRent));
assert.notEqual(
  groupedIncomeEstimate.components.recurringIncomeMonthly,
  context.round2_(ciscoPaycheck * 3 * 26 / 12 + oakleyRent * 4)
);

const ciscoHistoryHeaders = [
  'Type', 'Flow Source', 'Payee', 'Active',
  'Jan-26', 'Feb-26', 'Mar-26', 'Apr-26', 'May-26', 'Jun-26',
  'Jul-26', 'Aug-26', 'Sep-26', 'Oct-26', 'Nov-26', 'Dec-26',
  'Totals', 'Yearly Total', 'Recurring', 'Frequency', 'Expected Amount'
];
function ciscoHistoryRow(payee, jan, mar, totalFormula, yearlyFormula) {
  return [
    'Income', 'CASH', payee, 'YES',
    jan, 0, mar, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    totalFormula, yearlyFormula, '', '', ''
  ];
}
const ciscoHistoryGrid = [
  ciscoHistoryHeaders,
  ciscoHistoryRow('Cisco Pay 1', 3187.42, 3187.42, '=SUM(E2:P2)', '=Q2'),
  ciscoHistoryRow('Cisco Pay 2', 412.11, 0, '=SUM(E3:P3)', '=Q3'),
  ciscoHistoryRow('Cisco Pay 3', 0, 890.55, '=SUM(E4:P4)', '=Q4')
];
const ciscoForecastMap = {
  recurringColZero: ciscoHistoryHeaders.indexOf('Recurring'),
  frequencyColZero: ciscoHistoryHeaders.indexOf('Frequency'),
  expectedAmountColZero: ciscoHistoryHeaders.indexOf('Expected Amount')
};
const forecastFields = {
  recurring: 'Yes',
  frequency: 'Biweekly',
  expectedKnown: true,
  expectedAmount: ciscoPaycheck
};
const editedCiscoGrid = [ciscoHistoryGrid[0]].concat(ciscoHistoryGrid.slice(1).map(function(row) {
  return context.applyIncomeForecastFieldsToRow_(row, ciscoForecastMap, forecastFields);
}));
editedCiscoGrid.slice(1).forEach(function(row, idx) {
  const original = ciscoHistoryGrid[idx + 1];
  assert.equal(row[2], original[2]);
  assert.equal(row[4], original[4]);
  assert.equal(row[5], original[5]);
  assert.equal(row[6], original[6]);
  assert.equal(row[16], original[16]);
  assert.equal(row[17], original[17]);
  assert.equal(row[ciscoForecastMap.recurringColZero], 'Yes');
  assert.equal(row[ciscoForecastMap.frequencyColZero], 'Biweekly');
  assert.equal(row[ciscoForecastMap.expectedAmountColZero], ciscoPaycheck);
});
const parsedAfterEdit = context.debtPayoffParseConfirmedCashFlowIncome_(editedCiscoGrid, editedCiscoGrid);
assert.equal(parsedAfterEdit.sources.length, 1);
assert.equal(parsedAfterEdit.sources[0].expectedAmount, ciscoPaycheck);
assert.equal(
  context.debtPayoffClassifySupportedIncomeSource_(parsedAfterEdit.sources[0]).monthlyAmount,
  ciscoMonthlyOnce
);

assert.equal(context.normalizeIncomeName_('Cisco Bonus'), 'Cisco Bonus');
assert.equal(context.normalizeIncomeName_('Cisco Bonus 1'), 'Cisco Bonus');
assert.equal(context.normalizeIncomeName_('Cisco Mid Year Bonus'), 'Cisco Mid Year Bonus');
assert.equal(context.normalizeIncomeName_('Cisco End Year Bonus'), 'Cisco End Year Bonus');
assert.equal(context.isCiscoBonusIncomeName_('Cisco Bonus'), true);
assert.equal(context.isCiscoBonusIncomeName_('Cisco Bonus 1'), true);
assert.equal(context.isCiscoNamedAnnualBonusIncomeName_('Cisco Mid Year Bonus'), true);
assert.equal(context.isCiscoNamedAnnualBonusIncomeName_('Cisco End Year Bonus'), true);
assert.equal(context.isLegacyCiscoBonusIncomeName_('Cisco Mid Year Bonus'), false);
assert.equal(context.isCiscoBonusIncomeName_('Cisco Pay 1'), false);
assert.equal(context.incomeIsExcludedName_('Cisco Bonus'), true);
assert.equal(context.incomeIsExcludedName_('Cisco Mid Year Bonus'), true);
assert.equal(context.incomeIsExcludedName_('Cisco End Year Bonus'), true);

const bonusHeaders = [
  'Type', 'Payee', 'Active', 'Recurring', 'Frequency', 'Expected Amount'
];
function parseBonusScenario(rows, valueRows) {
  const display = [bonusHeaders].concat(rows);
  const values = [bonusHeaders].concat(valueRows || rows);
  return context.debtPayoffParseCiscoBonusScenario_(display, values);
}

const unequalBonuses = parseBonusScenario([
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', '12000'],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', '4500']
], [
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', 12000],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', 4500]
]);
assert.equal(unequalBonuses.identityKnown, true);
assert.equal(unequalBonuses.appliedToComparison, false);
assert.equal(unequalBonuses.countedInRecurringIncomeMonthly, false);
assert.equal(unequalBonuses.countedInReserve, false);
assert.equal(unequalBonuses.payments.length, 2);
assert.equal(unequalBonuses.payments[0].name, 'Cisco Mid Year Bonus');
assert.equal(unequalBonuses.payments[0].included, true);
assert.equal(unequalBonuses.payments[0].amount, 12000);
assert.equal(unequalBonuses.payments[1].name, 'Cisco End Year Bonus');
assert.equal(unequalBonuses.payments[1].included, true);
assert.equal(unequalBonuses.payments[1].amount, 4500);
assert.notEqual(unequalBonuses.payments[0].amount, unequalBonuses.payments[1].amount);
assert.notEqual(unequalBonuses.payments[0].amount, context.round2_((12000 + 4500) / 2));
assert.notEqual(unequalBonuses.payments[0].amount, context.round2_((12000 + 4500) / 12));
assert.equal(unequalBonuses.annualizedMonthlyEquivalent, context.round2_((12000 + 4500) / 12));
assert.match(String(unequalBonuses.annualizedMonthlyEquivalentLabel), /estimate only/);
assert.match(String(unequalBonuses.annualizedMonthlyEquivalentLabel), /not cash available each month/);
assert.match(String(unequalBonuses.annualizedMonthlyEquivalentLabel), /90-day cash reserve/);
assert.match(String(unequalBonuses.comparisonConstraint), /not applied until you include them/);
assert.match(String(unequalBonuses.comparisonConstraint), /Timing is not inferred from the row name/);
assert.match(String(unequalBonuses.comparisonConstraint), /RSU\/ESPP sales/);

const blankMidYear = parseBonusScenario([
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', '4500']
], [
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', 4500]
]);
assert.equal(blankMidYear.payments[0].known, false);
assert.equal(blankMidYear.payments[0].included, false);
assert.equal(blankMidYear.payments[0].amount, null);
assert.equal(blankMidYear.payments[1].included, true);
assert.equal(blankMidYear.payments[1].amount, 4500);
assert.match(String(blankMidYear.reviewReasons.join(' ')), /Cisco Mid Year Bonus was not found/);

const blankAmount = parseBonusScenario([
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', ''],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', '4500']
], [
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', ''],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', 4500]
]);
assert.equal(blankAmount.payments[0].included, false);
assert.equal(blankAmount.payments[0].known, false);
assert.equal(blankAmount.payments[1].amount, 4500);
assert.match(String(blankAmount.reviewReasons.join(' ')), /blank \(unknown\)/);
assert.match(String(blankAmount.reviewReasons.join(' ')), /Blank was not treated as \$0/);
assert.equal(blankAmount.annualizedMonthlyEquivalent, context.round2_(4500 / 12));

const explicitZeroMidYear = parseBonusScenario([
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', '0'],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', '4500']
], [
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', 0],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', 4500]
]);
assert.equal(explicitZeroMidYear.payments[0].known, true);
assert.equal(explicitZeroMidYear.payments[0].included, true);
assert.equal(explicitZeroMidYear.payments[0].amount, 0);
assert.equal(explicitZeroMidYear.payments[1].amount, 4500);
assert.equal(explicitZeroMidYear.annualizedMonthlyEquivalent, context.round2_(4500 / 12));

const missingIdentity = parseBonusScenario([
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', '3200']
], [
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', 3200]
]);
assert.equal(missingIdentity.identityKnown, false);
assert.equal(missingIdentity.appliedToComparison, false);
assert.match(String(missingIdentity.reviewReasons.join(' ')), /Cisco Mid Year Bonus and Cisco End Year Bonus were not found/);

const leftoverNeedsSplit = parseBonusScenario([
  ['Income', 'Cisco Bonus', 'Yes', 'Yes', 'Yearly', '12000']
], [
  ['Income', 'Cisco Bonus', 'Yes', 'Yes', 'Yearly', 12000]
]);
assert.equal(leftoverNeedsSplit.identityKnown, true);
assert.equal(leftoverNeedsSplit.payments[0].included, false);
assert.equal(leftoverNeedsSplit.payments[1].included, false);
assert.match(String(leftoverNeedsSplit.reviewReasons.join(' ')), /Split the existing Cisco Bonus entry/);

const duplicateMidYear = parseBonusScenario([
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', '12000'],
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', '8000'],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', '4500']
], [
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', 12000],
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', 8000],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', 4500]
]);
assert.equal(duplicateMidYear.payments[0].included, false);
assert.equal(duplicateMidYear.payments[1].included, true);
assert.equal(duplicateMidYear.payments[1].amount, 4500);
assert.match(String(duplicateMidYear.reviewReasons.join(' ')), /counted twice/);

const yearlyWouldMonthly = context.debtPayoffScenarioScheduledToMonthly_(12000, 'yearly');
assert.equal(yearlyWouldMonthly, 1000);
assert.notEqual(unequalBonuses.payments[0].amount, yearlyWouldMonthly);
assert.notEqual(
  unequalBonuses.annualizedMonthlyEquivalent,
  context.round2_(ciscoMonthlyOnce + yearlyWouldMonthly)
);

const bonusWithSalaryAndRent = parseIncomeRows([
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Cisco Pay 3', 'Yes', 'Yes', 'Biweekly', '3200'],
  ['Income', 'Rent Oakley House - Section 8', 'Yes', 'Yes', 'Monthly', '4500'],
  ['Income', 'Rent Oakley House - Tenant Part 1', 'Yes', 'Yes', 'Monthly', '4500'],
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', '12000'],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', '4500'],
  ['Income', 'Annual Bonus', 'Yes', 'Yes', 'Yearly', '8000'],
  ['Income', 'AAPL stock sale', 'Yes', 'Yes', 'Yearly', '15000']
], [
  ['Income', 'Cisco Pay 1', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Cisco Pay 2', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Cisco Pay 3', 'Yes', 'Yes', 'Biweekly', 3200],
  ['Income', 'Rent Oakley House - Section 8', 'Yes', 'Yes', 'Monthly', 4500],
  ['Income', 'Rent Oakley House - Tenant Part 1', 'Yes', 'Yes', 'Monthly', 4500],
  ['Income', 'Cisco Mid Year Bonus', 'Yes', 'Yes', 'Yearly', 12000],
  ['Income', 'Cisco End Year Bonus', 'Yes', 'Yes', 'Yearly', 4500],
  ['Income', 'Annual Bonus', 'Yes', 'Yes', 'Yearly', 8000],
  ['Income', 'AAPL stock sale', 'Yes', 'Yes', 'Yearly', 15000]
]);
assert.equal(bonusWithSalaryAndRent.sources.length, 2);
assert.equal(bonusWithSalaryAndRent.sources[0].name, 'Cisco Salary');
assert.equal(bonusWithSalaryAndRent.sources[1].name, 'Rent Oakley House');
const bonusHouseholdEstimate = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  recurringIncomeSources: bonusWithSalaryAndRent.sources,
  datedBonusScenario: unequalBonuses
}));
assert.equal(bonusHouseholdEstimate.available, true);
assert.equal(
  bonusHouseholdEstimate.components.recurringIncomeMonthly,
  context.round2_(ciscoMonthlyOnce + oakleyRent)
);
assert.notEqual(
  bonusHouseholdEstimate.components.recurringIncomeMonthly,
  context.round2_(ciscoMonthlyOnce + oakleyRent + 12000 + 4500)
);
assert.notEqual(
  bonusHouseholdEstimate.components.recurringIncomeMonthly,
  context.round2_(ciscoMonthlyOnce + oakleyRent + 1000 + 375)
);
assert.notEqual(
  bonusHouseholdEstimate.components.recurringIncomeMonthly,
  context.round2_(ciscoMonthlyOnce + oakleyRent + unequalBonuses.annualizedMonthlyEquivalent)
);
assert.equal(bonusHouseholdEstimate.datedBonusScenario.appliedToComparison, false);
assert.equal(bonusHouseholdEstimate.datedBonusScenario.countedInRecurringIncomeMonthly, false);
assert.equal(bonusHouseholdEstimate.datedBonusScenario.countedInReserve, false);
assert.equal(bonusHouseholdEstimate.datedBonusScenario.payments[0].amount, 12000);
assert.equal(bonusHouseholdEstimate.datedBonusScenario.payments[1].amount, 4500);
assert.match(String(bonusHouseholdEstimate.assumptions.join(' ')), /estimate only/);
assert.match(String(bonusHouseholdEstimate.assumptions.join(' ')), /not used to satisfy the 90-day cash reserve/);

const cadenceUnconfirmedStillReviewsBonus = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  incomeCadenceUnconfirmed: true,
  incomeCadenceReason: 'Salary needs Recurring.',
  recurringIncomeSources: [],
  datedBonusScenario: blankMidYear
}));
assert.equal(cadenceUnconfirmedStillReviewsBonus.available, false);
assert.equal(cadenceUnconfirmedStillReviewsBonus.datedBonusScenario.payments[1].amount, 4500);
assert.equal(cadenceUnconfirmedStillReviewsBonus.datedBonusScenario.payments[0].included, false);

const comparisonBeforeBonus = context.compareDebtPayoffStrategies_(debts, extra, { asOfDate: asOf });
const comparisonAfterBonus = context.compareDebtPayoffStrategies_(debts, extra, { asOfDate: asOf });
assert.equal(comparisonAfterBonus.monthlyExtra, comparisonBeforeBonus.monthlyExtra);
assert.equal(comparisonAfterBonus.strategies.avalanche.totalInterest,
  comparisonBeforeBonus.strategies.avalanche.totalInterest);
assert.equal(comparisonAfterBonus.strategies.snowball.totalInterest,
  comparisonBeforeBonus.strategies.snowball.totalInterest);
assert.equal(comparisonAfterBonus.reserveModeled, false);
assert.match(String(comparisonAfterBonus.assumptions.join(' ')),
  /does not model future income, expenses, cash reserves, or changing rates/);

function cashFlowYearHeaders(year) {
  const suffix = String(year).slice(-2);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return ['Type', 'Flow Source', 'Payee', 'Active']
    .concat(months.map(function(month) { return month + '-' + suffix; }))
    .concat(['Totals', 'Yearly Total', 'Recurring', 'Frequency', 'Expected Amount']);
}
function bonusAmountsRow(headers, payee, amounts, totalFormula, yearlyFormula) {
  return headers.map(function(header, idx) {
    if (idx === 0) return 'Income';
    if (idx === 1) return 'CASH';
    if (idx === 2) return payee;
    if (idx === 3) return 'YES';
    if (Object.prototype.hasOwnProperty.call(amounts, header)) return amounts[header];
    if (/^[A-Z][a-z]{2}-\d{2}$/.test(header)) return 0;
    if (header === 'Totals') return totalFormula || '';
    if (header === 'Yearly Total') return yearlyFormula || '';
    return '';
  });
}

const trusted2026Headers = cashFlowYearHeaders(2026);
const trusted2026Grid = [
  trusted2026Headers,
  ciscoHistoryRow('Cisco Pay 1', 3187.42, 3187.42, '=SUM(E2:P2)', '=Q2'),
  bonusAmountsRow(trusted2026Headers, 'Cisco Bonus', {
    'Mar-26': 22766.25,
    'Sep-26': 56476.24
  }, '=SUM(E3:P3)', '=Q3')
];
const salaryBeforeTrusted = trusted2026Grid[1].slice();
const trustedInspect = context.inspectCiscoBonusHistorySplit_(trusted2026Grid, trusted2026Grid);
assert.equal(trustedInspect.canSplit, true);
assert.equal(trustedInspect.trustedMapping, true);
assert.equal(trustedInspect.requiresConfirmation, false);
assert.equal(trustedInspect.proposal.payments[0].header, 'Mar-26');
assert.equal(trustedInspect.proposal.payments[0].amount, 22766.25);
assert.equal(trustedInspect.proposal.payments[0].toPayee, 'Cisco Mid Year Bonus');
assert.equal(trustedInspect.proposal.payments[1].header, 'Sep-26');
assert.equal(trustedInspect.proposal.payments[1].amount, 56476.24);
assert.equal(trustedInspect.proposal.payments[1].toPayee, 'Cisco End Year Bonus');
const trustedSplit = context.applyCiscoBonusHistorySplitToGrid_(trusted2026Grid);
assert.equal(trustedSplit.ok, true);
assert.deepEqual(trustedSplit.monthlyTotalsAfter, trustedSplit.monthlyTotalsBefore);
assert.equal(trustedSplit.annualTotalAfter, trustedSplit.annualTotalBefore);
assert.deepEqual(trustedSplit.grid[1], salaryBeforeTrusted);
const trustedMid = trustedSplit.grid.find(function(row) { return row[2] === 'Cisco Mid Year Bonus'; });
const trustedEnd = trustedSplit.grid.find(function(row) { return row[2] === 'Cisco End Year Bonus'; });
assert.equal(trustedMid[trusted2026Headers.indexOf('Mar-26')], 22766.25);
assert.equal(trustedMid[trusted2026Headers.indexOf('Sep-26')], '');
assert.equal(trustedEnd[trusted2026Headers.indexOf('Mar-26')], '');
assert.equal(trustedEnd[trusted2026Headers.indexOf('Sep-26')], 56476.24);
assert.equal(trustedMid[trusted2026Headers.indexOf('Expected Amount')], '');
assert.equal(trustedEnd[trusted2026Headers.indexOf('Expected Amount')], '');
assert.equal(trustedMid[trusted2026Headers.indexOf('Recurring')], 'Yes');
assert.equal(trustedEnd[trusted2026Headers.indexOf('Frequency')], 'Yearly');
assert.equal(trustedSplit.grid[1][trusted2026Headers.indexOf('Totals')], '=SUM(E2:P2)');
assert.equal(trustedMid[trusted2026Headers.indexOf('Totals')], '=SUM(E3:P3)');

const shiftingHeaders = cashFlowYearHeaders(2027);
const shiftingGrid = [
  shiftingHeaders,
  ciscoHistoryRow('Cisco Pay 1', 3187.42, 3187.42, '=SUM(E2:P2)', '=Q2'),
  bonusAmountsRow(shiftingHeaders, 'Cisco Bonus', {
    'Feb-27': 10000,
    'Oct-27': 20000
  }, '=SUM(E3:P3)', '=Q3')
];
shiftingGrid[1][2] = 'Cisco Pay 1';
const shiftingInspect = context.inspectCiscoBonusHistorySplit_(shiftingGrid, shiftingGrid);
assert.equal(shiftingInspect.canSplit, true);
assert.equal(shiftingInspect.trustedMapping, false);
assert.equal(shiftingInspect.requiresConfirmation, true);
assert.equal(shiftingInspect.proposal.payments[0].header, 'Feb-27');
assert.equal(shiftingInspect.proposal.payments[1].header, 'Oct-27');
const shiftingUnconfirmed = context.applyCiscoBonusHistorySplitToGrid_(shiftingGrid);
assert.equal(shiftingUnconfirmed.ok, false);
assert.equal(shiftingUnconfirmed.needsConfirmation, true);
assert.equal(shiftingUnconfirmed.grid[2][2], 'Cisco Bonus');
assert.equal(shiftingUnconfirmed.grid[2][shiftingHeaders.indexOf('Feb-27')], 10000);
assert.equal(shiftingUnconfirmed.grid[2][shiftingHeaders.indexOf('Oct-27')], 20000);
const shiftingConfirmed = context.applyCiscoBonusHistorySplitToGrid_(shiftingGrid, {
  confirmProposal: true,
  proposal: shiftingInspect.proposal
});
assert.equal(shiftingConfirmed.ok, true);
assert.deepEqual(shiftingConfirmed.monthlyTotalsAfter, shiftingConfirmed.monthlyTotalsBefore);
assert.equal(shiftingConfirmed.annualTotalAfter, shiftingConfirmed.annualTotalBefore);
const shiftingMid = shiftingConfirmed.grid.find(function(row) { return row[2] === 'Cisco Mid Year Bonus'; });
const shiftingEnd = shiftingConfirmed.grid.find(function(row) { return row[2] === 'Cisco End Year Bonus'; });
assert.equal(shiftingMid[shiftingHeaders.indexOf('Feb-27')], 10000);
assert.equal(shiftingEnd[shiftingHeaders.indexOf('Oct-27')], 20000);
assert.equal(shiftingMid[shiftingHeaders.indexOf('Expected Amount')], '');
assert.equal(shiftingEnd[shiftingHeaders.indexOf('Expected Amount')], '');

const ambiguousThree = [
  trusted2026Headers,
  bonusAmountsRow(trusted2026Headers, 'Cisco Bonus', {
    'Mar-26': 22766.25,
    'Jun-26': 100,
    'Sep-26': 56476.24
  })
];
const ambiguousInspect = context.inspectCiscoBonusHistorySplit_(ambiguousThree, ambiguousThree);
assert.equal(ambiguousInspect.canSplit, false);
assert.match(String(ambiguousInspect.ambiguities.join(' ')), /Jun-26/);
const ambiguousApply = context.applyCiscoBonusHistorySplitToGrid_(ambiguousThree);
assert.equal(ambiguousApply.ok, false);
assert.equal(ambiguousApply.grid[1][2], 'Cisco Bonus');
assert.equal(ambiguousApply.grid[1][trusted2026Headers.indexOf('Mar-26')], 22766.25);
assert.equal(ambiguousApply.grid[1][trusted2026Headers.indexOf('Jun-26')], 100);
assert.equal(ambiguousApply.grid[1][trusted2026Headers.indexOf('Sep-26')], 56476.24);

const onePaymentGrid = [
  trusted2026Headers,
  bonusAmountsRow(trusted2026Headers, 'Cisco Bonus', { 'Sep-26': 56476.24 })
];
const onePaymentInspect = context.inspectCiscoBonusHistorySplit_(onePaymentGrid, onePaymentGrid);
assert.equal(onePaymentInspect.canSplit, false);
assert.match(String(onePaymentInspect.ambiguities.join(' ')), /only one recorded payment month/);

const editedBonusRow = context.applyIncomeForecastFieldsToRow_(
  bonusAmountsRow(trusted2026Headers, 'Cisco Mid Year Bonus', { 'Mar-26': 22766.25 }),
  {
    recurringColZero: trusted2026Headers.indexOf('Recurring'),
    frequencyColZero: trusted2026Headers.indexOf('Frequency'),
    expectedAmountColZero: trusted2026Headers.indexOf('Expected Amount')
  },
  {
    recurring: 'Yes',
    frequency: 'Yearly',
    expectedKnown: true,
    expectedAmount: 12000
  }
);
assert.equal(editedBonusRow[trusted2026Headers.indexOf('Mar-26')], 22766.25);
assert.equal(editedBonusRow[trusted2026Headers.indexOf('Sep-26')], 0);
assert.equal(editedBonusRow[trusted2026Headers.indexOf('Expected Amount')], 12000);
assert.equal(trusted2026Headers.indexOf('Expected Month'), -1);

const bonusPayments = unequalBonuses.payments;
const offPlan = context.resolveDebtPayoffScenarioBonusEvents_([], unequalBonuses, asOf, 600);
assert.equal(offPlan.ok, true);
assert.equal(offPlan.included, false);
assert.equal(offPlan.events.length, 0);

const omittedPlan = context.resolveDebtPayoffScenarioBonusEvents_(null, unequalBonuses, asOf, 600);
assert.equal(omittedPlan.included, false);
assert.equal(omittedPlan.events.length, 0);

const baseline = context.compareDebtPayoffStrategies_(debts, extra, { asOfDate: asOf });
const stillOff = context.compareDebtPayoffStrategies_(debts, extra, {
  asOfDate: asOf,
  bonusEvents: [],
  bonusPlan: offPlan
});
assert.equal(stillOff.strategies.minimum_only.totalInterest, baseline.strategies.minimum_only.totalInterest);
assert.equal(stillOff.strategies.avalanche.totalInterest, baseline.strategies.avalanche.totalInterest);
assert.equal(stillOff.strategies.snowball.totalInterest, baseline.strategies.snowball.totalInterest);
assert.equal(stillOff.scenarioBonuses.included, false);

const blankInclude = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], blankAmount, asOf, 600);
assert.equal(blankInclude.ok, false);
assert.match(String(blankInclude.error), /blank \(unknown\)/);
assert.match(String(blankInclude.error), /not treated as \$0/);

const zeroPlan = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], explicitZeroMidYear, asOf, 600);
assert.equal(zeroPlan.ok, true);
assert.equal(zeroPlan.events.length, 1);
assert.equal(zeroPlan.events[0].amount, 0);
const zeroCompare = context.compareDebtPayoffStrategies_(debts, extra, {
  asOfDate: asOf,
  bonusEvents: zeroPlan.events,
  bonusPlan: zeroPlan
});
assert.equal(zeroCompare.strategies.avalanche.totalInterest, baseline.strategies.avalanche.totalInterest);
assert.equal(zeroCompare.strategies.minimum_only.totalInterest, baseline.strategies.minimum_only.totalInterest);

const missingMonth = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: '',
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(missingMonth.ok, false);
assert.match(String(missingMonth.error), /month and year/);
assert.match(String(missingMonth.error), /not inferred/);

const pastMonth = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: 9,
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(pastMonth.ok, false);
assert.equal(pastMonth.events.length, 0);
assert.match(String(pastMonth.error), /forecast start month \(2026-10\)/);
assert.match(String(pastMonth.error), /not moved into a later month/);
assert.match(String(pastMonth.error), /2026-09/);

const pastAnnualNotRolled = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: 6,
  year: 2026,
  repeat: 'annual'
}], unequalBonuses, asOf, 600);
assert.equal(pastAnnualNotRolled.ok, false);
assert.equal(pastAnnualNotRolled.events.length, 0);
assert.match(String(pastAnnualNotRolled.error), /forecast start month \(2026-10\)/);
assert.doesNotMatch(JSON.stringify(pastAnnualNotRolled.events), /2027-06/);

const currentForecastMonth = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco End Year Bonus',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(currentForecastMonth.ok, true);
assert.equal(currentForecastMonth.events[0].monthIndex, 1);
assert.equal(currentForecastMonth.events[0].monthKey, '2026-10');
assert.equal(context.debtPayoffScenarioForecastStartMonthKey_(asOf), '2026-10');

const inferredName = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: 6,
  year: 2027,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(inferredName.ok, true);
assert.equal(inferredName.events[0].monthKey, '2027-06');
assert.notEqual(inferredName.events[0].monthKey, '2026-06',
  'Mid Year must not infer June of the current year from the row name');

const rsuExcluded = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'RSU/ESPP',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(rsuExcluded.ok, false);
assert.match(String(rsuExcluded.error), /RSU\/ESPP sales/);

const taxRefundExcluded = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Tax refund',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(taxRefundExcluded.ok, false);

const stockSaleExcluded = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Other Stock Sales',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(stockSaleExcluded.ok, false);

const missingRepeat = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco End Year Bonus',
  include: true,
  month: 12,
  year: 2026,
  repeat: ''
}], unequalBonuses, asOf, 600);
assert.equal(missingRepeat.ok, false);
assert.match(String(missingRepeat.error), /once or repeats annually/);

const oncePlan = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
assert.equal(oncePlan.ok, true);
assert.equal(oncePlan.events.length, 1);
assert.equal(oncePlan.events[0].amount, 12000);
assert.equal(oncePlan.events[0].monthKey, '2026-10');
assert.equal(oncePlan.events[0].repeat, 'once');

const annualPlan = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco Mid Year Bonus',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'annual'
}], unequalBonuses, asOf, 36);
assert.equal(annualPlan.ok, true);
assert.equal(annualPlan.events.length, 3);
assert.equal(annualPlan.events[0].monthKey, '2026-10');
assert.equal(annualPlan.events[1].monthKey, '2027-10');
assert.equal(annualPlan.events[2].monthKey, '2028-10');
annualPlan.events.forEach(function(ev) {
  assert.equal(ev.amount, 12000);
  assert.equal(ev.amountHeldConstant, true);
});

const longDebts = [
  usableDebt('High APR Card', 25000, 24, 250),
  usableDebt('Small Balance Card', 18000, 12, 200)
];
const longBaseline = context.compareDebtPayoffStrategies_(longDebts, extra, { asOfDate: asOf });
const onceCompare = context.compareDebtPayoffStrategies_(longDebts, extra, {
  asOfDate: asOf,
  bonusEvents: oncePlan.events,
  bonusPlan: oncePlan
});
const annualCompare = context.compareDebtPayoffStrategies_(longDebts, extra, {
  asOfDate: asOf,
  bonusEvents: annualPlan.events,
  bonusPlan: annualPlan
});
assert.ok(onceCompare.strategies.avalanche.totalInterest < longBaseline.strategies.avalanche.totalInterest);
assert.ok(annualCompare.strategies.avalanche.totalInterest < onceCompare.strategies.avalanche.totalInterest);
assert.ok(onceCompare.strategies.minimum_only.totalInterest < longBaseline.strategies.minimum_only.totalInterest);
assert.equal(onceCompare.scenarioBonuses.events.length, 1);
assert.equal(annualCompare.scenarioBonuses.events.length, 3);
assert.equal(longBaseline.baselineLabel, 'Minimum payments only');
assert.equal(
  onceCompare.baselineLabel,
  'Minimum contractual payments plus selected bonus events (highest APR first)'
);
assert.notEqual(onceCompare.baselineLabel, 'Minimum payments only');
assert.ok(onceCompare.strategies.avalanche.totalInterest <=
  onceCompare.strategies.minimum_only.totalInterest);
assert.equal(onceCompare.strategies.minimum_only.bonusAllocationRule, 'avalanche');
assert.equal(onceCompare.strategies.avalanche.bonusAllocationRule, 'avalanche');
assert.equal(onceCompare.strategies.snowball.bonusAllocationRule, 'snowball');
assert.equal(
  onceCompare.strategies.avalanche.interestSavedVsMinimumOnly,
  context.round2_(
    onceCompare.strategies.minimum_only.totalInterest -
    onceCompare.strategies.avalanche.totalInterest
  )
);
assert.equal(
  onceCompare.strategies.snowball.interestSavedVsMinimumOnly,
  context.round2_(
    onceCompare.strategies.minimum_only.totalInterest -
    onceCompare.strategies.snowball.totalInterest
  )
);
assert.match(String(onceCompare.assumptions.join(' ')),
  /minimum contractual payments plus the selected bonus events/);
assert.match(String(onceCompare.assumptions.join(' ')), /highest APR first/);
assert.match(String(onceCompare.assumptions.join(' ')),
  /Interest savings are measured against this baseline/);
assert.match(String(onceCompare.assumptions.join(' ')),
  /Snowball applies monthly extra and bonus payments smallest balance first/);
assert.match(String(onceCompare.assumptions.join(' ')), /after interest and contractual minimums/);
assert.match(String(onceCompare.assumptions.join(' ')), /held constant as a scenario assumption/);

['minimum_only', 'avalanche', 'snowball'].forEach(function(key) {
  assert.equal(onceCompare.strategies[key].monthlyExtra, key === 'minimum_only' ? 0 : extra);
  assert.ok(onceCompare.strategies[key].totalInterest < longBaseline.strategies[key].totalInterest);
});
assert.equal(onceCompare.scenarioBonuses.included, true);
assert.deepEqual(
  Array.from(onceCompare.scenarioBonuses.events).map(function(ev) { return ev.monthKey + '|' + ev.amount; }),
  ['2026-10|12000']
);

const targetingDebts = [
  usableDebt('High APR Card', 5000, 24, 200),
  usableDebt('Small Balance Card', 800, 6, 50)
];
const targetingBonus = [{
  name: 'Cisco Mid Year Bonus',
  amount: 300,
  monthIndex: 1,
  monthKey: '2026-10',
  repeat: 'once'
}];
const targeting = context.compareDebtPayoffStrategies_(targetingDebts, 0, {
  asOfDate: asOf,
  bonusEvents: targetingBonus
});
const avBonus = targeting.strategies.avalanche.bonusApplications[0];
const snBonus = targeting.strategies.snowball.bonusApplications[0];
const baseBonus = targeting.strategies.minimum_only.bonusApplications[0];
assert.ok(avBonus && snBonus && baseBonus, 'each strategy must record the selected bonus application');
assert.equal(avBonus.monthKey, '2026-10');
assert.equal(snBonus.monthKey, avBonus.monthKey);
assert.equal(baseBonus.monthKey, avBonus.monthKey);
assert.equal(avBonus.amount, 300);
assert.equal(snBonus.amount, avBonus.amount);
assert.equal(baseBonus.amount, avBonus.amount);
assert.equal(avBonus.firstTarget, 'High APR Card');
assert.equal(snBonus.firstTarget, 'Small Balance Card');
assert.notEqual(avBonus.firstTarget, snBonus.firstTarget,
  'avalanche and snowball must send the same bonus to different debts');
assert.equal(baseBonus.firstTarget, 'High APR Card',
  'baseline bonus allocation is highest APR first');
assert.deepEqual(
  Array.from(targeting.scenarioBonuses.events).map(function(ev) {
    return ev.name + '|' + ev.monthKey + '|' + ev.amount;
  }),
  ['Cisco Mid Year Bonus|2026-10|300']
);
assert.equal(targeting.strategies.avalanche.bonusApplications.length,
  targeting.strategies.snowball.bonusApplications.length);
assert.equal(targeting.asOfMonthKey, '2026-10');
assert.equal(targeting.strategies.minimum_only.monthlyExtra, 0);
assert.equal(targeting.strategies.avalanche.monthlyExtra, 0);
assert.equal(targeting.strategies.snowball.monthlyExtra, 0);
assert.equal(
  targeting.strategies.avalanche.totalInterest,
  targeting.strategies.minimum_only.totalInterest,
  'with $0 extra, avalanche and baseline share highest-APR bonus routing and must match interest'
);
assert.ok(targeting.strategies.snowball.totalInterest >
  targeting.strategies.minimum_only.totalInterest,
  'snowball routing the bonus to the lower-APR debt must accrue more interest than the baseline');
const snowballVsBaseline = context.round2_(
  targeting.strategies.minimum_only.totalInterest -
  targeting.strategies.snowball.totalInterest
);
assert.ok(snowballVsBaseline < 0);
assert.equal(targeting.strategies.snowball.interestSavedVsMinimumOnly, snowballVsBaseline);
assert.notEqual(targeting.strategies.snowball.interestSavedVsMinimumOnly, 0);
assert.match(
  String(targeting.strategies.snowball.interestVsBaselineLabel),
  /more interest than baseline/
);
assert.doesNotMatch(
  String(targeting.strategies.snowball.interestVsBaselineLabel),
  /\$0(?:\.00)? saved|Same interest as baseline/
);
assert.equal(
  targeting.strategies.snowball.interestVsBaselineLabel,
  context.formatDebtPayoffInterestVsBaseline_({
    interestSavedVsMinimumOnly: snowballVsBaseline
  })
);
assert.equal(
  targeting.strategies.minimum_only.interestVsBaselineLabel,
  'Same interest as baseline.'
);
assert.equal(
  targeting.strategies.avalanche.interestVsBaselineLabel,
  'Same interest as baseline.'
);
assert.equal(
  targeting.strategies.avalanche.interestSavedVsMinimumOnly,
  context.round2_(
    targeting.strategies.minimum_only.totalInterest -
    targeting.strategies.avalanche.totalInterest
  )
);

const bothPlan = context.resolveDebtPayoffScenarioBonusEvents_([
  {
    name: 'Cisco Mid Year Bonus',
    include: true,
    month: 10,
    year: 2026,
    repeat: 'once'
  },
  {
    name: 'Cisco End Year Bonus',
    include: true,
    month: 12,
    year: 2026,
    repeat: 'once'
  }
], unequalBonuses, asOf, 600);
assert.equal(bothPlan.events.length, 2);
const bothCompare = context.compareDebtPayoffStrategies_(longDebts, extra, {
  asOfDate: asOf,
  bonusEvents: bothPlan.events,
  bonusPlan: bothPlan
});
assert.ok(bothCompare.strategies.minimum_only.totalInterest <= onceCompare.strategies.minimum_only.totalInterest);
assert.ok(bothCompare.strategies.avalanche.totalInterest <= onceCompare.strategies.avalanche.totalInterest);
assert.ok(bothCompare.strategies.snowball.totalInterest <= onceCompare.strategies.snowball.totalInterest);

const earlyPlan = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco End Year Bonus',
  include: true,
  month: 10,
  year: 2026,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
const latePlan = context.resolveDebtPayoffScenarioBonusEvents_([{
  name: 'Cisco End Year Bonus',
  include: true,
  month: 10,
  year: 2027,
  repeat: 'once'
}], unequalBonuses, asOf, 600);
const earlyCompare = context.compareDebtPayoffStrategies_(longDebts, extra, {
  asOfDate: asOf,
  bonusEvents: earlyPlan.events,
  bonusPlan: earlyPlan
});
const lateCompare = context.compareDebtPayoffStrategies_(longDebts, extra, {
  asOfDate: asOf,
  bonusEvents: latePlan.events,
  bonusPlan: latePlan
});
assert.ok(earlyCompare.strategies.avalanche.totalInterest < lateCompare.strategies.avalanche.totalInterest,
  'an earlier bonus event must reduce modeled interest versus a later event of the same amount');
assert.ok(earlyCompare.strategies.minimum_only.totalInterest < lateCompare.strategies.minimum_only.totalInterest);
assert.ok(earlyCompare.strategies.snowball.totalInterest < lateCompare.strategies.snowball.totalInterest);

assert.throws(function() {
  context.compareDebtPayoffStrategies_(longDebts, extra, {
    asOfDate: asOf,
    bonusEvents: [{
      name: 'Cisco Mid Year Bonus',
      amount: 12000,
      monthIndex: 0,
      monthKey: '2026-09',
      repeat: 'once'
    }]
  });
}, /before the forecast start month \(2026-10\)/);

const skippedPastSim = context.simulateDebtPayoffSchedule_(
  longDebts, extra, 'avalanche', {
    asOfDate: asOf,
    bonusEvents: [{ name: 'Cisco Mid Year Bonus', amount: 12000, monthIndex: 0 }]
  });
const noBonusSim = context.simulateDebtPayoffSchedule_(
  longDebts, extra, 'avalanche', { asOfDate: asOf, bonusEvents: [] });
assert.equal(skippedPastSim.totalInterest, noBonusSim.totalInterest,
  'a bonus before forecast start must not be applied in month 1 or any other month');

const clientBonusContext = vm.createContext({
  Date,
  Math,
  Number,
  String,
  Array,
  Object,
  JSON,
  isFinite,
  fmtCurrency: function(value) {
    const num = Number(value);
    if (!isFinite(num)) return '—';
    const sign = num < 0 ? '-' : '';
    return sign + '$' + Math.abs(num).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }
});
vm.runInContext(
  sliceFunction(client, 'collectDebtPayoffScenarioBonusSelections_') +
  '\n' + sliceFunction(client, 'debtPayoffScenarioForecastStartMonthKey_') +
  '\n' + sliceFunction(client, 'validateDebtPayoffScenarioBonusSelections_') +
  '\n' + sliceFunction(client, 'debtPayoffStrategyTitle_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffInterestVsBaseline_'),
  clientBonusContext
);
assert.equal(clientBonusContext.validateDebtPayoffScenarioBonusSelections_([{
  name: 'Cisco Mid Year Bonus', include: true, month: '', year: '2026', repeat: 'once'
}], asOf).ok, false);
assert.equal(clientBonusContext.validateDebtPayoffScenarioBonusSelections_([{
  name: 'Cisco Mid Year Bonus', include: false, month: '', year: '', repeat: 'once'
}], asOf).ok, true);
assert.equal(clientBonusContext.validateDebtPayoffScenarioBonusSelections_([{
  name: 'Cisco Mid Year Bonus', include: true, month: '10', year: '2026', repeat: 'once'
}], asOf).ok, true);
const clientPast = clientBonusContext.validateDebtPayoffScenarioBonusSelections_([{
  name: 'Cisco Mid Year Bonus', include: true, month: '9', year: '2026', repeat: 'once'
}], asOf);
assert.equal(clientPast.ok, false);
assert.match(String(clientPast.error), /forecast start month \(2026-10\)/);
assert.match(String(clientPast.error), /not moved into a later month/);
assert.equal(
  clientBonusContext.debtPayoffStrategyTitle_('minimum_only', { baselineLabel: 'Minimum payments only' }),
  'Minimum payments only'
);
assert.equal(
  clientBonusContext.debtPayoffStrategyTitle_('minimum_only', {
    baselineLabel: 'Minimum contractual payments plus selected bonus events (highest APR first)'
  }),
  'Minimum contractual payments plus selected bonus events (highest APR first)'
);
assert.notEqual(
  clientBonusContext.debtPayoffStrategyTitle_('minimum_only', {
    baselineLabel: 'Minimum contractual payments plus selected bonus events (highest APR first)'
  }),
  'Minimum payments only'
);
assert.equal(
  clientBonusContext.formatDebtPayoffInterestVsBaseline_({ interestSavedVsMinimumOnly: 12.5 }),
  '$12.50 less interest than baseline.'
);
assert.equal(
  clientBonusContext.formatDebtPayoffInterestVsBaseline_({ interestSavedVsMinimumOnly: -8.25 }),
  '$8.25 more interest than baseline.'
);
assert.equal(
  clientBonusContext.formatDebtPayoffInterestVsBaseline_({ interestSavedVsMinimumOnly: 0 }),
  'Same interest as baseline.'
);
assert.match(
  clientBonusContext.formatDebtPayoffInterestVsBaseline_({
    interestSavedVsMinimumOnly: targeting.strategies.snowball.interestSavedVsMinimumOnly
  }),
  /more interest than baseline/
);
assert.doesNotMatch(
  clientBonusContext.formatDebtPayoffInterestVsBaseline_({
    interestSavedVsMinimumOnly: targeting.strategies.snowball.interestSavedVsMinimumOnly
  }),
  /\$0(?:\.00)? saved|Same interest as baseline/
);

const bonusRowsWrap = { innerHTML: '' };
const resultsWrap = { innerHTML: '' };
const recommendationWrap = { innerHTML: '' };
const householdWrap = { innerHTML: '' };
const calcWrap = { innerHTML: '' };
function debtOverviewPageHtml_() {
  return String(recommendationWrap.innerHTML || '') +
    String(householdWrap.innerHTML || '') +
    String(calcWrap.innerHTML || '');
}
const uiSessionStorage = {
  _data: {},
  getItem: function(key) {
    return Object.prototype.hasOwnProperty.call(this._data, key) ? this._data[key] : null;
  },
  setItem: function(key, value) {
    this._data[key] = String(value);
  },
  removeItem: function(key) {
    delete this._data[key];
  }
};
const uiContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  DEBT_PAYOFF_SCENARIO_BONUS_NAMES_: ['Cisco Mid Year Bonus', 'Cisco End Year Bonus'],
  DEBT_PAYOFF_BONUS_PLAN_STORAGE_KEY_: 'cashcompass.debtOverview.bonusPlanSelection',
  sessionStorage: uiSessionStorage,
  __debtPayoffHouseholdPlanMeta_: null,
  __debtPayoffReadRequestId_: 0,
  __debtPayoffHouseholdLoadedRequestId_: 0,
  __debtPayoffBonusPlanSelection_: 'base',
  __debtPayoffLastRec_: null,
  __debtPayoffLastSupported_: null,
  escapeHtml: function(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },
  fmtCurrency: function(value) {
    const num = Number(value);
    if (!isFinite(num)) return '—';
    const sign = num < 0 ? '-' : '';
    return sign + '$' + Math.abs(num).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },
  document: {
    getElementById: function(id) {
      if (id === 'debt_payoff_scenario_bonus_rows') return bonusRowsWrap;
      if (id === 'debt_payoff_strategy_results') return resultsWrap;
      if (id === 'debt_payoff_recommendation') return recommendationWrap;
      if (id === 'debt_payoff_household_wrap') return householdWrap;
      if (id === 'debt_payoff_calc_wrap') return calcWrap;
      return null;
    }
  }
});
vm.runInContext(
  sliceFunction(client, 'debtPayoffStrategyTitle_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffInterestVsBaseline_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffStrategyDate_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffStrategyOrder_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffPriority_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffRecommendedExtraAmount_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffMissingFactsHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffSupportedFromProtection_') +
  '\n' + sliceFunction(client, 'debtPayoffRoundMoney_') +
  '\n' + sliceFunction(client, 'debtPayoffMoneyText_') +
  '\n' + sliceFunction(client, 'debtPayoffCashPictureFromFacts_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashPictureSourceTableHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashPictureSplitsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashPictureGroupHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffCashPictureExclusiveOpen_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffBankCashForecastHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashPictureHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffComparisonValueClass_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffNestedDetailsHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffCashPictureIsVisible_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffReserveProtectionHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffDetailsSummaryHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffBreakEvenMinimumsByType_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffMinimumTypeSubtotalsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffDebtMinimumDetailsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashSafetyHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashSafetyReconciliationHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffSupportedExtraBreakdownHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffVariableBillMethodHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffVariableBillPeriodLabel_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffVariableBillEstimatesHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffOneTimeWhyRepeatsReserveWarning_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffKeepLumpRecurringHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffNormalizeBonusScenarioKey_') +
  '\n' + sliceFunction(client, 'debtPayoffReadStoredBonusPlanSelection_') +
  '\n' + sliceFunction(client, 'debtPayoffWriteStoredBonusPlanSelection_') +
  '\n' + sliceFunction(client, 'debtPayoffCurrentBonusScenarioKey_') +
  '\n' + sliceFunction(client, 'debtPayoffApplyBonusPlanSelection_') +
  '\n' + sliceFunction(client, 'debtPayoffBonusScenarioChoiceLabel_') +
  '\n' + sliceFunction(client, 'debtPayoffBonusScenarioCardTitle_') +
  '\n' + sliceFunction(client, 'debtPayoffBonusPlanRound_') +
  '\n' + sliceFunction(client, 'debtPayoffBonusScenarioAsOfMonthKey_') +
  '\n' + sliceFunction(client, 'debtPayoffBonusScenarioSelectedPlan_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffBonusPlanBonusDatesHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffBonusPlanCardHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffScenarioMonthsTableHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffReserveCushionText_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffExtraChoiceLowestHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffExtraChoiceForecastHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffSelectedScenarioForecastHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffSelectedScenarioMonth3_') +
  '\n' + sliceFunction(client, 'overlayDebtPayoffSelectedScenarioForecastSummary_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffSelectedScenarioPlanHtml_') +
  '\n' + sliceFunction(client, 'bindDebtPayoffBonusPlanSelector_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffBonusScenarioHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffOneTimeAllocationHtml_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffAsOfDate_') +
  '\n' + sliceFunction(client, 'debtPayoffTodayIso_') +
  '\n' + sliceFunction(client, 'debtPayoffResolveAccountAsOf_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffAccountAsOfHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffYourPlanBriefWhy_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffYourPlanAction_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffExpectedIncomeNoteHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffIncomeDetailsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_') +
  '\n' + sliceFunction(client, 'wrapDebtPayoffDetailsHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffHouseholdMetaFromRec_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdPlaceholderHtml_') +
  '\n' + sliceFunction(client, 'bindDebtPayoffHouseholdLazyLoad_') +
  '\n' + sliceFunction(client, 'loadDebtPayoffHouseholdSection_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdPlanHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdAssumptionsHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffLowestModeledInterestKey_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdComparisonHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdComparisonCard_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffHouseholdInterest_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffComparisonInterest_') +
  '\n' + sliceFunction(client, 'debtPayoffComparisonCashFlowLabel_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffComparisonDetailsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffOverlayAllocationDetail_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffComparisonTableHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdReleasesHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdCustomOrderHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdStrategyCard_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffPaymentReleasesHtml_') +
  '\n' + sliceFunction(client, 'resolveDebtPayoffBreakEven_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffWhyExtraStaysHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffBreakEvenHtml_') +
  '\n' + sliceFunction(client, 'fillDebtPayoffSection_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffNextDollarLead_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffNextDollarDetailsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffScenarioBonusForm_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffStrategyCard_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashFlowScenarioHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffCashFlowTimelineHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffStrategyComparison_'),
  uiContext
);

const supportedExtraUi = {
  available: true,
  amount: 250,
  label: 'Estimate',
  reserveProtects: false,
  deficit: false,
  source: 'Confirmed Cash Flow recurring income',
  components: {
    recurringIncomeMonthly: 4000,
    recurringBillsMonthly: 1000,
    variableBillsMonthly: 133.33,
    debtMinimumsMonthly: 500,
    policyFloorMonthly: 0,
    unmatchedInvestmentBillsMonthly: 0
  },
  recurringSurplusBeforeReserve: 2366.67,
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 1000,
  variableBillMethod: 'Variable bills marked Varies use a YTD running average.',
  variableBillEstimates: [{
    payee: 'PG&E',
    periodStart: '2026-01',
    periodEnd: '2026-09',
    ytdTotal: 1200,
    completedMonthCount: 9,
    monthlyEquivalent: 133.33,
    label: 'YTD running average'
  }, {
    payee: 'Water',
    periodStart: '2026-01',
    periodEnd: '2026-09',
    ytdTotal: 360,
    completedMonthCount: 9,
    monthlyEquivalent: 40,
    label: 'YTD running average'
  }],
  assumptions: ['Variable bills marked Varies use a YTD running average.']
};

uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'WITHHELD',
  code: 'NO_SURPLUS',
  reason: 'Recurring commitments leave no surplus after required bills.',
  monthlyExtra: 0,
  comparison: null,
  breakEven: {
    state: 'DEFICIT',
    gapToBreakEven: 300,
    noSafeLump: true,
    payingOffRequiresCash: true,
    doesNotProjectDecliningCardMinimum: true,
    loanExtraDoesNotLowerScheduledPayment: true,
    categories: [
      { key: 'recurringIncomeMonthly', label: 'Recurring income', kind: 'income', amount: 1200 },
      { key: 'recurringBillsMonthly', label: 'Required bills', kind: 'commitment', amount: 1000 },
      { key: 'debtMinimumsMonthly', label: 'Debt minimums', kind: 'commitment', amount: 500 }
    ],
    debtMinimumsByType: {
      total: 500,
      reconciles: true,
      subtotals: [
        { key: 'creditCards', label: 'Credit Cards', amount: 200, accounts: [
          { name: 'Visa', type: 'Credit Card', amount: 200, minimumPaymentKnown: true }
        ] },
        { key: 'heloc', label: 'HELOC', amount: 0, accounts: [] },
        { key: 'loansMortgages', label: 'Loans/Mortgages', amount: 300, accounts: [
          { name: 'House loan', type: 'Loan', amount: 300, minimumPaymentKnown: true }
        ] },
        { key: 'otherUnknown', label: 'Other/Unknown', amount: 0, accounts: [] }
      ],
      unknownMinimums: [
        { name: 'Blank Card', type: 'Unknown', typeKey: 'otherUnknown', amount: null, minimumPaymentKnown: false }
      ]
    }
  },
  protection: {
    recurringIncomeMonthly: 1200,
    recurringBillsMonthly: 1000,
    debtMinimumsMonthly: 500,
    surplusBeforeReserve: -300,
    requiredReserveAmount: 1000,
    usableCashAfterBuffers: 5000,
    reserveProtects: false,
    deficit: true
  }
}, { available: true, amount: 0, deficit: true, components: {
  recurringIncomeMonthly: 1200,
  recurringBillsMonthly: 1000,
  debtMinimumsMonthly: 500
}, recurringSurplusBeforeReserve: -300, requiredReserveAmount: 1000, usableCashAfterBuffers: 5000,
  debtMinimumsByType: {
    total: 500,
    reconciles: true,
    subtotals: [
      { key: 'creditCards', label: 'Credit Cards', amount: 200, accounts: [
        { name: 'Visa', type: 'Credit Card', amount: 200, minimumPaymentKnown: true }
      ] },
      { key: 'heloc', label: 'HELOC', amount: 0, accounts: [] },
      { key: 'loansMortgages', label: 'Loans/Mortgages', amount: 300, accounts: [
        { name: 'House loan', type: 'Loan', amount: 300, minimumPaymentKnown: true }
      ] },
      { key: 'otherUnknown', label: 'Other/Unknown', amount: 0, accounts: [] }
    ],
    unknownMinimums: [
      { name: 'Blank Card', type: 'Unknown', typeKey: 'otherUnknown', amount: null, minimumPaymentKnown: false }
    ]
  },
  cashPicture: {
    income: {
      label: 'Income',
      total: 1200,
      sources: [{ name: 'Salary', amount: 1200 }]
    },
    householdBills: {
      label: 'Household bills',
      total: 1000,
      required: 1000,
      variable: 0,
      requiredSources: [{ name: 'Rent', amount: 1000 }],
      variableSources: []
    },
    debtPayments: {
      label: 'Debt payments',
      total: 500,
      creditCards: 200,
      heloc: 0,
      loansMortgages: 300,
      otherUnknown: 0,
      unknownMinimums: [
        { name: 'Blank Card', type: 'Unknown', typeKey: 'otherUnknown', amount: null, minimumPaymentKnown: false }
      ],
      accounts: [
        { name: 'Visa', type: 'Credit Card', amount: 200, minimumPaymentKnown: true },
        { name: 'House loan', type: 'Loan', amount: 300, minimumPaymentKnown: true }
      ]
    },
    investments: {
      label: 'Investment commitments',
      total: 0,
      policyFloors: 0,
      otherBills: 0,
      policyFloorSources: [],
      otherBillSources: []
    },
    shortfall: 300,
    surplus: -300
  }
});
assert.match(recommendationWrap.innerHTML, /<p class="debt-payoff-recommendation-amount"><strong>\$0\.00<\/strong><\/p>/);
assert.match(recommendationWrap.innerHTML, /No extra payment this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /\$0 extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /No extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /No recurring extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Monthly gap to break even: \$300\.00/);
assert.match(recommendationWrap.innerHTML, /Modeled monthly commitments gap[\s\S]*\$300\.00/);
assert.match(recommendationWrap.innerHTML, /Monthly cash picture/);
assert.match(recommendationWrap.innerHTML, /<summary>View income sources<\/summary>/);
assert.match(recommendationWrap.innerHTML, /<summary>View household bills<\/summary>/);
assert.match(recommendationWrap.innerHTML, /<summary>View debt accounts<\/summary>/);
assert.match(recommendationWrap.innerHTML, /<summary>View investment sources<\/summary>/);
assert.match(recommendationWrap.innerHTML, /class="debt-payoff-cash-picture-stack"/);
assert.equal((recommendationWrap.innerHTML.match(/<article class="debt-payoff-cash-picture-card/g) || []).length, 4);
assert.match(recommendationWrap.innerHTML, /<summary>Why extra stays \$0\.00<\/summary>/);
assert.match(recommendationWrap.innerHTML,
  /<summary>Why extra stays \$0\.00<\/summary>[\s\S]*Recurring commitments leave no surplus after required bills/);
assert.doesNotMatch(recommendationWrap.innerHTML.split('<summary>Why extra stays $0.00</summary>')[0],
  /Recurring commitments leave no surplus after required bills/);
assert.doesNotMatch(recommendationWrap.innerHTML, /debt-payoff-break-even-details[^>]*\sopen/);
assert.doesNotMatch(recommendationWrap.innerHTML, /debt-payoff-cash-picture-details[^>]*\sopen/);
assert.match(recommendationWrap.innerHTML, /<span class="debt-payoff-cash-picture-label">Income<\/span><span class="debt-payoff-cash-picture-value">\$1,200\.00<\/span>/);
assert.match(recommendationWrap.innerHTML, /<span class="debt-payoff-cash-picture-label">Household bills<\/span><span class="debt-payoff-cash-picture-value">\$1,000\.00<\/span>/);
assert.match(recommendationWrap.innerHTML, /<span class="debt-payoff-cash-picture-label">Debt payments<\/span><span class="debt-payoff-cash-picture-value">\$500\.00<\/span>/);
assert.match(recommendationWrap.innerHTML, /<span class="debt-payoff-cash-picture-label">Investment commitments<\/span><span class="debt-payoff-cash-picture-value">\$0\.00<\/span>/);
assert.match(recommendationWrap.innerHTML, /credit cards \$200\.00/);
assert.match(recommendationWrap.innerHTML, /loans\/mortgages \$300\.00/);
assert.match(recommendationWrap.innerHTML, /other\/unknown unknown/);
assert.doesNotMatch(recommendationWrap.innerHTML, /other\/unknown \$0\.00/);
assert.match(recommendationWrap.innerHTML, /cannot identify a safe reduction from the saved facts/);
assert.match(recommendationWrap.innerHTML, /percentage of a declining balance/);
assert.match(recommendationWrap.innerHTML, /recast or refinance/);
assert.match(recommendationWrap.innerHTML, /Paying off a card requires cash/);
assert.match(recommendationWrap.innerHTML, /reserve cash should not be used to pay cards now/);
assert.match(recommendationWrap.innerHTML, /Extra debt payments remain \$0\.00 until recurring commitments are covered and the reserve forecast passes/);
assert.doesNotMatch(recommendationWrap.innerHTML, /safe to reduce|adjustable|optional bill/i);
const cashPictureSummaryHtml = recommendationWrap.innerHTML.split('<summary>View income sources</summary>')[0];
assert.doesNotMatch(cashPictureSummaryHtml, /Visa|House loan|Blank Card/);
assert.doesNotMatch(cashPictureSummaryHtml, /justify-content:\s*space-between/);
assert.doesNotMatch(recommendationWrap.innerHTML, /<summary>Debt minimums by account<\/summary>/);
assert.match(recommendationWrap.innerHTML, /Visa[\s\S]*Credit Card[\s\S]*\$200\.00/);
assert.match(recommendationWrap.innerHTML, /House loan[\s\S]*Loan[\s\S]*\$300\.00/);
assert.match(recommendationWrap.innerHTML, /Blank Card[\s\S]*Unknown[\s\S]*unknown/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Blank Card[\s\S]{0,80}\$0\.00/);
assert.match(recommendationWrap.innerHTML, /<caption>Income sources<\/caption>[\s\S]*<th scope="col" class="debt-payoff-num">Monthly amount<\/th>[\s\S]*Salary[\s\S]*\$1,200\.00/);
assert.match(recommendationWrap.innerHTML, /<caption>Required bills<\/caption>[\s\S]*<th scope="col" class="debt-payoff-num">Monthly amount<\/th>[\s\S]*Rent[\s\S]*\$1,000\.00/);
assert.match(recommendationWrap.innerHTML, /<caption>Debt accounts and minimum payments<\/caption>[\s\S]*<th scope="col" class="debt-payoff-num">Monthly minimum<\/th>[\s\S]*Visa[\s\S]*\$200\.00/);
assert.match(recommendationWrap.innerHTML, /Investment sources[\s\S]*Saved sources are not listed on this view/);
assert.equal((recommendationWrap.innerHTML.match(/<span class="debt-payoff-cash-picture-label">(?:Income|Household bills|Debt payments|Investment commitments)<\/span>/g) || []).length, 4);
assert.equal((recommendationWrap.innerHTML.match(/<summary>View (?:income sources|household bills|debt accounts|investment sources)<\/summary>/g) || []).length, 4);
assert.match(recommendationWrap.innerHTML,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?debt-payoff-cash-picture-label">Income<\/span>[\s\S]*?<summary>View income sources<\/summary>[\s\S]*?debt-payoff-cash-picture-panel[\s\S]*?<\/article>/);
assert.match(recommendationWrap.innerHTML,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?debt-payoff-cash-picture-label">Household bills<\/span>[\s\S]*?<summary>View household bills<\/summary>[\s\S]*?<\/article>/);
assert.match(recommendationWrap.innerHTML,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?debt-payoff-cash-picture-label">Debt payments<\/span>[\s\S]*?<summary>View debt accounts<\/summary>[\s\S]*?<\/article>/);
assert.match(recommendationWrap.innerHTML,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?debt-payoff-cash-picture-label">Investment commitments<\/span>[\s\S]*?<summary>View investment sources<\/summary>[\s\S]*?<\/article>/);
assert.doesNotMatch(recommendationWrap.innerHTML,
  /<\/article>\s*<details class="debt-payoff-details debt-payoff-cash-picture-details"/);
const shortfallHtml = (recommendationWrap.innerHTML.match(
  /<p class="debt-payoff-cash-picture-shortfall debt-payoff-tone-deficit">[\s\S]*?<\/p>/
) || [])[0] || '';
assert.match(shortfallHtml, /Modeled monthly commitments gap/);
assert.match(shortfallHtml, /not cash loss or bank cash flow/);
assert.doesNotMatch(shortfallHtml, /<summary>|<details/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Income, commitments, and reserve protection/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Do not pay extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Supported monthly extra/);
assert.doesNotMatch(recommendationWrap.innerHTML, /debt-payoff-strategy-grid/);
assert.doesNotMatch(recommendationWrap.innerHTML, /How this was calculated/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Household payoff strategy comparison/);
assert.match(calcWrap.innerHTML, /Calculation details and source data/);
assert.match(calcWrap.innerHTML, /<summary>How this was calculated<\/summary>/);
assert.doesNotMatch(debtOverviewPageHtml_(), /<summary>Monthly income and commitments<\/summary>/);
assert.match(calcWrap.innerHTML, /<summary>Reserve protection<\/summary>/);
assert.match(calcWrap.innerHTML, /This Week 90-day reserve/);
assert.match(debtOverviewPageHtml_(), /not treated as \$0/);
assert.doesNotMatch(debtOverviewPageHtml_(), /The cash-safety check covers three months/);
assert.doesNotMatch(debtOverviewPageHtml_(), /not a payment and is not saved/);
assert.doesNotMatch(debtOverviewPageHtml_(), /debt-payoff-nested-details[^>]*\sopen/);

const livePictureHtml = uiContext.renderDebtPayoffBreakEvenHtml_({
  state: 'WITHHELD',
  code: 'NO_SURPLUS',
  breakEven: { state: 'DEFICIT', gapToBreakEven: 11208.12, noSafeLump: true }
}, {
  deficit: true,
  components: {
    recurringIncomeMonthly: 22033.22,
    recurringBillsMonthly: 4653.61,
    variableBillsMonthly: 4387.57,
    debtMinimumsMonthly: 22018.49,
    policyFloorMonthly: 2166.67,
    unmatchedInvestmentBillsMonthly: 15
  },
  recurringSurplusBeforeReserve: -11208.12,
  cashPicture: liveCashPicture
});
assert.match(livePictureHtml, /Monthly cash picture/);
assert.match(livePictureHtml, /<span class="debt-payoff-cash-picture-label">Income<\/span><span class="debt-payoff-cash-picture-value">\$22,033\.22<\/span>/);
assert.match(livePictureHtml, /<span class="debt-payoff-cash-picture-label">Household bills<\/span><span class="debt-payoff-cash-picture-value">\$9,041\.18<\/span>/);
assert.match(livePictureHtml, /required \$4,653\.61/);
assert.match(livePictureHtml, /variable \$4,387\.57/);
assert.match(livePictureHtml, /<span class="debt-payoff-cash-picture-label">Debt payments<\/span><span class="debt-payoff-cash-picture-value">\$22,018\.49<\/span>/);
assert.match(livePictureHtml, /credit cards \$3,140\.63/);
assert.match(livePictureHtml, /HELOC \$400\.00/);
assert.match(livePictureHtml, /loans\/mortgages \$18,477\.86/);
assert.match(livePictureHtml, /<span class="debt-payoff-cash-picture-label">Investment commitments<\/span><span class="debt-payoff-cash-picture-value">\$2,181\.67<\/span>/);
assert.match(livePictureHtml, /policy floors \$2,166\.67/);
assert.match(livePictureHtml, /standing investment policy floors \(weekly amount × 52 ÷ 12\)/);
assert.match(livePictureHtml, /weekly pause does not change this monthly baseline/);
assert.match(livePictureHtml, /other bills \$15\.00/);
assert.match(livePictureHtml, /<span class="debt-payoff-cash-picture-label">Modeled monthly commitments gap<\/span><span class="debt-payoff-cash-picture-value">\$11,208\.12<\/span>/);
assert.match(livePictureHtml, /not cash loss or bank cash flow/);
assert.doesNotMatch(livePictureHtml, /Monthly gap to break even: \$11,208\.12/);
assert.equal((livePictureHtml.match(/\$11,208\.12/g) || []).length, 1);
assert.match(livePictureHtml, /<th scope="col" class="debt-payoff-num">Monthly amount<\/th>/);
assert.match(livePictureHtml, /<th scope="col" class="debt-payoff-num">YTD total<\/th>/);
assert.match(livePictureHtml, /<th scope="col" class="debt-payoff-num">Monthly minimum<\/th>/);
assert.match(livePictureHtml, /debt-payoff-tone-deficit/);
assert.match(livePictureHtml, /debt-payoff-tone-info/);
assert.match(livePictureHtml, /Cisco Pay[\s\S]*\$18,000\.00/);
assert.match(livePictureHtml, /Oakley rent[\s\S]*\$4,033\.22/);
assert.match(livePictureHtml, /Chase card[\s\S]*\$3,140\.63/);
assert.match(livePictureHtml, /<caption>Variable bills<\/caption>[\s\S]*Costco[\s\S]*\$43,875\.70[\s\S]*10[\s\S]*\$4,387\.57/);
assert.match(livePictureHtml, /Whole life floor[\s\S]*\$2,166\.67/);
assert.match(livePictureHtml, /Other investment bill[\s\S]*\$15\.00/);
assert.doesNotMatch(livePictureHtml, /debt-payoff-cash-picture-details[^>]*\sopen/);
assert.equal((livePictureHtml.match(/<article class="debt-payoff-cash-picture-card/g) || []).length, 4);
assert.equal((livePictureHtml.match(/<summary>View (?:income sources|household bills|debt accounts|investment sources)<\/summary>/g) || []).length, 4);
assert.match(livePictureHtml,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?View income sources[\s\S]*?Cisco Pay[\s\S]*?<\/article>/);
assert.match(livePictureHtml,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?View household bills[\s\S]*?Costco[\s\S]*?<\/article>/);
assert.match(livePictureHtml,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?View debt accounts[\s\S]*?Chase card[\s\S]*?<\/article>/);
assert.match(livePictureHtml,
  /<article class="debt-payoff-cash-picture-card[\s\S]*?View investment sources[\s\S]*?Whole life floor[\s\S]*?<\/article>/);
assert.doesNotMatch(livePictureHtml,
  /<\/article>\s*<details class="debt-payoff-details debt-payoff-cash-picture-details"/);
assert.match(livePictureHtml, /class="debt-payoff-cash-picture-stack"/);
assert.match(livePictureHtml, /class="debt-payoff-cash-picture-shortfall debt-payoff-tone-deficit"/);
const liveShortfallHtml = (livePictureHtml.match(
  /<p class="debt-payoff-cash-picture-shortfall debt-payoff-tone-deficit">[\s\S]*?<\/p>/
) || [])[0] || '';
assert.match(liveShortfallHtml, /\$11,208\.12/);
assert.doesNotMatch(liveShortfallHtml, /<summary>|<details/);
assert.doesNotMatch(livePictureHtml.split('<summary>View income sources</summary>')[0], /Cisco Pay|Costco|Chase card|Whole life floor/);
const cashPictureOpened = { open: true };
const cashPictureOther = { open: true };
const cashPictureClosed = { open: false };
const cashPictureStack = {
  querySelectorAll: function() { return [cashPictureOpened, cashPictureOther, cashPictureClosed]; }
};
cashPictureOpened.closest = function() { return cashPictureStack; };
uiContext.debtPayoffCashPictureExclusiveOpen_(cashPictureOpened);
assert.equal(cashPictureOpened.open, true);
assert.equal(cashPictureOther.open, false);
assert.equal(cashPictureClosed.open, false);

const incompleteForecastHtml = uiContext.renderDebtPayoffBankCashForecastHtml_(
  missingCardTiming.bankCashForecast
);
assert.match(incompleteForecastHtml, /Bank cash forecast incomplete/);
assert.match(incompleteForecastHtml, /not confirmed bank cash and is not a basis to spend/);
assert.doesNotMatch(incompleteForecastHtml, /accurate bank cash|safe to spend from/);
assert.match(incompleteForecastHtml, /Confirmed cash bill payments/);
assert.match(incompleteForecastHtml, /due date unknown/);

const completeSafetyHtml = uiContext.renderDebtPayoffCashSafetySummaryHtml_(cardFundedBills);
assert.match(completeSafetyHtml, /Projected cash after three months \(minimum-payment plan\)/);
assert.doesNotMatch(completeSafetyHtml, /Modeled mixed-commitments walk after three months/);
assert.doesNotMatch(completeSafetyHtml, /Cash safety unconfirmed/);
assert.match(completeSafetyHtml, /Above reserve at month 3 — not safe to spend/);
assert.doesNotMatch(completeSafetyHtml, /safe to spend from/);
assert.match(
  uiContext.formatDebtPayoffStrategyDate_(cardFundedBillsRec.comparison.strategies.avalanche),
  /conditional estimate; ongoing card-funded spending is not in projected balances/
);
assert.doesNotMatch(
  uiContext.formatDebtPayoffStrategyDate_(cardFundedBillsRec.comparison.strategies.avalanche),
  /prove debt freedom by/
);

const incompleteSafetyHtml = uiContext.renderDebtPayoffCashSafetySummaryHtml_({
  cashSafety: {
    endingCashAtZeroExtra: 5000,
    protectedReserveFloor: 1000,
    remainingAboveReserve: 4000,
    incomplete: true,
    affectingUnknowns: missingCardTiming.cashSafety.affectingUnknowns
  },
  bankCashForecast: missingCardTiming.bankCashForecast
});
assert.match(incompleteSafetyHtml, /Bank cash forecast incomplete/);
assert.match(incompleteSafetyHtml, /Unknowns were not treated as \$0/);
assert.match(incompleteSafetyHtml, /Modeled mixed-commitments walk after three months/);
assert.match(incompleteSafetyHtml, /due date unknown/);
assert.doesNotMatch(incompleteSafetyHtml, /Projected cash after three months/);
assert.match(incompleteSafetyHtml, /Above reserve at month 3 — not safe to spend/);
assert.doesNotMatch(incompleteSafetyHtml, /safe to spend from|confirmed bank-cash forecast/);

const completeMinNoHistoryHtml = uiContext.renderDebtPayoffCashSafetySummaryHtml_(missingCardAmount);
assert.match(completeMinNoHistoryHtml, /Projected cash after three months \(minimum-payment plan\)/);
assert.doesNotMatch(completeMinNoHistoryHtml, /Modeled mixed-commitments walk after three months/);
assert.doesNotMatch(completeMinNoHistoryHtml, /payment amount unknown/);
assert.equal(missingCardAmount.bankCashForecast.observedCardPayments[0].amount, 35);
assert.ok(missingCardAmount.amount > 0);
assert.equal(missingCardAmount.cashSafety.safe, true);

uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'WITHHELD',
  code: 'NO_SURPLUS',
  reason: 'Recurring commitments exceed recurring income after required bills, known debt minimums, and standing floors, so no monthly extra remains.',
  monthlyExtra: 0,
  comparison: null,
  nextDollar: {
    state: 'WITHHELD',
    actionKey: 'KEEP_CASH',
    actionTitle: 'Keep the money in cash',
    amount: 0,
    why: 'Recurring commitments leave no surplus after required bills.',
    liquidity: '',
    outcome: '',
    remainingAboveReserve: 35133.46,
    oneTimeAllocationEvaluated: true,
    alternatives: [],
    horizonLabel: '3-month cash-safety forecast (aligned with This Week’s 90-day reserve)',
    reconciliation: displayedRecon
  },
  oneTimeAllocation: {
    state: 'EVALUATED',
    code: 'BASELINE_RESERVE_BREACH',
    evaluated: true,
    amount: 0,
    actionKey: 'NONE',
    actionTitle: 'No one-time extra is labeled safe',
    why: 'Even with no one-time extra, usable cash would fall below the protected reserve of $1,805.38 in 2027-04 as the monthly deficit of $11,233.45 continues. No lump payment is labeled safe. A recurring surplus, lower commitments, or additional confirmed income is needed. Optional Cisco bonuses are not assumed.',
    baselineBreachMonthKey: '2027-04',
    baselineBreachObligation: 'required payments and the protected reserve',
    threeMonthAmount: 35133.46,
    cashYieldKnown: false,
    cashYieldStatus: 'CASH_YIELD_DATA_REQUIRED',
    ranked: false,
    keepCash: null,
    payHighApr: null,
    assumptions: [
      'If even $0 extra would fall below the reserve in a later month, no lump is labeled safe.'
    ],
    missingAssumptions: [{
      code: 'CASH_YIELD_DATA_REQUIRED',
      reason: 'Cash accounts do not yet store an authoritative APY for this comparison.'
    }]
  },
  protection: {
    surplusBeforeReserve: -11233.45,
    requiredReserveAmount: 41252.04,
    usableCashAfterBuffers: 110139.19,
    deficit: true,
    remainingAboveReserve: 35133.46,
    cashSafetyReconciliation: displayedRecon
  }
}, {
  available: true,
  amount: 0,
  deficit: true,
  usableCashAfterBuffers: 110139.19,
  requiredReserveAmount: 41252.04,
  recurringSurplusBeforeReserve: -11233.45,
  cashSafety: {
    horizonLabel: '3-month cash-safety forecast (aligned with This Week’s 90-day reserve)',
    remainingAboveReserve: 35133.46,
    oneTimeAllocationEvaluated: true,
    oneTimeAmount: 0,
    oneTimeBaselineSafe: false,
    oneTimeBaselineBreachMonthKey: '2027-04',
    oneTimeThreeMonthAmount: 35133.46,
    reconciliation: displayedRecon,
    reason: 'After the 3-month cash-safety forecast, ending cash is $36,938.84, remaining protected reserve is $1,805.38, and $35,133.46 remains above that reserve.'
  }
});
const zeroExtraHtml = debtOverviewPageHtml_();
assert.match(zeroExtraHtml, /<p class="debt-payoff-recommendation-amount"><strong>\$0\.00<\/strong><\/p>/);
assert.match(zeroExtraHtml, /No extra payment this month/);
assert.equal((zeroExtraHtml.match(/No extra payment this month/g) || []).length, 1);
assert.doesNotMatch(zeroExtraHtml, /\$0 extra this month/);
assert.doesNotMatch(zeroExtraHtml, /No extra this month/);
assert.doesNotMatch(zeroExtraHtml, /No recurring extra this month/);
assert.doesNotMatch(zeroExtraHtml, /not recommended as a one-time extra payment/);
assert.doesNotMatch(zeroExtraHtml, /<summary>No recurring extra to compare<\/summary>/);
assert.doesNotMatch(zeroExtraHtml, /One-time use of cash above the reserve is not evaluated here/);
assert.doesNotMatch(zeroExtraHtml, /Projected; one-time use is not evaluated/);
assert.match(zeroExtraHtml, /One-time extra from cash above reserve/);
assert.match(zeroExtraHtml, /<summary>One-time extra from cash above reserve<\/summary>/);
assert.match(zeroExtraHtml, /No one-time extra is labeled safe/);
assert.match(zeroExtraHtml,
  /<summary>Why extra stays \$0\.00<\/summary>[\s\S]*Recurring commitments exceed recurring income/);
assert.doesNotMatch(zeroExtraHtml.split('<summary>Why extra stays $0.00</summary>')[0],
  /Recurring commitments exceed recurring income/);
assert.doesNotMatch(zeroExtraHtml, /Monthly gap to break even: \$11,233\.45/);
assert.match(zeroExtraHtml, /Modeled monthly commitments gap[\s\S]*\$11,233\.45/);
assert.equal((zeroExtraHtml.match(/Modeled monthly commitments gap/g) || []).length, 1);
assert.match(zeroExtraHtml, /not cash loss or bank cash flow/);
assert.match(zeroExtraHtml, /cannot identify a safe reduction from the saved facts/);
assert.match(zeroExtraHtml, /Extra debt payments remain \$0\.00 until recurring commitments are covered and the reserve forecast passes/);
assert.match(zeroExtraHtml, /percentage of a declining balance/);
assert.match(zeroExtraHtml, /recast or refinance/);
assert.match(zeroExtraHtml, /reserve cash should not be used to pay cards now/);
assert.doesNotMatch(zeroExtraHtml, /safe to reduce|adjustable|optional bill/i);
assert.match(zeroExtraHtml, /Shortfall month: 2027-04/);
assert.doesNotMatch((zeroExtraHtml.match(/<section class="debt-payoff-one-time"[\s\S]*?<\/section>/) || [''])[0]
  .replace(/<details[\s\S]*?<\/details>/g, ''),
  /usable cash/i);
assert.doesNotMatch((zeroExtraHtml.match(/<section class="debt-payoff-one-time"[\s\S]*?<\/section>/) || [''])[0]
  .replace(/<details[\s\S]*?<\/details>/g, ''),
  /as the monthly deficit of \$11,233\.45 continues/);
assert.doesNotMatch(zeroExtraHtml, /required payments and the protected reserve is due/);
assert.doesNotMatch(zeroExtraHtml, /Obligation: required payments and the protected reserve/);
assert.doesNotMatch(zeroExtraHtml, /\$\-11/);
assert.match(zeroExtraHtml, /\$35,133\.46/);
assert.doesNotMatch(zeroExtraHtml, /Cash versus high-APR debt is not ranked/);
assert.doesNotMatch(zeroExtraHtml, /If paid to high-APR debt/);
assert.doesNotMatch(zeroExtraHtml, /If kept in cash/);
assert.match(zeroExtraHtml, /separate from this month’s extra-payoff recommendation/);
assert.doesNotMatch(zeroExtraHtml, /id="debt_payoff_scenario_extra"/);
assert.match(zeroExtraHtml, /<summary>One-time extra assumptions<\/summary>/);
assert.doesNotMatch(zeroExtraHtml, /debt-payoff-one-time[\s\S]*\sopen/);
assert.match(zeroExtraHtml, /Modeled mixed-commitments walk after three months/);
assert.match(zeroExtraHtml, /Protected month-end floor/);
assert.match(zeroExtraHtml, /This Week 90-day reserve/);
assert.match(zeroExtraHtml, /Above reserve at month 3 — not safe to spend/);
assert.doesNotMatch(zeroExtraHtml, /Projected cash above reserve/);
assert.match(zeroExtraHtml,
  /<div class="debt-payoff-cash-summary-item">[\s\S]*?<span class="debt-payoff-summary-label">Modeled mixed-commitments walk after three months<\/span><span class="debt-payoff-summary-value">[\s\S]*?<div class="debt-payoff-cash-summary-item">[\s\S]*?<span class="debt-payoff-summary-label">Protected month-end floor<\/span><span class="debt-payoff-summary-value">[\s\S]*?<div class="debt-payoff-cash-summary-item[\s\S]*?<span class="debt-payoff-summary-label">Above reserve at month 3 — not safe to spend<\/span><span class="debt-payoff-summary-value">/);
assert.match(zeroExtraHtml,
  /<details class="debt-payoff-details"><summary>How this was calculated<\/summary>/);
assert.doesNotMatch(zeroExtraHtml, /<details class="debt-payoff-details"[^>]*\sopen/);
assert.doesNotMatch(zeroExtraHtml, /Amount above reserve/);
assert.doesNotMatch(zeroExtraHtml, /Available after the three-month check/);
assert.doesNotMatch(zeroExtraHtml, /debt-payoff-tone-available/);
assert.match(zeroExtraHtml, /debt-payoff-tone-deficit/);
assert.match(zeroExtraHtml, /Modeled monthly commitments gap/);
assert.match(zeroExtraHtml, /<summary>How this was calculated<\/summary>/);
assert.doesNotMatch(zeroExtraHtml, /<summary>Monthly income and commitments<\/summary>/);
assert.doesNotMatch(zeroExtraHtml, /<summary>Debt minimums by account<\/summary>/);
assert.match(zeroExtraHtml, /<summary>Reserve protection<\/summary>/);
assert.match(zeroExtraHtml, /<summary>Upcoming expenses<\/summary>/);
assert.doesNotMatch(zeroExtraHtml, /debt-payoff-nested-details[^>]*\sopen/);
assert.match(zeroExtraHtml, /These 5 Planned rows total \$39,500\.00 and are included in the canonical reserve/);
assert.match(zeroExtraHtml, /Cash Flow → Upcoming in this window/);
assert.match(zeroExtraHtml, /Home insurance/);
assert.match(zeroExtraHtml, /Tuition/);
assert.match(zeroExtraHtml, /Property tax/);
assert.match(zeroExtraHtml, /HOA special/);
assert.match(zeroExtraHtml, /Medical/);
assert.doesNotMatch(zeroExtraHtml, /Near-term fee/);
assert.match(zeroExtraHtml, /not identified as a specific Upcoming row/);
assert.match(zeroExtraHtml, /\$39,500\.00/);
assert.match(zeroExtraHtml, /\$36,938\.84/);
assert.match(zeroExtraHtml, /\$1,805\.38/);
assert.match(zeroExtraHtml, /\$35,133\.46/);
assert.doesNotMatch(zeroExtraHtml, /<strong>Horizon:<\/strong>/);
assert.doesNotMatch(zeroExtraHtml, /<strong>Liquidity:<\/strong>/);
assert.doesNotMatch(zeroExtraHtml, /<strong>Estimated outcome:<\/strong>/);
assert.doesNotMatch(zeroExtraHtml, /<summary>Compare other uses of this extra<\/summary>/);
assert.doesNotMatch(zeroExtraHtml, /already use available cash/);
assert.doesNotMatch(zeroExtraHtml, /<summary>Compare other uses of this extra<\/summary>[\s\S]*Pay high-APR debt/);
assert.doesNotMatch(zeroExtraHtml, /The cash-safety check covers three months/);
assert.match(zeroExtraHtml, /class="debt-payoff-one-time"[\s\S]*not a payment and is not saved/);
assert.doesNotMatch(zeroExtraHtml.replace(/<section class="debt-payoff-one-time"[\s\S]*?<\/section>/, ''),
  /not a payment and is not saved/);
assert.equal((zeroExtraHtml.match(/Unknown values are not treated as \$0/g) || []).length, 1);

uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'WITHHELD',
  code: 'FACTS_MISSING',
  reason: 'A required variable bill lacks complete YTD history.',
  monthlyExtra: null,
  comparison: null
}, {
  available: false,
  amount: null,
  blockers: [{
    code: 'VARIABLE_BILL_HISTORY_INCOMPLETE',
    reason: 'PG&E is missing a completed-month Cash Flow amount.',
    incompleteRows: [{
      payee: 'Salary',
      sheetRow: 12,
      missing: ['Expected Amount']
    }]
  }]
});
assert.match(recommendationWrap.innerHTML, /<strong>—<\/strong>/);
assert.doesNotMatch(recommendationWrap.innerHTML, /debt-payoff-recommendation-amount[\s\S]*\$0\.00/);
assert.match(recommendationWrap.innerHTML, /A monthly extra cannot be recommended/);
assert.match(recommendationWrap.innerHTML, /The monthly gap to break even cannot be proven from the saved facts/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Monthly gap to break even: \$/);
assert.doesNotMatch(recommendationWrap.innerHTML, /percentage of a declining balance/);
assert.match(recommendationWrap.innerHTML, /cannot identify a safe reduction from the saved facts/);
assert.doesNotMatch(recommendationWrap.innerHTML, /safe to reduce|adjustable|optional bill/i);
assert.match(recommendationWrap.innerHTML, /PG&amp;E is missing a completed-month Cash Flow amount/);
assert.match(recommendationWrap.innerHTML, /Salary[\s\S]*Expected Amount/);
assert.match(debtOverviewPageHtml_(), /How this was calculated/);
assert.match(debtOverviewPageHtml_(), /Unknown data/);
assert.match(recommendationWrap.innerHTML, /not treated as \$0/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Do not pay extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /debt-payoff-strategy-grid/);

uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'WITHHELD',
  code: 'FUTURE_RESERVE_BREACH',
  reason: 'No recurring extra is recommended because even $0.00 extra would leave usable cash below This Week’s $1000.00 canonical reserve in 2026-12, when Insurance ($12000.00) is due.',
  monthlyExtra: 0,
  comparison: null,
  protection: {
    surplusBeforeReserve: 2500,
    requiredReserveAmount: 1000,
    usableCashAfterBuffers: 5000,
    futureReserveProtects: true,
    cashSafetyHorizonMonths: 3,
    cashSafetyHorizonLabel: '3-month cash-safety forecast (aligned with This Week’s 90-day reserve)',
    cashSafetyReason: 'No recurring extra is recommended because even $0.00 extra would leave usable cash below This Week’s $1000.00 canonical reserve in 2026-12, when Insurance ($12000.00) is due.',
    cashSafetyBreachMonthKey: '2026-12',
    cashSafetyBreachObligation: 'Insurance ($12000.00)'
  }
}, {
  available: true,
  amount: 0,
  futureReserveProtects: true,
  recurringSurplusBeforeReserve: 2500,
  requiredReserveAmount: 1000,
  usableCashAfterBuffers: 5000,
  cashSafety: {
    horizonMonths: 3,
    horizonLabel: '3-month cash-safety forecast (aligned with This Week’s 90-day reserve)',
    reduced: false,
    withheld: true,
    reason: 'No recurring extra is recommended because even $0.00 extra would leave usable cash below This Week’s $1000.00 canonical reserve in 2026-12, when Insurance ($12000.00) is due.',
    breachMonthKey: '2026-12',
    breachObligation: 'Insurance ($12000.00)',
    outsideHorizon: [{
      name: 'After-horizon tuition',
      dueDate: '2027-02-01',
      amountKnown: true,
      amount: 8000
    }]
  }
});
assert.match(recommendationWrap.innerHTML, /<p class="debt-payoff-recommendation-amount"><strong>\$0\.00<\/strong><\/p>/);
assert.doesNotMatch(recommendationWrap.innerHTML, /\$0 extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /No extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /No recurring extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Monthly gap to break even/);
assert.match(recommendationWrap.innerHTML, /2026-12/);
assert.match(recommendationWrap.innerHTML, /Insurance \(\$12000\.00\)/);
assert.doesNotMatch(recommendationWrap.innerHTML, /The cash-safety check covers three months/);
assert.match(recommendationWrap.innerHTML,
  /<summary>Why extra stays \$0\.00<\/summary>[\s\S]*usable cash below This Week’s \$1000\.00 canonical reserve/);
assert.doesNotMatch(recommendationWrap.innerHTML.split('<summary>Why extra stays $0.00</summary>')[0],
  /usable cash below This Week’s \$1000\.00 canonical reserve/);
assert.match(debtOverviewPageHtml_(), /<summary>Upcoming expenses<\/summary>/);
assert.match(debtOverviewPageHtml_(), /Reserve breach/);
assert.match(debtOverviewPageHtml_(), /Shortfall month: 2026-12/);
assert.match(debtOverviewPageHtml_(), /Outside this 3-month check: After-horizon tuition \(due 2027-02-01/);
assert.doesNotMatch(recommendationWrap.innerHTML, /debt-payoff-strategy-grid/);

uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'WITHHELD',
  code: 'RESERVE_PROTECTS',
  reason: 'Usable cash after buffers does not yet cover This Week’s canonical reserve, so no extra debt payment is recommended.',
  monthlyExtra: 0,
  comparison: null,
  oneTimeAllocation: {
    state: 'EVALUATED',
    code: 'RESERVE_PROTECTS',
    evaluated: true,
    amount: 0,
    actionKey: 'NONE',
    actionTitle: 'No one-time extra',
    why: 'Usable cash after buffers does not yet cover This Week’s canonical reserve, so no one-time extra debt payment is evaluated.',
    assumptions: [
      'This one-time amount is separate from the monthly extra recommendation and the optional hypothetical scenario.'
    ]
  }
}, {
  available: true,
  amount: 0,
  reserveProtects: true,
  usableCashAfterBuffers: 0,
  requiredReserveAmount: 29933.26
});
const reserveProtectsHtml = recommendationWrap.innerHTML;
assert.match(reserveProtectsHtml, /<p class="debt-payoff-recommendation-amount"><strong>\$0\.00<\/strong><\/p>/);
assert.match(reserveProtectsHtml, /Cash after buffers is \$0\.00/);
assert.match(reserveProtectsHtml, /protected reserve of \$29,933\.26 is not met/);
assert.doesNotMatch(reserveProtectsHtml, /\$0 extra this month/);
assert.match(reserveProtectsHtml,
  /<summary>Why extra stays \$0\.00<\/summary>[\s\S]*Usable cash after buffers does not yet cover This Week’s canonical reserve, so no extra debt payment is recommended/);
assert.doesNotMatch(reserveProtectsHtml.split('<summary>Why extra stays $0.00</summary>')[0],
  /Usable cash after buffers does not yet cover This Week’s canonical reserve/);
assert.match(reserveProtectsHtml, /One-time extra from cash above reserve/);
assert.match(reserveProtectsHtml, /No one-time extra/);
assert.doesNotMatch((reserveProtectsHtml.match(/<section class="debt-payoff-one-time"[\s\S]*?<\/section>/) || [''])[0]
  .replace(/<details[\s\S]*?<\/details>/g, ''),
  /Usable cash after buffers does not yet cover This Week’s canonical reserve/);
assert.match(reserveProtectsHtml, /separate from this month’s extra-payoff recommendation/);
assert.doesNotMatch(reserveProtectsHtml, /Monthly gap to break even/);

uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'RECOMMENDED',
  strategyKey: 'avalanche',
  strategyTitle: 'Avalanche (highest APR first)',
  why: 'Avalanche applies the estimated monthly extra to the highest-APR debt first.',
  monthlyExtra: 250,
  firstExtraDebt: 'High APR Card',
  nextMilestone: { name: 'High APR Card', monthKey: '2027-08', monthIndex: 11 },
  debtFreeMonthKey: '2027-08',
  debtFreeWithinHorizon: true,
  totalInterest: 500,
  extraIsAffordable: null,
  bonusesIncluded: false,
  protection: {
    recurringIncomeMonthly: 4000,
    recurringBillsMonthly: 1000,
    debtMinimumsMonthly: 500,
    surplusBeforeReserve: 2500,
    requiredReserveAmount: 1000,
    usableCashAfterBuffers: 5000
  },
  comparison: {
    recommendedStrategyKey: 'avalanche',
    baselineLabel: 'Minimum payments only',
    assumptions: ['Minimums stay at the current recorded amount.'],
    scenarioBonuses: { included: false, events: [] },
    strategies: {
      minimum_only: {
        strategy: 'minimum_only',
        debtFreeWithinHorizon: true,
        debtFreeMonthKey: '2028-03',
        debtFreeMonthIndex: 18,
        totalInterest: 900,
        interestVsBaselineLabel: 'Same interest as baseline.',
        monthlyExtra: 250,
        payoffOrder: [{ name: 'High APR Card', monthKey: '2028-03', monthIndex: 18 }],
        extraPriorityOrder: []
      },
      avalanche: {
        strategy: 'avalanche',
        debtFreeWithinHorizon: true,
        debtFreeMonthKey: '2027-08',
        debtFreeMonthIndex: 11,
        totalInterest: 500,
        interestVsBaselineLabel: '$400.00 less interest than baseline.',
        monthlyExtra: 250,
        payoffOrder: [{ name: 'High APR Card', monthKey: '2027-08', monthIndex: 11 }],
        extraPriorityOrder: ['High APR Card']
      },
      snowball: {
        strategy: 'snowball',
        debtFreeWithinHorizon: true,
        debtFreeMonthKey: '2027-09',
        debtFreeMonthIndex: 12,
        totalInterest: 980,
        interestVsBaselineLabel: '$80.00 more interest than baseline.',
        monthlyExtra: 250,
        payoffOrder: [{ name: 'Low APR Card', monthKey: '2027-09', monthIndex: 12 }],
        extraPriorityOrder: ['Low APR Card']
      }
    }
  }
}, supportedExtraUi);
const recommendationHtml = debtOverviewPageHtml_();
assert.match(recommendationHtml, /<p class="debt-payoff-recommendation-amount"><strong>\$250\.00<\/strong><\/p>/);
assert.match(recommendationHtml, /Pay extra this month using Avalanche/);
assert.doesNotMatch(recommendationHtml, /Pay an extra \$250\.00 this month/);
assert.doesNotMatch(recommendationHtml, /Monthly gap to break even/);
assert.doesNotMatch(recommendationHtml, /cannot identify a safe reduction/);
assert.doesNotMatch(recommendationHtml, /Supported monthly extra/);
assert.doesNotMatch(recommendationHtml, /Use this amount in a what-if/);
assert.doesNotMatch(recommendationHtml, /<button/);
assert.doesNotMatch(recommendationHtml, /optional hypothetical scenario/);
assert.match(recommendationHtml, /<details class="debt-payoff-details">[\s\S]*<summary>How this was calculated<\/summary>/);
assert.match(recommendationHtml, /<summary>Monthly income and commitments<\/summary>/);
assert.match(recommendationHtml, /<summary>Variable bills<\/summary>/);
assert.doesNotMatch(recommendationHtml, /debt-payoff-nested-details[^>]*\sopen/);
assert.doesNotMatch(recommendationHtml, /not a guarantee of affordability/);
assert.match(recommendationHtml, /not treated as \$0/);
assert.match(recommendationHtml, /Income, commitments, and reserve protection/);
assert.match(recommendationHtml, /YTD window: 2026-01 through 2026-09/);
assert.equal((recommendationHtml.match(/Variable bills marked Varies use a YTD running average/g) || []).length, 1);
assert.doesNotMatch(recommendationHtml, /Annual or seasonal costs can make this average swing/);
assert.match(recommendationHtml, /<th scope="col">Bill<\/th>[\s\S]*<th scope="col" class="debt-payoff-num">YTD total<\/th>[\s\S]*<th scope="col" class="debt-payoff-num">Months<\/th>[\s\S]*<th scope="col" class="debt-payoff-num">Monthly average<\/th>/);
assert.match(recommendationHtml, /PG&amp;E[\s\S]*\$1,200\.00[\s\S]*9[\s\S]*\$133\.33/);
assert.match(recommendationHtml, /debt-payoff-comparison-row--recommended/);
assert.match(recommendationHtml, /debt-payoff-recommended-label/);
assert.match(recommendationHtml, /High APR Card/);
uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'RECOMMENDED',
  strategyKey: 'avalanche',
  strategyTitle: 'Avalanche (highest APR first)',
  monthlyExtra: 250,
  nextDollar: {
    state: 'RECOMMENDED',
    actionKey: 'PAY_HIGH_APR_DEBT',
    actionTitle: 'Pay high-APR debt',
    amount: 250,
    firstTarget: 'High APR Card',
    why: 'Avalanche applies this extra to the highest-APR non-mortgage debt first.',
    liquidity: 'The extra leaves cash and is not kept as a reserve.',
    outcome: 'Modeled interest is $400.00 less interest than baseline.',
    horizonLabel: '600-month payoff forecast',
    alternatives: [{
      key: 'PAY_HIGH_APR_DEBT',
      title: 'Pay high-APR debt',
      status: 'READY',
      why: 'Highest-APR extra reduces modeled interest.',
      liquidity: 'The extra leaves cash.',
      outcome: 'Modeled interest savings.'
    }, {
      key: 'KEEP_CASH',
      title: 'Keep the money in cash',
      status: 'READY',
      why: 'Cash yield is not modeled.',
      liquidity: 'The extra stays available as cash.',
      outcome: 'No growth is modeled (CASH_YIELD_DATA_REQUIRED).'
    }, {
      key: 'PAY_MORTGAGE',
      title: 'Pay extra toward a mortgage',
      status: 'NOT_APPLICABLE',
      why: 'No mortgage was identified.',
      location: 'Assets & Liabilities → Debt accounts'
    }, {
      key: 'INVEST',
      title: 'Invest',
      status: 'CONDITIONAL',
      missingAssumption: 'Expected Annual Return % is missing or blank.',
      location: 'Planning → Retirement'
    }],
    assumptions: ['Cash APY is not invented.'],
    missingAssumptions: [{ reason: 'Cash accounts do not yet store an authoritative APY for this comparison.' }]
  },
  comparison: {
    recommendedStrategyKey: 'avalanche',
    assumptions: ['Minimums stay at the current recorded amount.'],
    strategies: {
      minimum_only: {
        strategy: 'minimum_only',
        debtFreeWithinHorizon: true,
        debtFreeMonthKey: '2028-03',
        totalInterest: 900,
        interestVsBaselineLabel: 'Same interest as baseline.',
        monthlyExtra: 250,
        payoffOrder: [],
        extraPriorityOrder: []
      },
      avalanche: {
        strategy: 'avalanche',
        debtFreeWithinHorizon: true,
        debtFreeMonthKey: '2027-08',
        totalInterest: 500,
        interestVsBaselineLabel: '$400.00 less interest than baseline.',
        monthlyExtra: 250,
        payoffOrder: [{ name: 'High APR Card', monthKey: '2027-08' }],
        extraPriorityOrder: ['High APR Card']
      },
      snowball: {
        strategy: 'snowball',
        debtFreeWithinHorizon: true,
        debtFreeMonthKey: '2027-09',
        totalInterest: 980,
        interestVsBaselineLabel: '$80.00 more interest than baseline.',
        monthlyExtra: 250,
        payoffOrder: [],
        extraPriorityOrder: []
      }
    }
  }
}, supportedExtraUi);
const nextDollarHtml = recommendationWrap.innerHTML;
assert.match(nextDollarHtml, /Pay extra this month using Avalanche/);
assert.match(nextDollarHtml, /<p class="debt-payoff-recommendation-amount"><strong>\$250\.00<\/strong><\/p>/);
assert.doesNotMatch(nextDollarHtml, /Pay an extra \$250\.00 this month/);
assert.match(nextDollarHtml, /<strong>Liquidity:<\/strong>/);
assert.match(nextDollarHtml, /<strong>Estimated outcome:<\/strong>/);
assert.match(nextDollarHtml, /Horizon: 600-month payoff forecast/);
assert.match(nextDollarHtml, /<summary>Compare other uses of this extra<\/summary>/);
assert.match(nextDollarHtml, /Keep the money in cash/);
assert.match(nextDollarHtml, /CASH_YIELD_DATA_REQUIRED/);
assert.match(nextDollarHtml, /Planning → Retirement/);
assert.match(nextDollarHtml, /<summary>Avalanche, snowball, and minimum-only details<\/summary>/);
assert.doesNotMatch(nextDollarHtml, /id="planning_tool_/);
assert.doesNotMatch(recommendationHtml, /Annualized monthly equivalent/);
assert.doesNotMatch(recommendationHtml, /Cisco annual bonuses/);
assert.doesNotMatch(recommendationHtml, /Three identical \$0-extra/);

uiContext.renderDebtPayoffScenarioBonusForm_({
  payments: [
    { name: 'Cisco Mid Year Bonus', known: true, amount: 12000, included: true },
    { name: 'Cisco End Year Bonus', known: true, amount: 4500, included: true }
  ],
  reviewReasons: [],
  annualizedMonthlyEquivalent: 1375,
  countedInRecurringIncomeMonthly: false,
  countedInReserve: false
});
const bonusHtml = bonusRowsWrap.innerHTML;
assert.match(bonusHtml, /data-bonus-include/);
assert.match(bonusHtml, /data-bonus-month/);
assert.match(bonusHtml, /data-bonus-year/);
assert.match(bonusHtml, /data-bonus-repeat value="once"/);
assert.match(bonusHtml, /data-bonus-repeat value="annual"/);
assert.match(bonusHtml, /\$12,000\.00[\s\S]*per year/);
assert.doesNotMatch(bonusHtml, /Annualized monthly equivalent/);
assert.doesNotMatch(bonusHtml, /not recurring monthly income|not cash available each month|90-day cash reserve/);

uiContext.renderDebtPayoffStrategyComparison_({
  householdComparisonComplete: true,
  baselineLabel: 'Minimum payments only',
  blockers: [],
  assumptions: ['Minimums stay at the current recorded amount for the forecast.'],
  scenarioBonuses: {
    included: true,
    events: [{
      name: 'Cisco Mid Year Bonus',
      monthKey: '2026-10',
      amount: 12000,
      repeat: 'once'
    }]
  },
  strategies: {
    minimum_only: {
      strategy: 'minimum_only',
      debtFreeWithinHorizon: true,
      debtFreeMonthKey: '2028-03',
      debtFreeMonthIndex: 18,
      totalInterest: 900,
      interestVsBaselineLabel: 'Same interest as baseline.',
      monthlyExtra: 0,
      payoffOrder: [{ name: 'Card', monthKey: '2028-03', monthIndex: 18 }],
      extraPriorityOrder: []
    },
    avalanche: {
      strategy: 'avalanche',
      debtFreeWithinHorizon: true,
      debtFreeMonthKey: '2027-08',
      debtFreeMonthIndex: 11,
      totalInterest: 500,
      interestVsBaselineLabel: '$400.00 less interest than baseline.',
      monthlyExtra: 250,
      payoffOrder: [{ name: 'Card', monthKey: '2027-08', monthIndex: 11 }],
      extraPriorityOrder: ['Card']
    },
    snowball: {
      strategy: 'snowball',
      debtFreeWithinHorizon: true,
      debtFreeMonthKey: '2027-09',
      debtFreeMonthIndex: 12,
      totalInterest: 980,
      interestVsBaselineLabel: '$80.00 more interest than baseline.',
      monthlyExtra: 250,
      payoffOrder: [{ name: 'Card', monthKey: '2027-09', monthIndex: 12 }],
      extraPriorityOrder: ['Card']
    }
  }
});
const resultsHtml = resultsWrap.innerHTML;
assert.match(resultsHtml, /<th scope="col">Debt-free<\/th>/);
assert.match(resultsHtml, /<th scope="col" class="debt-payoff-num">Total interest<\/th>/);
assert.match(resultsHtml, /<th scope="col" class="debt-payoff-num">vs baseline<\/th>/);
assert.match(resultsHtml, /<tr class="debt-payoff-comparison-expand-row"><td colspan="4">/);
assert.doesNotMatch(resultsHtml, /<th scope="col">Details<\/th>/);
assert.ok(
  resultsHtml.indexOf('Debt-free') < resultsHtml.indexOf('Payoff order and allocation'),
  'debt-free month, interest, and signed difference must sit above collapsed payoff details'
);
assert.doesNotMatch(resultsHtml, /debt-payoff-recommended-label/);
assert.doesNotMatch(resultsHtml, /Payoff order and allocation[\s\S]{0,80}\sopen/);
assert.match(resultsHtml, /<summary>Payoff order and allocation<\/summary>/);
assert.match(resultsHtml, /<details class="debt-payoff-details debt-payoff-strategy-assumptions">[\s\S]*<summary>Calculation assumptions<\/summary>/);
assert.match(resultsHtml, /Selected bonus events/);
assert.doesNotMatch(resultsHtml, /Avalanche applies monthly extra and bonus payments highest APR first/);
assert.doesNotMatch(resultsHtml, /Annualized monthly equivalent/);
assert.doesNotMatch(resultsHtml, /aria-hidden="true"/);
assert.doesNotMatch(resultsHtml, /Hypothetical cash-flow result/,
  'typed extra and Cisco bonus comparison must stay unchanged when no cash-flow scenario is applied');
assert.doesNotMatch(resultsHtml, /Forward cash-flow and reserve timeline/,
  'the timeline must not appear on a typed-extra comparison unless Compare built one');

resultsWrap.innerHTML = '';
uiContext.renderDebtPayoffStrategyComparison_({
  householdComparisonComplete: true,
  baselineLabel: 'Minimum payments only',
  blockers: [],
  assumptions: [],
  cashFlowScenario: {
    applied: true,
    amount: 0,
    blocker: 'Hypothetical recurring surplus is not enough: usable cash after buffers still does not cover This Week’s canonical reserve, so extra stays $0.00.',
    baseline: { shortfall: 11128.24, surplus: -11128.24, amount: 0 },
    cashPicture: { shortfall: 0, surplus: 871.76 },
    usableCashAfterBuffers: 0,
    requiredReserveAmount: 44012.19,
    remainingAboveReserve: 0,
    policyFloorsPausedInScenario: false,
    oneTimeBonusIncome: 50000
  },
  cashFlowTimeline: {
    available: true,
    persisted: false,
    currentRecommendationUnchanged: true,
    earliestExtraKnown: false,
    earliestReason: 'Eligible cash is still below This Week’s canonical reserve floor at the end of the 36-month window, so no extra-payment start month is shown.',
    proceedsExcludedByDefault: true,
    months: [{
      monthKey: '2026-10',
      startingEligibleCash: 0,
      recurringSurplus: 871.76,
      reserveTarget: 44012.19,
      endingEligibleCash: 871.76,
      reservePass: false
    }],
    assumptions: ['This timeline reuses This Week’s canonical reserve floor and the existing cash-safety walk. It is not a second reserve formula.']
  },
  strategies: {
    minimum_only: {
      strategy: 'minimum_only',
      debtFreeWithinHorizon: false,
      totalInterest: 900,
      interestVsBaselineLabel: 'Same interest as baseline.',
      monthlyExtra: 0,
      payoffOrder: [],
      extraPriorityOrder: []
    },
    avalanche: {
      strategy: 'avalanche',
      debtFreeWithinHorizon: false,
      totalInterest: 900,
      interestVsBaselineLabel: 'Same interest as baseline.',
      monthlyExtra: 0,
      payoffOrder: [],
      extraPriorityOrder: []
    },
    snowball: {
      strategy: 'snowball',
      debtFreeWithinHorizon: false,
      totalInterest: 900,
      interestVsBaselineLabel: 'Same interest as baseline.',
      monthlyExtra: 0,
      payoffOrder: [],
      extraPriorityOrder: []
    }
  }
});
const cashFlowHtml = resultsWrap.innerHTML;
assert.match(cashFlowHtml, /Hypothetical cash-flow result/);
assert.match(cashFlowHtml, /Saved baseline: monthly shortfall \$11,128\.24/);
assert.match(cashFlowHtml, /This hypothetical: monthly surplus \$871\.76/);
assert.match(cashFlowHtml, /safe extra \$0\.00/);
assert.match(cashFlowHtml, /usable cash after buffers \$0\.00/);
assert.match(cashFlowHtml, /required reserve \$44,012\.19/);
assert.match(cashFlowHtml, /One-time bonus \$50,000\.00 is not recurring monthly income and is not in the 90-day reserve/);
assert.match(cashFlowHtml, /canonical reserve/);
assert.match(cashFlowHtml, /<th scope="col">Debt-free<\/th>/,
  'the existing payoff comparison table must still render after a cash-flow scenario');
assert.match(cashFlowHtml, /Forward cash-flow and reserve timeline/);
assert.match(cashFlowHtml, /not this month’s recommendation/);
assert.match(cashFlowHtml, /Starting eligible cash/);
assert.match(cashFlowHtml, /Does not pass/);
assert.match(cashFlowHtml, /Share-sale proceeds are \$0\.00 in this timeline/);

assert.match(projection, /function buildDebtPayoffHouseholdPlan_/);
assert.match(projection, /function getDebtPayoffHouseholdPlan/);
assert.match(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /rollReleasedPayments/);
assert.match(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /contractualPrincipalPayment/);
assert.match(projection, /function debtPayoffContractualPrincipalPayment_/);
assert.doesNotMatch(sliceFunction(projection, 'simulateDebtPayoffSchedule_'),
  /\.minimumPayment\s*=/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffHouseholdPlan_'),
  /400/);
assert.doesNotMatch(capital, /buildDebtPayoffHouseholdPlan_|getDebtPayoffHouseholdPlan/);
assert.doesNotMatch(rolling, /buildDebtPayoffHouseholdPlan_|getDebtPayoffHouseholdPlan/);
assert.doesNotMatch(thisWeekClient, /getDebtPayoffHouseholdPlan/);
assert.match(sliceFunction(client, 'formatDebtPayoffStrategyDate_'),
  /Incomplete — P&I versus escrow is not saved/);
assert.match(sliceFunction(client, 'formatDebtPayoffStrategyDate_'),
  /conditional estimate/);
assert.match(sliceFunction(client, 'formatDebtPayoffStrategyDate_'),
  /ongoing card-funded spending is not in projected balances/);
assert.doesNotMatch(sliceFunction(client, 'formatDebtPayoffStrategyDate_'),
  /Incomplete — mortgage payoff month is not reliable/);
assert.match(help, /Remaining contractual term is not required to show that estimate/);
assert.match(help, /If CREDIT_CARD household spending is not assigned to a debt/);
assert.match(help, /do not prove debt freedom/);
assert.match(help, /does not guess which card a merchant belongs to/);
assert.match(help, /March 2027 rate change/);
assert.match(help, /April 2027 P&amp;I change/);
assert.match(help, /hypothetical and not currently affordable/);
assert.doesNotMatch(help, /mortgage payoff month is flagged and is not shown as a reliable date/);
assert.match(plannerCore, /remainingTermKnown/);
assert.match(projection, /function debtPayoffModeledPayoffMonths_/);
assert.match(projection, /function applyDebtPayoffMortgageTimingFlags_/);
assert.match(projection, /function debtPayoffOmittedUnassignedCardSpend_/);
assert.match(projection, /function applyDebtPayoffOmittedCardSpendFlags_/);
assert.match(client, /function renderDebtPayoffHouseholdPlanHtml_/);
assert.match(client, /function runDebtPayoffHouseholdCustomOrder_/);
assert.match(sliceFunction(client, 'runDebtPayoffHouseholdCustomOrder_'),
  /getDebtPayoffHouseholdPlan\(/);
assert.match(help, /Keeping a paid-off debt’s payment improves monthly cash flow/);
assert.match(help, /does not improve cash flow until the rollover stops/);
assert.match(help, /payment relief is unknown rather than treating the full minimum as freed/);
assert.match(help, /full saved minimum is not applied to principal/);
assert.match(help, /payoff dates and interest are not reported as reliable/);
assert.match(help, /does not add \$400 to a mortgage/);
assert.match(body, /id="debtPayoff"/);
assert.doesNotMatch(body, /id="householdDebtPayoff"/);

function householdDebt(name, type, balance, apr, min, extras) {
  const row = usableDebt(name, balance, apr, min);
  row.type = type;
  row.originalName = name;
  extras = extras || {};
  Object.keys(extras).forEach(function(key) { row[key] = extras[key]; });
  return row;
}

const cardA = householdDebt('Card A', 'Credit Card', 20, 0, 20);
const cardB = householdDebt('Card B', 'Credit Card', 40, 0, 10);
const cardPlan = context.buildDebtPayoffHouseholdPlan_([cardA, cardB], {
  asOfDate: asOf,
  monthlyExtra: 0,
  extraIsSafe: false,
  reserveBreached: true
});
assert.equal(cardPlan.monthlyExtra, 0);
assert.equal(cardPlan.extraIsSafe, false);
assert.equal(cardPlan.proposedMortgageExtra, 0);
assert.equal(cardPlan.rolloverIsSafe, false);
assert.equal(cardPlan.cardMinimumsHeldConstant, true);
assert.equal(cardPlan.strategies.keep_cash.improvesMonthlyCashFlowOnRelease, true);
assert.equal(cardPlan.strategies.avalanche_roll.improvesMonthlyCashFlowOnRelease, false);
assert.equal(cardPlan.strategies.keep_cash.debtFreeMonthIndex, 4);
assert.equal(cardPlan.strategies.avalanche_roll.debtFreeMonthIndex, 2);
assert.ok(cardPlan.strategies.avalanche_roll.debtFreeMonthIndex <
  cardPlan.strategies.keep_cash.debtFreeMonthIndex,
  'rolling freed card minimums must finish sooner than keeping cash');
assert.equal(cardPlan.strategies.keep_cash.paymentReleases[0].disposition, 'household_cash');
assert.equal(cardPlan.strategies.keep_cash.paymentReleases[0].amount, 20);
assert.equal(cardPlan.strategies.keep_cash.paymentReleases[0].cashFlowStartsMonthIndex, 2);
assert.equal(cardPlan.strategies.avalanche_roll.paymentReleases[0].disposition, 'rolled_to_next');
assert.equal(cardPlan.strategies.avalanche_roll.paymentReleases[0].amount, 20);
assert.equal(cardPlan.strategies.keep_cash.hypothetical, true);
assert.equal(cardPlan.strategies.avalanche_roll.rolloverIsSafe, false);

const overlayNoRoll = context.compareDebtPayoffStrategies_([cardA, cardB], 0, { asOfDate: asOf });
assert.equal(overlayNoRoll.strategies.avalanche.totalInterest,
  overlayNoRoll.strategies.minimum_only.totalInterest,
  'optional overlay avalanche must not roll freed minimums');
assert.equal(overlayNoRoll.strategies.avalanche.debtFreeMonthIndex,
  overlayNoRoll.strategies.minimum_only.debtFreeMonthIndex);

const missingPi = householdDebt(
  'Bank of America Loan - Lake Tahoe House', 'Loan', 200000, 4, 1500, {
    linkedProperty: 'Lake Tahoe House'
  });
const carLoan = householdDebt('Car Loan', 'Loan', 8000, 6, 250);
const householdHeloc = householdDebt('HELOC', 'HELOC', 12000, 8, 100);
const mtbSavedApr = 6.875;
const mtb = householdDebt('MTB Bank - MO 4 Plex', 'Loan', 101450.59, mtbSavedApr, 2047.21, {
  linkedProperty: 'MO 4 Plex',
  escrowPayment: 873.73,
  escrowKnown: true,
  remainingTermMonths: 119,
  remainingTermKnown: true,
  unverifiedTaxInsuranceAmount: 1485.20
});
const householdDebts = [cardA, cardB, carLoan, householdHeloc, missingPi, mtb];
const noSafePlan = context.buildDebtPayoffHouseholdPlan_(householdDebts, {
  asOfDate: asOf,
  monthlyExtra: 0,
  extraIsSafe: false,
  reserveBreached: true,
  targetOrder: ['MTB Bank - MO 4 Plex'],
  monthlyDeficit: 11208.12,
  usableCashAfterBuffers: 0,
  requiredReserveAmount: 29933.26
});
assert.equal(noSafePlan.monthlyExtra, 0);
assert.equal(noSafePlan.extraIsSafe, false);
assert.equal(noSafePlan.reserveBreached, true);
assert.equal(noSafePlan.rolloverIsSafe, false);
assert.equal(noSafePlan.proposedMortgageExtra, 0);
assert.equal(noSafePlan.mortgageExtraHypothetical, false);
assert.equal(noSafePlan.modeledDebtNames.join('|'),
  'Card A|Card B|Car Loan|HELOC|Bank of America Loan - Lake Tahoe House|MTB Bank - MO 4 Plex');
assert.equal(Number((2047.21 - 873.73).toFixed(2)), 1173.48);
const mtbRecon = noSafePlan.mortgageReconciliations.filter(function(row) {
  return row.name === 'MTB Bank - MO 4 Plex';
})[0];
assert.equal(mtbRecon.savedBalance, 101450.59);
assert.equal(mtbRecon.savedApr, mtbSavedApr);
assert.equal(mtbRecon.savedApr, mtb.interestRate,
  'planner must use the saved CashCompass APR, not a substituted fixture');
assert.equal(mtbRecon.savedMinimum, 2047.21);
assert.equal(mtbRecon.escrowPayment, 873.73);
assert.equal(mtbRecon.derivedPrincipalAndInterest, 1173.48);
assert.equal(mtbRecon.remainingTermMonths, 119);
assert.equal(mtbRecon.amortizedPayment,
  context.debtPayoffAmortizingPayment_(101450.59, mtbSavedApr, 119));
assert.notEqual(Number(mtbRecon.amortizedPayment.toFixed(2)), 1173.48);
assert.ok(Math.abs(mtbRecon.amortizedPayment - 1173.48) > 4 &&
  Math.abs(mtbRecon.amortizedPayment - 1173.48) < 6,
  'saved APR and 119 remaining payments should flag the roughly $5/month P&I mismatch');
assert.equal(mtbRecon.mismatch, true,
  'saved APR and 119 remaining payments must not silently overwrite derived P&I');
assert.equal(mtbRecon.savedValuesUnchanged, true);
assert.equal(mtbRecon.ignoredUnverifiedAmounts[0].amount, 1485.2);
assert.match(mtbRecon.ignoredUnverifiedAmounts[0].reason, /not treated as a monthly escrow/);
assert.equal(
  context.debtPayoffContractualPrincipalPayment_(mtb).amount,
  1173.48
);
assert.equal(
  context.debtPayoffContractualPrincipalPayment_(missingPi).known,
  false
);
assert.equal(context.debtPayoffContractualPrincipalPayment_(carLoan).amount, 250);

assert.equal(noSafePlan.householdComparisonComplete, false);
assert.equal(noSafePlan.mortgageProjectionComplete, false);
assert.equal(noSafePlan.incompleteMortgages.map(function(row) { return row.name; }).join('|'),
  'Bank of America Loan - Lake Tahoe House');
assert.equal(noSafePlan.strategies.keep_cash.projectionIncomplete, true);
assert.equal(noSafePlan.strategies.keep_cash.totalInterestReliable, false);
assert.equal(noSafePlan.strategies.keep_cash.totalInterest, null);
assert.equal(noSafePlan.strategies.keep_cash.debtFreeMonthIndex, null);
assert.equal(noSafePlan.strategies.keep_cash.debtFreeWithinHorizon, false);
const unknownRelease = noSafePlan.strategies.keep_cash.paymentReleases.filter(function(row) {
  return row.name === 'Bank of America Loan - Lake Tahoe House';
})[0];
assert.equal(unknownRelease, undefined,
  'missing P&I must not invent a mortgage payoff date or interest total');
assert.ok(noSafePlan.strategies.keep_cash.remainingDebtNames.indexOf(
  'Bank of America Loan - Lake Tahoe House') >= 0);
const mtbRelease = noSafePlan.strategies.keep_cash.paymentReleases.filter(function(row) {
  return row.name === 'MTB Bank - MO 4 Plex';
})[0];
assert.equal(mtbRelease.amountKnown, true);
assert.equal(mtbRelease.amount, 1173.48);
assert.equal(mtbRelease.continuingEscrow, 873.73);
assert.equal(mtbRelease.disposition, 'household_cash');
assert.equal(mtbRelease.timingReliable, false,
  'MTB payoff month must stay a conditional current-APR/P&I scenario, not a lender forecast');
assert.equal(mtbRelease.conditionalEstimate, true);
assert.ok(mtbRelease.monthKey,
  'saved P&I, APR, and balance must still produce a calculated payoff month');
assert.ok(mtbRelease.cashFlowStartsMonthKey,
  'missing remaining-term agreement must not hide the calculated release month');
const carRelease = noSafePlan.strategies.keep_cash.paymentReleases.filter(function(row) {
  return row.name === 'Car Loan';
})[0];
assert.equal(carRelease.amount, 250);
assert.equal(carRelease.amountKnown, true);
const helocRelease = noSafePlan.strategies.keep_cash.paymentReleases.filter(function(row) {
  return row.name === 'HELOC';
})[0];
assert.equal(helocRelease.amount, 100);

const rolledUnknown = noSafePlan.strategies.avalanche_roll.paymentReleases.filter(function(row) {
  return row.name === 'Bank of America Loan - Lake Tahoe House';
})[0];
assert.equal(rolledUnknown, undefined,
  'missing P&I must not assume the full mortgage payment is rolled or paid off');
assert.equal(noSafePlan.strategies.avalanche_roll.projectionIncomplete, true);
assert.equal(noSafePlan.strategies.avalanche_roll.totalInterest, null);

assert.equal(noSafePlan.strategies.custom_order.extraPriorityOrder[0],
  'MTB Bank - MO 4 Plex');
assert.equal(noSafePlan.strategies.custom_order.hypothetical, true);
assert.equal(noSafePlan.strategies.custom_order.rolloverIsSafe, false);
assert.match(noSafePlan.assumptions.join(' '), /does not add \$400/);
assert.match(noSafePlan.assumptions.join(' '), /not labeled safe/);

const recWithPlan = context.buildDebtPayoffMonthlyRecommendation_(householdDebts, {
  available: true,
  amount: 0,
  deficit: true,
  reserveProtects: false,
  futureReserveProtects: true,
  cashSafety: { reason: 'Reserve would be breached.', reduced: true },
  components: {
    recurringIncomeMonthly: 1000,
    recurringBillsMonthly: 500,
    debtMinimumsMonthly: 11708.12
  },
  recurringSurplusBeforeReserve: -11208.12,
  usableCashAfterBuffers: 0,
  requiredReserveAmount: 29933.26
}, { asOfDate: asOf });
assert.equal(recWithPlan.monthlyExtra, 0);
assert.equal(recWithPlan.householdPlan.monthlyExtra, 0);
assert.equal(recWithPlan.householdPlan.extraIsSafe, false);
assert.equal(recWithPlan.householdPlan.reserveBreached, true);
assert.equal(recWithPlan.householdPlan.rolloverIsSafe, false);
assert.equal(recWithPlan.householdPlan.monthlyDeficit, 11208.12);
assert.equal(recWithPlan.householdPlan.usableCashAfterBuffers, 0);
assert.equal(recWithPlan.householdPlan.requiredReserveAmount, 29933.26);
assert.doesNotMatch(recWithPlan.householdPlan.assumptions.join(' '), /\$11,208\.12/);
assert.match(recWithPlan.householdPlan.assumptions.join(' '), /\$0\.00 usable cash/);
assert.match(recWithPlan.householdPlan.assumptions.join(' '), /\$29,933\.26/);
assert.match(recWithPlan.householdPlan.assumptions.join(' '), /hypothetical and not currently affordable/);
assert.match(recWithPlan.householdPlan.assumptions.join(' '), /how the current deficit is funded/);

const householdHtmlContext = vm.createContext({
  Date, Math, Number, String, Array, Object, JSON, isFinite,
  escapeHtml: function(value) { return String(value || ''); },
  fmtCurrency: function(n) {
    const num = Number(n);
    if (!isFinite(num)) return '—';
    const sign = num < 0 ? '-' : '';
    return sign + '$' + Math.abs(num).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },
  __debtPayoffHouseholdPlanMeta_: null
});
vm.runInContext(
  sliceFunction(client, 'debtPayoffStrategyTitle_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffInterestVsBaseline_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffStrategyDate_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffStrategyOrder_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffPriority_') +
  '\n' + sliceFunction(client, 'debtPayoffComparisonValueClass_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdPlanHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdAssumptionsHtml_') +
  '\n' + sliceFunction(client, 'debtPayoffLowestModeledInterestKey_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdComparisonHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdComparisonCard_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffHouseholdInterest_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffComparisonInterest_') +
  '\n' + sliceFunction(client, 'debtPayoffComparisonCashFlowLabel_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffComparisonDetailsHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffOverlayAllocationDetail_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffComparisonTableHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdReleasesHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdCustomOrderHtml_') +
  '\n' + sliceFunction(client, 'renderDebtPayoffHouseholdStrategyCard_') +
  '\n' + sliceFunction(client, 'formatDebtPayoffPaymentReleasesHtml_'),
  householdHtmlContext
);
const householdHtml = householdHtmlContext.renderDebtPayoffHouseholdPlanHtml_(noSafePlan);
assert.match(householdHtml, /Household payoff strategy comparison/);
assert.doesNotMatch(householdHtml, /Current extra remains \$0\.00/);
assert.match(householdHtml, /not labeled safe/);
assert.match(householdHtml, /does not improve cash flow until the rollover stops/);
assert.match(householdHtml, /Hypothetical first target/);
assert.match(householdHtml, /MTB Bank - MO 4 Plex/);
assert.match(householdHtml, /does not add \$400/);
assert.match(householdHtml, /Mortgage payoff dates and interest are incomplete/);
assert.match(householdHtml, /Bank of America Loan - Lake Tahoe House/);
assert.match(householdHtml, /not applied to principal/);
assert.match(householdHtml, /required calculation input is missing/);
assert.match(householdHtml, /conditional estimate/);
assert.match(householdHtml, /March 2027 rate change/);
assert.match(householdHtml, /April 2027 P&(?:amp;)?I change/);
assert.doesNotMatch(householdHtml, /\$11,208\.12/);
assert.match(householdHtml, /\$0\.00 usable cash/);
assert.match(householdHtml, /\$29,933\.26/);
assert.match(householdHtml, /hypothetical and not currently affordable/);
assert.match(householdHtml, /required payments continue/);
assert.match(householdHtml, /released payments can be rolled/);
assert.match(householdHtml, /how the current deficit is funded/);
assert.match(householdHtml, /future new borrowing/);
assert.match(householdHtml, /<table class="debt-payoff-comparison">/);
assert.match(householdHtml, /<caption>Household payoff comparison<\/caption>/);
assert.match(householdHtml, /<th scope="col">Debt-free<\/th>/);
assert.match(householdHtml, /<th scope="col" class="debt-payoff-num">Vs keep-cash<\/th>/);
assert.match(householdHtml, /debt-payoff-comparison-value/);
assert.match(householdHtml, /<tbody class="debt-payoff-comparison-strategy">/);
assert.match(householdHtml, /<tr class="debt-payoff-comparison-expand-row"><td colspan="4">/);
assert.doesNotMatch(householdHtml, /<th scope="col">Details<\/th>/);
assert.doesNotMatch(householdHtml, /data-label="Details"/);
assert.match(householdHtml, /debt-payoff-tone-conditional/);
assert.doesNotMatch(householdHtml, /debt-payoff-tone-available/);
assert.equal(
  (householdHtml.match(/<summary>Payment releases and payoff order<\/summary>/g) || []).length,
  3
);
assert.doesNotMatch(householdHtml, /Payment releases and payoff order[\s\S]{0,80}\sopen/);
assert.equal((householdHtml.match(/debt-payoff-comparison-expand-row/g) || []).length, 3);
assert.doesNotMatch(householdHtml, /<summary>Per-debt payment releases<\/summary>/);
assert.doesNotMatch(householdHtml, /debt-payoff-recommended-label/);
assert.match(householdHtml, /<summary>Other modeled strategies<\/summary>/);
assert.doesNotMatch(householdHtml, /debt-payoff-household-alternatives[^>]*\sopen/);
assert.doesNotMatch(householdHtml, /Lowest modeled interest/);
assert.doesNotMatch(householdHtml, /Hypothetical\. Not currently affordable\. Not labeled safe/);
function fakeHouseholdCompareRow_(key, interest) {
  return {
    planKey: key,
    totalInterest: interest,
    totalInterestReliable: true,
    projectionIncomplete: false,
    hypothetical: true,
    debtFreeWithinHorizon: true,
    debtFreeMonthKey: '2036-10',
    debtFreeMonthIndex: 120,
    payoffOrder: [],
    paymentReleases: [],
    extraPriorityOrder: [],
    interestVsBaselineLabel: 'Same interest as keep-cash.'
  };
}
const avalancheLeaderHtml = householdHtmlContext.renderDebtPayoffHouseholdComparisonHtml_({
  extraIsSafe: false,
  strategies: {
    keep_cash: fakeHouseholdCompareRow_('keep_cash', 900),
    avalanche_roll: fakeHouseholdCompareRow_('avalanche_roll', 500),
    snowball_roll: fakeHouseholdCompareRow_('snowball_roll', 700)
  }
});
assert.match(avalancheLeaderHtml,
  /Highest APR first, roll released payments[\s\S]*Lowest modeled interest/);
assert.match(avalancheLeaderHtml, /Conditional lowest-interest scenario/);
assert.match(avalancheLeaderHtml, /Not affordable or recommended for this month under current facts/);
assert.match(avalancheLeaderHtml, /<summary>Other modeled strategies<\/summary>/);
assert.doesNotMatch(avalancheLeaderHtml, /debt-payoff-household-alternatives[^>]*\sopen/);
assert.doesNotMatch(avalancheLeaderHtml, /debt-payoff-recommended-label/);
assert.doesNotMatch(avalancheLeaderHtml, /debt-payoff-tone-available/);
assert.match(avalancheLeaderHtml.split('<summary>Other modeled strategies</summary>')[1] || '',
  /Minimum payments, keep released cash/);
assert.match(avalancheLeaderHtml.split('<summary>Other modeled strategies</summary>')[1] || '',
  /Smallest balance first, roll released payments/);
assert.doesNotMatch(avalancheLeaderHtml.split('<summary>Other modeled strategies</summary>')[0],
  /Smallest balance first, roll released payments/);
const snowballLeaderHtml = householdHtmlContext.renderDebtPayoffHouseholdComparisonHtml_({
  extraIsSafe: false,
  strategies: {
    keep_cash: fakeHouseholdCompareRow_('keep_cash', 900),
    avalanche_roll: fakeHouseholdCompareRow_('avalanche_roll', 700),
    snowball_roll: fakeHouseholdCompareRow_('snowball_roll', 500)
  }
});
assert.match(snowballLeaderHtml,
  /Smallest balance first, roll released payments[\s\S]*Lowest modeled interest/);
assert.doesNotMatch(snowballLeaderHtml.split('<summary>Other modeled strategies</summary>')[0],
  /Highest APR first, roll released payments/);
const safeCompareHtml = householdHtmlContext.renderDebtPayoffHouseholdComparisonHtml_({
  extraIsSafe: true,
  strategies: {
    keep_cash: fakeHouseholdCompareRow_('keep_cash', 900),
    avalanche_roll: fakeHouseholdCompareRow_('avalanche_roll', 500),
    snowball_roll: fakeHouseholdCompareRow_('snowball_roll', 700)
  }
});
assert.doesNotMatch(safeCompareHtml, /Other modeled strategies/);
assert.doesNotMatch(safeCompareHtml, /Lowest modeled interest/);
assert.equal((safeCompareHtml.match(/debt-payoff-comparison-strategy/g) || []).length, 3);
assert.equal((householdHtml.match(/March 2027/g) || []).length, 1);
assert.equal((householdHtml.match(/April 2027/g) || []).length, 1);
assert.doesNotMatch(householdHtml, /Some mortgage payoff dates are not reliable/);
assert.doesNotMatch(householdHtml, /Remaining term is not saved/);
assert.doesNotMatch(householdHtml, /values were not changed/);
const householdReleaseHtml = householdHtmlContext.formatDebtPayoffPaymentReleasesHtml_(
  noSafePlan.strategies.keep_cash);
assert.match(householdReleaseHtml, /MTB Bank - MO 4 Plex/);
assert.ok(mtbRelease.cashFlowStartsMonthKey);
assert.match(householdReleaseHtml, new RegExp('starting ' + mtbRelease.cashFlowStartsMonthKey));
assert.doesNotMatch(householdReleaseHtml, /Remaining term is not saved/);
assert.doesNotMatch(householdReleaseHtml, /values were not changed/);
assert.doesNotMatch(householdHtml, /future rate of/);
assert.doesNotMatch(householdHtml, /future P&amp;I of/);

const mtbMonth1 = context.simulateDebtPayoffSchedule_([mtb], 0, 'minimum_only', {
  asOfDate: asOf,
  horizonMonths: 1
});
const mtbWorking = context.copyDebtPayoffScenarioWorkingDebts_([mtb])[0];
assert.equal(mtbWorking.interestRate, mtbSavedApr,
  'working copy must keep the saved CashCompass APR');
assert.equal(mtbWorking.contractualPrincipalPayment, 1173.48);
const mtbMonth1Interest = context.debtPayoffScenarioMonthlyInterest_(
  mtbWorking.balance, mtbWorking.interestRate);
assert.equal(mtbMonth1.remainingBalance,
  Number((mtbWorking.balance + mtbMonth1Interest - 1173.48).toFixed(2)),
  'month-1 mortgage principal must use derived P&I, not the full payment');
assert.notEqual(mtbMonth1.remainingBalance,
  Number((mtbWorking.balance + mtbMonth1Interest - 2047.21).toFixed(2)),
  'escrow must never be applied to mortgage principal');
assert.equal(mtbMonth1.projectionIncomplete, false);
assert.equal(mtbMonth1.totalInterestReliable, true);
assert.ok(mtbMonth1.totalInterest > 0);

const mtbAsOf = new Date(2026, 10, 9);
assert.equal(context.debtPayoffScenarioMonthKey_(mtbAsOf, 1), '2026-11');
assert.equal(context.debtPayoffScenarioMonthKey_(mtbAsOf, 119), '2036-09');
assert.equal(context.debtPayoffScenarioMonthKey_(mtbAsOf, 120), '2036-10');
assert.equal(context.debtPayoffScenarioMonthKey_(mtbAsOf, 121), '2036-11');
const mtbConfirmedSim = context.simulateDebtPayoffSchedule_([mtb], 0, 'minimum_only', {
  asOfDate: mtbAsOf,
  horizonMonths: 180
});
assert.equal(mtbConfirmedSim.payoffOrder[0].monthIndex, 120,
  'saved P&I $1,173.48 at 6.875% needs 120 months, not the lender 119');
assert.equal(mtbConfirmedSim.payoffOrder[0].monthKey, '2036-10');
assert.equal(mtbConfirmedSim.paymentReleases[0].cashFlowStartsMonthIndex, 121,
  'release display is payoff month + 1, which is November 2036 from a November 2026 as-of');
assert.equal(mtbConfirmedSim.paymentReleases[0].cashFlowStartsMonthKey, '2036-11');
assert.equal(
  context.debtPayoffBalanceAfterScheduledPayments_(101450.59, mtbSavedApr, 1173.48, 119),
  811.55
);
assert.equal(
  Number(context.debtPayoffAmortizingPayment_(101450.59, mtbSavedApr, 119).toFixed(2)),
  1178.26
);
assert.notEqual(1178.26, 1173.48);

const mtbTimingPlan = context.buildDebtPayoffHouseholdPlan_([mtb], {
  asOfDate: mtbAsOf,
  monthlyExtra: 0,
  extraIsSafe: false,
  reserveBreached: true
});
const mtbTimingRecon = mtbTimingPlan.mortgageReconciliations[0];
assert.equal(mtbTimingRecon.savedApr, mtbSavedApr);
assert.equal(mtbTimingRecon.savedBalance, 101450.59);
assert.equal(mtbTimingRecon.savedMinimum, 2047.21);
assert.equal(mtbTimingRecon.derivedPrincipalAndInterest, 1173.48);
assert.equal(mtbTimingRecon.remainingTermMonths, 119);
assert.equal(mtbTimingRecon.modeledPayoffMonths, 120);
assert.equal(mtbTimingRecon.leftoverAfterRemainingTerm, 811.55);
assert.equal(Number(mtbTimingRecon.amortizedPayment.toFixed(2)), 1178.26);
assert.equal(mtbTimingRecon.savedLastPaymentMonthKey, '2036-09');
assert.equal(mtbTimingRecon.modeledPayoffMonthKey, '2036-10');
assert.equal(mtbTimingRecon.modeledReleaseMonthKey, '2036-11');
assert.equal(mtbTimingRecon.mismatch, true);
assert.equal(mtbTimingRecon.conditionalEstimate, true);
assert.equal(mtbTimingRecon.payoffTimingReliable, false);
assert.equal(mtbTimingRecon.rateResetNotModeled, true);
assert.match(mtbTimingRecon.rateResetCaveat, /March 2027 rate change/);
assert.match(mtbTimingRecon.rateResetCaveat, /April 2027 P&I change/);
assert.equal(mtbTimingRecon.savedValuesUnchanged, true);
const mtbTimingRelease = mtbTimingPlan.strategies.keep_cash.paymentReleases[0];
assert.equal(mtbTimingRelease.timingReliable, false);
assert.equal(mtbTimingRelease.conditionalEstimate, true);
assert.equal(mtbTimingRelease.modeledMonthIndex, 120);
assert.equal(mtbTimingRelease.modeledCashFlowStartsMonthIndex, 121);
assert.equal(mtbTimingRelease.modeledCashFlowStartsMonthKey, '2036-11');
assert.equal(mtbTimingRelease.monthIndex, 120);
assert.equal(mtbTimingRelease.monthKey, '2036-10');
assert.equal(mtbTimingRelease.cashFlowStartsMonthIndex, 121);
assert.equal(mtbTimingRelease.cashFlowStartsMonthKey, '2036-11');
assert.equal(mtbTimingRelease.amount, 1173.48);
assert.equal(mtbTimingPlan.strategies.keep_cash.payoffTimingReliable, false);
assert.equal(mtbTimingPlan.strategies.keep_cash.mortgageDatesAreConditional, true);
assert.equal(mtbTimingPlan.strategies.keep_cash.debtFreeMonthKey, '2036-10');
assert.equal(mtbTimingPlan.strategies.keep_cash.debtFreeMonthIndex, 120);
const mtbTimingHtml = householdHtmlContext.renderDebtPayoffHouseholdPlanHtml_(mtbTimingPlan);
assert.match(mtbTimingHtml, /conditional estimate/);
assert.match(mtbTimingHtml, /March 2027 rate change/);
assert.match(mtbTimingHtml, /April 2027 P&(?:amp;)?I change/);
assert.match(mtbTimingHtml, /not a reliable long-term MTB date/);
assert.match(mtbTimingHtml, /does not invent a future rate or payment/);
assert.match(mtbTimingHtml, /2036-10 \(month 120\)/);
assert.match(mtbTimingHtml, /starting 2036-11 \(month 121\)/);
assert.doesNotMatch(mtbTimingHtml, /Remaining term is not saved/);
assert.doesNotMatch(mtbTimingHtml, /future rate of/);
assert.equal((mtbTimingHtml.match(/March 2027/g) || []).length, 1);

const mtbNoTerm = householdDebt('MTB Bank - MO 4 Plex', 'Loan', 101450.59, mtbSavedApr, 2047.21, {
  linkedProperty: 'MO 4 Plex',
  escrowPayment: 873.73,
  escrowKnown: true
});
const mtbNoTermPlan = context.buildDebtPayoffHouseholdPlan_([mtbNoTerm], {
  asOfDate: mtbAsOf,
  monthlyExtra: 0,
  extraIsSafe: false,
  reserveBreached: true
});
assert.equal(mtbNoTermPlan.mortgageReconciliations[0].remainingTermKnown, false);
assert.equal(mtbNoTermPlan.mortgageReconciliations[0].mismatch, false);
assert.equal(mtbNoTermPlan.mortgageReconciliations[0].conditionalEstimate, true);
assert.equal(mtbNoTermPlan.mortgageReconciliations[0].estimateKind, 'conditional');
assert.doesNotMatch(mtbNoTermPlan.mortgageReconciliations[0].mismatches.join(' '),
  /Remaining term is not saved/);
assert.equal(mtbNoTermPlan.mortgageProjectionComplete, true);
assert.equal(mtbNoTermPlan.incompleteMortgages.length, 0);
assert.equal(mtbNoTermPlan.strategies.keep_cash.projectionIncomplete, false);
assert.equal(mtbNoTermPlan.strategies.keep_cash.paymentReleases[0].timingReliable, false);
assert.equal(mtbNoTermPlan.strategies.keep_cash.paymentReleases[0].conditionalEstimate, true);
assert.equal(mtbNoTermPlan.strategies.keep_cash.paymentReleases[0].monthIndex, 120);
assert.equal(mtbNoTermPlan.strategies.keep_cash.paymentReleases[0].monthKey, '2036-10');
assert.equal(mtbNoTermPlan.strategies.keep_cash.paymentReleases[0].cashFlowStartsMonthKey, '2036-11');
assert.ok(mtbNoTermPlan.strategies.keep_cash.totalInterest > 0);
const mtbNoTermHtml = householdHtmlContext.renderDebtPayoffHouseholdPlanHtml_(mtbNoTermPlan);
assert.match(mtbNoTermHtml, /conditional estimate/);
assert.match(mtbNoTermHtml, /2036-10 \(month 120\)/);
assert.doesNotMatch(mtbNoTermHtml, /Remaining term is not saved/);
assert.doesNotMatch(mtbNoTermHtml, /Mortgage payoff dates and interest are incomplete/);

const matchingTermMortgage = householdDebt('Matching Mortgage', 'Mortgage', 3000, 0, 1000, {
  escrowKnown: true,
  escrowPayment: 0,
  remainingTermMonths: 3,
  remainingTermKnown: true
});
const matchingTermPlan = context.buildDebtPayoffHouseholdPlan_([matchingTermMortgage], {
  asOfDate: mtbAsOf,
  monthlyExtra: 0,
  extraIsSafe: false,
  reserveBreached: true
});
assert.equal(matchingTermPlan.mortgageReconciliations[0].mismatch, false);
assert.equal(matchingTermPlan.mortgageReconciliations[0].conditionalEstimate, true);
assert.equal(matchingTermPlan.mortgageReconciliations[0].payoffTimingReliable, false);
assert.equal(matchingTermPlan.strategies.keep_cash.paymentReleases[0].timingReliable, false);
assert.equal(matchingTermPlan.strategies.keep_cash.paymentReleases[0].conditionalEstimate, true);
assert.equal(matchingTermPlan.strategies.keep_cash.paymentReleases[0].monthIndex, 3);
assert.equal(matchingTermPlan.strategies.keep_cash.paymentReleases[0].cashFlowStartsMonthIndex, 4);
assert.equal(matchingTermPlan.strategies.keep_cash.payoffTimingReliable, false);
assert.equal(matchingTermPlan.strategies.keep_cash.mortgageDatesAreConditional, true);
assert.equal(matchingTermPlan.strategies.keep_cash.debtFreeMonthIndex, 3);
const cardHtml = householdHtmlContext.renderDebtPayoffHouseholdPlanHtml_(cardPlan);
assert.doesNotMatch(cardHtml, /March 2027/);
assert.doesNotMatch(cardHtml, /conditional estimate/);
assert.match(cardHtml, /hypothetical and not currently affordable/);
assert.match(client, /function renderDebtPayoffHouseholdAssumptionsHtml_/);
assert.match(client, /function renderDebtPayoffHouseholdReleasesHtml_/);

const mtbZeroApr = householdDebt('MTB Zero APR', 'Loan', 101450.59, 0, 2047.21, {
  linkedProperty: 'MO 4 Plex',
  escrowPayment: 873.73,
  escrowKnown: true
});
const mtbZeroSim = context.simulateDebtPayoffSchedule_([mtbZeroApr], 0, 'minimum_only', {
  asOfDate: asOf,
  horizonMonths: 120
});
assert.equal(mtbZeroSim.debtFreeMonthIndex, 87,
  'P&I-only $1,173.48 must take 87 months at 0% APR, not the escrow-inflated 50 months');
assert.notEqual(mtbZeroSim.debtFreeMonthIndex, 50);

const tahoeOnly = context.simulateDebtPayoffSchedule_([missingPi], 0, 'minimum_only', {
  asOfDate: asOf,
  horizonMonths: 24
});
assert.equal(tahoeOnly.projectionIncomplete, true);
assert.equal(tahoeOnly.totalInterestReliable, false);
assert.equal(tahoeOnly.totalInterest, null);
assert.equal(tahoeOnly.debtFreeMonthIndex, null);
assert.equal(tahoeOnly.debtFreeWithinHorizon, false);
assert.equal(tahoeOnly.payoffOrder.length, 0);
assert.equal(tahoeOnly.remainingBalance, 200000);
assert.equal(tahoeOnly.remainingDebtNames.join('|'),
  'Bank of America Loan - Lake Tahoe House');

const typeMortgageMissing = householdDebt('Primary Mortgage', 'Mortgage', 80000, 5, 2200);
const typeMortgageSim = context.simulateDebtPayoffSchedule_(
  [typeMortgageMissing], 0, 'minimum_only', { asOfDate: asOf, horizonMonths: 12 });
assert.equal(typeMortgageSim.projectionIncomplete, true);
assert.equal(typeMortgageSim.totalInterest, null);
assert.equal(typeMortgageSim.payoffOrder.length, 0);
assert.equal(typeMortgageSim.remainingBalance, 80000);

const typeMortgageEscrow = householdDebt('Escrowed Mortgage', 'Mortgage', 10000, 0, 1000, {
  escrowKnown: true,
  escrowPayment: 400
});
const typeMortgageEscrowSim = context.simulateDebtPayoffSchedule_(
  [typeMortgageEscrow], 0, 'minimum_only', { asOfDate: asOf, horizonMonths: 1 });
assert.equal(typeMortgageEscrowSim.remainingBalance, 9400,
  'Type Mortgage must amortize derived P&I $600, not the $1,000 payment that includes escrow');
assert.notEqual(typeMortgageEscrowSim.remainingBalance, 9000);

const sjLinked = householdDebt('Loan Depot - San Jose House', 'Loan', 400000, 2.25, 1800, {
  linkedProperty: 'San Jose House'
});
const sjLinkedSim = context.simulateDebtPayoffSchedule_(
  [sjLinked], 0, 'minimum_only', { asOfDate: asOf, horizonMonths: 6 });
assert.equal(sjLinkedSim.projectionIncomplete, true);
assert.equal(sjLinkedSim.totalInterest, null);
assert.equal(sjLinkedSim.remainingBalance, 400000);

const trappedMortgage = householdDebt('Trapped Mortgage', 'Mortgage', 100000, 12, 1500, {
  escrowKnown: true,
  escrowPayment: 600
});
const trappedSim = context.simulateDebtPayoffSchedule_(
  [trappedMortgage], 0, 'minimum_only', { asOfDate: asOf, horizonMonths: 3 });
assert.ok(trappedSim.cannotAmortizeAtMinimum.indexOf('Trapped Mortgage') >= 0,
  'cannot-amortize must use P&I $900, not the $1,500 payment that includes escrow');
assert.ok(trappedSim.remainingBalance > 100000);

vm.runInContext(
  sliceFunction(projection, 'isLoanTypeForAmortization_') +
  '\n' + sliceFunction(projection, 'estimateRoughPayoffSimple_') +
  '\n' + sliceFunction(projection, 'estimateMonthsAmortizingLoan_') +
  '\n' + sliceFunction(projection, 'estimateRoughPayoffMonths_') +
  '\n' + sliceFunction(plannerCore, 'estimateMonthsToPayoff_'),
  context
);

function savedManageDebtLoan_(name, balance, apr, pi, escrow, extras) {
  extras = extras || {};
  const min = context.round2_(Number(pi) + Number(escrow));
  return householdDebt(name, extras.type || 'Loan', balance, apr, min, {
    linkedProperty: Object.prototype.hasOwnProperty.call(extras, 'linkedProperty')
      ? extras.linkedProperty
      : '',
    principalAndInterest: pi,
    principalAndInterestKnown: true,
    escrowPayment: escrow,
    escrowKnown: true
  });
}

const manageDebtSavedLoans = [
  savedManageDebtLoan_('MTB Bank - MO 4 Plex', 101450.59, mtbSavedApr, 1173.48, 873.73),
  savedManageDebtLoan_('Bank of America Loan - Lake Tahoe House', 200000, 4, 4094.30, 1007.63),
  savedManageDebtLoan_('Loan Depot - San Jose House', 400000, 2.25, 4508.07, 1246.50),
  savedManageDebtLoan_('Bank of America Loan - San Diego Condo', 250000, 3.5, 2987.29, 685.11)
];
assert.equal(manageDebtSavedLoans.length, 4);
assert.equal(manageDebtSavedLoans[0].minimumPayment, 2047.21);
assert.equal(manageDebtSavedLoans[1].minimumPayment, 5101.93);
assert.equal(manageDebtSavedLoans[2].minimumPayment, 5754.57);
assert.equal(manageDebtSavedLoans[3].minimumPayment, 3672.40);
manageDebtSavedLoans.forEach(function(debt) {
  assert.equal(debt.linkedProperty, '',
    debt.name + ' must use saved P&I even when Linked Property is blank');
  assert.equal(context.debtPayoffHasContinuingPropertyCosts_(debt), true);
  const contractual = context.debtPayoffContractualPrincipalPayment_(debt);
  assert.equal(contractual.known, true);
  assert.equal(contractual.amount, debt.principalAndInterest);
  assert.notEqual(contractual.amount, debt.minimumPayment);
  const pos = context.estimateDebtPayoffPositionMonths_(debt);
  const sim = context.simulateDebtPayoffSchedule_([debt], 0, 'minimum_only', {
    asOfDate: asOf,
    horizonMonths: 600
  });
  const fullMinMonths = context.estimateMonthsAmortizingLoan_(
    debt.balance, debt.interestRate, debt.minimumPayment, 600);
  assert.equal(pos.incomplete, false, debt.name + ' saved P&I must estimate months');
  assert.equal(pos.months, sim.payoffOrder[0].monthIndex,
    debt.name + ' account-summary months must match the household min-payment simulator');
  assert.equal(pos.months, sim.debtFreeMonthIndex);
  assert.notEqual(pos.months, fullMinMonths,
    debt.name + ' must not treat the escrowed full minimum as principal');
});
assert.equal(
  context.estimateDebtPayoffPositionMonths_(manageDebtSavedLoans[0]).months,
  120
);

const headerCtx = vm.createContext({
  DEBTS_LINKED_PROPERTY_HEADER_: 'Linked Property',
  DEBTS_PRINCIPAL_AND_INTEREST_HEADER_: 'Principal and Interest',
  DEBTS_ESCROW_PAYMENT_HEADER_: 'Escrow Payment',
  DEBTS_LAST_UPDATED_HEADER_: 'Last Updated'
});
vm.runInContext(sliceFunction(debtsSource, 'getDebtsHeaderMap_'), headerCtx);
const trimmedPiCol = headerCtx.getDebtsHeaderMap_({
  getDataRange: function() {
    return {
      getDisplayValues: function() {
        return [[
          'Account Name', 'Type', 'Account Balance', 'Due Date', 'Credit Limit',
          'Minimum Payment', 'Credit Left', 'Int Rate', 'Principal and Interest ',
          ' Escrow Payment'
        ]];
      }
    };
  }
});
assert.ok(trimmedPiCol.principalAndInterestColZero >= 0,
  'Manage Debt header lookup must trim Principal and Interest');
assert.ok(trimmedPiCol.escrowPaymentColZero >= 0,
  'Manage Debt header lookup must trim Escrow Payment');

const missingPiAfterSave = householdDebt(
  'Bank of America Loan - Lake Tahoe House', 'Loan', 200000, 4, 5101.93, {
    linkedProperty: 'Lake Tahoe House'
  });
const missingPos = context.estimateDebtPayoffPositionMonths_(missingPiAfterSave);
const missingSim = context.simulateDebtPayoffSchedule_([missingPiAfterSave], 0, 'minimum_only', {
  asOfDate: asOf,
  horizonMonths: 24
});
assert.equal(missingPos.incomplete, true);
assert.equal(missingPos.months, null);
assert.equal(missingSim.projectionIncomplete, true);
assert.equal(missingSim.payoffOrder.length, 0);
assert.notEqual(
  missingPos.months,
  context.estimateMonthsAmortizingLoan_(200000, 4, 5101.93, 600),
  'a truly missing P&I must not fall back to the full minimum'
);

const carPosition = context.estimateDebtPayoffPositionMonths_(carLoan);
assert.equal(carPosition.incomplete, false);
assert.equal(
  carPosition.months,
  context.estimateRoughPayoffMonths_(carLoan.balance, carLoan.minimumPayment, carLoan.interestRate, carLoan.type),
  'non-property loans keep the existing full-minimum amortization'
);
const helocPosition = context.estimateDebtPayoffPositionMonths_(householdHeloc);
assert.equal(helocPosition.incomplete, false);
assert.equal(
  helocPosition.months,
  context.estimateRoughPayoffMonths_(
    householdHeloc.balance, householdHeloc.minimumPayment,
    householdHeloc.interestRate, householdHeloc.type)
);
const cardPosition = context.estimateDebtPayoffPositionMonths_(cardA);
assert.equal(cardPosition.incomplete, false);
assert.equal(
  cardPosition.months,
  context.estimateRoughPayoffMonths_(cardA.balance, cardA.minimumPayment, cardA.interestRate, cardA.type)
);

const styles = fs.readFileSync(new URL('../Dashboard_Styles.html', import.meta.url), 'utf8');
assert.match(styles, /\.debt-payoff-recommendation-amount[\s\S]*font-size:\s*1\.35rem/);
assert.match(styles, /\.debt-payoff-details\s*>\s*summary[\s\S]*cursor:\s*pointer/);
assert.match(styles, /@media \(max-width: 900px\)[\s\S]*\.debt-payoff-strategy-grid[\s\S]*minmax\(0,\s*1fr\)/);
assert.match(styles, /\.debt-payoff-tone-deficit[\s\S]*#9a3412/);
assert.match(styles, /\.debt-payoff-tone-unknown[\s\S]*#92400e/);
assert.match(styles, /\.debt-payoff-tone-available[\s\S]*#166534/);
assert.match(styles, /\.debt-payoff-summary-value[\s\S]*#0f172a/);
assert.match(styles, /\.debt-payoff-cash-summary[\s\S]*repeat\(3,\s*minmax\(12rem,\s*1fr\)\)[\s\S]*gap:\s*12px/);
assert.match(styles, /\.debt-payoff-cash-summary-item[\s\S]*flex-direction:\s*column[\s\S]*gap:\s*8px[\s\S]*padding:\s*12px 14px/);
assert.match(styles, /\.debt-payoff-summary-label[\s\S]*font-size:\s*13px[\s\S]*line-height:\s*1\.35/);
assert.match(styles, /\.debt-payoff-summary-value[\s\S]*font-size:\s*1\.25rem/);
assert.match(styles, /@media \(max-width: 900px\)[\s\S]*\.debt-payoff-cash-summary[\s\S]*grid-template-columns:\s*1fr/);
assert.match(styles, /\.debt-payoff-household-assumptions/);
assert.match(styles, /\.debt-payoff-panel-title-row[\s\S]*display:\s*flex/);
assert.match(styles, /\.debt-payoff-comparison-value[\s\S]*white-space:\s*nowrap/);
assert.match(styles, /@media \(max-width: 900px\)[\s\S]*\.debt-payoff-comparison[\s\S]*display:\s*block/);
assert.match(styles, /@media \(max-width: 900px\)[\s\S]*\.debt-payoff-panel-title-row \.small-btn[\s\S]*width:\s*auto/);
assert.match(styles, /\.debt-payoff-cash-picture-stack[\s\S]*flex-direction:\s*column/);
assert.doesNotMatch(styles, /\.debt-payoff-cash-picture-stack[\s\S]{0,200}repeat\(2/);
assert.doesNotMatch(styles, /\.debt-payoff-cash-picture-grid[\s\S]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
assert.doesNotMatch(styles, /debt-payoff-cash-picture-item:has\(details\[open\]\)/);
assert.match(styles, /\.debt-payoff-source-table[\s\S]*width:\s*100%/);
assert.match(styles, /\.debt-payoff-source-table th:last-child[\s\S]*text-align:\s*right/);
assert.match(styles, /\.debt-payoff-source-table \.debt-payoff-num[\s\S]*text-align:\s*right/);
assert.match(styles, /\.debt-payoff-estimate-breakdown \.debt-payoff-num[\s\S]*text-align:\s*right/);
assert.match(styles, /#debtPayoff \.activity-table th\.activity-num[\s\S]*text-align:\s*right/);
assert.match(styles, /\.debt-payoff-one-time-amount[\s\S]*font-size:\s*1\.15rem/);
assert.match(styles, /\.debt-payoff-num[\s\S]*text-align:\s*right[\s\S]*font-variant-numeric:\s*tabular-nums/);
assert.match(styles, /\.debt-payoff-variable-bill-table th:nth-child\(n\+2\)[\s\S]*text-align:\s*right/);
assert.match(styles, /\.debt-payoff-math-leader-label[\s\S]*#92400e/);
assert.doesNotMatch(styles, /\.debt-payoff-math-leader-label[\s\S]{0,200}#166534/);
assert.match(styles, /@media \(max-width: 900px\)[\s\S]*\.debt-payoff-cash-picture-stack[\s\S]*flex-direction:\s*column/);
assert.match(styles, /\.debt-payoff-comparison-expand-row/);
assert.match(styles, /\.debt-payoff-tone-info[\s\S]*#1f4e78/);
assert.match(styles, /\.debt-payoff-tone-conditional[\s\S]*#92400e/);
assert.doesNotMatch(styles, /\.debt-payoff-cash-picture[\s\S]{0,400}justify-content:\s*space-between/);
assert.doesNotMatch(sliceFunction(client, 'debtPayoffComparisonValueClass_'), /tone-available/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffComparisonTableHtml_'),
  /debt-payoff-tone-available/);
assert.match(help, /compact Refresh control beside that heading/);
assert.match(help, /Monthly cash picture/);
assert.match(help, /View income sources or View debt accounts/);
assert.match(help, /only one Monthly cash picture card can be open at a time/);
assert.match(help, /has no disclosure control/);
assert.match(help, /full comparison width beneath that row/);
assert.match(help, /hypothetical savings are not colored green/);
assert.match(help, /household payoff comparison stays available in a collapsed table/);
assert.match(help, /\$0 extra this month/);
assert.match(help, /Lowest modeled interest/);
assert.match(help, /Conditional lowest-interest scenario/);
assert.match(help, /Other modeled strategies/);
assert.match(help, /Amount column headings sit above their amounts/);
assert.match(help, /that shortfall amount is shown once/);
assert.match(help, /Why extra stays \$0\.00/);
assert.match(help, /does not repeat the usable-cash-below-reserve warning/);
assert.match(help, /Native disclosure controls stay keyboard-accessible/);
assert.match(help, /each comparison strategy stacks as its own block/);
assert.match(help, /one shared assumptions note/);
assert.match(help, /no household strategy is presented as a recommendation/);
assert.match(help, /Four visually distinct sections/);
assert.match(help, /Your plan; Household payoff strategy comparison/);
assert.match(help, /load when those sections are opened/);
assert.match(help, /modeled monthly commitments gap, not cash loss or bank cash flow/);
assert.match(help, /Card-funded bills stay in the modeled commitments/);
assert.match(help, /saved minimum once per Debts due cycle/);
assert.match(help, /Flow Source does not override Payment Source/);
assert.match(help, /minimum-payment bank-cash walk/);
assert.match(help, /not an exact actual-cash forecast/);
assert.match(help, /based on last saved balances/);
assert.match(help, /balances are from mixed dates/);
assert.match(help, /expected and may change/);
assert.match(help, /not made automatically/);
assert.match(help, /Debt balances and payoff estimates/);
assert.match(help, /Calculation details and source data/);
assert.match(help, /Expanded details stay inside their own section/);
assert.match(styles, /\.debt-payoff-section[\s\S]*border-radius:\s*12px/);
assert.match(styles, /\.debt-payoff-section-title[\s\S]*border-bottom:\s*1px solid #e2e8f0/);
assert.match(debtOverview, /class="debt-payoff-section debt-payoff-section--action"/);
assert.match(debtOverview, /class="debt-payoff-section debt-payoff-section--position"/);
assert.doesNotMatch(debtOverview, /debt-payoff-strategy info/);
assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /debt_payoff_household_wrap[\s\S]*debt_payoff_calc_wrap/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /Calculation details and source data/);
assert.match(sliceFunction(client, 'renderDebtPayoffTable_'),
  /<th class="activity-num">Balance<\/th>/);
assert.match(sliceFunction(client, 'renderDebtPayoffTable_'),
  /data-label="Min payment"/);
assert.match(sliceFunction(client, 'renderDebtPayoffOneTimeAllocationHtml_'),
  /debt-payoff-one-time-amount/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffOneTimeAllocationHtml_'),
  /debt-payoff-recommendation-amount/);
assert.match(sliceFunction(client, 'renderDebtPayoffOneTimeAllocationHtml_'),
  /debtPayoffOneTimeWhyRepeatsReserveWarning_/);
assert.match(sliceFunction(client, 'renderDebtPayoffWhyExtraStaysHtml_'),
  /<summary>Why extra stays \$0\.00<\/summary>/);
assert.match(help, /not affordable or recommended to act on this month/);
assert.doesNotMatch(sliceFunction(projection, 'debtPayoffHouseholdPlanAssumptions_'),
  /Current extra remains ' \+ fmtCurrency_\(extra\) \+ '\. A rollover/);

assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /renderDebtPayoffKeepLumpRecurringHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /renderDebtPayoffBonusScenarioHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /renderDebtPayoffBonusPlanSelectorHtml_/);
assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /Compare scenarios/);
assert.match(client, /var __debtPayoffBonusPlanSelection_ = null/);
assert.doesNotMatch(sliceFunction(client, 'loadDebtPayoffReadSection'),
  /__debtPayoffBonusPlanSelection_/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusScenarioHtml_'),
  /No bonus/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusScenarioHtml_'),
  /Include scheduled bonuses as income/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusScenarioHtml_'),
  /Month-specific extra payment/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusScenarioHtml_'),
  /Currently selected in Your plan/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusScenarioHtml_'),
  /No payment is made automatically/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /Choose a plan/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /Recommendations below use/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /debt-payoff-plan-selected-name/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /debt-payoff-plan-selected-note/);
assert.match(styles, /\.debt-payoff-plan-selected-name[\s\S]*display:\s*block/);
assert.match(styles, /\.debt-payoff-plan-selected-note[\s\S]*display:\s*block/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /No bonus/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /Include scheduled bonuses/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /Conservative plan. Excludes scheduled bonuses/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /Counts saved bonuses in their scheduled months. Conditional on receiving them/);
assert.match(sliceFunction(client, 'debtPayoffBonusScenarioCardTitle_'),
  /Include scheduled bonuses/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanCardHtml_'),
  /Selected plan/);
assert.match(sliceFunction(client, 'renderDebtPayoffBonusPlanSelectorHtml_'),
  /Recommendations are advisory/);
assert.match(sliceFunction(client, 'bindDebtPayoffBonusPlanSelector_'),
  /debtPayoffApplyBonusPlanSelection_/);
assert.match(client, /sessionStorage.setItem/);
assert.doesNotMatch(sliceFunction(client, 'debtPayoffWriteStoredBonusPlanSelection_'),
  /localStorage|PropertiesService|setValue\(|getRange\(/);
assert.match(styles, /\.debt-payoff-bonus-plan-card/);
assert.match(styles, /\.debt-payoff-bonus-plan-card\.is-selected/);
assert.match(styles, /debt-payoff-bonus-plan-card-badge/);
assert.match(styles, /3px dotted #0f172a/);
const bonusCompareHtml = uiContext.renderDebtPayoffBonusScenarioHtml_(bonusScene);
assert.match(bonusCompareHtml, /<p><strong>No bonus<\/strong>/);
assert.match(bonusCompareHtml, /Include scheduled bonuses as income/);
assert.match(bonusCompareHtml, /same 12-month forecast, the same protected reserve \(\$4,000\.00\)/);
assert.match(bonusCompareHtml, /No bonus ending cash/);
assert.match(bonusCompareHtml, /With bonuses ending cash/);
assert.match(bonusCompareHtml, /Reserve outcome: Breach 2027-02/);
assert.match(bonusCompareHtml, /Reserve outcome: Holds through the horizon/);
assert.match(bonusCompareHtml, /Month-specific extra payment: <strong>\$0\.00<\/strong>/);
assert.match(bonusCompareHtml, /Month-specific extra payment \(2027-02\): <strong>\$5,000\.00<\/strong>/);
assert.match(bonusCompareHtml, /Sustainable recurring extra \(recurring income and commitments only\): <strong>\$0\.00<\/strong>/);
assert.equal((bonusCompareHtml.match(/Sustainable recurring extra \(recurring income and commitments only\): <strong>\$0\.00<\/strong>/g) || []).length, 2);
assert.match(bonusCompareHtml, /Currently selected in Your plan: No bonus/);
assert.match(bonusCompareHtml, /Selected for the displayed plan. Default/);
assert.match(bonusCompareHtml, /counted once as income/);
assert.match(bonusCompareHtml, /usable payoff inputs/);
assert.doesNotMatch(bonusCompareHtml, /Expected-income case/);
assert.doesNotMatch(bonusCompareHtml, /\$762\.91/);
const bonusJanHtml = uiContext.renderDebtPayoffBonusScenarioHtml_(
  bonusInWindow.bonusIncomeScenario);
assert.match(bonusJanHtml, /Month-specific extra payment \(2026-02\): <strong>\$11,950\.00<\/strong>/);
assert.match(bonusJanHtml, /Currently selected in Your plan: No bonus/);
assert.equal(bonusInWindow.bonusIncomeScenario.recommendationUses, 'base');
const bonusTargetHtml = uiContext.renderDebtPayoffBonusScenarioHtml_(
  bonusExpectedTarget.bonusIncomeScenario);
assert.match(bonusTargetHtml, /Currently selected in Your plan: No bonus/);
assert.match(bonusTargetHtml, /Month-specific extra payment \(2027-02\): <strong>\$5,000\.00<\/strong>/);
assert.match(bonusTargetHtml, /would apply extra first to Credit Card - Chase/);
assert.match(bonusTargetHtml, /Estimated payoff of that debt: 2027-02/);
assert.doesNotMatch(bonusTargetHtml, /Store Card/);
assert.doesNotMatch(bonusTargetHtml, /\$4,237\.09/);
const bonusSelectedHtml = uiContext.renderDebtPayoffBonusScenarioHtml_(
  bonusExpectedTarget.bonusIncomeScenario, 'expected_bonuses');
assert.match(bonusSelectedHtml,
  /Currently selected in Your plan: Include scheduled bonuses as income/);
assert.match(bonusSelectedHtml, /Selected for the displayed plan/);
assert.doesNotMatch(bonusSelectedHtml, /\$762\.91/);

function selectedPlanHtml_(html) {
  var match = String(html || '').match(
    /<section class="debt-payoff-selected-plan"[\s\S]*?<\/section>/);
  return match ? match[0] : '';
}
const bonusPlanRec = {
  state: 'WITHHELD',
  code: 'NO_SURPLUS',
  monthlyExtra: 0,
  bonusIncomeScenario: bonusExpectedTarget.bonusIncomeScenario,
  expectedIncomePlan: bonusExpectedTarget.expectedIncomePlan || {
    sources: [{
      name: 'Salary',
      cadenceLabel: 'monthly',
      expectedAmount: 1025,
      monthlyEquivalent: 1025
    }],
    datedEvents: [{
      name: 'Cisco Mid Year Bonus',
      kind: 'bonus',
      monthKey: '2027-02',
      amount: 12000
    }, {
      name: 'Cisco End Year Bonus',
      kind: 'bonus',
      monthKey: '2027-09',
      amount: 8000
    }],
    withheld: []
  },
  keepLumpRecurringComparison: {
    qualifier: 'expected, subject to change',
    keepCash: { title: 'Keep eligible cash', amount: 5000, amountKnown: true, supported: true },
    lumpSum: { title: 'Lump-sum payoff from cash above reserve', amount: 0, amountKnown: true, supported: false },
    recurringExtra: { title: 'Sustainable recurring extra', amount: 0, amountKnown: true, supported: false },
    options: [
      { title: 'Keep eligible cash', amount: 5000, amountKnown: true },
      { title: 'Lump-sum payoff from cash above reserve', amount: 0, amountKnown: true },
      { title: 'Sustainable recurring extra', amount: 0, amountKnown: true }
    ]
  },
  oneTimeAllocation: {
    amount: 0,
    actionTitle: 'A one-time extra cannot be evaluated',
    why: 'Optional Cisco bonuses are not assumed.',
    evaluated: true
  },
  protection: {
    usableCashAfterBuffers: 5000,
    requiredReserveAmount: 4000,
    deficit: true
  }
};
const expectedFebMonth = bonusExpectedTarget.bonusIncomeScenario.expectedIncome.months.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
const baseFebMonth = bonusExpectedTarget.bonusIncomeScenario.base.months.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
assert.ok(expectedFebMonth && baseFebMonth);
assert.notEqual(expectedFebMonth.endingCash, baseFebMonth.endingCash);
assert.equal(expectedFebMonth.inflow, 12000);
assert.equal(baseFebMonth.inflow, 0);

uiSessionStorage._data = {};
uiContext.__debtPayoffBonusPlanSelection_ = null;
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
assert.match(recommendationWrap.innerHTML, /debt-payoff-bonus-plan-card is-selected/);
assert.match(recommendationWrap.innerHTML, /Conservative plan. Excludes scheduled bonuses/);
assert.match(recommendationWrap.innerHTML,
  /Counts saved bonuses in their scheduled months. Conditional on receiving them/);
assert.match(recommendationWrap.innerHTML, /value="base" checked/);
assert.match(recommendationWrap.innerHTML, /Recommendations below use: No bonus/);
assert.match(recommendationWrap.innerHTML,
  /debt-payoff-plan-selected-name">Recommendations below use: No bonus<\/strong>/);
assert.match(recommendationWrap.innerHTML,
  /debt-payoff-plan-selected-note">Recommendations are advisory\. No payment is made automatically\./);
assert.equal((recommendationWrap.innerHTML.match(/debt-payoff-bonus-plan-card-badge/g) || []).length, 1);
assert.match(recommendationWrap.innerHTML, /debt-payoff-bonus-plan-card-check[\s\S]*Selected plan/);
assert.match(recommendationWrap.innerHTML, /This plan uses No bonus/);
assert.match(recommendationWrap.innerHTML, /No extra payment this month/);
assert.match(recommendationWrap.innerHTML,
  /<p class="debt-payoff-recommendation-amount"><strong>\$0\.00<\/strong><\/p>/);
assert.match(recommendationWrap.innerHTML, /Currently selected in Your plan: No bonus/);
assert.match(recommendationWrap.innerHTML, /<summary>Compare scenarios<\/summary>/);
assert.doesNotMatch(recommendationWrap.innerHTML, /<details[^>]*\sopen[\s\S]*<summary>Compare scenarios/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Pay extra this month/);
assert.doesNotMatch(recommendationWrap.innerHTML, /PropertiesService|setValue\(|getRange\(/);
let basePlanHtml = selectedPlanHtml_(recommendationWrap.innerHTML);
assert.match(basePlanHtml, /This-month extra: <strong>\$0\.00<\/strong>/);
assert.match(basePlanHtml, /Currently safe to act on now: <strong>\$0\.00<\/strong>/);
assert.match(basePlanHtml, /One-time extra: <strong>\$0\.00<\/strong>/);
assert.match(basePlanHtml, /Sustainable recurring extra \(recurring income and commitments only\): <strong>\$0\.00<\/strong>/);
assert.match(basePlanHtml, /Cash and reserve forecast before the extra/);
assert.match(basePlanHtml, /If you choose this extra/);
assert.match(basePlanHtml, /No extra payment is recommended in this plan, so this forecast matches the plan before any extra/);
assert.match(recommendationWrap.innerHTML, /saved bonus not added because this plan uses No bonus/);
assert.match(recommendationWrap.innerHTML, /Paycheck and rent are expected and may change/);
assert.doesNotMatch(basePlanHtml, /One-time extra: <strong>\$5,000\.00<\/strong>/);
assert.doesNotMatch(recommendationWrap.innerHTML, /included as scheduled one-time income/);
assert.match(recommendationWrap.innerHTML, /Keep cash, lump-sum, and recurring extra/);
assert.match(recommendationWrap.innerHTML, /Optional Cisco bonuses are not assumed/);

uiContext.__debtPayoffBonusPlanSelection_ = 'expected_bonuses';
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
assert.match(recommendationWrap.innerHTML, /value="expected_bonuses" checked/);
assert.match(recommendationWrap.innerHTML, /Recommendations below use: Include scheduled bonuses/);
assert.match(recommendationWrap.innerHTML,
  /debt-payoff-plan-selected-name">Recommendations below use: Include scheduled bonuses<\/strong>/);
assert.match(recommendationWrap.innerHTML,
  /debt-payoff-plan-selected-note">Recommendations are advisory\. No payment is made automatically\./);
assert.match(recommendationWrap.innerHTML, /Cisco Mid Year Bonus in 2027-02: \$12,000\.00/);
assert.equal((recommendationWrap.innerHTML.match(/debt-payoff-bonus-plan-card is-selected/g) || []).length, 1);
assert.equal((recommendationWrap.innerHTML.match(/debt-payoff-bonus-plan-card-badge/g) || []).length, 1);
assert.match(recommendationWrap.innerHTML, /No extra payment this month/);
assert.match(recommendationWrap.innerHTML,
  /<p class="debt-payoff-recommendation-amount"><strong>\$0\.00<\/strong><\/p>/);
assert.match(recommendationWrap.innerHTML,
  /If saved bonuses arrive as scheduled, the selected cash-flow and reserve plan supports a one-time extra of \$5,000\.00 in 2027-02/);
assert.match(recommendationWrap.innerHTML, /not an amount allocated or paid directly from the bonus/);
assert.match(recommendationWrap.innerHTML, /This is not extra recommended this month/);
assert.match(recommendationWrap.innerHTML, /Credit Card - Chase/);
assert.match(recommendationWrap.innerHTML, /Conditional/);
assert.match(recommendationWrap.innerHTML, /Not treated as cash before 2027-02/);
assert.match(recommendationWrap.innerHTML,
  /Currently selected in Your plan: Include scheduled bonuses as income/);
assert.match(recommendationWrap.innerHTML, /A future bonus is not cash before it arrives/);
assert.match(recommendationWrap.innerHTML, /No payment is made automatically/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Pay extra this month/);
let expectedPlanHtml = selectedPlanHtml_(recommendationWrap.innerHTML);
assert.match(expectedPlanHtml, /This-month extra: <strong>\$0\.00<\/strong>/);
assert.match(expectedPlanHtml, /One-time extra: <strong>\$5,000\.00<\/strong> in 2027-02/);
assert.match(expectedPlanHtml, /not extra recommended this month/);
assert.match(expectedPlanHtml, /counted once as income/);
assert.match(expectedPlanHtml, /not an amount allocated or paid directly from the bonus/);
assert.match(expectedPlanHtml, /Payoff strategy:[\s\S]*first to Credit Card - Chase/);
assert.match(expectedPlanHtml, /Estimated payoff of that debt: 2027-02/);
assert.match(recommendationWrap.innerHTML, /included as scheduled one-time income; conditional on arriving as scheduled/);
assert.match(recommendationWrap.innerHTML, /Paycheck, rent, and scheduled bonuses are expected and may change/);
assert.match(recommendationWrap.innerHTML, /currently covered through the selected forecast/);
assert.match(expectedPlanHtml, /Cash and reserve forecast before the extra[\s\S]*2027-02[\s\S]*\$12,000\.00/);
assert.match(expectedPlanHtml, /If you choose this extra/);
assert.match(expectedPlanHtml, /Currently safe to act on now: <strong>\$0\.00<\/strong>/);
assert.match(expectedPlanHtml, /not an amount currently safe to commit/);
assert.match(expectedPlanHtml, /not an amount allocated or paid directly from a bonus/);
assert.doesNotMatch(recommendationWrap.innerHTML, /saved bonus not added because this plan uses No bonus/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Keep cash, lump-sum, and recurring extra/);
assert.doesNotMatch(recommendationWrap.innerHTML, /Optional Cisco bonuses are not assumed/);
assert.match(recommendationWrap.innerHTML, /<summary>Compare scenarios<\/summary>/);

uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
assert.equal(uiContext.__debtPayoffBonusPlanSelection_, 'expected_bonuses',
  'the in-session bonus-plan selection survives a re-render');
assert.match(recommendationWrap.innerHTML, /value="expected_bonuses" checked/);
assert.match(recommendationWrap.innerHTML, /Recommendations below use: Include scheduled bonuses/);
assert.match(selectedPlanHtml_(recommendationWrap.innerHTML),
  /One-time extra: <strong>\$5,000\.00<\/strong> in 2027-02/);

uiContext.debtPayoffWriteStoredBonusPlanSelection_('expected_bonuses');
assert.equal(
  uiSessionStorage.getItem('cashcompass.debtOverview.bonusPlanSelection'),
  'expected_bonuses'
);
uiContext.__debtPayoffBonusPlanSelection_ = null;
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
assert.equal(uiContext.__debtPayoffBonusPlanSelection_, 'expected_bonuses',
  'the tab session storage restores the bonus-plan selection after a page reload');
assert.match(recommendationWrap.innerHTML, /value="expected_bonuses" checked/);
assert.match(recommendationWrap.innerHTML, /Recommendations below use: Include scheduled bonuses/);
assert.equal((recommendationWrap.innerHTML.match(/debt-payoff-bonus-plan-card is-selected/g) || []).length, 1);

uiContext.__debtPayoffLastRec_ = bonusPlanRec;
uiContext.__debtPayoffLastSupported_ = bonusExpectedTarget;
uiContext.debtPayoffApplyBonusPlanSelection_('base');
assert.equal(uiContext.__debtPayoffBonusPlanSelection_, 'base');
assert.equal(
  uiSessionStorage.getItem('cashcompass.debtOverview.bonusPlanSelection'),
  'base'
);
assert.match(recommendationWrap.innerHTML, /Recommendations below use: No bonus/);
assert.match(recommendationWrap.innerHTML, /value="base" checked/);
assert.match(selectedPlanHtml_(recommendationWrap.innerHTML),
  /One-time extra: <strong>\$0\.00<\/strong>/);

uiSessionStorage._data = {};
uiContext.__debtPayoffBonusPlanSelection_ = null;
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
assert.match(recommendationWrap.innerHTML, /Recommendations below use: No bonus/);
assert.match(recommendationWrap.innerHTML, /value="base" checked/);
assert.equal(
  uiSessionStorage.getItem('cashcompass.debtOverview.bonusPlanSelection'),
  null,
  'a new tab without a saved choice does not write No bonus to storage'
);

uiContext.__debtPayoffBonusPlanSelection_ = 'base';
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
basePlanHtml = selectedPlanHtml_(recommendationWrap.innerHTML);
assert.match(recommendationWrap.innerHTML, /value="base" checked/);
assert.match(recommendationWrap.innerHTML, /This plan uses No bonus/);
assert.match(basePlanHtml, /One-time extra: <strong>\$0\.00<\/strong>/);
assert.doesNotMatch(basePlanHtml, /One-time extra: <strong>\$5,000\.00<\/strong>/);
assert.doesNotMatch(basePlanHtml, /Payoff strategy:[\s\S]*first to Credit Card - Chase/);
assert.match(recommendationWrap.innerHTML, /saved bonus not added because this plan uses No bonus/);
assert.match(recommendationWrap.innerHTML, /Keep cash, lump-sum, and recurring extra/);
assert.match(recommendationWrap.innerHTML, /Optional Cisco bonuses are not assumed/);
assert.match(recommendationWrap.innerHTML, /Month-specific extra payment \(2027-02\): <strong>\$5,000\.00<\/strong>/);

uiContext.__debtPayoffBonusPlanSelection_ = 'expected_bonuses';
uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'WITHHELD',
  code: 'FACTS_MISSING',
  monthlyExtra: 0,
  bonusIncomeScenario: bonusExpectedTarget.bonusIncomeScenario,
  protection: {
    usableCashAfterBuffers: 5000,
    requiredReserveAmount: 4000
  }
}, Object.assign({}, bonusExpectedTarget, { available: false }));
assert.match(recommendationWrap.innerHTML, /value="expected_bonuses" checked/);
assert.match(recommendationWrap.innerHTML,
  /<p class="debt-payoff-recommendation-amount"><strong>—<\/strong><\/p>/);
assert.match(recommendationWrap.innerHTML, /A monthly extra cannot be recommended/);
uiContext.__debtPayoffBonusPlanSelection_ = 'base';

assert.match(sliceFunction(client, 'renderDebtPayoffScenarioMonthsTableHtml_'),
  /Bonus income this month/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffScenarioMonthsTableHtml_'),
  />Income this month</);
assert.match(sliceFunction(client, 'renderDebtPayoffSelectedScenarioForecastHtml_'),
  /Cash and reserve forecast before the extra/);
assert.match(sliceFunction(client, 'renderDebtPayoffExtraChoiceForecastHtml_'),
  /If you choose this extra/);
assert.match(sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_'),
  /This Week 90-day reserve/);
assert.match(sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_'),
  /Protected month-end floor/);
assert.match(sliceFunction(client, 'renderDebtPayoffCashSafetySummaryHtml_'),
  /Protected month-end floor/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /does not add scheduled bonuses and is not the selected-scenario forecast/);
assert.match(sliceFunction(client, 'renderDebtPayoffCalculationDetailsHtml_'),
  /The 3-month extra-safety check in this section uses This Week/);
assert.doesNotMatch(sliceFunction(projection, 'debtPayoffCashSafetyReserveFloor_'),
  /expected_bonuses|bonusPlanSelection|selectedScenario/);

function reMoney_(amount) {
  return uiContext.fmtCurrency(amount).replace(/\$/g, '\\$');
}

const novBaseMonth3 = bonusExpectedTarget.bonusIncomeScenario.base.months[2];
const novExpectedMonth3 = bonusExpectedTarget.bonusIncomeScenario.expectedIncome.months[2];
assert.equal(novBaseMonth3.monthKey, '2027-01');
assert.equal(novExpectedMonth3.monthKey, '2027-01');
assert.equal(novExpectedMonth3.inflow, 0,
  'a November as-of 3-month window does not include the February bonus');
assert.equal(novExpectedMonth3.endingCash, novBaseMonth3.endingCash);

uiContext.__debtPayoffBonusPlanSelection_ = 'expected_bonuses';
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
assert.match(recommendationWrap.innerHTML, /Bonus income this month/);
assert.match(recommendationWrap.innerHTML,
  /Projected cash after three months \(selected plan, 2027-01\)/);
assert.match(recommendationWrap.innerHTML,
  new RegExp('Projected cash after three months \\(selected plan, 2027-01\\)</span><span class="debt-payoff-summary-value">' +
    reMoney_(novExpectedMonth3.endingCash) + '</span>'));
assert.match(selectedPlanHtml_(recommendationWrap.innerHTML),
  new RegExp('After three months \\(2027-01\\): ending cash <strong>' +
    reMoney_(novExpectedMonth3.endingCash) + '</strong>'));
assert.equal(
  (selectedPlanHtml_(recommendationWrap.innerHTML)
    .match(/<th scope="row">2027-02<\/th><td class="debt-payoff-num">\$12,000\.00<\/td>/g) || []).length,
  3,
  'February bonus income appears in the before-extra, if-you-choose-this-extra, and later-bonus-missing tables'
);

uiContext.__debtPayoffBonusPlanSelection_ = 'base';
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusPlanRec, bonusExpectedTarget);
assert.match(recommendationWrap.innerHTML,
  /Projected cash after three months \(selected plan, 2027-01\)/);
assert.match(recommendationWrap.innerHTML,
  new RegExp('Projected cash after three months \\(selected plan, 2027-01\\)</span><span class="debt-payoff-summary-value">' +
    reMoney_(novBaseMonth3.endingCash) + '</span>'));
assert.match(selectedPlanHtml_(recommendationWrap.innerHTML),
  /<th scope="row">2027-02<\/th><td class="debt-payoff-num">\$0\.00<\/td>/);

const bonusScenarioAsOfDec = new Date(2026, 11, 4);
const bonusDecWindow = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfDec,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-12-04',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 5000,
  requiredReserveAmount: 35761.62,
  reserveUpcomingAmount: 20000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: bonusScenarioDebtsWithApr,
  datedBonusScenario: knownBonuses,
  upcomingExpenses: [{
    name: 'Tax bill', dueDate: '2027-02-15', dueDateKnown: true,
    amount: 8000, amountKnown: true, accountSource: 'Cash'
  }]
}));
assert.equal(bonusDecWindow.bonusIncomeScenario.protectedReserveFloor, 15761.62);
assert.equal(bonusDecWindow.requiredReserveAmount, 35761.62);
const decBaseFeb = bonusDecWindow.bonusIncomeScenario.base.months[2];
const decExpectedFeb = bonusDecWindow.bonusIncomeScenario.expectedIncome.months[2];
assert.equal(decBaseFeb.monthKey, '2027-02');
assert.equal(decExpectedFeb.monthKey, '2027-02');
assert.equal(decExpectedFeb.inflow, 12000);
assert.equal(decBaseFeb.inflow, 0);
assert.equal(
  context.round2_(decExpectedFeb.endingCash - decBaseFeb.endingCash),
  12000,
  'February bonus is counted once as income in the selected-scenario walk'
);
assert.equal(
  (bonusDecWindow.bonusIncomeScenario.expectedIncome.months.filter(function(row) {
    return Number(row.inflow) > 0.005 && row.monthKey === '2027-02';
  }).length),
  1
);

const bonusDecRec = Object.assign({}, bonusPlanRec, {
  bonusIncomeScenario: bonusDecWindow.bonusIncomeScenario,
  expectedIncomePlan: bonusDecWindow.expectedIncomePlan || bonusPlanRec.expectedIncomePlan,
  protection: {
    usableCashAfterBuffers: 5000,
    requiredReserveAmount: 35761.62,
    protectedReserveFloor: 15761.62,
    deficit: true
  }
});
uiContext.__debtPayoffBonusPlanSelection_ = 'expected_bonuses';
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusDecRec, bonusDecWindow);
assert.match(recommendationWrap.innerHTML, /This Week 90-day reserve: \$35,761\.62/);
assert.match(recommendationWrap.innerHTML, /Protected month-end floor: \$15,761\.62/);
assert.match(recommendationWrap.innerHTML,
  /Projected cash after three months \(selected plan, 2027-02\)/);
assert.match(recommendationWrap.innerHTML,
  new RegExp('Projected cash after three months \\(selected plan, 2027-02\\)</span><span class="debt-payoff-summary-value">' +
    reMoney_(decExpectedFeb.endingCash) + '</span>'));
assert.match(recommendationWrap.innerHTML,
  new RegExp('Above reserve at month 3 — not safe to spend</span><span class="debt-payoff-summary-value">' +
    reMoney_(decExpectedFeb.remainingAboveReserve) + '</span>'));
assert.match(selectedPlanHtml_(recommendationWrap.innerHTML),
  new RegExp('After three months \\(2027-02\\): ending cash <strong>' +
    reMoney_(decExpectedFeb.endingCash) + '</strong>, ' +
    reMoney_(decExpectedFeb.remainingAboveReserve) +
    ' above the protected month-end floor'));
assert.equal(
  (selectedPlanHtml_(recommendationWrap.innerHTML)
    .match(/<th scope="row">2027-02<\/th><td class="debt-payoff-num">\$12,000\.00<\/td>/g) || []).length,
  2
);
assert.doesNotMatch(recommendationWrap.innerHTML,
  new RegExp('Projected cash after three months \\(selected plan, 2027-02\\)</span><span class="debt-payoff-summary-value">' +
    reMoney_(decBaseFeb.endingCash) + '</span>'));
assert.match(calcWrap.innerHTML,
  /The 3-month extra-safety check in this section uses This Week’s 90-day reserve kernel/);

uiContext.__debtPayoffBonusPlanSelection_ = 'base';
uiContext.renderDebtPayoffMonthlyRecommendation_(bonusDecRec, bonusDecWindow);
assert.match(recommendationWrap.innerHTML, /This Week 90-day reserve: \$35,761\.62/);
assert.match(recommendationWrap.innerHTML, /Protected month-end floor: \$15,761\.62/);
assert.match(recommendationWrap.innerHTML,
  /Projected cash after three months \(selected plan, 2027-02\)/);
assert.match(recommendationWrap.innerHTML,
  new RegExp('Projected cash after three months \\(selected plan, 2027-02\\)</span><span class="debt-payoff-summary-value">' +
    reMoney_(decBaseFeb.endingCash) + '</span>'));
assert.match(recommendationWrap.innerHTML,
  new RegExp('Above reserve at month 3 — not safe to spend</span><span class="debt-payoff-summary-value">' +
    reMoney_(decBaseFeb.remainingAboveReserve) + '</span>'));
assert.match(selectedPlanHtml_(recommendationWrap.innerHTML),
  /<th scope="row">2027-02<\/th><td class="debt-payoff-num">\$0\.00<\/td>/);
assert.doesNotMatch(recommendationWrap.innerHTML,
  new RegExp('Projected cash after three months \\(selected plan, 2027-02\\)</span><span class="debt-payoff-summary-value">' +
    reMoney_(decExpectedFeb.endingCash) + '</span>'));

const displayedFebExtra = 37249.79;
const displayedFebExtraSupported = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfDec,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-12-04',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 41011.41,
  requiredReserveAmount: 35761.62,
  reserveUpcomingAmount: 20000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 50000,
    interestRate: 24, interestRateKnown: true, minimumPayment: 25,
    minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  datedBonusScenario: knownBonuses
}));
assert.equal(displayedFebExtraSupported.amount, 0,
  'this-month extra stays $0; the extra-choice forecast must not change it');
assert.equal(displayedFebExtraSupported.bonusIncomeScenario.recommendationAmount, 0);
assert.equal(displayedFebExtraSupported.bonusIncomeScenario.expectedIncome.oneTimeAmount,
  displayedFebExtra);
assert.equal(displayedFebExtraSupported.bonusIncomeScenario.expectedIncome.oneTimeMonthKey,
  '2027-02');
assert.equal(
  displayedFebExtraSupported.bonusIncomeScenario.expectedConditionalRecommendation.amount,
  displayedFebExtra,
  'the recommended extra amount stays $37,249.79 in February 2027'
);
const displayedBefore = displayedFebExtraSupported.bonusIncomeScenario.expectedIncome.months;
const displayedAfter = displayedFebExtraSupported.bonusIncomeScenario.expectedIncome.extraChoiceForecast;
const displayedFebBefore = displayedBefore.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
const displayedFebAfter = displayedAfter.months.filter(function(row) {
  return row.monthKey === '2027-02';
})[0];
assert.equal(displayedAfter.appliesExtra, true);
assert.equal(displayedAfter.extraAmount, displayedFebExtra);
assert.equal(displayedAfter.extraMonthKey, '2027-02');
assert.equal(displayedAfter.automatic, false);
assert.equal(displayedAfter.advisory, true);
assert.equal(displayedFebAfter.inflow, 12000,
  'the February bonus remains ordinary scheduled income, counted once');
assert.equal(displayedAfter.appliedToDebt, displayedFebExtra,
  'the $50,000 Chase balance absorbs the full displayed extra');
assert.equal(
  context.round2_(displayedFebBefore.endingCash - displayedFebAfter.endingCash),
  displayedFebExtra,
  'February cash falls by the displayed extra after the bonus is counted as income'
);
assert.equal(displayedAfter.reserveHolds, true,
  'the after-extra walk still holds the protected reserve floor');
assert.ok(displayedAfter.remainingAboveReserveAtLowest + 0.005 >= 0);
assert.equal(displayedAfter.lowestEndingCashMonthKey, '2027-02');
assert.equal(displayedAfter.lowestEndingCash, displayedFebAfter.endingCash);
assert.equal(
  displayedAfter.remainingAboveReserveAtLowest,
  displayedFebAfter.remainingAboveReserve
);
assert.equal(displayedFebAfter.remainingAboveReserve, 0);
assert.equal(displayedAfter.protectedReserveFloor, 15761.62);
assert.equal(displayedAfter.lowestEndingCash, 15761.62);
assert.equal(displayedAfter.currentlySafeAmount, 0,
  'the $37,249.79 February extra is not currently safe to commit before that bonus arrives');
assert.equal(displayedAfter.extraIsFuture, true);
const displayedSepWith = displayedAfter.months.filter(function(row) {
  return row.monthKey === '2027-09';
})[0];
const displayedSepMissing = displayedAfter.laterBonusMissingForecast.months.filter(function(row) {
  return row.monthKey === '2027-09';
})[0];
assert.equal(displayedSepWith.inflow, 8000);
assert.equal(displayedSepMissing.inflow, 0);
assert.equal(
  displayedSepMissing.endingCash,
  context.round2_(displayedSepWith.endingCash - 8000),
  'dropping only the September bonus from the $37,249.79 extra walk changes September cash by that bonus alone'
);
const displayedBaseAfter = displayedFebExtraSupported.bonusIncomeScenario.base.extraChoiceForecast;
if (displayedBaseAfter.appliesExtra !== true) {
  displayedFebExtraSupported.bonusIncomeScenario.base.months.forEach(function(row, i) {
    assert.equal(displayedBaseAfter.months[i].endingCash, row.endingCash);
  });
}

const displayedFebRec = Object.assign({}, bonusPlanRec, {
  bonusIncomeScenario: displayedFebExtraSupported.bonusIncomeScenario,
  expectedIncomePlan: displayedFebExtraSupported.expectedIncomePlan || bonusPlanRec.expectedIncomePlan,
  protection: {
    usableCashAfterBuffers: 41011.41,
    requiredReserveAmount: 35761.62,
    protectedReserveFloor: 15761.62,
    deficit: true
  }
});
uiContext.__debtPayoffBonusPlanSelection_ = 'expected_bonuses';
uiContext.renderDebtPayoffMonthlyRecommendation_(displayedFebRec, displayedFebExtraSupported);
assert.match(recommendationWrap.innerHTML, /Cash and reserve forecast before the extra/);
assert.match(recommendationWrap.innerHTML, /If you choose this extra/);
assert.match(recommendationWrap.innerHTML, /\$37,249\.79/);
assert.match(recommendationWrap.innerHTML,
  /Lowest projected month-end cash: <strong>\$15,761\.62<\/strong> in 2027-02\. Protected reserve floor: \$15,761\.62\. \$0\.00 above the protected reserve floor/);
assert.match(recommendationWrap.innerHTML, /Currently safe to act on now: <strong>\$0\.00<\/strong>/);
assert.match(recommendationWrap.innerHTML, /not an amount allocated or paid directly from a bonus/);
assert.match(recommendationWrap.innerHTML, /Scheduled bonuses remain ordinary income counted once/);
assert.match(recommendationWrap.innerHTML, /Advisory\. Not automatic/);
uiContext.__debtPayoffBonusPlanSelection_ = 'base';
uiContext.renderDebtPayoffMonthlyRecommendation_(displayedFebRec, displayedFebExtraSupported);
assert.match(recommendationWrap.innerHTML, /Cash and reserve forecast before the extra/);
assert.match(recommendationWrap.innerHTML, /If you choose this extra/);

assert.match(styles, /\.debt-payoff-forecast-if-extra/);
assert.match(styles, /\.debt-payoff-extra-choice-lowest/);
assert.match(styles, /\.debt-payoff-forecast-later-bonus-missing/);
assert.match(styles, /\.debt-payoff-extra-choice-unsafe/);

const displayedBonusAmounts = {
  payments: [
    { name: 'Cisco Mid Year Bonus', amount: 20000, known: true, included: true },
    { name: 'Cisco End Year Bonus', amount: 50000, known: true, included: true }
  ]
};
const febExtraSepMissing = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: bonusScenarioAsOfDec,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-12-04',
  recurringIncomeSources: [confirmedIncome('Salary', 1025)],
  usableCashAfterBuffers: 33011.41,
  requiredReserveAmount: 35761.62,
  reserveUpcomingAmount: 20000,
  bills: [{
    payee: 'Rent', amount: 1000, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 50000,
    interestRate: 24, interestRateKnown: true, minimumPayment: 25,
    minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  datedBonusScenario: displayedBonusAmounts
}));
const sepMissingScene = febExtraSepMissing.bonusIncomeScenario;
const sepMissingExpected = sepMissingScene.expectedIncome;
const sepMissingForecast = sepMissingExpected.extraChoiceForecast;
const sepMissingLater = sepMissingForecast.laterBonusMissingForecast;
assert.equal(febExtraSepMissing.amount, 0,
  'this-month extra stays $0; later-bonus safety must not change it');
assert.equal(sepMissingScene.recommendationAmount, 0);
assert.equal(sepMissingExpected.inflowsByMonth['2027-02'], 20000);
assert.equal(sepMissingExpected.inflowsByMonth['2027-09'], 50000);
assert.equal(sepMissingForecast.extraAmount, displayedFebExtra,
  'both September walks use the same $37,249.79 February extra');
assert.equal(sepMissingLater.extraAmount, displayedFebExtra);
assert.equal(sepMissingForecast.extraMonthKey, '2027-02');
assert.equal(sepMissingForecast.currentlySafeAmount, 0);
assert.equal(sepMissingForecast.currentlySafe, false);
assert.equal(sepMissingForecast.extraIsFuture, true);
assert.equal(sepMissingForecast.laterBonusEvents.length, 1);
assert.equal(sepMissingForecast.laterBonusEvents[0].name, 'Cisco End Year Bonus');
assert.equal(sepMissingForecast.laterBonusEvents[0].monthKey, '2027-09');
assert.equal(sepMissingForecast.laterBonusEvents[0].amount, 50000);
const withByMonth = {};
sepMissingForecast.months.forEach(function(row) {
  withByMonth[row.monthKey] = row;
});
const laterByMonth = {};
sepMissingLater.months.forEach(function(row) {
  laterByMonth[row.monthKey] = row;
});
assert.equal(laterByMonth['2027-02'].inflow, 20000,
  'February $20,000 is counted once as received income in the conservative walk');
assert.equal(withByMonth['2027-09'].inflow, 50000);
assert.equal(laterByMonth['2027-09'].inflow, 0,
  'September $50,000 is omitted when missing or delayed; it is not treated as cash');
sepMissingForecast.months.forEach(function(row) {
  var laterRow = laterByMonth[row.monthKey];
  assert.ok(laterRow, row.monthKey);
  if (row.monthKey >= '2027-09') {
    assert.equal(
      laterRow.endingCash,
      context.round2_(row.endingCash - 50000),
      row.monthKey + ': missing-bonus cash equals the with-bonus extra walk minus only the $50,000 September bonus'
    );
  } else {
    assert.equal(laterRow.endingCash, row.endingCash,
      row.monthKey + ': months before September are unchanged when only the September bonus is removed');
  }
});
assert.equal(withByMonth['2027-09'].endingCash, 65761.62);
assert.equal(laterByMonth['2027-09'].endingCash, 15761.62);
assert.equal(laterByMonth['2027-09'].remainingAboveReserve, 0);
assert.equal(withByMonth['2027-11'].endingCash, 65761.62);
assert.equal(laterByMonth['2027-11'].endingCash, 15761.62);
assert.equal(laterByMonth['2027-11'].remainingAboveReserve, 0);
assert.equal(sepMissingExpected.oneTimeAmount, displayedFebExtra,
  'the comparison extra amount is unchanged; only the currently-safe action is withheld');

const sepMissingSelected = context.debtPayoffBonusScenarioSelectedPlan_(
  sepMissingScene, 'expected_bonuses');
assert.equal(sepMissingSelected.currentlySafeAmount, 0);
assert.equal(sepMissingSelected.thisMonthAmount, 0);
assert.equal(sepMissingSelected.oneTimeAmount, displayedFebExtra);
assert.match(sepMissingSelected.actionWithholdReason, /not currently safe to commit/);

const sepMissingRec = Object.assign({}, bonusPlanRec, {
  bonusIncomeScenario: sepMissingScene,
  expectedIncomePlan: febExtraSepMissing.expectedIncomePlan || bonusPlanRec.expectedIncomePlan,
  protection: {
    usableCashAfterBuffers: 33011.41,
    requiredReserveAmount: 35761.62,
    protectedReserveFloor: 15761.62,
    deficit: true
  }
});
uiContext.__debtPayoffBonusPlanSelection_ = 'expected_bonuses';
uiContext.renderDebtPayoffMonthlyRecommendation_(sepMissingRec, febExtraSepMissing);
assert.match(recommendationWrap.innerHTML, /Cash and reserve forecast before the extra/);
assert.match(recommendationWrap.innerHTML, /If you choose this extra/);
assert.match(recommendationWrap.innerHTML,
  /If you choose this extra and a later bonus is missing or delayed/);
assert.match(recommendationWrap.innerHTML, /Currently safe to act on now: <strong>\$0\.00<\/strong>/);
assert.match(recommendationWrap.innerHTML, /Cisco End Year Bonus in 2027-09: \$50,000\.00/);
assert.match(recommendationWrap.innerHTML, /\$37,249\.79/);
assert.match(recommendationWrap.innerHTML,
  /<th scope="row">2027-09<\/th><td class="debt-payoff-num">\$50,000\.00<\/td><td class="debt-payoff-num">\$65,761\.62<\/td>/);
assert.match(recommendationWrap.innerHTML,
  /<th scope="row">2027-09<\/th><td class="debt-payoff-num">\$0\.00<\/td><td class="debt-payoff-num">\$15,761\.62<\/td><td class="debt-payoff-num">\$0\.00<\/td>/);
assert.match(recommendationWrap.innerHTML,
  /<th scope="row">2027-11<\/th><td class="debt-payoff-num">\$0\.00<\/td><td class="debt-payoff-num">\$15,761\.62<\/td>/);
assert.match(recommendationWrap.innerHTML, /Wait until the bonus in 2027-02 has actually arrived/);
uiContext.__debtPayoffBonusPlanSelection_ = 'base';
uiContext.renderDebtPayoffMonthlyRecommendation_(sepMissingRec, febExtraSepMissing);
assert.match(recommendationWrap.innerHTML, /Cash and reserve forecast before the extra/);
assert.match(recommendationWrap.innerHTML, /This plan uses No bonus/);
assert.match(selectedPlanHtml_(recommendationWrap.innerHTML),
  /One-time extra: <strong>\$17,249\.79<\/strong> in 2026-12/);
assert.doesNotMatch(selectedPlanHtml_(recommendationWrap.innerHTML),
  /<th scope="row">2027-02<\/th><td class="debt-payoff-num">\$20,000\.00<\/td>/);

const febBonusArrivedAsOf = new Date(2027, 1, 4);
const febBonusArrived = context.buildDebtPayoffSupportedMonthlyExtra_(Object.assign({}, baseSupported, {
  asOfDate: febBonusArrivedAsOf,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2027-02-04',
  recurringIncomeSources: [confirmedIncome('Salary', 2000)],
  usableCashAfterBuffers: 68000,
  requiredReserveAmount: 35761.62,
  reserveUpcomingAmount: 20000,
  bills: [{
    payee: 'Rent', amount: 5500, amountKnown: true, frequency: 'monthly',
    active: true, varies: 'No', paymentSource: 'CASH'
  }],
  debts: [{
    name: 'Credit Card - Chase', type: 'Credit Card', active: true, balance: 50000,
    interestRate: 24, interestRateKnown: true, minimumPayment: 500,
    minimumPaymentKnown: true, dueDay: 15, dueDayKnown: true
  }],
  datedBonusScenario: displayedBonusAmounts
}));
assert.equal(febBonusArrived.bonusIncomeScenario.expectedIncome.inflowsByMonth['2027-02'],
  undefined,
  'the February bonus is not added again once the snapshot is in February');
assert.equal(febBonusArrived.bonusIncomeScenario.expectedIncome.inflowsByMonth['2027-09'], 50000);
assert.equal(
  febBonusArrived.bonusIncomeScenario.expectedIncome.extraChoiceForecast.currentlySafeAmount,
  0,
  'a remaining September extra is not currently safe after February cash is saved'
);
assert.equal(
  febBonusArrived.bonusIncomeScenario.expectedIncome.extraChoiceForecast.extraIsFuture,
  true
);

assert.match(sliceFunction(client, 'renderDebtPayoffKeepLumpRecurringHtml_'),
  /Keep cash, lump-sum payoff, or recurring extra/);
assert.match(sliceFunction(client, 'renderDebtPayoffKeepLumpRecurringHtml_'),
  /does not recommend a HELOC transfer/);
assert.match(sliceFunction(projection, 'buildDebtPayoffKeepLumpRecurringComparison_'),
  /helocRecommended: false/);
assert.doesNotMatch(sliceFunction(projection, 'buildDebtPayoffKeepLumpRecurringComparison_'),
  /helocRecommended: true/);
assert.match(styles, /\.debt-payoff-action-compare/);
assert.match(styles, /\.debt-payoff-your-plan/);
assert.match(styles, /\.debt-payoff-bonus-plan-selector/);
assert.match(styles, /debt-payoff-expected-note[\s\S]*#475569/);
assert.match(styles, /debt-payoff-expected-note[\s\S]*font-size:\s*12px/);

function slice5Pay(name, amount) {
  return {
    rawPayee: name,
    name: name,
    recurringConfirmed: true,
    cadenceKnown: true,
    frequency: 'biweekly',
    expectedAmount: amount,
    amountKnown: true
  };
}

const slice5CiscoPay = 5469.18;
const slice5Rent = 4475;
const slice5MidBonus = 12000;
const slice5EndBonus = 8000;
const slice5CiscoMonthly = context.debtPayoffScenarioScheduledToMonthly_(
  slice5CiscoPay, 'biweekly');
const slice5AsOf = new Date(2026, 10, 24);
const slice5PlanInput = {
  asOfDate: slice5AsOf,
  openingSnapshotKnown: true,
  openingSnapshotMixed: false,
  openingSnapshotDate: '2026-11-05',
  recurringIncomeSources: [
    slice5Pay('Cisco Pay', slice5CiscoPay),
    confirmedIncome('Oakley House Rent', slice5Rent)
  ],
  datedBonusScenario: {
    payments: [
      {
        name: 'Cisco Mid Year Bonus',
        amount: slice5MidBonus,
        known: true,
        included: true
      },
      {
        name: 'Cisco End Year Bonus',
        amount: slice5EndBonus,
        known: true,
        included: true
      }
    ]
  },
  classifiedInflows: [
    { source: 'Cisco RSU', amount: 66404.98, monthKey: '2026-11' },
    { source: 'Other Stock Sales', amount: 9895.80, monthKey: '2026-11' }
  ],
  irregularReceipts: [
    { source: 'Tax Refund', name: 'Tax Refund', amount: 2100, monthKey: '2026-04' }
  ]
};

const slice5Plan = context.buildDebtPayoffExpectedIncomePlan_(slice5PlanInput);
assert.equal(slice5CiscoMonthly, context.round2_(slice5CiscoPay * 26 / 12),
  'biweekly Cisco pay uses Expected Amount × 26 ÷ 12, not historical month cells');
assert.equal(slice5Plan.recurringMonthly, context.round2_(slice5CiscoMonthly + slice5Rent));
assert.equal(slice5Plan.sources[0].kind, 'paycheck');
assert.equal(slice5Plan.sources[0].cadenceLabel, 'every two weeks');
assert.equal(slice5Plan.sources[0].expectedAmount, slice5CiscoPay);
assert.equal(slice5Plan.sources[1].kind, 'rent');
assert.equal(slice5Plan.sources[1].cadenceLabel, 'monthly');
assert.equal(slice5Plan.sources[1].expectedAmount, slice5Rent);
assert.equal(slice5Plan.qualifier, 'expected, subject to change');
assert.equal(slice5Plan.inflowsByMonth['2027-02'], slice5MidBonus,
  'Cisco Mid Year Bonus is expected in February after the November snapshot');
assert.equal(slice5Plan.inflowsByMonth['2027-09'], slice5EndBonus,
  'Cisco End Year Bonus is expected in September after the November snapshot');
assert.equal(slice5Plan.inflowsByMonth['2026-11'], undefined,
  'November stock-sale cells are not added as future income on a November snapshot');
assert.equal(slice5Plan.inflowsByMonth['2026-04'], undefined,
  'historical irregular receipts are not scheduled forward');
assert.ok(slice5Plan.datedEvents.every(function(row) {
  return row.kind !== 'bonus' || row.monthKey === '2027-02' || row.monthKey === '2027-09';
}));
assert.ok(slice5Plan.withheld.some(function(row) {
  return row.code === 'IRREGULAR_NO_FUTURE_SCHEDULE' && /Cisco RSU/.test(row.reason);
}));
assert.ok(slice5Plan.withheld.some(function(row) {
  return row.code === 'IRREGULAR_NO_FUTURE_SCHEDULE' && /Other Stock Sales/.test(row.reason);
}));
assert.ok(slice5Plan.withheld.some(function(row) {
  return row.code === 'IRREGULAR_NO_FUTURE_SCHEDULE' && /Tax Refund/.test(row.reason);
}));
assert.ok(!slice5Plan.sources.some(function(row) {
  return /bonus|rsu|stock/i.test(row.name);
}), 'bonuses and stock sales must not enter recurring monthly expected income');
assert.match(slice5Plan.currentCashSource, /SYS - Accounts/);

const slice5VariablePlan = context.buildDebtPayoffExpectedIncomePlan_({
  asOfDate: slice5AsOf,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-05',
  recurringIncomeSources: [{
    rawPayee: 'Cisco Pay',
    name: 'Cisco Pay',
    recurringConfirmed: true,
    cadenceKnown: true,
    frequency: 'biweekly',
    expectedAmount: null,
    amountKnown: false
  }],
  datedBonusScenario: {
    payments: [{
      name: 'Cisco Mid Year Bonus',
      amount: null,
      known: false,
      included: false,
      withholdReason: 'Cisco Mid Year Bonus Expected Amount is blank (unknown). Blank was not treated as $0.'
    }]
  }
});
assert.ok(slice5VariablePlan.withheld.some(function(row) {
  return row.code === 'INCOME_AMOUNT_UNKNOWN';
}), 'blank paycheck Expected Amount is withheld, not treated as $0');
assert.ok(slice5VariablePlan.withheld.some(function(row) {
  return row.code === 'BONUS_AMOUNT_UNKNOWN';
}), 'blank bonus Expected Amount is withheld, not treated as $0');
assert.equal(slice5VariablePlan.recurringMonthly, 0);
assert.equal(Object.keys(slice5VariablePlan.inflowsByMonth).length, 0);

const slice5AlreadyInPlan = context.buildDebtPayoffExpectedIncomePlan_({
  asOfDate: slice5AsOf,
  openingSnapshotKnown: true,
  openingSnapshotMixed: false,
  openingSnapshotDate: '2026-11-05',
  recurringIncomeSources: [slice5Pay('Cisco Pay', slice5CiscoPay)],
  classifiedInflows: [
    { source: 'Cisco RSU', amount: 66404.98, monthKey: '2026-11' }
  ],
  irregularReceipts: [
    { source: 'Cisco Pay 1 Nov', name: 'Cisco Pay 1 Nov', amount: 5469.18, monthKey: '2026-11' }
  ]
});
assert.equal(slice5AlreadyInPlan.recurringMonthly, slice5CiscoMonthly,
  'a paycheck already reflected in account balances is not added again as future income');
assert.equal(slice5AlreadyInPlan.inflowsByMonth['2026-11'], undefined);
assert.ok(slice5AlreadyInPlan.withheld.some(function(row) {
  return /Cisco Pay 1 Nov/.test(row.reason || '') && row.code === 'IRREGULAR_NO_FUTURE_SCHEDULE';
}));

const slice5IrregularGrid = [
  ['Name', 'Nov-26', 'Dec-26', 'Type', 'Payee', 'Recurring', 'Frequency', 'Expected Amount'],
  ['Other Stock Sales', 9895.80, '', 'Income', 'Other Stock Sales', 'No', '', ''],
  ['One-time refund', 2100, '', 'Income', 'Tax Refund', 'No', '', '']
];
const slice5IrregularReceipts = context.collectDebtPayoffIrregularIncomeReceipts_(
  slice5IrregularGrid, slice5IrregularGrid);
assert.equal(slice5IrregularReceipts.length, 1,
  'stock-sale rows stay on the classified collector; Recurring=No refunds are irregular receipts');
assert.equal(slice5IrregularReceipts[0].source, 'Tax Refund');
assert.equal(slice5IrregularReceipts[0].monthKey, '2026-11');

const slice5Supported = context.buildDebtPayoffSupportedMonthlyExtra_({
  asOfDate: slice5AsOf,
  recurringIncomeSources: [
    slice5Pay('Cisco Pay', slice5CiscoPay),
    confirmedIncome('Oakley House Rent', slice5Rent)
  ],
  datedBonusScenario: slice5PlanInput.datedBonusScenario,
  classifiedInflows: slice5PlanInput.classifiedInflows,
  irregularReceipts: slice5PlanInput.irregularReceipts,
  openingSnapshotKnown: true,
  openingSnapshotMixed: false,
  openingSnapshotDate: '2026-11-05',
  debts: [{
    name: 'Card', active: true, balance: 8000, minimumPayment: 400,
    minimumPaymentKnown: true, type: 'Credit Card',
    dueDay: 15, dueDayKnown: true
  }],
  bills: [{
    payee: 'Required bills', amount: 2000, amountKnown: true,
    frequency: 'monthly', active: true, paymentSource: 'CASH'
  }],
  cashFlowExpenseFunding: (function() {
    var byPayeeKey = {};
    byPayeeKey[context.debtPayoffScenarioPayeeKey_('Card')] = {
      payee: 'Card',
      flowSource: 'CASH',
      flowSourceKnown: true,
      ytdCost: 4000,
      knownMonthCount: 10,
      completedMonthCount: 10,
      ambiguous: false
    };
    byPayeeKey[context.debtPayoffScenarioPayeeKey_('Required bills')] = {
      payee: 'Required bills',
      flowSource: 'CASH',
      flowSourceKnown: true,
      ytdCost: 20000,
      knownMonthCount: 10,
      completedMonthCount: 10,
      ambiguous: false
    };
    return { flowSourceColumnPresent: true, byPayeeKey: byPayeeKey };
  })(),
  policyFloors: [{
    accountName: 'Samer Robinhood', weeklyAmount: 100, requestedWeeklyPace: 100
  }],
  usableCashAfterBuffers: 18000,
  usableCashKnown: true,
  reserveKnown: true,
  requiredReserveAmount: 5000,
  upcomingExpenses: []
});
assert.equal(slice5Supported.components.recurringIncomeMonthly,
  context.round2_(slice5CiscoMonthly + slice5Rent),
  'bonuses and historical sales must not raise recurring monthly income');
assert.ok(slice5Supported.keepLumpRecurringComparison);
assert.equal(slice5Supported.keepLumpRecurringComparison.helocRecommended, false);
assert.equal(slice5Supported.keepLumpRecurringComparison.keepCash.amount, 18000);
assert.equal(slice5Supported.keepLumpRecurringComparison.keepCash.supported, true);
assert.ok(slice5Supported.keepLumpRecurringComparison.lumpSum.amountKnown);
assert.equal(slice5Supported.cashSafety.bankCashWalkSupported, true);
assert.ok(slice5Supported.amount > 0.005,
  'a complete minimum-payment bank-cash walk can produce extra');
assert.equal(slice5Supported.cashSafety.safe, true);
assert.equal(slice5Supported.keepLumpRecurringComparison.recurringExtra.supported, true);
assert.equal(slice5Supported.keepLumpRecurringComparison.recurringExtra.amount,
  slice5Supported.amount);
assert.ok(Number(slice5Supported.keepLumpRecurringComparison.lumpSum.amount) > 0.005,
  'a complete minimum-payment bank-cash walk can fund a lump that still protects reserve');

const slice5SafetyFail = context.buildDebtPayoffSupportedMonthlyExtra_({
  asOfDate: slice5AsOf,
  recurringIncomeSources: [
    slice5Pay('Cisco Pay', slice5CiscoPay),
    confirmedIncome('Oakley House Rent', slice5Rent)
  ],
  datedBonusScenario: slice5PlanInput.datedBonusScenario,
  classifiedInflows: slice5PlanInput.classifiedInflows,
  openingSnapshotKnown: true,
  openingSnapshotDate: '2026-11-05',
  debts: [{
    name: 'Card', active: true, balance: 8000, minimumPayment: 400,
    minimumPaymentKnown: true
  }],
  bills: [{
    payee: 'Required bills', amount: 2000, amountKnown: true,
    frequency: 'monthly', active: true
  }],
  policyFloors: [],
  usableCashAfterBuffers: 0,
  usableCashKnown: true,
  reserveKnown: true,
  requiredReserveAmount: 18000,
  upcomingExpenses: []
});
assert.equal(slice5SafetyFail.amount, 0,
  '$0 remains the recommendation when usable cash is below the canonical reserve');
assert.equal(slice5SafetyFail.reserveProtects, true);
assert.equal(slice5SafetyFail.keepLumpRecurringComparison.recurringExtra.amount, 0);
assert.equal(slice5SafetyFail.keepLumpRecurringComparison.recurringExtra.supported, false);
assert.equal(slice5SafetyFail.keepLumpRecurringComparison.lumpSum.amount, 0);
assert.equal(slice5SafetyFail.keepLumpRecurringComparison.keepCash.amount, 0);
assert.equal(slice5SafetyFail.keepLumpRecurringComparison.currentRecommendationUnchanged, true);

const slice5Mixed = context.buildDebtPayoffExpectedIncomePlan_({
  openingSnapshotKnown: false,
  openingSnapshotMixed: true,
  openingSnapshotDate: '',
  datedBonusScenario: slice5PlanInput.datedBonusScenario
});
assert.equal(Object.keys(slice5Mixed.inflowsByMonth).length, 0,
  'mixed Balance As Of dates withhold expected bonuses rather than guessing');
assert.ok(slice5Mixed.withheld.some(function(row) {
  return row.code === 'BONUS_SNAPSHOT_MIXED';
}));

const slice5Rec = context.buildDebtPayoffMonthlyRecommendation_(
  [{
    name: 'High APR Card', active: true, balance: 400, interestRate: 24,
    minimumPayment: 20, minimumPaymentKnown: true, interestRateKnown: true
  }],
  slice5SafetyFail,
  { asOfDate: slice5AsOf }
);
assert.equal(slice5Rec.monthlyExtra, 0);
assert.equal(slice5Rec.keepLumpRecurringComparison.recurringExtra.amount, 0);
assert.doesNotMatch(capital, /buildDebtPayoffKeepLumpRecurringComparison_/);
assert.doesNotMatch(rolling, /buildDebtPayoffKeepLumpRecurringComparison_/);
assert.doesNotMatch(thisWeekClient, /keepLumpRecurringComparison|debt_payoff_keep_lump_recurring/);

assert.match(sliceFunction(client, 'renderDebtPayoffMonthlyRecommendation_'),
  /Your plan/);
assert.match(sliceFunction(client, 'renderDebtPayoffWhyThisPlanHtml_'),
  /Why this plan\?/);
assert.match(sliceFunction(client, 'renderDebtPayoffIncomeDetailsHtml_'),
  /Income details/);
assert.match(sliceFunction(client, 'renderDebtPayoffExpectedIncomeNoteHtml_'),
  /Paycheck, rent, and scheduled bonuses are expected and may change/);
assert.match(sliceFunction(client, 'renderDebtPayoffExpectedIncomeNoteHtml_'),
  /debt-payoff-footnote/);
assert.doesNotMatch(sliceFunction(client, 'renderDebtPayoffExpectedIncomeNoteHtml_'),
  /debt-payoff-tone-unknown|debt-payoff-tone-label|<strong>/);
assert.match(sliceFunction(client, 'renderDebtPayoffAccountAsOfHtml_'),
  /Account balances are from mixed dates/);
assert.match(sliceFunction(client, 'renderDebtPayoffAccountAsOfHtml_'),
  /Based on last saved balances as of/);
assert.match(sliceFunction(client, 'renderDebtPayoffAccountAsOfHtml_'),
  /does not reflect today’s cash/);
assert.match(sliceFunction(client, 'renderDebtPayoffAccountAsOfHtml_'),
  /Monthly Review or Assets/);

const asOfStaleHtml = uiContext.renderDebtPayoffAccountAsOfHtml_({
  accountAsOf: {
    mixed: false,
    known: true,
    date: '2026-11-05',
    latestDate: '2026-11-05'
  }
}, null);
assert.match(asOfStaleHtml, /Based on last saved balances as of Nov 5, 2026/);
assert.match(asOfStaleHtml, /does not reflect today’s cash/);
assert.match(asOfStaleHtml, /Monthly Review or Assets/);
assert.doesNotMatch(asOfStaleHtml, /today’s cash<\/p>$/);

const asOfMixedHtml = uiContext.renderDebtPayoffAccountAsOfHtml_({
  accountAsOf: {
    mixed: true,
    known: false,
    earliestDate: '2026-10-01',
    latestDate: '2026-11-20'
  }
}, null);
assert.match(asOfMixedHtml, /Account balances are from mixed dates/);
assert.match(asOfMixedHtml, /Oct 1, 2026/);
assert.match(asOfMixedHtml, /Nov 20, 2026/);
assert.match(asOfMixedHtml, /last saved balances, not today’s cash/);

uiContext.renderDebtPayoffMonthlyRecommendation_({
  state: 'WITHHELD',
  code: 'NO_SURPLUS',
  reason: 'Recurring commitments leave no surplus after required bills.',
  monthlyExtra: 0,
  accountAsOf: { mixed: false, known: true, date: '2026-11-05', latestDate: '2026-11-05' },
  expectedIncomePlan: {
    sources: [{
      name: 'Cisco Pay',
      cadenceLabel: 'every two weeks',
      expectedAmount: 5469.18,
      monthlyEquivalent: 11849.89
    }],
    datedEvents: [{
      name: 'Cisco Mid Year Bonus',
      monthKey: '2027-02',
      amount: 12000
    }],
    withheld: []
  },
  keepLumpRecurringComparison: {
    qualifier: 'expected, subject to change',
    keepCash: { title: 'Keep eligible cash', amount: 0, amountKnown: true, supported: true },
    lumpSum: { title: 'Lump-sum payoff from cash above reserve', amount: 0, amountKnown: true, supported: false },
    recurringExtra: { title: 'Sustainable recurring extra', amount: 0, amountKnown: true, supported: false },
    options: [
      { title: 'Keep eligible cash', amount: 0, amountKnown: true },
      { title: 'Lump-sum payoff from cash above reserve', amount: 0, amountKnown: true },
      { title: 'Sustainable recurring extra', amount: 0, amountKnown: true }
    ]
  },
  breakEven: { state: 'DEFICIT', gapToBreakEven: 300 },
  protection: {
    usableCashAfterBuffers: 0,
    requiredReserveAmount: 44012.19,
    surplusBeforeReserve: -11066.68,
    deficit: true,
    cashPicture: { shortfall: 11066.68, surplus: -11066.68 }
  }
}, {
  available: true,
  amount: 0,
  deficit: true,
  usableCashAfterBuffers: 0,
  requiredReserveAmount: 44012.19,
  recurringSurplusBeforeReserve: -11066.68,
  cashPicture: { shortfall: 11066.68, surplus: -11066.68 },
  accountAsOf: { mixed: false, known: true, date: '2026-11-05', latestDate: '2026-11-05' }
});
const simplifiedHtml = recommendationWrap.innerHTML;
assert.match(simplifiedHtml, /<article class="debt-payoff-your-plan" aria-label="Your plan">/);
assert.match(simplifiedHtml, /No extra payment this month/);
assert.equal((simplifiedHtml.match(/No extra payment this month/g) || []).length, 1);
assert.match(simplifiedHtml, /<p class="debt-payoff-recommendation-amount"><strong>\$0\.00<\/strong><\/p>/);
assert.doesNotMatch(simplifiedHtml, /\$0 extra this month/);
assert.doesNotMatch(simplifiedHtml, /No extra this month/);
assert.equal(0, 0, 'recommendation amount remains $0 extra this month');
assert.match(simplifiedHtml, /Cash after buffers is \$0\.00/);
assert.match(simplifiedHtml, /protected reserve of \$44,012\.19 is not met/);
assert.match(simplifiedHtml, /<summary>Why this plan\?<\/summary>/);
assert.doesNotMatch(simplifiedHtml, /debt-payoff-why-plan[^>]*\sopen/);
assert.match(simplifiedHtml, /<summary>Monthly cash picture<\/summary>/);
assert.match(simplifiedHtml, /Usable cash after buffers: \$0\.00/);
assert.match(simplifiedHtml, /still uncovered/);
assert.match(simplifiedHtml, /Modeled monthly commitments gap[\s\S]*\$11,066\.68/);
assert.match(simplifiedHtml, /not cash loss or bank cash flow/);
assert.match(simplifiedHtml, /Paycheck and rent are expected and may change/);
assert.doesNotMatch(
  simplifiedHtml.split('<summary>Income details</summary>')[0],
  /Cisco Mid Year Bonus[\s\S]*\$12,000\.00/
);
assert.match(simplifiedHtml, /<summary>Income details<\/summary>[\s\S]*Cisco Pay[\s\S]*every two weeks[\s\S]*Cisco Mid Year Bonus[\s\S]*2027-02/);
assert.doesNotMatch(
  simplifiedHtml.split('<summary>Keep cash, lump-sum, and recurring extra</summary>')[0],
  /debt-payoff-action-compare/
);
assert.match(simplifiedHtml, /<summary>Keep cash, lump-sum, and recurring extra<\/summary>/);
assert.doesNotMatch(simplifiedHtml.split('<p class="muted debt-payoff-expected-note')[0],
  /debt-payoff-tone-unknown[\s\S]*expected and may change/);
assert.match(simplifiedHtml, /Based on last saved balances as of Nov 5, 2026/);
assert.doesNotMatch(simplifiedHtml, /This is a recommendation to review/);
assert.match(simplifiedHtml, /No payment is made automatically/);
assert.match(debtOverview, /This is a recommendation; no payment is made automatically/);
assert.doesNotMatch(simplifiedHtml.split('</article>')[0], /debt-payoff-action-compare/);
assert.match(help, /not the main experience when each result is \$0/);
assert.match(help, /without bright emphasis/);
assert.match(help, /expandable Income details/);
assert.match(help, /quiet footnote/);
assert.match(help, /starts collapsed/);
assert.match(help, /action and amount once/);
assert.match(help, /account balance date once/);
assert.equal(slice5Rec.monthlyExtra, 0);
assert.equal(slice5SafetyFail.amount, 0);

console.log('checkDebtPayoffStrategyComparisonRegressions: ok');
