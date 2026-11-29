// The exercise library: every built-in exercise, filters, and adding one to a routine.

import { cleanItem, rid } from './clean.js';
import { I, S, SEED_DAYS } from './seeds.js';

// ---------- library ----------
//
// Exercises to add or swap in. `equipment` drives the library filter:
// 'trx', 'dumbbell', 'bodyweight' or 'stretch'. Weights are starting points.

export const T = (id, name, muscles, cue, extra) => I(id, name, muscles, null, cue, { equipment: 'trx', ...extra });
export const D = (id, name, muscles, weight, cue, extra) => I(id, name, muscles, weight, cue, { equipment: 'dumbbell', ...extra });
export const B = (id, name, muscles, cue, extra) => I(id, name, muscles, null, cue, { equipment: 'bodyweight', ...extra });
export const ST = (id, name, muscles, cue, extra) => S(id, name, muscles, 'static', { sets: 1, seconds: 30, cue, equipment: 'stretch', ...extra });
export const DY = (id, name, muscles, cue, extra) => S(id, name, muscles, 'dynamic', { sets: 2, reps: 8, cue, equipment: 'stretch', ...extra });

export const EXTRA = [
  // TRX
  T('trx-row', 'TRX Row', ['lats', 'biceps'], 'Lean back, body straight, pull your chest to the handles. Walk feet in to make it harder.'),
  T('trx-single-arm-row', 'TRX Single Arm Row', ['lats', 'biceps'], 'One handle, rotate open at the bottom, pull square at the top. Switch arms halfway.'),
  T('trx-chest-press', 'TRX Chest Press', ['chest', 'triceps'], 'Face away, lean into the straps, lower the chest between the hands and press back.'),
  T('trx-chest-fly', 'TRX Chest Fly', ['chest', 'shoulders'], 'Face away, arms wide with a soft bend, hug the arms back together.'),
  T('trx-atomic-push-up', 'TRX Atomic Push Up', ['chest', 'abs'], 'Feet in the straps, one push-up, then tuck knees to chest.'),
  T('trx-bicep-curl', 'TRX Bicep Curl', ['biceps'], 'Face the anchor, palms up, elbows high and still. Curl hands to your forehead.'),
  T('trx-triceps-press', 'TRX Triceps Press', ['triceps'], 'Face away, elbows high, bend to bring hands beside the head, press straight.'),
  T('trx-y-fly', 'TRX Y Fly', ['shoulders'], 'Face the anchor, arms straight, pull up and out into a Y.'),
  T('trx-t-fly', 'TRX T Fly', ['shoulders', 'lats'], 'Face the anchor, arms straight, open wide into a T. Squeeze the shoulder blades.'),
  T('trx-face-pull', 'TRX Face Pull', ['shoulders'], 'Palms down, pull the handles to your forehead with elbows high and wide.'),
  T('trx-squat', 'TRX Squat', ['quads'], 'Hold the straps, sit back to a deep squat, stand tall.'),
  T('trx-jump-squat', 'TRX Jump Squat', ['quads', 'glutes'], 'Squat with the straps for balance, jump up, land soft.'),
  T('trx-pistol-squat', 'TRX Pistol Squat', ['quads', 'glutes'], 'One leg out front, squat low on the other using the straps. Switch halfway.'),
  T('trx-suspended-lunge', 'TRX Suspended Lunge', ['quads', 'glutes'], 'Back foot in a cradle, lower the back knee, drive up through the front heel. Switch halfway.'),
  T('trx-crossing-lunge', 'TRX Crossing Balance Lunge', ['glutes', 'abductors'], 'Hold the straps, step one leg back and across behind you, sink, return. Alternate.'),
  T('trx-side-lunge', 'TRX Side Lunge', ['quads', 'glutes'], 'Hold the straps, step wide and sit into one hip, push back to center. Alternate.'),
  T('trx-hamstring-curl', 'TRX Hamstring Curl', ['hamstrings', 'glutes'], 'Heels in the cradles, hips up, pull heels to your glutes.'),
  T('trx-hip-press', 'TRX Hip Press', ['glutes', 'hamstrings'], 'Heels in the cradles, press hips up high, lower slowly.'),
  T('trx-knee-tuck', 'TRX Knee Tuck', ['abs'], 'Feet in the straps, high plank, pull knees to chest.'),
  T('trx-pike', 'TRX Pike', ['abs', 'shoulders'], 'Feet in the straps, straight legs, lift hips to the ceiling.'),
  T('trx-mountain-climber', 'TRX Mountain Climber', ['abs'], 'Feet in the straps, high plank, drive knees in one at a time.'),
  T('trx-plank', 'TRX Plank', ['abs'], 'Feet in the straps, forearms down, body in one line.'),
  T('trx-side-plank', 'TRX Side Plank', ['abs'], 'Feet stacked in the straps, elbow under shoulder, hips high. Switch halfway.'),
  T('trx-calf-raise', 'TRX Calf Raise', ['calves'], 'Hold the straps for balance, rise high onto your toes, lower slowly.'),
  // Dumbbell: upper
  D('db-bench-press', 'Dumbbell Bench Press', ['chest'], 17.5, 'Feet planted, shoulder blades squeezed. Press up over the chest.'),
  D('db-incline-press', 'Incline Dumbbell Press', ['chest', 'shoulders'], 15, 'Bench at 30°. Press up and slightly back over the upper chest.'),
  D('db-floor-press', 'Dumbbell Floor Press', ['chest', 'triceps'], 17.5, 'On your back, elbows touch the floor, press up.'),
  D('db-fly', 'Dumbbell Fly', ['chest'], 10, 'Soft elbows, open wide until you feel the chest stretch, hug back up.'),
  D('db-pullover', 'Dumbbell Pullover', ['lats', 'chest'], 15, 'One dumbbell, arms long, lower behind your head and pull back over the chest.'),
  D('db-row', 'Dumbbell Row', ['lats'], 15, 'Hinge with a flat back, pull the elbow to your hip. Switch halfway.'),
  D('db-bent-over-row', 'Bent-Over Dumbbell Row', ['lats', 'biceps'], 15, 'Both arms, hinge to 45°, pull the dumbbells to your hips.'),
  D('db-renegade-row', 'Renegade Row', ['lats', 'abs'], 10, 'High plank on the dumbbells, row one, then the other. Hips stay level.'),
  D('db-reverse-fly', 'Dumbbell Reverse Fly', ['shoulders', 'lats'], 5, 'Hinge forward, arms out wide, squeeze the shoulder blades.'),
  D('db-shoulder-press', 'Dumbbell Shoulder Press', ['shoulders', 'triceps'], 10, 'Press overhead, ribs down. Lower to ear height.'),
  D('db-arnold-press', 'Arnold Press', ['shoulders'], 10, 'Start palms in at the chin, rotate out as you press overhead.'),
  D('side-lateral-front-raise', 'Side Laterals to Front Raise', ['shoulders'], 5, 'Raise to the sides to shoulder height, lower, then raise to the front.'),
  D('db-lateral-raise', 'Lateral Raise', ['shoulders'], 5, 'Slight bend in the elbows, raise to shoulder height, lower slowly.'),
  D('db-front-raise', 'Front Raise', ['shoulders'], 5, 'Arms straight, raise to eye level, lower slowly.'),
  D('db-upright-row', 'Dumbbell Upright Row', ['shoulders'], 10, 'Pull the dumbbells up the front of your body, elbows lead, stop at chest height.'),
  D('db-bicep-curl', 'Dumbbell Bicep Curl', ['biceps'], 15, 'Elbows pinned to your sides. Lower slowly.'),
  D('hammer-curl', 'Hammer Curl', ['biceps'], 15, 'Palms facing in, elbows still.'),
  D('db-concentration-curl', 'Concentration Curl', ['biceps'], 12.5, 'Seated, elbow on the inner thigh, curl up and squeeze. Switch halfway.'),
  D('db-kickback', 'Dumbbell Kickbacks', ['triceps'], 10, 'Hinge forward, upper arm still. Straighten the elbow all the way back.'),
  D('db-overhead-extension', 'Overhead Triceps Extension', ['triceps'], 12.5, 'One dumbbell in both hands overhead, lower behind your head, press up.'),
  D('db-skull-crusher', 'Dumbbell Skull Crusher', ['triceps'], 10, 'On your back, elbows point up, lower the weights beside your head.'),
  // Dumbbell: lower and core
  D('goblet-squat', 'Goblet Squat', ['quads', 'glutes'], 20, 'Dumbbell at the chest, sit between your heels, chest up.'),
  D('db-sumo-squat', 'Dumbbell Sumo Squat', ['quads', 'glutes'], 20, 'Wide stance, toes out, one dumbbell hanging. Sit straight down.'),
  D('db-lunge', 'Dumbbell Lunge', ['quads'], 5, 'Step forward, both knees to 90°. Push back up through the front heel.'),
  D('db-reverse-lunge', 'Dumbbell Reverse Lunge', ['quads', 'glutes'], 10, 'Step back, lower the back knee, drive up through the front foot.'),
  D('db-lateral-lunge', 'Dumbbell Lateral Lunge', ['quads', 'glutes'], 10, 'Step wide, sit into one hip, push back to center. Alternate.'),
  D('db-split-squat', 'Bulgarian Split Squat', ['quads', 'glutes'], 10, 'Back foot on a bench, lower straight down. Switch halfway.'),
  D('db-step-up', 'Dumbbell Step Up', ['quads', 'glutes'], 10, 'Step onto a bench, drive through the top foot, step down slowly. Alternate.'),
  D('db-rdl', 'Dumbbell Romanian Deadlift', ['hamstrings', 'glutes'], 20, 'Soft knees, hinge at the hips, weights slide down the thighs.'),
  D('db-single-leg-rdl', 'Single Leg Romanian Deadlift', ['hamstrings', 'glutes'], 15, 'Hinge on one leg, the other reaches back. Hips square. Switch halfway.'),
  D('db-hip-thrust', 'Dumbbell Hip Thrust', ['glutes'], 25, 'Upper back on a bench, dumbbell on the hips, drive up and squeeze.'),
  D('db-glute-bridge', 'Dumbbell Glute Bridge', ['glutes', 'hamstrings'], 20, 'On your back, dumbbell on the hips, press up and squeeze.'),
  D('db-calf-raise', 'Dumbbell Calf Raise', ['calves'], 15, 'Dumbbells at your sides, rise high, lower slowly.'),
  D('db-russian-twist', 'Russian Twist', ['abs'], 10, 'Lean back, feet up if you can, rotate the dumbbell side to side.'),
  D('db-woodchop', 'Dumbbell Woodchop', ['abs', 'shoulders'], 10, 'Swing the dumbbell from high on one side to low on the other, rotating. Switch halfway.'),
  D('db-suitcase-carry', 'Suitcase Carry', ['abs'], 25, 'One heavy dumbbell at your side, walk tall without leaning. Switch halfway.'),
  // Bodyweight
  B('pull-up', 'Pull Up', ['lats'], 'Full hang to chin over the bar. Use a band or jump and lower slowly if needed.'),
  B('push-up', 'Push Up', ['chest', 'triceps'], 'Hands under shoulders, body in one line. Knees down is fine.'),
  B('triceps-dip', 'Bench Dip', ['triceps'], 'Hands on a bench behind you, lower until elbows reach 90°, press up.'),
  B('plank', 'Plank', ['abs'], 'Forearms down, body in one line. Squeeze glutes, breathe.'),
  B('side-plank', 'Side Plank', ['abs'], 'Elbow under shoulder, hips high. Switch sides halfway.'),
  B('dead-bug', 'Dead Bug', ['abs'], 'Low back pressed down, lower opposite arm and leg slowly.'),
  B('bicycle-crunch', 'Bicycle Crunch', ['abs'], 'Elbow toward the opposite knee, other leg long. Slow and controlled.'),
  B('hollow-hold', 'Hollow Hold', ['abs'], 'Low back down, arms and legs long and just off the floor.'),
  B('mountain-climber', 'Mountain Climber', ['abs'], 'High plank, drive knees in one at a time.'),
  B('cat-cow', 'Cat Cow', ['lower-back'], 'On hands and knees. Round the back up, then let the belly drop. Move with your breath.'),
  B('superman', 'Superman', ['lower-back', 'glutes'], 'Face down, lift arms and legs, hold a beat, lower.'),
  B('bodyweight-squat', 'Bodyweight Squat', ['quads', 'glutes'], 'Feet shoulder width, sit back and down, stand tall.'),
  B('reverse-lunge', 'Reverse Lunge', ['quads'], 'Step back, lower the back knee, drive up through the front foot.'),
  B('glute-bridge', 'Glute Bridge', ['glutes', 'hamstrings'], 'Feet flat, drive hips up, squeeze at the top.'),
  B('single-leg-kickback', 'Single Leg Kickback', ['glutes'], 'On hands and knees, kick one heel up to the ceiling. Switch halfway.'),
  B('fire-hydrant', 'Fire Hydrant', ['glutes', 'abductors'], 'On hands and knees, lift one bent knee out to the side. Switch halfway.'),
  B('standing-hip-abduction', 'Standing Hip Abduction', ['abductors'], 'Stand tall, lift one leg out to the side without leaning. Switch halfway.'),
  B('side-lying-leg-raise', 'Side-Lying Leg Raise', ['abductors'], 'On your side, top leg straight, lift and lower slowly. Switch halfway.'),
  B('clamshell', 'Clamshell', ['abductors', 'glutes'], 'On your side, knees bent, open the top knee without rolling back. Switch halfway.'),
  B('calf-raise', 'Calf Raise', ['calves'], 'Rise onto the balls of your feet, lower slowly.'),
  // Stretches (warm-up and cool-down)
  DY('arm-circle-forward', 'Forward Arm Circle', ['shoulders'], 'Arms out to the sides, small forward circles getting bigger.'),
  DY('leg-swing', 'Leg Swing', ['hamstrings', 'glutes'], 'Hold a wall, swing one leg forward and back, relaxed.', { sides: 'each' }),
  DY('worlds-greatest', 'World’s Greatest Stretch', ['quads', 'hamstrings'], 'Lunge, elbow to the instep, rotate the arm up to the ceiling.', { sides: 'each', reps: 5 }),
  DY('torso-twist', 'Standing Torso Twist', ['abs', 'lower-back'], 'Feet planted, arms loose, rotate side to side.', { reps: 10 }),
  DY('inchworm', 'Inchworm', ['hamstrings', 'abs'], 'Fold forward, walk hands out to a plank, walk back up.', { reps: 5 }),
  ST('thread-the-needle', 'Thread the Needle', ['lats', 'shoulders'], 'On hands and knees, slide one arm under the other and rest the shoulder down.', { sides: 'each' }),
  ST('cobra', 'Cobra', ['abs'], 'Face down, press up through the hands, hips stay down.'),
  ST('standing-side-bend', 'Standing Side Bend', ['lats'], 'Reach one arm overhead and lean the other way.', { sides: 'each' }),
  ST('pigeon', 'Pigeon Pose', ['glutes'], 'Front shin across the mat, back leg long, fold forward.', { sides: 'each', seconds: 45 }),
  ST('hamstring-stretch', 'Seated Hamstring Stretch', ['hamstrings'], 'One leg straight, reach toward the toes with a long back.', { sides: 'each' }),
  ST('calf-stretch', 'Wall Calf Stretch', ['calves'], 'Hands on a wall, back heel down, lean in.', { sides: 'each' }),
];

export const STRETCH_KINDS = new Set(['static', 'dynamic']);

/**
 * The exercise library: every built-in exercise once, by name, each with
 * its `equipment`. Exercises in the seed days that aren't listed above are
 * included too (as bodyweight or stretch).
 */
export function library() {
  const all = [];
  const seen = new Set();
  const add = (it) => {
    if (seen.has(it.name) || it.library === false) return;
    seen.add(it.name);
    all.push({ ...it, equipment: it.equipment || (STRETCH_KINDS.has(it.kind) ? 'stretch' : 'bodyweight') });
  };
  EXTRA.forEach(add);
  for (const d of Object.values(SEED_DAYS)) [...d.warmup, ...d.blocks.flatMap((b) => b.items), ...d.cooldown].forEach(add);
  return all.map((x) => JSON.parse(JSON.stringify(x)));
}

export const EQUIPMENT = { trx: 'TRX', dumbbell: 'Dumbbell', kettlebell: 'Kettlebell', rower: 'Rower', bodyweight: 'Bodyweight', stretch: 'Stretch' };

/**
 * Filter the library. kind: 'interval' (TRX, dumbbell, bodyweight) or 'stretch'.
 * equipment: '' for all. muscle: '' for all. q: words that must all appear in the name.
 * Exercises for `prefer` muscles come first, then alphabetical.
 */
export function filterLibrary(lib, { kind = 'interval', equipment = '', muscle = '', q = '', prefer = [] } = {}) {
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean);
  const pref = new Set(prefer);
  const rank = (x) => (x.muscles.some((m) => pref.has(m)) ? 0 : 1);
  return lib
    .filter((x) => (kind === 'stretch' ? x.equipment === 'stretch' : x.equipment !== 'stretch'))
    .filter((x) => !equipment || x.equipment === equipment)
    .filter((x) => !muscle || x.muscles.includes(muscle))
    .filter((x) => words.every((w) => x.name.toLowerCase().includes(w) || (EQUIPMENT[x.equipment] || '').toLowerCase() === w))
    .sort((x, y) => rank(x) - rank(y) || x.name.localeCompare(y.name));
}

/**
 * A library exercise ready to drop into a day. Intervals keep `seconds` (so a
 * block stays even) and use the weight you last used for it, if any.
 */
export function fromLibrary(entry, { kind, seconds, last } = {}) {
  const it = cleanItem({ ...entry, id: `x-${rid()}`, trend: null }, kind === 'interval' ? 'interval' : 'static');
  if (kind === 'interval') {
    it.kind = 'interval';
    if (seconds) it.seconds = seconds;
    if (last && last.weight && entry.equipment === 'dumbbell') it.weight = last.weight;
  } else if (it.kind === 'interval') {
    it.kind = 'static';
  }
  return it;
}
