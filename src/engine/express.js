// Express: a ~15-minute version of any routine, built from the routine itself.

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
  upper: [{ id: 'u-b1', rounds: 2 }],
  'upper-b': [{ id: 'ub-b1', rounds: 2 }],
  lower: [{ id: 'jumps-lower', rounds: 1 }, { id: 'l-b1', rounds: 2 }],
  'lower-b': [{ id: 'jumps-lower-b', rounds: 1 }, { id: 'lb-b1', rounds: 2 }],
  conditioning: [{ id: 'c-warm' }, { id: 'c-sprint', rounds: 3 }],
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
