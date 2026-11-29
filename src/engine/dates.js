// Calendar dates as local YYYY-MM-DD keys.

// ---------- dates (local calendar days as YYYY-MM-DD) ----------

export const pad = (n) => String(n).padStart(2, '0');

export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function diffDays(a, b) {
  const da = fromKey(a);
  const db = fromKey(b);
  return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) - Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86400000);
}

/** Monday = 0 … Sunday = 6 */
export function weekday(key) {
  return (fromKey(key).getDay() + 6) % 7;
}

export function weekStart(key) {
  return addDays(key, -weekday(key));
}
