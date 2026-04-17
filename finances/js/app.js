/* ============================
   Finances App — Main Logic
   ============================ */

'use strict';

// ---- Data ----
const STORAGE_KEY = 'finances_data_v1';

const CATEGORIES = [
  { id: 'food',        label: 'Food',      emoji: '🍔', color: '#FF9F0A' },
  { id: 'transport',  label: 'Transport',  emoji: '🚗', color: '#0A84FF' },
  { id: 'shopping',   label: 'Shopping',   emoji: '🛍️', color: '#FF375F' },
  { id: 'health',     label: 'Health',     emoji: '💊', color: '#30D158' },
  { id: 'housing',    label: 'Housing',    emoji: '🏠', color: '#5E5CE6' },
  { id: 'entertain',  label: 'Fun',        emoji: '🎮', color: '#BF5AF2' },
  { id: 'education',  label: 'Education',  emoji: '📚', color: '#5AC8FA' },
  { id: 'salary',     label: 'Salary',     emoji: '💼', color: '#30D158' },
  { id: 'investment', label: 'Invest',     emoji: '📈', color: '#FF9F0A' },
  { id: 'other',      label: 'Other',      emoji: '💡', color: '#8E8E93' },
];

function defaultData() { return { transactions: [], budgets: {}, currency: '$' }; }

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaultData(), ...JSON.parse(raw) };
  } catch (_) {}
  return defaultData();
}

let state = loadData();
function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

// ---- Helpers ----
function fmt(amount) {
  const n = Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${state.currency}${n}`;
}

function todayISO() { return new Date().toISOString().slice(0, 10); }

function parseLocalDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatGroupDate(iso) {
  const d = parseLocalDate(iso);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.getTime() === today.getTime()) return 'Today';
  if (d.getTime() === yesterday.getTime()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatShortDate(iso) {
  return parseLocalDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getCat(id) { return CATEGORIES.find(c => c.id === id) || CATEGORIES[CATEGORIES.length - 1]; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthTransactions() {
  const mk = currentMonthKey();
  return state.transactions.filter(t => t.date.startsWith(mk));
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function el(id) { return document.getElementById(id); }

// ---- Sheet / Dialog ----
function openSheet(id) {
  el('sheet-overlay').classList.add('open');
  el(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeAllSheets() {
  el('sheet-overlay').classList.remove('open');
  document.querySelectorAll('.bottom-sheet').forEach(s => s.classList.remove('open'));
  document.body.style.overflow = '';
}

function openDialog(title, msg, confirmLabel, onConfirm) {
  el('dialog-title').textContent = title;
  el('dialog-msg').textContent = msg;
  el('dialog-confirm').textContent = confirmLabel;
  el('dialog-overlay').classList.add('open');
  el('dialog-confirm').onclick = () => { el('dialog-overlay').classList.remove('open'); onConfirm(); };
}

function closeDialog() { el('dialog-overlay').classList.remove('open'); }

// ---- Render: Dashboard ----
function renderDashboard() {
  const txs = monthTransactions();
  const income  = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const allIncome  = state.transactions.filter(t => t.type === 'income').reduce((s, t)  => s + t.amount, 0);
  const allExpense = state.transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = allIncome - allExpense;

  el('dash-balance').textContent  = fmt(balance);
  el('dash-income').textContent   = fmt(income);
  el('dash-expenses').textContent = fmt(expenses);
  el('dash-month-label').textContent = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  renderDonut(txs);

  const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const list = el('dash-recent-list');
  list.innerHTML = recent.length
    ? recent.map(t => txItemHTML(t, true)).join('')
    : '<div class="empty-state small"><p>No transactions yet</p></div>';
}

function renderDonut(txs) {
  const canvas = el('donut-chart');
  const ctx = canvas.getContext('2d');
  const expenseTxs = txs.filter(t => t.type === 'expense');
  const total = expenseTxs.reduce((s, t) => s + t.amount, 0);

  el('donut-total').textContent = fmt(total);

  const catTotals = {};
  expenseTxs.forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + t.amount; });
  const segments = Object.entries(catTotals)
    .map(([catId, amount]) => ({ catId, amount, ...getCat(catId) }))
    .sort((a, b) => b.amount - a.amount);

  const size = 160, cx = 80, cy = 80, outerR = 68, innerR = 46;
  ctx.clearRect(0, 0, size, size);

  if (!segments.length) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill('evenodd');
  } else {
    let angle = -Math.PI / 2;
    const gap = segments.length > 1 ? 0.05 : 0;
    segments.forEach(seg => {
      const slice = (seg.amount / total) * (Math.PI * 2 - gap * segments.length);
      ctx.beginPath();
      ctx.moveTo(cx + outerR * Math.cos(angle), cy + outerR * Math.sin(angle));
      ctx.arc(cx, cy, outerR, angle, angle + slice);
      ctx.arc(cx, cy, innerR, angle + slice, angle, true);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      angle += slice + gap;
    });
  }

  el('chart-legend').innerHTML = segments.slice(0, 6).map(s =>
    `<div class="legend-item"><div class="legend-dot" style="background:${s.color}"></div>${s.label}</div>`
  ).join('');
}

// ---- Render: Transactions ----
function txItemHTML(tx, compact) {
  const cat  = getCat(tx.category);
  const sign = tx.type === 'income' ? '+' : '-';
  return `
    <div class="transaction-item" data-id="${tx.id}" role="button" tabindex="0">
      <div class="tx-icon" style="background:${cat.color}22">${cat.emoji}</div>
      <div class="tx-info">
        <div class="tx-desc">${escHtml(tx.description || cat.label)}</div>
        <div class="tx-cat">${cat.label}${tx.note ? ' · ' + escHtml(tx.note) : ''}</div>
      </div>
      <div>
        <div class="tx-amount ${tx.type}">${sign}${fmt(tx.amount)}</div>
        ${compact ? `<div class="tx-date-small">${formatShortDate(tx.date)}</div>` : ''}
      </div>
    </div>`;
}

let txFilter = 'all';
let txSearch = '';

function renderTransactions() {
  const container = el('transaction-list-full');
  let txs = [...state.transactions];
  if (txFilter !== 'all') txs = txs.filter(t => t.type === txFilter);
  if (txSearch) {
    const q = txSearch.toLowerCase();
    txs = txs.filter(t =>
      (t.description || '').toLowerCase().includes(q) ||
      getCat(t.category).label.toLowerCase().includes(q) ||
      (t.note || '').toLowerCase().includes(q)
    );
  }
  txs.sort((a, b) => b.date.localeCompare(a.date));

  if (!txs.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-icon"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div><p>No transactions found</p></div>';
    return;
  }

  const groups = {};
  txs.forEach(t => { (groups[t.date] = groups[t.date] || []).push(t); });

  container.innerHTML = Object.entries(groups).map(([date, list]) =>
    `<div class="transaction-group-label">${formatGroupDate(date)}</div>` +
    list.map(t => txItemHTML(t, false)).join('')
  ).join('');
}

// ---- Render: Budget ----
function renderBudget() {
  const txs = monthTransactions();
  const budgets = state.budgets;
  const keys = Object.keys(budgets);

  const totalLimit = keys.reduce((s, k) => s + budgets[k], 0);
  const totalSpent = keys.reduce((s, k) =>
    s + txs.filter(t => t.type === 'expense' && t.category === k).reduce((a, t) => a + t.amount, 0), 0);

  el('budget-total-limit').textContent = fmt(totalLimit);
  el('budget-spent-label').textContent = `${fmt(totalSpent)} spent`;
  el('budget-left-label').textContent  = `${fmt(Math.max(0, totalLimit - totalSpent))} left`;

  const pct = totalLimit > 0 ? Math.min(100, (totalSpent / totalLimit) * 100) : 0;
  const bar = el('budget-overall-bar');
  bar.style.width = pct + '%';
  bar.style.background = pct >= 90 ? 'var(--red)' : pct >= 70 ? 'var(--orange)' : 'var(--blue)';

  const list = el('budget-list');
  const empty = el('budget-empty');

  if (!keys.length) { list.innerHTML = ''; empty.style.display = 'flex'; return; }
  empty.style.display = 'none';

  list.innerHTML = keys.map(catId => {
    const cat   = getCat(catId);
    const limit = budgets[catId];
    const spent = txs.filter(t => t.type === 'expense' && t.category === catId).reduce((s, t) => s + t.amount, 0);
    const p     = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
    const color = p >= 90 ? 'var(--red)' : p >= 70 ? 'var(--orange)' : cat.color;
    return `
      <div class="budget-item" data-cat="${catId}">
        <div class="budget-item-header">
          <div class="budget-cat-icon" style="background:${cat.color}22">${cat.emoji}</div>
          <div class="budget-cat-info">
            <div class="budget-cat-name">${cat.label}</div>
            <div class="budget-cat-spent">${fmt(spent)} of ${fmt(limit)}</div>
          </div>
          <div class="budget-cat-limit">${Math.round(p)}%</div>
        </div>
        <div class="budget-progress-bg">
          <div class="budget-progress-fill" style="width:${p}%;background:${color}"></div>
        </div>
      </div>`;
  }).join('');
}

function renderAll() { renderDashboard(); renderTransactions(); renderBudget(); }

// ---- Category grid builder ----
function buildCategoryGrid(gridEl, selectedId, filterFn) {
  const cats = filterFn ? CATEGORIES.filter(filterFn) : CATEGORIES;
  gridEl.innerHTML = cats.map(c =>
    `<button class="cat-btn${c.id === selectedId ? ' selected' : ''}" data-cat="${c.id}" type="button">
       <span class="cat-emoji">${c.emoji}</span>
       <span class="cat-name">${c.label}</span>
     </button>`
  ).join('');
  gridEl.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      gridEl.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
  });
}

function getSelectedCat(gridEl) {
  const sel = gridEl.querySelector('.cat-btn.selected');
  return sel ? sel.dataset.cat : CATEGORIES[0].id;
}

// ---- Transaction Sheet ----
let formType = 'expense';

function openAddTransaction() {
  formType = 'expense';
  el('sheet-title').textContent = 'Add Transaction';
  el('form-edit-id').value = '';
  el('form-amount').value = '';
  el('form-description').value = '';
  el('form-note').value = '';
  el('form-date').value = todayISO();
  el('form-currency-symbol').textContent = state.currency;
  el('form-delete').style.display = 'none';

  document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === 'expense'));
  buildCategoryGrid(el('category-grid'), 'food');
  openSheet('transaction-sheet');
  setTimeout(() => el('form-amount').focus(), 350);
}

function openEditTransaction(id) {
  const tx = state.transactions.find(t => t.id === id);
  if (!tx) return;
  formType = tx.type;

  el('sheet-title').textContent = 'Edit Transaction';
  el('form-edit-id').value = id;
  el('form-amount').value = tx.amount;
  el('form-description').value = tx.description || '';
  el('form-note').value = tx.note || '';
  el('form-date').value = tx.date;
  el('form-currency-symbol').textContent = state.currency;
  el('form-delete').style.display = 'block';

  document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === tx.type));
  buildCategoryGrid(el('category-grid'), tx.category);
  openSheet('transaction-sheet');
}

function saveTransaction() {
  const amount = parseFloat(el('form-amount').value);
  if (!amount || amount <= 0) {
    el('form-amount').style.color = 'var(--red)';
    setTimeout(() => el('form-amount').style.color = '', 800);
    el('form-amount').focus();
    return;
  }
  const description = el('form-description').value.trim();
  const note        = el('form-note').value.trim();
  const date        = el('form-date').value || todayISO();
  const category    = getSelectedCat(el('category-grid'));
  const editId      = el('form-edit-id').value;

  if (editId) {
    const tx = state.transactions.find(t => t.id === editId);
    if (tx) Object.assign(tx, { amount, description, note, date, category, type: formType });
  } else {
    state.transactions.unshift({ id: uid(), type: formType, amount, description, note, date, category });
  }

  saveData();
  closeAllSheets();
  renderAll();
}

function deleteTransaction(id) {
  openDialog('Delete Transaction', 'This transaction will be permanently deleted.', 'Delete', () => {
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveData();
    closeAllSheets();
    renderAll();
  });
}

// ---- Budget Sheet ----
function openAddBudget() {
  el('budget-edit-category').value = '';
  el('budget-amount').value = '';
  el('budget-currency-symbol').textContent = state.currency;
  buildCategoryGrid(el('budget-category-grid'), 'food', c => c.id !== 'salary' && c.id !== 'investment');
  openSheet('budget-sheet');
}

function openEditBudget(catId) {
  el('budget-edit-category').value = catId;
  el('budget-amount').value = state.budgets[catId] || '';
  el('budget-currency-symbol').textContent = state.currency;
  buildCategoryGrid(el('budget-category-grid'), catId, c => c.id !== 'salary' && c.id !== 'investment');
  openSheet('budget-sheet');
}

function saveBudget() {
  const amount = parseFloat(el('budget-amount').value);
  if (!amount || amount <= 0) { el('budget-amount').focus(); return; }
  const catId = getSelectedCat(el('budget-category-grid'));
  state.budgets[catId] = amount;
  saveData();
  closeAllSheets();
  renderBudget();
}

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  // Inject delete button into sheet form
  const form = document.querySelector('#transaction-sheet .sheet-form');
  const deleteBtn = document.createElement('button');
  deleteBtn.id = 'form-delete';
  deleteBtn.type = 'button';
  deleteBtn.textContent = 'Delete Transaction';
  deleteBtn.style.cssText = [
    'width:100%', 'margin-top:8px', 'padding:14px',
    'background:rgba(255,69,58,0.12)', 'border:none', 'border-radius:12px',
    'color:var(--red)', 'font-size:16px', 'font-weight:600',
    'cursor:pointer', 'font-family:var(--font)', 'display:none',
  ].join(';');
  deleteBtn.addEventListener('click', () => {
    const id = el('form-edit-id').value;
    if (id) deleteTransaction(id);
  });
  form.appendChild(deleteBtn);

  // Tab bar
  document.querySelectorAll('.tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-item').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
      el('tab-' + btn.dataset.tab).classList.add('active');
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
    });
  });

  // Dashboard
  el('btn-add-quick').addEventListener('click', openAddTransaction);
  el('btn-see-all').addEventListener('click', () => {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-item').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
    el('tab-transactions').classList.add('active');
    document.querySelector('.tab-item[data-tab="transactions"]').classList.add('active');
  });
  el('dash-recent-list').addEventListener('click', e => {
    const item = e.target.closest('.transaction-item');
    if (item) openEditTransaction(item.dataset.id);
  });

  // Transactions tab
  el('btn-add-transaction').addEventListener('click', openAddTransaction);
  el('transaction-list-full').addEventListener('click', e => {
    const item = e.target.closest('.transaction-item');
    if (item) openEditTransaction(item.dataset.id);
  });
  el('search-input').addEventListener('input', e => { txSearch = e.target.value; renderTransactions(); });
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      txFilter = chip.dataset.filter;
      renderTransactions();
    });
  });

  // Transaction sheet controls
  el('sheet-overlay').addEventListener('click', closeAllSheets);
  el('sheet-cancel').addEventListener('click', closeAllSheets);
  el('sheet-save').addEventListener('click', saveTransaction);
  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      formType = btn.dataset.type;
      buildCategoryGrid(el('category-grid'), formType === 'income' ? 'salary' : 'food');
    });
  });

  // Budget tab
  el('btn-add-budget').addEventListener('click', openAddBudget);
  el('btn-add-budget-empty').addEventListener('click', openAddBudget);
  el('budget-list').addEventListener('click', e => {
    const item = e.target.closest('.budget-item');
    if (item) openEditBudget(item.dataset.cat);
  });

  // Budget sheet controls
  el('budget-cancel').addEventListener('click', closeAllSheets);
  el('budget-save').addEventListener('click', saveBudget);

  // Dialog
  el('dialog-cancel').addEventListener('click', closeDialog);

  // Settings
  const currSel = el('currency-select');
  currSel.value = state.currency;
  currSel.addEventListener('change', () => {
    state.currency = currSel.value;
    saveData();
    document.querySelectorAll('.amount-currency-symbol').forEach(s => s.textContent = state.currency);
    renderAll();
  });

  el('btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob), download: 'finances-export.json'
    });
    a.click(); URL.revokeObjectURL(a.href);
  });

  el('btn-reset').addEventListener('click', () => {
    openDialog('Reset All Data', 'All transactions and budgets will be permanently deleted. This cannot be undone.', 'Reset', () => {
      state = defaultData();
      saveData();
      const currSel = el('currency-select');
      currSel.value = state.currency;
      renderAll();
    });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeAllSheets(); closeDialog(); }
  });

  renderAll();
});
