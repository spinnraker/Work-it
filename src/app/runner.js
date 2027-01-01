// Running a workout: walks the step list with a wall-clock timer.

import * as E from '../engine/index.js';
import { keepStorage } from './backup.js';
import { Cues, lockScreen, releaseScreen } from './audio.js';
import { app, dock, runEl } from './base.js';
import { day, today, uid } from './helpers.js';
import { renderRun, updateClock } from './run-view.js';
import { openLibrary } from './sheet-library.js';
import { openSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';
import { render } from './views.js';

// ---------- workout runner ----------
//
// The engine compiles the workout into a flat list of timed steps; this walks it
// with a wall-clock timer. Progress is saved on every step change, so a reload or
// a backgrounded app resumes where it left off (paused).

export const sideWord = (s) => (s === 'left' ? 'Left' : s === 'right' ? 'Right' : '');

/** Start today's routine, or resume. `plan`: a routine to run as it is instead (rowing on a swim day). */
export function beginSession(plan = null) {
  closeStale();
  Cues.unlock(S.state.settings);
  let fresh = false;
  if (!S.state.active) {
    const snapshot = JSON.parse(JSON.stringify(plan || E.dayForMode(day(), S.state.settings.mode)));
    if (!E.buildPlan(snapshot).length) { toast('Add an exercise first'); return; }
    S.state.active = {
      id: uid(), date: today(), startedAt: Date.now(), snapshot,
      repSeconds: S.state.settings.repSeconds, stepIndex: 0, done: [], activeMs: 0,
      swaps: [], amrap: {}, // changes mid-workout, and AMRAP rounds by step (see E.summarize)
    };
    save();
    fresh = true;
  }
  const a = S.state.active;
  const now = Date.now();
  const steps = E.buildPlan(a.snapshot, { repSeconds: a.repSeconds });
  S.R = {
    steps,
    flat: E.flatten(a.snapshot),
    index: Math.min(a.stepIndex, steps.length - 1),
    stepStart: now,
    pausedAt: fresh ? null : now,
    reenter: !fresh,
    lastTick: now,
    done: new Set(a.done),
    activeMs: a.activeMs,
    finished: false,
    timer: null,
  };
  runEl.hidden = false;
  app.inert = true;
  dock.inert = true;
  document.body.style.overflow = 'hidden';
  lockScreen();
  S.R.timer = setInterval(tick, 100);
  if (fresh) enterStep(0, now, false);
  else renderRun();
}

export function persist() {
  const a = S.state.active;
  if (!a || !S.R) return;
  a.stepIndex = S.R.index;
  a.done = [...S.R.done];
  a.activeMs = Math.round(S.R.activeMs);
  save();
}

export function accrue(now) {
  if (S.R.pausedAt == null && !S.R.finished) S.R.activeMs += Math.min(2000, Math.max(0, now - S.R.lastTick));
  S.R.lastTick = now;
}

export function itemOf(step) { return S.R.flat[step.ex].item; }

/** Schedule the rest of the current step's sounds, from where it is now. */
export function scheduleCues() {
  if (!S.R || S.R.finished || S.R.pausedAt != null) return;
  const step = S.R.steps[S.R.index];
  if (!step) return;
  const elapsed = Math.max(0, (Date.now() - S.R.stepStart) / 1000);
  Cues.play(E.stepCues(S.R.steps, S.R.index, elapsed));
  const snap = S.state.active.snapshot;
  Cues.speak(E.stepSpeech(S.R.steps, S.R.index, elapsed, {
    item: (ex) => S.R.flat[ex] && S.R.flat[ex].item,
    blockName: (bi) => (snap.blocks[bi] && snap.blocks[bi].name) || '',
  }));
}

/**
 * natural: the previous step ran out, so this step's start sound was already
 * scheduled at the right moment. Otherwise (skip, back, resume) clear what
 * was scheduled and play the start sound now.
 */
export function enterStep(i, startAt, natural) {
  if (i >= S.R.steps.length) { finish('completed'); return; }
  S.R.index = i;
  S.R.stepStart = startAt;
  S.R.reenter = false;
  delete S.state.active.amrap[i]; // the interval starts over, so its count does too
  if (!natural) {
    Cues.cancel();
    const c = E.enterCue(S.R.steps[i]);
    if (c) Cues.play([{ at: 0, cue: c }]);
  }
  scheduleCues();
  persist();
  renderRun();
}

export function completeStep(natural) {
  if (!S.R || S.R.finished) return;
  const step = S.R.steps[S.R.index];
  const now = Date.now();
  if (natural && step.kind === 'work') S.R.done.add(S.R.index);
  // Chain from the scheduled end so timing doesn't drift, unless we're well behind.
  let startAt = now;
  if (natural) {
    const end = S.R.stepStart + step.duration * 1000;
    if (now - end < 1000) startAt = end;
  }
  enterStep(S.R.index + 1, startAt, natural);
}

export function tick() {
  if (!S.R || S.R.finished) return;
  const now = Date.now();
  accrue(now);
  if (S.R.pausedAt != null) return;
  const step = S.R.steps[S.R.index];
  if (!step) return;
  const remaining = step.duration * 1000 - (now - S.R.stepStart);
  if (remaining <= 0) completeStep(true);
  else updateClock(remaining, step.duration * 1000);
  const el = document.getElementById('elapsed');
  if (el) el.textContent = E.clock(S.R.activeMs / 1000);
}

export function pause() {
  if (!S.R || S.R.finished || S.R.pausedAt != null) return;
  const now = Date.now();
  accrue(now);
  S.R.pausedAt = now;
  Cues.cancel();
  persist();
  renderRun();
}

export function resume() {
  if (!S.R || S.R.finished || S.R.pausedAt == null) return;
  Cues.unlock(S.state.settings);
  const now = Date.now();
  const pausedFor = now - S.R.pausedAt;
  S.R.pausedAt = null;
  S.R.lastTick = now;
  lockScreen();
  if (S.R.reenter) enterStep(S.R.index, now, false);
  else { S.R.stepStart += pausedFor; Cues.cancel(); scheduleCues(); renderRun(); }
}

export function unpauseForJump() {
  if (S.R.pausedAt != null) { S.R.pausedAt = null; S.R.lastTick = Date.now(); }
  Cues.unlock(S.state.settings);
}

/** Rest/intro: start the next interval now. Work: move on without counting it. */
export function skip() {
  if (!S.R || S.R.finished) return;
  unpauseForJump();
  completeStep(false);
}

export function back() {
  if (!S.R || S.R.finished) return;
  const elapsed = (S.R.pausedAt != null ? S.R.pausedAt : Date.now()) - S.R.stepStart;
  const target = E.backTarget(S.R.steps, S.R.index, S.R.reenter ? 0 : elapsed);
  for (const i of [...S.R.done]) if (i >= target) S.R.done.delete(i);
  const a = S.state.active;
  for (const k of Object.keys(a.amrap)) if (Number(k) >= target) delete a.amrap[k];
  // Anything redone from here counts for the exercise that's there now.
  for (const w of a.swaps) w.at = Math.min(w.at, target);
  unpauseForJump();
  enterStep(target, Date.now(), false);
}

// ---------- changes mid-workout ----------

/** Lighter or heavier for the exercise on screen. Like − / + before starting, it sticks in the routine. */
export function changeWeight(dir) {
  const it = S.R && itemOf(S.R.steps[S.R.index]);
  if (!it || !it.weight) return;
  const w = E.nextWeight(it.weight, dir, E.weightsFor(it, S.state.settings));
  if (!w || w === it.weight) return;
  it.weight = w;
  const d = S.state.days[S.state.active.snapshot.id];
  const saved = d && d.blocks.flatMap((b) => b.items).find((x) => x.id === it.id);
  if (saved) Object.assign(saved, { weight: w, trend: null, holdUntil: null });
  save();
  renderRun();
}

/** Pause and pick another exercise for this spot. */
export function openRunSwap() {
  if (!S.R || S.R.finished) return;
  pause();
  openLibrary('swap', { run: true, ex: S.R.steps[S.R.index].ex, sec: 'block' });
}

/** Take over spot `ex` for the rest of this workout; the routine stays as it is. */
export function swapInRun(ex, item) {
  const a = S.state.active;
  const f = S.R.flat[ex];
  const items = a.snapshot.blocks[f.block].items;
  // Same interval length and spot, so the steps don't move.
  a.swaps.push({ ex, item: f.item, at: S.R.index });
  items[items.indexOf(f.item)] = item;
  S.R.flat = E.flatten(a.snapshot);
  S.R.reenter = true; // this step starts over with the new exercise
  persist();
  renderRun();
}

/** Count a round of the AMRAP that's running. */
export function countRound(delta) {
  if (!S.R || S.R.finished) return;
  const n = S.state.active.amrap;
  n[S.R.index] = Math.min(999, Math.max(0, (n[S.R.index] || 0) + delta));
  save();
  renderRun();
}

const extras = (a) => ({ swaps: a.swaps, amrap: a.amrap });

export function finish(status) {
  if (!S.R || S.R.finished) return;
  accrue(Date.now());
  S.R.finished = true;
  clearInterval(S.R.timer);
  const a = S.state.active;
  const sum = E.summarize(a.snapshot, S.R.steps, [...S.R.done], status, S.R.index, extras(a));
  const durationSec = Math.round(S.R.activeMs / 1000);
  S.state.active = null;
  Cues.cancel();
  if (status === 'completed') Cues.done();
  closeRun();
  if (!sum.results.some((r) => r.done > 0 || r.rounds)) {
    save();
    render();
    toast('Workout ended · nothing logged');
    return;
  }
  const rec = record(a, status, sum, durationSec);
  if (a.snapshot.id === 'flow') { // nothing to rate, so straight back to the day
    S.state.sessions.push(rec);
    E.afterFlow(S.state, today());
    save();
    render();
    keepStorage();
    toast(status === 'completed' ? 'Mobility Flow done' : 'Saved');
    return;
  }
  S.state.sessions.push(rec);
  if (status === 'completed' && E.movesRotation(S.state, a.snapshot.id)) {
    S.state.rotationAt = E.advanceRotation(S.state.rotation, S.state.rotationAt, a.snapshot.id);
    const next = S.state.rotation[S.state.rotationAt];
    if (S.state.days[next]) S.state.current = next;
  }
  E.syncWeek(S.state, today(), true);
  save();
  render();
  keepStorage();
  openSheet({ type: 'review', id: rec.id, draft: { ratings: {}, rounds: {}, note: '' }, fresh: true });
}

export function record(a, status, sum, durationSec) {
  return {
    id: a.id, date: a.date, dayId: a.snapshot.id, dayName: a.snapshot.name,
    startedAt: a.startedAt, endedAt: Date.now(), durationSec, status,
    completionPct: sum.completionPct, results: sum.results, note: '', reviewed: a.snapshot.id === 'flow',
  };
}

export function closeRun() {
  if (S.R) clearInterval(S.R.timer);
  S.R = null;
  runEl.hidden = true;
  runEl.innerHTML = '';
  releaseScreen();
  setTimeout(() => { if (!S.R) Cues.release(); }, 2500); // after the last chime
  dock.inert = false;
  if (!S.sheet) {
    app.inert = false;
    document.body.style.overflow = '';
  }
}

/** A workout left open on an earlier day is saved as ended. */
export function closeStale() {
  const a = S.state.active;
  if (!a || a.date === today() || S.R) return;
  const steps = E.buildPlan(a.snapshot, { repSeconds: a.repSeconds });
  const sum = E.summarize(a.snapshot, steps, a.done, 'ended', a.stepIndex, extras(a));
  if (sum.results.some((r) => r.done > 0 || r.rounds)) S.state.sessions.push(record(a, 'ended', sum, Math.round(a.activeMs / 1000)));
  S.state.active = null;
  save();
}
