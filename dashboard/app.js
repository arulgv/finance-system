const statusText = document.getElementById('statusText');
const kpiCards = document.getElementById('kpiCards');
const monthTableBody = document.querySelector('#monthTable tbody');
const bars = document.getElementById('bars');
const refreshBtn = document.getElementById('refreshBtn');
const csvFileInput = document.getElementById('csvFileInput');
const quickExpenseForm = document.getElementById('quickExpenseForm');
const expenseDate = document.getElementById('expenseDate');
const expenseCity = document.getElementById('expenseCity');
const expenseCategory = document.getElementById('expenseCategory');
const expenseAmount = document.getElementById('expenseAmount');
const expensePaymentMode = document.getElementById('expensePaymentMode');
const expenseNeedType = document.getElementById('expenseNeedType');
const expenseNote = document.getElementById('expenseNote');
const todaySpend = document.getElementById('todaySpend');
const monthSpend = document.getElementById('monthSpend');
const recentExpenseTableBody = document.querySelector('#recentExpenseTable tbody');
const downloadExpensesBtn = document.getElementById('downloadExpensesBtn');
const expenseCsvInput = document.getElementById('expenseCsvInput');
const presetRange = document.getElementById('presetRange');
const filterFromDate = document.getElementById('filterFromDate');
const filterToDate = document.getElementById('filterToDate');
const filterCategory = document.getElementById('filterCategory');
const filterCity = document.getElementById('filterCity');
const applyFiltersBtn = document.getElementById('applyFiltersBtn');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const insightTotal = document.getElementById('insightTotal');
const insightAvgDay = document.getElementById('insightAvgDay');
const insightTopCategory = document.getElementById('insightTopCategory');
const insightTopCity = document.getElementById('insightTopCity');
const categoryBreakdownBody = document.querySelector('#categoryBreakdownTable tbody');
const dailyTrendBars = document.getElementById('dailyTrendBars');
const budgetCategory = document.getElementById('budgetCategory');
const budgetAmount = document.getElementById('budgetAmount');
const saveBudgetBtn = document.getElementById('saveBudgetBtn');
const budgetCards = document.getElementById('budgetCards');

const expenseStorageKey = 'arul_expense_entries_v1';
const budgetStorageKey = 'arul_category_budgets_v1';
const defaultCategories = ['Grocery', 'Travel', 'Food', 'Alcohol', 'Smoking', 'Land', 'Employee Salary', 'Misc'];

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(',');
  return lines.slice(1).map((line) => {
    const cols = line.split(',');
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? '';
    });
    return row;
  });
}

function csvEscape(value) {
  const v = String(value ?? '');
  if (v.includes(',') || v.includes('"') || v.includes('\n')) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

function getTodayIsoDate() {
  const d = new Date();
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function dateFromIso(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function isoFromDate(d) {
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function addDays(iso, delta) {
  const d = dateFromIso(iso);
  d.setDate(d.getDate() + delta);
  return isoFromDate(d);
}

function daysBetween(fromIso, toIso) {
  if (!fromIso || !toIso) {
    return 0;
  }
  const ms = dateFromIso(toIso).getTime() - dateFromIso(fromIso).getTime();
  return Math.max(1, Math.floor(ms / 86400000) + 1);
}

function loadExpenseEntries() {
  try {
    const raw = localStorage.getItem(expenseStorageKey);
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function saveExpenseEntries(rows) {
  localStorage.setItem(expenseStorageKey, JSON.stringify(rows));
}

function loadCategoryBudgets() {
  try {
    const raw = localStorage.getItem(budgetStorageKey);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

function saveCategoryBudgets(obj) {
  localStorage.setItem(budgetStorageKey, JSON.stringify(obj));
}

function normalizeExpenseRow(r) {
  return {
    date: String(r.date || ''),
    city: String(r.city || ''),
    category: String(r.category || ''),
    amount: Number(r.amount || 0),
    payment_mode: String(r.payment_mode || ''),
    necessary_or_optional: String(r.necessary_or_optional || ''),
    trigger: String(r.trigger || ''),
    notes: String(r.notes || '')
  };
}

function formatInr(value) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value || 0));
}

function getUniqueValues(rows, key) {
  return [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function getEntriesForCurrentMonth(rows) {
  const month = getTodayIsoDate().slice(0, 7);
  return rows.filter((r) => String(r.date).startsWith(month));
}

function updateExpenseWidgets(rows) {
  const today = getTodayIsoDate();
  const month = today.slice(0, 7);
  const todayTotal = rows
    .filter((r) => r.date === today)
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const monthTotal = rows
    .filter((r) => String(r.date || '').startsWith(month))
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  todaySpend.textContent = `Rs ${formatInr(todayTotal)}`;
  monthSpend.textContent = `Rs ${formatInr(monthTotal)}`;

  const recent = [...rows]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 8);
  recentExpenseTableBody.innerHTML = recent.map((r) => `
    <tr>
      <td>${r.date}</td>
      <td>${r.city}</td>
      <td>${r.category}</td>
      <td>Rs ${formatInr(r.amount)}</td>
    </tr>
  `).join('');
}

function exportExpenseCsv(rows) {
  const headers = ['date', 'city', 'category', 'amount', 'payment_mode', 'necessary_or_optional', 'trigger', 'notes'];
  const lines = [headers.join(',')];
  rows.forEach((r) => {
    lines.push([
      csvEscape(r.date),
      csvEscape(r.city),
      csvEscape(r.category),
      csvEscape(r.amount),
      csvEscape(r.payment_mode),
      csvEscape(r.necessary_or_optional),
      csvEscape(r.trigger),
      csvEscape(r.notes)
    ].join(','));
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'daily_expense_log.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function riskClass(risk) {
  const safe = ['HIGH', 'MEDIUM', 'CONTROLLED'];
  return safe.includes(risk) ? risk : 'MEDIUM';
}

function buildSummaryRows(budgetRows) {
  return budgetRows.map((r) => {
    const income = Number(r.total_income || 0);
    const expense = Number(r.total_expense || 0);
    const surplus = Number(r.surplus || 0);
    const emiLoad = Number(r.hdfc_emi || 0) + Number(r.ac_emi || 0) + Number(r.car_emi || 0) + Number(r.gold_emi || 0);
    return {
      month: r.month,
      total_income: income,
      total_expense: expense,
      planned_surplus: surplus,
      savings_rate_percent: income > 0 ? ((surplus / income) * 100).toFixed(2) : '0.00',
      emi_load_percent: income > 0 ? ((emiLoad / income) * 100).toFixed(2) : '0.00',
      risk_flag: surplus < 0 ? 'HIGH' : surplus < 10000 ? 'MEDIUM' : 'CONTROLLED'
    };
  });
}

function renderKpis(rows) {
  const latest = rows[rows.length - 1] || {};
  const cards = [
    { title: 'Latest Month', value: latest.month || '-' },
    { title: 'Planned Surplus', value: `Rs ${formatInr(latest.planned_surplus)}` },
    { title: 'Savings Rate', value: `${latest.savings_rate_percent || 0}%` },
    { title: 'EMI Load', value: `${latest.emi_load_percent || 0}%` }
  ];

  kpiCards.innerHTML = cards.map((c) => `
    <article class="card">
      <h3>${c.title}</h3>
      <p>${c.value}</p>
    </article>
  `).join('');
}

function renderTable(rows) {
  monthTableBody.innerHTML = rows.map((r) => {
    const cls = riskClass(r.risk_flag);
    return `
      <tr>
        <td>${r.month}</td>
        <td>Rs ${formatInr(r.total_income)}</td>
        <td>Rs ${formatInr(r.total_expense)}</td>
        <td>Rs ${formatInr(r.planned_surplus)}</td>
        <td>${r.savings_rate_percent}%</td>
        <td>${r.emi_load_percent}%</td>
        <td><span class="risk-badge risk-${cls}">${cls}</span></td>
      </tr>
    `;
  }).join('');
}

function renderBars(rows) {
  const max = Math.max(...rows.map((r) => Math.max(1, Number(r.planned_surplus || 0))));
  bars.innerHTML = rows.map((r) => {
    const val = Number(r.planned_surplus || 0);
    const width = Math.max(4, Math.round((val / max) * 100));
    return `
      <div class="bar-row">
        <div>${r.month}</div>
        <div class="bar-track"><div class="bar-fill" style="--w:${width}%"></div></div>
        <div class="bar-value">Rs ${formatInr(val)}</div>
      </div>
    `;
  }).join('');
}

async function loadSummary() {
  statusText.textContent = 'Refreshing data from monthly_budget.csv...';
  try {
    const res = await fetch('../monthly_budget.csv', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error('monthly_budget.csv not found beside dashboard parent folder.');
    }
    const text = await res.text();
    const rows = buildSummaryRows(parseCsv(text));
    renderKpis(rows);
    renderTable(rows);
    renderBars(rows);
    statusText.textContent = `Loaded ${rows.length} months from monthly_budget.csv`;
  } catch (err) {
    statusText.textContent = `${err.message} Use Upload CSV if you opened file directly.`;
  }
}

function setPresetRange(preset) {
  const today = getTodayIsoDate();
  let from = today;
  let to = today;

  if (preset === 'last7') {
    from = addDays(today, -6);
  } else if (preset === 'last10') {
    from = addDays(today, -9);
  } else if (preset === 'last30') {
    from = addDays(today, -29);
  } else if (preset === 'last60') {
    from = addDays(today, -59);
  } else if (preset === 'thisMonth') {
    from = `${today.slice(0, 7)}-01`;
  } else if (preset === 'lastMonth') {
    const d = dateFromIso(`${today.slice(0, 7)}-01`);
    d.setMonth(d.getMonth() - 1);
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    from = isoFromDate(start);
    to = isoFromDate(end);
  }

  filterFromDate.value = from;
  filterToDate.value = to;
}

function getFilteredEntries(allRows) {
  const from = filterFromDate.value || '';
  const to = filterToDate.value || '';
  const category = filterCategory.value || 'ALL';
  const city = filterCity.value || 'ALL';
  return allRows.filter((r) => {
    if (from && r.date < from) {
      return false;
    }
    if (to && r.date > to) {
      return false;
    }
    if (category !== 'ALL' && r.category !== category) {
      return false;
    }
    if (city !== 'ALL' && r.city !== city) {
      return false;
    }
    return true;
  });
}

function aggregateBy(rows, key) {
  const map = {};
  rows.forEach((r) => {
    const k = r[key] || 'Unknown';
    map[k] = (map[k] || 0) + Number(r.amount || 0);
  });
  return map;
}

function renderCategoryBreakdown(filteredRows) {
  const total = filteredRows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const grouped = aggregateBy(filteredRows, 'category');
  const pairs = Object.entries(grouped).sort((a, b) => b[1] - a[1]);
  categoryBreakdownBody.innerHTML = pairs.map(([cat, amount]) => {
    const share = total > 0 ? ((amount / total) * 100).toFixed(1) : '0.0';
    return `
      <tr>
        <td>${cat}</td>
        <td>Rs ${formatInr(amount)}</td>
        <td>${share}%</td>
      </tr>
    `;
  }).join('');
  if (!pairs.length) {
    categoryBreakdownBody.innerHTML = '<tr><td colspan="3">No records in selected range</td></tr>';
  }
}

function renderDailyTrend(filteredRows) {
  const byDay = aggregateBy(filteredRows, 'date');
  const pairs = Object.entries(byDay).sort((a, b) => a[0].localeCompare(b[0]));
  const max = Math.max(...pairs.map((p) => Math.max(1, Number(p[1]))), 1);
  dailyTrendBars.innerHTML = pairs.map(([day, amount]) => {
    const width = Math.max(4, Math.round((Number(amount) / max) * 100));
    return `
      <div class="bar-row">
        <div>${day.slice(5)}</div>
        <div class="bar-track"><div class="bar-fill" style="--w:${width}%"></div></div>
        <div class="bar-value">Rs ${formatInr(amount)}</div>
      </div>
    `;
  }).join('');
  if (!pairs.length) {
    dailyTrendBars.innerHTML = '<p>No daily data in selected range</p>';
  }
}

function renderInsightKpis(filteredRows) {
  const total = filteredRows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const from = filterFromDate.value;
  const to = filterToDate.value;
  const dayCount = daysBetween(from, to) || 1;
  const avg = total / dayCount;
  const byCategory = Object.entries(aggregateBy(filteredRows, 'category')).sort((a, b) => b[1] - a[1]);
  const byCity = Object.entries(aggregateBy(filteredRows, 'city')).sort((a, b) => b[1] - a[1]);

  insightTotal.textContent = `Rs ${formatInr(total)}`;
  insightAvgDay.textContent = `Rs ${formatInr(avg)}`;
  insightTopCategory.textContent = byCategory.length ? `${byCategory[0][0]} (Rs ${formatInr(byCategory[0][1])})` : '-';
  insightTopCity.textContent = byCity.length ? `${byCity[0][0]} (Rs ${formatInr(byCity[0][1])})` : '-';
}

function renderFilterOptions(rows) {
  const categories = [...new Set([...defaultCategories, ...getUniqueValues(rows, 'category')])];
  const cities = getUniqueValues(rows, 'city');

  const selectedCategory = filterCategory.value || 'ALL';
  const selectedCity = filterCity.value || 'ALL';

  filterCategory.innerHTML = ['<option value="ALL">All</option>', ...categories.map((c) => `<option value="${c}">${c}</option>`)].join('');
  filterCity.innerHTML = ['<option value="ALL">All</option>', ...cities.map((c) => `<option value="${c}">${c}</option>`)].join('');

  filterCategory.value = categories.includes(selectedCategory) ? selectedCategory : 'ALL';
  filterCity.value = cities.includes(selectedCity) ? selectedCity : 'ALL';

  const selectedBudgetCategory = budgetCategory.value || '';
  budgetCategory.innerHTML = categories.map((c) => `<option value="${c}">${c}</option>`).join('');
  if (categories.length) {
    budgetCategory.value = categories.includes(selectedBudgetCategory) ? selectedBudgetCategory : categories[0];
  }
}

function renderBudgetStatus(rows) {
  const budgets = loadCategoryBudgets();
  const monthRows = getEntriesForCurrentMonth(rows);
  const budgetPairs = Object.entries(budgets).filter(([, v]) => Number(v) > 0).sort((a, b) => a[0].localeCompare(b[0]));

  if (!budgetPairs.length) {
    budgetCards.innerHTML = '<p style="color:var(--ink-soft);font-size:0.9rem">No budgets set yet. Choose a category above and enter a monthly limit.</p>';
    return;
  }

  budgetCards.innerHTML = budgetPairs.map(([category, budget]) => {
    const spent = monthRows
      .filter((r) => r.category === category)
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const pct = Math.min(100, Math.round((spent / Number(budget)) * 100));
    let fillCls = 'bc-fill-good';
    let label = 'GOOD';
    if (spent > Number(budget)) {
      fillCls = 'bc-fill-over';
      label = 'OVER';
    } else if (pct >= 85) {
      fillCls = 'bc-fill-near';
      label = 'NEAR';
    }
    return `
      <div class="budget-card">
        <h3>${category}</h3>
        <p class="bc-spent">Rs ${formatInr(spent)}</p>
        <p class="bc-of">of Rs ${formatInr(budget)} &bull; ${label}</p>
        <div class="bc-bar"><div class="bc-fill ${fillCls}" style="width:${pct}%"></div></div>
        <span class="status-pill ${fillCls === 'bc-fill-good' ? 'status-good' : fillCls === 'bc-fill-near' ? 'status-near' : 'status-over'}">${pct}% used</span>
      </div>
    `;
  }).join('');
}

function renderSpendingInsights(rows) {
  renderFilterOptions(rows);
  const filtered = getFilteredEntries(rows);
  renderInsightKpis(filtered);
  renderCategoryBreakdown(filtered);
  renderDailyTrend(filtered);
  renderBudgetStatus(rows);
}

function refreshExpenseExperience() {
  const rows = loadExpenseEntries();
  updateExpenseWidgets(rows);
  renderSpendingInsights(rows);
}

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      const pane = document.getElementById(`tab-${target}`);
      if (pane) {
        pane.classList.add('active');
      }
    });
  });
}

function initExpenseTracker() {
  expenseDate.value = getTodayIsoDate();
  setPresetRange('last10');
  refreshExpenseExperience();
  initTabs();

  quickExpenseForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const entry = normalizeExpenseRow({
      date: expenseDate.value,
      city: expenseCity.value,
      category: expenseCategory.value,
      amount: Number(expenseAmount.value),
      payment_mode: expensePaymentMode.value,
      necessary_or_optional: expenseNeedType.value,
      trigger: '',
      notes: expenseNote.value.trim()
    });

    const newRows = [...loadExpenseEntries(), entry];
    saveExpenseEntries(newRows);
    refreshExpenseExperience();
    expenseAmount.value = '';
    expenseNote.value = '';
    statusText.textContent = 'Expense added on mobile tracker';
  });

  downloadExpensesBtn.addEventListener('click', () => {
    const data = loadExpenseEntries();
    exportExpenseCsv(data);
    statusText.textContent = `Downloaded ${data.length} expense rows as CSV`;
  });

  expenseCsvInput.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }
    const text = await file.text();
    const imported = parseCsv(text).map((r) => normalizeExpenseRow(r));
    saveExpenseEntries(imported);
    refreshExpenseExperience();
    statusText.textContent = `Imported ${imported.length} expense rows`;
  });

  presetRange.addEventListener('change', () => {
    setPresetRange(presetRange.value);
    renderSpendingInsights(loadExpenseEntries());
  });

  applyFiltersBtn.addEventListener('click', () => {
    if (filterFromDate.value && filterToDate.value && filterFromDate.value > filterToDate.value) {
      statusText.textContent = 'From date cannot be greater than To date';
      return;
    }
    renderSpendingInsights(loadExpenseEntries());
    statusText.textContent = 'Spending filters applied';
  });

  resetFiltersBtn.addEventListener('click', () => {
    presetRange.value = 'last10';
    setPresetRange('last10');
    filterCategory.value = 'ALL';
    filterCity.value = 'ALL';
    renderSpendingInsights(loadExpenseEntries());
    statusText.textContent = 'Filters reset to last 10 days';
  });

  saveBudgetBtn.addEventListener('click', () => {
    const category = budgetCategory.value;
    const amount = Number(budgetAmount.value || 0);
    if (!category) {
      statusText.textContent = 'Select a category to set budget';
      return;
    }
    if (amount <= 0) {
      statusText.textContent = 'Budget amount must be greater than zero';
      return;
    }
    const budgets = loadCategoryBudgets();
    budgets[category] = amount;
    saveCategoryBudgets(budgets);
    budgetAmount.value = '';
    renderBudgetStatus(loadExpenseEntries());
    statusText.textContent = `Saved monthly budget for ${category}`;
  });
}

csvFileInput.addEventListener('change', async (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) {
    return;
  }
  const text = await file.text();
  const rows = buildSummaryRows(parseCsv(text));
  renderKpis(rows);
  renderTable(rows);
  renderBars(rows);
  statusText.textContent = `Loaded ${rows.length} months from uploaded file`;
});

refreshBtn.addEventListener('click', loadSummary);
loadSummary();
initExpenseTracker();
initLoans();
initMonthControl();
initFinancialTools();

/* ═══════════════════════════════════════════════════
   LOANS MODULE
   ═══════════════════════════════════════════════════ */

const loanStorageKey   = 'arul_loans_v1';
const emiPaidStorageKey = 'arul_emi_paid_v1';

const DEFAULT_LOANS = [
  { id: 'gold',  name: 'Gold Loan',  outstanding: 2500000, originalAmount: 2500000, emi: 50000,  endMonth: '2029-12', rate: 0,    color: 'var(--loan-gold)' },
  { id: 'hdfc',  name: 'HDFC Loan',  outstanding: 1800000, originalAmount: 1800000, emi: 22000,  endMonth: '2029-12', rate: 0,    color: 'var(--loan-hdfc)' },
  { id: 'car',   name: 'Car Loan',   outstanding: 400000,  originalAmount: 600000,  emi: 12500,  endMonth: '2029-12', rate: 0,    color: 'var(--loan-car)'  },
  { id: 'ac',    name: 'AC EMI',     outstanding: 30000,   originalAmount: 36000,   emi: 3000,   endMonth: '2027-03', rate: 0,    color: 'var(--loan-ac)'   }
];

function loadLoans() {
  try {
    const raw = localStorage.getItem(loanStorageKey);
    const loans = raw ? JSON.parse(raw) : null;
    if (Array.isArray(loans) && loans.length) {
      return loans;
    }
  } catch { /* ignore */ }
  saveLoans(DEFAULT_LOANS);
  return DEFAULT_LOANS.map((l) => ({ ...l }));
}

function saveLoans(loans) {
  localStorage.setItem(loanStorageKey, JSON.stringify(loans));
}

function getEmiPaidMap() {
  try {
    const raw = localStorage.getItem(emiPaidStorageKey);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveEmiPaidMap(map) {
  localStorage.setItem(emiPaidStorageKey, JSON.stringify(map));
}

function currentMonthKey() {
  return getTodayIsoDate().slice(0, 7);
}

function monthsRemaining(endMonth) {
  const today = new Date();
  const [ey, em] = endMonth.split('-').map(Number);
  const end = new Date(ey, em - 1, 1);
  const diff = (end.getFullYear() - today.getFullYear()) * 12 + (end.getMonth() - today.getMonth());
  return Math.max(0, diff);
}

function progressPercent(outstanding, originalAmount) {
  if (!originalAmount || originalAmount <= 0) return 0;
  const paid = originalAmount - outstanding;
  return Math.min(100, Math.max(0, Math.round((paid / originalAmount) * 100)));
}

function renderLoanSummary(loans) {
  const totalDebt = loans.reduce((s, l) => s + Number(l.outstanding || 0), 0);
  const totalEmi  = loans.reduce((s, l) => s + Number(l.emi || 0), 0);
  const income    = 105000;
  const emiRatio  = Math.round((totalEmi / income) * 100);

  const emiRatioColor = emiRatio > 75 ? 'var(--danger)' : emiRatio > 55 ? 'var(--warn)' : 'var(--good)';

  document.getElementById('loanSummary').innerHTML = `
    <div class="ls-card">
      <h3>Total Debt</h3>
      <p>Rs ${formatInr(totalDebt)}</p>
      <p class="ls-sub">${loans.length} active loans</p>
    </div>
    <div class="ls-card">
      <h3>Monthly EMI</h3>
      <p>Rs ${formatInr(totalEmi)}</p>
      <p class="ls-sub">of Rs ${formatInr(income)} salary</p>
    </div>
    <div class="ls-card">
      <h3>EMI Burden</h3>
      <p style="color:${emiRatioColor}">${emiRatio}%</p>
      <p class="ls-sub">${emiRatio > 75 ? 'Very high — control spending' : emiRatio > 55 ? 'High — avoid new debt' : 'Manageable'}</p>
    </div>
  `;
}

function renderLoanCards(loans) {
  const paidMap = getEmiPaidMap();
  const mKey    = currentMonthKey();

  document.getElementById('loanCards').innerHTML = loans.map((loan) => {
    const months = monthsRemaining(loan.endMonth);
    const pct    = progressPercent(loan.outstanding, loan.originalAmount);
    const paid   = paidMap[`${mKey}_${loan.id}`] || false;

    return `
      <div class="loan-card" style="--lc-color:${loan.color}">
        <div class="loan-card-header">
          <h3>${loan.name}</h3>
          <button class="loan-edit-btn" data-id="${loan.id}">Edit</button>
        </div>
        <p class="loan-outstanding">Rs ${formatInr(loan.outstanding)}</p>
        <div class="loan-meta">
          <span>EMI Rs ${formatInr(loan.emi)}/mo</span>
          <span>${months} months left</span>
          <span>Ends ${loan.endMonth}</span>
        </div>
        <div class="loan-progress-track">
          <div class="loan-progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="loan-progress-label">
          <span>${pct}% paid off</span>
          <span>Rs ${formatInr(loan.emi * months)} remaining total</span>
        </div>
        <div class="loan-emi-paid-row">
          <button class="emi-paid-btn${paid ? ' paid' : ''}" data-id="${loan.id}">
            ${paid ? '✓ EMI Paid This Month' : 'Mark EMI Paid This Month'}
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Wire edit buttons
  document.querySelectorAll('.loan-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => openLoanDrawer(btn.dataset.id, loans));
  });

  // Wire EMI paid buttons
  document.querySelectorAll('.emi-paid-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const map  = getEmiPaidMap();
      const key  = `${currentMonthKey()}_${btn.dataset.id}`;
      map[key]   = !map[key];
      saveEmiPaidMap(map);
      renderLoanCards(loans);
      statusText.textContent = map[key] ? 'EMI marked as paid' : 'EMI mark removed';
    });
  });

  // Populate prepay dropdown
  const prepayLoan = document.getElementById('prepayLoan');
  prepayLoan.innerHTML = loans.map((l) => `<option value="${l.id}">${l.name}</option>`).join('');
}

function openLoanDrawer(loanId, loans) {
  const loan = loans.find((l) => l.id === loanId);
  if (!loan) return;
  document.getElementById('drawerLoanId').value    = loan.id;
  document.getElementById('drawerTitle').textContent = `Edit — ${loan.name}`;
  document.getElementById('drawerName').value        = loan.name;
  document.getElementById('drawerOutstanding').value = loan.outstanding;
  document.getElementById('drawerEmi').value         = loan.emi;
  document.getElementById('drawerEnd').value         = loan.endMonth;
  document.getElementById('drawerRate').value        = loan.rate || '';
  document.getElementById('loanDrawer').hidden = false;
  document.getElementById('loanDrawer').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeLoanDrawer() {
  document.getElementById('loanDrawer').hidden = true;
}

function calcPrepayment(loan, extraAmount) {
  const outstanding = Number(loan.outstanding || 0);
  const emi         = Number(loan.emi || 0);
  const rate        = Number(loan.rate || 0);
  if (!outstanding || !emi) return null;

  if (rate > 0) {
    // Amortization-based: compare months with standard EMI vs EMI+extra
    const r = rate / 100 / 12;
    const normalMonths = Math.ceil(Math.log(emi / (emi - r * outstanding)) / Math.log(1 + r));
    const newEmi = emi + extraAmount;
    const newMonths = Math.ceil(Math.log(newEmi / (newEmi - r * outstanding)) / Math.log(1 + r));
    return { normalMonths, savedMonths: normalMonths - newMonths, interestBased: true };
  } else {
    // Simple: months = outstanding / emi (flat)
    const normalMonths  = Math.ceil(outstanding / emi);
    const newMonths     = Math.ceil(outstanding / (emi + extraAmount));
    return { normalMonths, savedMonths: normalMonths - newMonths, interestBased: false };
  }
}

function renderPrepayResult(loan, extra) {
  const result = calcPrepayment(loan, extra);
  const el = document.getElementById('prepayResult');
  if (!result) {
    el.hidden = true;
    return;
  }
  const savedInt = Math.max(0, result.savedMonths);
  el.hidden = false;
  el.innerHTML = savedInt > 0
    ? `Paying an extra <strong>Rs ${formatInr(extra)}</strong> every month on <strong>${loan.name}</strong> saves you <strong>${savedInt} month${savedInt > 1 ? 's' : ''}</strong> — you finish in <strong>${result.normalMonths - savedInt} months</strong> instead of ${result.normalMonths}.${result.interestBased ? '' : ' <span style="color:var(--ink-soft);font-size:0.82rem">(Based on flat calculation. Add interest rate for precision.)</span>'}`
    : `Extra amount does not meaningfully shorten the loan. Try a larger extra payment.`;
}

function initLoans() {
  const loans = loadLoans();
  renderLoanSummary(loans);
  renderLoanCards(loans);

  document.getElementById('drawerSaveBtn').addEventListener('click', () => {
    const id   = document.getElementById('drawerLoanId').value;
    const all  = loadLoans();
    const idx  = all.findIndex((l) => l.id === id);
    if (idx === -1) return;

    all[idx].name         = document.getElementById('drawerName').value.trim() || all[idx].name;
    all[idx].outstanding  = Number(document.getElementById('drawerOutstanding').value) || 0;
    all[idx].emi          = Number(document.getElementById('drawerEmi').value) || 0;
    all[idx].endMonth     = document.getElementById('drawerEnd').value || all[idx].endMonth;
    all[idx].rate         = Number(document.getElementById('drawerRate').value) || 0;

    saveLoans(all);
    renderLoanSummary(all);
    renderLoanCards(all);
    closeLoanDrawer();
    statusText.textContent = `${all[idx].name} updated`;
  });

  document.getElementById('drawerCancelBtn').addEventListener('click', closeLoanDrawer);

  document.getElementById('calcPrepayBtn').addEventListener('click', () => {
    const loanId = document.getElementById('prepayLoan').value;
    const extra  = Number(document.getElementById('prepayAmount').value || 0);
    if (!extra || extra <= 0) {
      statusText.textContent = 'Enter a valid extra amount';
      return;
    }
    const all  = loadLoans();
    const loan = all.find((l) => l.id === loanId);
    if (!loan) return;
    renderPrepayResult(loan, extra);
  });
}

/* ═══════════════════════════════════════════════════
   MONTH CONTROL  (Checklist + Trip Counter)
   ═══════════════════════════════════════════════════ */

const checklistStorageKey = 'arul_checklist_v1';
const tripStorageKey      = 'arul_trips_v1';

const CHECKLIST_ITEMS = [
  { id: 'salary',   label: 'Salary credited (Arul)' },
  { id: 'wife_sal', label: 'Wife salary credited (July+)' },
  { id: 'emi_gold', label: 'Gold Loan EMI paid  Rs 50,000' },
  { id: 'emi_hdfc', label: 'HDFC Loan EMI paid  Rs 22,000' },
  { id: 'emi_car',  label: 'Car Loan EMI paid  Rs 12,500' },
  { id: 'emi_ac',   label: 'AC EMI paid  Rs 3,000' }
];

function loadChecklist() {
  try {
    const raw = localStorage.getItem(checklistStorageKey);
    const obj = raw ? JSON.parse(raw) : {};
    return typeof obj === 'object' && obj !== null ? obj : {};
  } catch { return {}; }
}

function saveChecklist(obj) {
  localStorage.setItem(checklistStorageKey, JSON.stringify(obj));
}

function loadTripData() {
  try {
    const raw = localStorage.getItem(tripStorageKey);
    const obj = raw ? JSON.parse(raw) : {};
    return typeof obj === 'object' && obj !== null ? obj : {};
  } catch { return {}; }
}

function saveTripData(obj) {
  localStorage.setItem(tripStorageKey, JSON.stringify(obj));
}

function renderChecklist() {
  const mKey = currentMonthKey();
  const data = loadChecklist();
  const ul   = document.getElementById('monthChecklist');

  ul.innerHTML = CHECKLIST_ITEMS.map((item) => {
    const done = !!(data[`${mKey}_${item.id}`]);
    return `
      <li class="${done ? 'done' : ''}" data-id="${item.id}">
        <span class="cl-check">${done ? '✓' : ''}</span>
        <span>${item.label}</span>
      </li>
    `;
  }).join('');

  ul.querySelectorAll('li').forEach((li) => {
    li.addEventListener('click', () => {
      const key     = `${mKey}_${li.dataset.id}`;
      const current = loadChecklist();
      current[key]  = !current[key];
      saveChecklist(current);
      renderChecklist();
      statusText.textContent = current[key] ? `${li.dataset.id} marked done` : `${li.dataset.id} unmarked`;
    });
  });
}

function renderTripCounter() {
  const mKey = currentMonthKey();
  const data = loadTripData();
  const count = Number(data[mKey] || 0);
  document.getElementById('tripCount').textContent = count;

  // Colour the number based on cap
  const el = document.getElementById('tripCount');
  el.style.color = count > 2 ? 'var(--danger)' : count === 2 ? 'var(--warn)' : 'var(--ink)';

  // Pull Bangalore spend from expense entries
  const rows     = loadExpenseEntries();
  const bangSpend = rows
    .filter((r) => String(r.date || '').startsWith(mKey) && r.city === 'Bangalore')
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  document.getElementById('tripSpend').textContent = `Rs ${formatInr(bangSpend)}`;
}

function initMonthControl() {
  renderChecklist();
  renderTripCounter();

  document.getElementById('tripAddBtn').addEventListener('click', () => {
    const mKey = currentMonthKey();
    const data = loadTripData();
    data[mKey] = (Number(data[mKey] || 0)) + 1;
    saveTripData(data);
    renderTripCounter();
    const count = data[mKey];
    statusText.textContent = count > 2
      ? `${count} trips logged — over your 2-trip target!`
      : `Trip ${count} of 2 logged for ${mKey}`;
  });

  document.getElementById('tripResetBtn').addEventListener('click', () => {
    const mKey = currentMonthKey();
    const data = loadTripData();
    data[mKey] = 0;
    saveTripData(data);
    renderTripCounter();
    statusText.textContent = 'Trip count reset for this month';
  });
}

/* ═══════════════════════════════════════════════════
   FINANCIAL TOOLS  (Savings Projection + EMI Calc)
   ═══════════════════════════════════════════════════ */

const SAV_MILESTONES = [
  { label: 'Milestone 1 — Safety Floor',   target: 25000  },
  { label: 'Milestone 2 — 3-Month Buffer', target: 75000  },
  { label: 'Milestone 3 — Job-Loss Fund',  target: 150000 }
];

function calcMonthsToTarget(current, monthly, target) {
  if (current >= target) return 0;
  if (monthly <= 0) return Infinity;
  return Math.ceil((target - current) / monthly);
}

function renderSavingsProjection() {
  const current = Number(document.getElementById('savCurrentAmt').value || 0);
  const monthly = Number(document.getElementById('savMonthly').value || 0);
  const el      = document.getElementById('savProjection');

  el.innerHTML = SAV_MILESTONES.map((ms) => {
    const months  = calcMonthsToTarget(current, monthly, ms.target);
    const pct     = Math.min(100, Math.round((current / ms.target) * 100));
    const reached = months === 0;
    const impossible = !isFinite(months);

    let etaText = reached ? 'Reached!' : impossible ? 'Set monthly saving' : `~${months} month${months !== 1 ? 's' : ''}`;
    const etaCls = reached ? '' : 'future';

    return `
      <div class="sav-milestone">
        <div class="sav-milestone-header">
          <h3>${ms.label} — Rs ${formatInr(ms.target)}</h3>
          <span class="sav-eta ${etaCls}">${etaText}</span>
        </div>
        <div class="sav-bar-track">
          <div class="sav-bar-fill" style="width:${pct}%"></div>
        </div>
        <div class="sav-label">
          <span>Rs ${formatInr(current)} saved</span>
          <span>${pct}%</span>
        </div>
      </div>
    `;
  }).join('');
}

function calcEmi(principal, annualRate, months) {
  if (annualRate === 0) return principal / months;
  const r = annualRate / 100 / 12;
  return principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
}

function renderEmiCalcResult() {
  const principal = Number(document.getElementById('calcPrincipal').value || 0);
  const rate      = Number(document.getElementById('calcRate').value || 0);
  const tenure    = Number(document.getElementById('calcTenure').value || 0);
  const el        = document.getElementById('emiCalcResult');

  if (!principal || !tenure) {
    statusText.textContent = 'Enter loan amount and tenure';
    return;
  }

  const emi         = calcEmi(principal, rate, tenure);
  const totalPay    = emi * tenure;
  const totalInt    = totalPay - principal;

  el.hidden = false;
  el.innerHTML = `
    <div class="emi-result-item">
      <h3>Monthly EMI</h3>
      <p>Rs ${formatInr(Math.round(emi))}</p>
    </div>
    <div class="emi-result-item">
      <h3>Total Payable</h3>
      <p>Rs ${formatInr(Math.round(totalPay))}</p>
    </div>
    <div class="emi-result-item">
      <h3>Total Interest</h3>
      <p>Rs ${formatInr(Math.round(totalInt))}</p>
    </div>
  `;
}

function initFinancialTools() {
  // Savings projection — auto-render and re-render on input change
  renderSavingsProjection();
  document.getElementById('savCurrentAmt').addEventListener('input', renderSavingsProjection);
  document.getElementById('savMonthly').addEventListener('input', renderSavingsProjection);

  // EMI Calculator
  document.getElementById('calcEmiBtn').addEventListener('click', renderEmiCalcResult);

  // Allow Enter key on EMI calc inputs
  ['calcPrincipal', 'calcRate', 'calcTenure'].forEach((id) => {
    document.getElementById(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') renderEmiCalcResult();
    });
  });
}

