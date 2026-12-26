// Training level: Beginner, and moving up to Building on its own when you're ready.

import { fromLib } from './b-days.js';
import { addDays, diffDays } from './dates.js';
import { snapWeight, weightsFor } from './progression.js';

// ---------- training level ----------
//
// Optional: state.program is null until you start it. Both levels are made for
// about 30 minutes every day, never lifting two days in a row. Beginner
// alternates the four strength days with Mobility, at Standard length, with no
// jumps or hard rowing and easier moves for the two hardest ones. Building
// brings back the jumps, and Conditioning and Row Intervals take two of the
// Mobility slots. The length stays as it is.
// Moving up touches only what is still as Beginner left it, so your own
// changes stay. What Beginner changed is kept in program.saved, so turning
// the level off puts it back.

export const LEVEL_NAME = { beginner: 'Beginner', building: 'Building' };
const ROTATIONS = {
  beginner: ['upper', 'mobility', 'lower', 'mobility', 'upper-b', 'mobility', 'lower-b', 'mobility'],
  building: ['upper', 'mobility', 'lower', 'conditioning', 'upper-b', 'mobility', 'lower-b', 'intervals'],
};
/** The rotations before 1.49, and where each slot sits in the new ones. */
const OLD_ROTATIONS = {
  beginner: [['upper', 'lower', 'upper-b', 'lower-b'], [0, 2, 4, 6]],
  building: [['upper', 'lower', 'conditioning', 'upper-b', 'lower-b', 'intervals'], [0, 2, 3, 4, 6, 7]],
};
const STRENGTH = ['upper', 'lower', 'upper-b', 'lower-b'];
const EASIER = [['upper', 'Pull Up', 'TRX Row'], ['upper-b', 'Renegade Row', 'Dumbbell Row']];

// Ready to move up when all of these hold.
export const READY_DAYS = 42;        // 6 weeks on Beginner
export const READY_WORKOUTS = 15;    // strength workouts done
export const READY_RECENT = 4;       // of them in the last 2 weeks: not just back from a break
export const READY_RATED = 4;        // the latest rated workouts to look at
export const READY_HARD_PCT = 25;    // at most this many of their ratings "Too hard"
export const BACK_DAYS = 14;         // after going back to Beginner, wait at least this long

const copy = (x) => JSON.parse(JSON.stringify(x));
const isJumps = (b) => /^jumps-/.test(b.id);
const same = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);

export function levelRotation(level, days) {
  return ROTATIONS[level].filter((id) => days[id]);
}

/** Change the cycle. Up next is slot `at`, or what was up next if the new cycle has it. */
function setRotation(state, rotation, at = null) {
  if (!rotation.length) return;
  const next = state.rotation[state.rotationAt];
  const showing = state.current === next;
  state.rotation = rotation.slice();
  state.rotationAt = at != null && at < rotation.length ? at : Math.max(0, rotation.indexOf(next));
  if (showing || !rotation.includes(state.current)) state.current = rotation[state.rotationAt];
}

/** From one level's rotation to the other's: the slots line up, so keep the same one. */
function switchRotation(state, from, to) {
  const now = levelRotation(from, state.days);
  const next = levelRotation(to, state.days);
  if (same(state.rotation, now)) setRotation(state, next, now.length === next.length ? state.rotationAt : null);
}

/** 1.49: levels became daily. A rotation still as the level left it moves to the new one, keeping your place. */
export function upgradeProgram(state) {
  const p = state.program;
  if (!p) return;
  const [old, slots] = OLD_ROTATIONS[p.level];
  if (![...old, 'mobility'].every((id) => state.days[id]) || !same(state.rotation, old)) return;
  setRotation(state, levelRotation(p.level, state.days), slots[state.rotationAt]);
}

function putJumpsBack(state) {
  const { jumps } = state.program.saved;
  for (const [id, b] of Object.entries(jumps)) {
    const d = state.days[id];
    if (d && !d.blocks.some(isJumps)) d.blocks.splice(d.blocks.findIndex((x) => /^flow-/.test(x.id)) + 1, 0, copy(b));
  }
  state.program.saved.jumps = {};
}

/** Start Beginner, or go back to it from Building. Changes `state`. */
export function startBeginner(state, today) {
  const was = state.program;
  const saved = was ? was.saved : { rotation: state.rotation.slice(), mode: state.settings.mode, jumps: {}, moves: {} };
  for (const id of STRENGTH) {
    const d = state.days[id];
    const b = d && d.blocks.find(isJumps);
    if (!b) continue;
    saved.jumps[id] = copy(b);
    d.blocks = d.blocks.filter((x) => !isJumps(x));
  }
  if (!was) {
    for (const [id, hard, easier] of EASIER) {
      for (const b of state.days[id] ? state.days[id].blocks : []) {
        const k = b.items.findIndex((it) => it.name === hard);
        if (k < 0 || b.items.some((it) => it.name === easier)) continue;
        const it = fromLib('beg', easier, { seconds: b.items[k].seconds });
        it.weight = snapWeight(it.weight, weightsFor(it, state.settings));
        saved.moves[id] = b.items[k];
        b.items[k] = it;
      }
    }
  }
  if (was && same(state.rotation, levelRotation('building', state.days))) switchRotation(state, 'building', 'beginner');
  else setRotation(state, levelRotation('beginner', state.days));
  state.settings.mode = 'standard';
  state.program = { level: 'beginner', since: was ? was.since : today, holdUntil: was ? addDays(today, BACK_DAYS) : null, notice: false, saved };
}

/** Move up to Building. A rotation you've changed stays, and so does the length. */
export function moveUp(state) {
  const p = state.program;
  if (!p || p.level !== 'beginner') return;
  putJumpsBack(state);
  switchRotation(state, 'beginner', 'building');
  Object.assign(p, { level: 'building', holdUntil: null, notice: true });
}

/** Turn the level off and put back what it changed, except where you've changed it since. */
export function stopProgram(state) {
  const p = state.program;
  if (!p) return;
  putJumpsBack(state);
  for (const [id, , easier] of EASIER) {
    const old = p.saved.moves[id];
    if (!old || !state.days[id]) continue;
    for (const b of state.days[id].blocks) {
      const k = b.items.findIndex((it) => it.name === easier && /^beg-/.test(it.id));
      if (k >= 0) b.items[k] = old;
    }
  }
  if (same(state.rotation, levelRotation(p.level, state.days))) setRotation(state, p.saved.rotation.filter((id) => state.days[id]));
  if (state.settings.mode === 'standard') state.settings.mode = p.saved.mode;
  state.program = null;
}

/**
 * How close Beginner is to moving up, from the log. Returns null when not on
 * Beginner, else { ready, week, workouts, checks: [{ label, value, ok }] }.
 */
export function levelProgress(state, today) {
  const p = state.program;
  if (!p || p.level !== 'beginner') return null;
  const done = state.sessions
    .filter((s) => STRENGTH.includes(s.dayId) && s.date >= p.since && s.date <= today && (s.status === 'completed' || s.completionPct >= 50))
    .sort((a, b) => b.startedAt - a.startedAt);
  const days = Math.max(0, diffDays(p.since, today));
  const recent = done.filter((s) => s.date > addDays(today, -14)).length;
  const rated = done.map((s) => s.results.map((r) => r.rating).filter(Boolean)).filter((r) => r.length).slice(0, READY_RATED);
  const all = rated.flat();
  const hard = all.length ? Math.round((all.filter((r) => r === 'hard').length / all.length) * 100) : 0;
  const count = (label, n, need) => ({ label, value: `${Math.min(n, need)} of ${need}`, ok: n >= need });
  const checks = [
    count('Weeks on Beginner', Math.floor(days / 7), READY_DAYS / 7),
    count('Lifting days', done.length, READY_WORKOUTS),
    count('Lifting days, last 2 weeks', recent, READY_RECENT),
    rated.length < READY_RATED
      ? count('Workouts rated', rated.length, READY_RATED)
      : { label: 'Rated too hard lately', value: `${hard}% (${READY_HARD_PCT}% or less)`, ok: hard <= READY_HARD_PCT },
  ];
  if (p.holdUntil && today < p.holdUntil) checks.push({ label: 'More time on Beginner', value: `${diffDays(today, p.holdUntil)} days left`, ok: false });
  return { ready: checks.every((c) => c.ok), week: Math.floor(days / 7) + 1, workouts: done.length, checks };
}

/** Move up if ready. Returns true if it did. */
export function checkLevel(state, today) {
  const g = levelProgress(state, today);
  if (!g || !g.ready) return false;
  moveUp(state);
  return true;
}
