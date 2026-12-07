// Small validators shared by the loaders, and cleaning a single exercise.

import { MUSCLES } from './muscles.js';

// ---------- validation ----------

export const KINDS = ['static', 'dynamic', 'interval'];
export const int = (v, min, max, d) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.round(Number(v)))) : d);
export const str = (v, d = '') => (typeof v === 'string' ? v : d);
export const isKey = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const rid = () => Math.random().toString(36).slice(2, 10);

/** Weight in lb, rounded to 0.5; null for bodyweight. */
export function cleanWeight(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(1000, Math.round(n * 2) / 2);
}

export function cleanItem(x, kindHint) {
  if (!x || typeof x !== 'object' || !str(x.name).trim()) return null;
  const kind = KINDS.includes(x.kind) ? x.kind : kindHint;
  return {
    id: str(x.id) || `x-${rid()}`,
    name: str(x.name).trim().slice(0, 80),
    muscles: Array.isArray(x.muscles) ? [...new Set(x.muscles.filter((m) => MUSCLES[m]))] : [],
    kind,
    sets: int(x.sets, 1, 10, 2),
    seconds: int(x.seconds, 5, 3600, kind === 'interval' ? 45 : 15),
    reps: int(x.reps, 1, 100, 8),
    weight: cleanWeight(x.weight),
    sides: x.sides === 'each' ? 'each' : 'none',
    cue: str(x.cue).slice(0, 400),
    trend: x.trend === 'up' || x.trend === 'down' ? x.trend : null,
    // Counts toward "Cardio this week" (rowing). Library rower moves are cardio.
    cardio: x.cardio === true || x.equipment === 'rower',
    // "Not yet" on a 4-week weight suggestion: don't ask again before this date.
    holdUntil: typeof x.holdUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.holdUntil) ? x.holdUntil : null,
  };
}
