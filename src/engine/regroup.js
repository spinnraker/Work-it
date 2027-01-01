// 1.52: strength days go from one group of four lifts to two groups of three.

import { SEED_DAYS } from './seeds.js';
import './b-days.js';
import { snapWeight, weightsFor } from './progression.js';

/** The blocks each day had before, and which one held the core work. */
const OLD = {
  upper: { ids: ['u-b1', 'u-b2', 'u-b3'], core: 'u-b3' },
  lower: { ids: ['l-b1', 'l-b2'], core: 'l-b2' },
  'upper-b': { ids: ['ub-b1', 'ub-b2', 'ub-b3'], core: 'ub-b3' },
  'lower-b': { ids: ['lb-b1', 'lb-b2'], core: 'lb-b2' },
};
const NEW = ['Dumbbell Reverse Fly', 'Dumbbell Calf Raise'];
/** Beginner's easier moves stand in for these. */
const STAND_IN = { 'Pull Up': 'beg-trx-row', 'Renegade Row': 'beg-db-row' };

const copy = (x) => JSON.parse(JSON.stringify(x));

/**
 * Move a saved day's exercises into the new groups, each with its own weight
 * and time. An exercise you swapped in takes the place of the one it
 * replaced; one you removed stays out. Your other blocks aren't touched.
 */
function regroupDay(d, gear) {
  const { ids, core } = OLD[d.id];
  const at = d.blocks.findIndex((b) => b.id === ids[0]);
  if (at < 0) return;
  const old = d.blocks.filter((b) => ids.includes(b.id));
  const pool = old.flatMap((b) => b.items);
  const take = (test) => { const k = pool.findIndex(test); return k < 0 ? null : pool.splice(k, 1)[0]; };
  const groups = SEED_DAYS[d.id].blocks.filter((b) => /^(u|l|ub|lb)-b[123]$/.test(b.id));
  const slots = groups.map((g) => g.items.map((seed) => take((it) => it.name === seed.name || it.id === STAND_IN[seed.name]) || seed.name));
  const blocks = groups.map((g, k) => {
    const items = slots[k].map((x, i) => {
      if (typeof x !== 'string') return x;
      if (!NEW.includes(x)) return pool.shift() || null;
      const it = copy(g.items[i]);
      it.weight = snapWeight(it.weight, weightsFor(it, gear));
      return it;
    }).filter(Boolean);
    const from = old.find((b) => b.id === (k === 2 ? core : ids[0]));
    const set = from ? { rounds: from.rounds, rest: from.rest, roundRest: from.roundRest } : {};
    return { ...copy(g), ...set, name: (k !== 1 && from && from.name) || g.name, items };
  });
  blocks[1].items.push(...pool); // more than there was room for
  d.blocks = d.blocks.filter((b) => !ids.includes(b.id));
  d.blocks.splice(at, 0, ...blocks.filter((b) => b.items.length));
}

export function regroupLifts(days, gear) {
  for (const id of Object.keys(OLD)) if (days[id]) regroupDay(days[id], gear);
}
