// Bodyweight only: the routine with no equipment. Dumbbells, kettlebells,
// TRX, the pull-up bar and the rower are swapped for moves that need only
// your body (a chair or a stair at most). Same slots, same
// interval lengths and rounds. The swaps run on a copy; the routine itself,
// its weights and its ratings are untouched.

const copy = (x) => JSON.parse(JSON.stringify(x));

const M = (name, muscles, cue) => ({ name, muscles, cue });

export const BW_MOVES = {
  superman: M('Superman Pull', ['lats', 'shoulders'], 'Face down, arms overhead. Lift chest and arms, then pull the elbows down to your ribs like a pull-up. Squeeze, reach back out.'),
  snowAngel: M('Reverse Snow Angel', ['lats', 'shoulders'], 'Face down, forehead on the floor, arms by your sides. Lift the arms and sweep them overhead and back, squeezing the shoulder blades.'),
  pushUp: M('Push-Up', ['chest', 'triceps', 'shoulders'], 'Hands under shoulders, body in one line. Lower slowly, press up. Knees down is fine.'),
  widePushUp: M('Wide Push-Up', ['chest', 'shoulders'], 'Hands wider than shoulders. Lower for 3 counts, press up. Knees down is fine.'),
  pike: M('Pike Push-Up', ['shoulders', 'triceps'], 'Hips high in an upside-down V. Bend the elbows to bring your head toward the floor, press back up.'),
  diamond: M('Diamond Push-Up', ['triceps', 'chest'], 'Hands close under the chest, elbows brush your ribs. Knees down is fine.'),
  taps: M('Plank Shoulder Taps', ['abs', 'shoulders'], 'High plank, feet wide. Tap the opposite shoulder without rocking the hips.'),
  tRaise: M('Prone T Raise', ['shoulders', 'lats'], 'Face down, arms out in a T, thumbs up. Lift the arms and squeeze the shoulder blades.'),
  revLunge: M('Reverse Lunge', ['quads', 'glutes'], 'Step back, back knee down softly, drive through the front heel. Alternate legs.'),
  curtsy: M('Curtsy Lunge', ['glutes', 'quads', 'abductors'], 'Step one foot behind and across, sink, stand tall. Alternate sides.'),
  slGlute: M('Single-Leg Glute Bridge', ['glutes', 'hamstrings'], 'On your back, one foot planted, the other leg up. Press up and squeeze. Switch halfway.'),
  tempoSquat: M('Tempo Squat', ['quads', 'glutes'], '3 counts down, pause at the bottom, stand up fast.'),
  tempoSumo: M('Tempo Sumo Squat', ['quads', 'glutes'], 'Wide stance, toes out. 3 counts down, pause, stand up fast.'),
  slRdl: M('Single-Leg Hip Hinge', ['hamstrings', 'glutes'], 'Hinge forward on one leg, the other reaches back, hips square, back flat. Hold a wall if needed. Switch halfway.'),
  yRaise: M('Prone Y Raise', ['shoulders', 'lats'], 'Face down, arms overhead in a Y, thumbs up. Lift the arms and squeeze the shoulder blades down.'),
  splitSquat: M('Split Squat', ['quads', 'glutes'], 'Staggered stance, both feet planted. Sink straight down until the back knee nearly touches, drive up. Switch halfway.'),
  sideLunge: M('Side Lunge', ['quads', 'glutes', 'abductors'], 'Big step to the side, sit back into that hip, other leg straight. Push back to the middle. Alternate.'),
  squatJump: M('Squat Jump', ['quads', 'glutes', 'calves'], 'Squat, jump, land soft and sink straight into the next one.'),
  kneeTuck: M('Plank Knee Tuck', ['abs'], 'High plank, bring one knee to the chest, then the other. Hips stay level.'),
  pikeWalk: M('Plank to Pike', ['abs', 'shoulders'], 'From high plank, push the hips up into a V, then lower back to plank with control.'),
  climber: M('Mountain Climber', ['abs', 'quads'], 'High plank, drive the knees in one at a time. Steady pace, hips low.'),
  plank: M('Plank', ['abs'], 'Forearms down, body in one line. Squeeze glutes and belly.'),
  sidePlank: M('Side Plank', ['abs'], 'On one forearm, hips up, body in one line. Switch halfway.'),
  calf: M('Single-Leg Calf Raise', ['calves'], 'On one foot, hold a wall for balance. Rise high, lower slow. Switch halfway.'),
  twist: M('Russian Twist', ['abs'], 'Sit, lean back, feet up or down. Rotate side to side, hands together.'),
  woodchop: M('Standing Woodchop', ['abs', 'shoulders'], 'Hands together, sweep from high over one shoulder down across to the opposite knee. Switch halfway.'),
  stepUp: M('Step Up', ['quads', 'glutes'], 'Onto a stair or sturdy chair, drive through the top heel, step down slow. Switch halfway.'),
  walkout: M('Glute Bridge Walkout', ['hamstrings', 'glutes'], 'Hips up in a bridge, walk the heels out a few steps and back in. Hips stay high.'),
  squatPress: M('Squat to Overhead Reach', ['quads', 'shoulders', 'glutes'], 'Squat down, drive up fast and reach both arms overhead.'),
  airRope: M('Air Jump Rope', ['calves'], 'No rope: light, quick hops on the balls of your feet, wrists circling like you’re turning one.'),
  march: M('March in Place', ['quads'], 'Easy pace, knees up, arms swinging. Breathe through your nose.'),
  highKnees: M('High Knees', ['quads', 'abs'], 'Fast feet, knees to hip height, pump the arms. Low-impact: fast march.'),
  hardCardio: M('Bodyweight Cardio', ['quads', 'glutes', 'abs'], 'Hard effort, switch every 30 s: high knees, jumping jacks, skaters. Breathing hard but steady.'),
};

/** Exercise name → the bodyweight move for it. */
const SWAP = {
  'Pull Up': 'superman',
  'Dumbbell Bench Press': 'pushUp',
  'Incline Dumbbell Press': 'widePushUp',
  'Side Laterals to Front Raise': 'pike',
  'Arnold Press': 'pike',
  'Dumbbell Kickbacks': 'diamond',
  'Overhead Triceps Extension': 'diamond',
  'TRX Row': 'snowAngel',
  'Bent-Over Dumbbell Row': 'superman',
  'Renegade Row': 'taps',
  'TRX T Fly': 'tRaise',
  'Dumbbell Lunge': 'revLunge',
  'Dumbbell Glute Bridge': 'slGlute',
  'Dumbbell Sumo Squat': 'tempoSumo',
  'TRX Squat': 'tempoSquat',
  'Goblet Squat': 'tempoSquat',
  'Dumbbell Romanian Deadlift': 'slRdl',
  'Dumbbell Step Up': 'stepUp',
  'Dumbbell Hip Thrust': 'slGlute',
  'TRX Hamstring Curl': 'walkout',
  'TRX Crossing Balance Lunge': 'curtsy',
  'Alt. KB Goblet Forward Lunge': 'revLunge',
  'KB High Pull': 'superman',
  'KB Goblet Squat': 'tempoSquat',
  'Russian KB Swing': 'squatPress',
  'KB High Plank Drag': 'taps',
  'Jump Rope': 'airRope',
  'Easy Row': 'march',
  'Recovery Row': 'march',
  'Row Sprint': 'highKnees',
  'Hard Row': 'hardCardio',
  'Zone 2 Row': 'march',
  'Row': 'march',
  // The library
  'TRX Single Arm Row': 'superman',
  'TRX Chest Press': 'pushUp',
  'TRX Chest Fly': 'widePushUp',
  'TRX Atomic Push Up': 'pushUp',
  'TRX Triceps Press': 'diamond',
  'TRX Y Fly': 'yRaise',
  'TRX Face Pull': 'tRaise',
  'TRX Jump Squat': 'squatJump',
  'TRX Pistol Squat': 'splitSquat',
  'TRX Suspended Lunge': 'splitSquat',
  'TRX Side Lunge': 'sideLunge',
  'TRX Hip Press': 'slGlute',
  'TRX Knee Tuck': 'kneeTuck',
  'TRX Pike': 'pikeWalk',
  'TRX Mountain Climber': 'climber',
  'TRX Plank': 'plank',
  'TRX Side Plank': 'sidePlank',
  'TRX Calf Raise': 'calf',
  'Dumbbell Floor Press': 'pushUp',
  'Dumbbell Fly': 'widePushUp',
  'Dumbbell Pullover': 'snowAngel',
  'Dumbbell Row': 'superman',
  'Dumbbell Reverse Fly': 'tRaise',
  'Dumbbell Shoulder Press': 'pike',
  'Lateral Raise': 'tRaise',
  'Front Raise': 'yRaise',
  'Dumbbell Upright Row': 'yRaise',
  'Dumbbell Skull Crusher': 'diamond',
  'Dumbbell Reverse Lunge': 'revLunge',
  'Dumbbell Lateral Lunge': 'sideLunge',
  'Bulgarian Split Squat': 'splitSquat',
  'Single Leg Romanian Deadlift': 'slRdl',
  'Dumbbell Calf Raise': 'calf',
  'Russian Twist': 'twist',
  'Dumbbell Woodchop': 'woodchop',
  'Suitcase Carry': 'sidePlank',
};

/**
 * For exercises not listed above (ones you made yourself): the first rule
 * whose pattern matches the name picks the bodyweight move.
 */
const RULES = [
  [/deadlift|\brdl\b|hinge|good ?morning/i, 'slRdl'],
  [/swing|clean|snatch|thruster/i, 'squatPress'],
  [/pullover/i, 'snowAngel'],
  [/upright row|y fly|front raise/i, 'yRaise'],
  [/reverse fly|rear delt|face pull|pull.?apart|t fly|lateral raise|raise/i, 'tRaise'],
  [/row|pull|chin/i, 'superman'],
  [/shoulder press|overhead press|military|arnold|push press/i, 'pike'],
  [/tricep|kickback|skull|extension|dip/i, 'diamond'],
  [/incline|fly/i, 'widePushUp'],
  [/press|push/i, 'pushUp'],
  [/thrust|bridge/i, 'slGlute'],
  [/step.?up/i, 'stepUp'],
  [/side lunge|lateral lunge|cossack/i, 'sideLunge'],
  [/split squat|pistol/i, 'splitSquat'],
  [/lunge/i, 'revLunge'],
  [/sumo/i, 'tempoSumo'],
  [/squat/i, 'tempoSquat'],
  [/calf/i, 'calf'],
  [/twist|chop|rotation/i, 'twist'],
  [/carry|plank|drag/i, 'taps'],
];

/** Needs equipment: a weight, the rower, or gear in the name. */
const GEAR = /\b(TRX|KB|kettlebell|dumbbells?|barbell|band(ed)?|cable|bench|pull.?ups?|chin.?ups?)\b/i;
const needsGear = (it) => !!it.weight || !!it.cardio || GEAR.test(it.name);

const AMRAP_BW = { name: 'AMRAP: 8 Push-Ups · 20 Mountain Climbers · 8 Squats', cue: 'As many rounds as you can, steady pace. Knees-down push-ups are fine.' };

function swapTo(it, key) {
  const m = BW_MOVES[key];
  return { ...it, id: `${it.id}-bw`, name: m.name, muscles: m.muscles.slice(), cue: m.cue, weight: null, trend: null, holdUntil: null };
}

/** The bodyweight version of one exercise (or the exercise itself if it needs nothing). */
export function bodyweightItem(it) {
  const key = SWAP[it.name];
  if (key) return swapTo(it, key);
  if (/^AMRAP:.*TRX/i.test(it.name)) return { ...it, id: `${it.id}-bw`, ...AMRAP_BW, weight: null };
  if (!needsGear(it)) return it;
  // Exercises you made: rowing → marching (hard efforts → high knees); the rest by pattern.
  if (it.cardio) return swapTo(it, /sprint|hard|fast/i.test(it.name) ? 'highKnees' : 'march');
  const rule = RULES.find(([re]) => re.test(it.name));
  if (rule) return swapTo(it, rule[1]);
  // Nothing matches: the same move with the equipment words and weight taken off.
  const name = it.name.replace(GEAR, '').replace(/\s{2,}/g, ' ').trim() || it.name;
  return { ...it, id: `${it.id}-bw`, name, weight: null, trend: null, holdUntil: null };
}

/** A routine's name on bodyweight days: Row Intervals is just Intervals. */
export function bodyweightTitle(name) {
  return name.replace(/^Row (?=Intervals)/, '');
}

const BLOCK_NAME = { 'Sprint Row': 'Sprints', 'Steady Row': 'Steady Cardio' };

/** Weighted curls have no good no-equipment version, so they're left out. */
export function droppedInBodyweight(it) {
  return /\bcurl\b/i.test(it.name) && !/hamstring|leg curl/i.test(it.name) && (!!it.weight || /dumbbell|hammer|bicep|KB|kettlebell/i.test(it.name));
}

/** A routine (any length) with every exercise swapped for its bodyweight version. */
export function bodyweightDay(day) {
  const d = copy(day);
  const swapAll = (items) => items.filter((it) => !droppedInBodyweight(it)).map(bodyweightItem);
  return {
    ...d,
    name: `${bodyweightTitle(d.name)} · Bodyweight`,
    bodyweight: true,
    warmup: swapAll(d.warmup),
    cooldown: swapAll(d.cooldown),
    blocks: d.blocks.map((b) => ({ ...b, name: BLOCK_NAME[b.name] || b.name, items: swapAll(b.items) })).filter((b) => b.items.length),
  };
}
