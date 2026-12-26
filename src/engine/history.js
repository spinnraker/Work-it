// Stats from the log: workouts this week, streaks, last weight used.

import { addDays, weekStart } from './dates.js';

// ---------- history ----------

export function workoutDays(sessions) {
  return new Set(sessions.filter((s) => s.status === 'completed' || s.completionPct >= 50).map((s) => s.date));
}

/** Consecutive weeks (Mon–Sun) with at least `perWeek` workouts, ending this week (or last, if this one isn't there yet). */
export function weekStreak(sessions, today, perWeek = 2) {
  const days = workoutDays(sessions);
  const count = (ws) => { let n = 0; for (let i = 0; i < 7; i++) if (days.has(addDays(ws, i))) n++; return n; };
  let ws = weekStart(today);
  if (count(ws) < perWeek) ws = addDays(ws, -7);
  let n = 0;
  while (count(ws) >= perWeek) { n++; ws = addDays(ws, -7); }
  return n;
}

/** Seconds of any workout that keep the daily streak going, even if it was cut short. */
export const DAY_SECONDS = 300;

/** Days in a row with a workout (at least half done, or 5 minutes), ending today, or yesterday if today isn't done yet. */
export function dayStreak(sessions, today) {
  const days = workoutDays(sessions);
  for (const s of sessions) if (s.durationSec >= DAY_SECONDS) days.add(s.date);
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function weekCount(sessions, today) {
  const ws = weekStart(today);
  const days = workoutDays(sessions);
  let n = 0;
  for (let i = 0; i < 7; i++) if (days.has(addDays(ws, i))) n++;
  return n;
}

/** Last weight used for an exercise name, from history. */
export function lastWeight(sessions, name) {
  const s = sessions.slice().sort((a, b) => b.startedAt - a.startedAt);
  for (const x of s) {
    const r = x.results.find((y) => y.name === name && y.done > 0);
    if (r) return { weight: r.weight, date: x.date };
  }
  return null;
}
