/* storage.js — all LocalStorage access and JSON backup parsing lives here. */
window.SW = window.SW || {};
SW.storage = (() => {
  const KEY = 'spendwise.v1', THEME = 'spendwise.theme', CUR = 'spendwise.currency';

  /** Load saved transactions; corrupt data yields an empty list instead of crashing. */
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (err) { console.error('Could not read saved data', err); return []; }
  }
  /** Persist transactions. Returns false if the browser refuses (quota, private mode). */
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; }
    catch (err) { console.error('Could not save data', err); return false; }
  }
  const exportJSON = list => JSON.stringify({ app: 'SpendWise', version: 1, exportedAt: new Date().toISOString(), transactions: list }, null, 2);

  /** Parse and fully validate a backup file. Throws a readable Error if anything is wrong. */
  function parseBackup(text) {
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('That file is not valid JSON.'); }
    const arr = Array.isArray(data) ? data : data && data.transactions;
    if (!Array.isArray(arr)) throw new Error('No transactions found in this backup.');
    const clean = arr.map(t => SW.tx.normalize(t));
    if (clean.some(t => !t)) throw new Error('The backup contains invalid transactions, so nothing was restored.');
    return clean;
  }
  const pref = (k) => ({ get: () => localStorage.getItem(k), set: v => { try { localStorage.setItem(k, v); } catch {} } });
  return { load, save, exportJSON, parseBackup, theme: pref(THEME), currency: pref(CUR) };
})();
