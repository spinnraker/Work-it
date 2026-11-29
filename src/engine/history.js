// Stats from the log: streaks, muscles worked, last weight used.

import { addDays, weekStart } from './dates.js';
import { MUSCLES, MUSCLE_IDS } from './muscles.js';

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

/**
 * For each muscle: when it was last worked and how many times in the last 7 days.
 * A muscle counts when at least one interval or stretch for it was done.
 */
export function muscleReport(sessions, today) {
  const from = addDays(today, -6);
  const out = {};
  for (const id of MUSCLE_IDS) out[id] = { id, name: MUSCLES[id].name, last: null, week: 0, sets: 0 };
  const seenDay = {};
  for (const s of sessions) {
    for (const r of s.results) {
      if (!r.done) continue;
      for (const m of r.muscles) {
        const o = out[m];
        if (!o) continue;
        if (!o.last || s.date > o.last) o.last = s.date;
        if (s.date >= from && s.date <= today) {
          o.sets += r.section === 'block' ? r.done : 0;
          const k = `${m}|${s.date}`;
          if (!seenDay[k]) { seenDay[k] = true; o.week++; }
        }
      }
    }
  }
  return out;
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
