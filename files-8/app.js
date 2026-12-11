/* app.js — UI wiring: navigation, rendering, forms, settings. Business logic lives in the other modules. */
(() => {
  'use strict';
  const { tx, analytics: an, storage } = SW;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TITLES = { dashboard: 'Dashboard', transactions: 'Transactions', reports: 'Reports', settings: 'Settings' };
  const state = { view: 'dashboard', editingId: null };
  const form = $('#txForm'), dialog = $('#txDialog');

  function toast(msg, isError) {
    const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toast.timer); toast.timer = setTimeout(() => (t.className = 'toast'), 2800);
  }

  /* ---------- Navigation & theme ---------- */
  function setView(v) {
    state.view = v;
    $$('.view').forEach(s => (s.hidden = s.id !== 'view-' + v));
    $$('.nav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    $('#pageTitle').textContent = TITLES[v];
    document.body.classList.remove('nav-open');
    render();
  }
  function applyTheme(t) { document.documentElement.dataset.theme = t; storage.theme.set(t); if (state.view === 'dashboard') render(); }

  /* ---------- Rendering ---------- */
  function renderDashboard() {
    const all = tx.all(), t = an.totals(all), cur = an.report(all, an.currentMonth());
    $('#cBalance').textContent = an.money(t.balance);
    $('#cIncome').textContent = an.money(t.income);
    $('#cExpense').textContent = an.money(t.expense);
    $('#cSavings').textContent = an.money(cur.savings);
    $('#cRate').textContent = cur.rate == null ? 'No income this month' : `${cur.rate.toFixed(0)}% of this month's income`;
    $('#monthOverview').textContent = `${an.monthLabel(cur.key, true)}: ${an.money(cur.income)} in, ${an.money(cur.expense)} out.`;
    $('#emptyState').hidden = all.length > 0;
    $('#recent').innerHTML = tx.query({ sort: 'date-desc' }).slice(0, 5).map(x =>
      `<li><span>${esc(x.description || x.category)}<small>${esc(x.category)} · ${esc(x.date)}</small></span>
       <b class="${x.type === 'income' ? 'pos' : 'neg'}">${x.type === 'income' ? '+' : '−'}${an.money(x.amount)}</b></li>`).join('') || '<li class="muted">No activity yet.</li>';
    $('#chartMsg').hidden = an.renderCharts(all);
  }

  function filters() {
    return { search: $('#fSearch').value, type: $('#fType').value, category: $('#fCat').value,
      from: $('#fFrom').value, to: $('#fTo').value, sort: $('#fSort').value };
  }
  function renderTransactions() {
    const rows = tx.query(filters());
    $('#txBody').innerHTML = rows.map(x => `<tr>
      <td>${esc(x.date)}</td><td class="desc">${esc(x.description || '—')}</td><td>${esc(x.category)}</td>
      <td class="r ${x.type === 'income' ? 'pos' : 'neg'}">${x.type === 'income' ? '+' : '−'}${an.money(x.amount)}</td>
      <td class="row-actions r"><button data-edit="${esc(x.id)}">Edit</button><button class="del" data-del="${esc(x.id)}">Delete</button></td></tr>`).join('');
    $('#txEmpty').hidden = rows.length > 0;
  }

  function renderReport() {
    const rep = an.report(tx.all(), $('#rMonth').value || an.currentMonth());
    $('#rIncome').textContent = an.money(rep.income);
    $('#rExpense').textContent = an.money(rep.expense);
    $('#rSavings').textContent = an.money(rep.savings);
    $('#rRate').textContent = rep.rate == null ? 'No income this month' : `${rep.rate.toFixed(0)}% savings rate`;
    $('#rTop').textContent = rep.top ? rep.top[0] : '—';
    $('#rTopAmt').textContent = rep.top ? an.money(rep.top[1]) : 'No expenses this month';
    $('#rCats').innerHTML = rep.cats.map(([c, v]) => `<li><div class="top"><span>${esc(c)}</span><b>${an.money(v)}</b></div>
      <div class="track"><div class="fill" style="width:${(v / rep.expense * 100).toFixed(1)}%"></div></div></li>`).join('') || '<li class="muted">No expenses recorded this month.</li>';
    return rep;
  }
  function render() { ({ dashboard: renderDashboard, transactions: renderTransactions, reports: renderReport }[state.view] || (() => {}))(); }

  /* ---------- Add / edit dialog ---------- */
  function fillCategories(type, selected) {
    form.category.innerHTML = '<option value="">Select…</option>' + tx.CATEGORIES[type].map(c => `<option${c === selected ? ' selected' : ''}>${c}</option>`).join('');
  }
  function openForm(id) {
    state.editingId = id || null;
    const t = id ? tx.get(id) : { type: 'expense', amount: '', category: '', date: an.today(), description: '' };
    form.type.value = t.type; form.amount.value = t.amount; form.date.value = t.date; form.description.value = t.description;
    fillCategories(t.type, t.category);
    $('#dlgTitle').textContent = id ? 'Edit transaction' : 'Add transaction';
    $('#formError').textContent = '';
    dialog.showModal(); form.amount.focus();
  }
  form.addEventListener('change', e => { if (e.target.name === 'type') fillCategories(e.target.value, ''); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = { type: form.type.value, amount: form.amount.value, category: form.category.value, date: form.date.value, description: form.description.value };
    const res = state.editingId ? tx.update(state.editingId, data) : tx.add(data);
    if (!res.ok) { $('#formError').textContent = res.error; return; }
    dialog.close(); toast(state.editingId ? 'Changes saved' : 'Transaction added'); render();
  });
  $('#cancelBtn').addEventListener('click', () => dialog.close());

  /* ---------- Settings actions ---------- */
  const download = (name, text, mime) => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: mime })), download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  function loadDemo() {
    if (tx.all().length && !confirm('Loading demo data replaces your current transactions. Continue?')) return;
    tx.replaceAll(tx.demoData()); toast('Demo data loaded'); render();
  }

  /* ---------- Event wiring ---------- */
  $$('.nav button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  $('#menuBtn').addEventListener('click', () => document.body.classList.add('nav-open'));
  $('#scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
  $('#themeBtn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  $('#addBtn').addEventListener('click', () => openForm());
  $$('[data-action="demo"]').forEach(b => b.addEventListener('click', loadDemo));

  ['fSearch', 'fType', 'fCat', 'fFrom', 'fTo', 'fSort'].forEach(id => $('#' + id).addEventListener('input', renderTransactions));
  $('#fReset').addEventListener('click', () => { $$('.filters input,.filters select', $('#view-transactions')).forEach(el => (el.value = el.id === 'fSort' ? 'date-desc' : '')); renderTransactions(); });
  $('#txBody').addEventListener('click', e => {
    const edit = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
    if (edit) openForm(edit.dataset.edit);
    if (del && confirm('Delete this transaction?')) { tx.remove(del.dataset.del); toast('Transaction deleted'); render(); }
  });

  $('#rMonth').addEventListener('input', renderReport);
  $('#csvBtn').addEventListener('click', () => {
    const rep = renderReport();
    if (!rep.rows.length) return toast('No transactions in this month to export', true);
    download(`spendwise-${rep.key}.csv`, an.toCSV(rep), 'text/csv;charset=utf-8');
  });

  $('#currency').addEventListener('change', e => { storage.currency.set(e.target.value); toast('Currency updated'); });
  $('#backupBtn').addEventListener('click', () => download(`spendwise-backup-${an.today()}.json`, storage.exportJSON(tx.all()), 'application/json'));
  $('#restoreBtn').addEventListener('click', () => $('#restoreFile').click());
  $('#restoreFile').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const list = storage.parseBackup(await file.text());
      if (!confirm(`Restore ${list.length} transactions? This replaces your current data.`)) return;
      tx.replaceAll(list); toast('Backup restored'); render();
    } catch (err) { toast(err.message, true); }
  });
  $('#clearBtn').addEventListener('click', () => {
    if (confirm('Delete ALL transactions? This cannot be undone.')) { tx.replaceAll([]); toast('All data deleted'); render(); }
  });

  /* ---------- Init ---------- */
  $('#fCat').innerHTML = '<option value="">All categories</option>' + [...new Set([...tx.CATEGORIES.income, ...tx.CATEGORIES.expense])].map(c => `<option>${c}</option>`).join('');
  $('#rMonth').value = an.currentMonth();
  $('#currency').value = storage.currency.get() || 'USD';
  render();
})();
