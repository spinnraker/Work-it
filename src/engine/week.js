// Weekly schedule: what each weekday is for (lifting, a swim or Mobility), and swim days.

import { isKey } from './clean.js';
import { addDays, weekday } from './dates.js';
import { expressDay } from './express.js';

// ---------- weekly schedule ----------
//
// Optional: state.week.on is false until you turn it on. Then the weekday
// picks the kind of day, and lifting days take the next lift in the rotation.
// Only lifts move the rotation, so a Mobility or rowing day never skips one.

export const WEEK_KINDS = ['lift', 'swim', 'mobility'];
export const KIND_NAME = { lift: 'Lift', swim: 'Swim', mobility: 'Mobility' };
/** Monday to Sunday. */
export const DEFAULT_WEEK = ['lift', 'swim', 'mobility', 'swim', 'lift', 'mobility', 'lift'];
/** Built-in routines that aren't a lifting day. Your own routines count as lifting. */
const NOT_LIFT = ['flow', 'mobility', 'conditioning', 'intervals', 'zone2'];
const ROWING = ['zone2', 'intervals'];
/** The steady part when you row instead of swimming: 20 minutes with the easy start, about 25 in all. */
export const ROW_INSTEAD_SECONDS = 900;

/** on, the kind of each weekday, the day it was last applied, and the day you picked a routine yourself. */
export function defaultWeek() {
  return { on: false, days: DEFAULT_WEEK.slice(), synced: null, picked: null };
}

export function cleanWeek(w) {
  const base = defaultWeek();
  if (!w || typeof w !== 'object') return base;
  const ok = Array.isArray(w.days) && w.days.length === 7 && w.days.every((k) => WEEK_KINDS.includes(k));
  return { on: w.on === true, days: ok ? w.days.slice() : base.days, synced: isKey(w.synced) ? w.synced : null, picked: isKey(w.picked) ? w.picked : null };
}

export function cleanSwims(list, counter) {
  const good = (Array.isArray(list) ? list : []).filter((d) => { if (isKey(d)) return true; counter.n++; return false; });
  return [...new Set(good)].sort();
}

export const isLift = (id) => !NOT_LIFT.includes(id);

/** The next lifting slot in the rotation, or -1 if it has none. */
function nextLiftSlot(state) {
  const r = state.rotation;
  for (let k = 0; k < r.length; k++) {
    const i = (state.rotationAt + k) % r.length;
    if (isLift(r[i]) && state.days[r[i]]) return i;
  }
  return -1;
}

const counts = (s) => s.status === 'completed' || s.completionPct >= 50;

/** What the schedule has for a date: { kind, done }, or null when it's off. */
export function planFor(state, date) {
  if (!state.week.on) return null;
  const kind = state.week.days[weekday(date)];
  const did = state.sessions.filter((s) => s.date === date && counts(s)).map((s) => s.dayId);
  const done = kind === 'swim' ? state.swims.includes(date) || did.some((id) => ROWING.includes(id))
    : kind === 'mobility' ? did.includes('mobility') : did.some(isLift);
  return { kind, done };
}

/** Show the swim screen: a swim day, unless you've picked a routine instead. */
export function showSwim(state, today) {
  const p = planFor(state, today);
  return !!p && p.kind === 'swim' && state.week.picked !== today;
}

/** Open on the day's routine. Once a day, so a routine you pick yourself stays; `force` applies it again. */
export function syncWeek(state, today, force = false) {
  const w = state.week;
  if (!w.on || (w.synced === today && !force)) return false;
  w.synced = today;
  const p = planFor(state, today);
  const k = nextLiftSlot(state);
  if (k >= 0) state.rotationAt = k;
  if (p.kind === 'mobility' && !p.done && state.days.mobility) state.current = 'mobility';
  else if (k >= 0) state.current = state.rotation[k];
  return true;
}

/** Whether finishing routine `id` moves the rotation on: with the schedule on, only lifts do. */
export function movesRotation(state, id) {
  return !state.week.on || isLift(id);
}

/** Offer the Mobility Flow as a warm-up: 'offer' before a lift, 'done' once it's been done today, or null. */
export function warmUp(state, id, today) {
  if (!state.days.flow || !isLift(id) || state.days[id].blocks.some((b) => /^flow-/.test(b.id))) return null;
  return state.sessions.some((s) => s.date === today && s.dayId === 'flow' && counts(s)) ? 'done' : 'offer';
}

/**
 * After the Mobility Flow. Done as a warm-up, the lift on screen stays. Picked
 * from Routines, the day's own plan comes back. It never uses up a day or a slot.
 */
export function afterFlow(state, today) {
  if (state.current !== 'flow') return;
  state.week.picked = null;
  const next = state.rotation[state.rotationAt];
  if (state.days[next]) state.current = next;
  syncWeek(state, today, true);
}

/** An easy row in place of a swim, ready to run: about 25 minutes. Null if you've deleted Zone 2 Row. */
export function rowInstead(state) {
  const d = state.days.zone2;
  if (!d) return null;
  const x = expressDay(d);
  const last = x.blocks.flatMap((b) => b.items).filter((it) => it.cardio).pop();
  if (last) last.seconds = ROW_INSTEAD_SECONDS;
  return x;
}

/** Workouts plus swims, for the streaks, This week and the calendar. */
export function activeDays(state) {
  return [...state.sessions, ...state.swims.map((date) => ({ date, status: 'completed', completionPct: 100, durationSec: 0 }))];
}

/** Yesterday, if it was a swim day with nothing marked (so a forgotten tap doesn't end the streak). */
export function missedSwim(state, today) {
  const y = addDays(today, -1);
  const p = planFor(state, y);
  return p && p.kind === 'swim' && !p.done && !state.sessions.some((s) => s.date === y) ? y : null;
}

/** The rotation's lifts, in order, with the one that's up next: [{ id, next }]. */
export function liftOrder(state) {
  const at = nextLiftSlot(state);
  return state.rotation.map((id, i) => ({ id, next: i === at })).filter((x) => isLift(x.id) && state.days[x.id]);
}

/** Seven days from today: [{ date, kind, id, done }]. `id` is the lift, if the day has one still to do. */
export function upcoming(state, today) {
  if (!state.week.on) return [];
  const lifts = liftOrder(state);
  let k = lifts.findIndex((x) => x.next);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    const { kind, done } = planFor(state, date);
    const id = kind === 'lift' && !done && lifts.length ? lifts[k++ % lifts.length].id : null;
    return { date, kind, id, done };
  });
}
