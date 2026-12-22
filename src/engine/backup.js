// When to remind you to back up.

import { addDays, diffDays, toKey } from './dates.js';

// ---------- backup reminder ----------

export const BACKUP_DAYS = 28;       // after a backup
export const FIRST_BACKUP_DAYS = 14; // when there has never been one
export const BACKUP_MIN_WORKOUTS = 3;
export const BACKUP_SNOOZE_DAYS = 7;

/**
 * { at, days, count, due }: when the last backup was (ms, or null), days since,
 * workouts logged since, and whether to remind. Never for fewer than 3 workouts.
 */
export function backupStatus(state, today) {
  const { at, snoozeUntil } = state.backup || { at: null, snoozeUntil: null };
  const since = state.sessions.filter((s) => (s.endedAt || s.startedAt) > (at || 0));
  const days = at ? diffDays(toKey(new Date(at)), today) : null;
  const oldest = since.reduce((a, s) => (!a || s.date < a ? s.date : a), null);
  const waited = at ? days >= BACKUP_DAYS : !!oldest && diffDays(oldest, today) >= FIRST_BACKUP_DAYS;
  return { at, days, count: since.length, due: since.length >= BACKUP_MIN_WORKOUTS && waited && !(snoozeUntil && today < snoozeUntil) };
}

export const snoozeBackup = (today) => addDays(today, BACKUP_SNOOZE_DAYS);
