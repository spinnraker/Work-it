// Express: a ~15-minute version of any routine, built from the routine itself.

import { buildPlan, estimateSeconds } from './plan.js';

// ---------- express ----------
//
// Express keeps the most important part of each routine and drops the rest:
// a 3-move warm-up from the Mobility Flow, the main block(s) with fewer
// rounds, and a short cool-down. It uses the routine's own exercises, weights
// and times (unless a recipe says otherwise), so edits and ↑ / ↓ carry over.

export const EXPRESS_MINUTES = 15;

/**
 * Recipes for the built-in routines, by routine id. `warm`: Mobility Flow moves
 * by name; `blocks`: block ids with rounds (and, optionally, item times for the
 * express version); `cool`: how many cool-down stretches to keep.
 */
export const EXPRESS = {
  upper: { warm: ['Arm Swings', 'Full Twists', 'Down Up Dogs'], blocks: [{ id: 'u-b1', rounds: 2 }, { id: 'u-b2', rounds: 2 }], cool: 2 },
  'upper-b': { warm: ['Arm Swings', 'Full Twists', 'Down Up Dogs'], blocks: [{ id: 'ub-b1', rounds: 2 }, { id: 'ub-b2', rounds: 1 }], cool: 2 },
  lower: { warm: ['Lymphatic Steps', 'Squat Reaches', 'Cossack Side Lunge'], blocks: [{ id: 'jumps-lower', rounds: 1 }, { id: 'l-b1', rounds: 2 }], cool: 2 },
  'lower-b': { warm: ['Lymphatic Steps', 'Squat Reaches', 'Cossack Side Lunge'], blocks: [{ id: 'jumps-lower-b', rounds: 1 }, { id: 'lb-b1', rounds: 2 }], cool: 2 },
  conditioning: { warm: [], blocks: [{ id: 'c-warm', items: ['Easy Row'] }, { id: 'c-sprint', rounds: 3 }, { id: 'c-amrap' }], cool: 0 },
  intervals: { warm: [], blocks: [{ id: 'i-warm', seconds: [180] }, { id: 'i-row', rounds: 3, seconds: [120, 90] }], cool: 1 },
  zone2: { warm: [], blocks: [{ id: 'z-row', seconds: [120, 690] }], cool: 1 },
  mobility: { warm: [], blocks: [{ id: 'm-1', rounds: 1 }, { id: 'm-2', rounds: 1 }, { id: 'm-3', rounds: 1 }, { id: 'm-4', rounds: 1 }], cool: 0 },
};

const copy = (x) => JSON.parse(JSON.stringify(x));
const isFlow = (b) => /^flow-/.test(b.id);

/** Three Mobility Flow moves as a one-round warm-up, or none if the routine has no flow. */
function quickWarm(day, names) {
  const flow = day.blocks.find(isFlow);
  if (!flow || !flow.items.length) return null;
  let items = names.map((n) => flow.items.find((it) => it.name === n)).filter(Boolean);
  if (items.length < names.length) items = flow.items.slice(0, 3);
  return { ...copy(flow), name: 'Quick Warm-up', rounds: 1, items: copy(items) };
}

function fromRecipe(day, r) {
  const blocks = [];
  for (const step of r.blocks) {
    const b = day.blocks.find((x) => x.id === step.id);
    if (!b || !b.items.length) continue;
    const e = copy(b);
    if (step.items) e.items = e.items.filter((it) => step.items.includes(it.name));
    if (!e.items.length) continue;
    if (step.rounds) e.rounds = Math.min(e.rounds, step.rounds);
    if (step.seconds) e.items.forEach((it, k) => { if (step.seconds[k]) it.seconds = step.seconds[k]; });
    blocks.push(e);
  }
  return blocks;
}

/** Any routine without a recipe: the blocks in order at 2 rounds, dropping the last until it fits. */
function generic(day, budget, warm, cool, opts) {
  let blocks = day.blocks.filter((b) => !isFlow(b) && !/^cardio-/.test(b.id) && b.items.length).map((b) => ({ ...copy(b), rounds: Math.min(b.rounds, 2) }));
  const fit = () => estimateSeconds(buildPlan({ ...day, warmup: [], blocks: [warm, ...blocks].filter(Boolean), cooldown: cool }, opts));
  while (blocks.length > 1 && fit() > budget) blocks.pop();
  if (blocks.length && fit() > budget) blocks[0].rounds = 1;
  return blocks;
}

/**
 * The express version of a routine, ready to run: same id (so the rotation
 * and ↑ / ↓ work as usual), name marked Express.
 */
export function expressDay(day, opts = {}) {
  const budget = EXPRESS_MINUTES * 60 + 30;
  const r = EXPRESS[day.id];
  const warm = quickWarm(day, r ? r.warm : []);
  const cool = copy(day.cooldown.slice(0, r ? r.cool : 2));
  let blocks = r ? fromRecipe(day, r) : [];
  if (!blocks.length) blocks = generic(day, budget, warm, cool, opts);
  // Recipes without a flow warm-up of their own (rowing days) skip the quick warm-up.
  const useWarm = warm && (!r || r.warm.length);
  return { ...copy(day), name: `${day.name} · Express`, express: true, warmup: [], blocks: [...(useWarm ? [warm] : []), ...blocks], cooldown: cool };
}
