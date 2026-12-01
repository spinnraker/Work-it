// Creating and copying routines.

import { BLOCK_REST } from './seeds.js';

import { rid } from './clean.js';

// ---------- routines ----------

export function newId(prefix, taken) {
  let id;
  do id = `${prefix}-${rid()}`; while (taken && taken[id]);
  return id;
}

/**
 * A new routine: blank (one empty block, warm-up and cool-down ready to fill)
 * or a copy of `from` with fresh ids, so history and ratings stay separate.
 */
export function newRoutine(name, from, taken) {
  const id = newId('r', taken);
  const clean = String(name || '').trim().slice(0, 60) || 'New routine';
  if (from) {
    const copy = JSON.parse(JSON.stringify(from));
    copy.id = id;
    copy.name = clean;
    copy.blocks.forEach((b) => { b.id = newId('b'); });
    for (const it of [...copy.warmup, ...copy.blocks.flatMap((b) => b.items), ...copy.cooldown]) {
      it.id = newId('x');
      it.trend = null;
    }
    return copy;
  }
  return {
    id, name: clean,
    warmup: [], blocks: [{ id: newId('b'), rounds: 3, rest: BLOCK_REST, roundRest: 30, items: [] }], cooldown: [],
  };
}
