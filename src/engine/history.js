// Stats from the log: workouts this week, streaks, cardio minutes, last weight used.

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

// ---------- cardio ----------

/** Weekly aerobic goal, in minutes (moderate effort). */
export const CARDIO_GOAL = 150;

/**
 * Cardio minutes this week (Monday to Sunday): rowing done in workouts, plus
 * cardio logged outside the app. Returns { app, other, total, goal }.
 */
export function cardioWeek(sessions, cardio, today) {
  const from = weekStart(today);
  const to = addDays(from, 6);
  const inWeek = (d) => d >= from && d <= to;
  const appSec = sessions.filter((s) => inWeek(s.date)).reduce((n, s) => n + s.results.reduce((m, r) => m + (r.cardioSec || 0), 0), 0);
  const other = (cardio || []).filter((c) => inWeek(c.date)).reduce((n, c) => n + c.minutes, 0);
  const app = Math.round(appSec / 60);
  return { app, other, total: app + other, goal: CARDIO_GOAL };
}
