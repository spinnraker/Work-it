// The Mobility Flow block that opens every routine. Adds it to every built-in routine.

import { SEED_DAYS } from './seeds.js';
import './b-days.js'; // the B days must exist before the flow is added to every built-in routine

// ---------- Mobility Flow: the warm-up for every routine ----------
//
// 10 moves × 30 s, one round, no rest. It's the first block of every
// routine and replaces the old warm-up blocks, which are turned off but kept. Warm-up and cool-down stretches always run.

export const FLOW = [
  ['body-waves', 'Body Waves', ['abs', 'lower-back'], 'Roll a wave down the body: chest forward, then belly, then hips. Smooth and loose.'],
  ['zen-swings', 'Zen Swings', ['abs', 'lower-back'], 'Feet planted, knees soft. Let the arms swing loosely around you as the torso turns side to side. Relaxed rhythm.'],
  ['arm-swings', 'Arm Swings', ['shoulders', 'chest'], 'Swing the arms open wide, then cross them in front. Finish with big circles.'],
  ['lymphatic-steps', 'Lymphatic Steps', ['calves', 'quads'], 'Light steps in place, rolling up onto the toes, arms loose. Easy bounce, rhythm over effort.'],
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

// Blocks that were a routine's warm-up before the flow took over.
export const OLD_WARMUP_BLOCKS = new Set(['c-warm', 'm-prep']);

/**
 * Put the Mobility Flow first in a routine and turn its old warm-up off
 * (the built-in warm-up blocks). Nothing is deleted.
 * Does nothing if the routine already has the flow. Returns true if changed.
 */
export function addFlow(day) {
  if (day.blocks.some((b) => /^flow-/.test(b.id))) return false;
  day.blocks.unshift(flowBlock(day.id));
  for (const b of day.blocks) if (OLD_WARMUP_BLOCKS.has(b.id)) b.off = true;
  return true;
}

for (const d of Object.values(SEED_DAYS)) addFlow(d);
