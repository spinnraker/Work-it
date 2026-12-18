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

// ---------- building muscle: automatic load changes ----------
//
// Muscle grows from sets taken close to failure with a load that keeps going
// up over time (progressive overload). So the after-workout rating is "reps in
// reserve": how many more you could have done at the end of the interval.
//   easy  = 3+ left   → too light: go up now
//   right = 1–2 left  → the target zone: go up after 2 workouts in a row here
//   hard  = 0 left, form broke or couldn't finish → repeat; go down if it
//           happens twice in a row at this weight
// Weighted: the next dumbbell; bodyweight: 5 seconds more or less.

export const GOAL = 'muscle';

/** The last rated result for this exercise before this workout, if it was at the same weight. */
function lastAtWeight(item, earlier) {
  for (const x of earlier.slice().sort((a, b) => b.startedAt - a.startedAt)) {
    const r = x.results.find((y) => y.name === item.name && y.section === 'block' && y.done > 0);
    if (!r) continue;
    if ((r.weight || null) !== (item.weight || null)) return null;
    if (r.rating) return r;
  }
  return null;
}

/**
 * What changes for next time, from today's rating and the last one at this
 * weight. `earlier`: sessions before this one. Returns null (keep it) or
 * { dir, why, weight, seconds }.
 */
export function loadChange(item, rating, earlier) {
  if (!item || item.kind !== 'interval' || !rating) return null;
  const prev = lastAtWeight(item, earlier);
  let dir = null;
  let why = '';
  if (rating === 'easy') { dir = 'up'; why = '3+ reps left'; }
  else if (rating === 'right' && prev && (prev.rating === 'right' || prev.rating === 'easy')) { dir = 'up'; why = '2 workouts in a row at 1–2 left'; }
  else if (rating === 'hard' && prev && prev.rating === 'hard') { dir = 'down'; why = 'too hard twice in a row'; }
  if (!dir) return null;
  const p = progress(item, dir);
  if (p.weight === (item.weight || null) && p.seconds === item.seconds) return null;
  return { dir, why, weight: p.weight, seconds: p.seconds };
}

/** Blocks that aren't strength work: warm-ups, jumps, rowing, the AMRAP, Mobility. They aren't rated or adjusted. */
const NOT_RATED = /^(flow-|jumps-|cardio-|c-warm$|c-sprint$|c-amrap$|i-warm$|i-row$|z-row$|m-)/;

/** Whether an exercise in a routine gets a reps-in-reserve rating (and automatic load changes). */
export function rateable(day, itemId) {
  if (!day) return false;
  const b = day.blocks.find((x) => x.items.some((it) => it.id === itemId));
  if (!b || NOT_RATED.test(b.id)) return false;
  const it = b.items.find((x) => x.id === itemId);
  return it.kind === 'interval' && !it.cardio;
}

/** The results of a workout that get rated, in order (the review's rows). */
export function ratedResults(session, day) {
  return session.results.filter((r) => r.section === 'block' && r.done > 0 && rateable(day, r.id));
}
