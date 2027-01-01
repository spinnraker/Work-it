// The Mobility Flow: a 5-minute routine of its own.

import { SEED_DAYS } from './seeds.js';
import './b-days.js'; // the flow comes after them in the list

// ---------- Mobility Flow ----------
//
// 9 moves × 30 s, one round, no rest. From 1.15 to 1.51 it opened every
// routine; since 1.52 it's its own, offered as a warm-up on lifting days.

export const FLOW = [
  ['body-waves', 'Body Waves', ['abs', 'lower-back'], 'Roll a wave down the body: chest forward, then belly, then hips. Smooth and loose.'],
  ['zen-swings', 'Zen Swings', ['abs', 'lower-back'], 'Feet planted, knees soft. Let the arms swing loosely around you as the torso turns side to side. Relaxed rhythm.'],
  ['arm-swings', 'Arm Swings', ['shoulders', 'chest'], 'Swing the arms open wide, then cross them in front. Finish with big circles.'],
  ['full-twists', 'Full Twists', ['abs', 'lower-back', 'shoulders'], 'Rotate all the way round, pivot the back foot, arms reaching. Alternate sides.'],
  ['march-claps', 'March Claps', ['abs', 'quads'], 'March in place with high knees, clapping under each knee.'],
  ['squat-reaches', 'Squat Reaches', ['quads', 'glutes', 'shoulders'], 'Sit in a deep squat, reach one arm to the ceiling and rotate. Alternate.'],
  ['down-up-dogs', 'Down Up Dogs', ['hamstrings', 'shoulders', 'abs'], 'Flow from downward dog to upward dog and back, with the breath.'],
  ['cossack-side-lunge', 'Cossack Side Lunge', ['quads', 'glutes', 'abductors'], 'Wide stance. Sit into one side, other leg straight with toes up. Alternate sides.'],
  ['ninety-ninety', '90/90', ['glutes', 'abductors'], 'Seated, both knees at 90°. Rotate the knees side to side, hands off the floor if you can.'],
];

export function flowBlock(dayId) {
  return {
    id: `flow-${dayId}`, name: 'Mobility Flow', rounds: 1, rest: 0, roundRest: 0,
    items: FLOW.map(([id, name, muscles, cue]) => ({
      id: `flow-${dayId}-${id}`, name, muscles, kind: 'interval', sets: 2, seconds: 30, reps: 8, weight: null, sides: 'none', cue, trend: null, equipment: 'bodyweight',
    })),
  };
}

/**
 * Put the Mobility Flow first in a routine (loading data from before 1.15). Does nothing if the routine
 * already has the flow. Returns true if changed.
 */
export function addFlow(day) {
  if (day.blocks.some((b) => /^flow-/.test(b.id))) return false;
  day.blocks.unshift(flowBlock(day.id));
  return true;
}

SEED_DAYS.flow = { id: 'flow', name: 'Mobility Flow', warmup: [], blocks: [flowBlock('flow')], cooldown: [] };

/**
 * 1.52: the flow leaves every routine. Flow moves you'd edited in Upper Body
 * Day carry over to the new one. A routine with nothing else in it keeps it.
 */
export function takeFlowOut(days) {
  // A routine you duplicated has its own block ids, so go by the name too.
  const isFlow = (b) => /^flow-/.test(b.id) || b.name === 'Mobility Flow';
  const mine = days.upper && days.upper.blocks.find(isFlow);
  if (mine && mine.items.length && days.flow) days.flow.blocks = [{ ...flowBlock('flow'), items: mine.items }];
  for (const d of Object.values(days)) {
    if (d.id === 'flow') continue;
    const rest = d.blocks.filter((b) => !isFlow(b));
    if (rest.some((b) => b.items.length)) d.blocks = rest;
  }
}
