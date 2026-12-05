function getDashboardSnapshot() {
  return buildDashboardSnapshot_();
}

/**
 * Fast first paint for the Overview. It returns only the authoritative current
 * position required by the top cards; History, health, retirement, readiness,
 * income, and suggested-action work stays in the full snapshot requested after
 * the browser has painted this response.
 */
function getDashboardOverviewCoreSnapshot() {
  const ss = getUserSpreadsheet_();
  const current = buildDashboardCurrentPosition_(ss);
  const core = buildDashboardOverviewCoreSnapshot_(ss, null, current);
  core.continuationId = cacheDashboardOverviewCurrentPosition_(ss, current);
  // Reuse the last completed details payload for immediate lower-card paint.
  // It is user-scoped, workbook-scoped, short-lived, and refreshed in the
  // background below. No workbook values are written or shared across users.
  core.cachedDetails = getCachedDashboardOverviewDetails_(ss);
  return core;
}

/**
 * Background continuation for progressive Overview startup. A valid token
 * reuses only the server-calculated aggregate current position from the core
 * response; all heavier details remain fresh reads. Invalid/expired tokens
 * fail closed to the ordinary full snapshot calculation.
 */
function getDashboardOverviewDetails(continuationId) {
  const ss = getUserSpreadsheet_();
  const current = takeDashboardOverviewCurrentPosition_(ss, continuationId);
  const details = buildDashboardSnapshot_(ss, null, null, current);
  cacheDashboardOverviewDetails_(ss, details);
  return details;
}

/**
 * Existing first-load maintenance moved behind the completed Overview render.
 * Best-effort by design: neither trigger registration nor LOG - Activity
 * first-create may turn a successful financial display into a customer error.
 */
function runDashboardPostRenderMaintenance() {
  const ss = getUserSpreadsheet_();
  try {
    if (typeof ensureActivityLogSheet_ === 'function') ensureActivityLogSheet_(ss);
  } catch (_activityMaintenanceErr) { /* non-blocking maintenance */ }
  try {
    if (typeof ensureDebouncePlannerTrigger_ === 'function') ensureDebouncePlannerTrigger_();
  } catch (_triggerMaintenanceErr) { /* non-blocking maintenance */ }
  try {
    if (typeof ensureAccountsBalanceAsOfColumn_ === 'function') {
      var names = typeof getSheetNames_ === 'function' ? getSheetNames_() : null;
      var sheetName = names && names.ACCOUNTS ? names.ACCOUNTS : 'SYS - Accounts';
      var accountsSheet = ss.getSheetByName(sheetName);
      if (accountsSheet) ensureAccountsBalanceAsOfColumn_(accountsSheet);
    }
  } catch (_asOfMaintenanceErr) { /* non-blocking maintenance */ }
  return { ok: true };
}

var DASHBOARD_OVERVIEW_CONTINUATION_CACHE_PREFIX_ = 'DASHBOARD_OVERVIEW_CORE_V1_';
var DASHBOARD_OVERVIEW_CONTINUATION_TTL_SECONDS_ = 120;
var DASHBOARD_OVERVIEW_DETAILS_CACHE_PREFIX_ = 'DASHBOARD_OVERVIEW_DETAILS_V1_';
var DASHBOARD_OVERVIEW_DETAILS_TTL_SECONDS_ = 900;

function dashboardOverviewDetailsCacheKey_(ss) {
  return DASHBOARD_OVERVIEW_DETAILS_CACHE_PREFIX_ + ss.getId();
}

function cacheDashboardOverviewDetails_(ss, snapshot) {
  try {
    var payload = JSON.stringify({
      schemaVersion: 1,
      workbookId: ss.getId(),
      snapshot: snapshot
    });
    // Apps Script cache entries are capped at 100 KB. Fail quietly rather
    // than allowing presentation caching to affect the authoritative read.
    if (payload.length > 90000) return false;
    CacheService.getUserCache().put(
      dashboardOverviewDetailsCacheKey_(ss),
      payload,
      DASHBOARD_OVERVIEW_DETAILS_TTL_SECONDS_
    );
    return true;
  } catch (_cacheWriteErr) {
    return false;
  }
}

function getCachedDashboardOverviewDetails_(ss) {
  try {
    var raw = CacheService.getUserCache().get(dashboardOverviewDetailsCacheKey_(ss));
    if (!raw) return null;
    var payload = JSON.parse(raw);
    if (!payload || payload.schemaVersion !== 1 || payload.workbookId !== ss.getId()) {
      return null;
    }
    return payload.snapshot || null;
  } catch (_cacheReadErr) {
    return null;
  }
}

function cacheDashboardOverviewCurrentPosition_(ss, current) {
  try {
    const continuationId = Utilities.getUuid();
    const canonical = current.canonicalDashboard || {};
    const payload = {
      schemaVersion: 1,
      workbookId: ss.getId(),
      current: {
        cash: round2_(current.cash),
        investments: round2_(current.investments),
        houseValues: round2_(current.houseValues),
        houseLoans: round2_(current.houseLoans),
        houseEquity: round2_(current.houseEquity),
        totalDebt: round2_(current.totalDebt),
        netWorth: round2_(current.netWorth),
        snapshotState: String(current.snapshotState || ''),
        canonicalDashboard: {
          basis: String(canonical.basis || ''),
          sourceMode: canonical.sourceMode || {},
          canonicalStatus: String(canonical.canonicalStatus || '')
        }
      }
    };
    CacheService.getUserCache().put(
      DASHBOARD_OVERVIEW_CONTINUATION_CACHE_PREFIX_ + continuationId,
      JSON.stringify(payload),
      DASHBOARD_OVERVIEW_CONTINUATION_TTL_SECONDS_
    );
    return continuationId;
  } catch (_cacheWriteErr) {
    return '';
  }
}

function takeDashboardOverviewCurrentPosition_(ss, continuationId) {
  const token = String(continuationId || '').trim();
  if (!/^[0-9a-f-]{20,64}$/i.test(token)) return null;
  try {
    const cache = CacheService.getUserCache();
    const key = DASHBOARD_OVERVIEW_CONTINUATION_CACHE_PREFIX_ + token;
    const raw = cache.get(key);
    if (!raw) return null;
    cache.remove(key);
    const payload = JSON.parse(raw);
    if (!payload || payload.schemaVersion !== 1 || payload.workbookId !== ss.getId()) {
      return null;
    }
    const saved = payload.current || {};
    const requiredNumbers = [
      'cash', 'investments', 'houseValues', 'houseLoans',
      'houseEquity', 'totalDebt', 'netWorth'
    ];
    for (let i = 0; i < requiredNumbers.length; i++) {
      const value = saved[requiredNumbers[i]];
      if (typeof value !== 'number' || !isFinite(value)) return null;
    }
    if (['ready', 'partial', 'notSetUp'].indexOf(String(saved.snapshotState || '')) < 0) {
      return null;
    }
    return {
      spreadsheet: ss,
      canonicalSnapshot: null,
      canonicalDashboard: saved.canonicalDashboard || {},
      cash: round2_(saved.cash),
      investments: round2_(saved.investments),
      houseValues: round2_(saved.houseValues),
      houseLoans: round2_(saved.houseLoans),
      houseEquity: round2_(saved.houseEquity),
      totalDebt: round2_(saved.totalDebt),
      netWorth: round2_(saved.netWorth),
      snapshotState: String(saved.snapshotState || '')
    };
  } catch (_cacheReadErr) {
    return null;
  }
}

/**
 * Manual planner refresh — the "Run Planner + Refresh Snapshot"
 * button. Sends the planner email immediately if the workbook has
 * meaningful state and a recipient is configured.
 */
function runPlannerAndRefreshDashboard() {
  if (typeof runDebtPlanner !== 'function') {
    throw new Error('runDebtPlanner() is not available.');
  }

  var performanceTrace = typeof startPerformanceTrace_ === 'function'
    ? startPerformanceTrace_('planner.manual_refresh')
    : null;

  try {
    // Manual button users explicitly asked for an email, so preserve the
    // default send behavior while threading the optional trace through the
    // planner. The trace object never contains workbook or financial data.
    var snapshotContext = {};
    runDebtPlanner({
      emailMode: 'send',
      performanceTrace: performanceTrace,
      snapshotContext: snapshotContext
    });
    touchDashboardSourceUpdated_('planner');
    if (typeof markPerformanceTrace_ === 'function') {
      markPerformanceTrace_(performanceTrace, 'touch_source');
    }

    const snapshot = buildDashboardSnapshot_(
      null, performanceTrace, snapshotContext.canonicalSnapshot);
    if (typeof markPerformanceTrace_ === 'function') {
      markPerformanceTrace_(performanceTrace, 'build_snapshot');
    }
    saveDashboardBaselineSnapshot_(snapshot);
    if (typeof markPerformanceTrace_ === 'function') {
      markPerformanceTrace_(performanceTrace, 'save_baseline');
    }

    return {
      ok: true,
      message: 'Plan refreshed — your outlook is updated',
      snapshot: snapshot,
      performance: typeof finishPerformanceTrace_ === 'function'
        ? finishPerformanceTrace_(performanceTrace, { outcome: 'ok' })
        : null
    };
  } catch (err) {
    if (typeof finishPerformanceTrace_ === 'function') {
      finishPerformanceTrace_(performanceTrace, {
        outcome: 'error',
        failedStage: 'planner_or_snapshot'
      });
    }
    throw err;
  }
}

/**
 * Save-flow planner refresh — fired as a silent background RPC after
 * a save (debt update, bank balance update, investment update, house
 * value update, quick-add payment). Defers the planner email through
 * the debounce queue so a heavy update session (e.g. month-start)
 * doesn't blast 20-50 emails. The background save returns to the UI
 * immediately; the queued email goes out once the user has been
 * quiet long enough (DEBOUNCE_QUIET_WINDOW_MS_) and the time trigger
 * sweeps the queue.
 *
 * The snapshot is still rebuilt and the source-updated touch still
 * fires, so Rolling Debt Payoff and other planner-derived dashboard
 * panels refresh just like before — only the email is debounced.
 */
function runPlannerAndRefreshDashboardFromSave() {
  if (typeof runDebtPlanner !== 'function') {
    throw new Error('runDebtPlanner() is not available.');
  }

  var performanceTrace = typeof startPerformanceTrace_ === 'function'
    ? startPerformanceTrace_('planner.save_refresh')
    : null;

  try {
    var snapshotContext = {};
    runDebtPlanner({
      emailMode: 'defer',
      performanceTrace: performanceTrace,
      snapshotContext: snapshotContext
    });
    touchDashboardSourceUpdated_('planner');
    if (typeof markPerformanceTrace_ === 'function') {
      markPerformanceTrace_(performanceTrace, 'touch_source');
    }

    const snapshot = buildDashboardSnapshot_(
      null, performanceTrace, snapshotContext.canonicalSnapshot);
    if (typeof markPerformanceTrace_ === 'function') {
      markPerformanceTrace_(performanceTrace, 'build_snapshot');
    }
    saveDashboardBaselineSnapshot_(snapshot);
    if (typeof markPerformanceTrace_ === 'function') {
      markPerformanceTrace_(performanceTrace, 'save_baseline');
    }

    return {
      ok: true,
      message: 'Plan refreshed — your outlook is updated',
      snapshot: snapshot,
      performance: typeof finishPerformanceTrace_ === 'function'
        ? finishPerformanceTrace_(performanceTrace, { outcome: 'ok' })
        : null
    };
  } catch (err) {
    if (typeof finishPerformanceTrace_ === 'function') {
      finishPerformanceTrace_(performanceTrace, {
        outcome: 'error',
        failedStage: 'planner_or_snapshot'
      });
    }
    throw err;
  }
}

function buildDashboardCurrentPosition_(optionalSs, optionalCanonicalSnapshot) {
  const ss = optionalSs || getUserSpreadsheet_();

  // Cash and Debt come from REQUIRED setup sheets (SYS - Accounts, INPUT -
  // Debts). Historically, a missing sheet here threw "Missing sheet
  // (after retry+flush): …" and painted a red banner on the overview for
  // any brand-new / blank workbook that had not yet completed onboarding.
  // Phase A2: treat absence as a not-yet-set-up signal and degrade to
  // zero values, exposing the state via the new `state` field below.
  // Investments (SYS - Assets) and Houses (SYS - House Assets) remain
  // OPTIONAL and keep using sumColumnByHeaderForOptionalSheet_.
  let accountsSheet = null;
  let accountsPresent = false;
  try {
    accountsSheet = getSheet_(ss, 'ACCOUNTS');
    accountsPresent = true;
  } catch (_accountsMissingErr) {
    // Fresh workbook before Bank Accounts onboarding: tolerate absence.
  }

  let debtsSheet = null;
  let debtsPresent = false;
  try {
    debtsSheet = getSheet_(ss, 'DEBTS');
    debtsPresent = true;
  } catch (_debtsMissingErr) {
    // Fresh workbook before Debts onboarding: tolerate absence.
  }

  // Financial Integrity Option A, shared by Central and bounded. Prefer each
  // authoritative INPUT domain independently; if a legacy/partial workbook
  // cannot supply one source, retain only that domain's existing Dashboard
  // value. The canonical reader and adapter are read-only and add no schema or
  // environment-specific branch.
  let canonicalSnapshot = optionalCanonicalSnapshot || null;
  if (!canonicalSnapshot) {
    try {
      canonicalSnapshot = readCanonicalFinancialSnapshot_(ss);
    } catch (_canonicalDashboardReadErr) {
      // Preserve the pre-convergence Dashboard values on unexpected legacy
      // shapes. Audit modules can surface the fallback without breaking Overview.
    }
  }

  // Reuse mirror totals already observed by the canonical snapshot so the
  // convergence does not add duplicate SYS-grid reads. The old direct readers
  // remain as the same-environment fallback when the snapshot itself was not
  // available. House-loan and debt fallback reads are deferred unless their
  // canonical source domains are unavailable.
  function mirrorTotalOr_(domain, fallbackRead) {
    const mirror = canonicalSnapshot && canonicalSnapshot.mirrors &&
      canonicalSnapshot.mirrors[domain];
    if (mirror && mirror.available && mirror.mirrorTotal !== null) {
      return round2_(toNumber_(mirror.mirrorTotal));
    }
    try {
      return round2_(toNumber_(fallbackRead()));
    } catch (_legacyDashboardReadErr) {
      return 0;
    }
  }
  const legacyCash = mirrorTotalOr_('cash', function() {
    return accountsPresent ?
      sumColumnByHeader_(accountsSheet, 'Current Balance') : 0;
  });
  const legacyInvestments = mirrorTotalOr_('investments', function() {
    return sumColumnByHeaderForOptionalSheet_(ss, 'ASSETS', 'Current Balance');
  });
  const legacyHouseValues = mirrorTotalOr_('properties', function() {
    return sumColumnByHeaderForOptionalSheet_(ss, 'HOUSE_ASSETS', 'Current Value');
  });
  const canonicalSources = canonicalSnapshot && canonicalSnapshot.sources || {};
  const legacyHouseLoans = canonicalSources.properties && canonicalSources.properties.available
    ? 0
    : sumColumnByHeaderForOptionalSheet_(ss, 'HOUSE_ASSETS', 'Loan Amount Left');
  let legacyTotalDebt = 0;
  if (!(canonicalSources.debts && canonicalSources.debts.available)) {
    try {
      legacyTotalDebt = debtsPresent ? sumDebtBalances_(debtsSheet) : 0;
    } catch (_legacyDebtReadErr) {
      // A malformed legacy debt sheet is represented as unavailable by the
      // canonical reader; keep Overview alive at zero until it is repaired.
    }
  }
  const canonicalDashboard = canonicalDashboardTotals_(canonicalSnapshot, {
    cash: legacyCash,
    investments: legacyInvestments,
    houseValues: legacyHouseValues,
    houseLoans: legacyHouseLoans,
    debt: legacyTotalDebt
  });
  let snapshotState;
  if (accountsPresent && debtsPresent) {
    snapshotState = 'ready';
  } else if (accountsPresent || debtsPresent) {
    snapshotState = 'partial';
  } else {
    snapshotState = 'notSetUp';
  }

  return {
    spreadsheet: ss,
    canonicalSnapshot: canonicalSnapshot,
    canonicalDashboard: canonicalDashboard,
    cash: canonicalDashboard.cash,
    investments: canonicalDashboard.investments,
    houseValues: canonicalDashboard.houseValues,
    houseLoans: canonicalDashboard.houseLoans,
    houseEquity: canonicalDashboard.houseEquity,
    totalDebt: canonicalDashboard.debt,
    netWorth: canonicalDashboard.netWorth,
    snapshotState: snapshotState
  };
}

function buildDashboardOverviewCoreSnapshot_(optionalSs, optionalCanonicalSnapshot, optionalCurrentPosition) {
  const current = optionalCurrentPosition ||
    buildDashboardCurrentPosition_(optionalSs, optionalCanonicalSnapshot);
  return {
    phase: 'core',
    cash: round2_(current.cash),
    investments: round2_(current.investments),
    houseValues: round2_(current.houseValues),
    houseLoans: round2_(current.houseLoans),
    houseEquity: round2_(current.houseEquity),
    debt: round2_(current.totalDebt),
    netWorth: round2_(current.netWorth),
    state: current.snapshotState,
    financialBasis: {
      basis: current.canonicalDashboard.basis,
      sourceMode: current.canonicalDashboard.sourceMode,
      canonicalStatus: current.canonicalDashboard.canonicalStatus
    },
    refreshedAt: Utilities.formatDate(
      new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
  };
}

function buildDashboardSnapshot_(optionalSs, performanceTrace, optionalCanonicalSnapshot, optionalCurrentPosition) {
  const current = optionalCurrentPosition ||
    buildDashboardCurrentPosition_(optionalSs, optionalCanonicalSnapshot);
  const ss = current.spreadsheet;
  const canonicalDashboard = current.canonicalDashboard;
  const cash = current.cash;
  const investments = current.investments;
  const houseValues = current.houseValues;
  const houseLoans = current.houseLoans;
  const houseEquity = current.houseEquity;
  const totalDebt = current.totalDebt;
  const netWorth = current.netWorth;
  const snapshotState = current.snapshotState;
  function markSnapshotStage_(name) {
    if (typeof markPerformanceTrace_ === 'function') {
      markPerformanceTrace_(performanceTrace, name);
    }
  }
  markSnapshotStage_('snapshot_current_position');

  const historyGrid = readDashboardHistoryGrid_(ss);
  const historySnapshots = getLatestHistorySnapshots_(2, ss, historyGrid);
  const historyRows = getAllHistorySnapshotRows_(ss, historyGrid);
  const latestHistory = historySnapshots.length ? historySnapshots[0] : null;
  const propertyBaseline = getDashboardBaselineSnapshot_();

  let deltas = latestHistory
    ? {
        cash: null,
        investments: round2_(investments - Number(latestHistory.investments || 0)),
        houseEquity: round2_(houseValues - Number(latestHistory.houseValues || 0)),
        debt: round2_(totalDebt - Number(latestHistory.debt || 0)),
        netWorth: round2_(netWorth - Number(latestHistory.netWorth || 0)),
        baselineLabel: latestHistory.runLabel || latestHistory.runDate || 'Latest planner run',
        baselineSource: 'history'
      }
    : (propertyBaseline
      ? {
          cash: round2_(cash - Number(propertyBaseline.cash || 0)),
          investments: round2_(investments - Number(propertyBaseline.investments || 0)),
          houseEquity: round2_(houseEquity - Number(propertyBaseline.houseEquity || 0)),
          debt: round2_(totalDebt - Number(propertyBaseline.debt || 0)),
          netWorth: round2_(netWorth - Number(propertyBaseline.netWorth || 0)),
          baselineLabel: propertyBaseline.savedAt || 'Previous saved snapshot',
          baselineSource: 'baseline'
        }
      : null);

  markSnapshotStage_('snapshot_history');

  const invPrior = getPriorMonthInvestmentsTotalFromInput_(ss);
  if (invPrior && invPrior.total !== null) {
    if (!deltas) deltas = {};
    deltas.investments = round2_(investments - invPrior.total);
    deltas.investmentsMoMLabel = invPrior.label;
  } else {
    if (deltas) {
      deltas.investments = null;
      deltas.investmentsMoMLabel = null;
    }
  }

  const cashPrior = getPriorMonthCashTotalFromBankInput_(ss);
  if (cashPrior && cashPrior.total !== null) {
    if (!deltas) deltas = {};
    deltas.cash = round2_(cash - cashPrior.total);
    deltas.cashMoMLabel = cashPrior.label;
  } else {
    if (deltas) {
      deltas.cash = null;
      deltas.cashMoMLabel = null;
    }
  }

  const housePrior = getPriorMonthHouseValuesTotalFromHouseValuesInput_(ss);
  if (housePrior && housePrior.total !== null) {
    if (!deltas) deltas = {};
    deltas.houseEquity = round2_(houseValues - housePrior.total);
    deltas.houseValuesMoMLabel = housePrior.label;
  } else {
    if (deltas) {
      deltas.houseEquity = null;
      deltas.houseValuesMoMLabel = null;
    }
  }

  const debtPrior = getPriorMonthTotalDebtFromHistory_(historyRows);
  if (debtPrior && debtPrior.total !== null) {
    if (!deltas) deltas = {};
    deltas.debt = round2_(totalDebt - debtPrior.total);
    deltas.debtMoMLabel = debtPrior.label;
  } else {
    if (deltas) {
      deltas.debt = null;
      deltas.debtMoMLabel = null;
    }
  }

  if (
    cashPrior &&
    cashPrior.total !== null &&
    invPrior &&
    invPrior.total !== null &&
    housePrior &&
    housePrior.total !== null &&
    debtPrior &&
    debtPrior.total !== null
  ) {
    if (!deltas) deltas = {};
    const priorNetWorth = round2_(cashPrior.total + invPrior.total + housePrior.total - debtPrior.total);
    deltas.netWorth = round2_(netWorth - priorNetWorth);
    deltas.netWorthMoMLabel = invPrior.label;
  } else {
    if (deltas) {
      deltas.netWorth = null;
      deltas.netWorthMoMLabel = null;
    }
  }

  markSnapshotStage_('snapshot_prior_month');

  const latestMetrics = getLatestPlannerHistoryMetrics_(ss, historyGrid);
  markSnapshotStage_('snapshot_latest_metrics');
  const upcoming = getUpcomingExpenseMetricsSafe_(ss);
  markSnapshotStage_('snapshot_upcoming');
  const retirement = getRetirementOverviewSummarySafe_(ss);
  markSnapshotStage_('snapshot_retirement');
  let setupReadiness;
  try {
    setupReadiness = (typeof getOnboardingRequiredReadiness_ === 'function')
      ? getOnboardingRequiredReadiness_(ss, 'normal', performanceTrace)
      : { ready: false, completeCount: 0, total: 5, missingLabels: [] };
  } catch (_setupReadinessErr) {
    // Fail closed: a health score must not appear authoritative when its
    // prerequisite state cannot be verified.
    setupReadiness = {
      ready: false,
      completeCount: 0,
      total: 5,
      missingLabels: []
    };
  }

  const bufferRunway = buildBufferRunway_(latestMetrics, cash);
  const weeklyPick = pickWeeklyBaselineFromRows_(historyRows);
  const attribution = buildNetWorthAttributionWeekly_(
    {
      investments: investments,
      houseValues: houseValues,
      debt: totalDebt,
      netWorth: netWorth
    },
    weeklyPick
  );
  const health = buildFinancialHealthScore_(latestMetrics, upcoming, {
    setupReadiness: setupReadiness,
    now: new Date(),
    spreadsheet: ss,
    historyGrid: historyGrid
  });
  const issues = buildDashboardIssues_(ss, {
    cash: cash,
    investments: investments,
    houseValues: houseValues,
    houseLoans: houseLoans,
    houseEquity: houseEquity,
    debt: totalDebt,
    netWorth: netWorth,
    deltas: deltas,
    upcoming: upcoming,
    retirement: retirement,
    bufferRunway: bufferRunway
  });
  const suggestedActions = buildSuggestedActions_(latestMetrics, upcoming, retirement, bufferRunway);
  markSnapshotStage_('snapshot_health_actions');

  const incomeAllocation = buildIncomeAllocation_(ss);
  const sourceUpdated = getDashboardSourceUpdatedMap_();
  markSnapshotStage_('snapshot_income_and_freshness');

  return {
    cash: round2_(cash),
    investments: round2_(investments),
    houseValues: round2_(houseValues),
    houseLoans: round2_(houseLoans),
    houseEquity: round2_(houseEquity),
    debt: round2_(totalDebt),
    netWorth: round2_(netWorth),
    deltas: deltas,
    attribution: attribution,
    bufferRunway: bufferRunway,
    issues: issues,
    anomalies: issues.map(function(x) { return x.message; }),
    health: health,
    recentChanges: attribution && attribution.items ? attribution.items : [],
    suggestedActions: suggestedActions,
    retirement: retirement,
    incomeAllocation: incomeAllocation,
    state: snapshotState,
    financialBasis: {
      basis: canonicalDashboard.basis,
      sourceMode: canonicalDashboard.sourceMode,
      canonicalStatus: canonicalDashboard.canonicalStatus
    },
    sourceUpdated: sourceUpdated,
    refreshedAt: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
  };
}

/* -------------------------------------------------------------------------- */
/*  10/70/20 Income Allocation (Phase 1 — dashboard visibility only)          */
/* -------------------------------------------------------------------------- */

/**
 * Build the "10/70/20 Plan" payload for the dashboard snapshot. Pure read —
 * never writes transfers, payments, budget rows, or debt payments.
 *
 * Income definition (per product decision): the CURRENT calendar month's
 * income summed from the current year's Cash Flow sheet (active Income rows).
 * If the current month is still $0 (e.g. before payday), fall back to the most
 * recent month that had positive active income — including a prior-year Cash
 * Flow sheet when the current year has no income yet.
 *
 * Reuses the same Cash Flow scan primitives the Income screen uses
 * (getCashFlowHeaderMap_ / parseMonthHeader_ / normalizeYesNo_), so the
 * monthly figure matches what users already see there. Central-safe: operates
 * on the passed user-scoped `ss`. Degrades to an empty (hasIncome=false)
 * payload on any missing-sheet / read error so a blank workbook renders the
 * calm "add income" state instead of a banner.
 *
 * @param {Spreadsheet} ss user-scoped workbook handle
 * @returns {{ income:number, savingsTarget:number, livingTarget:number,
 *             debtTarget:number, monthLabel:string, hasIncome:boolean }}
 */
function buildIncomeAllocation_(ss) {
  var empty = {
    income: 0,
    savingsTarget: 0,
    livingTarget: 0,
    debtTarget: 0,
    monthLabel: '',
    hasIncome: false
  };

  try {
    var today = new Date();
    var curYear = today.getFullYear();
    var curMonth = today.getMonth();

    // Candidate sheets: the current year (for current-month income) plus, when
    // different, the latest year that actually has income so the fallback can
    // reach back into a prior year if the current year is still empty.
    var sheets = [];
    var curSheet = null;
    try { curSheet = getCashFlowSheet_(ss, curYear); } catch (_curErr) { curSheet = null; }
    if (curSheet) sheets.push(curSheet);

    var latestYear = (typeof findLatestCashFlowYearWithIncome_ === 'function')
      ? findLatestCashFlowYearWithIncome_(ss)
      : null;
    if (latestYear != null && latestYear !== curYear) {
      try {
        var latestSheet = getCashFlowSheet_(ss, latestYear);
        if (latestSheet) sheets.push(latestSheet);
      } catch (_latestErr) { /* ignore */ }
    }

    if (!sheets.length) return empty;

    // 1) Preferred: the current calendar month's income.
    if (curSheet) {
      var curMonths = listActiveIncomeMonthlyTotals_(curSheet);
      for (var i = 0; i < curMonths.length; i++) {
        var cm = curMonths[i];
        if (
          cm.total > 0 &&
          cm.date.getFullYear() === curYear &&
          cm.date.getMonth() === curMonth
        ) {
          return finalizeIncomeAllocation_(cm.total, cm.label);
        }
      }
    }

    // 2) Fallback: most recent month (by month date) with positive active
    //    income across the candidate sheets.
    var best = null;
    for (var s = 0; s < sheets.length; s++) {
      var months = listActiveIncomeMonthlyTotals_(sheets[s]);
      for (var j = 0; j < months.length; j++) {
        var m = months[j];
        if (m.total > 0 && (!best || m.date.getTime() > best.date.getTime())) {
          best = m;
        }
      }
    }
    if (best) return finalizeIncomeAllocation_(best.total, best.label);

    return empty;
  } catch (_err) {
    return empty;
  }
}

/**
 * Derive the four 10/70/20 figures from a monthly income value.
 */
function finalizeIncomeAllocation_(income, monthLabel) {
  var inc = round2_(income);
  return {
    income: inc,
    savingsTarget: round2_(inc * 0.10),
    livingTarget: round2_(inc * 0.70),
    debtTarget: round2_(inc * 0.20),
    monthLabel: monthLabel || '',
    hasIncome: inc > 0
  };
}

/**
 * Return per-month combined totals of ACTIVE Income rows for one Cash Flow
 * sheet. Mirrors the active-Income scan in analyzeIncomeGroupsInSheet_
 * (income_sources.js) but keyed by month column instead of payee group.
 *
 * @returns {Array<{ col:number, label:string, date:Date, total:number }>}
 */
function listActiveIncomeMonthlyTotals_(sheet) {
  var out = [];
  if (!sheet) return out;

  var headerMap;
  try { headerMap = getCashFlowHeaderMap_(sheet); } catch (_e) { return out; }

  var display = sheet.getDataRange().getDisplayValues();
  if (!display || display.length < 2) return out;

  var headers = display[0] || [];
  var monthCols = [];
  for (var c = 0; c < headers.length; c++) {
    var d = parseMonthHeader_(headers[c]);
    if (d) monthCols.push({ col: c, label: String(headers[c] || '').trim(), date: d });
  }
  if (!monthCols.length) return out;

  var typeCol = headerMap.typeColZero;
  var activeCol = headerMap.activeColZero;

  var totals = [];
  for (var t0 = 0; t0 < monthCols.length; t0++) totals.push(0);

  for (var r = 1; r < display.length; r++) {
    var row = display[r] || [];
    var typeVal = String(row[typeCol] || '').trim().toLowerCase();
    if (typeVal !== 'income') continue;
    if (activeCol !== -1) {
      var rawActive = String(row[activeCol] || '').trim();
      if (rawActive && normalizeYesNo_(rawActive) === 'no') continue;
    }
    for (var mi = 0; mi < monthCols.length; mi++) {
      var val = toNumber_(row[monthCols[mi].col]);
      if (isFinite(val)) totals[mi] += val;
    }
  }

  for (var k = 0; k < monthCols.length; k++) {
    out.push({
      col: monthCols[k].col,
      label: monthCols[k].label,
      date: monthCols[k].date,
      total: round2_(totals[k])
    });
  }
  return out;
}

function readDashboardHistoryGrid_(optionalSs) {
  const ss = optionalSs || getUserSpreadsheet_();
  const sheet = ss.getSheetByName('OUT - History');
  if (!sheet) return { values: [], display: [] };
  const range = sheet.getDataRange();
  return {
    values: range.getValues(),
    display: range.getDisplayValues()
  };
}

function getLatestHistorySnapshots_(count, optionalSs, optionalHistoryGrid) {
  const grid = optionalHistoryGrid || readDashboardHistoryGrid_(optionalSs);
  const values = grid.values || [];
  const display = grid.display || [];
  if (display.length < 2) return [];

  const headers = display[0];
  const runDateCol = headers.indexOf('Run Date');
  const runLabelCol = headers.indexOf('Run Label');
  const investmentsCol = headers.indexOf('Total Financial Assets');
  const houseValuesCol = headers.indexOf('Total Real Estate Assets');
  const debtCol = headers.indexOf('Total Liabilities');
  const assetsCol = headers.indexOf('Total Assets');
  const netWorthCol = headers.indexOf('Net Worth');

  if (runDateCol === -1 || investmentsCol === -1 || houseValuesCol === -1 || debtCol === -1 || assetsCol === -1 || netWorthCol === -1) {
    return [];
  }

  const out = [];
  for (let r = values.length - 1; r >= 1; r--) {
    const runDate = String(display[r][runDateCol] || '').trim();
    if (!runDate) continue;

    out.push({
      runDate: runDate,
      runLabel: runLabelCol === -1 ? '' : String(display[r][runLabelCol] || '').trim(),
      investments: round2_(toNumber_(values[r][investmentsCol])),
      houseValues: round2_(toNumber_(values[r][houseValuesCol])),
      debt: round2_(toNumber_(values[r][debtCol])),
      totalAssets: round2_(toNumber_(values[r][assetsCol])),
      netWorth: round2_(toNumber_(values[r][netWorthCol]))
    });

    if (out.length >= count) break;
  }

  return out;
}

/**
 * INPUT - Debts has no monthly columns; use the latest OUT - History row whose Run Date
 * falls in the prior calendar month (script timezone) for Total Liabilities.
 */
function getPriorMonthTotalDebtFromHistory_(optionalHistoryRows) {
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const parts = Utilities.formatDate(now, tz, 'yyyy-MM-dd').split('-');
  const curY = parseInt(parts[0], 10);
  const curM = parseInt(parts[1], 10);
  var prevY = curY;
  var prevM = curM - 1;
  if (prevM < 1) {
    prevM = 12;
    prevY -= 1;
  }
  const targetMonthIndex = prevM - 1;

  const rows = optionalHistoryRows || getAllHistorySnapshotRows_();
  var best = null;
  var bestTime = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var d = r.runDate;
    if (d.getFullYear() !== prevY || d.getMonth() !== targetMonthIndex) continue;
    var t = d.getTime();
    if (t > bestTime) {
      bestTime = t;
      best = r;
    }
  }
  if (!best) {
    return { total: null, label: '' };
  }
  var label = Utilities.formatDate(new Date(prevY, targetMonthIndex, 1), tz, 'MMM yyyy');
  return { total: best.debt, label: label };
}

function stripDateOnly_(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseHistoryRunDate_(cellValue, displayValue) {
  if (cellValue instanceof Date && !isNaN(cellValue.getTime())) {
    return stripDateOnly_(cellValue);
  }
  const s = String(displayValue || '').trim();
  try {
    const iso = parseIsoDateLocal_(s);
    if (iso) return stripDateOnly_(iso);
  } catch (isoErr) {
    /* not YYYY-MM-DD */
  }
  const parsed = Date.parse(s);
  if (!isNaN(parsed)) return stripDateOnly_(new Date(parsed));
  return null;
}

function getAllHistorySnapshotRows_(optionalSs, optionalHistoryGrid) {
  const grid = optionalHistoryGrid || readDashboardHistoryGrid_(optionalSs);
  const values = grid.values || [];
  const display = grid.display || [];
  if (display.length < 2) return [];

  const headers = display[0];
  const runDateCol = headers.indexOf('Run Date');
  const runLabelCol = headers.indexOf('Run Label');
  const investmentsCol = headers.indexOf('Total Financial Assets');
  const houseValuesCol = headers.indexOf('Total Real Estate Assets');
  const debtCol = headers.indexOf('Total Liabilities');
  const assetsCol = headers.indexOf('Total Assets');
  const netWorthCol = headers.indexOf('Net Worth');

  if (runDateCol === -1 || investmentsCol === -1 || houseValuesCol === -1 || debtCol === -1 || assetsCol === -1 || netWorthCol === -1) {
    return [];
  }

  const out = [];
  for (let r = 1; r < values.length; r++) {
    const runDateObj = parseHistoryRunDate_(values[r][runDateCol], display[r][runDateCol]);
    if (!runDateObj) continue;

    out.push({
      runDate: runDateObj,
      runLabel: runLabelCol === -1 ? '' : String(display[r][runLabelCol] || '').trim(),
      investments: round2_(toNumber_(values[r][investmentsCol])),
      houseValues: round2_(toNumber_(values[r][houseValuesCol])),
      debt: round2_(toNumber_(values[r][debtCol])),
      totalAssets: round2_(toNumber_(values[r][assetsCol])),
      netWorth: round2_(toNumber_(values[r][netWorthCol]))
    });
  }

  return out;
}

function pickWeeklyBaselineFromRows_(rows) {
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const today = stripDateOnly_(now);
  const cutoff = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7);

  if (!rows.length) {
    return {
      baseline: null,
      insufficientHistory: true,
      note: 'Weekly changes will appear after your first Financial Plan refresh.',
      daysSinceBaseline: null
    };
  }

  const older = rows.filter(function(r) {
    return r.runDate.getTime() <= cutoff.getTime();
  });

  if (older.length) {
    older.sort(function(a, b) {
      return b.runDate.getTime() - a.runDate.getTime();
    });
    const b = older[0];
    const days = Math.round((today.getTime() - b.runDate.getTime()) / 86400000);
    return {
      baseline: b,
      insufficientHistory: false,
      note: '',
      daysSinceBaseline: days
    };
  }

  rows.sort(function(a, b) {
    return a.runDate.getTime() - b.runDate.getTime();
  });
  const oldest = rows[0];
  const days = Math.round((today.getTime() - oldest.runDate.getTime()) / 86400000);
  return {
    baseline: oldest,
    insufficientHistory: true,
    note:
      'No planner run at least 7 days ago yet — comparing to earliest available (' +
      Utilities.formatDate(oldest.runDate, tz, 'MMM d, yyyy') +
      ').',
    daysSinceBaseline: days
  };
}

function buildNetWorthAttributionWeekly_(current, pickMeta) {
  const b = pickMeta && pickMeta.baseline;
  const tz = Session.getScriptTimeZone();

  if (!pickMeta || !b) {
    return {
      items: [],
      baselineLabel: '',
      baselineDetail: '',
      note: (pickMeta && pickMeta.note) || 'Weekly changes are not available yet.',
      insufficientHistory: true,
      comparisonMode: 'weekly'
    };
  }

  const items = [
    {
      key: 'financialAssets',
      label: 'Financial Assets',
      value: round2_(current.investments - b.investments)
    },
    {
      key: 'realEstate',
      label: 'Real Estate Value',
      value: round2_(current.houseValues - b.houseValues)
    },
    {
      key: 'liabilities',
      label: 'Total Liabilities',
      value: round2_(b.debt - current.debt)
    },
    {
      key: 'netWorth',
      label: 'Net Worth',
      value: round2_(current.netWorth - b.netWorth)
    }
  ];

  const dateFmt = Utilities.formatDate(b.runDate, tz, 'MMM d, yyyy');
  const baselineLabel = b.runLabel ? b.runLabel + ' · ' + dateFmt : dateFmt;
  const todayForDetail = stripDateOnly_(new Date());
  const cutoffForDetail = new Date(todayForDetail.getFullYear(), todayForDetail.getMonth(), todayForDetail.getDate() - 7);
  let baselineDetail =
    'Live sheet balances vs planner run on ' +
    dateFmt +
    ' (' +
    (pickMeta.daysSinceBaseline != null ? pickMeta.daysSinceBaseline : '—') +
    ' days ago). Baseline = latest run on or before ' +
    Utilities.formatDate(cutoffForDetail, tz, 'MMM d, yyyy') +
    '.';

  if (pickMeta.insufficientHistory) {
    baselineDetail += ' (No run that old yet — earliest run used.)';
  }

  return {
    items: items,
    baselineLabel: baselineLabel,
    baselineDetail: baselineDetail,
    note: pickMeta.note || '',
    insufficientHistory: pickMeta.insufficientHistory,
    comparisonMode: 'weekly'
  };
}

function getLatestPlannerHistoryMetrics_(optionalSs, optionalHistoryGrid) {
  return getPlannerHistoryMetricsByOffset_(0, optionalSs, optionalHistoryGrid);
}

function getPreviousPlannerHistoryMetrics_() {
  return getPlannerHistoryMetricsByOffset_(1);
}

function readPlannerHistoryMetricsRow_(values, display, r) {
  const headers = display[0];
  const cols = {
    runDate: headers.indexOf('Run Date'),
    runLabel: headers.indexOf('Run Label'),
    month: headers.indexOf('Month'),
    mode: headers.indexOf('Mode'),
    stability: headers.indexOf('Monthly Stability'),
    projectedCashFlow: headers.indexOf('Projected Cash Flow'),
    previousCashFlow: headers.indexOf('Previous Month Cash Flow'),
    usableCash: headers.indexOf('Usable Cash After Buffers'),
    ccDebt: headers.indexOf('Total Active Credit Card Debt'),
    totalDebt: headers.indexOf('Total Liabilities'),
    totalAssets: headers.indexOf('Total Assets'),
    minPayments: headers.indexOf('Total Minimum Payments'),
    payoffTarget: headers.indexOf('Estimated Months To Pay Off Target'),
    payoffAll: headers.indexOf('Estimated Months To Pay Off All Cards')
  };

  if (cols.runDate === -1) return null;
  const runDate = String(display[r][cols.runDate] || '').trim();
  if (!runDate) return null;

  return {
    runDate: runDate,
    runLabel: cols.runLabel === -1 ? '' : String(display[r][cols.runLabel] || '').trim(),
    month: cols.month === -1 ? '' : String(display[r][cols.month] || '').trim(),
    mode: cols.mode === -1 ? '' : String(display[r][cols.mode] || '').trim(),
    stability: cols.stability === -1 ? '' : String(display[r][cols.stability] || '').trim(),
    projectedCashFlow: cols.projectedCashFlow === -1 ? 0 : round2_(toNumber_(values[r][cols.projectedCashFlow])),
    previousCashFlow: cols.previousCashFlow === -1 ? 0 : round2_(toNumber_(values[r][cols.previousCashFlow])),
    usableCash: cols.usableCash === -1 ? 0 : round2_(toNumber_(values[r][cols.usableCash])),
    ccDebt: cols.ccDebt === -1 ? 0 : round2_(toNumber_(values[r][cols.ccDebt])),
    totalDebt: cols.totalDebt === -1 ? 0 : round2_(toNumber_(values[r][cols.totalDebt])),
    totalAssets: cols.totalAssets === -1 ? 0 : round2_(toNumber_(values[r][cols.totalAssets])),
    minPayments: cols.minPayments === -1 ? 0 : round2_(toNumber_(values[r][cols.minPayments])),
    payoffTarget: cols.payoffTarget === -1 ? 0 : round2_(toNumber_(values[r][cols.payoffTarget])),
    payoffAll: cols.payoffAll === -1 ? 0 : round2_(toNumber_(values[r][cols.payoffAll]))
  };
}

function getPlannerHistoryMetricsByOffset_(offsetFromLatest, optionalSs, optionalHistoryGrid) {
  const grid = optionalHistoryGrid || readDashboardHistoryGrid_(optionalSs);
  const values = grid.values || [];
  const display = grid.display || [];
  if (display.length < 2) return null;

  const headers = display[0];
  const runDateCol = headers.indexOf('Run Date');
  if (runDateCol === -1) return null;

  const validRows = [];
  for (let r = values.length - 1; r >= 1; r--) {
    const runDate = String(display[r][runDateCol] || '').trim();
    if (!runDate) continue;
    validRows.push(r);
  }

  if (offsetFromLatest >= validRows.length) return null;

  const r = validRows[offsetFromLatest];
  return readPlannerHistoryMetricsRow_(values, display, r);
}

/** Latest planner run in the prior calendar month (script TZ), for health score MoM. */
function getPriorMonthPlannerHistoryMetrics_(optionalSs, optionalHistoryGrid) {
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const parts = Utilities.formatDate(now, tz, 'yyyy-MM-dd').split('-');
  const curY = parseInt(parts[0], 10);
  const curM = parseInt(parts[1], 10);
  var prevY = curY;
  var prevM = curM - 1;
  if (prevM < 1) {
    prevM = 12;
    prevY -= 1;
  }
  const targetMonthIndex = prevM - 1;

  const grid = optionalHistoryGrid || readDashboardHistoryGrid_(optionalSs);
  const values = grid.values || [];
  const display = grid.display || [];
  if (display.length < 2) return { metrics: null, label: '' };

  const headers = display[0];
  const runDateCol = headers.indexOf('Run Date');
  if (runDateCol === -1) return { metrics: null, label: '' };

  var bestRow = -1;
  var bestTime = 0;
  for (var r = 1; r < values.length; r++) {
    const runDateObj = parseHistoryRunDate_(values[r][runDateCol], display[r][runDateCol]);
    if (!runDateObj) continue;
    if (runDateObj.getFullYear() !== prevY || runDateObj.getMonth() !== targetMonthIndex) continue;
    const t = runDateObj.getTime();
    if (t > bestTime) {
      bestTime = t;
      bestRow = r;
    }
  }
  if (bestRow === -1) return { metrics: null, label: '' };

  const metrics = readPlannerHistoryMetricsRow_(values, display, bestRow);
  if (!metrics) return { metrics: null, label: '' };

  const label = Utilities.formatDate(new Date(prevY, targetMonthIndex, 1), tz, 'MMM yyyy');
  return { metrics: metrics, label: label };
}

function buildBufferRunway_(latestMetrics, cash) {
  // Truly-blank case: no planner history AND no live cash signal.
  // Without this guard, `buildRunwayFromValues_(0, 0, 0)` returns a
  // confident-sounding "Growing / stable · Projected monthly cash
  // flow is non-negative." payload because `cf >= 0` is vacuously true
  // when every input is zero. On a brand-new workbook that reads as
  // the planner asserting things are fine before the user has entered
  // a single number — the same "false confidence" class of bug we
  // just removed from the Retirement tab + Overview Retirement card.
  //
  // `buildRunwayFromValues_` stays unchanged: its math contract is
  // correct (zeros in → "non-negative" out) and other callers / the
  // partial-cash branch below still rely on it. We fix the issue at
  // the caller layer where we can still tell "no signal at all" from
  // "legitimate zeros". Payload shape is preserved so the existing
  // `renderBufferRunway` path renders it with no UI change.
  const numericCash = Number(cash);
  const hasLiveCashSignal = !isNaN(numericCash) && numericCash > 0;
  if (!latestMetrics && !hasLiveCashSignal) {
    return {
      months: null,
      label: '—',
      detail: 'Run the planner to see how long your cash covers burn.',
      monthsLine: null
    };
  }
  if (!latestMetrics) {
    return buildRunwayFromValues_(cash, 0, 0);
  }
  return buildRunwayFromValues_(latestMetrics.usableCash, latestMetrics.projectedCashFlow, latestMetrics.minPayments);
}

/**
 * minPaymentsOpt: optional total minimum payments (planner). When projected cash flow is non-negative,
 * monthsLine uses usable ÷ min payments as "months of minimum-payment coverage". When cash flow is
 * negative (burn mode), monthsLine is omitted so the UI does not repeat the same value as label.
 */
function buildRunwayFromValues_(usableCash, projectedCashFlow, minPaymentsOpt) {
  const usable = Number(usableCash || 0);
  const cf = Number(projectedCashFlow || 0);
  const minPay = Number(minPaymentsOpt || 0);

  if (cf >= 0) {
    var monthsLine = '—';
    if (usable > 0 && minPay > 0) {
      monthsLine = round2_(usable / minPay).toFixed(1) + ' months';
    } else if (usable > 0 && minPay <= 0) {
      monthsLine = 'Many months+';
    }
    return {
      months: null,
      label: 'Growing / stable',
      detail: 'Projected monthly cash flow is non-negative.',
      monthsLine: monthsLine
    };
  }

  const burn = Math.abs(cf);
  const months = burn > 0 ? round2_(usable / burn) : null;

  if (usable <= 0) {
    return {
      months: 0,
      label: '0.0 months',
      detail: 'Usable cash is already at or below zero.',
      monthsLine: null
    };
  }

  return {
    months: months,
    label: months === null ? '—' : months.toFixed(1) + ' months',
    detail: 'Based on usable cash after buffers and projected monthly cash flow.',
    monthsLine: null
  };
}

function computeFinancialHealthScoreNumber_(metrics, upcomingData) {
  let score = 100;
  const drivers = [];
  const upcoming = upcomingData || {
    overduePlannedCount: 0,
    overduePlannedAmount: 0,
    next7PlannedAmount: 0,
    next30PlannedAmount: 0
  };

  if (metrics.projectedCashFlow < 0) {
    const penalty = Math.min(35, Math.ceil(Math.abs(metrics.projectedCashFlow) / 5000) * 5);
    score -= penalty;
    drivers.push('Projected cash flow is negative at ' + fmtCurrency_(metrics.projectedCashFlow) + '.');
  } else {
    drivers.push('Projected cash flow is positive at ' + fmtCurrency_(metrics.projectedCashFlow) + '.');
  }

  if (metrics.usableCash <= 0) {
    score -= 20;
    drivers.push('Usable cash after buffers is at or below zero.');
  } else if (metrics.usableCash < 25000) {
    score -= 10;
    drivers.push('Usable cash after buffers is tight at ' + fmtCurrency_(metrics.usableCash) + '.');
  } else {
    drivers.push('Usable cash after buffers is healthy at ' + fmtCurrency_(metrics.usableCash) + '.');
  }

  const debtToAssets = metrics.totalAssets > 0 ? (metrics.totalDebt / metrics.totalAssets) : 0;
  if (debtToAssets >= 0.50) {
    score -= 20;
    drivers.push('Debt is high relative to assets (' + round2_(debtToAssets * 100) + '%).');
  } else if (debtToAssets >= 0.30) {
    score -= 10;
    drivers.push('Debt-to-assets ratio is elevated (' + round2_(debtToAssets * 100) + '%).');
  }

  if (metrics.ccDebt >= 100000) {
    score -= 15;
    drivers.push('Active credit card debt is very high at ' + fmtCurrency_(metrics.ccDebt) + '.');
  } else if (metrics.ccDebt >= 50000) {
    score -= 8;
    drivers.push('Active credit card debt is elevated at ' + fmtCurrency_(metrics.ccDebt) + '.');
  }

  if (metrics.payoffAll >= 48) {
    score -= 20;
    drivers.push('Estimated payoff horizon is long at ' + round2_(metrics.payoffAll) + ' months.');
  } else if (metrics.payoffAll >= 24) {
    score -= 10;
    drivers.push('Estimated payoff horizon is moderate at ' + round2_(metrics.payoffAll) + ' months.');
  }

  if (upcoming.overduePlannedCount > 0) {
    score -= Math.min(10, upcoming.overduePlannedCount * 2);
    drivers.push(upcoming.overduePlannedCount + ' overdue upcoming expense(s).');
  }

  // A “Strong” label must never contradict the visible cash outlook.
  if (metrics.projectedCashFlow < 0 || metrics.usableCash <= 0) {
    score = Math.min(score, 84);
  }

  score = Math.max(0, Math.min(100, round2_(score)));
  return { score: score, drivers: drivers };
}

function buildFinancialHealthReadiness_(setupReadiness, latestMetrics, nowOpt) {
  var setup = setupReadiness || {};
  if (setup.ready !== true) {
    var completeCount = Number(setup.completeCount || 0);
    var total = Number(setup.total || 5);
    return {
      ready: false,
      availability: 'setup_incomplete',
      label: 'Setup incomplete',
      summary: completeCount + ' of ' + total +
        ' required setup areas are ready. Finish Setup / Review before relying on a health score.'
    };
  }

  if (!latestMetrics) {
    return {
      ready: false,
      availability: 'unavailable',
      label: 'Unavailable',
      summary: 'Run the planner to generate health scoring.'
    };
  }

  var now = nowOpt instanceof Date ? nowOpt : new Date();
  var runDate = latestMetrics.runDate instanceof Date
    ? latestMetrics.runDate
    : parseHistoryRunDate_(null, latestMetrics.runDate);
  var planMonth = parseMonthHeader_(latestMetrics.month);
  var runIsCurrent = runDate &&
    runDate.getFullYear() === now.getFullYear() &&
    runDate.getMonth() === now.getMonth();
  var monthIsCurrent = planMonth &&
    planMonth.getFullYear() === now.getFullYear() &&
    planMonth.getMonth() === now.getMonth();

  if (!runIsCurrent || !monthIsCurrent) {
    var monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];
    var currentMonth = monthNames[now.getMonth()] + '-' + String(now.getFullYear()).slice(-2);
    return {
      ready: false,
      availability: 'stale',
      label: 'Needs refresh',
      summary: 'Refresh your Financial Plan for ' + currentMonth +
        ' before relying on a health score.'
    };
  }

  return {
    ready: true,
    availability: 'ready',
    label: '',
    summary: ''
  };
}

function buildFinancialHealthScore_(latestMetrics, upcoming, options) {
  var opts = options || {};
  var readiness = buildFinancialHealthReadiness_(
    opts.setupReadiness,
    latestMetrics,
    opts.now
  );
  if (!readiness.ready) {
    return {
      score: null,
      label: readiness.label,
      color: 'neutral',
      summary: readiness.summary,
      drivers: [],
      baselineLabel: latestMetrics ? (latestMetrics.runLabel || latestMetrics.runDate || '') : '',
      trend: null,
      availability: readiness.availability,
      setupReadiness: opts.setupReadiness || null
    };
  }

  const upcomingData = upcoming || {
    overduePlannedCount: 0,
    overduePlannedAmount: 0,
    next7PlannedAmount: 0,
    next30PlannedAmount: 0
  };

  const current = computeFinancialHealthScoreNumber_(latestMetrics, upcomingData);
  const score = current.score;
  const drivers = current.drivers;

  let label = 'Critical';
  let color = 'bad';
  if (score >= 85) {
    label = 'Strong';
    color = 'great';
  } else if (score >= 70) {
    label = 'Good';
    color = 'good';
  } else if (score >= 55) {
    label = 'Fair';
    color = 'fair';
  } else if (score >= 40) {
    label = 'At Risk';
    color = 'warn';
  }

  let trend = null;
  const priorPack = getPriorMonthPlannerHistoryMetrics_(opts.spreadsheet, opts.historyGrid);
  if (priorPack.metrics) {
    const emptyUpcoming = {
      overduePlannedCount: 0,
      overduePlannedAmount: 0,
      next7PlannedAmount: 0,
      next30PlannedAmount: 0
    };
    const prior = computeFinancialHealthScoreNumber_(priorPack.metrics, emptyUpcoming);
    trend = {
      change: round2_(score - prior.score),
      monthLabel: priorPack.label
    };
  }

  return {
    score: score,
    label: label,
    color: color,
    summary: label + ' financial health based on the latest planner run and upcoming obligations.',
    drivers: drivers,
    baselineLabel: latestMetrics.runLabel || latestMetrics.runDate || '',
    trend: trend,
    availability: 'ready',
    setupReadiness: opts.setupReadiness || null
  };
}

function buildDashboardIssues_(ss, snapshot) {
  const out = [];

  // Phase A2: required sheets (SYS - Accounts / INPUT - Debts) may be
  // absent on a fresh / not-yet-set-up workbook. Skip the corresponding
  // issue categories instead of letting "Missing sheet (after
  // retry+flush)" bubble up and abort the whole snapshot.
  try {
    getAccountsBelowMinBufferIssues_(getSheet_(ss, 'ACCOUNTS')).forEach(function(issue) {
      out.push(issue);
    });
  } catch (_accountsIssuesMissingErr) {
    // No Accounts sheet yet → no bank-buffer issues to surface.
  }

  try {
    getHighUtilizationDebtIssues_(getSheet_(ss, 'DEBTS'), 80).forEach(function(issue) {
      out.push(issue);
    });
  } catch (_debtsIssuesMissingErr) {
    // No Debts sheet yet → no utilization issues to surface.
  }

  const upcoming = snapshot.upcoming || {};
  const upcomingRows = upcoming.rows || [];

  upcomingRows.forEach(function(row) {
    if (row.status !== 'Planned') return;

    if (row.dayBucket === 'Overdue') {
      out.push({
        type: 'upcoming_overdue',
        severity: 'danger',
        tab: 'upcoming',
        expenseId: row.id,
        message: 'Upcoming expense "' + row.expenseName + '" is overdue at ' + fmtCurrency_(row.amount) + ' due ' + row.dueDate + '.'
      });
    }
  });

  if (snapshot.bufferRunway && snapshot.bufferRunway.months !== null && snapshot.bufferRunway.months < 6) {
    out.push({
      type: 'buffer_runway',
      severity: snapshot.bufferRunway.months < 3 ? 'danger' : 'warn',
      tab: 'bank',
      message: 'Buffer runway is only ' + snapshot.bufferRunway.label + '.'
    });
  }

  if (snapshot.retirement && snapshot.retirement.analysis) {
    const ra = snapshot.retirement.analysis;
    if (ra.shortfallAtTargetAge > 0) {
      out.push({
        type: 'retirement_gap',
        severity: 'info',
        tab: 'retirement',
        message: 'Retirement shortfall at target age is ' + fmtCurrency_(ra.shortfallAtTargetAge) + '.'
      });
    }
  }

  return sortIssuesBySeverity_(out).slice(0, 24);
}

function getAccountsBelowMinBufferIssues_(sheet) {
  const values = sheet.getDataRange().getValues();
  const display = sheet.getDataRange().getDisplayValues();
  if (display.length < 2) return [];

  const headers = display[0];
  const nameCol = headers.indexOf('Account Name');
  const balanceCol = headers.indexOf('Current Balance');
  const availableCol = headers.indexOf('Available Now');
  const bufferCol = headers.indexOf('Min Buffer');

  if (nameCol === -1 || bufferCol === -1) return [];

  const out = [];

  for (let r = 1; r < values.length; r++) {
    const name = String(display[r][nameCol] || '').trim();
    if (!name) continue;

    const minBuffer = toNumber_(values[r][bufferCol]);
    const compareValue = availableCol !== -1
      ? toNumber_(values[r][availableCol])
      : (balanceCol !== -1 ? toNumber_(values[r][balanceCol]) : 0);

    if (minBuffer > 0 && compareValue < minBuffer) {
      const gap = round2_(minBuffer - compareValue);
      out.push({
        type: 'bank_buffer',
        severity: gap >= 5000 ? 'danger' : 'warn',
        tab: 'bank',
        accountName: name,
        message: name + ' is below min buffer by ' + fmtCurrency_(gap) + '.',
        gap: gap
      });
    }
  }

  return out;
}

function getHighUtilizationDebtIssues_(sheet, thresholdPct) {
  const values = sheet.getDataRange().getValues();
  const display = sheet.getDataRange().getDisplayValues();
  if (display.length < 2) return [];

  const headers = display[0];
  const nameCol = headers.indexOf('Account Name');
  const balanceCol = headers.indexOf('Account Balance');
  const limitCol = headers.indexOf('Credit Limit');
  const typeCol = headers.indexOf('Type');
  const activeCol = headers.indexOf('Active');
  const minCol = headers.indexOf('Minimum Payment');

  if (nameCol === -1 || balanceCol === -1 || limitCol === -1) return [];

  const out = [];

  for (let r = 1; r < values.length; r++) {
    const name = String(display[r][nameCol] || '').trim();
    if (!name) continue;
    if (name.toUpperCase() === 'TOTAL DEBT') continue;

    const limit = toNumber_(values[r][limitCol]);
    const balance = toNumber_(values[r][balanceCol]);
    const minPayment = minCol === -1 ? 0 : toNumber_(values[r][minCol]);
    const type = typeCol === -1 ? '' : String(display[r][typeCol] || '').trim();

    if (isDebtSheetRowInactive_(display[r], activeCol, balance, minPayment)) continue;

    if (limit <= 0) continue;

    const util = (balance / limit) * 100;
    if (util >= thresholdPct) {
      out.push({
        type: 'debt_utilization',
        severity: util >= 95 ? 'danger' : 'warn',
        tab: 'debts',
        accountName: name,
        debtType: type,
        message: name + ' utilization is ' + round2_(util) + '%.',
        utilizationPct: round2_(util)
      });
    }
  }

  return out;
}

function buildSuggestedActions_(latestMetrics, upcoming, retirement, bufferRunway) {
  const out = [];

  if (latestMetrics && latestMetrics.projectedCashFlow < 0) {
    out.push({
      severity: 'warn',
      title: 'Improve monthly cash flow',
      message: 'Projected cash flow is ' + fmtCurrency_(latestMetrics.projectedCashFlow) + '.',
      ctaLabel: 'Open Quick add',
      tab: 'payments'
    });
  }

  if (bufferRunway && bufferRunway.months !== null && bufferRunway.months < 6) {
    out.push({
      severity: bufferRunway.months < 3 ? 'danger' : 'warn',
      title: 'Strengthen runway',
      message: 'Buffer runway is ' + bufferRunway.label + '.',
      ctaLabel: 'Open bank accounts',
      tab: 'bank'
    });
  }

  if (retirement && retirement.analysis && retirement.analysis.monteCarloSuccessProbabilityPct < 80) {
    out.push({
      severity: 'info',
      title: 'Retirement success can improve',
      message: 'Monte Carlo retirement success is ' + round2_(retirement.analysis.monteCarloSuccessProbabilityPct) + '%.',
      ctaLabel: 'Open retirement',
      tab: 'retirement'
    });
  }

  return sortActionsBySeverity_(dedupeActions_(out)).slice(0, 10);
}

function dedupeActions_(actions) {
  const seen = {};
  return (actions || []).filter(function(a) {
    const key = [a.title, a.tab || '', a.accountName || '', a.expenseId || ''].join('|');
    if (seen[key]) return false;
    seen[key] = true;
    return true;
  });
}

function sortIssuesBySeverity_(issues) {
  const rank = { danger: 0, warn: 1, info: 2 };
  return (issues || []).slice().sort(function(a, b) {
    const ra = Object.prototype.hasOwnProperty.call(rank, a.severity) ? rank[a.severity] : 9;
    const rb = Object.prototype.hasOwnProperty.call(rank, b.severity) ? rank[b.severity] : 9;
    if (ra !== rb) return ra - rb;
    return String(a.message || '').localeCompare(String(b.message || ''));
  });
}

function sortActionsBySeverity_(actions) {
  const rank = { danger: 0, warn: 1, info: 2 };
  return (actions || []).slice().sort(function(a, b) {
    const ra = Object.prototype.hasOwnProperty.call(rank, a.severity) ? rank[a.severity] : 9;
    const rb = Object.prototype.hasOwnProperty.call(rank, b.severity) ? rank[b.severity] : 9;
    if (ra !== rb) return ra - rb;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}

function getUpcomingExpenseMetricsSafe_(optionalSs) {
  try {
    if (typeof getUpcomingExpenseMetrics_ === 'function') {
      return getUpcomingExpenseMetrics_(optionalSs);
    }
  } catch (e) {}
  return {
    overduePlannedCount: 0,
    overduePlannedAmount: 0,
    next7PlannedAmount: 0,
    next30PlannedAmount: 0,
    plannedTotalAmount: 0,
    rows: []
  };
}

function saveDashboardBaselineSnapshot_(snapshot) {
  PropertiesService.getScriptProperties().setProperty(
    'DASHBOARD_BASELINE_SNAPSHOT',
    JSON.stringify({
      cash: snapshot.cash,
      investments: snapshot.investments,
      houseEquity: snapshot.houseEquity,
      debt: snapshot.debt,
      netWorth: snapshot.netWorth,
      savedAt: snapshot.refreshedAt
    })
  );
}

function getDashboardBaselineSnapshot_() {
  const raw = PropertiesService.getScriptProperties().getProperty('DASHBOARD_BASELINE_SNAPSHOT');
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (e) {
    return null;
  }
}

/**
 * Like `sumColumnByHeader_` but for OPTIONAL registry sheets (e.g. SYS -
 * Assets, SYS - House Assets) that may legitimately not exist on a
 * workbook whose user has only completed the required setup steps.
 * Returns 0 in every "nothing to sum" case:
 *
 *   - sheet not present in the workbook (typical on fresh onboarding
 *     where the user hasn't touched the optional Houses / Investments
 *     panels yet)
 *   - sheet present but empty (<2 rows) or the requested header is
 *     missing — mirrors the strict helper's short-circuit so legacy
 *     workbooks with partial SYS sheets don't throw
 *
 * Callers that need strict "sheet must exist" validation (required
 * setup sheets, planner internals) MUST keep using the strict
 * `sumColumnByHeader_(getSheet_(ss, KEY), header)` pattern.
 */
function sumColumnByHeaderForOptionalSheet_(ss, sheetKey, headerName) {
  const names = getSheetNames_();
  const sheetName = names[sheetKey];
  if (!sheetName) return 0;

  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return 0;

  try {
    return sumColumnByHeader_(sheet, headerName);
  } catch (_missingHeaderErr) {
    // Legacy or partially-initialized sheet that's missing the requested
    // header — treat as "nothing to sum" rather than surfacing a red
    // banner on the overview.
    return 0;
  }
}

function sumColumnByHeader_(sheet, headerName) {
  const range = sheet.getDataRange();
  const values = range.getValues();
  const display = range.getDisplayValues();

  if (display.length < 2) return 0;

  const headers = display[0];
  const col = headers.indexOf(headerName);
  if (col === -1) {
    throw new Error('Sheet "' + sheet.getName() + '" must contain header: ' + headerName);
  }

  let total = 0;
  for (let r = 1; r < values.length; r++) {
    const rowName = String(display[r][0] || '').trim();
    if (!rowName) continue;
    total += toNumber_(values[r][col]);
  }

  return round2_(total);
}

function sumDebtBalances_(sheet) {
  const values = sheet.getDataRange().getValues();
  const display = sheet.getDataRange().getDisplayValues();

  if (display.length < 2) return 0;

  const headers = display[0];
  const nameCol = headers.indexOf('Account Name');
  const balanceCol = headers.indexOf('Account Balance');
  const activeCol = headers.indexOf('Active');
  const minCol = headers.indexOf('Minimum Payment');

  if (nameCol === -1 || balanceCol === -1) {
    throw new Error('DEBTS must contain Account Name and Account Balance.');
  }

  let total = 0;
  for (let r = 1; r < values.length; r++) {
    const name = String(display[r][nameCol] || '').trim();
    if (!name) continue;
    if (name.toUpperCase() === 'TOTAL DEBT') continue;
    const balance = toNumber_(values[r][balanceCol]);
    const minPayment = minCol === -1 ? 0 : toNumber_(values[r][minCol]);
    if (isDebtSheetRowInactive_(display[r], activeCol, balance, minPayment)) continue;
    total += balance;
  }

  return round2_(total);
}

/**
 * Shared explicit-only inactive test for direct INPUT - Debts sheet readers
 * in dashboard_data.js (high-utilization issues, debt balance totals, debt
 * bills due, payee map).
 *
 *   - Active column present (activeCol !== -1):
 *       explicit 'no'/'n'/'false'/'inactive' → inactive;
 *       blank / anything else              → active.
 *   - Active column missing (legacy workbook):
 *       never inactive — all rows are treated as active, matching
 *       pre-Active-column dashboard behavior.
 *
 * The legacy `balance > 0 || minPayment > 0` fallback still lives in
 * `planner_core.js → normalizeDebts_` for planner/waterfall purposes; it is
 * intentionally NOT applied here so $0-balance debts keep showing up in
 * dashboard aggregates and dropdowns on workbooks that haven't self-healed
 * the Active column yet. `balance` / `minPayment` params are retained for
 * signature compatibility with existing call sites.
 *
 * Financial Integrity Phase 2: this now delegates to the canonical
 * isDebtInactive_ (debts.js) with ALWAYS_ACTIVE legacy mode — behavior is
 * unchanged; the explicit-inactive string test is no longer duplicated here.
 *
 * TOTAL DEBT summary-row handling is the caller's responsibility.
 */
function isDebtSheetRowInactive_(displayRow, activeCol, balance, minPayment) {
  const hasActiveColumn = activeCol !== -1;
  return isDebtInactive_({
    hasActiveColumn: hasActiveColumn,
    activeCellRaw: hasActiveColumn ? displayRow[activeCol] : '',
    legacyFallback: DEBT_LEGACY_FALLBACK_.ALWAYS_ACTIVE
  });
}

function getDebtPaymentBreakdownForDashboard() {
  const ss = getUserSpreadsheet_();
  const today = new Date();
  const tz = Session.getScriptTimeZone();

  const debtRows = readSheetAsObjects_(ss, 'DEBTS');
  const aliasMap = getAliasMap_();
  const debts = normalizeDebts_(debtRows, aliasMap);

  const nextPayments = buildUpcomingPayments_(debts, today, tz, 7, 30);

  return {
    payNow: (nextPayments.payNow || []).map(function(p) {
      return {
        name: p.name,
        minimumPayment: round2_(p.minimumPayment),
        dueDate: p.dueDate || ''
      };
    }),
    paySoon: (nextPayments.paySoon || []).map(function(p) {
      return {
        name: p.name,
        minimumPayment: round2_(p.minimumPayment),
        dueDate: p.dueDate || ''
      };
    })
  };
}

function getUpcomingBillsDueForDashboard() {
  const data = getUpcomingExpensesUiData();
  const rows = data.expenses || [];

  const buckets = {
    overdue: [],
    next7: []
  };

  rows.forEach(function(r) {
    if (r.status !== 'Planned') return;

    if (r.dayBucket === 'Overdue') {
      buckets.overdue.push({
        id: r.id,
        name: r.expenseName || r.payee,
        amount: round2_(r.amount),
        dueDate: r.dueDate,
        sourceType: 'upcoming'
      });
    } else if (r.dayBucket === 'Today' || r.dayBucket === 'Next 7 Days') {
      buckets.next7.push({
        id: r.id,
        name: r.expenseName || r.payee,
        amount: round2_(r.amount),
        dueDate: r.dueDate,
        sourceType: 'upcoming'
      });
    }
  });

  const debtData = getDebtPaymentBreakdownForDashboard();

  (debtData.payNow || []).forEach(function(r) {
    buckets.next7.push({
      id: '',
      name: r.name,
      amount: round2_(r.minimumPayment),
      dueDate: r.dueDate,
      sourceType: 'debt'
    });
  });

  (debtData.paySoon || []).forEach(function(r) {
    buckets.next7.push({
      id: '',
      name: r.name,
      amount: round2_(r.minimumPayment),
      dueDate: r.dueDate,
      sourceType: 'debt'
    });
  });

  function timeValue_(dateText) {
    if (!dateText) return Number.MAX_SAFE_INTEGER;
    const d = new Date(dateText + 'T00:00:00');
    return isNaN(d.getTime()) ? Number.MAX_SAFE_INTEGER : d.getTime();
  }

  function sortRows_(arr) {
    arr.sort(function(a, b) {
      const diff = timeValue_(a.dueDate) - timeValue_(b.dueDate);
      if (diff !== 0) return diff;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return arr;
  }

  return {
    overdue: sortRows_(buckets.overdue),
    next7: sortRows_(buckets.next7)
  };
}


function getBillsDueFromCashFlowForDashboard(preloadedCurrentCashFlow, optionalSs) {
  // Internal explicit-workbook seam: planner/harness callers that already hold
  // a validated disposable target must keep every nested Bills read/write on
  // that same workbook. Normal dashboard callers omit optionalSs and preserve
  // the production resolver path.
  const ss = optionalSs || getUserSpreadsheet_();
  ensureActivityLogSheet_(ss);

  // Phase 1B perf: activate the request-scoped Activity Log dedupe-key cache
  // for the duration of this RPC. While active, activityLogDedupeKeyExists_()
  // answers from an in-memory Set built once (instead of re-reading the
  // dedupe-key column on every call), and appendActivityLog_() keeps that Set
  // current for same-pass writes. Cleared before every return below so it
  // never affects any other code path in this execution.
  __billsDueDedupeCache_ = { keys: null };

  // Phase 3A: wrap the remainder so the request-scoped dedupe cache is ALWAYS
  // torn down in the finally below — on the normal return and on any thrown
  // error — so a stale cache is never left behind on a warm GAS instance for
  // the next execution.
  try {
  const today = new Date();
  const tz = Session.getScriptTimeZone();

  // First-run safety: the Bills Due calculation reads from the current
  // year's Cash Flow sheet. On a freshly-onboarded workbook that sheet
  // may not exist yet, in which case getDebtBillsDueRows_ /
  // getInputBillsDueRows_ would throw "Missing cash flow sheet: …" and
  // the Bills page would surface a red error after saving the first
  // bill. Creating it on demand via the centralized safe helper is a
  // no-op if the sheet already exists (populated workbooks unchanged).
  try {
    if (typeof buildCashFlowYearSheet_ === 'function') {
      buildCashFlowYearSheet_(ss, today.getFullYear());
    }
  } catch (_e) { /* fall through; downstream will surface a clear error */ }

  // Optional `preloadedCurrentCashFlow` is the raw snapshot returned by
  // readCashFlowSheetRaw_ (shape: { year, sheet, values, display,
  // headers }). When the caller has already fetched the current-year
  // grid (e.g. runDebtPlanner reads it once up-front), we reuse those
  // arrays in getDebtBillsDueRows_ instead of re-fetching them here.
  // Existing callers (dashboard loader, Bills Due UI, next_actions, the
  // email path when preload is unavailable) pass nothing and get the
  // historical behavior. We only accept the preload when its year
  // matches today's year — stale cross-year preloads are ignored.
  const preloadForDebtRows =
    preloadedCurrentCashFlow &&
    preloadedCurrentCashFlow.values &&
    preloadedCurrentCashFlow.year === today.getFullYear()
      ? preloadedCurrentCashFlow
      : null;

  const debtRows = getDebtBillsDueRows_(ss, today, tz, preloadForDebtRows);
  const inputBillRows = getInputBillsDueRows_(ss, today, tz);
  // An explicitly tracked active Bill is the Bills Due authority when the
  // same normalized payee is also present in INPUT - Debts. Keep the Debt
  // account fully active everywhere else; only suppress its derived card in
  // this combined queue so the customer does not see or pay one obligation
  // twice with competing amounts or dates.
  const activeInputBillPayees = getInputBillsPayeeMap_(ss);
  const visibleDebtRows = filterDebtBillsShadowedByTrackedBills_(
    debtRows,
    activeInputBillPayees
  );

  const allRows = visibleDebtRows.concat(inputBillRows);

  const overdue = [];
  const next7 = [];
  const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  allRows.forEach(function(row) {
    const dueDate = parseIsoDateAtLocal_(row.dueDate);
    if (!dueDate) return;

    const diffDays = Math.floor((dueDate.getTime() - todayOnly.getTime()) / 86400000);

    if (diffDays < 0) {
      overdue.push(row);
    } else if (diffDays <= 7) {
      next7.push(row);
    }
  });

  overdue.sort(compareBillsByDueDate_);
  next7.sort(compareBillsByDueDate_);

  return {
    overdue: overdue,
    next7: next7
  };
  } finally {
    // Phase 1B perf: deactivate the request-scoped dedupe cache (Phase 3A: moved
    // into a finally so it runs on the normal return AND on any thrown error).
    __billsDueDedupeCache_ = null;
  }
}


function getRecurringBillsWithoutDueDateForDashboard() {
  const ss = getUserSpreadsheet_();
  const today = new Date();
  const tz = Session.getScriptTimeZone();

  const currentYear = today.getFullYear();
  const currentMonthIndex = today.getMonth();
  const nextDate = new Date(currentYear, currentMonthIndex + 1, 1);

  // First-run safety: ensure the current-year Cash Flow sheet exists
  // before any dependent reads run. Mirrors the guard at the top of
  // getBillsDueFromCashFlowForDashboard — see the comment there.
  try {
    if (typeof ensureCashFlowYearSheet_ === 'function') {
      ensureCashFlowYearSheet_(currentYear);
    }
  } catch (_e) { /* fall through; downstream will surface a clear error */ }

  const currentSheet = getCashFlowSheet_(ss, currentYear);
  const currentValues = currentSheet.getDataRange().getValues();
  const currentDisplay = currentSheet.getDataRange().getDisplayValues();
  if (currentDisplay.length < 2) return [];

  const currentHeaders = currentDisplay[0];
  const currentMonthHeader = monthHeaderFromYearMonth_(currentYear, currentMonthIndex);
  const currentMonthCol = currentHeaders.indexOf(currentMonthHeader);
  if (currentMonthCol === -1) return [];

  // Resolve Type/Payee by header label so inserting a column (e.g. "Flow
  // Source") between them on the sheet does not silently mis-align reads.
  const currentHeaderMap = getCashFlowHeaderMap_(currentSheet);

  // Zero-based indices of every month column on the current-year sheet
  // (e.g. "Jan-26" … "Dec-26"), used by the recurrence-evidence gate below.
  // Matches the exact header shape produced by monthHeaderFromYearMonth_.
  const monthColsZero = [];
  const monthHeaderRe = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-\d{2}$/;
  for (let c = 0; c < currentHeaders.length; c++) {
    if (monthHeaderRe.test(String(currentHeaders[c] || '').trim())) monthColsZero.push(c);
  }

  // Next-month read is best-effort: when today is in December, the
  // following month lives in next year's Cash Flow sheet, which may
  // not exist yet (especially on a blank workbook). tryGetCashFlowSheet_
  // returns null instead of throwing so the recurring-bills list can
  // still render the current-month portion without a red banner.
  const nextSheet = typeof tryGetCashFlowSheet_ === 'function'
    ? tryGetCashFlowSheet_(ss, nextDate.getFullYear())
    : null;
  const nextValues = nextSheet ? nextSheet.getDataRange().getValues() : [];
  const nextDisplay = nextSheet ? nextSheet.getDataRange().getDisplayValues() : [];
  const nextHeaders = nextDisplay.length ? nextDisplay[0] : [];
  const nextMonthHeader = monthHeaderFromYearMonth_(nextDate.getFullYear(), nextDate.getMonth());
  const nextMonthCol = nextHeaders.length ? nextHeaders.indexOf(nextMonthHeader) : -1;

  const mappedBills = getInputBillsPayeeMap_(ss);
  const debtBills = getDebtPayeeMap_(ss);
  // Names that appear in INPUT - Debts even when Active=No. Without this,
  // deactivating a debt removes it from `debtBills` (which filters to
  // active rows), and the still-present Cash Flow row would be promoted
  // into this fallback list. See bug: "Laith VCS Account" appearing under
  // Recurring Bills (No Due Date) despite INPUT - Debts Active=No.
  const debtPayeesAllStatuses = getDebtPayeeMapAllStatuses_(ss);
  // Payees managed in INPUT - Upcoming Expenses (any status). Upcoming
  // Expenses is the designated home for one-time / multi-installment project
  // spend, so such a payee is never a recurring-bill candidate — even a
  // completed two-installment project (e.g. "JD Electric") that otherwise has
  // >=2 populated Cash Flow months and would pass the recurrence gate below.
  const upcomingPayees = getUpcomingExpensePayeeMap_(ss);
  const activeColZero = currentHeaderMap.activeColZero;

  const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const result = [];

  for (let r = 1; r < currentValues.length; r++) {
    const type = String(currentDisplay[r][currentHeaderMap.typeColZero] || '').trim();
    const payee = String(currentDisplay[r][currentHeaderMap.payeeColZero] || '').trim();

    if (type !== 'Expense') continue;
    if (!payee) continue;

    // Honor explicit Active=No on the Cash Flow row. Blank is intentionally
    // treated as active — that matches the documented convention on
    // getCashFlowHeaderMap_ and how other consumers read this column.
    if (activeColZero !== -1) {
      const activeText = String(currentDisplay[r][activeColZero] || '').trim().toLowerCase();
      if (activeText === 'no' || activeText === 'n' || activeText === 'false' || activeText === 'inactive') continue;
    }

    if (mappedBills[normalizeBillName_(payee)]) continue;
    if (debtBills[normalizeBillName_(payee)]) continue;
    if (debtPayeesAllStatuses[normalizeBillName_(payee)]) continue;
    if (upcomingPayees[normalizeBillName_(payee)]) continue;

    // Recurrence-evidence gate (Option A). This fallback is intended for
    // unmapped *recurring* Cash Flow expenses (so they aren't forgotten
    // before being migrated into INPUT - Bills) — NOT one-time Upcoming
    // Expense / project rows. A one-time expense (e.g. "JD Electric") has a
    // single paid month; every later month's cell is blank, which the
    // current-month branch below would otherwise read as "due" and re-surface
    // forever. Requiring history in at least two distinct months (i.e.
    // evidence beyond a single paid month, outside the current month being
    // evaluated) keeps genuinely recurring rows visible while excluding
    // single-payment one-time expenses. No schema columns, no Activity Log
    // reads, no writes.
    let handledMonthCount = 0;
    for (let mc = 0; mc < monthColsZero.length; mc++) {
      const col = monthColsZero[mc];
      if (isCashFlowBillHandled_(currentValues[r][col], currentDisplay[r][col])) {
        handledMonthCount++;
        if (handledMonthCount >= 2) break;
      }
    }
    if (handledMonthCount < 2) continue;

    const currentCellValue = currentValues[r][currentMonthCol];
    const currentCellDisplay = currentDisplay[r][currentMonthCol];

    const currentDueDate = new Date(currentYear, currentMonthIndex, 1);
    const currentHandled = isCashFlowBillHandled_(currentCellValue, currentCellDisplay);

    if (!currentHandled) {
      result.push({
        id: 'fallback::' + payee + '::' + currentMonthHeader,
        // Server-resolvable skip key. `id` is a client-side render/dedupe
        // key with a `fallback::` prefix that getDashboardBillByKey_ does
        // not parse, so the Skip button must send this dashboard_recurring_skip::
        // shape instead. Built via buildDashboardRecurringSkipKey_ so this row
        // round-trips through resolveDashboardBillSkipTarget_ -> the same
        // Cash Flow cell skip path the dated bill cards already use. See
        // bug: "Could not resolve bill skip target" when skipping a row
        // under "Recurring Bills (No Due Date)".
        skipKey: buildDashboardRecurringSkipKey_(payee, currentYear, currentMonthHeader),
        payee: payee,
        name: payee,
        amount: 0,
        dueDate: Utilities.formatDate(currentDueDate, tz, 'yyyy-MM-dd'),
        sourceType: 'fallback',
        sourceLabel: 'Fallback',
        category: '',
        autopay: '',
        varies: '',
        notes: 'Not yet linked to a recurring bill',
        year: currentYear,
        monthHeader: currentMonthHeader
      });
      continue;
    }

    if (nextMonthCol === -1) continue;
    if (!nextValues[r] || !nextDisplay[r]) continue;

    const nextCellValue = nextValues[r][nextMonthCol];
    const nextCellDisplay = nextDisplay[r][nextMonthCol];
    const nextHandled = isCashFlowBillHandled_(nextCellValue, nextCellDisplay);
    if (nextHandled) continue;

    const nextDueDate = new Date(nextDate.getFullYear(), nextDate.getMonth(), 1);
    const diffDays = Math.floor((nextDueDate.getTime() - todayOnly.getTime()) / 86400000);

    if (diffDays <= 7) {
      result.push({
        id: 'fallback::' + payee + '::' + nextMonthHeader,
        // Server-resolvable skip key for the next-month branch — same
        // rationale as the current-month branch above. Year is sourced from
        // nextDate so December -> January rollover targets the correct
        // Cash Flow year sheet.
        skipKey: buildDashboardRecurringSkipKey_(payee, nextDate.getFullYear(), nextMonthHeader),
        payee: payee,
        name: payee,
        amount: 0,
        dueDate: Utilities.formatDate(nextDueDate, tz, 'yyyy-MM-dd'),
        sourceType: 'fallback',
        sourceLabel: 'Fallback',
        category: '',
        autopay: '',
        varies: '',
        notes: 'Not yet linked to a recurring bill',
        year: nextDate.getFullYear(),
        monthHeader: nextMonthHeader
      });
    }
  }

  result.sort(function(a, b) {
    const dateCmp = String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
    if (dateCmp !== 0) return dateCmp;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });

  return result;
}

function isCashFlowBillHandled_(cellValue, cellDisplay) {
  const displayText = String(cellDisplay || '').trim();
  if (displayText === '') return false;

  const num = Number(cellValue);
  if (!isNaN(num)) return true;

  return false;
}

/** True when INPUT - Debts Type is Credit Card (whitespace/case normalized). */
function isDebtCreditCardType_(debtType) {
  const t = String(debtType || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return t === 'credit card';
}

/*
function isCashFlowBillHandled_(cellValue, cellDisplay) {
  const displayText = String(cellDisplay || '').trim();
  if (displayText === '') return false;

  const num = Number(cellValue);
  if (!isNaN(num) && num !== 0) return true;

  return false;
}
*/

function getDebtBillsDueRows_(ss, today, tz, preloadedCurrentCashFlow) {
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  // Only honor the preload when it carries the exact current-year
  // snapshot we would otherwise fetch. Nothing below treats a null
  // preload specially — all reads fall through to the sheet as today.
  const usablePreload =
    preloadedCurrentCashFlow &&
    preloadedCurrentCashFlow.values &&
    preloadedCurrentCashFlow.display &&
    preloadedCurrentCashFlow.headers &&
    preloadedCurrentCashFlow.sheet &&
    preloadedCurrentCashFlow.year === today.getFullYear()
      ? preloadedCurrentCashFlow
      : null;

  function buildMonthContext_(baseDate, offsetMonths) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + offsetMonths, 1);
    const year = d.getFullYear();
    const monthIndex = d.getMonth();
    const monthHeader = monthNames[monthIndex] + '-' + String(year).slice(-2);
    // Reuse the caller-provided sheet reference when the preload
    // covers this context's year (current-month path only). Otherwise
    // fall back to the existing lookup, which also handles the
    // next-month context sheet (may live in next year's tab).
    const sheet = usablePreload && usablePreload.year === year
      ? usablePreload.sheet
      : (typeof tryGetCashFlowSheet_ === 'function'
        ? tryGetCashFlowSheet_(ss, year)
        : ss.getSheetByName(getCashFlowSheetName_(year)));
    return {
      year: year,
      monthIndex: monthIndex,
      monthHeader: monthHeader,
      sheet: sheet
    };
  }

  function buildDueDate_(ctx, dueDay) {
    if (!dueDay) return null;
    const d = new Date(ctx.year, ctx.monthIndex, dueDay);
    return isNaN(d.getTime()) ? null : d;
  }

  const currentCtx = buildMonthContext_(today, 0);
  const nextCtx = buildMonthContext_(today, 1);

  // First-run safety: INPUT - Debts may be missing on a blank workbook.
  // Treat missing as "no debt bills due" so the Bills page can render
  // cleanly without a red "Missing sheet: INPUT - Debts" banner.
  var debtSheet = ss.getSheetByName(getSheetNames_().DEBTS);
  if (!debtSheet) return [];
  const debtValues = debtSheet.getDataRange().getValues();
  const debtDisplay = debtSheet.getDataRange().getDisplayValues();
  if (debtDisplay.length < 2) return [];

  const debtHeaders = debtDisplay[0];
  const debtNameCol = debtHeaders.indexOf('Account Name');
  const debtDueCol = debtHeaders.indexOf('Due Date');
  const debtTypeCol = debtHeaders.indexOf('Type');
  const debtMinCol = debtHeaders.indexOf('Minimum Payment');
  const debtBalanceCol = debtHeaders.indexOf('Account Balance');
  const debtActiveCol = debtHeaders.indexOf('Active');

  const debtMap = {};

  if (debtNameCol !== -1) {
    for (let r = 1; r < debtValues.length; r++) {
      const rawName = String(debtDisplay[r][debtNameCol] || '').trim();
      if (!rawName) continue;
      if (rawName.toUpperCase() === 'TOTAL DEBT') continue;

      const rowBalance = debtBalanceCol === -1 ? 0 : toNumber_(debtValues[r][debtBalanceCol]);
      const rowMin = debtMinCol === -1 ? 0 : toNumber_(debtValues[r][debtMinCol]);
      if (isDebtSheetRowInactive_(debtDisplay[r], debtActiveCol, rowBalance, rowMin)) continue;

      debtMap[normalizeBillName_(rawName)] = {
        dueDay: debtDueCol === -1 ? null : Number(debtValues[r][debtDueCol]) || null,
        debtType: debtTypeCol === -1 ? '' : String(debtDisplay[r][debtTypeCol] || '').trim(),
        minimumPayment: debtMinCol === -1 ? 0 : round2_(Math.abs(toNumber_(debtValues[r][debtMinCol])))
      };
    }
  }

  // First-run safety: current-year Cash Flow may be missing on a blank
  // workbook. The caller (getBillsDueFromCashFlowForDashboard) tries to
  // ensure it, but defensively bail out with no rows so the Bills page
  // can still render instead of surfacing "Missing cash flow sheet".
  if (!currentCtx.sheet) return [];

  // Prefer the caller-provided raw snapshot when it matches this
  // context's year — it's the exact same data we would otherwise read
  // here. When absent (no preload, or a mismatched year), fall back to
  // the original getDataRange() path so every existing caller keeps
  // behaving identically.
  const currentValues =
    usablePreload && usablePreload.year === currentCtx.year
      ? usablePreload.values
      : currentCtx.sheet.getDataRange().getValues();
  const currentDisplay =
    usablePreload && usablePreload.year === currentCtx.year
      ? usablePreload.display
      : currentCtx.sheet.getDataRange().getDisplayValues();
  if (currentDisplay.length < 2) return [];

  const currentHeaders = currentDisplay[0];
  const currentMonthCol = currentHeaders.indexOf(currentCtx.monthHeader);
  if (currentMonthCol === -1) return [];

  // Header-driven lookup of Type / Payee (they may no longer live at [0] / [1]
  // once the Flow Source column is inserted between them on the sheet).
  const currentHeaderMap = getCashFlowHeaderMap_(currentCtx.sheet);

  const nextValues = nextCtx.sheet ? nextCtx.sheet.getDataRange().getValues() : [];
  const nextDisplay = nextCtx.sheet ? nextCtx.sheet.getDataRange().getDisplayValues() : [];
  const nextHeaders = nextDisplay.length ? nextDisplay[0] : [];
  const nextMonthCol = nextHeaders.length ? nextHeaders.indexOf(nextCtx.monthHeader) : -1;

  const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const rows = [];

  // Pre-aggregate "any Expense row whose payee normalizes to this name
  // is handled for the current / next month?" so a payment that landed
  // on a variant-text row (case / whitespace drift, or a duplicate row
  // introduced over time) suppresses the empty variant's emission.
  // Uses the same row-aligned `nextValues`/`nextDisplay` lookup the
  // legacy single-row check used at line ~1735, so no new alignment
  // assumptions are introduced for the December-rollover case.
  const handledByNorm = {};
  for (let p = 1; p < currentValues.length; p++) {
    const ptype = String(currentDisplay[p][currentHeaderMap.typeColZero] || '').trim();
    if (ptype !== 'Expense') continue;
    const ppayee = String(currentDisplay[p][currentHeaderMap.payeeColZero] || '').trim();
    if (!ppayee) continue;
    const pnorm = normalizeBillName_(ppayee);
    if (!pnorm) continue;
    if (!handledByNorm[pnorm]) handledByNorm[pnorm] = { current: false, next: false };

    if (!handledByNorm[pnorm].current &&
        isCashFlowBillHandled_(currentValues[p][currentMonthCol], currentDisplay[p][currentMonthCol])) {
      handledByNorm[pnorm].current = true;
    }
    if (!handledByNorm[pnorm].next &&
        nextMonthCol !== -1 &&
        nextValues[p] && nextDisplay[p] &&
        isCashFlowBillHandled_(nextValues[p][nextMonthCol], nextDisplay[p][nextMonthCol])) {
      handledByNorm[pnorm].next = true;
    }
  }

  // Collapse duplicate normalized payees so a debt that has BOTH a paid
  // row and an empty variant row only emits at most one entry.
  const payeesEmittedNormalized = {};

  for (let r = 1; r < currentValues.length; r++) {
    const type = String(currentDisplay[r][currentHeaderMap.typeColZero] || '').trim();
    const payee = String(currentDisplay[r][currentHeaderMap.payeeColZero] || '').trim();

    if (type !== 'Expense') continue;
    if (!payee) continue;

    const norm = normalizeBillName_(payee);
    if (!norm) continue;
    if (payeesEmittedNormalized[norm]) continue;

    const match = debtMap[norm] || null;
    if (!match || !match.dueDay) continue;

    const currentDueDate = buildDueDate_(currentCtx, match.dueDay);
    const nextDueDate = buildDueDate_(nextCtx, match.dueDay);
    const agg = handledByNorm[norm] || { current: false, next: false };

    let chosenDueDate = null;
    let chosenYear = null;
    let chosenMonthHeader = '';

    if (currentDueDate) {
      if (currentDueDate.getTime() >= todayOnly.getTime()) {
        // Future-due (or due today). Original behavior: pick current
        // and let the post-loop "is handled?" check skip the row
        // entirely when paid. We preserve that: paid → drop this debt
        // from this pass without cascading to next month, which keeps
        // the Bills Due bucket from growing a Jun emission for a May
        // bill that was already paid (the outer 7-day filter would
        // typically drop it anyway, but this matches the legacy intent).
        if (!agg.current) {
          chosenDueDate = currentDueDate;
          chosenYear = currentCtx.year;
          chosenMonthHeader = currentCtx.monthHeader;
        } else {
          // Already paid this month — don't surface, don't try next.
          payeesEmittedNormalized[norm] = true;
          continue;
        }
      } else if (!agg.current) {
        // Current due has passed and nothing is paid yet → overdue.
        chosenDueDate = currentDueDate;
        chosenYear = currentCtx.year;
        chosenMonthHeader = currentCtx.monthHeader;
      } else if (nextDueDate && nextMonthCol !== -1 && !agg.next) {
        // Current month handled, next month still open → surface next.
        chosenDueDate = nextDueDate;
        chosenYear = nextCtx.year;
        chosenMonthHeader = nextCtx.monthHeader;
      }
    }

    if (!chosenDueDate) {
      // Either no due date at all, or both candidate months already
      // handled. Mark emitted so subsequent variant rows don't retry.
      if (currentDueDate) payeesEmittedNormalized[norm] = true;
      continue;
    }

    const suggestedAmount = match.minimumPayment && match.minimumPayment > 0 ? match.minimumPayment : 0;
    if (!isDebtCreditCardType_(match.debtType) && !suggestedAmount) continue;

    // Debt bills originate from INPUT - Debts, which has no Payment Source
    // column. Infer the Cash Flow Flow Source from the debt Type: Credit
    // Card payments come out of CREDIT_CARD (they reduce a CC balance);
    // everything else (Loan, HELOC, etc.) defaults to CASH.
    const debtPaymentSource = isDebtCreditCardType_(match.debtType)
      ? 'CREDIT_CARD'
      : 'CASH';

    rows.push({
      id: buildDashboardBillSkipKey_(payee, Utilities.formatDate(chosenDueDate, tz, 'yyyy-MM-dd')),
      payee: payee,
      name: payee,
      amount: round2_(suggestedAmount),
      dueDate: Utilities.formatDate(chosenDueDate, tz, 'yyyy-MM-dd'),
      sourceType: 'debt',
      debtType: match.debtType || '',
      matchedToDebt: true,
      minimumPayment: round2_(match.minimumPayment || 0),
      paymentSource: debtPaymentSource,
      year: chosenYear,
      monthHeader: chosenMonthHeader
    });

    payeesEmittedNormalized[norm] = true;
  }

  return rows;
}

function getInputBillsDueRows_(ss, today, tz, options) {
  // RFP-3b uses this established occurrence/handled-state reader in an
  // explicitly read-only mode. Normal Bills Due callers omit `options` and
  // preserve AutoPay behavior exactly. Read-only callers still honor Cash Flow
  // values plus bill_autopay/bill_paid/bill_skip markers, but never acquire a
  // writer lock or apply an AutoPay occurrence while building advice.
  const readOnly = !!(options && options.readOnly);
  // First-run safety: INPUT - Bills may be missing on a blank workbook.
  // Treat missing as "no bills due" so the Bills page can render
  // cleanly without a red "Missing sheet: INPUT - Bills" banner.
  var billsSheet = ss.getSheetByName(getSheetNames_().BILLS);
  if (!billsSheet) return [];
  const values = billsSheet.getDataRange().getValues();
  const display = billsSheet.getDataRange().getDisplayValues();
  if (display.length < 2) return [];

  const headers = display[0];
  // Case-insensitive lookup: some workbooks ship with ALL-CAPS headers
  // ("PAYMENT SOURCE" vs "Payment Source"), which a strict indexOf would miss
  // and quietly drop the Payment Source → Flow Source propagation.
  const findHeaderIdx = (label) => {
    const want = String(label || '').trim().toLowerCase();
    for (let i = 0; i < headers.length; i++) {
      if (String(headers[i] || '').trim().toLowerCase() === want) return i;
    }
    return -1;
  };
  const colMap = {
    payee: findHeaderIdx('Payee'),
    category: findHeaderIdx('Category'),
    dueDay: findHeaderIdx('Due Day'),
    defaultAmount: findHeaderIdx('Default Amount'),
    varies: findHeaderIdx('Varies'),
    autopay: findHeaderIdx('Autopay'),
    active: findHeaderIdx('Active'),
    frequency: findHeaderIdx('Frequency'),
    startMonth: findHeaderIdx('Start Month'),
    notes: findHeaderIdx('Notes'),
    paymentSource: findHeaderIdx('Payment Source'),
    // Phase 3 additive scheduling column. Optional: absent on older workbooks
    // (findHeaderIdx returns -1), in which case every bill is treated as blank
    // Weekday. Legacy Due Day occurrences remain available for display/manual
    // handling, while Weekly unattended AutoPay fails closed below.
    weekday: findHeaderIdx('Weekday'),
    // Phase 6A additive scheduling column. Optional: absent on older workbooks
    // (findHeaderIdx returns -1). Only Biweekly bills honor it, and only when a
    // valid Weekday is also present; otherwise every bill is treated as blank
    // Anchor Date → legacy Due Day behavior, exactly as before.
    anchorDate: findHeaderIdx('Anchor Date'),
    // Phase 5 prospective-schedule floor. Optional: absent / blank → no clamp
    // (legacy behavior). When present, occurrences before this date are dropped
    // so a schedule change only affects future occurrences.
    scheduleEffectiveDate: findHeaderIdx('Schedule Effective Date')
  };

  if (colMap.payee === -1 || colMap.dueDay === -1 || colMap.defaultAmount === -1 || colMap.active === -1) {
    throw new Error('Bills sheet must contain Payee, Due Day, Default Amount, and Active headers.');
  }

  const rows = [];
  const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Google Sheets stores date-only cells as Date instants in the spreadsheet's
  // timezone. Reading their local JS components can shift them back one day
  // when the Apps Script/runtime timezone differs (for example, a displayed
  // Jul 1 floor can become Jun 30). Recover date-only values in the workbook
  // timezone before recurrence comparisons.
  const workbookTz = (ss && typeof ss.getSpreadsheetTimeZone === 'function')
    ? (ss.getSpreadsheetTimeZone() || tz)
    : tz;

  // Phase 1A perf: build each candidate year's Cash Flow row map at most once
  // per request and share it across every bill (monthly and weekly/biweekly).
  // getCashFlowRowMap_ does a full-sheet getDisplayValues() read, and nearly
  // all candidates resolve to the same current-year sheet, so caching removes
  // the repeated per-bill × per-candidate re-reads. The row map is structural
  // (headers + payee→row/type indices) and is only ever read, never mutated —
  // and autopay writes change cell *values*, not row positions/headers — so a
  // single shared instance stays correct across the whole pass. Errors are not
  // cached here: each branch keeps its own existing sheet-resolution semantics
  // (monthly lets a malformed-sheet getCashFlowRowMap_ throw propagate; weekly
  // catches and caches null per year), so only the successful build is memoized.
  const cfRowMapByYear = {};
  var billCreationEffectiveDates = null;
  function cfRowMapForYear_(year, sheet) {
    if (!(year in cfRowMapByYear)) {
      cfRowMapByYear[year] = getCashFlowRowMap_(sheet);
    }
    return cfRowMapByYear[year];
  }

  // Phase 3A: serialize AutoPay MUTATION for THIS user across overlapping
  // executions. This function both READS (display) and, for past-due autopay
  // bills, WRITES (Cash Flow cell accumulation + a bill_autopay marker). Two
  // overlapping executions by the same user — e.g. a foreground Bills Due load
  // and the background dashboard/planner refresh (both entry points route
  // through here) — could each read "not autopaid yet" and both write,
  // producing duplicate bill_autopay markers and double Cash Flow accumulation.
  // A per-user lock makes the check->write atomic.
  //
  // We deliberately DO NOT block the dashboard: tryLock with a short timeout.
  // If the lock cannot be acquired, autopayWritesAllowed stays false, every
  // autopay write below is skipped, and the occurrence simply surfaces as a due
  // card — it will be autopaid on a later load that does hold the lock. The
  // read/display output is identical either way, so display data always loads.
  var autopayLock = null;
  var autopayWritesAllowed = false;
  if (!readOnly) {
    try {
      autopayLock = LockService.getUserLock();
      // Short timeout: this is a frequently-called read RPC. Prefer deferring
      // AutoPay to the next load over stalling the dashboard under contention.
      autopayWritesAllowed = autopayLock.tryLock(2000);
    } catch (lockErr) {
      autopayLock = null;
      autopayWritesAllowed = false;
    }
  }
  if (!readOnly && !autopayWritesAllowed) {
    Logger.log('getInputBillsDueRows_: AutoPay writes SKIPPED this pass — user lock unavailable/contended. Bills Due display data still returned; unresolved occurrences will autopay on a later load.');
  }

  try {
  for (let r = 1; r < values.length; r++) {
    const payee = String(display[r][colMap.payee] || '').trim();
    if (!payee) continue;

    const active = normalizeYesNo_(display[r][colMap.active]);
    if (active !== 'yes') continue;

    const dueDay = Number(values[r][colMap.dueDay]) || 0;
    if (!dueDay) continue;

    const rawDefaultAmount = values[r][colMap.defaultAmount];
    const defaultAmount = round2_(Math.abs(toNumber_(rawDefaultAmount)));
    const hasSavedDefaultAmount = rawDefaultAmount !== '' && rawDefaultAmount != null &&
      String(display[r][colMap.defaultAmount] == null ? '' :
        display[r][colMap.defaultAmount]).trim() !== '';

    const category = colMap.category === -1 ? '' : String(display[r][colMap.category] || '').trim();
    const varies = normalizeYesNo_(colMap.varies === -1 ? '' : display[r][colMap.varies]);
    const autopay = normalizeYesNo_(colMap.autopay === -1 ? '' : display[r][colMap.autopay]);
    const frequency = normalizeFrequency_(display[r][colMap.frequency]);
    const startMonth = colMap.startMonth === -1 ? 1 : (Number(values[r][colMap.startMonth]) || 1);
    const normPayee = normalizeBillName_(payee);
    // Optional weekday anchor (Phase 3). Blank / missing column / unrecognized
    // value → treated as no weekday, i.e. legacy Due Day occurrence display.
    // Weekly unattended AutoPay separately requires a recognized Weekday.
    // Parsing/decisions happen in buildRuleFromBillRow_.
    const weekday = colMap.weekday === -1 ? '' : String(display[r][colMap.weekday] || '').trim();
    // Phase 6A biweekly anchor. Read RAW (values, not display) so both a real
    // Date cell and a yyyy-MM-dd text value resolve without locale ambiguity —
    // identical strategy to Schedule Effective Date below. Blank / missing
    // column / unparseable → null. Biweekly weekday cadence only activates when
    // BOTH a valid Weekday and a valid Anchor Date exist (see
    // buildRuleFromBillRow_); anything else stays legacy Due Day behavior.
    let anchorDate = null;
    if (colMap.anchorDate !== -1) {
      const rawAnchor = values[r][colMap.anchorDate];
      if (rawAnchor instanceof Date && !isNaN(rawAnchor.getTime())) {
        anchorDate = new Date(rawAnchor.getFullYear(), rawAnchor.getMonth(), rawAnchor.getDate());
      } else {
        const anchorStr = String(rawAnchor == null ? '' : rawAnchor).trim();
        if (anchorStr) {
          const parsedAnchor = parseIsoDateAtLocal_(anchorStr);
          if (parsedAnchor && !isNaN(parsedAnchor.getTime())) {
            anchorDate = new Date(parsedAnchor.getFullYear(), parsedAnchor.getMonth(), parsedAnchor.getDate());
          }
        }
      }
    }
    // Phase 5 prospective-schedule floor. Read RAW (values, not display) so both
    // a real date cell (Date object) and a yyyy-MM-dd text value resolve without
    // locale-format ambiguity. Blank / missing column / unparseable → null =
    // no clamp, i.e. legacy behavior (occurrences generated exactly as before).
    let scheduleEffectiveDate = null;
    if (colMap.scheduleEffectiveDate !== -1) {
      const rawEff = values[r][colMap.scheduleEffectiveDate];
      const displayedEff = display[r][colMap.scheduleEffectiveDate];
      scheduleEffectiveDate = parseDateOnlySheetCell_(
        rawEff,
        displayedEff,
        workbookTz
      );
    }
    // Backward-compatible creation floor. Current add-bill writes stamp the
    // Schedule Effective Date directly, but a bill created through an older
    // deployment can have that cell blank even though its immutable bill_add
    // Activity row proves when tracking began. Use the latest matching add
    // event as a read-only fallback so a newly tracked bill never inherits the
    // recurrence engine's prior-month look-back. Manually seeded legacy rows
    // without bill_add evidence keep their existing blank-floor behavior.
    if (!scheduleEffectiveDate) {
      if (billCreationEffectiveDates === null) {
        billCreationEffectiveDates = readBillCreationEffectiveDatesFromActivity_(
          ss, workbookTz);
      }
      scheduleEffectiveDate = billCreationEffectiveDates[normPayee] || null;
    }
    const notes = colMap.notes === -1 ? '' : String(display[r][colMap.notes] || '').trim();
    // Normalize to the same canonical form used by Flow Source writes
    // (CASH | CREDIT_CARD). Empty is allowed — downstream callers treat a
    // blank paymentSource as "don't seed Flow Source".
    const paymentSourceRaw = colMap.paymentSource === -1
      ? ''
      : String(display[r][colMap.paymentSource] || '').trim();
    const paymentSource = paymentSourceRaw
      ? paymentSourceRaw.toUpperCase().replace(/[\s-]+/g, '_')
      : '';

    const candidates = buildInputBillDueCandidates_(todayOnly, dueDay, frequency, startMonth, weekday, scheduleEffectiveDate, anchorDate);
    // The proven monthly path below assumes exactly ONE occurrence per month
    // and treats "the month cell is non-empty" as the handled signal. Weekly /
    // biweekly bills expand into several occurrences that share a single month
    // cell, so they get a dedicated per-occurrence branch (the else after this
    // loop) instead. All other frequencies keep the original behavior verbatim.
    const isExpandedFreq = (frequency === 'weekly' || frequency === 'biweekly');

    if (!isExpandedFreq) for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      // Bills Pay records an explicit per-occurrence marker after its Cash Flow
      // write succeeds. Honor it for monthly and other single-occurrence
      // schedules too. Their Cash Flow cell remains the normal handled signal
      // for payments entered elsewhere, while this marker makes the in-app Pay
      // path deterministic even if a new server execution briefly observes a
      // stale Cash Flow value immediately after the write.
      const candDueIso = formatBillOccurrenceDateIso_(cand.dueDate);
      const paidOccurrenceKey =
        'bill_paid::' + buildDashboardBillPaidKey_(payee, candDueIso);
      if (activityLogDedupeKeyExists_(ss, paidOccurrenceKey)) {
        continue;
      }
      // Skip is an occurrence-level decision, not a Cash Flow row decision.
      // A newly tracked bill can legitimately appear here before its best-effort
      // Cash Flow row seed exists. Honor the durable marker first so a
      // marker-only Skip remains dismissed without fabricating a ledger row.
      const skippedOccurrenceKey =
        'bill_skip::' + buildDashboardBillSkipKey_(payee, candDueIso);
      if (activityLogDedupeKeyExists_(ss, skippedOccurrenceKey)) {
        continue;
      }
      const autopayOccurrenceKey =
        buildBillAutopayDedupeKey_(payee, cand.monthHeader, candDueIso, defaultAmount);
      // The prior-month look-back can land in a calendar year whose Cash Flow
      // sheet doesn't exist (e.g. a January refresh looking back to December of
      // a year that was never set up). getCashFlowSheet_ throws on a missing
      // sheet, so guard it: a year with no sheet has nothing to process or
      // suppress against — skip that candidate instead of blanking the whole
      // Bills page.
      let sheet;
      try {
        sheet = getCashFlowSheet_(ss, cand.year);
      } catch (e) {
        continue;
      }
      // Phase 1A perf: shared per-year row-map cache (built once per year).
      // Behavior preserved — a malformed-sheet getCashFlowRowMap_ throw still
      // propagates here exactly as before (errors are not cached).
      const rowMap = cfRowMapForYear_(cand.year, sheet);
      const monthCol = rowMap.headers.indexOf(cand.monthHeader);
      if (monthCol === -1) continue;

      // Canonical (exact-text) row: still used for the autopay write-back
      // because we can't write into a row that doesn't exist, and we
      // don't want to fabricate a write target out of a variant. Bills
      // without a matching exact-text Cash Flow row keep their existing
      // "show as due until paid" behavior (freshly-added bills, or bills
      // whose payee text hasn't been mirrored onto the Cash Flow grid).
      const rowInfo = rowMap.rowsByPayee[payee] || null;
      const hasCashFlowRow =
        !!rowInfo && String(rowInfo.type || '').trim() === 'Expense';

      // All Expense rows whose payee normalizes to this bill's payee.
      // Used for the "is this candidate already paid?" decision so a
      // variant payee text (case / whitespace / punctuation drift) on
      // a Cash Flow row that carries the actual payment isn't ignored.
      // Falls back to an empty list when no normalized matches exist,
      // which preserves the freshly-added-bill code path below.
      const expenseMatches =
        (normPayee && rowMap.rowsByNormalizedPayee && rowMap.rowsByNormalizedPayee[normPayee])
          ? rowMap.rowsByNormalizedPayee[normPayee].filter(function(m) {
              return String(m.type || '').trim() === 'Expense';
            })
          : [];

      // Scan every matching Expense row's candidate-month cell for a
      // populated value. Live `getRange()` reads (not a cached array)
      // so the autopay write-back below is reflected on the same pass.
      const anyMatchingRowHandled_ = function() {
        for (var k = 0; k < expenseMatches.length; k++) {
          var cr = sheet.getRange(expenseMatches[k].row, monthCol + 1);
          if (isCashFlowBillHandled_(cr.getValue(), cr.getDisplayValue())) return true;
        }
        return false;
      };

      // Prior-month (look-back) resolution guard — MONTHLY ONLY.
      // A monthly bill has exactly ONE occurrence per month, so a handled month
      // cell on ANY matching Cash Flow row (canonical spelling or a payee-text
      // variant) — whether it got there by manual entry, Quick Add, or a prior
      // autopay — is conclusive proof this occurrence was already processed. For
      // a look-back month, treat that as resolved WITHOUT requiring a
      // bill_autopay marker, and bail out BEFORE the autopay block so we never
      // back-fill (double-pay) a month that was already settled manually — the
      // regression that duplicated a paid month on the 1st of the next month.
      // Scope notes: this runs only for months earlier than the current one, so
      // current/next-month autopay is unchanged; weekly/biweekly is a separate
      // branch and still relies on per-occurrence markers (many occurrences
      // share one cell there, so a handled cell is NOT per-occurrence proof).
      const isLookbackMonth =
        new Date(cand.year, cand.monthIndex, 1).getTime() <
        new Date(todayOnly.getFullYear(), todayOnly.getMonth(), 1).getTime();
      if (isLookbackMonth && anyMatchingRowHandled_()) {
        continue;
      }

      if (hasCashFlowRow) {
        const cellRange = sheet.getRange(rowInfo.row, monthCol + 1);
        let cellValue = cellRange.getValue();
        let cellDisplay = cellRange.getDisplayValue();

        const dueHasPassed = cand.dueDate.getTime() < todayOnly.getTime();
        const canAutopay = autopay === 'yes' && varies !== 'yes';

        // Autopay pre-check is intentionally still keyed off the
        // canonical row's cell. Expanding the pre-check to all variants
        // would let a paid variant suppress the write-back into the
        // canonical row (which is the row autopay must populate).
        if (autopayWritesAllowed && canAutopay && defaultAmount > 0 && dueHasPassed && !isCashFlowBillHandled_(cellValue, cellDisplay)) {
          var monthlyApplied = writeVerifiedBillAutopay_(ss, {
            sheet: sheet,
            row: rowInfo.row,
            col: monthCol + 1,
            targetValue: -defaultAmount,
            dedupeKey: autopayOccurrenceKey,
            activity: {
            eventType: 'bill_autopay',
            entryDate: candDueIso,
            amount: defaultAmount,
            direction: 'expense',
            payee: payee,
            category: category,
            accountSource: '',
            cashFlowSheet: sheet.getName(),
            cashFlowMonth: cand.monthHeader,
            dedupeKey: autopayOccurrenceKey,
            details: JSON.stringify({ source: 'INPUT - Bills', autopay: true, varies: varies })
            }
          });

          cellValue = cellRange.getValue();
          cellDisplay = cellRange.getDisplayValue();
          if (!monthlyApplied) {
            // A failed/duplicate audit append restores the exact prior cell and
            // leaves the occurrence visible for explicit reconciliation.
            cellValue = cellRange.getValue();
            cellDisplay = cellRange.getDisplayValue();
          }
        }
      }

      // Final "is this candidate handled?" decision considers every
      // Cash Flow row whose normalized payee matches the bill. Covers
      // the payee-text-drift case where the user paid via Quick Add on
      // a variant row (case / whitespace) while INPUT - Bills carries
      // the canonical spelling. When no matching rows exist, this
      // returns false and the bill falls through to the push below —
      // preserving the documented freshly-added-bill behavior.
      if (anyMatchingRowHandled_()) {
        continue;
      }
      // A committed bill_autopay marker is handled even when the month cell is
      // still blank (a later duplicate AutoPay used to roll that cell back).
      // Do not keep showing the occurrence as overdue.
      if (activityLogDedupeKeyExists_(ss, autopayOccurrenceKey)) {
        continue;
      }

      rows.push({
        id: buildDashboardBillSkipKey_(payee, candDueIso),
        payee: payee,
        name: payee,
        amount: defaultAmount,
        dueDate: candDueIso,
        sourceType: 'input_bill',
        sourceLabel: 'Recurring bills',
        category: category,
        varies: varies === 'yes' ? 'Yes' : 'No',
        hasSavedDefaultAmount: hasSavedDefaultAmount,
        autopay: autopay === 'yes' ? 'Yes' : 'No',
        // Frontend uses paymentSource to seed Flow Source when Quick Add
        // creates a missing Cash Flow row via Bills → Pay.
        paymentSource: paymentSource,
        startMonth: startMonth,
        year: cand.year,
        monthHeader: cand.monthHeader,
        notes: notes,
        // 1-based INPUT - Bills sheet row — lets Stop tracking target this
        // exact row without a fragile payee-based re-lookup on the server.
        inputBillsRow: r + 1,
        hasCashFlowRow: hasCashFlowRow
      });

      break;
    }
    else {
      // ---- Weekly / biweekly: per-occurrence display + accumulating autopay ----
      // The Cash Flow grid stores ONE cell per payee per month, so we cannot
      // give each weekly occurrence its own cell. Instead:
      //   • Bills Due shows each occurrence as its own card at the normal
      //     (per-occurrence) amount — no monthly-burden averaging.
      //   • Autopay ADDS each past-due occurrence's amount into the single
      //     month cell as it becomes due, guarded per-occurrence by the
      //     activity-log dedupe key (which already encodes the occurrence
      //     date), so multiple weekly payments in one month never collapse
      //     into one and are never double-applied across refreshes.
      //   • Manual protection: we only accumulate when the month cell is blank
      //     (first occurrence) or exactly equals the running autopay total this
      //     pass has applied for that month. Any other (manual) value is left
      //     untouched and the occurrence is surfaced as a card to reconcile.
      const cfByYear = {};

      for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];

        if (!(cand.year in cfByYear)) {
          // Same prior-month look-back guard as the monthly path: a candidate
          // year without a Cash Flow sheet is cached as null (so we don't retry
          // the throwing lookup for every occurrence) and its occurrences are
          // skipped rather than crashing the Bills page.
          try {
            const sh = getCashFlowSheet_(ss, cand.year);
            // Phase 1A perf: reuse the shared per-year row-map cache so a year
            // already built by the monthly branch (or a prior occurrence) is
            // not re-read. Null-on-failure semantics for this branch preserved.
            cfByYear[cand.year] = { sheet: sh, rowMap: cfRowMapForYear_(cand.year, sh) };
          } catch (e) {
            cfByYear[cand.year] = null;
          }
        }
        if (!cfByYear[cand.year]) continue;
        const sheet = cfByYear[cand.year].sheet;
        const rowMap = cfByYear[cand.year].rowMap;
        const monthCol = rowMap.headers.indexOf(cand.monthHeader);
        if (monthCol === -1) continue;

        const rowInfo = rowMap.rowsByPayee[payee] || null;
        const hasCashFlowRow = !!rowInfo && String(rowInfo.type || '').trim() === 'Expense';

        const occDueIso = formatBillOccurrenceDateIso_(cand.dueDate);
        const occDedupeKey = buildBillAutopayDedupeKey_(payee, cand.monthHeader, occDueIso, defaultAmount);
        const alreadyAutopaid = activityLogDedupeKeyExists_(ss, occDedupeKey);

        // Occurrence already auto-applied on an earlier pass: its amount is
        // already in the Cash Flow cell and its per-occurrence bill_autopay
        // marker exists, so don't re-show it and (critically) don't re-add it.
        // This dedupe-key check — NOT the month cell value — is what guarantees
        // exactly-once accumulation across refreshes.
        if (alreadyAutopaid) {
          continue;
        }

        // Honor an explicit per-occurrence Skip. skipDashboardBill logs
        // 'bill_skip::' + buildDashboardBillSkipKey_(payee, <yyyy-MM-dd>) keyed
        // to this exact occurrence date, and writes $0 (adds nothing) into the
        // month cell. So a skipped occurrence must not show a card and must not
        // be autopaid/accumulated — this marker check suppresses it.
        const occSkipKey = 'bill_skip::' + buildDashboardBillSkipKey_(payee, occDueIso);
        if (activityLogDedupeKeyExists_(ss, occSkipKey)) {
          continue;
        }

        // Honor an explicit per-occurrence manual Pay. The Bills Due → Pay flow
        // records 'bill_paid::' + buildDashboardBillPaidKey_(payee, <yyyy-MM-dd>)
        // for the exact occurrence after the Quick Add save. Unlike the monthly
        // branch, the weekly branch cannot infer "paid" from the shared month
        // cell (it holds a running sum across occurrences), so this per-occurrence
        // marker is the handled signal. A manually-paid occurrence must not show
        // a card and must not be autopaid — this marker check suppresses it so a
        // later AutoPay pass does not also add the amount on top of the manual one.
        const occPaidKey = 'bill_paid::' + buildDashboardBillPaidKey_(payee, occDueIso);
        if (activityLogDedupeKeyExists_(ss, occPaidKey)) {
          continue;
        }

        const dueHasPassed = cand.dueDate.getTime() < todayOnly.getTime();
        const scheduleSafeForAutopay = isBillAutopayOccurrenceScheduleSafe_(frequency, weekday, cand.dueDate);
        const canAutopay = autopay === 'yes' && varies !== 'yes' && scheduleSafeForAutopay;

        if (autopayWritesAllowed && hasCashFlowRow && canAutopay && defaultAmount > 0 && dueHasPassed) {
          // Reaching here means this occurrence has NO bill_autopay / bill_paid /
          // bill_skip marker yet (each of the three checks above `continue`s), so
          // it has never been auto-applied, manually paid, or skipped. Accumulate
          // this occurrence's amount onto WHATEVER the month cell currently holds
          // — manual, legacy, or prior-autopay values are all fine. Exactly-once
          // safety comes solely from the per-occurrence bill_autopay dedupe key
          // (the `alreadyAutopaid` guard at the top of the loop): once this write
          // logs its marker, the next refresh short-circuits before re-adding.
          // This intentionally replaces the older `safeToAccumulate` equality
          // guard, which refused to add whenever the cell carried a value it
          // didn't itself place and left valid AutoPay occurrences stuck as
          // cards (e.g. Robinhood weekly with a manual/legacy month total).
          const cellRange = sheet.getRange(rowInfo.row, monthCol + 1);
          const currentAmount = toNumber_(cellRange.getValue());
          const expandedApplied = writeVerifiedBillAutopay_(ss, {
            sheet: sheet,
            row: rowInfo.row,
            col: monthCol + 1,
            targetValue: round2_(currentAmount - defaultAmount),
            dedupeKey: occDedupeKey,
            activity: {
            eventType: 'bill_autopay',
            entryDate: occDueIso,
            amount: defaultAmount,
            direction: 'expense',
            payee: payee,
            category: category,
            accountSource: '',
            cashFlowSheet: sheet.getName(),
            cashFlowMonth: cand.monthHeader,
            dedupeKey: occDedupeKey,
            details: JSON.stringify({ source: 'INPUT - Bills', autopay: true, varies: varies, frequency: frequency, occurrence: true })
            }
          });

          if (expandedApplied) {
            continue; // applied + verified → don't also show as a due card
          }
        }

        // Show this occurrence as its own Bills Due card at the normal amount.
        rows.push({
          id: buildDashboardBillSkipKey_(payee, occDueIso),
          payee: payee,
          name: payee,
          amount: defaultAmount,
          dueDate: occDueIso,
          sourceType: 'input_bill',
          sourceLabel: 'Recurring bills',
          category: category,
          varies: varies === 'yes' ? 'Yes' : 'No',
          hasSavedDefaultAmount: hasSavedDefaultAmount,
          autopay: autopay === 'yes' ? 'Yes' : 'No',
          paymentSource: paymentSource,
          startMonth: startMonth,
          year: cand.year,
          monthHeader: cand.monthHeader,
          notes: notes,
          inputBillsRow: r + 1,
          hasCashFlowRow: hasCashFlowRow,
          // Tells the Bills Due → Pay client flow to record a per-occurrence
          // bill_paid marker after the manual Quick Add save, so this exact
          // occurrence is suppressed on reload (the shared month cell can't
          // identify which weekly occurrence was paid). Monthly cards omit this
          // flag and keep their existing cell-based handled behavior.
          isExpandedRecurrence: true
        });
        // No break: weekly/biweekly surface one card per occurrence.
      }
    }
  }

  return rows;
  } finally {
    // Phase 3A: release the per-user AutoPay lock only if we actually acquired
    // it. Best-effort — a failed release must never surface as a Bills Due error.
    if (autopayLock && autopayWritesAllowed) {
      try { autopayLock.releaseLock(); } catch (_relErr) { /* best-effort */ }
    }
  }
}

/**
 * Resolve the latest immutable bill_add date for each normalized payee as the
 * first day of that creation month. This is a read-only compatibility seam for
 * bill rows whose Schedule Effective Date is blank; it never repairs or writes
 * the Bills sheet and never invents a date when Activity evidence is absent.
 */
function readBillCreationEffectiveDatesFromActivity_(ss, workbookTz) {
  var out = {};
  var sheetName = typeof ACTIVITY_LOG_SHEET_NAME === 'string'
    ? ACTIVITY_LOG_SHEET_NAME : 'LOG - Activity';
  var sheet = ss && ss.getSheetByName ? ss.getSheetByName(sheetName) : null;
  if (!sheet || sheet.getLastRow() < 2) return out;
  var count = sheet.getLastRow() - 1;
  // Columns B:F are Event Type, Entry Date, Amount, Direction, and Payee.
  // Reading this narrow block keeps the compatibility fallback inexpensive.
  var values = sheet.getRange(2, 2, count, 5).getValues();
  var display = sheet.getRange(2, 2, count, 5).getDisplayValues();
  for (var i = 0; i < values.length; i++) {
    if (String(display[i][0] || values[i][0] || '').trim().toLowerCase() !== 'bill_add') {
      continue;
    }
    var payee = String(display[i][4] || values[i][4] || '').trim();
    var key = normalizeBillName_(payee);
    if (!key) continue;
    var addedOn = parseDateOnlySheetCell_(values[i][1], display[i][1], workbookTz);
    if (!addedOn) continue;
    out[key] = new Date(addedOn.getFullYear(), addedOn.getMonth(), 1);
  }
  return out;
}

/**
 * INPUT - Bills rows shaped like buildUpcomingPayments_ items, split into the same
 * Pay now (0..payNowWindowDays) and Pay soon (payNowWindowDays+1 .. paySoonWindowDays)
 * windows as the debt planner email. Omits overdue (negative days) so they stay only
 * in the email Overdue section from getBillsDueFromCashFlowForDashboard.
 */
function buildInputBillPlannerPaymentWindows_(today, tz, payNowWindowDays, paySoonWindowDays, optionalSs) {
  // Preserve normal production resolution while allowing the planner's
  // explicit disposable-workbook seam to propagate through this nested read.
  const ss = optionalSs || getUserSpreadsheet_();
  const rows = getInputBillsDueRows_(ss, today, tz);
  const todayOnly = stripTime_(today);
  const payNow = [];
  const paySoon = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const due = parseIsoDateAtLocal_(row.dueDate);
    if (!due || isNaN(due.getTime())) continue;

    const daysUntilDue = daysBetween_(todayOnly, stripTime_(due));
    if (daysUntilDue < 0) continue;

    const item = {
      account: String(row.payee || row.name || '').trim() || 'Bill',
      type: 'Bill',
      dueDate: String(row.dueDate || '').trim(),
      daysUntilDue: Math.round(daysUntilDue),
      minimumPayment: round2_(Math.abs(toNumber_(row.amount))),
      balance: 0,
      interestRate: 0
    };

    if (daysUntilDue <= payNowWindowDays) payNow.push(item);
    else if (daysUntilDue <= paySoonWindowDays) paySoon.push(item);
  }

  payNow.sort(function(a, b) {
    if (a.daysUntilDue !== b.daysUntilDue) return a.daysUntilDue - b.daysUntilDue;
    return String(a.account).localeCompare(String(b.account));
  });
  paySoon.sort(function(a, b) {
    if (a.daysUntilDue !== b.daysUntilDue) return a.daysUntilDue - b.daysUntilDue;
    return String(a.account).localeCompare(String(b.account));
  });

  return { payNow: payNow, paySoon: paySoon };
}

/**
 * Recurrence rule derived from an INPUT - Bills row.
 *
 * Phase 1 recurrence seam: PURE DATA, no behavior. It models exactly the
 * inputs today's occurrence generator already consumes so that generation is
 * byte-for-byte identical to the prior inline implementation:
 *   - frequency  : normalized frequency string (normalizeFrequency_ output)
 *   - dueDay     : raw Due Day (day-of-month anchor), unchanged
 *   - startMonth : effective Start Month, clamped to 1..12
 *   - stepDays   : 7 (weekly) / 14 (biweekly) / 0 (all other frequencies)
 *   - weekday    : weekday anchor (Sun=0..Sat=6) or null. Populated for Weekly
 *                  bills with a recognized Weekday (Phase 3), and for Biweekly
 *                  bills that have BOTH a recognized Weekday and a valid Anchor
 *                  Date (Phase 6A). Null for everything else, which preserves
 *                  legacy Due Day behavior.
 *   - anchorDate : Phase 6A biweekly parity origin (date-only Date) or null.
 *                  Non-null ONLY for Biweekly bills whose Weekday + Anchor Date
 *                  are both present AND consistent (the anchor lands on the
 *                  chosen weekday, per isAnchorDateValidForWeekday_). Its
 *                  presence is what switches biweekly into anchor-driven,
 *                  cross-month, cross-year 14-day cadence in generateOccurrences_.
 *
 * Biweekly activation is strict and non-destructive: if the Weekday is blank /
 * unrecognized, the Anchor Date is missing / unparseable, OR the anchor does not
 * fall on the weekday (invalid config — NO silent snapping), biweekly resolves
 * to weekday=null + anchorDate=null and stays legacy Due-Day anchored exactly as
 * before. Weekly behavior is completely unchanged by this phase.
 *
 * @param {number} dueDay
 * @param {string} frequency  normalizeFrequency_ output
 * @param {number|string} startMonth
 * @param {string} [weekday]  raw Weekday cell value (optional; blank/unknown → null)
 * @param {Date} [anchorDate]  Phase 6A date-only Anchor Date (optional; biweekly only)
 * @returns {{ frequency: string, dueDay: number, startMonth: number, stepDays: number, weekday: (number|null), anchorDate: (Date|null) }}
 */
function buildRuleFromBillRow_(dueDay, frequency, startMonth, weekday, anchorDate) {
  // Mirrors the legacy stepDays derivation exactly (weekly 7 / biweekly 14 /
  // every other frequency 0 = one occurrence per applicable month).
  var stepDays = 0;
  if (frequency === 'weekly') stepDays = 7;
  else if (frequency === 'biweekly') stepDays = 14;

  // Weekly honors a weekday (Phase 3). parseBillWeekday_ returns null for blank
  // / missing / unrecognized values, so any of those fall through to the legacy
  // Due Day anchor — byte-for-byte identical to pre-Phase-3 behavior.
  var weekdayIndex = null;
  var anchorOut = null;

  if (frequency === 'weekly') {
    weekdayIndex = parseBillWeekday_(weekday);
  } else if (frequency === 'biweekly') {
    // Phase 6A: biweekly weekday cadence activates ONLY when a recognized
    // Weekday AND a valid Anchor Date are both present, and the anchor lands on
    // that weekday. Any failure → legacy Due Day behavior (weekday/anchor null),
    // so backward compatibility is guaranteed for every existing biweekly bill.
    var biweeklyWeekday = parseBillWeekday_(weekday);
    var validAnchor =
      anchorDate instanceof Date &&
      !isNaN(anchorDate.getTime());
    if (biweeklyWeekday != null && validAnchor &&
        isAnchorDateValidForWeekday_(anchorDate, biweeklyWeekday)) {
      weekdayIndex = biweeklyWeekday;
      // Normalize to a date-only copy so downstream stepping is DST-safe and
      // free of any time-of-day component.
      anchorOut = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate());
    }
  }

  return {
    frequency: frequency,
    dueDay: dueDay,
    // Same clamp the legacy code applied to Start Month.
    startMonth: Math.min(12, Math.max(1, Number(startMonth) || 1)),
    stepDays: stepDays,
    weekday: weekdayIndex,
    anchorDate: anchorOut
  };
}

/**
 * Phase 6A validation: does the given Anchor Date fall on the given weekday?
 *
 * Used to gate biweekly weekday cadence. Deliberately does NOT correct or snap
 * a mismatched anchor — a Weekday=Monday / Anchor=Tuesday configuration is
 * treated as invalid and the caller falls back to legacy Due Day behavior. This
 * keeps recurrence deterministic and never silently moves a user's chosen date.
 *
 * @param {Date} anchorDate  date-only Anchor Date
 * @param {number} weekday   target day-of-week index (Sunday=0 .. Saturday=6)
 * @returns {boolean} true only when anchorDate is a valid Date landing on weekday
 */
function isAnchorDateValidForWeekday_(anchorDate, weekday) {
  if (!(anchorDate instanceof Date) || isNaN(anchorDate.getTime())) return false;
  if (weekday == null) return false;
  return anchorDate.getDay() === weekday;
}

/**
 * Parse a Weekday cell value into a JS day-of-week index (Sunday=0 .. Saturday=6),
 * or null when the value is blank / unrecognized.
 *
 * Accepts full names and common abbreviations, case-insensitively
 * (e.g. "Monday", "mon", "TUES", "Thurs"). Deliberately does NOT accept numeric
 * input to avoid 0-vs-1 indexing ambiguity — anything unrecognized returns null
 * so the bill safely falls back to legacy Due Day behavior.
 *
 * @param {string} value
 * @returns {number|null}
 */
function parseBillWeekday_(value) {
  var v = String(value == null ? '' : value).trim().toLowerCase();
  if (!v) return null;
  var map = {
    'sunday': 0, 'sun': 0,
    'monday': 1, 'mon': 1,
    'tuesday': 2, 'tue': 2, 'tues': 2,
    'wednesday': 3, 'wed': 3, 'weds': 3,
    'thursday': 4, 'thu': 4, 'thur': 4, 'thurs': 4,
    'friday': 5, 'fri': 5,
    'saturday': 6, 'sat': 6
  };
  return Object.prototype.hasOwnProperty.call(map, v) ? map[v] : null;
}

/**
 * Preserve a recurrence occurrence as a calendar date, not an instant.
 *
 * Occurrences are created from year/month/day components and are compared by
 * those same local calendar components. Passing that Date through
 * Utilities.formatDate can move it to the prior day when an execution/runtime
 * timezone differs from the workbook timezone. That changes the marker identity
 * and can make a Sunday/Monday payment appear as Saturday. Build the ISO value
 * directly from the occurrence components so UI, audit, Skip/Paid markers, and
 * AutoPay dedupe all use one stable date-only identity.
 */
function formatBillOccurrenceDateIso_(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return '';
  var year = date.getFullYear();
  var month = String(date.getMonth() + 1).padStart(2, '0');
  var day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

/**
 * Weekly AutoPay is only safe when the configured Weekday is recognized and
 * the generated occurrence still lands on that exact weekday. Display may keep
 * the legacy Due-Day fallback for an old/incomplete row, but an unattended
 * writer must fail closed instead of charging the Due Day.
 */
function isBillAutopayOccurrenceScheduleSafe_(frequency, rawWeekday, occurrenceDate) {
  if (frequency !== 'weekly') return true;
  var expectedWeekday = parseBillWeekday_(rawWeekday);
  return expectedWeekday != null &&
    occurrenceDate instanceof Date &&
    !isNaN(occurrenceDate.getTime()) &&
    occurrenceDate.getDay() === expectedWeekday;
}

/**
 * Generate the Bills Due occurrence candidates for a recurrence rule over the
 * standard prior/current/next-month window relative to `todayOnly`.
 *
 * Same [-1, 0, +1] month offsets, same billAppliesInMonth_ gating, same
 * Start-Month current-year guard, and the same final ascending sort as the
 * original inline implementation. No business logic lives here — it only
 * produces occurrence dates; Bills Due / AutoPay / Cash Flow / marker handling
 * remain in getInputBillsDueRows_ exactly as before.
 *
 * Date-generation modes:
 *   0. Anchor-driven Biweekly (rule.anchorDate != null): a true 14-day cadence
 *      seeded from the Anchor Date parity origin — Anchor, +14d, +14d, … — NOT
 *      re-anchored per month. This spans month AND year boundaries with stable
 *      parity and no duplicates. Occurrences before the Anchor Date are never
 *      emitted. This branch bypasses the per-month loop entirely. (Phase 6A)
 *   1. Weekday-anchored Weekly (rule.weekday != null && anchorDate == null):
 *      emit every occurrence of the target weekday that lands in the month.
 *      Because a weekday recurs every 7 days, per-month generation produces a
 *      CONTINUOUS cadence with no month-boundary gap (last Monday of June + 7 =
 *      first Monday of July) and no duplicates. Due Day is ignored. (Phase 3)
 *   2. Legacy weekly/biweekly (rule.weekday == null, stepDays > 0): Due Day
 *      month-anchor + 7/14-day stepping within the month. Unchanged.
 *   3. All other frequencies (stepDays == 0): one Due Day occurrence per
 *      applicable month, clamped to that month's last valid calendar day.
 *      A Due Day of 29/30/31 therefore remains in February or another short
 *      month instead of overflowing into the following month.
 *
 * Blank/absent Weekday keeps rule.weekday == null (and biweekly keeps
 * anchorDate == null unless Weekday+Anchor Date are both valid), so recurrence
 * mode selection remains backward-compatible. Mode 3 deliberately differs at
 * invalid high days only: it clamps inside the logical month.
 *
 * @param {{ frequency: string, dueDay: number, startMonth: number, stepDays: number, weekday: (number|null), anchorDate: (Date|null) }} rule
 * @param {Date} todayOnly  date-only "today" (the window anchor)
 * @param {Date} [effectiveDate]  Phase 5 prospective floor: occurrences before
 *   this date are dropped. null/invalid → no clamp (legacy behavior).
 * @returns {Array<{ year: number, monthIndex: number, monthHeader: string, dueDate: Date }>}
 */
function generateOccurrences_(rule, todayOnly, effectiveDate, horizonEnd) {
  const candidates = [];
  // Unknown or unsupported recurrence labels are incomplete financial data.
  // Fail closed instead of silently treating them as monthly obligations.
  // This preserves the distinction between a known non-due month and a month
  // whose schedule cannot yet be determined.
  const supportedFrequencies = {
    monthly: true,
    weekly: true,
    biweekly: true,
    bimonthly: true,
    quarterly: true,
    semi_annually: true,
    yearly: true
  };
  if (!rule || !supportedFrequencies[rule.frequency]) return candidates;
  // Prior-month look-back (-1) keeps an UNRESOLVED recurring occurrence visible
  // after the calendar rolls into a new month. The window used to be only
  // [current, next]; on the 1st of a month the just-passed prior-month
  // occurrence stopped being generated, and because the next occurrence can be
  // more than 7 days out (and is then dropped by the next-7 filter), the bill
  // vanished entirely even though nobody paid, skipped, or autopaid it.
  // Generating the prior month lets that occurrence surface as Overdue until it
  // is actually resolved. Resolution is decided downstream, per occurrence: a
  // bill_autopay / bill_paid / bill_skip marker, or a handled Cash Flow cell
  // value, is the source of truth for "resolved" — NOT the mere passage of time.
  const hasCustomHorizon = horizonEnd instanceof Date && !isNaN(horizonEnd.getTime());
  const finalMonthOffset = hasCustomHorizon
    ? Math.max(1, (horizonEnd.getFullYear() - todayOnly.getFullYear()) * 12 +
      horizonEnd.getMonth() - todayOnly.getMonth())
    : 1;
  const monthOffsets = [];
  for (let monthOffset = -1; monthOffset <= finalMonthOffset; monthOffset++) {
    monthOffsets.push(monthOffset);
  }
  const effectiveStart = rule.startMonth;
  const todayYear = todayOnly.getFullYear();

  // Weekly/biweekly bills genuinely recur multiple times inside a single
  // calendar month, so we expand them into one candidate PER OCCURRENCE
  // (true expansion — each occurrence carries the bill's normal amount; this
  // is NOT a monthly-burden average). Due Day is the anchor day-of-month for
  // the first occurrence in each month; subsequent occurrences step forward by
  // 7 days (weekly) or 14 days (biweekly) while they remain in the same month.
  // All other frequencies emit exactly one occurrence per applicable month.
  const stepDays = rule.stepDays;
  const frequency = rule.frequency;
  const dueDay = rule.dueDay;

  // Phase 6A — anchor-driven Biweekly. When a valid Anchor Date is present
  // (biweekly only; see buildRuleFromBillRow_), the cadence is a true 14-day
  // step seeded from the Anchor Date parity origin, NOT re-anchored per month.
  // This is what makes "every other Monday" hold its parity across month AND
  // year boundaries. We generate over the same [-1, 0, +1] month window (so a
  // just-passed unresolved occurrence still surfaces as Overdue), never emit an
  // occurrence before the Anchor Date, and apply the same Start-Month same-year
  // guard as the monthly loop. This branch fully replaces the per-month loop for
  // these bills; the shared sort + Schedule Effective Date clamp below still run.
  if (rule.anchorDate instanceof Date && !isNaN(rule.anchorDate.getTime())) {
    // Window bounds: first day of the -1 month .. last day of the +1 month.
    const winStart = new Date(todayOnly.getFullYear(), todayOnly.getMonth() - 1, 1);
    const winEnd = hasCustomHorizon
      ? new Date(horizonEnd.getFullYear(), horizonEnd.getMonth(), horizonEnd.getDate())
      : new Date(todayOnly.getFullYear(), todayOnly.getMonth() + 2, 0);

    // Step in whole calendar days (new Date(y, m, d + 14)) rather than by fixed
    // millisecond arithmetic so the cadence is DST-safe and never drifts an hour
    // across spring-forward / fall-back. Start at the Anchor Date itself: the
    // anchor is both the parity origin and the earliest possible occurrence, so
    // we never emit anything before it. Advance in 14-day hops until the first
    // occurrence lands within the window (bounded: the anchor is at most a few
    // years back, ~26 hops/year — negligible).
    let occ = new Date(rule.anchorDate.getFullYear(), rule.anchorDate.getMonth(), rule.anchorDate.getDate());
    while (occ.getTime() < winStart.getTime()) {
      occ = new Date(occ.getFullYear(), occ.getMonth(), occ.getDate() + 14);
    }
    while (occ.getTime() <= winEnd.getTime()) {
      const y = occ.getFullYear();
      const mi = occ.getMonth();
      // Same Start-Month same-year guard as the monthly loop below.
      if (!(y === todayYear && (mi + 1) < effectiveStart)) {
        candidates.push({
          year: y,
          monthIndex: mi,
          monthHeader: monthHeaderFromYearMonth_(y, mi),
          dueDate: new Date(y, mi, occ.getDate())
        });
      }
      occ = new Date(occ.getFullYear(), occ.getMonth(), occ.getDate() + 14);
    }
  } else
  for (let i = 0; i < monthOffsets.length; i++) {
    const offset = monthOffsets[i];
    const d = new Date(todayOnly.getFullYear(), todayOnly.getMonth() + offset, 1);
    const year = d.getFullYear();
    const monthIndex = d.getMonth();
    const monthNumber = monthIndex + 1;

    if (!billAppliesInMonth_(frequency, effectiveStart, monthNumber)) continue;

    // Hard skip: never surface a candidate month earlier than the bill's
    // Start Month inside the same calendar year as today. This keeps
    // monthly/biweekly/weekly bills from reporting as "Due" — or being
    // autopaid — in Jan/Feb/Mar for a bill whose Start Month is April.
    // Candidate months that roll into a later calendar year are always
    // eligible (once a bill has started, it keeps running).
    if (year === todayYear && monthNumber < effectiveStart) continue;

    // Phase 3 — weekday-anchored Weekly. Emit every occurrence of the target
    // weekday that falls within this month. A weekday recurs every 7 days, so
    // generating per-month yields a continuous weekly cadence across month
    // boundaries with no gap and no duplicates (each weekday date belongs to
    // exactly one month). Due Day is intentionally NOT used in this mode.
    // Reaching this loop requires rule.anchorDate == null (biweekly weekday
    // takes the anchor-driven branch above), so here rule.weekday != null only
    // ever means a Weekly bill with a recognized Weekday (see
    // buildRuleFromBillRow_) — legacy bills, legacy biweekly, and every other
    // frequency are unaffected.
    if (rule.weekday != null) {
      const daysInMonthWk = new Date(year, monthIndex + 1, 0).getDate();
      const firstDow = new Date(year, monthIndex, 1).getDay();
      let occDayWk = 1 + ((rule.weekday - firstDow + 7) % 7);
      while (occDayWk <= daysInMonthWk) {
        candidates.push({
          year: year,
          monthIndex: monthIndex,
          monthHeader: monthHeaderFromYearMonth_(year, monthIndex),
          dueDate: new Date(year, monthIndex, occDayWk)
        });
        occDayWk += 7;
      }
      continue;
    }

    if (stepDays > 0) {
      // Clamp the anchor day to the month length so a high Due Day (e.g. 30)
      // never rolls the very first occurrence into the next month and drops
      // the whole month's expansion.
      const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
      const anchorDay = Math.min(Math.max(1, dueDay), daysInMonth);

      let occDay = anchorDay;
      while (occDay <= daysInMonth) {
        candidates.push({
          year: year,
          monthIndex: monthIndex,
          monthHeader: monthHeaderFromYearMonth_(year, monthIndex),
          dueDate: new Date(year, monthIndex, occDay)
        });
        occDay += stepDays;
      }
      continue;
    }

    // One-occurrence-per-month schedules use a day-of-month anchor. JavaScript
    // rolls an out-of-range date into the following month (for example,
    // new Date(2026, 5, 31) becomes July 1), which can make a newly-created
    // July bill appear immediately overdue as a malformed prior-month
    // occurrence. Keep the occurrence in its logical month by clamping to the
    // final valid calendar day, matching the existing weekly/biweekly anchor
    // behavior.
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const occurrenceDay = Math.min(Math.max(1, dueDay), daysInMonth);
    const dueDate = new Date(year, monthIndex, occurrenceDay);
    if (isNaN(dueDate.getTime())) continue;

    candidates.push({
      year: year,
      monthIndex: monthIndex,
      monthHeader: monthHeaderFromYearMonth_(year, monthIndex),
      dueDate: dueDate
    });
  }

  candidates.sort(function(a, b) {
    return a.dueDate.getTime() - b.dueDate.getTime();
  });

  // Phase 5 prospective-schedule floor. When a Schedule Effective Date is set,
  // drop every occurrence whose due date is BEFORE it, so a schedule change only
  // affects future occurrences (the first surviving occurrence is the first on
  // or after the effective date). A null/invalid effectiveDate means "no clamp"
  // → legacy behavior (all generated occurrences returned unchanged). This is a
  // pure post-filter: generation, stepping, and sort are untouched by the
  // effective-date floor itself.
  var filteredCandidates = candidates;
  if (hasCustomHorizon) {
    var horizonMs = new Date(horizonEnd.getFullYear(), horizonEnd.getMonth(),
      horizonEnd.getDate()).getTime();
    filteredCandidates = filteredCandidates.filter(function(c) {
      return c.dueDate.getTime() <= horizonMs;
    });
  }
  if (effectiveDate instanceof Date && !isNaN(effectiveDate.getTime())) {
    const floorMs = effectiveDate.getTime();
    filteredCandidates = filteredCandidates.filter(function(c) {
      return c.dueDate.getTime() >= floorMs;
    });
  }
  return filteredCandidates;
}

/**
 * Thin adapter kept for its existing call site in getInputBillsDueRows_.
 *
 * Occurrence generation flows through the pure rule -> occurrences seam
 * (buildRuleFromBillRow_ + generateOccurrences_). Blank / absent Weekday keeps
 * the existing mode selection, window, gating, stepping, and sort; the sole
 * deliberate boundary change is last-valid-day clamping for an invalid high
 * Due Day in a short month. When a Weekly bill has a recognized Weekday,
 * generation switches to the weekday-anchored mode; when a Biweekly bill has a
 * recognized Weekday AND a valid Anchor Date, generation switches to the Phase
 * 6A anchor-driven 14-day cadence.
 *
 * @param {Date} todayOnly
 * @param {number} dueDay
 * @param {string} frequency
 * @param {number|string} startMonth
 * @param {string} [weekday]  raw Weekday cell value (optional; blank/unknown → legacy)
 * @param {Date} [effectiveDate]  Phase 5 prospective floor (optional; null → no clamp)
 * @param {Date} [anchorDate]  Phase 6A date-only Anchor Date (optional; biweekly only)
 */
function buildInputBillDueCandidates_(todayOnly, dueDay, frequency, startMonth, weekday, effectiveDate, anchorDate, horizonEnd) {
  const rule = buildRuleFromBillRow_(dueDay, frequency, startMonth, weekday, anchorDate);
  return generateOccurrences_(rule, todayOnly, effectiveDate, horizonEnd);
}

function getInputBillsPayeeMap_(ss) {
  // First-run safety: INPUT - Bills may be missing on a blank workbook.
  // Treat missing as "no mapped bills" so callers (recurring-bills
  // fallback, cross-reference maps) don't throw during Bills first load.
  var sheet = ss.getSheetByName(getSheetNames_().BILLS);
  if (!sheet) return {};
  const display = sheet.getDataRange().getDisplayValues();
  if (display.length < 2) return {};

  const headers = display[0];
  const payeeCol = headers.indexOf('Payee');
  const activeCol = headers.indexOf('Active');

  const out = {};
  if (payeeCol === -1) return out;

  for (let r = 1; r < display.length; r++) {
    const payee = String(display[r][payeeCol] || '').trim();
    if (!payee) continue;

    const active = activeCol === -1 ? 'yes' : normalizeYesNo_(display[r][activeCol]);
    if (active !== 'yes') continue;

    out[normalizeBillName_(payee)] = true;
  }

  return out;
}

/**
 * Removes only Debt-derived Bills Due cards whose normalized payee is already
 * owned by an active tracked Bill. This is intentionally a pure read-model
 * filter: it never changes either underlying dataset or any debt calculation.
 */
function filterDebtBillsShadowedByTrackedBills_(debtRows, activeInputBillPayees) {
  const authoritativePayees = activeInputBillPayees || {};
  return (debtRows || []).filter(function(row) {
    const payee = String((row && (row.payee || row.name)) || '').trim();
    if (!payee) return true;
    return !authoritativePayees[normalizeBillName_(payee)];
  });
}

function getDebtPayeeMap_(ss) {
  // First-run safety: INPUT - Debts may be missing on a blank workbook.
  // Treat missing as "no debt payees" so the recurring-bills fallback
  // and cross-reference maps don't throw during Bills first load.
  var sheet = ss.getSheetByName(getSheetNames_().DEBTS);
  if (!sheet) return {};
  const display = sheet.getDataRange().getDisplayValues();
  const values = sheet.getDataRange().getValues();
  if (display.length < 2) return {};

  const headers = display[0];
  const payeeCol = headers.indexOf('Account Name');
  const activeCol = headers.indexOf('Active');
  const balanceCol = headers.indexOf('Account Balance');
  const minCol = headers.indexOf('Minimum Payment');

  const out = {};
  if (payeeCol === -1) return out;

  for (let r = 1; r < display.length; r++) {
    const payee = String(display[r][payeeCol] || '').trim();
    if (!payee) continue;
    if (payee.toUpperCase() === 'TOTAL DEBT') continue;

    const balance = balanceCol === -1 ? 0 : toNumber_(values[r][balanceCol]);
    const minPayment = minCol === -1 ? 0 : toNumber_(values[r][minCol]);
    if (isDebtSheetRowInactive_(display[r], activeCol, balance, minPayment)) continue;

    out[normalizeBillName_(payee)] = true;
  }

  return out;
}

/**
 * Like getDebtPayeeMap_, but includes payees regardless of Active status.
 * Used by the recurring-bills fallback so that deactivating a debt in
 * INPUT - Debts does not cause its still-present Cash Flow row to be
 * promoted into the "Recurring Bills (No Due Date)" list. This is a
 * name-reservation check only — it does not affect planner math, totals,
 * or any active/inactive filtering on the debts list itself.
 */
function getDebtPayeeMapAllStatuses_(ss) {
  var sheet = ss.getSheetByName(getSheetNames_().DEBTS);
  if (!sheet) return {};
  const display = sheet.getDataRange().getDisplayValues();
  if (display.length < 2) return {};

  const headers = display[0];
  const payeeCol = headers.indexOf('Account Name');

  const out = {};
  if (payeeCol === -1) return out;

  for (let r = 1; r < display.length; r++) {
    const payee = String(display[r][payeeCol] || '').trim();
    if (!payee) continue;
    if (payee.toUpperCase() === 'TOTAL DEBT') continue;

    out[normalizeBillName_(payee)] = true;
  }

  return out;
}

/**
 * Normalized-name set of every payee managed in INPUT - Upcoming Expenses,
 * regardless of Status. Used by the recurring-bills fallback so one-time /
 * multi-installment project expenses (which the user explicitly tracks in
 * Upcoming Expenses) are never promoted into "Recurring Bills (No Due Date)"
 * — even completed projects that have >=2 populated Cash Flow months.
 *
 * Read-only and side-effect-free: uses getSheetByName (NOT
 * getOrCreateUpcomingExpensesSheet_) so it never creates the sheet, and
 * returns {} when the sheet is absent (blank-workbook safe). At payment time
 * the Cash Flow payee is set to `Payee || Expense Name`
 * (getUpcomingExpenseForQuickPayment), so both columns are added to the set to
 * match whichever became the Cash Flow row's payee. No writes, no Activity
 * Log reads.
 */
function getUpcomingExpensePayeeMap_(ss) {
  var sheet = ss.getSheetByName('INPUT - Upcoming Expenses');
  if (!sheet) return {};
  const display = sheet.getDataRange().getDisplayValues();
  if (display.length < 2) return {};

  const headers = display[0];
  const payeeCol = headers.indexOf('Payee');
  const expenseNameCol = headers.indexOf('Expense Name');

  const out = {};
  for (let r = 1; r < display.length; r++) {
    if (payeeCol !== -1) {
      const payee = String(display[r][payeeCol] || '').trim();
      if (payee) out[normalizeBillName_(payee)] = true;
    }
    if (expenseNameCol !== -1) {
      const name = String(display[r][expenseNameCol] || '').trim();
      if (name) out[normalizeBillName_(name)] = true;
    }
  }

  return out;
}

function getCashFlowRowMap_(sheet) {
  const display = sheet.getDataRange().getDisplayValues();
  if (display.length < 2) {
    return { headers: [], rowsByPayee: {}, rowsByNormalizedPayee: {} };
  }

  const headers = display[0];
  const typeCol = headers.indexOf('Type');
  const payeeCol = headers.indexOf('Payee');

  if (typeCol === -1 || payeeCol === -1) {
    throw new Error('Cash Flow sheet must contain Type and Payee.');
  }

  // `rowsByPayee` keeps its existing strict (case-sensitive, trimmed)
  // semantics so any callers depending on exact-text lookup behave the
  // same. `rowsByNormalizedPayee` is the additive index used by the
  // Bills Due "is this candidate already paid?" check to absorb payee
  // text drift (whitespace / case / punctuation) between INPUT - Bills
  // and the Cash Flow grid — same `normalizeBillName_` used by the
  // debt path elsewhere in this file.
  const rowsByPayee = {};
  const rowsByNormalizedPayee = {};
  for (let r = 1; r < display.length; r++) {
    const payee = String(display[r][payeeCol] || '').trim();
    if (!payee) continue;

    const type = String(display[r][typeCol] || '').trim();

    rowsByPayee[payee] = {
      row: r + 1,
      type: type
    };

    const norm = normalizeBillName_(payee);
    if (!norm) continue;
    if (!rowsByNormalizedPayee[norm]) rowsByNormalizedPayee[norm] = [];
    rowsByNormalizedPayee[norm].push({
      row: r + 1,
      type: type,
      payee: payee
    });
  }

  return {
    headers: headers,
    rowsByPayee: rowsByPayee,
    rowsByNormalizedPayee: rowsByNormalizedPayee
  };
}

function monthHeaderFromYearMonth_(year, monthIndexZero) {
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return monthNames[monthIndexZero] + '-' + String(year).slice(-2);
}

function normalizeYesNo_(value) {
  const v = String(value || '').trim().toLowerCase();
  if (v === 'yes' || v === 'y' || v === 'true') return 'yes';
  return 'no';
}

function normalizeFrequency_(value) {
  const v = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (v === 'quarterly') return 'quarterly';
  if (v === 'biweekly') return 'biweekly';
  if (v === 'weekly') return 'weekly';
  if (v === 'yearly' || v === 'annual' || v === 'annually' || v === 'yealry') return 'yearly';
  if (
    v === 'semi annually' ||
    v === 'semi-annually' ||
    v === 'semiannually' ||
    v === 'semi annual' ||
    v === 'semi-annual'
  ) {
    return 'semi_annually';
  }
  if (
    v === 'semi monthly' ||
    v === 'semi-monthly' ||
    v === 'semimonthly' ||
    v === 'twice monthly' ||
    v === 'twice-monthly' ||
    v === 'twice a month' ||
    v === 'semi-monthly / twice monthly' ||
    v === 'semimonthly / twice monthly'
  ) {
    return 'semi_monthly';
  }
  if (
    v === 'bimonthly' ||
    v === 'bi-monthly' ||
    v === 'bi monthly' ||
    v === 'every two months' ||
    v === 'every 2 months'
  ) {
    return 'bimonthly';
  }
  if (v === 'monthly') return 'monthly';
  return 'unknown';
}

function billAppliesInMonth_(frequency, startMonth, monthNumber1to12) {
  const start = Math.min(12, Math.max(1, Number(startMonth) || 1));

  if (frequency === 'monthly' || frequency === 'biweekly' || frequency === 'weekly') {
    return true;
  }
  if (frequency === 'yearly') {
    return monthNumber1to12 === start;
  }
  if (frequency === 'semi_annually') {
    const second = start + 6 > 12 ? start + 6 - 12 : start + 6;
    return monthNumber1to12 === start || monthNumber1to12 === second;
  }
  if (frequency === 'bimonthly') {
    const diff = (monthNumber1to12 - start + 12) % 12;
    return diff % 2 === 0;
  }
  if (frequency === 'quarterly') {
    const diff = (monthNumber1to12 - start + 12) % 12;
    return diff % 3 === 0;
  }
  return false;
}

function writeDashboardBillValuePreserveFormat_(sheet, row, col, value) {
  const cell = sheet.getRange(row, col);
  cell.setValue(value);

  // Blank month cells are General. Restoring that format left AutoPay as a
  // bare -75 (same class as the old Skip $0 bug). Copy a populated sibling
  // month in this row when one exists, then re-assert the canonical Cash Flow
  // currency mask and Type color.
  try {
    if (typeof copyNearestAmountFormatInRow_ === 'function') {
      copyNearestAmountFormatInRow_(sheet, row, col);
    }
  } catch (_copyErr) { /* canonical format below is the contract */ }
  applyCashFlowMoneyFormat_(cell);
  try {
    if (typeof applyCashFlowRowTypeFontColor_ === 'function') {
      applyCashFlowRowTypeFontColor_(sheet, row, col);
    }
  } catch (_colorErr) { /* cosmetic */ }
}

/**
 * Apply one AutoPay Cash Flow mutation only when its immutable Activity marker
 * is newly written and verifiable. The caller holds the per-user AutoPay lock.
 *
 * Cash Flow is written and verified first; the audit append is then attempted.
 * If either step fails, the exact prior formula/value and number format are
 * restored and verified before this returns false. This prevents a partial
 * success from leaving money without a per-occurrence marker, which would be
 * re-applied by a later refresh. If the marker already exists and the month
 * cell was blank, keep the repair write instead of rolling it back.
 *
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {{sheet:Object,row:number,col:number,targetValue:number,dedupeKey:string,activity:Object}} options
 * @returns {boolean} true only when both Cash Flow and the new marker verify
 */
function writeVerifiedBillAutopay_(ss, options) {
  options = options || {};
  var sheet = options.sheet;
  var cell = sheet.getRange(options.row, options.col);
  var priorFormula = String(cell.getFormula() || '');
  var priorValue = cell.getValue();
  var priorNumberFormat = cell.getNumberFormat();
  var expectedValue = round2_(toNumber_(options.targetValue));
  var wroteMarker = false;

  try {
    writeDashboardBillValuePreserveFormat_(sheet, options.row, options.col, expectedValue);
    applyCashFlowMoneyFormat_(cell);
    SpreadsheetApp.flush();

    var actualValue = round2_(toNumber_(cell.getValue()));
    var actualFormat = cell.getNumberFormat();
    if (actualValue !== expectedValue) {
      throw new Error('Cash Flow AutoPay write verification failed.');
    }
    if (!cashFlowMoneyFormatLooksCanonical_(actualFormat)) {
      applyCashFlowMoneyFormat_(cell);
      SpreadsheetApp.flush();
      actualFormat = cell.getNumberFormat();
      if (!cashFlowMoneyFormatLooksCanonical_(actualFormat)) {
        throw new Error('Cash Flow AutoPay write verification failed.');
      }
    }

    wroteMarker = appendActivityLog_(ss, options.activity || {});
    if (!wroteMarker) {
      SpreadsheetApp.flush();
      var markerExists = activityLogDedupeKeyExists_(ss, options.dedupeKey);
      if (!markerExists) {
        throw new Error('AutoPay Activity marker write/verification failed.');
      }
      // Duplicate marker: AutoPay already committed this occurrence. Keep a
      // repair write that filled a previously blank cell. Restore any other
      // prior value so a weekly accumulate cannot double-count.
      var priorWasBlank = !priorFormula &&
        (priorValue === '' || priorValue === null || typeof priorValue === 'undefined');
      if (!priorWasBlank) {
        throw new Error('AutoPay Activity marker already existed.');
      }
    }

    try {
      touchDashboardSourceUpdated_('cash_flow');
    } catch (touchErr) {
      // Source freshness metadata is secondary. Once both the money and its
      // immutable marker verify, never roll either one back for a cache-touch
      // failure; the next normal refresh can repair freshness metadata.
      Logger.log('writeVerifiedBillAutopay_: source freshness touch failed: ' + touchErr);
    }
    return true;
  } catch (autopayErr) {
    try {
      if (priorFormula) {
        cell.setFormula(priorFormula);
      } else if (priorValue === '' || priorValue === null || typeof priorValue === 'undefined') {
        cell.clearContent();
      } else {
        cell.setValue(priorValue);
      }
      cell.setNumberFormat(priorNumberFormat);
      SpreadsheetApp.flush();

      var restoredFormula = String(cell.getFormula() || '');
      var restoredValue = cell.getValue();
      var restoredFormat = cell.getNumberFormat();
      var valueRestored = priorFormula
        ? restoredFormula === priorFormula
        : (typeof priorValue === 'number'
          ? round2_(toNumber_(restoredValue)) === round2_(priorValue)
          : String(restoredValue == null ? '' : restoredValue) === String(priorValue == null ? '' : priorValue));
      if (!valueRestored || restoredFormat !== priorNumberFormat) {
        throw new Error('Cash Flow AutoPay rollback verification failed.');
      }
    } catch (rollbackErr) {
      throw new Error(
        'AutoPay failed and Cash Flow rollback could not be verified: ' +
        String(rollbackErr && rollbackErr.message || rollbackErr)
      );
    }

    Logger.log(
      'writeVerifiedBillAutopay_: restored Cash Flow after uncommitted AutoPay: ' +
      String(autopayErr && autopayErr.message || autopayErr)
    );
    return false;
  }
}

function parseIsoDateAtLocal_(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/**
 * Recover a date-only Sheets cell in the timezone that owns its displayed day.
 * Date#getFullYear/getMonth/getDate use the runtime timezone and can therefore
 * shift a workbook date to the previous day when workbook and script timezones
 * differ. Formatting first in the workbook timezone preserves the user's date.
 */
function parseSheetDateAtTimeZone_(value, timeZone) {
  if (!(value instanceof Date) || isNaN(value.getTime())) return null;
  const iso = Utilities.formatDate(value, timeZone, 'yyyy-MM-dd');
  return parseIsoDateAtLocal_(iso);
}

/**
 * Parse a date-only Sheets cell without allowing timezone drift.
 *
 * Prefer a canonical yyyy-MM-dd display value because that is the exact date
 * the workbook shows the user. Fall back to a raw Date interpreted in the
 * workbook timezone, then to a raw canonical string for text-backed cells.
 */
function parseDateOnlySheetCell_(rawValue, displayValue, timeZone) {
  const displayed = parseIsoDateAtLocal_(displayValue);
  if (displayed && !isNaN(displayed.getTime())) return displayed;

  const dateValue = parseSheetDateAtTimeZone_(rawValue, timeZone);
  if (dateValue && !isNaN(dateValue.getTime())) return dateValue;

  const rawText = parseIsoDateAtLocal_(rawValue);
  return rawText && !isNaN(rawText.getTime()) ? rawText : null;
}

function compareBillsByDueDate_(a, b) {
  const dateCmp = String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
  if (dateCmp !== 0) return dateCmp;
  return String(a.name || '').localeCompare(String(b.name || ''));
}

function normalizeBillName_(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/['".,]/g, '')
    .replace(/\s+/g, ' ')
    .replace('credit card - sw', 'credit card - southwest')
    .replace('credit card - capone', 'credit card - capital one')
    .replace('kohls', "kohl's")
    .trim();
}

function buildDashboardBillSkipKey_(payee, dueDate) {
  return 'dashboard_bill_skip::' + String(payee || '').trim() + '::' + String(dueDate || '').trim();
}

/**
 * Per-occurrence "handled by manual pay" key for weekly/biweekly bills.
 * Mirrors buildDashboardBillSkipKey_ (payee + occurrence dueDate) so the
 * expanded-recurrence branch of getInputBillsDueRows_ can suppress an
 * occurrence the user paid manually from the Bills Due card, the same way it
 * already honors a per-occurrence Skip. We deliberately key on payee + dueDate
 * (not the shared monthly Cash Flow cell) because several weekly occurrences
 * share one month cell and the cell holds a running sum, so it cannot identify
 * which specific occurrence was paid.
 */
function buildDashboardBillPaidKey_(payee, dueDate) {
  return 'dashboard_bill_paid::' + String(payee || '').trim() + '::' + String(dueDate || '').trim();
}

/**
 * Records a per-occurrence "manually paid" marker for a weekly/biweekly Bills
 * Due occurrence. Called from the Bills Due → Pay client flow after the Quick
 * Add save completes, so the exact occurrence (payee + dueDate) is suppressed
 * on the next Bills Due load and is never autopaid afterward.
 *
 * The dollar movement is already recorded on the Quick Add `quick_pay` row;
 * this is a non-monetary handled marker (Amount renders "—"). appendActivityLog_
 * dedupe on the same key means repeated Pay clicks won't create duplicate rows.
 *
 * Resolves the workbook through getUserSpreadsheet_() (the Central seam),
 * which returns the provisioned user workbook in Central App mode and
 * getActiveSpreadsheet() in bound mode (unchanged bound behavior). A direct
 * getActiveSpreadsheet() returns null in a standalone Central deployment,
 * which silently no-op'd this marker there and left weekly/biweekly paid
 * occurrences un-suppressed; resolving via the seam restores suppression in
 * Central while behaving identically in bound mode (same as skipDashboardBill).
 *
 * @param {{ payee: string, dueDate: string, monthHeader?: string, amount?: number }} payload
 * @returns {{ ok: boolean, message?: string }}
 */
function markDashboardBillOccurrencePaid(payload, optionalSs) {
  payload = payload || {};
  var payee = String(payload.payee || '').trim();
  var dueDate = String(payload.dueDate || '').trim();
  if (!payee || !dueDate) {
    return { ok: false, message: 'Missing payee or due date for paid marker.' };
  }

  // Internal Test Harness seam; normal UI callers omit optionalSs.
  var ss = optionalSs || getUserSpreadsheet_();
  if (!ss) {
    return { ok: false, message: 'No active workbook for paid marker.' };
  }

  var monthHeader = String(payload.monthHeader || '').trim();
  var amount = round2_(Math.abs(toNumber_(payload.amount)));
  var paidDedupeKey = 'bill_paid::' + buildDashboardBillPaidKey_(payee, dueDate);

  var wroteMarker = appendActivityLog_(ss, {
    eventType: 'bill_paid',
    entryDate: dueDate,
    amount: 0,
    direction: 'paid',
    payee: payee,
    category: '',
    accountSource: '',
    cashFlowSheet: '',
    cashFlowMonth: monthHeader,
    dedupeKey: paidDedupeKey,
    details: JSON.stringify({ source: 'bills_due_pay', occurrence: true, dueDate: dueDate, amount: amount })
  });

  // appendActivityLog_ deliberately returns false for both an already-existing
  // dedupe key and a caught write error. Verify the marker after the append so
  // an idempotent repeat remains successful while a silent write failure can
  // never be reported to the browser as "cleared."
  var markerExists = activityLogDedupeKeyExists_(ss, paidDedupeKey);
  if (!markerExists) {
    return {
      ok: false,
      message: 'Payment was recorded, but the bill occurrence marker could not be verified.'
    };
  }

  return {
    ok: true,
    message: wroteMarker ? 'Occurrence marked paid.' : 'Occurrence was already marked paid.',
    dueDate: dueDate,
    dedupeKey: paidDedupeKey
  };
}

function buildDashboardRecurringSkipKey_(payee, year, monthHeader) {
  return 'dashboard_recurring_skip::' + String(payee || '').trim() + '::' + String(year || '') + '::' + String(monthHeader || '').trim();
}

/**
 * Copies the cell formatting (font color, number format, alignment,
 * background, etc.) of the nearest month cell in `row` that already holds
 * a numeric value onto (row, targetCol). Searches left first — for an
 * active bill the prior month is populated and correctly styled — then
 * right. Returns true when a populated sibling was found and its format
 * copied, false otherwise so the caller can apply a sensible default.
 *
 * This is what keeps a skipped bill's freshly-written $0 looking identical
 * to the rest of its row: expense amounts are styled red, so the sibling
 * carries that red over, instead of the blank cell's unstyled black/General
 * default. Income rows copy their own (default-colored) styling the same
 * way. Best-effort and defensive — any read/copy failure returns false.
 */
function copyNearestAmountFormatInRow_(sheet, row, targetCol) {
  try {
    const lastCol = sheet.getLastColumn();
    if (lastCol < 1) return false;

    let firstMonthCol = 1;
    let lastMonthCol = lastCol;
    try {
      const headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
      const layout = detectCashFlowLayout_(headers);
      if (layout && layout.firstMonthCol1 > 0 && layout.lastMonthCol1 >= layout.firstMonthCol1) {
        firstMonthCol = layout.firstMonthCol1;
        lastMonthCol = layout.lastMonthCol1;
      }
    } catch (_layoutErr) { /* fall back to whole-row search */ }

    if (targetCol < firstMonthCol || targetCol > lastMonthCol) return false;

    const rowValues = sheet.getRange(row, firstMonthCol, 1, lastMonthCol - firstMonthCol + 1).getValues()[0];

    let sourceCol = -1;
    for (let c = targetCol - 1; c >= firstMonthCol; c--) {
      const v = rowValues[c - firstMonthCol];
      if (typeof v === 'number' && isFinite(v)) { sourceCol = c; break; }
    }
    if (sourceCol === -1) {
      for (let c = targetCol + 1; c <= lastMonthCol; c++) {
        const v = rowValues[c - firstMonthCol];
        if (typeof v === 'number' && isFinite(v)) { sourceCol = c; break; }
      }
    }
    if (sourceCol === -1) return false;

    sheet.getRange(row, sourceCol).copyTo(
      sheet.getRange(row, targetCol),
      SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
      false
    );
    return true;
  } catch (e) {
    return false;
  }
}

function skipDashboardBill(skipKey) {
  // Central-safe workbook resolution. getUserSpreadsheet_() returns the
  // provisioned user workbook in Central App mode and getActiveSpreadsheet()
  // in bound mode (unchanged bound behavior). A direct getActiveSpreadsheet()
  // here returns null in a standalone Central deployment, which previously
  // propagated down to ss.getSheetByName(...) and threw
  // "Cannot read properties of null (reading 'getSheetByName')" on every
  // Bills Due Skip (debt/regular/weekly/biweekly/monthly).
  const ss = getUserSpreadsheet_();
  if (!ss) {
    throw new Error('Could not resolve workbook for bill skip.');
  }
  const bill = getDashboardBillByKey_(ss, skipKey);
  if (!bill) {
    throw new Error('Could not resolve bill skip target.');
  }
  const info = resolveDashboardBillSkipTarget_(ss, skipKey);

  // Add Bill seeds the matching Cash Flow row on a best-effort basis, so a
  // tracked bill can be visible before that row exists. In that case Skip
  // records only the durable occurrence marker. Keep this fallback gated to a
  // currently active INPUT - Bills payee so a forged key cannot create
  // arbitrary Activity rows. Debt and recurring fallbacks still require their
  // existing Cash Flow target.
  const hasCashFlowTarget = !!(info && info.sheet && info.row && info.col);
  const activeInputBills = getInputBillsPayeeMap_(ss);
  const isActiveInputBill = !!activeInputBills[normalizeBillName_(bill.payee)];
  if (!hasCashFlowTarget && !isActiveInputBill) {
    throw new Error('Could not resolve bill skip target.');
  }

  let isBlank = false;
  if (hasCashFlowTarget) {
    const cell = info.sheet.getRange(info.row, info.col);
    const currentValue = cell.getValue();
    const currentDisplay = String(cell.getDisplayValue() || '').trim();

    isBlank =
      currentValue === '' ||
      currentValue === null ||
      typeof currentValue === 'undefined' ||
      currentDisplay === '';

    // The $0 cell write stays guarded by isBlank: we only stamp a $0 into a
    // genuinely empty month cell so we never clobber a real (manual or
    // accumulated) amount.
    if (isBlank) {
      writeCashFlowSkippedMonthZero_(info.sheet, info.row, info.col);
    }
  }

  // Record the bill_skip event regardless of whether the cell was blank.
  // The expanded (weekly/biweekly) recurrence branch suppresses a skipped
  // occurrence by looking up this exact dedupe key — and for those bills the
  // shared monthly Cash Flow cell is frequently already non-blank, so gating
  // the log write on isBlank meant skipped occurrences were never recorded
  // and kept reappearing. appendActivityLog_'s own dedupe means repeated Skip
  // clicks won't create duplicate rows.
  const monthHdr = bill.monthHeader ||
    (hasCashFlowTarget ? activityLogMonthHeaderFromCell_(info.sheet, info.col) : '');
  const payeeName = bill ? bill.payee : activityLogFallbackPayeeFromSkipKey_(skipKey);
  const skipDedupeKey = 'bill_skip::' + String(skipKey || '').trim();
  appendActivityLog_(ss, {
    eventType: 'bill_skip',
    entryDate: bill ? activityLogEntryDateFromSkipBill_(bill) : '',
    amount: 0,
    direction: 'skip',
    payee: payeeName || '(unknown)',
    category: '',
    accountSource: '',
    cashFlowSheet: hasCashFlowTarget ? info.sheet.getName() : '',
    cashFlowMonth: monthHdr,
    dedupeKey: skipDedupeKey,
    details: JSON.stringify({
      skipKey: skipKey,
      wroteZero: hasCashFlowTarget && isBlank,
      billResolved: true,
      cashFlowTargetResolved: hasCashFlowTarget
    })
  });

  return {
    ok: true,
    message: hasCashFlowTarget && isBlank
      ? 'Bill skipped. No payment was recorded; future occurrences remain scheduled.'
      : 'Bill occurrence skipped. No payment was recorded; future occurrences remain scheduled.'
  };
}

function resolveDashboardBillSkipTarget_(ss, skipKey) {
  const bill = getDashboardBillByKey_(ss, skipKey);
  if (!bill) {
    return null;
  }

  const year = Number(bill.year);
  const monthHeader = bill.monthHeader;
  const payee = bill.payee;

  const sheet = getCashFlowSheet_(ss, year);
  const display = sheet.getDataRange().getDisplayValues();

  if (display.length < 2) {
    return null;
  }

  const headers = display[0];
  const payeeCol = headers.indexOf('Payee');
  const monthCol = headers.indexOf(monthHeader);

  if (payeeCol === -1 || monthCol === -1) {
    throw new Error('Could not find Payee or month column in Cash Flow.');
  }

  // Exact-text match wins. If none is found, fall back to a normalized payee
  // match (same normalization the Bills Due display/filter uses) so a Skip
  // still resolves when the Cash Flow row payee has case/whitespace drift from
  // INPUT - Bills. We do NOT create a row here — if nothing matches even after
  // the normalized pass, the caller keeps its existing "could not resolve"
  // error behavior.
  const normTarget = normalizeBillName_(payee);
  let fallbackRow = -1;

  for (let r = 1; r < display.length; r++) {
    const rowPayee = String(display[r][payeeCol] || '').trim();
    if (rowPayee === payee) {
      return {
        sheet: sheet,
        row: r + 1,
        col: monthCol + 1
      };
    }
    if (fallbackRow === -1 && normTarget && normalizeBillName_(rowPayee) === normTarget) {
      fallbackRow = r + 1;
    }
  }

  if (fallbackRow !== -1) {
    return {
      sheet: sheet,
      row: fallbackRow,
      col: monthCol + 1
    };
  }

  return null;
}

function getDashboardBillByKey_(ss, skipKey) {
  const text = String(skipKey || '').trim();
  if (!text) return null;

  if (text.indexOf('dashboard_bill_skip::') === 0) {
    const parts = text.split('::');
    if (parts.length < 3) return null;

    const payee = String(parts[1] || '').trim();
    const dueDate = String(parts[2] || '').trim();
    if (!payee || !dueDate) return null;

    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
    if (!m) return null;

    const year = Number(m[1]);
    const monthNum = Number(m[2]);
    if (!year || !monthNum) return null;

    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const monthHeader = monthNames[monthNum - 1] + '-' + String(year).slice(-2);

    return {
      payee: payee,
      dueDate: dueDate,
      year: year,
      monthHeader: monthHeader
    };
  }

  if (text.indexOf('dashboard_recurring_skip::') === 0) {
    const parts = text.split('::');
    if (parts.length < 4) return null;

    return {
      payee: String(parts[1] || '').trim(),
      year: Number(parts[2] || 0),
      monthHeader: String(parts[3] || '').trim()
    };
  }

  return null;
}
