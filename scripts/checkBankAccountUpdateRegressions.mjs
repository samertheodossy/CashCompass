import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const bankSource = read('bank_accounts.js');
const dashboardSource = read('dashboard_data.js');
const body = read('Dashboard_Body.html');
const help = read('Dashboard_Help.html');
const client = read('Dashboard_Script_AssetsBankInvestments.html');
const sidebar = read('PlannerDashboard.html');
const legacySidebar = read('BankAccountsUI.html');

const bankUpdate = body.slice(body.indexOf('id="bank_mode_update_wrap"'), body.indexOf('id="bank_mode_add_wrap"'));
assert.match(bankUpdate, /Monthly balance/);
assert.doesNotMatch(bankUpdate, />Value</);
assert.match(bankUpdate, /id="bank_updateAvailableNow"/);
assert.doesNotMatch(bankUpdate, /id="bank_updateAvailableNow"\s+checked/);
assert.match(bankUpdate, /id="bank_updateMinBuffer"/);
assert.doesNotMatch(bankUpdate, /id="bank_updateMinBuffer"\s+checked/);
assert.match(bankUpdate, /This changes the amount Planning may use/);
assert.match(bankUpdate, /A blank balance is not saved as \$0/);
assert.match(help, /The box starts unchecked/);
assert.match(help, /A blank monthly balance is not saved as \$0/);
assert.match(sidebar, /Monthly balance/);
assert.doesNotMatch(sidebar, /id="bank_updateAvailableNow"\s+checked/);
assert.match(sidebar, /This changes the amount Planning may use/);
assert.match(legacySidebar, /Monthly balance/);
assert.doesNotMatch(legacySidebar, /id="updateAvailableNow"\s+checked/);
assert.match(client, /function saveBank\(\)[\s\S]*Enter a monthly balance, including \$0\.00 if the account is actually at zero/);
assert.match(client, /function saveBank\(\)[\s\S]*updateAvailableNow:\s*document\.getElementById\('bank_updateAvailableNow'\)\.checked/);
assert.match(sidebar, /function saveBank\(\)[\s\S]*Enter a monthly balance, including \$0\.00 if the account is actually at zero/);
assert.match(bankSource, /function resolveBankMonthlyBalance_/);
assert.match(bankSource, /Enter a monthly balance, including 0\.00 if the account is actually at zero/);
assert.doesNotMatch(
  bankSource,
  /function updateBankAccountValueByDate_\(payload, trustedProvenance\)[\s\S]*?const currentValue = toNumber_\(payload\.currentValue\)/
);
assert.match(
  bankSource,
  /function updateBankAccountValueByDate_\(payload, trustedProvenance\)[\s\S]*?const updateAvailableNow = !!payload\.updateAvailableNow/
);
assert.match(bankSource, /function getAccountsRowData_\(accountName, optionalSs\)/);
assert.match(bankSource, /SYS_ACCOUNTS_BALANCE_AS_OF_HEADER_ = 'Balance As Of'/);
assert.match(bankSource, /SYS_ACCOUNTS_BALANCE_AS_OF_INITIAL_ISO_ = '2026-11-05'/);
assert.match(bankSource, /function ensureAccountsBalanceAsOfColumn_/);
assert.match(bankSource, /function stampSysAccountBalanceAsOf_/);
assert.match(
  bankSource.slice(
    bankSource.indexOf('function syncAllAccountsFromLatestCurrentYear_'),
    bankSource.indexOf('function getLatestBankAccountValuesForYear_')
  ),
  /stampSysAccountBalanceAsOf_/,
  'a SYS Current Balance write from sync must stamp that same account’s Balance As Of'
);
assert.match(bankSource, /function applySuppliedNovember5BalanceAsOfSnapshot_/);
assert.match(bankSource, /function runSuppliedNovember5BalanceAsOfSnapshot\(/);
assert.match(bankSource, /function inspectSysAccountsBalanceAsOf\(/);
assert.match(
  bankSource.slice(
    bankSource.indexOf('function runSuppliedNovember5BalanceAsOfSnapshot('),
    bankSource.indexOf('function inspectSysAccountsBalanceAsOf(')
  ),
  /assertAdmin_/
);
assert.match(
  bankSource.slice(
    bankSource.indexOf('function getBankAccountUiData()'),
    bankSource.indexOf('function getInactiveBankAccountsSet_()')
  ),
  /ensureAccountsBalanceAsOfColumn_/
);
assert.doesNotMatch(
  bankSource.slice(
    bankSource.indexOf('function getBankAccountUiData()'),
    bankSource.indexOf('function getInactiveBankAccountsSet_()')
  ),
  /applySuppliedNovember5BalanceAsOfSnapshot_|runSuppliedNovember5BalanceAsOfSnapshot|inspectSysAccountsBalanceAsOf/
);
assert.match(
  bankSource.slice(
    bankSource.indexOf('function ensureAccountsBalanceAsOfColumn_'),
    bankSource.indexOf('function stampSysAccountBalanceAsOf_')
  ),
  /SYS_ACCOUNTS_BALANCE_AS_OF_INITIAL_ISO_/
);
assert.match(
  dashboardSource.slice(
    dashboardSource.indexOf('function runDashboardPostRenderMaintenance()'),
    dashboardSource.indexOf('var DASHBOARD_OVERVIEW_CONTINUATION_CACHE_PREFIX_')
  ),
  /ensureAccountsBalanceAsOfColumn_/
);
assert.match(body, /id="bank_edit_balance_as_of"/);
assert.match(bankSource, /getAccountsRowData_\(name, ss\)/);
assert.match(bankSource, /function getMonthColumnFromBankDisplay_/);
assert.doesNotMatch(
  bankSource.slice(
    bankSource.indexOf('function getAccountsRowData_'),
    bankSource.indexOf('function updateAccountsSheetFields_')
  ),
  /getDataRange\(\)[\s\S]*getDataRange\(\)/,
  'SYS - Accounts details must not re-read the sheet for values, display, and headers'
);
assert.match(client, /bankUpdateDetailsFailed_/);
assert.match(client, /Couldn’t load this account’s details/);
assert.match(client, /applyFocusDate_\('bank_date', pendingFocus\)/);
assert.match(client, /function loadBankSection\(\)[\s\S]*if \(dateEl && !dateEl\.value\)/);
assert.doesNotMatch(
  client.slice(client.indexOf('function loadBankData('), client.indexOf('\nfunction createBankAccount(')),
  /getElementById\('bank_date'\)\.value\s*=(?!=)/
);

const bankAdd = body.slice(body.indexOf('id="bank_mode_add_wrap"'), body.indexOf('id="bank_mode_manage_wrap"'));
const sidebarAdd = sidebar.slice(sidebar.indexOf('id="bank_mode_add_wrap"'), sidebar.indexOf('id="bank_status"'));
assert.match(bankAdd, /id="bank_add_balance_unknown"/);
assert.match(bankAdd, /Opening balance is unknown \/ not available yet/);
assert.match(bankAdd, /This changes the amount Planning may use/);
assert.match(bankAdd, /This changes the protected minimum/);
assert.doesNotMatch(bankAdd, /enter\s+(?:<code>)?0(?:<\/code>)?\s+if unknown/i);
assert.doesNotMatch(bankAdd, /id="bank_add_opening_value"[^>]*value="0\.00"/);
assert.doesNotMatch(bankAdd, /id="bank_add_set_available"\s+checked/);
assert.doesNotMatch(bankAdd, /id="bank_add_set_min_buffer"\s+checked/);
assert.match(sidebarAdd, /id="bank_add_balance_unknown"/);
assert.match(sidebarAdd, /Opening balance is unknown \/ not available yet/);
assert.doesNotMatch(sidebarAdd, /id="bank_add_set_available"\s+checked/);
assert.doesNotMatch(sidebarAdd, /id="bank_add_set_min_buffer"\s+checked/);
assert.match(help, /Opening balance is unknown \/ not available yet/);
assert.match(help, /A blank opening balance is not saved as \$0/);
assert.match(help, /records 2026-11-05 for existing named accounts/);
assert.match(client, /function createBankAccount\(\)[\s\S]*?openingBalanceUnknown\s*=\s*true/);
assert.doesNotMatch(client, /Enter 0 if unknown/);
assert.match(sidebar, /function createBankAccount\(\)[\s\S]*?openingBalanceUnknown\s*=\s*true/);
assert.match(bankSource, /function resolveBankOpeningBalance_/);
assert.match(bankSource, /confirm the opening balance is unknown/);
assert.match(read('bank_import.js'), /openingBalanceUnknown:\s*true/);

class FakeRange {
  constructor(sheet, row, col, numRows = 1, numCols = 1) {
    this.sheet = sheet;
    this.row = row;
    this.col = col;
    this.numRows = numRows;
    this.numCols = numCols;
  }
  getValue() { return this.sheet.valueAt(this.row, this.col); }
  getDisplayValue() { return String(this.getValue() ?? ''); }
  getFormula() { return this.sheet.formulaAt(this.row, this.col); }
  setValue(value) { this.sheet.setValueAt(this.row, this.col, value); return this; }
  setFormula(formula) { this.sheet.setFormulaAt(this.row, this.col, formula); return this; }
  setNumberFormat() { return this; }
  getNumberFormat() { return '$#,##0.00'; }
  clearContent() {
    for (let r = 0; r < this.numRows; r++) {
      for (let c = 0; c < this.numCols; c++) {
        this.sheet.setValueAt(this.row + r, this.col + c, '');
        this.sheet.setFormulaAt(this.row + r, this.col + c, '');
      }
    }
    return this;
  }
  getValues() {
    return Array.from({ length: this.numRows }, (_, r) =>
      Array.from({ length: this.numCols }, (_, c) => this.sheet.valueAt(this.row + r, this.col + c)));
  }
  getDisplayValues() {
    return this.getValues().map((row) => row.map((value) => String(value ?? '')));
  }
  setValues(values) {
    values.forEach((row, r) => row.forEach((value, c) => {
      this.sheet.setValueAt(this.row + r, this.col + c, value);
    }));
    return this;
  }
  copyTo() { return this; }
  setBackground() { return this; }
  setFontWeight() { return this; }
  setFontColor() { return this; }
  setFontSize() { return this; }
  setVerticalAlignment() { return this; }
  setHorizontalAlignment() { return this; }
}

class FakeSheet {
  constructor(name, rows) {
    this.name = name;
    this.width = Math.max(1, ...rows.map((row) => row.length));
    this.rows = rows.map((row) => this.pad(row));
    this.formulas = this.rows.map((row) => row.map(() => ''));
  }
  pad(row) {
    const copy = row.slice();
    while (copy.length < this.width) copy.push('');
    return copy;
  }
  getName() { return this.name; }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return this.width; }
  valueAt(row, col) { return this.rows[row - 1]?.[col - 1] ?? ''; }
  formulaAt(row, col) { return this.formulas[row - 1]?.[col - 1] ?? ''; }
  setValueAt(row, col, value) {
    if (col > this.width) {
      this.width = col;
      this.rows.forEach((rowValues) => {
        while (rowValues.length < this.width) rowValues.push('');
      });
      this.formulas.forEach((rowValues) => {
        while (rowValues.length < this.width) rowValues.push('');
      });
    }
    while (this.rows.length < row) {
      this.rows.push(Array.from({ length: this.width }, () => ''));
      this.formulas.push(Array.from({ length: this.width }, () => ''));
    }
    this.rows[row - 1][col - 1] = value;
  }
  setFormulaAt(row, col, formula) {
    this.setValueAt(row, col, this.valueAt(row, col));
    this.formulas[row - 1][col - 1] = formula;
  }
  getRange(row, col, numRows, numCols) {
    return new FakeRange(this, row, col, numRows || 1, numCols || 1);
  }
  getDataRange() {
    return this.getRange(1, 1, Math.max(1, this.getLastRow()), this.getLastColumn());
  }
  insertRowAfter(row) {
    const blank = Array.from({ length: this.width }, () => '');
    this.rows.splice(row, 0, blank.slice());
    this.formulas.splice(row, 0, blank.slice());
  }
  insertRowBefore(row) {
    const blank = Array.from({ length: this.width }, () => '');
    this.rows.splice(row - 1, 0, blank.slice());
    this.formulas.splice(row - 1, 0, blank.slice());
  }
  deleteRow(row) {
    this.rows.splice(row - 1, 1);
    this.formulas.splice(row - 1, 1);
  }
  appendRow(values) {
    this.rows.push(this.pad(values));
    this.formulas.push(Array.from({ length: this.width }, () => ''));
  }
  setRowHeight() {}
  getRowHeight() { return 26; }
  setFrozenRows() {}
  setFrozenColumns() {}
}

const now = new Date();
const year = now.getFullYear();
const monthIndex = now.getMonth();
const earlierMonthIndex = monthIndex === 0 ? null : 0;
const isoDate = year + '-' + String(monthIndex + 1).padStart(2, '0') + '-15';
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  .map((name) => name + '-' + String(year).slice(-2));
const priorMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  .map((name) => name + '-' + String(year - 1).slice(-2));

function historyRow(name, valuesByMonth) {
  const row = [name].concat(Array.from({ length: 12 }, () => '')).concat(['', 'Yes']);
  Object.keys(valuesByMonth).forEach((index) => {
    row[1 + Number(index)] = valuesByMonth[index];
  });
  return row;
}

const checkingValues = { [monthIndex]: 2000 };
if (earlierMonthIndex !== null) checkingValues[earlierMonthIndex] = 1800;
const existingChecking = historyRow('Checking', checkingValues);
const existingSavings = historyRow('Savings', { [monthIndex]: 8000 });
const bankAccounts = new FakeSheet('INPUT - Bank Accounts', [
  ['Year', String(year - 1)],
  ['Account Name'].concat(priorMonths).concat(['Total', 'Active']),
  historyRow('Old Checking', { 0: 900 }),
  ['Total Accounts'],
  ['Year', String(year)],
  ['Account Name'].concat(months).concat(['Total', 'Active']),
  existingChecking,
  existingSavings,
  ['Total Accounts']
]);
const accounts = new FakeSheet('SYS - Accounts', [
  ['Account Name', 'Current Balance', 'Available Now', 'Min Buffer', 'Type', 'Use Policy', 'Priority', 'Active', 'Balance As Of'],
  ['Checking', 2000, 1500, 400, 'Checking', 'USE_FOR_BILLS', 1, 'Yes', '2026-11-05'],
  ['Savings', 8000, 8000, 1000, 'Savings', 'DO_NOT_TOUCH', 9, 'Yes', '2026-11-05']
]);
const sheets = {
  'INPUT - Bank Accounts': bankAccounts,
  'SYS - Accounts': accounts
};
const ss = {
  getSheetByName(name) { return sheets[name] || null; }
};

function rowByName(sheet, name) {
  return sheet.rows.find((row) => String(row[0] || '').trim() === name) || null;
}
function snapshotRows(names) {
  return names.map((name) => JSON.stringify(rowByName(bankAccounts, name)));
}
function accountRow(name) {
  return rowByName(accounts, name);
}

const preservedNames = ['Old Checking', 'Savings'];
const preservedBefore = snapshotRows(preservedNames);
const savingsAssetBefore = JSON.stringify(accountRow('Savings'));
const checkingAssetBefore = JSON.stringify(accountRow('Checking'));
const activity = [];
const monthCol = 1 + monthIndex;
const earlierMonthCol = earlierMonthIndex === null ? null : 1 + earlierMonthIndex;

const context = {
  console,
  SpreadsheetApp: { flush() {}, CopyPasteType: { PASTE_FORMAT: 'PASTE_FORMAT' } },
  LockService: { getUserLock() { return null; } },
  Logger: { log() {} },
  Session: { getScriptTimeZone() { return 'America/Los_Angeles'; } },
  Utilities: {
    formatDate(date, _tz, fmt) {
      const d = date instanceof Date ? date : new Date(date);
      const mmm = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
      const yy = String(d.getFullYear()).slice(-2);
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      if (fmt === 'MMM-yy') return mmm + '-' + yy;
      if (fmt === 'yy-MMM') return yy + '-' + mmm;
      if (fmt === 'MMM yy') return mmm + ' ' + yy;
      if (fmt === 'yy MMM') return yy + ' ' + mmm;
      if (fmt === 'yyyy-MM-dd') return d.getFullYear() + '-' + month + '-' + day;
      if (fmt === 'MMM-yyyy') return mmm + '-' + d.getFullYear();
      return String(d);
    }
  },
  parseIsoDateLocal_(isoText) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoText || '').trim());
    if (!match) throw new Error('Invalid ISO date: ' + isoText);
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
};
vm.createContext(context);
vm.runInContext(read('planner_helpers.js'), context, { filename: 'planner_helpers.js' });
vm.runInContext(bankSource, context, { filename: 'bank_accounts.js' });

context.getUserSpreadsheet_ = () => ss;
context.getSheet_ = (spreadsheet, key) => {
  const names = { BANK_ACCOUNTS: 'INPUT - Bank Accounts', ACCOUNTS: 'SYS - Accounts' };
  const sheet = spreadsheet.getSheetByName(names[key] || key);
  if (!sheet) throw new Error('Missing sheet: ' + key);
  return sheet;
};
context.ensureSysAccountsSheet_ = () => accounts;
context.fitContentColumnsToContents_ = () => {};
context.touchDashboardSourceUpdated_ = () => {};
context.startPerformanceTrace_ = () => null;
context.markPerformanceTrace_ = () => {};
context.finishPerformanceTrace_ = () => null;
context.appendActivityLog_ = (_ss, payload) => {
  activity.push(payload);
  return true;
};

const blankBeforeHistory = JSON.stringify(rowByName(bankAccounts, 'Checking'));
assert.throws(() => context.updateBankAccountValueByDate({
  accountName: 'Checking',
  balanceDate: isoDate
}), /actually at zero/);
assert.throws(() => context.updateBankAccountValueByDate({
  accountName: 'Checking',
  balanceDate: isoDate,
  currentValue: ''
}), /actually at zero/);
assert.equal(JSON.stringify(rowByName(bankAccounts, 'Checking')), blankBeforeHistory,
  'a blank monthly balance must not invent $0 or rewrite history');
assert.equal(JSON.stringify(accountRow('Checking')), checkingAssetBefore,
  'a blank monthly balance must not rewrite SYS Available Now or Min Buffer');

context.updateBankAccountValueByDate({
  accountName: 'Checking',
  balanceDate: isoDate,
  currentValue: 2200,
  updateAvailableNow: false,
  updateMinBuffer: false
});
assert.equal(rowByName(bankAccounts, 'Checking')[monthCol], 2200);
if (earlierMonthCol !== null) {
  assert.equal(rowByName(bankAccounts, 'Checking')[earlierMonthCol], 1800,
    'a selected-month save must not rewrite other months');
}
assert.equal(accountRow('Checking')[1], 2200, 'SYS Current Balance follows the latest current-year month');
assert.equal(accountRow('Checking')[2], 1500,
  'a balance-only update must leave Available Now unchanged');
assert.equal(accountRow('Checking')[3], 400,
  'a balance-only update must leave Min Buffer unchanged');
assert.equal(accountRow('Checking')[4], 'Checking');
assert.equal(accountRow('Checking')[5], 'USE_FOR_BILLS');
assert.equal(accountRow('Checking')[6], 1);
assert.equal(accountRow('Checking')[8], isoDate,
  'a Checking save must stamp only Checking’s Balance As Of');
assert.equal(accountRow('Savings')[8], '2026-11-05',
  'a Checking save must not change another account’s Balance As Of');
assert.deepEqual(snapshotRows(['Old Checking']), [preservedBefore[0]],
  'a current-month save must preserve prior-year history');
assert.equal(JSON.stringify(accountRow('Savings')), savingsAssetBefore,
  'a Checking save must not rewrite another account\'s SYS settings');
assert.equal(JSON.stringify(rowByName(bankAccounts, 'Savings')), preservedBefore[1],
  'a Checking save must not rewrite another account\'s monthly history');

context.updateBankAccountValueByDate({
  accountName: 'Checking',
  balanceDate: isoDate,
  currentValue: 2200,
  updateAvailableNow: true,
  updateMinBuffer: false
});
assert.equal(rowByName(bankAccounts, 'Checking')[monthCol], 2200);
assert.equal(accountRow('Checking')[2], 2200,
  'an explicit Available Now opt-in copies the monthly balance into Available Now');
assert.equal(accountRow('Checking')[3], 400,
  'an Available Now opt-in must not change Min Buffer');
assert.equal(accountRow('Checking')[5], 'USE_FOR_BILLS');
assert.equal(accountRow('Checking')[6], 1);

context.updateBankAccountValueByDate({
  accountName: 'Checking',
  balanceDate: isoDate,
  currentValue: 2300,
  updateAvailableNow: true,
  updateMinBuffer: false
});
assert.equal(rowByName(bankAccounts, 'Checking')[monthCol], 2300);
assert.equal(accountRow('Checking')[2], 2300);
assert.equal(accountRow('Checking')[3], 400);
if (earlierMonthCol !== null) {
  assert.equal(rowByName(bankAccounts, 'Checking')[earlierMonthCol], 1800);
}

context.updateBankAccountValueByDate({
  accountName: 'Savings',
  balanceDate: isoDate,
  currentValue: 8000,
  updateAvailableNow: false,
  updateMinBuffer: true
});
assert.equal(rowByName(bankAccounts, 'Savings')[monthCol], 8000);
assert.equal(accountRow('Savings')[2], 8000,
  'Min Buffer opt-in must not change Available Now');
assert.equal(accountRow('Savings')[3], 8000);
assert.equal(accountRow('Savings')[5], 'DO_NOT_TOUCH');
assert.equal(accountRow('Savings')[6], 9);

context.updateBankAccountValueByDate({
  accountName: 'Savings',
  balanceDate: isoDate,
  currentValue: 0,
  updateAvailableNow: false,
  updateMinBuffer: false
});
assert.equal(rowByName(bankAccounts, 'Savings')[monthCol], 0,
  'explicit $0 is a valid monthly balance');
assert.equal(accountRow('Savings')[1], 0);
assert.equal(accountRow('Savings')[2], 8000,
  'an explicit $0 balance must not overwrite Available Now');
assert.equal(accountRow('Savings')[3], 8000,
  'an explicit $0 balance must not overwrite Min Buffer');

const latest = context.getLatestBankAccountValuesForYear_(bankAccounts, year);
assert.equal(latest.Checking, 2300);
assert.equal(latest.Savings, 0);

assert.deepEqual(snapshotRows(['Old Checking']), [preservedBefore[0]],
  'updates must preserve existing prior-year house history analog: bank history');
assert.equal(rowByName(bankAccounts, 'Checking')[monthCol], 2300);

context.ensureOnboardingBankAccountsSheetFromDashboard = () => {};
context.writeActiveCellWithRowFormat_ = (sheet, row, col, value) => {
  sheet.getRange(row, col).setValue(value == null ? '' : value);
};

function monthCells(name) {
  const row = rowByName(bankAccounts, name);
  assert.ok(row, name + ' history row must exist');
  return row.slice(1, 13);
}
function assertOnlyMonth(name, index, value) {
  monthCells(name).forEach((cell, i) => {
    assert.equal(cell, i === index ? value : '', name + ' must write only the selected month');
  });
}
const historyBeforeAdd = snapshotRows(['Old Checking', 'Checking', 'Savings']);
const checkingBeforeAdd = JSON.stringify(accountRow('Checking'));
const savingsBeforeAdd = JSON.stringify(accountRow('Savings'));

assert.throws(() => context.addBankAccountFromDashboard({
  accountName: 'Rejected Blank',
  type: 'Checking',
  usePolicy: 'USE_FOR_BILLS',
  openingBalance: '   '
}), /confirm the opening balance is unknown/);
assert.throws(() => context.addBankAccountFromDashboard({
  accountName: 'Rejected Both',
  type: 'Checking',
  usePolicy: 'USE_FOR_BILLS',
  openingBalanceUnknown: true,
  openingBalance: 0,
  setAvailableFromOpening: true,
  setMinBufferFromOpening: true
}), /Clear the opening balance/);
assert.equal(rowByName(bankAccounts, 'Rejected Blank'), null);
assert.equal(rowByName(accounts, 'Rejected Both'), null);
assert.deepEqual(snapshotRows(['Old Checking', 'Checking', 'Savings']), historyBeforeAdd,
  'a rejected Add new must not rewrite existing history');

context.addBankAccountFromDashboard({
  accountName: 'Zero Cash',
  type: 'Checking',
  usePolicy: 'USE_FOR_BILLS',
  openingBalance: 0
});
assertOnlyMonth('Zero Cash', monthIndex, 0);
assert.equal(accountRow('Zero Cash')[1], 0, 'explicit $0 is current-month SYS evidence');
assert.equal(accountRow('Zero Cash')[2], '', 'Available Now stays unset by default');
assert.equal(accountRow('Zero Cash')[3], '', 'Min Buffer stays unset by default');

context.addBankAccountFromDashboard({
  accountName: 'Unknown Cash',
  type: 'Savings',
  usePolicy: 'DO_NOT_TOUCH',
  openingBalanceUnknown: true,
  setAvailableFromOpening: true,
  setMinBufferFromOpening: true
});
monthCells('Unknown Cash').forEach((cell) => {
  assert.equal(cell, '', 'unknown opening balance must not write a month, including $0');
});
assert.equal(accountRow('Unknown Cash')[1], '', 'unknown opening balance must not write SYS current balance');
assert.equal(accountRow('Unknown Cash')[2], '', 'unknown opening balance must not write Available Now');
assert.equal(accountRow('Unknown Cash')[3], '', 'unknown opening balance must not write Min Buffer');

context.addBankAccountFromDashboard({
  accountName: 'Available Opt In',
  type: 'Checking',
  usePolicy: 'USE_FOR_BILLS',
  openingBalance: 400,
  openingBalanceDate: isoDate,
  setAvailableFromOpening: true,
  setMinBufferFromOpening: false
});
assertOnlyMonth('Available Opt In', monthIndex, 400);
assert.equal(accountRow('Available Opt In')[1], 400);
assert.equal(accountRow('Available Opt In')[2], 400, 'Available Now is written only when opted in');
assert.equal(accountRow('Available Opt In')[3], '', 'Available Now opt-in must not set Min Buffer');

context.addBankAccountFromDashboard({
  accountName: 'Buffer Opt In',
  type: 'Savings',
  usePolicy: 'DO_NOT_TOUCH',
  openingBalance: 125,
  openingBalanceDate: isoDate,
  setAvailableFromOpening: false,
  setMinBufferFromOpening: true
});
assertOnlyMonth('Buffer Opt In', monthIndex, 125);
assert.equal(accountRow('Buffer Opt In')[1], 125);
assert.equal(accountRow('Buffer Opt In')[2], '', 'Min Buffer opt-in must not set Available Now');
assert.equal(accountRow('Buffer Opt In')[3], 125);

if (earlierMonthIndex !== null) {
  const earlierDate = year + '-01-10';
  context.addBankAccountFromDashboard({
    accountName: 'Earlier Month',
    type: 'Checking',
    usePolicy: 'USE_FOR_BILLS',
    openingBalance: 55,
    openingBalanceDate: earlierDate
  });
  assertOnlyMonth('Earlier Month', earlierMonthIndex, 55);
  assert.equal(accountRow('Earlier Month')[1], 55, 'SYS current balance follows the selected opening month');
  assert.equal(accountRow('Earlier Month')[2], '');
  assert.equal(accountRow('Earlier Month')[3], '');
}

assert.deepEqual(snapshotRows(['Old Checking', 'Checking', 'Savings']), historyBeforeAdd,
  'Add new must preserve existing account history');
assert.equal(JSON.stringify(accountRow('Checking')), checkingBeforeAdd);
assert.equal(JSON.stringify(accountRow('Savings')), savingsBeforeAdd);

let bankDataRangeCalls = 0;
let accountsDataRangeCalls = 0;
let bankCellGetValueCalls = 0;
const origBankDataRange = bankAccounts.getDataRange.bind(bankAccounts);
bankAccounts.getDataRange = function() {
  bankDataRangeCalls += 1;
  return origBankDataRange();
};
const origAccountsDataRange = accounts.getDataRange.bind(accounts);
accounts.getDataRange = function() {
  accountsDataRangeCalls += 1;
  return origAccountsDataRange();
};
const origBankGetRange = bankAccounts.getRange.bind(bankAccounts);
bankAccounts.getRange = function(row, col, numRows, numCols) {
  const range = origBankGetRange(row, col, numRows, numCols);
  const origGetValue = range.getValue.bind(range);
  range.getValue = function() {
    bankCellGetValueCalls += 1;
    return origGetValue();
  };
  return range;
};

const details = context.getBankAccountValueForDate('Checking', isoDate);
assert.equal(details.accountName, 'Checking');
assert.equal(details.selectedMonthValue, 2300);
assert.equal(details.currentBalance, 2300);
assert.equal(details.availableNow, 2300);
assert.equal(details.minBuffer, 400);
assert.equal(details.type, 'Checking');
assert.equal(details.usePolicy, 'USE_FOR_BILLS');
assert.equal(details.selectedMonth, context.Utilities.formatDate(
  context.parseIsoDateLocal_(isoDate),
  'America/Los_Angeles',
  'MMM-yy'
));
assert.equal(bankDataRangeCalls, 1,
  'BANK_ACCOUNTS must be read once per account/date RPC');
assert.equal(accountsDataRangeCalls, 1,
  'SYS - Accounts must be read once per account/date RPC');
assert.equal(bankCellGetValueCalls, 0,
  'month amounts must come from the batched values snapshot');

const legacyAccounts = new FakeSheet('SYS - Accounts', [
  ['Account Name', 'Current Balance', 'Available Now', 'Min Buffer', 'Type', 'Use Policy', 'Priority', 'Active'],
  ['Checking', 2000, 1500, 400, 'Checking', 'USE_FOR_BILLS', 1, 'Yes'],
  ['Savings', 8000, 8000, 1000, 'Savings', 'DO_NOT_TOUCH', 9, 'Yes'],
  ['', '', '', '', '', '', '', '']
]);
context.ensureAccountsBalanceAsOfColumn_(legacyAccounts);
assert.equal(legacyAccounts.rows[0][8], 'Balance As Of');
assert.equal(legacyAccounts.rows[1][1], 2000, 'adding Balance As Of must not change balances');
assert.equal(legacyAccounts.rows[2][1], 8000, 'adding Balance As Of must not change balances');
assert.equal(legacyAccounts.rows[1][8], '2026-11-05',
  'first add must record 2026-11-05 on named account rows');
assert.equal(legacyAccounts.rows[2][8], '2026-11-05',
  'first add must record 2026-11-05 on named account rows');
assert.equal(legacyAccounts.rows[3][8], '',
  'first add must leave nameless rows without a Balance As Of date');
legacyAccounts.rows[1][8] = '2026-11-20';
context.ensureAccountsBalanceAsOfColumn_(legacyAccounts);
assert.equal(legacyAccounts.rows[1][8], '2026-11-20',
  'a later load must not replace an existing Balance As Of date');
assert.equal(legacyAccounts.rows[2][8], '2026-11-05',
  'a later load must retain the initial date until that account is updated');

const suppliedAccounts = new FakeSheet('SYS - Accounts', [
  ['Account Name', 'Current Balance', 'Available Now', 'Min Buffer', 'Type', 'Use Policy', 'Priority', 'Active'],
  ['Checking - 1198', 2100, 2100, 400, 'Checking', 'USE_FOR_BILLS', 1, 'Yes'],
  ['Savings - 2167', 8000, 8000, 1000, 'Savings', 'DO_NOT_TOUCH', 9, 'Yes'],
  ['Random Extra Account', 50, 50, 0, 'Checking', 'USE_FOR_BILLS', 9, 'Yes'],
  ['Checking', 99, 99, 0, 'Checking', 'USE_FOR_BILLS', 9, 'Yes']
]);
const suppliedSs = {
  getSheetByName(name) { return name === 'SYS - Accounts' ? suppliedAccounts : null; }
};
const migration = context.applySuppliedNovember5BalanceAsOfSnapshot_(suppliedSs);
assert.equal(migration.ok, true);
assert.equal(migration.headerAfter, 'Active');
assert.equal(migration.unchangedBalances, true);
assert.equal(suppliedAccounts.rows[1][1], 2100, 'migration must not change balances');
assert.equal(suppliedAccounts.rows[2][1], 8000, 'migration must not change balances');
assert.equal(suppliedAccounts.rows[3][1], 50, 'migration must not change balances');
assert.equal(suppliedAccounts.rows[1][8], '2026-11-05');
assert.equal(suppliedAccounts.rows[2][8], '2026-11-05');
assert.equal(suppliedAccounts.rows[3][8], '2026-11-05',
  'first column add records 2026-11-05 on every named account');
assert.equal(suppliedAccounts.rows[4][8], '2026-11-05',
  'first column add records 2026-11-05 on every named account');
suppliedAccounts.rows[1][8] = '2026-10-01';
const secondPass = context.applySuppliedNovember5BalanceAsOfSnapshot_(suppliedSs);
assert.equal(suppliedAccounts.rows[1][8], '2026-10-01',
  'migration must not overwrite an existing Balance As Of date');
assert.ok(secondPass.skipped.includes('Checking - 1198'));

const existingColumnAccounts = new FakeSheet('SYS - Accounts', [
  ['Account Name', 'Current Balance', 'Available Now', 'Min Buffer', 'Type', 'Use Policy', 'Priority', 'Active', 'Balance As Of'],
  ['Checking - 1198', 2100, 2100, 400, 'Checking', 'USE_FOR_BILLS', 1, 'Yes', ''],
  ['Random Extra Account', 50, 50, 0, 'Checking', 'USE_FOR_BILLS', 9, 'Yes', '']
]);
const existingColumnSs = {
  getSheetByName(name) { return name === 'SYS - Accounts' ? existingColumnAccounts : null; }
};
const allowListOnly = context.applySuppliedNovember5BalanceAsOfSnapshot_(existingColumnSs);
assert.equal(existingColumnAccounts.rows[1][8], '2026-11-05');
assert.equal(existingColumnAccounts.rows[2][8], '',
  'once the column exists, the owner migration must not backfill non-snapshot rows');
assert.ok(allowListOnly.updated.includes('Checking - 1198'));
assert.ok(!allowListOnly.updated.includes('Random Extra Account'));

console.log('bank account update regressions passed');
