/* transactions.js — transaction model: validation, CRUD, search/filter/sort, demo data. */
window.SW = window.SW || {};
SW.tx = (() => {
  const CATEGORIES = {
    income: ['Salary', 'Business', 'Freelance', 'Other'],
    expense: ['Food', 'Transport', 'Education', 'Shopping', 'Bills', 'Other']
  };
  let list = SW.storage.load().map(t => normalize(t)).filter(Boolean); // drop anything malformed
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const persist = () => SW.storage.save(list);

  function validDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number), dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }
  /** Returns an error message for bad input, or '' when valid. */
  function check(t) {
    if (!t || !CATEGORIES[t.type]) return 'Choose income or expense.';
    const amount = Number(t.amount);
    if (t.amount === '' || t.amount == null || !Number.isFinite(amount) || amount <= 0) return 'Enter an amount greater than zero.';
    if (amount > 1e12) return 'That amount is too large.';
    if (!CATEGORIES[t.type].includes(t.category)) return 'Pick a category.';
    if (!validDate(t.date)) return 'Enter a valid date.';
    return '';
  }
  /** Returns a cleaned transaction, or null if invalid. */
  function normalize(t) {
    if (check(t)) return null;
    return { id: String(t.id || uid()), type: t.type, amount: Math.round(Number(t.amount) * 100) / 100,
      category: t.category, date: t.date, description: String(t.description || '').trim().slice(0, 120) };
  }

  const all = () => list.slice();
  const get = id => list.find(t => t.id === id);

  function add(input) {
    const error = check(input); if (error) return { ok: false, error };
    list.push(normalize({ ...input, id: undefined }));
    return persist() ? { ok: true } : { ok: false, error: 'Browser storage is unavailable or full.' };
  }
  function update(id, input) {
    const error = check(input); if (error) return { ok: false, error };
    const i = list.findIndex(t => t.id === id); if (i < 0) return { ok: false, error: 'Transaction not found.' };
    list[i] = normalize({ ...input, id });
    return persist() ? { ok: true } : { ok: false, error: 'Browser storage is unavailable or full.' };
  }
  const remove = id => { list = list.filter(t => t.id !== id); persist(); };
  const replaceAll = arr => { list = arr.slice(); return persist(); };

  /** Search + filter + sort in one pass. */
  function query({ search = '', type = '', category = '', from = '', to = '', sort = 'date-desc' } = {}) {
    const q = search.trim().toLowerCase();
    const rows = list.filter(t => (!type || t.type === type) && (!category || t.category === category) &&
      (!from || t.date >= from) && (!to || t.date <= to) &&
      (!q || `${t.description} ${t.category} ${t.amount}`.toLowerCase().includes(q)));
    const [key, dir] = sort.split('-'), s = dir === 'asc' ? 1 : -1;
    return rows.sort((a, b) => s * (key === 'amount' ? a.amount - b.amount : a.date.localeCompare(b.date)));
  }

  /** Six months of realistic sample transactions ending today (seeded, so it is repeatable). */
  function demoData() {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const today = new Date(), out = [], pad = n => String(n).padStart(2, '0');
    const add = (y, m, d, type, category, amount, description) => {
      const date = `${y}-${pad(m + 1)}-${pad(d)}`;
      if (new Date(y, m, d) <= today) out.push(normalize({ type, category, amount, date, description }));
    };
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(today.getFullYear(), today.getMonth() - i, 1), y = dt.getFullYear(), m = dt.getMonth();
      add(y, m, 1, 'income', 'Salary', 3200 + Math.round(rnd() * 200), 'Monthly salary');
      if (rnd() > .35) add(y, m, 12, 'income', 'Freelance', 250 + Math.round(rnd() * 500), 'Freelance project');
      if (rnd() > .7) add(y, m, 20, 'income', 'Business', 150 + Math.round(rnd() * 300), 'Side sale');
      add(y, m, 3, 'expense', 'Bills', 900, 'Rent');
      add(y, m, 8, 'expense', 'Bills', 60 + Math.round(rnd() * 40), 'Electricity and internet');
      for (let k = 0; k < 4; k++) add(y, m, 5 + k * 7, 'expense', 'Food', +(30 + rnd() * 90).toFixed(2), 'Groceries');
      for (let k = 0; k < 3; k++) add(y, m, 6 + k * 9, 'expense', 'Transport', +(15 + rnd() * 40).toFixed(2), 'Fuel and rides');
      add(y, m, 15, 'expense', 'Shopping', +(40 + rnd() * 180).toFixed(2), 'Clothes and extras');
      if (rnd() > .5) add(y, m, 18, 'expense', 'Education', +(30 + rnd() * 100).toFixed(2), 'Course or books');
    }
    return out.filter(Boolean);
  }
  return { CATEGORIES, all, get, add, update, remove, replaceAll, query, normalize, demoData };
})();
