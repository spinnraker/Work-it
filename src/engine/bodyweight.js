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
  slRdl: M('Single-Leg Romanian Deadlift', ['hamstrings', 'glutes'], 'Hinge on one leg, the other reaches back, hips square. Hold a wall if needed. Switch halfway.'),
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
};

const AMRAP_BW = { name: 'AMRAP: 8 Push-Ups · 20 Mountain Climbers · 8 Squats', cue: 'As many rounds as you can, steady pace. Knees-down push-ups are fine.' };

/** The bodyweight version of one exercise (or the exercise itself if it needs nothing). */
export function bodyweightItem(it) {
  const key = SWAP[it.name];
  if (key) {
    const m = BW_MOVES[key];
    return { ...it, id: `${it.id}-bw`, name: m.name, muscles: m.muscles.slice(), cue: m.cue, weight: null, trend: null, holdUntil: null };
  }
  if (/^AMRAP:.*TRX/i.test(it.name)) return { ...it, id: `${it.id}-bw`, ...AMRAP_BW, weight: null };
  // Exercises you added: rowing → marching; TRX or weights → the same move with no equipment.
  if (it.cardio) return { ...it, id: `${it.id}-bw`, name: BW_MOVES.march.name, cue: BW_MOVES.march.cue, weight: null };
  if (it.weight || /\bTRX\b|\bKB\b|kettlebell|dumbbell/i.test(it.name)) {
    const name = it.name.replace(/\b(TRX|KB|Kettlebell|Dumbbell)\s+/gi, '').trim() || it.name;
    return { ...it, id: `${it.id}-bw`, name, weight: null, trend: null, holdUntil: null };
  }
  return it;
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
    name: `${d.name.replace(/^Row (?=Intervals)/, '')} · Bodyweight`,
    bodyweight: true,
    warmup: swapAll(d.warmup),
    cooldown: swapAll(d.cooldown),
    blocks: d.blocks.map((b) => ({ ...b, name: BLOCK_NAME[b.name] || b.name, items: swapAll(b.items) })).filter((b) => b.items.length),
  };
}
