// Express: a ~15-minute version of any routine, built from the routine itself.

import { bodyweightDay } from './bodyweight.js';
import { buildPlan, estimateSeconds } from './plan.js';

// ---------- express ----------
//
// Express keeps the whole warm-up (warm-up stretches, the Mobility Flow and
// any warm-up block) and the whole cool-down, and trims only the main part:
// the most important block(s), with fewer rounds. It uses the routine's own
// exercises, weights and times (unless a recipe says otherwise), so edits and
// ↑ / ↓ carry over. About 20 minutes.

export const EXPRESS_MINUTES = 20;

/**
 * Recipes for the built-in routines, by routine id: block ids with rounds
 * (and, optionally, item times for the express version). Warm-up blocks are
 * listed too, unchanged, so they keep their place.
 */
export const EXPRESS = {
  upper: [{ id: 'u-b1', rounds: 3 }],
  'upper-b': [{ id: 'ub-b1', rounds: 3 }],
  lower: [{ id: 'jumps-lower', rounds: 1 }, { id: 'l-b1', rounds: 3 }],
  'lower-b': [{ id: 'jumps-lower-b', rounds: 1 }, { id: 'lb-b1', rounds: 3 }],
  conditioning: [{ id: 'c-warm' }, { id: 'c-sprint' }],
  intervals: [{ id: 'i-warm' }, { id: 'i-row', rounds: 2, seconds: [120, 90] }],
  zone2: [{ id: 'z-row', seconds: [300, 360] }],
  mobility: [{ id: 'm-prep', rounds: 1 }, { id: 'm-1', rounds: 1 }, { id: 'm-2', rounds: 1 }, { id: 'm-3', rounds: 1 }, { id: 'm-4', rounds: 1 }],
};

const copy = (x) => JSON.parse(JSON.stringify(x));
const isFlow = (b) => /^flow-/.test(b.id);

function fromRecipe(day, steps) {
  const blocks = [];
  for (const step of steps) {
    const b = day.blocks.find((x) => x.id === step.id);
    if (!b || !b.items.length) continue;
    const e = copy(b);
    if (step.rounds) e.rounds = Math.min(e.rounds, step.rounds);
    if (step.seconds) e.items.forEach((it, k) => { if (step.seconds[k]) it.seconds = step.seconds[k]; });
    blocks.push(e);
  }
  return blocks;
}

/** Any routine without a recipe: the blocks in order at 2 rounds, dropping the last until it fits. */
function generic(day, budget, shell, opts) {
  const blocks = day.blocks.filter((b) => !isFlow(b) && !/^cardio-/.test(b.id) && b.items.length).map((b) => ({ ...copy(b), rounds: Math.min(b.rounds, 2) }));
  const fit = () => estimateSeconds(buildPlan({ ...shell, blocks: [...shell.blocks, ...blocks] }, opts));
  while (blocks.length > 1 && fit() > budget) blocks.pop();
  if (blocks.length && fit() > budget) blocks[0].rounds = 1;
  return blocks;
}

/**
 * The express version of a routine, ready to run: same id (so the rotation
 * and ↑ / ↓ work as usual), name marked Express, warm-up and cool-down whole.
 */
export function expressDay(day, opts = {}) {
  const shell = { ...copy(day), name: `${day.name} · Express`, express: true, blocks: copy(day.blocks.filter(isFlow)) };
  const r = EXPRESS[day.id];
  let main = r ? fromRecipe(day, r) : [];
  if (!main.length) main = generic(day, (EXPRESS_MINUTES + 3) * 60, shell, opts);
  return { ...shell, blocks: [...shell.blocks, ...main] };
}

// ---------- standard ----------
//
// The everyday middle ground (~30–36 min): every exercise of the routine, the
// whole warm-up and cool-down, Heavy Lifts and Jumps at full rounds, every
// other 3-round circuit at 2 rounds, and no finisher row. Rowing blocks
// (sprints, intervals) keep their rounds, except Row Intervals at 3 of 4.

const isHeavy = (b) => b.name === 'Heavy Lifts' || /^(u|l|ub|lb)-b1$/.test(b.id);
const isRowing = (b) => b.items.length > 0 && b.items.every((it) => it.cardio);

export function standardDay(day) {
  const blocks = day.blocks.filter((b) => !/^cardio-/.test(b.id)).map((b) => {
    const s = copy(b);
    if (b.id === 'i-row') s.rounds = Math.min(b.rounds, 3);
    else if (!isFlow(b) && !/^jumps-/.test(b.id) && !isHeavy(b) && !isRowing(b) && b.rounds >= 3) s.rounds = 2;
    return s;
  });
  return { ...copy(day), name: `${day.name} · Standard`, standard: true, blocks };
}

/** Workout lengths: 'express', 'standard' or 'full'. */
export const MODES = ['express', 'standard', 'full'];

/** The version of a routine that Start runs for a length setting. */
export function dayForMode(day, mode, opts = {}) {
  if (mode === 'express') return expressDay(day, opts);
  if (mode === 'standard') return opts.bodyweight ? bodyweightDay(standardDay(day)) : standardDay(day);
  return day;
}

/** The options for dayForMode from the settings (Bodyweight only goes with Standard). */
export function modeOpts(settings) {
  return { bodyweight: !!(settings && settings.bodyweight) };
}
