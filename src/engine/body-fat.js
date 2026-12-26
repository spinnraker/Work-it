// Body fat percentage: readings you type in, one per day.

import { isKey } from './clean.js';

export const FAT_MIN = 3;
export const FAT_MAX = 75;

/** "37.8", "37,8" or "37.8%" → 37.8. Null if it isn't a believable percentage. */
export function parseFat(v) {
  const t = String(v == null ? '' : v).trim().replace(/\s*%$/, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Math.round(Number(t) * 10) / 10;
  return n >= FAT_MIN && n <= FAT_MAX ? n : null;
}

/** Add a reading, oldest first. A second one on the same day replaces the first. */
export function addFat(list, date, value) {
  return [...list.filter((x) => x.date !== date), { date, value }].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Saved readings, validated. Unreadable ones go to counter.n. */
export function cleanFat(raw, counter) {
  let out = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    const value = x && isKey(x.date) ? parseFat(x.value) : null;
    if (value == null) counter.n++; else out = addFat(out, x.date, value);
  }
  return out;
}

/** The readings in the shape the progress chart draws, or null with none. */
export function fatProgress(list) {
  if (!list.length) return null;
  return { metric: 'fat', points: list, first: list[0].value, last: list[list.length - 1].value };
}
