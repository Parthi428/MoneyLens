
const CATEGORY_ICONS = {
  // ── Expense categories ──
  Food:          '🍔',
  Travel:        '✈️',
  Shopping:      '🛍️',
  Bills:         '💡',
  Entertainment: '🎬',
  Medical:       '💊',
  Education:     '📚',
  Others:        '📦',
  // ── Income subcategories (Feature 1) ──
  Salary:        '💼',
  Freelance:     '💻',
  Business:      '🏢',
  Investment:    '📈',
};

/* ── FEATURE 1: Category lists per transaction type ──
   When the user picks Income/Expense, updateCategoryDropdown()
   reads this map and injects the correct <option> elements. */
const CATEGORIES_BY_TYPE = {
  Expense: ['Food','Travel','Shopping','Bills','Entertainment','Medical','Education','Others'],
  Income:  ['Salary','Freelance','Business','Investment','Others'],
};

/* Category colors for the pie chart */
const CATEGORY_COLORS = {
  Food:          '#f05060',
  Travel:        '#5090f0',
  Shopping:      '#a060f0',
  Bills:         '#f0a030',
  Entertainment: '#40d0d0',
  Medical:       '#40d080',
  Education:     '#f0c040',
  Others:        '#8891a8',
  // Income subcategory colors
  Salary:        '#40d080',
  Freelance:     '#5090f0',
  Business:      '#f0c040',
  Investment:    '#a060f0',
};

const MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December'];

/* ══════════════════════════════════════
   2. STATE — current logged-in user
══════════════════════════════════════ */
let currentUser = null; // username string or null

/* Chart instances — stored so we can destroy & redraw */
let barChartInstance = null;
let pieChartInstance = null;

/* ══════════════════════════════════════
   3. INIT — run on page load
══════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  // Check if a user session is stored
  const savedUser = localStorage.getItem('ml_current_user');
  if (savedUser) {
    currentUser = savedUser;
    showApp();
  }

  // Set dashboard dropdowns to current month/year
  const now = new Date();
  document.getElementById('dash-month').value = now.getMonth();
  document.getElementById('dash-year').value = now.getFullYear() < 2026 ? 2025 : 2026;
  document.getElementById('cal-year').value = now.getFullYear() < 2026 ? 2025 : 2026;
  document.getElementById('bar-year').value = now.getFullYear() < 2026 ? 2025 : 2026;
  document.getElementById('pie-year').value = now.getFullYear() < 2026 ? 2025 : 2026;
  document.getElementById('pie-month').value = 'all';

  // Set today's date as default in Add Transaction form
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('txn-date').value = today;

  // FEATURE 1 — ADD THIS:
  // Populate the category dropdown on first load
  // (type defaults to 'Expense', so expense categories are shown first)
  updateCategoryDropdown();
});

/* ══════════════════════════════════════
   4. AUTH FUNCTIONS
══════════════════════════════════════ */

/** Switch between Login and Register tabs */
function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.add('hidden'));

  if (tab === 'login') {
    document.querySelectorAll('.auth-tab')[0].classList.add('active');
    document.getElementById('login-form').classList.remove('hidden');
  } else {
    document.querySelectorAll('.auth-tab')[1].classList.add('active');
    document.getElementById('register-form').classList.remove('hidden');
  }
}

/** Handle user registration.
 *  Stores {username: passwordHash} in localStorage under 'ml_users' */
function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl = document.getElementById('register-error');

  // Load existing users or empty object
  const users = JSON.parse(localStorage.getItem('ml_users') || '{}');

  if (users[username]) {
    errEl.textContent = 'Username already taken. Choose another.';
    return;
  }
  if (username.length < 3) {
    errEl.textContent = 'Username must be at least 3 characters.';
    return;
  }
  if (password.length < 4) {
    errEl.textContent = 'Password must be at least 4 characters.';
    return;
  }

  // Save user (we store plain password here since there's no backend —
  // in production you'd hash it. This is for demo purposes only.)
  users[username] = password;
  localStorage.setItem('ml_users', JSON.stringify(users));

  errEl.style.color = 'var(--green)';
  errEl.textContent = '✓ Account created! You can now log in.';

  // Auto-switch to login tab after brief delay
  setTimeout(() => {
    switchAuthTab('login');
    errEl.textContent = '';
    errEl.style.color = '';
  }, 1500);
}

/** Handle user login */
function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');

  const users = JSON.parse(localStorage.getItem('ml_users') || '{}');

  if (!users[username] || users[username] !== password) {
    errEl.textContent = 'Invalid username or password.';
    return;
  }

  // Successful login — store session
  currentUser = username;
  localStorage.setItem('ml_current_user', username);
  errEl.textContent = '';
  showApp();
}

/** Show the main app, hide the auth screen */
function showApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('nav-username').textContent = `👤 ${currentUser}`;
  navigate('dashboard');
}

/** Logout: clear session and reload auth screen */
function handleLogout() {
  currentUser = null;
  localStorage.removeItem('ml_current_user');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  // Clear form fields
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
}

/* ══════════════════════════════════════
   5. TRANSACTION DATA HELPERS
   All transactions are stored per-user
   in localStorage under key: `ml_txns_<username>`
══════════════════════════════════════ */

/** Get all transactions for the current user */
function getTransactions() {
  if (!currentUser) return [];
  return JSON.parse(localStorage.getItem(`ml_txns_${currentUser}`) || '[]');
}

/** Save a transactions array for the current user */
function saveTransactions(txns) {
  localStorage.setItem(`ml_txns_${currentUser}`, JSON.stringify(txns));
}

/** Generate a unique ID using timestamp + random */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** Filter transactions by month (0-11) and year (number).
 *  If month is null, returns all transactions for that year. */
function filterByMonthYear(txns, month, year) {
  return txns.filter(t => {
    const d = new Date(t.date);
    const matchYear = d.getFullYear() === Number(year);
    const matchMonth = (month === null) ? true : d.getMonth() === Number(month);
    return matchYear && matchMonth;
  });
}

/** Calculate total income from an array of transactions */
function totalIncome(txns) {
  return txns.filter(t => t.type === 'Income').reduce((s, t) => s + Number(t.amount), 0);
}

/** Calculate total expense from an array of transactions */
function totalExpense(txns) {
  return txns.filter(t => t.type === 'Expense').reduce((s, t) => s + Number(t.amount), 0);
}

/** Format a number as Indian Rupees */
function fmt(n) {
  return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

/** Format a date string (YYYY-MM-DD) as "15 March 2025" */
function fmtDate(dateStr) {
  const d = new Date(dateStr);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/* ══════════════════════════════════════
   6. NAVIGATION
   Shows one section at a time using JS
   (Single Page Application pattern)
══════════════════════════════════════ */
function navigate(sectionName) {
  // Hide all sections
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  // Remove active class from all nav buttons
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  // Show the target section
  document.getElementById(`section-${sectionName}`).classList.add('active');
  // Highlight the correct nav button
  const btn = document.querySelector(`.nav-btn[data-section="${sectionName}"]`);
  if (btn) btn.classList.add('active');

  // Trigger section-specific refresh logic
  if (sectionName === 'dashboard') updateDashboard();
  if (sectionName === 'transactions') renderTransactions();
  if (sectionName === 'calendar') renderCalendar();
  if (sectionName === 'analysis') { updateBarChart(); updatePieChart(); }
}

/** Toggle mobile hamburger menu */
function toggleMobileMenu() {
  const m = document.getElementById('mobile-menu');
  m.classList.toggle('hidden');
}

/* ══════════════════════════════════════
   7. DASHBOARD SECTION
   MODIFY THIS: now also calls
   checkBudgetWarning(), updateHealthScore(),
   and updateSmartInsights() on every refresh.
══════════════════════════════════════ */
function updateDashboard() {
  const month = Number(document.getElementById('dash-month').value);
  const year  = document.getElementById('dash-year').value;
  const txns  = getTransactions();

  // Filter transactions for the selected month and year
  const filtered = filterByMonthYear(txns, month, year);

  const inc = totalIncome(filtered);
  const exp = totalExpense(filtered);
  const bal = inc - exp;

  document.getElementById('dash-income').textContent  = fmt(inc);
  document.getElementById('dash-expense').textContent = fmt(exp);
  document.getElementById('dash-balance').textContent = fmt(bal);

  // FEATURE 3 — check budget warning
  checkBudgetWarning(inc, exp);

  // FEATURE 4 — update health score
  updateHealthScore(inc, exp);

  // FEATURE 5 — update smart insights
  updateSmartInsights(filtered, month, year, txns);

  // Show recent transactions sorted newest first
  const sorted = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));
  renderTxnList('dash-transactions', sorted, false);
}

/* ══════════════════════════════════════
   8. BUILD A TRANSACTION CARD
   MODIFY THIS: Added a "Receipt" button
   that calls downloadReceipt(t) — Feature 2.
   The CATEGORY_ICONS mapping now also covers
   income subcategories (Salary, Freelance, etc.)
══════════════════════════════════════ */
function buildTxnCard(t, showDelete = true) {
  const icon = CATEGORY_ICONS[t.category] || '📦';
  const amtClass = t.type === 'Income' ? 'income' : 'expense';
  const amtSign  = t.type === 'Income' ? '+' : '-';

  const card = document.createElement('div');
  card.className = 'txn-card';
  card.innerHTML = `
    <div class="txn-icon">${icon}</div>
    <div class="txn-info">
      <div class="txn-category">${t.category}</div>
      <div class="txn-message">${t.message || '—'}</div>
      <div class="txn-date">${fmtDate(t.date)}</div>
    </div>
    <div class="txn-right">
      <div class="txn-amount ${amtClass}">${amtSign}${fmt(t.amount)}</div>
      <span class="txn-type-badge ${amtClass}">${t.type}</span>
      <!-- FEATURE 2 — ADD THIS: Receipt download button -->
      <button class="txn-receipt" title="Download Receipt" onclick="downloadReceipt('${t.id}')">🧾 Receipt</button>
      ${showDelete ? `<button class="txn-delete" title="Delete" onclick="deleteTransaction('${t.id}')">✕</button>` : ''}
    </div>
  `;
  return card;
}

/* ══════════════════════════════════════
   FEATURE 1 — ADD THIS
   updateCategoryDropdown()
   Dynamically repopulates the #txn-category
   <select> based on the currently selected type.
   Called on:
   - Page load (DOMContentLoaded)
   - Every time #txn-type changes (onchange)
   This ensures Salary/Freelance/etc. appear
   only for Income, and Food/Travel/etc. appear
   only for Expense.
══════════════════════════════════════ */
function updateCategoryDropdown() {
  const type     = document.getElementById('txn-type').value;   // 'Income' or 'Expense'
  const select   = document.getElementById('txn-category');
  const cats     = CATEGORIES_BY_TYPE[type] || CATEGORIES_BY_TYPE['Expense'];

  // Clear existing options
  select.innerHTML = '';

  // Inject new options matching the selected type
  cats.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = `${CATEGORY_ICONS[cat] || '📦'} ${cat}`;
    select.appendChild(opt);
  });
}

/* ══════════════════════════════════════
   FEATURE 2 — ADD THIS
   downloadReceipt(id)
   Finds the transaction by ID, builds a
   complete HTML receipt string, opens it
   in a new browser tab, then auto-triggers
   the browser print dialog (which supports
   Save as PDF in all modern browsers).
   No external libraries — pure JS only.
══════════════════════════════════════ */
function downloadReceipt(id) {
  // Find the transaction object by its ID
  const txn = getTransactions().find(t => t.id === id);
  if (!txn) { alert('Transaction not found.'); return; }

  const icon       = CATEGORY_ICONS[txn.category] || '📦';
  const amtSign    = txn.type === 'Income' ? '+' : '-';
  const amtColour  = txn.type === 'Income' ? '#059669' : '#dc2626';
  const printDate  = new Date().toLocaleString('en-IN');

  // Build the full receipt HTML as a string.
  // Inline styles are used so the receipt looks correct
  // whether printed, saved as PDF, or opened in any browser.
  const receiptHTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Receipt — ${txn.id}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0;}
    body{font-family:'Segoe UI',Arial,sans-serif;background:#f4f6fb;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:32px;}
    .receipt{background:#fff;border-radius:12px;box-shadow:0 4px 32px rgba(0,0,0,0.10);width:100%;max-width:460px;overflow:hidden;}
    .receipt-header{background:linear-gradient(135deg,#1e2230,#2d3248);padding:28px 32px;text-align:center;}
    .receipt-logo{font-size:2rem;margin-bottom:4px;}
    .receipt-brand{color:#f0c040;font-size:1.4rem;font-weight:800;letter-spacing:-0.5px;}
    .receipt-subtitle{color:#8891a8;font-size:0.82rem;margin-top:2px;}
    .receipt-body{padding:28px 32px;}
    .receipt-amount{text-align:center;margin-bottom:24px;padding-bottom:24px;border-bottom:2px dashed #e5e7eb;}
    .receipt-amount .label{font-size:0.75rem;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px;}
    .receipt-amount .value{font-size:2.6rem;font-weight:800;color:${amtColour};letter-spacing:-1px;}
    .receipt-row{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #f3f4f6;font-size:0.9rem;}
    .receipt-row:last-child{border-bottom:none;}
    .row-label{color:#6b7280;font-weight:500;}
    .row-value{color:#111827;font-weight:600;text-align:right;max-width:60%;}
    .receipt-footer{background:#f9fafb;border-top:1px solid #e5e7eb;padding:16px 32px;text-align:center;font-size:0.75rem;color:#9ca3af;}
    .receipt-id{font-family:monospace;background:#f3f4f6;padding:2px 8px;border-radius:4px;font-size:0.8rem;color:#374151;}
    .badge{display:inline-block;padding:2px 10px;border-radius:20px;font-size:0.75rem;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;background:${txn.type==='Income'?'#d1fae5':'#fee2e2'};color:${txn.type==='Income'?'#059669':'#dc2626'};}
    @media print{body{background:#fff;padding:0;}  .receipt{box-shadow:none;max-width:100%;}}
  </style>
</head>
<body>
  <div class="receipt">
    <div class="receipt-header">
      <div class="receipt-logo">◈</div>
      <div class="receipt-brand">MoneyLens</div>
      <div class="receipt-subtitle">Transaction Receipt</div>
    </div>
    <div class="receipt-body">
      <div class="receipt-amount">
        <div class="label">Amount</div>
        <div class="value">${amtSign}${fmt(txn.amount)}</div>
      </div>
      <div class="receipt-row">
        <span class="row-label">Transaction ID</span>
        <span class="row-value receipt-id">${txn.id}</span>
      </div>
      <div class="receipt-row">
        <span class="row-label">Category</span>
        <span class="row-value">${icon} ${txn.category}</span>
      </div>
      <div class="receipt-row">
        <span class="row-label">Type</span>
        <span class="row-value"><span class="badge">${txn.type}</span></span>
      </div>
      <div class="receipt-row">
        <span class="row-label">Date</span>
        <span class="row-value">${fmtDate(txn.date)}</span>
      </div>
      <div class="receipt-row">
        <span class="row-label">Note</span>
        <span class="row-value">${txn.message || '—'}</span>
      </div>
    </div>
    <div class="receipt-footer">
      Generated by MoneyLens on ${printDate}<br/>
      This is a personal finance record, not an official tax document.
    </div>
  </div>
  <script>
    // Auto-open the print dialog so the user can print or Save as PDF immediately
    window.onload = () => setTimeout(() => window.print(), 400);
  <\/script>
</body>
</html>`;

  // Open the receipt in a fresh blank tab
  const tab = window.open('', '_blank');
  if (tab) {
    tab.document.write(receiptHTML);
    tab.document.close();
  } else {
    alert('Please allow pop-ups for this site to download receipts.');
  }
}

/* ══════════════════════════════════════
   FEATURE 3 — ADD THIS
   checkBudgetWarning(inc, exp)
   Shows or hides the #budget-warning banner.
   Called every time updateDashboard() runs
   (month change, add/delete transaction).
   Reuses inc/exp values already calculated
   in updateDashboard() — no duplicate logic.
══════════════════════════════════════ */
function checkBudgetWarning(inc, exp) {
  const el = document.getElementById('budget-warning');
  if (!el) return;

  // Show warning only when there is at least some expense AND it exceeds income
  if (exp > 0 && exp > inc) {
    el.classList.remove('hidden');
    const over = fmt(exp - inc);
    el.textContent = `⚠️ Your expenses exceed your income this month by ${over}. Consider reviewing your spending.`;
  } else {
    el.classList.add('hidden');
  }
}

/* ══════════════════════════════════════
   FEATURE 4 — ADD THIS
   updateHealthScore(inc, exp)
   Formula:
     savingsRate = (income - expense) / income
     score = clamp(savingsRate * 100, 0, 100)
   If income === 0 → score = 0.
   Updates the score display, progress bar,
   and a human-readable label.
══════════════════════════════════════ */
function updateHealthScore(inc, exp) {
  const scoreEl  = document.getElementById('health-score');
  const fillEl   = document.getElementById('health-bar-fill');
  const descEl   = document.getElementById('health-score-desc');
  if (!scoreEl || !fillEl || !descEl) return;

  let score = 0;

  if (inc > 0) {
    // Savings rate as a percentage, clamped 0–100
    const savingsRate = (inc - exp) / inc;
    score = Math.max(0, Math.min(100, Math.round(savingsRate * 100)));
  }

  // Update text display  e.g. "72 / 100"
  scoreEl.textContent = `${score} / 100`;

  // Animate the progress bar width
  fillEl.style.width = `${score}%`;

  // Set colour class and description based on score band
  fillEl.className = 'health-bar-fill'; // reset classes
  let label = '';
  if (score >= 70) {
    fillEl.classList.add('great');
    label = '🟢 Excellent — you\'re saving well!';
  } else if (score >= 40) {
    fillEl.classList.add('good');
    label = '🟡 Good — room to grow your savings.';
  } else if (score >= 10) {
    fillEl.classList.add('fair');
    label = '🟠 Fair — try to cut some expenses.';
  } else {
    fillEl.classList.add('poor');
    label = score === 0 && inc === 0
      ? '⚪ No income recorded this month.'
      : '🔴 Poor — expenses are very high.';
  }
  descEl.textContent = label;
}

/* ══════════════════════════════════════
   FEATURE 5 — ADD THIS
   updateSmartInsights(filtered, month, year, allTxns)
   Calculates and renders insight tiles:
   1. Highest expense this month
   2. Highest income this month
   3. Most used category
   4. % change in total expense vs last month
   Receives pre-filtered data from updateDashboard()
   so there is zero duplicated filtering logic.
══════════════════════════════════════ */
function updateSmartInsights(filtered, month, year, allTxns) {
  const container = document.getElementById('smart-insights');
  if (!container) return;
  container.innerHTML = '';

  /* ── Helper: build a single insight tile ── */
  function tile(label, value, sub = '', subClass = '') {
    const div = document.createElement('div');
    div.className = 'insight-item';
    div.innerHTML = `
      <span class="insight-item-label">${label}</span>
      <span class="insight-item-value">${value}</span>
      ${sub ? `<span class="insight-item-sub ${subClass}">${sub}</span>` : ''}
    `;
    container.appendChild(div);
  }

  const expenses = filtered.filter(t => t.type === 'Expense');
  const incomes  = filtered.filter(t => t.type === 'Income');

  /* ── 1. Highest expense this month ── */
  if (expenses.length) {
    const top = expenses.reduce((a, b) => Number(a.amount) >= Number(b.amount) ? a : b);
    tile('Highest Expense', fmt(top.amount), `${CATEGORY_ICONS[top.category] || '📦'} ${top.category} · ${fmtDate(top.date)}`);
  } else {
    tile('Highest Expense', '—', 'No expenses yet');
  }

  /* ── 2. Highest income this month ── */
  if (incomes.length) {
    const top = incomes.reduce((a, b) => Number(a.amount) >= Number(b.amount) ? a : b);
    tile('Highest Income', fmt(top.amount), `${CATEGORY_ICONS[top.category] || '💼'} ${top.category} · ${fmtDate(top.date)}`);
  } else {
    tile('Highest Income', '—', 'No income yet');
  }

  /* ── 3. Most used category ──
     Count transactions per category in filtered set */
  if (filtered.length) {
    const freq = {};
    filtered.forEach(t => { freq[t.category] = (freq[t.category] || 0) + 1; });
    const topCat = Object.keys(freq).reduce((a, b) => freq[a] >= freq[b] ? a : b);
    tile('Most Active', `${CATEGORY_ICONS[topCat] || '📦'} ${topCat}`, `${freq[topCat]} transaction(s)`);
  } else {
    tile('Most Active', '—', 'No data');
  }

  /* ── 4. Expense % change vs last month ──
     Calculate last month index/year, filter, compare. */
  let prevMonth = month - 1;
  let prevYear  = Number(year);
  if (prevMonth < 0) { prevMonth = 11; prevYear -= 1; }

  const prevFiltered = filterByMonthYear(allTxns, prevMonth, prevYear);
  const thisExp = totalExpense(filtered);
  const prevExp = totalExpense(prevFiltered);

  if (prevExp > 0) {
    const change = ((thisExp - prevExp) / prevExp) * 100;
    const sign   = change > 0 ? '+' : '';
    const cls    = change > 0 ? 'insight-change-neg' : change < 0 ? 'insight-change-pos' : 'insight-change-neu';
    const arrow  = change > 0 ? '↑' : change < 0 ? '↓' : '→';
    tile('vs Last Month', `${sign}${change.toFixed(1)}% ${arrow}`, `Expense: ${fmt(thisExp)} vs ${fmt(prevExp)}`, cls);
  } else {
    tile('vs Last Month', '—', 'No prior month data');
  }
}

/** Render a list of transactions into a container element */
function renderTxnList(containerId, txns, showDelete = true) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';

  if (!txns.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">💸</div>
        <p>No transactions found</p>
      </div>`;
    return;
  }

  txns.forEach(t => container.appendChild(buildTxnCard(t, showDelete)));
}

/* ══════════════════════════════════════
   9. TRANSACTIONS SECTION
══════════════════════════════════════ */

/** Toggle the add-transaction form open/closed */
function toggleAddForm() {
  const container = document.getElementById('add-form-container');
  container.classList.toggle('hidden');
  if (!container.classList.contains('hidden')) {
    document.getElementById('txn-amount').focus();
  }
}

/** Handle adding a new transaction from the form */
function handleAddTransaction(e) {
  e.preventDefault();

  // Read form values
  const txn = {
    id:       generateId(),
    category: document.getElementById('txn-category').value,
    amount:   parseFloat(document.getElementById('txn-amount').value),
    date:     document.getElementById('txn-date').value,
    type:     document.getElementById('txn-type').value,
    message:  document.getElementById('txn-message').value.trim(),
  };

  // Save to localStorage
  const txns = getTransactions();
  txns.push(txn);
  saveTransactions(txns);

  // Reset form
  document.getElementById('txn-amount').value = '';
  document.getElementById('txn-message').value = '';

  // Re-render and close form
  toggleAddForm();
  renderTransactions();

  // MODIFY THIS: refresh dashboard so budget warning / health score / insights update live
  updateDashboard();

  // Also refresh charts if visible
  if (barChartInstance) updateBarChart();
  if (pieChartInstance) updatePieChart();
}

/** Render all transactions (newest first) in the Transactions section */
function renderTransactions() {
  const txns = getTransactions();
  const sorted = [...txns].sort((a, b) => new Date(b.date) - new Date(a.date));
  renderTxnList('transactions-list', sorted, true);
}

/** Delete a transaction by its ID */
function deleteTransaction(id) {
  if (!confirm('Delete this transaction?')) return;

  let txns = getTransactions();
  txns = txns.filter(t => t.id !== id);
  saveTransactions(txns);

  renderTransactions();
  // MODIFY THIS: also refresh dashboard so Features 3,4,5 update live
  updateDashboard();
  // Refresh charts if visible
  if (barChartInstance) updateBarChart();
  if (pieChartInstance) updatePieChart();
}

/* ══════════════════════════════════════
   10. CALENDAR SECTION
   Algorithm:
   - For each of the 12 months, calculate the
     day-of-week the 1st falls on (0=Sun…6=Sat)
   - Render that many blank "empty" cells first
   - Then fill in the day numbers
   - Check the transaction data to highlight
     any dates that have transactions
══════════════════════════════════════ */
function renderCalendar() {
  const year = Number(document.getElementById('cal-year').value);
  const txns = getTransactions();
  const grid = document.getElementById('calendar-grid');
  grid.innerHTML = '';

  const today = new Date();

  MONTHS.forEach((monthName, monthIndex) => {
    // Get all transactions for this month (for highlighting)
    const monthTxns = filterByMonthYear(txns, monthIndex, year);
    // Create a Set of transaction days for O(1) lookup
    const txnDays = new Set(monthTxns.map(t => new Date(t.date).getDate()));

    // How many days in this month?
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    // Which day of the week does the 1st fall on? (0=Sun, 6=Sat)
    const startDay = new Date(year, monthIndex, 1).getDay();

    // Build the month block element
    const block = document.createElement('div');
    block.className = 'month-block';

    // Month title
    const title = document.createElement('div');
    title.className = 'month-block-title';
    title.textContent = monthName;
    block.appendChild(title);

    // Day-name header row
    const header = document.createElement('div');
    header.className = 'cal-days-header';
    ['S','M','T','W','T','F','S'].forEach(d => {
      const dn = document.createElement('div');
      dn.className = 'cal-day-name';
      dn.textContent = d;
      header.appendChild(dn);
    });
    block.appendChild(header);

    // Day cells container
    const daysEl = document.createElement('div');
    daysEl.className = 'cal-days';

    // Insert blank cells for days before the 1st
    for (let i = 0; i < startDay; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-day empty';
      daysEl.appendChild(empty);
    }

    // Insert day cells
    for (let day = 1; day <= daysInMonth; day++) {
      const cell = document.createElement('div');
      cell.className = 'cal-day';
      cell.textContent = day;

      // Highlight if today
      if (today.getFullYear() === year &&
          today.getMonth() === monthIndex &&
          today.getDate() === day) {
        cell.classList.add('today');
      }

      // Highlight if transactions exist on this date
      if (txnDays.has(day)) {
        cell.classList.add('has-txn');
        // Build the date string to look up transactions
        const dateStr = `${year}-${String(monthIndex + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
        cell.title = `${txnDays.size} transaction(s)`;
        cell.addEventListener('click', () => openCalModal(dateStr, monthName, day, year));
      }

      daysEl.appendChild(cell);
    }

    block.appendChild(daysEl);
    grid.appendChild(block);
  });
}

/** Open the calendar day detail modal */
function openCalModal(dateStr, monthName, day, year) {
  const txns = getTransactions().filter(t => t.date === dateStr);
  document.getElementById('cal-modal-date').textContent = `${day} ${monthName} ${year}`;

  const body = document.getElementById('cal-modal-body');
  body.innerHTML = '';
  txns.forEach(t => body.appendChild(buildTxnCard(t, false)));

  document.getElementById('cal-modal').classList.remove('hidden');
}

/** Close the calendar modal */
function closeCalModal() {
  document.getElementById('cal-modal').classList.add('hidden');
}

/* ══════════════════════════════════════
   11. ANALYSIS — CHARTS
   Chart.js is loaded via CDN.
   We maintain chart instances so we can
   destroy and recreate them when filters change.
══════════════════════════════════════ */

/** Update the Bar Chart: Monthly Income vs Expense for a given year.
 *  Steps:
 *  1. Get selected year
 *  2. For each month (0–11), filter transactions
 *  3. Sum income and expense
 *  4. Pass arrays to Chart.js */
function updateBarChart() {
  const year = Number(document.getElementById('bar-year').value);
  const txns = getTransactions();

  // Build arrays of 12 values (one per month)
  const incomeData  = [];
  const expenseData = [];

  for (let m = 0; m < 12; m++) {
    const monthTxns = filterByMonthYear(txns, m, year);
    incomeData.push(totalIncome(monthTxns));
    expenseData.push(totalExpense(monthTxns));
  }

  const ctx = document.getElementById('barChart').getContext('2d');

  // Destroy previous chart instance if it exists
  if (barChartInstance) barChartInstance.destroy();

  const isDark = document.documentElement.dataset.theme !== 'light';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  const textColor = isDark ? '#8891a8' : '#6870a0';

  barChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: MONTHS.map(m => m.slice(0,3)),
      datasets: [
        {
          label: 'Income',
          data: incomeData,
          backgroundColor: 'rgba(64,208,128,0.7)',
          borderColor: '#40d080',
          borderWidth: 1,
          borderRadius: 6,
        },
        {
          label: 'Expense',
          data: expenseData,
          backgroundColor: 'rgba(240,80,96,0.7)',
          borderColor: '#f05060',
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: textColor, font: { family: 'DM Sans' } } },
        tooltip: {
          callbacks: {
            label: ctx => ` ₹${ctx.parsed.y.toLocaleString('en-IN')}`,
          },
        },
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: {
          ticks: {
            color: textColor,
            callback: v => '₹' + (v >= 1000 ? (v/1000).toFixed(1)+'k' : v),
          },
          grid: { color: gridColor },
        },
      },
    },
  });
}

/** Update the Pie Chart: Category-wise expense breakdown.
 *  Filters by the selected month (or full year) and year. */
function updatePieChart() {
  const yearVal  = document.getElementById('pie-year').value;
  const monthVal = document.getElementById('pie-month').value;
  const txns     = getTransactions();

  // month 'all' means no month filter — just filter by year
  const month = monthVal === 'all' ? null : Number(monthVal);
  const filtered = filterByMonthYear(txns, month, yearVal)
                    .filter(t => t.type === 'Expense');

  // Aggregate by category
  const catTotals = {};
  filtered.forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount);
  });

  const labels = Object.keys(catTotals);
  const data   = labels.map(k => catTotals[k]);
  const colors = labels.map(k => CATEGORY_COLORS[k] || '#8891a8');

  const ctx = document.getElementById('pieChart').getContext('2d');

  if (pieChartInstance) pieChartInstance.destroy();

  if (!labels.length) {
    // No data — show empty chart
    const isDark = document.documentElement.dataset.theme !== 'light';
    pieChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: { labels: ['No Data'], datasets: [{ data: [1], backgroundColor: ['#333a52'] }] },
      options: { plugins: { legend: { display: false } } },
    });
    return;
  }

  const isDark = document.documentElement.dataset.theme !== 'light';
  const textColor = isDark ? '#8891a8' : '#6870a0';

  pieChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: isDark ? '#232738' : '#ffffff',
        borderWidth: 3,
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true,
      cutout: '55%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: textColor,
            font: { family: 'DM Sans', size: 13 },
            padding: 16,
            generateLabels: (chart) => {
              const ds = chart.data.datasets[0];
              return chart.data.labels.map((label, i) => ({
                text: `${CATEGORY_ICONS[label] || ''} ${label}: ₹${ds.data[i].toLocaleString('en-IN')}`,
                fillStyle: ds.backgroundColor[i],
                strokeStyle: ds.borderColor,
                lineWidth: 0,
                hidden: false,
                index: i,
              }));
            },
          },
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ₹${ctx.parsed.toLocaleString('en-IN')} (${
              ((ctx.parsed / ctx.dataset.data.reduce((a,b)=>a+b,0))*100).toFixed(1)
            }%)`,
          },
        },
      },
    },
  });
}

/* ══════════════════════════════════════
   12. THEME TOGGLE
   Swaps data-theme attribute on <html>
   which triggers CSS variable overrides
══════════════════════════════════════ */
function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.dataset.theme === 'dark';
  html.dataset.theme = isDark ? 'light' : 'dark';
  document.querySelector('.theme-toggle').textContent = isDark ? '🌙' : '☀';

  // Redraw charts with new theme colors
  if (barChartInstance) updateBarChart();
  if (pieChartInstance) updatePieChart();
}

/* ══════════════════════════════════════
   13. CHATBOT
   Rule-based keyword detection.
   Parsing algorithm:
   1. Lowercase the input
   2. Check for known keywords/patterns
   3. Extract month/year if mentioned
   4. Query the transactions array
   5. Return a human-readable response
══════════════════════════════════════ */

let chatbotOpen = false;

/** Toggle chatbot open/closed */
function toggleChatbot() {
  chatbotOpen = !chatbotOpen;
  const win = document.getElementById('chatbot-window');
  if (chatbotOpen) {
    win.classList.remove('hidden');
    document.getElementById('chatbot-input').focus();
  } else {
    win.classList.add('hidden');
  }
}

/** Append a message bubble to the chat */
function appendChatMsg(text, isUser = false) {
  const messagesEl = document.getElementById('chatbot-messages');
  const div = document.createElement('div');
  div.className = isUser ? 'user-msg' : 'bot-msg';
  div.innerHTML = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

/** Parse a month name or abbreviation to a 0-indexed month number.
 *  Returns null if not found. */
function parseMonthFromText(text) {
  const lc = text.toLowerCase();
  for (let i = 0; i < MONTHS.length; i++) {
    if (lc.includes(MONTHS[i].toLowerCase()) ||
        lc.includes(MONTHS[i].toLowerCase().slice(0,3))) {
      return i;
    }
  }
  return null;
}

/** Parse a 4-digit year from text. Returns current year if none found. */
function parseYearFromText(text) {
  const match = text.match(/\b(2025|2026)\b/);
  return match ? Number(match[1]) : new Date().getFullYear();
}

/** Get the current month index (0-based) */
function nowMonth() { return new Date().getMonth(); }
/** Get the current year */
function nowYear()  { return new Date().getFullYear(); }

/** Main chatbot response function.
 *  Takes user input string, returns a response string. */
function getBotResponse(input) {
  const raw  = input.trim();
  const text = raw.toLowerCase();
  const txns = getTransactions();

  if (!txns.length) {
    return "You don't have any transactions yet. Start by adding some in the <b>Transactions</b> section!";
  }

  /* ── Balance ── */
  if (text.includes('balance')) {
    const inc = totalIncome(txns);
    const exp = totalExpense(txns);
    return `Your overall balance is <b>${fmt(inc - exp)}</b> (Total Income: ${fmt(inc)}, Total Expense: ${fmt(exp)}).`;
  }

  /* ── Recent income ── */
  if (text.includes('recent income')) {
    const recent = txns.filter(t => t.type === 'Income').sort((a,b) => new Date(b.date)-new Date(a.date)).slice(0,5);
    if (!recent.length) return "No income transactions found.";
    return 'Recent income:<br>' + recent.map(t =>
      `• ${CATEGORY_ICONS[t.category]} <b>${fmt(t.amount)}</b> on ${fmtDate(t.date)} (${t.category})`
    ).join('<br>');
  }

  /* ── Recent expense ── */
  if (text.includes('recent expense')) {
    const recent = txns.filter(t => t.type === 'Expense').sort((a,b) => new Date(b.date)-new Date(a.date)).slice(0,5);
    if (!recent.length) return "No expense transactions found.";
    return 'Recent expenses:<br>' + recent.map(t =>
      `• ${CATEGORY_ICONS[t.category]} <b>${fmt(t.amount)}</b> on ${fmtDate(t.date)} (${t.category})`
    ).join('<br>');
  }

  /* ── Highest expense ── */
  if (text.includes('highest expense') || text.includes('biggest expense')) {
    const expenses = txns.filter(t => t.type === 'Expense').sort((a,b) => b.amount - a.amount);
    if (!expenses.length) return "No expense transactions found.";
    const top = expenses[0];
    return `Your highest expense was <b>${fmt(top.amount)}</b> on ${fmtDate(top.date)} (Category: ${top.category}${top.message ? ', Note: ' + top.message : ''}).`;
  }

  /* ── Total income this month ── */
  if (text.includes('total income') && (text.includes('this month') || text.includes('month'))) {
    // Try to extract a specific month or default to current month
    const month = parseMonthFromText(text) ?? nowMonth();
    const year  = parseYearFromText(text);
    const filtered = filterByMonthYear(txns, month, year);
    const inc = totalIncome(filtered);
    return `Your total income for <b>${MONTHS[month]} ${year}</b> is <b>${fmt(inc)}</b>.`;
  }

  /* ── Total expense this month / for a specific month ── */
  if ((text.includes('total expense') || text.includes('how much') && text.includes('spend')) &&
      !text.includes('year') && !text.includes('annual')) {
    const month = parseMonthFromText(text) ?? nowMonth();
    const year  = parseYearFromText(text);
    const filtered = filterByMonthYear(txns, month, year);
    const exp = totalExpense(filtered);

    // Check if asking about a specific category (including income subcategories)
    const category = Object.keys(CATEGORY_ICONS).find(c => text.includes(c.toLowerCase()));
    if (category) {
      const catExp = filtered.filter(t => t.type === 'Expense' && t.category === category)
                             .reduce((s,t) => s + Number(t.amount), 0);
      return `You spent <b>${fmt(catExp)}</b> on <b>${category}</b> in ${MONTHS[month]} ${year}.`;
    }

    return `Your total expense for <b>${MONTHS[month]} ${year}</b> is <b>${fmt(exp)}</b>.`;
  }

  /* ── Total income this year ── */
  if (text.includes('total income') && (text.includes('year') || text.includes('annual'))) {
    const year = parseYearFromText(text);
    const filtered = filterByMonthYear(txns, null, year);
    return `Your total income for <b>${year}</b> is <b>${fmt(totalIncome(filtered))}</b>.`;
  }

  /* ── Total expense this year ── */
  if (text.includes('total expense') && (text.includes('year') || text.includes('annual'))) {
    const year = parseYearFromText(text);
    const filtered = filterByMonthYear(txns, null, year);
    return `Your total expense for <b>${year}</b> is <b>${fmt(totalExpense(filtered))}</b>.`;
  }

  /* ── Category spending (e.g. "food expenses", "how much food", "salary") ──
     MODIFY THIS: now searches ALL categories including income subcategories
     (Salary, Freelance, Business, Investment) since CATEGORY_ICONS covers them all */
  const allCategories = Object.keys(CATEGORY_ICONS);
  const foundCategory = allCategories.find(c => text.includes(c.toLowerCase()));
  if (foundCategory) {
    const month = parseMonthFromText(text);
    const year  = parseYearFromText(text);
    const filtered = filterByMonthYear(txns, month, year);
    const catTxns = filtered.filter(t => t.category === foundCategory && t.type === 'Expense');
    const total = catTxns.reduce((s,t) => s + Number(t.amount), 0);
    const period = month !== null ? `${MONTHS[month]} ${year}` : String(year);
    if (!catTxns.length) return `No ${foundCategory} expenses found for ${period}.`;
    return `You spent <b>${fmt(total)}</b> on <b>${foundCategory}</b> in ${period} across ${catTxns.length} transaction(s).`;
  }

  /* ── Transactions on a specific date ── */
  if (text.includes('transaction') && text.includes('on')) {
    // Try to parse day and month from text like "15 march 2025"
    const dayMatch = text.match(/\b(\d{1,2})\b/);
    const month = parseMonthFromText(text);
    const year  = parseYearFromText(text);
    if (dayMatch && month !== null) {
      const day     = dayMatch[1].padStart(2,'0');
      const monthStr = String(month + 1).padStart(2,'0');
      const dateStr  = `${year}-${monthStr}-${day}`;
      const dayTxns  = txns.filter(t => t.date === dateStr);
      if (!dayTxns.length) return `No transactions found on <b>${fmtDate(dateStr)}</b>.`;
      return `Transactions on <b>${fmtDate(dateStr)}</b>:<br>` + dayTxns.map(t =>
        `• ${CATEGORY_ICONS[t.category]} ${t.type}: <b>${fmt(t.amount)}</b> (${t.category}${t.message ? ' — ' + t.message : ''})`
      ).join('<br>');
    }
  }

  /* ── Show expenses for a month ── */
  if (text.includes('show') || text.includes('list')) {
    const month = parseMonthFromText(text);
    if (month !== null) {
      const year = parseYearFromText(text);
      const filtered = filterByMonthYear(txns, month, year)
                         .filter(t => t.type === 'Expense')
                         .sort((a,b) => new Date(b.date)-new Date(a.date));
      if (!filtered.length) return `No expenses found for ${MONTHS[month]} ${year}.`;
      return `Expenses for <b>${MONTHS[month]} ${year}</b>:<br>` + filtered.map(t =>
        `• ${CATEGORY_ICONS[t.category]} <b>${fmt(t.amount)}</b> — ${t.category} on ${fmtDate(t.date)}`
      ).join('<br>');
    }
  }

  /* ── Number of transactions ── */
  if (text.includes('how many') || text.includes('count')) {
    const month = parseMonthFromText(text);
    const year  = parseYearFromText(text);
    const filtered = filterByMonthYear(txns, month, year);
    const period = month !== null ? `${MONTHS[month]} ${year}` : String(year);
    return `You have <b>${filtered.length}</b> transaction(s) in ${period}.`;
  }

  /* ── Fallback / help ── */
  return `I didn't quite understand that. Try asking things like:<br>
    • "total income this month"<br>
    • "total expense March 2025"<br>
    • "highest expense"<br>
    • "balance"<br>
    • "recent expense"<br>
    • "how much did I spend on food in January 2025"<br>
    • "transactions on 15 March 2025"`;
}

/** Called when user hits Enter or the send button */
function sendChat() {
  const input = document.getElementById('chatbot-input');
  const text  = input.value.trim();
  if (!text) return;

  appendChatMsg(text, true);
  input.value = '';

  // Simulate a brief typing delay for realism
  setTimeout(() => {
    const response = getBotResponse(text);
    appendChatMsg(response, false);
  }, 300);
}

/* ══════════════════════════════════════
   14. CLOSE CALENDAR MODAL ON OUTSIDE CLICK
══════════════════════════════════════ */
document.getElementById('cal-modal')?.addEventListener('click', function(e) {
  if (e.target === this) closeCalModal();
});