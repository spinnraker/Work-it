// Going heavier: the up/down arrows and the 4-week suggestion.

import { diffDays } from './dates.js';

// ---------- progression ----------

/** Step an interval length: 5 s steps up to 2 min, 15 s to 5 min, 30 s to 10 min, then whole minutes up to an hour. */
export function stepSeconds(v, dir, min = 15, max = 3600) {
  const step = (x) => (x < 120 ? 5 : x < 300 ? 15 : x < 600 ? 30 : 60);
  const next = dir > 0 ? v + step(v) : v - step(v - 1);
  return Math.min(max, Math.max(min, next));
}

/** Smallest sensible dumbbell jump for this weight (used when no weights are listed in Settings). */
export function weightStep(w) {
  return w < 25 ? 2.5 : 5;
}

// ---------- the weights you own ----------

export const DEFAULT_DUMBBELLS = [3, 5, 8, 10, 12, 15, 17.5, 20, 25, 30, 35];
export const DEFAULT_KETTLEBELLS = [10, 20, 30];
/** Weights offered in Settings to tick on or off. */
export const DUMBBELL_CHOICES = [2, 3, 5, 8, 10, 12, 15, 17.5, 20, 25, 30, 35, 40, 45, 50];
export const KETTLEBELL_CHOICES = [8, 10, 12, 15, 16, 18, 20, 24, 25, 26, 30, 35, 40, 45, 50];

/** A clean, sorted list of weights (lb). */
export function cleanWeights(v, fallback) {
  if (!Array.isArray(v)) return fallback.slice();
  const out = [...new Set(v.map(Number).filter((n) => Number.isFinite(n) && n > 0 && n <= 1000).map((n) => Math.round(n * 2) / 2))];
  return out.sort((a, b) => a - b);
}

/** Kettlebell moves: by equipment, or "KB" / "Kettlebell" in the name (saved items don't keep equipment). */
export function isKettlebell(item) {
  return !!item && (item.equipment === 'kettlebell' || /\bKB\b|kettlebell/i.test(item.name || ''));
}

/** The weights an exercise can use: kettlebells for kettlebell moves, else dumbbells. Empty = any weight. */
export function weightsFor(item, gear) {
  if (!gear) return [];
  return (isKettlebell(item) ? gear.kettlebells : gear.dumbbells) || [];
}

/** What to grab: "20 lb kettlebell", "15 lb dumbbells". */
export function gearName(item) {
  return isKettlebell(item) ? 'kettlebell' : 'dumbbells';
}

/**
 * The next weight up or down. With a list of weights you own: the next one
 * you have (null going down past the lightest = no weight; going up past the
 * heaviest stays put). Without a list: 2.5 lb steps under 25, then 5.
 */
export function nextWeight(w, dir, owned = []) {
  const up = dir === 'up';
  w = w || 0;
  if (owned.length) {
    const n = up ? owned.find((x) => x > w) : owned.slice().reverse().find((x) => x < w);
    return n != null ? n : up ? (w || null) : null;
  }
  const step = up ? weightStep(w) : weightStep(w - 0.01);
  const n = Math.max(0, w + (up ? step : -step));
  return n > 0 ? n : null;
}

/** The weight you own closest to w (ties go lighter). */
export function snapWeight(w, owned = []) {
  if (!w || !owned.length) return w;
  return owned.reduce((a, x) => (Math.abs(x - w) < Math.abs(a - w) ? x : a), owned[0]);
}

/**
 * What tapping the ↑/↓ arrow does. Weighted: the next weight you own up or
 * down; already at your heaviest, 5 seconds more instead. Bodyweight: 5
 * seconds more or less per interval. `gear`: { dumbbells, kettlebells }.
 */
export function progress(item, dir, gear) {
  const up = dir === 'up';
  const secs = () => Math.min(120, Math.max(15, item.seconds + (up ? 5 : -5)));
  if (item.weight) {
    const w = nextWeight(item.weight, dir, weightsFor(item, gear));
    if (up && w === item.weight) return { weight: w, seconds: secs() };
    return { weight: w, seconds: item.seconds };
  }
  return { weight: null, seconds: secs() };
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
export function weightSuggestion(item, sessions, today, gear) {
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
  const to = progress(item, 'up', gear).weight;
  if (to === item.weight) return null; // already at your heaviest
  return { since, days, weeks: Math.floor(days / 7), workouts: runs.length, to };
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
// Weighted: the next dumbbell or kettlebell you own (Settings); at your
// heaviest, 5 seconds more. Bodyweight: 5 seconds more or less.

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
export function loadChange(item, rating, earlier, gear) {
  if (!item || item.kind !== 'interval' || !rating) return null;
  const prev = lastAtWeight(item, earlier);
  let dir = null;
  let why = '';
  if (rating === 'easy') { dir = 'up'; why = '3+ reps left'; }
  else if (rating === 'right' && prev && (prev.rating === 'right' || prev.rating === 'easy')) { dir = 'up'; why = '2 workouts in a row at 1–2 left'; }
  else if (rating === 'hard' && prev && prev.rating === 'hard') { dir = 'down'; why = 'too hard twice in a row'; }
  if (!dir) return null;
  const p = progress(item, dir, gear);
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
