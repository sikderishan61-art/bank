/* analytics.js — pure calculations (totals, monthly series, reports, CSV) and Chart.js rendering. */
window.SW = window.SW || {};
SW.analytics = (() => {
  const r2 = n => Math.round(n * 100) / 100;
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const currentMonth = () => today().slice(0, 7);

  function money(n) {
    const cur = SW.storage.currency.get() || 'USD';
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur }).format(n); }
    catch { return n.toFixed(2); }
  }
  function monthLabel(key, long) {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, long ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' });
  }
  function totals(list) {
    let income = 0, expense = 0;
    for (const t of list) t.type === 'income' ? income += t.amount : expense += t.amount;
    return { income: r2(income), expense: r2(expense), balance: r2(income - expense) };
  }
  /** Last n calendar months (oldest first), including months with no activity. */
  function monthly(list, n = 6) {
    const now = new Date(), rows = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1), key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      const t = totals(list.filter(x => x.date.startsWith(key)));
      rows.push({ key, income: t.income, expense: t.expense, savings: t.balance });
    }
    return rows;
  }
  /** [[category, total], …] for one transaction type, largest first. */
  function byCategory(list, type = 'expense') {
    const map = {};
    for (const t of list) if (t.type === type) map[t.category] = (map[t.category] || 0) + t.amount;
    return Object.entries(map).map(([c, v]) => [c, r2(v)]).sort((a, b) => b[1] - a[1]);
  }
  /** Everything the Reports view needs for one month ("YYYY-MM"). */
  function report(list, key) {
    const rows = list.filter(t => t.date.startsWith(key)), t = totals(rows), cats = byCategory(rows);
    return { key, rows, income: t.income, expense: t.expense, savings: t.balance,
      rate: t.income > 0 ? (t.balance / t.income) * 100 : null, cats, top: cats[0] || null };
  }
  /** CSV with formula-injection protection (cells starting with = + - @ are prefixed). */
  function toCSV(rep) {
    const cell = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [['Date', 'Type', 'Category', 'Description', 'Amount']];
    rep.rows.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(t => lines.push([t.date, t.type, t.category, t.description, t.amount.toFixed(2)]));
    lines.push([], ['Summary', rep.key], ['Income', '', '', '', rep.income.toFixed(2)], ['Expenses', '', '', '', rep.expense.toFixed(2)], ['Savings', '', '', '', rep.savings.toFixed(2)]);
    if (rep.top) lines.push(['Top category', rep.top[0], '', '', rep.top[1].toFixed(2)]);
    return lines.map(r => r.map(cell).join(',')).join('\r\n');
  }

  /* ---------- Charts (Chart.js). Instances are reused so updates animate smoothly. ---------- */
  const charts = {}, PALETTE = ['#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#ff453a', '#64d2ff'];
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  function draw(id, type, data, extra = {}) {
    if (typeof Chart === 'undefined') return false;
    const text = css('--muted'), grid = css('--line');
    const scales = type === 'doughnut' ? {} : { x: { ticks: { color: text }, grid: { display: false } }, y: { ticks: { color: text }, grid: { color: grid } } };
    const options = { responsive: true, maintainAspectRatio: false, scales,
      plugins: { legend: { labels: { color: text, usePointStyle: true } }, tooltip: { callbacks: { label: c => ` ${c.label || c.dataset.label}: ${money(c.parsed.y ?? c.parsed)}` } } }, ...extra };
    if (charts[id]) { charts[id].data = data; charts[id].options = options; charts[id].update(); }
    else charts[id] = new Chart(document.getElementById(id), { type, data, options });
    return true;
  }
  function renderCharts(list) {
    const m = monthly(list), labels = m.map(x => monthLabel(x.key)), pos = css('--pos'), neg = css('--neg');
    const ok = draw('chBar', 'bar', { labels, datasets: [
      { label: 'Income', data: m.map(x => x.income), backgroundColor: pos, borderRadius: 6 },
      { label: 'Expenses', data: m.map(x => x.expense), backgroundColor: neg, borderRadius: 6 }] });
    const cats = byCategory(list);
    draw('chPie', 'doughnut', { labels: cats.map(c => c[0]), datasets: [{ data: cats.map(c => c[1]), backgroundColor: PALETTE, borderColor: css('--surface'), borderWidth: 3 }] }, { cutout: '62%' });
    draw('chLine', 'line', { labels, datasets: [{ label: 'Savings', data: m.map(x => x.savings), borderColor: css('--accent'), backgroundColor: css('--accent') + '22', fill: true, tension: .35, pointRadius: 4 }] });
    return ok;
  }
  return { today, currentMonth, money, monthLabel, totals, monthly, byCategory, report, toCSV, renderCharts, r2 };
})();
