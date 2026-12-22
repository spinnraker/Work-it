// Turning a routine into timed steps, describing it, and summarising a workout.

import { pad } from './dates.js';

// ---------- describing ----------

/** 45 → "0:45", 90 → "1:30" */
export function clock(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

export function lb(w) {
  return `${w % 1 ? w.toFixed(1) : w} lb`;
}

/** "3 intervals · 15 lb · 0:45 Each" / "Static Stretch · 2 sets · 0:15" */
export function describe(item, rounds) {
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (item.kind === 'interval') {
    if (rounds === 1) return [item.weight ? lb(item.weight) : '', clock(item.seconds)].filter(Boolean).join(' · ');
    return [plural(rounds, 'interval'), item.weight ? lb(item.weight) : '', `${clock(item.seconds)} each`].filter(Boolean).join(' · ');
  }
  const side = item.sides === 'each' ? ' per side' : '';
  if (item.kind === 'dynamic') return `Dynamic stretch · ${plural(item.sets, 'set')} · ${item.reps} reps${side}`;
  return `Static stretch · ${plural(item.sets, 'set')} · ${clock(item.seconds)}${side}`;
}

/** Every exercise in a day in workout order, tagged with where it sits. */
export function flatten(day, opts = {}) {
  const out = [];
  day.warmup.forEach((it) => out.push({ item: it, section: 'warmup', block: -1, rounds: it.sets }));
  day.blocks.forEach((b, bi) => b.items.forEach((it) => out.push({ item: it, section: 'block', block: bi, rounds: b.rounds })));
  day.cooldown.forEach((it) => out.push({ item: it, section: 'cooldown', block: -1, rounds: it.sets }));
  return out;
}

/** Counts for the header: what the workout will actually include (off sections and blocks aren't counted). */
export function dayStats(day) {
  const flat = flatten(day);
  const muscles = new Set(flat.flatMap((f) => f.item.muscles));
  return { exercises: flat.length, muscles: muscles.size, muscleIds: [...muscles] };
}

// ---------- plan ----------

export const INTRO_SECONDS = 6;
export const READY_SECONDS = 5;
export const SET_REST = 10;
export const SIDE_REST = 5;

export function stretchSeconds(item, repSeconds) {
  return item.kind === 'dynamic' ? item.reps * repSeconds : item.seconds;
}

/**
 * Step: { kind: 'intro'|'ready'|'work'|'rest', ex (index into flatten()), duration (s),
 *         section, block, round, rounds, side, label, next (ex of the upcoming work, for rests) }
 */
export function buildPlan(day, opts = {}) {
  const repSeconds = opts.repSeconds || 3;
  const flat = flatten(day);
  const steps = [];
  const push = (s) => steps.push({ side: null, round: 0, rounds: 0, next: null, ...s });

  const stretch = (fi) => {
    const f = flat[fi];
    const it = f.item;
    const dur = stretchSeconds(it, repSeconds);
    const sides = it.sides === 'each' ? ['left', 'right'] : [null];
    push({ kind: 'intro', ex: fi, duration: INTRO_SECONDS, section: f.section, block: -1, label: f.section === 'warmup' ? 'Warm-up' : 'Cool-down' });
    push({ kind: 'ready', ex: fi, duration: 3, section: f.section, block: -1, label: 'Get ready', side: sides[0], round: 1, rounds: it.sets });
    for (let s = 1; s <= it.sets; s++) {
      sides.forEach((side, si) => {
        if (si > 0) push({ kind: 'rest', ex: fi, duration: SIDE_REST, section: f.section, block: -1, label: 'Switch sides', side, round: s, rounds: it.sets, next: fi });
        push({ kind: 'work', ex: fi, duration: dur, section: f.section, block: -1, label: it.kind === 'dynamic' ? 'Move' : 'Hold', side, round: s, rounds: it.sets });
      });
      if (s < it.sets) push({ kind: 'rest', ex: fi, duration: SET_REST, section: f.section, block: -1, label: 'Rest', side: sides[0], round: s + 1, rounds: it.sets, next: fi });
    }
  };

  flat.forEach((f, fi) => { if (f.section === 'warmup') stretch(fi); });

  day.blocks.forEach((b, bi) => {
    const idx = flat.map((f, fi) => (f.section === 'block' && f.block === bi ? fi : -1)).filter((i) => i >= 0);
    if (!idx.length) return;
    push({ kind: 'intro', ex: idx[0], duration: INTRO_SECONDS + 2, section: 'block', block: bi, label: 'Timed intervals', round: 1, rounds: b.rounds });
    push({ kind: 'ready', ex: idx[0], duration: READY_SECONDS, section: 'block', block: bi, label: 'Get ready', round: 1, rounds: b.rounds });
    for (let r = 1; r <= b.rounds; r++) {
      idx.forEach((fi, k) => {
        if (r > 1 || k > 0) {
          const between = k === 0;
          const dur = between ? b.roundRest : b.rest;
          if (dur > 0) push({ kind: 'rest', ex: fi, duration: dur, section: 'block', block: bi, label: between ? 'Round rest' : 'Rest', round: r, rounds: b.rounds, next: fi });
        }
        push({ kind: 'work', ex: fi, duration: flat[fi].item.seconds, section: 'block', block: bi, label: 'Work', round: r, rounds: b.rounds });
      });
    }
  });

  flat.forEach((f, fi) => { if (f.section === 'cooldown') stretch(fi); });
  return steps;
}

export function workTargets(steps, n) {
  const t = new Array(n).fill(0);
  for (const s of steps) if (s.kind === 'work') t[s.ex]++;
  return t;
}

export function workDone(steps, done, n) {
  const d = new Array(n).fill(0);
  for (const i of done) if (steps[i] && steps[i].kind === 'work') d[steps[i].ex]++;
  return d;
}

/** "Back": restart this work if well into it, else the previous work step, else stay. */

export function backTarget(steps, index, elapsedMs) {
  const cur = steps[index];
  if (!cur) return index;
  if (cur.kind === 'work' && elapsedMs > 2000) return index;
  for (let j = index - 1; j >= 0; j--) if (steps[j].kind === 'work') return j;
  return 0;
}

export function estimateSeconds(steps) {
  return steps.reduce((sum, s) => sum + s.duration, 0);
}

export function sectionSeconds(day, section, repSeconds = 3) {
  const d = { ...day, warmup: section === 'warmup' ? day.warmup : [], cooldown: section === 'cooldown' ? day.cooldown : [], blocks: section === 'block' ? day.blocks : [] };
  return estimateSeconds(buildPlan(d, { repSeconds }));
}

/**
 * Per-exercise results and completion % for a finished (or ended) session.
 * opts.swaps: exercises swapped out mid-workout, in order, as { ex, item, at }:
 * `item` had that spot until step `at`. What was done before counts for it,
 * the rest for the exercise that took over.
 * opts.amrap: AMRAP rounds counted, by step index.
 */
export function summarize(day, steps, done, status, index, { swaps = [], amrap = {} } = {}) {
  const flat = flatten(day);
  const isDone = new Set(done);
  const reachedStep = status === 'completed' ? steps.length : index;
  const results = flat.flatMap((f, i) => {
    const out = [];
    const part = (item, from, to, swappedOut) => {
      const work = steps.map((s, si) => si).filter((si) => steps[si].ex === i && steps[si].kind === 'work' && si >= from && si < to);
      const got = work.filter((si) => isDone.has(si)).length;
      if (swappedOut ? !got : !work.length) return;
      const reached = steps.some((s, si) => s.ex === i && si >= from && si < Math.min(to, reachedStep));
      const counted = work.filter((si) => amrap[si] != null);
      out.push({
        id: item.id, name: item.name, section: f.section, muscles: item.muscles.slice(),
        weight: item.weight, seconds: item.kind === 'dynamic' ? null : item.seconds,
        done: got, target: work.length,
        status: got >= work.length ? 'done' : got > 0 ? 'partial' : reached ? 'skipped' : 'not reached', rating: null,
        // AMRAP rounds; null if they weren't counted.
        rounds: counted.length ? counted.reduce((n, si) => n + amrap[si], 0) : null,
        // Seconds of cardio actually done (each completed interval counts in full).
        cardioSec: item.cardio ? got * item.seconds : 0,
      });
    };
    let from = 0;
    for (const w of swaps) {
      if (w.ex !== i) continue;
      part(w.item, from, w.at, true);
      from = Math.max(from, w.at);
    }
    part(f.item, from, steps.length, false);
    return out;
  });
  const total = workTargets(steps, flat.length).reduce((a, b) => a + b, 0);
  const sum = workDone(steps, done, flat.length).reduce((a, b) => a + b, 0);
  return { results, completionPct: total ? Math.round((sum / total) * 100) : 0 };
}
