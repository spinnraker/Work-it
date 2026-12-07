// Going heavier: the up/down arrows and the 4-week suggestion.

import { diffDays } from './dates.js';

// ---------- progression ----------

/** Step an interval length: 5 s steps up to 2 min, 15 s to 5 min, 30 s to 10 min, then whole minutes up to an hour. */
export function stepSeconds(v, dir, min = 15, max = 3600) {
  const step = (x) => (x < 120 ? 5 : x < 300 ? 15 : x < 600 ? 30 : 60);
  const next = dir > 0 ? v + step(v) : v - step(v - 1);
  return Math.min(max, Math.max(min, next));
}

/** Smallest sensible dumbbell jump for this weight. */
export function weightStep(w) {
  return w < 25 ? 2.5 : 5;
}

/**
 * What tapping the ↑/↓ arrow does. Weighted: next dumbbell up or down.
 * Bodyweight: 5 seconds more or less per interval.
 */
export function progress(item, dir) {
  const up = dir === 'up';
  if (item.weight) {
    const step = up ? weightStep(item.weight) : weightStep(item.weight - 0.01);
    const w = Math.max(0, item.weight + (up ? step : -step));
    return { weight: w > 0 ? w : null, seconds: item.seconds };
  }
  return { weight: null, seconds: Math.min(120, Math.max(15, item.seconds + (up ? 5 : -5))) };
}

export function trendFor(rating) {
  return rating === 'easy' ? 'up' : rating === 'hard' ? 'down' : null;
}

/** Which day to suggest next: the other one from the last completed workout. */

// ---------- 4-week weight progression ----------

export const PROGRESS_DAYS = 28;   // time at one weight before suggesting more
export const PROGRESS_MIN_WORKOUTS = 3;

/**
 * Suggest going heavier when a weighted interval has been done at its
 * current weight for 4 weeks. Worked out from history, nothing stored:
 *   - walk back through the workouts that did this exercise (by name) while
 *     they used the current weight; the oldest one is when this weight began
 *   - at least 3 of them, the first one 28+ days ago
 *   - not if the last one was rated too hard, the arrow already says go
 *     down, or "Not yet" was tapped (holdUntil)
 * Going up (or any weight change) starts a new run, so it asks again 4
 * weeks after that. Returns null or { since, days, weeks, workouts, to }.
 */
export function weightSuggestion(item, sessions, today) {
  if (!item || item.kind !== 'interval' || !item.weight) return null;
  if (item.trend === 'down') return null;
  if (item.holdUntil && today < item.holdUntil) return null;
  const runs = [];
  for (const x of sessions.slice().sort((a, b) => b.startedAt - a.startedAt)) {
    if (x.date > today) continue;
    const r = x.results.find((y) => y.name === item.name && y.section === 'block' && y.done > 0);
    if (!r) continue;
    if (r.weight !== item.weight) break;
    runs.push({ date: x.date, rating: r.rating });
  }
  if (runs.length < PROGRESS_MIN_WORKOUTS) return null;
  if (runs[0].rating === 'hard') return null;
  const since = runs[runs.length - 1].date;
  const days = diffDays(since, today);
  if (days < PROGRESS_DAYS) return null;
  return { since, days, weeks: Math.floor(days / 7), workouts: runs.length, to: progress(item, 'up').weight };
}
