// Upper and Lower Body Day B, built from library moves. Adds them to SEED_DAYS.


import { EXTRA } from './library.js';
import { BLOCK_REST, HEAVY_NAME, HEAVY_NAME_2, HEAVY_REST, SEED_DAYS, cardioBlock, jumpBlock } from './seeds.js';

// ---------- B days ----------
//
// Second Upper and Lower days for variety, built from library entries so
// they share cues and starting weights. Same shape as the A days.

export function fromLib(prefix, name, over = {}) {
  const pool = [...EXTRA, ...Object.values(SEED_DAYS).flatMap((d) => [...d.warmup, ...d.blocks.flatMap((b) => b.items), ...d.cooldown])];
  const x = pool.find((y) => y.name === name);
  if (!x) throw new Error(`Not in the library: ${name}`);
  return { ...JSON.parse(JSON.stringify(x)), id: `${prefix}-${x.id}`, trend: null, ...over };
}
export const block = (id, items) => ({ id, rounds: 3, rest: BLOCK_REST, roundRest: 30, items });
export const heavy = (id, items) => ({ ...block(id, items), name: HEAVY_NAME, roundRest: HEAVY_REST });
const heavy2 = (id, items) => ({ ...heavy(id, items), name: HEAVY_NAME_2 });
const core = (id, items) => ({ ...block(id, items), name: 'Core' });

SEED_DAYS['upper-b'] = {
  id: 'upper-b',
  name: 'Upper Body Day B',
  warmup: [
    fromLib('ub', 'Forward Arm Circle'),
    fromLib('ub', 'Thread the Needle', { sets: 2, seconds: 15 }),
    fromLib('ub', 'Inchworm'),
  ],
  blocks: [
    heavy('ub-b1', [
      fromLib('ub', 'Incline Dumbbell Press', { weight: 15 }),
      fromLib('ub', 'Bent-Over Dumbbell Row', { weight: 15 }),
      fromLib('ub', 'Arnold Press', { weight: 10 }),
    ]),
    heavy2('ub-b2', [
      fromLib('ub', 'TRX Row'),
      fromLib('ub', 'Hammer Curl', { weight: 15 }),
      fromLib('ub', 'Overhead Triceps Extension', { weight: 12 }),
    ]),
    core('ub-b3', [
      fromLib('ub', 'Renegade Row', { weight: 10 }),
      fromLib('ub', 'Dead Bug'),
    ]),
    cardioBlock('upper-b'),
  ],
  cooldown: [
    fromLib('ub', 'Doorway Chest Stretch'),
    fromLib('ub', 'Cross-Body Shoulder Stretch'),
    fromLib('ub', 'Overhead Triceps Stretch'),
    fromLib('ub', 'Standing Side Bend'),
  ],
};

SEED_DAYS['lower-b'] = {
  id: 'lower-b',
  name: 'Lower Body Day B',
  warmup: [
    fromLib('lb', 'Leg Swing'),
    fromLib('lb', 'World’s Greatest Stretch'),
  ],
  blocks: [
    jumpBlock('lower-b'),
    heavy('lb-b1', [
      fromLib('lb', 'Goblet Squat', { weight: 15 }),
      fromLib('lb', 'Dumbbell Romanian Deadlift', { weight: 15 }),
      fromLib('lb', 'Dumbbell Step Up', { weight: 5, cue: 'Step onto the bench, drive through the top foot, step down slowly. Alternate legs.' }),
    ]),
    heavy2('lb-b2', [
      fromLib('lb', 'Dumbbell Hip Thrust', { weight: 20 }),
      fromLib('lb', 'TRX Hamstring Curl'),
      fromLib('lb', 'TRX Crossing Balance Lunge'),
    ]),
    core('lb-b3', [
      fromLib('lb', 'Side Plank'),
    ]),
    cardioBlock('lower-b'),
  ],
  cooldown: [
    fromLib('lb', 'Pigeon Pose'),
    fromLib('lb', 'Seated Hamstring Stretch'),
    fromLib('lb', 'Lizard Hold'),
    fromLib('lb', 'Cobra'),
  ],
};
