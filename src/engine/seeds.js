// The built-in routines (A days, Conditioning, Mobility) and seed versions.

// ---------- seed data ----------

/** Conditioning's AMRAP. Mountain climbers replaced burpees in 1.24 (20 ≈ the time of 8 burpees); TRX rows replaced pull-ups in 1.35. */
export const AMRAP_NAME = 'AMRAP: 8 TRX Rows · 20 Mountain Climbers · 8 Squats';
export const AMRAP_CUE = 'As many rounds as you can. TRX rows: lean back, body straight, chest to the handles. Mountain climbers: 20 in all, 10 per leg. Count your rounds.';
/** The 1.24–1.34 AMRAP, with pull-ups. 1.35 swapped them for TRX rows. */
export const AMRAP_124_NAME = 'AMRAP: 8 Pull-Ups · 20 Mountain Climbers · 8 Squats';
export const AMRAP_124_CUE = 'As many rounds as you can. Mountain climbers: 20 in all, 10 per leg. Count your rounds.';
export const OLD_AMRAP_NAME = 'AMRAP: 8 Pull-Ups · 8 Burpees · 8 Squats';

/** Conditioning's warm-up: a TRX T Fly in place of the Scapular Pull-Up (1.36). */
// Kettlebell weights for a first workout; they adjust from your ratings.
export const KB_START = { 'Alt. KB Goblet Forward Lunge': 20, 'KB High Pull': 10, 'KB Goblet Squat': 20, 'Russian KB Swing': 20, 'KB High Plank Drag': 10 };
export const SCAP_SWAP = { id: 'c-trx-t-fly', name: 'TRX T Fly', muscles: ['shoulders', 'lats'], kind: 'interval', sets: 2, seconds: 40, reps: 8, weight: null, sides: 'none', trend: null,
  cue: 'Face the anchor, arms straight, open wide into a T. Squeeze the shoulder blades. Easy, it’s a warm-up.', equipment: 'trx' };

/** Rest between back-to-back exercises in a block, in seconds. Was 15 before 1.23. */
export const BLOCK_REST = 10;


// kind: 'static' (hold, sets × seconds), 'dynamic' (sets × reps, auto-paced),
// 'interval' (seconds of work per round, inside a block).
export const S = (id, name, muscles, kind, extra) => ({
  id, name, muscles, kind,
  sets: 2, seconds: 15, reps: 8, weight: null, sides: 'none', cue: '', trend: null,
  ...extra,
});
// Rowing machine (in place of running: there's a rower, not a run).
export const ROW_EASY = {
  id: 'row-easy', name: 'Easy Row', muscles: ['quads', 'lats'], kind: 'interval', sets: 2, seconds: 90, reps: 8, weight: null, sides: 'none', trend: null,
  cue: 'Easy pace, about 20 strokes a minute. Legs, lean back, then arms.', equipment: 'rower', cardio: true,
};
export const ROW_STEADY = {
  id: 'row', name: 'Row', muscles: ['quads', 'glutes', 'lats'], kind: 'interval', sets: 2, seconds: 420, reps: 8, weight: null, sides: 'none', trend: null,
  cue: 'Steady pace you can hold, about 24–26 strokes a minute. Note your distance at the end.', equipment: 'rower', cardio: true,
};

// Zone 2: steady aerobic work at a conversational effort, the kind of "regular
// aerobic exercise" recommended for heart health. About 150 minutes a week is the goal.
export const ZONE2_CUE = 'Easy to moderate: you can still talk in short sentences. About 20–22 strokes a minute. Ease off if you can’t.';
export const ROW_ZONE2 = {
  id: 'row-zone2', name: 'Zone 2 Row', muscles: ['quads', 'glutes', 'lats'], kind: 'interval', sets: 2, seconds: 1800, reps: 8, weight: null, sides: 'none', trend: null,
  cue: ZONE2_CUE, equipment: 'rower', cardio: true,
};

// Stacy Sims' approach (1.27): lift heavy with real rest, add short jump sets,
// and make hard intervals truly hard and short, keeping easy work easy.

/** Rest between rounds of a heavy block, in seconds: time to lift heavy again. */
export const HEAVY_REST = 45;
export const HEAVY_NAME = 'Heavy Lifts';
/** The second group of three (1.52). */
export const HEAVY_NAME_2 = 'Heavy Lifts 2';

/** Jump Rope took Pogo Hops' place in 1.39 (Squat Jumps stay, for the big landings). */
export const JUMP_ROPE = { name: 'Jump Rope', muscles: ['calves'], cue: 'Light, quick hops on the balls of your feet, knees soft. Turn the rope with your wrists, elbows in. No rope? Hop in place.' };

/** Short, low-volume jump training before lifting, for bone and power. */
export function jumpBlock(dayId) {
  const J = (id, name, muscles, cue) => I(`jump-${dayId}-${id}`, name, muscles, null, cue, { seconds: 20, equipment: 'bodyweight' });
  return {
    id: `jumps-${dayId}`, name: 'Jumps', rounds: 3, rest: BLOCK_REST, roundRest: 45,
    items: [
      J('squat-jump', 'Squat Jump', ['quads', 'glutes'], 'About 8 jumps. Jump tall, land soft and quiet, reset between each. Swap for fast step-ups if knees complain.'),
      J('jump-rope', JUMP_ROPE.name, JUMP_ROPE.muscles, JUMP_ROPE.cue),
    ],
  };
}

/** Sprint intervals on the rower: 30 s hard, 30 s easy (1:1, since 1.34; was 20 s on, 100 s off). */
export const SPRINT_ROUNDS = 6;
export const SPRINT_CUE = 'Hard: about 9 out of 10. Strong legs, fast strokes. Stop if you feel chest pain or dizziness.';
export const SPRINT_ON = 30;
export const SPRINT_OFF = 30;
export const RECOVER_CUE = 'Very easy, keep the handle moving. Catch your breath for the next one.';
export const OLD_RECOVER_CUE = 'Very easy. Breathe all the way down before the next sprint.';
export function sprintBlock() {
  return {
    id: 'c-sprint', name: 'Sprint Row', rounds: SPRINT_ROUNDS, rest: 0, roundRest: 0,
    items: [
      { ...ROW_STEADY, id: 'row-sprint', name: 'Row Sprint', seconds: SPRINT_ON, cue: SPRINT_CUE },
      { ...ROW_EASY, id: 'row-recover', name: 'Recovery Row', seconds: SPRINT_OFF, cue: RECOVER_CUE },
    ],
  };
}

export const INTERVAL_CUE = 'Hard but steady: about 8 out of 10, only a few words at a time. About 26–30 strokes a minute. Hold the same pace all 4 minutes.';

/** Minutes of the cardio finisher on strength days. */
export const FINISHER_SECONDS = 300;

/** A 5-minute easy row that ends a strength day, before the cool-down. */
export function cardioBlock(dayId, seconds = FINISHER_SECONDS) {
  return {
    id: `cardio-${dayId}`, name: 'Cardio Finisher', rounds: 1, rest: 0, roundRest: 0,
    items: [{ ...ROW_ZONE2, id: `cardio-${dayId}-row`, seconds }],
  };
}

// Mobility moves: timed intervals with no equipment (mat optional).
export const M = (id, name, muscles, seconds, cue) => ({
  id, name, muscles, kind: 'interval', sets: 2, seconds, reps: 8, weight: null, sides: 'none', cue, trend: null, equipment: 'bodyweight',
});
export const I = (id, name, muscles, weight, cue, extra) => S(id, name, muscles, 'interval', { seconds: 45, weight, cue, ...extra });

export const SEED_DAYS = {
  upper: {
    id: 'upper',
    name: 'Upper Body Day',
    warmup: [
      S('chest-expansion', 'Chest Expansion', ['chest'], 'static', { cue: 'Clasp hands behind you, squeeze shoulder blades, lift the chest.' }),
      S('bench-t-spine', 'Bench T-Spine Stretch', ['lats'], 'static', { cue: 'Kneel, elbows on a bench, hands together. Sink the chest toward the floor.' }),
      S('backward-arm-circle', 'Backward Arm Circle', ['shoulders'], 'dynamic', { cue: 'Arms straight out to the sides. Slow circles backward, getting bigger.' }),
    ],
    blocks: [
      {
        id: 'u-b1', name: HEAVY_NAME, rounds: 3, rest: BLOCK_REST, roundRest: HEAVY_REST,
        items: [
          I('db-bench-press', 'Dumbbell Bench Press', ['chest'], 17.5, 'Feet planted, shoulder blades squeezed. Press up over the chest.'),
          I('pull-up', 'Pull Up', ['lats'], null, 'Full hang to chin over the bar. Use a band or jump and lower slowly if needed.'),
          I('side-lateral-front-raise', 'Side Laterals to Front Raise', ['shoulders'], 5, 'Raise to the sides to shoulder height, lower, then raise to the front.'),
        ],
      },
      {
        id: 'u-b2', name: HEAVY_NAME_2, rounds: 3, rest: BLOCK_REST, roundRest: HEAVY_REST,
        items: [
          I('db-reverse-fly', 'Dumbbell Reverse Fly', ['shoulders', 'lats'], 5, 'Hinge forward, arms out wide, squeeze the shoulder blades.'),
          I('db-bicep-curl', 'Dumbbell Bicep Curl', ['biceps'], 15, 'Elbows pinned to your sides. Lower slowly.'),
          I('db-kickback', 'Dumbbell Kickbacks', ['triceps'], 10, 'Hinge forward, upper arm still. Straighten the elbow all the way back.'),
        ],
      },
      {
        id: 'u-b3', name: 'Core', rounds: 3, rest: BLOCK_REST, roundRest: 30,
        items: [
          I('plank', 'Plank', ['abs'], null, 'Forearms down, body in one line. Squeeze glutes, breathe.'),
          I('cat-cow', 'Cat Cow', ['lower-back'], null, 'On hands and knees. Round the back up, then let the belly drop. Move with your breath.'),
        ],
      },
    ],
    // After-workout stretches, chosen for the muscles this day works.
    cooldown: [
      S('doorway-chest', 'Doorway Chest Stretch', ['chest'], 'static', { sets: 1, seconds: 30, cue: 'Forearms on the door frame at shoulder height. Step through gently.' }),
      S('cross-body-shoulder', 'Cross-Body Shoulder Stretch', ['shoulders'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'Pull one arm across the chest with the other hand. Shoulder down.' }),
      S('overhead-triceps', 'Overhead Triceps Stretch', ['triceps'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'Hand down the middle of your back, other hand eases the elbow back.' }),
      S('childs-pose', 'Child’s Pose', ['lats', 'lower-back'], 'static', { sets: 1, seconds: 45, cue: 'Knees wide, hips to heels, arms long. Breathe into your back.' }),
    ],
  },
  lower: {
    id: 'lower',
    name: 'Lower Body Day',
    warmup: [
      S('lunge-ankle-grab', 'Lunge with Ankle Grab', ['quads'], 'static', { sides: 'each', cue: 'Low lunge, back knee down. Reach back for the back ankle.' }),
      S('bird-dog', 'Bird Dog', ['abs'], 'dynamic', { cue: 'On hands and knees, reach opposite arm and leg long. Keep hips level.' }),
    ],
    blocks: [
      {
        id: 'l-b1', name: HEAVY_NAME, rounds: 3, rest: BLOCK_REST, roundRest: HEAVY_REST,
        items: [
          I('db-sumo-squat', 'Dumbbell Sumo Squat', ['quads', 'glutes'], 20, 'Wide stance, toes out, one dumbbell hanging. Sit straight down.', { equipment: 'dumbbell' }),
          I('db-glute-bridge', 'Dumbbell Glute Bridge', ['glutes', 'hamstrings'], 20, 'On your back, dumbbell on the hips, press up and squeeze.', { equipment: 'dumbbell' }),
          I('db-lunge', 'Dumbbell Lunge', ['quads'], 5, 'Step forward, both knees to 90°. Push back up through the front heel.'),
        ],
      },
      {
        id: 'l-b2', name: HEAVY_NAME_2, rounds: 3, rest: BLOCK_REST, roundRest: HEAVY_REST,
        items: [
          I('trx-squat', 'TRX Squat', ['quads'], null, 'Hold the straps, sit back to a deep squat, stand tall.'),
          I('db-calf-raise', 'Dumbbell Calf Raise', ['calves'], 15, 'Dumbbells at your sides, rise high, lower slowly.'),
          I('standing-hip-abduction', 'Standing Hip Abduction', ['abductors'], null, 'Stand tall, lift one leg out to the side without leaning. Switch halfway.'),
        ],
      },
      {
        id: 'l-b3', name: 'Core', rounds: 3, rest: BLOCK_REST, roundRest: 30,
        items: [
          I('plank', 'Plank', ['abs'], null, 'Forearms down, body in one line. Squeeze glutes, breathe.'),
          I('cat-cow', 'Cat Cow', ['lower-back'], null, 'On hands and knees. Round the back up, then let the belly drop. Move with your breath.'),
        ],
      },
    ],
    cooldown: [
      S('standing-quad', 'Standing Quad Stretch', ['quads'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'Heel to glute, knees together, hips forward. Hold a wall if needed.' }),
      S('figure-four', 'Figure-Four Stretch', ['glutes'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'On your back, ankle over the opposite knee. Pull the thigh toward you.' }),
      S('seated-hip-crossover', 'Seated Hip Cross-Over', ['abductors'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'Sit tall, cross one foot over the straight leg and hug the knee across.' }),
      S('knees-to-chest', 'Knees to Chest', ['lower-back'], 'static', { sets: 1, seconds: 45, cue: 'On your back, hug both knees in. Let the low back relax into the floor.' }),
    ],
  },
  // A 30-minute hybrid day: warm-up, run, AMRAP, kettlebell strength, cool-down.
  conditioning: {
    id: 'conditioning',
    name: 'Conditioning',
    warmup: [],
    blocks: [
      {
        id: 'c-warm', name: 'Warm-up', rounds: 1, rest: 0, roundRest: 0,
        items: [
          I('inchworm-move', 'Inchworm', ['hamstrings', 'abs'], null, 'Fold forward, walk hands out to a plank, walk back up.', { seconds: 40, equipment: 'bodyweight' }),
          I('push-up-down-dog', 'Push-Up to Downward Dog', ['chest', 'shoulders'], null, 'One push-up, then push hips up and back into downward dog.', { seconds: 40, equipment: 'bodyweight' }),
          I('tabletop-cat-cow', 'Tabletop Cat Cow', ['lower-back'], null, 'On hands and knees. Round the back up, then let the belly drop.', { seconds: 40, equipment: 'bodyweight' }),
          I('alt-worlds-greatest', 'Alt. World’s Greatest Stretch', ['quads', 'hamstrings'], null, 'Lunge, elbow to the instep, rotate the arm to the ceiling. Alternate sides.', { seconds: 40, equipment: 'bodyweight' }),
          SCAP_SWAP,
          ROW_EASY,
        ],
      },
      {
        ...sprintBlock(),
      },
      {
        id: 'c-amrap', name: 'Conditioning', rounds: 1, rest: 0, roundRest: 0,
        items: [
          I('amrap-pbs', AMRAP_NAME, ['lats', 'abs', 'quads'], null, AMRAP_CUE, { seconds: 360, library: false }),
        ],
      },
      {
        id: 'c-strength', name: 'Strength', rounds: 1, rest: 0, roundRest: 0,
        items: [
          I('kb-goblet-lunge', 'Alt. KB Goblet Forward Lunge', ['quads', 'glutes'], 20, 'Bell at the chest, step forward, back knee down. Alternate legs.', { seconds: 60, equipment: 'kettlebell' }),
          I('kb-high-pull', 'KB High Pull', ['shoulders', 'glutes'], 10, 'Hinge, then drive the hips and pull the bell to chest height, elbow high.', { seconds: 60, equipment: 'kettlebell' }),
          I('kb-goblet-squat', 'KB Goblet Squat', ['quads', 'glutes'], 20, 'Bell at the chest, sit between your heels, chest up.', { seconds: 60, equipment: 'kettlebell' }),
          I('kb-swing', 'Russian KB Swing', ['glutes', 'hamstrings'], 20, 'Hinge and snap the hips. The bell floats to chest height; arms stay loose.', { seconds: 60, equipment: 'kettlebell' }),
          I('kb-plank-drag', 'KB High Plank Drag', ['abs', 'shoulders'], 10, 'High plank, reach under and drag the bell across. Hips stay square.', { seconds: 60, equipment: 'kettlebell' }),
        ],
      },
    ],
    cooldown: [
      S('childs-pose-side', 'Child’s Pose Hold', ['lats', 'lower-back'], 'static', { sets: 1, seconds: 45, sides: 'each', cue: 'Hips to heels, walk both hands to one side to stretch the opposite side.' }),
      S('tabletop-thread-needle', 'Tabletop Thread the Needle Hold', ['lats', 'shoulders'], 'static', { sets: 1, seconds: 45, sides: 'each', cue: 'On hands and knees, slide one arm under the other and rest the shoulder down.' }),
      S('lizard', 'Lizard Hold', ['quads', 'glutes'], 'static', { sets: 1, seconds: 45, sides: 'each', cue: 'Low lunge, both hands inside the front foot. Sink the hips.' }),
      S('half-split', 'Half Split Hold', ['hamstrings'], 'static', { sets: 1, seconds: 45, sides: 'each', cue: 'Back knee down, front leg straight, fold over it with a long back.' }),
    ],
  },
  // A 30-minute mat routine. Reps and breaths are timed at about 8 s each;
  // "each side" moves switch at the halfway blip.
  mobility: {
    id: 'mobility',
    name: 'Mobility',
    warmup: [],
    blocks: [
      {
        id: 'm-prep', name: 'Movement Prep', rounds: 2, rest: 5, roundRest: 15,
        items: [
          M('full-breaths', 'Full Breaths', ['abs'], 40, '5 full inhales and exhales.'),
          M('mob-childs-pose', 'Child’s Pose', ['lats', 'lower-back'], 40, 'Hold for 5 full breaths.'),
          M('cat-cow', 'Cat Cow', ['lower-back'], 40, '5 reps. Inhale to cow, exhale to cat.'),
        ],
      },
      {
        id: 'm-1', name: 'Mobility 1', rounds: 2, rest: 5, roundRest: 15,
        items: [
          M('bird-dog-each', 'Bird Dogs Each Side', ['abs', 'lower-back', 'glutes'], 80, '5 slow reps per side. Inhale to reach, exhale elbow to knee. Switch sides at the halfway blip.'),
          M('thread-needle-each', 'Thread the Needle Each Side', ['lats', 'shoulders'], 80, '3 reps per side, holding the end position for a few breaths. Switch sides at the halfway blip.'),
        ],
      },
      {
        id: 'm-2', name: 'Mobility 2', rounds: 2, rest: 5, roundRest: 15,
        items: [
          M('hip-flexor-half-split-r', 'Kneeling Hip Flexor into Half Splits (Right)', ['quads', 'hamstrings'], 60, 'Right leg forward, 5 reps. Hold the end positions as long as needed.'),
          M('kneeling-quad-r', 'Kneeling Quad Stretch (Right)', ['quads'], 40, 'Right leg forward. Hold for 4–5 full breaths.'),
          M('hip-flexor-half-split-l', 'Kneeling Hip Flexor into Half Splits (Left)', ['quads', 'hamstrings'], 60, 'Left leg forward, 5 reps. Hold the end positions as long as needed.'),
          M('kneeling-quad-l', 'Kneeling Quad Stretch (Left)', ['quads'], 40, 'Left leg forward. Hold for 4–5 full breaths.'),
        ],
      },
      {
        id: 'm-3', name: 'Mobility 3', rounds: 2, rest: 5, roundRest: 15,
        items: [
          M('seated-side-bends', 'Seated Side Bends', ['lats'], 45, '6 reps, alternating. Hold the end position as long as needed.'),
          M('seated-forward-fold', 'Seated Forward Fold', ['hamstrings', 'lower-back'], 40, 'Hold for 5 full breaths.'),
          M('ninety-ninety-switches', '90/90 Supported Switches', ['glutes', 'abductors'], 75, '12 reps, alternating. Hold the end position on each side as long as needed.'),
        ],
      },
      {
        id: 'm-4', name: 'Mobility 4', rounds: 1, rest: 5, roundRest: 15,
        items: [
          M('hip-twisters', 'Hip Twisters', ['abs', 'lower-back'], 45, '12 reps, alternating.'),
          M('knee-hug-spinal-twist', 'Lying Knee Hug to Spinal Twist Each Side', ['lower-back', 'glutes'], 80, 'Hold one side for 5 full breaths, then switch at the halfway blip.'),
          M('figure-4-each', 'Figure 4 Stretch Each Leg', ['glutes'], 80, 'Hold one side for 5 full breaths, then switch at the halfway blip.'),
          M('down-dog', 'Down Dog', ['hamstrings', 'calves', 'shoulders'], 40, 'Hold for 5 full breaths.'),
          M('mob-childs-pose-end', 'Child’s Pose', ['lats', 'lower-back'], 40, 'Hold for 5 full breaths.'),
        ],
      },
    ],
    cooldown: [],
  },
  // Steady cardio day: 5 easy minutes, then 30 in Zone 2.
  zone2: {
    id: 'zone2',
    name: 'Zone 2 Row',
    warmup: [],
    blocks: [
      {
        id: 'z-row', name: 'Steady Row', rounds: 1, rest: 0, roundRest: 0,
        items: [
          { ...ROW_EASY, id: 'z-row-easy', seconds: 300, cue: 'Warm up: easy pace, about 18–20 strokes a minute.' },
          { ...ROW_ZONE2, id: 'z-row-zone2', seconds: 1800 },
        ],
      },
    ],
    cooldown: [
      S('z-quad', 'Standing Quad Stretch', ['quads'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'Heel to glute, knees together, hips forward. Hold a wall if needed.' }),
      S('z-hamstring', 'Seated Hamstring Stretch', ['hamstrings'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'One leg straight, reach toward the toes with a long back.' }),
      S('z-figure-four', 'Figure-Four Stretch', ['glutes'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'On your back, ankle over the opposite knee. Pull the thigh toward you.' }),
      S('z-childs', 'Child’s Pose', ['lats', 'lower-back'], 'static', { sets: 1, seconds: 45, cue: 'Knees wide, hips to heels, arms long. Breathe into your back.' }),
    ],
  },
  // Hard intervals: aerobic exercise at a higher effort. 4 × 4 minutes hard, 3 easy.
  intervals: {
    id: 'intervals',
    name: 'Row Intervals',
    warmup: [],
    blocks: [
      {
        id: 'i-warm', name: 'Warm-up', rounds: 1, rest: 0, roundRest: 0,
        items: [{ ...ROW_EASY, id: 'i-row-easy', seconds: 300, cue: 'Warm up: easy pace, about 18–20 strokes a minute.' }],
      },
      {
        id: 'i-row', name: 'Intervals', rounds: 4, rest: 0, roundRest: 0,
        items: [
          { ...ROW_STEADY, id: 'i-row-hard', name: 'Hard Row', seconds: 240, cue: INTERVAL_CUE },
          { ...ROW_EASY, id: 'i-row-recover', name: 'Recovery Row', seconds: 180, cue: 'Very easy. Let your breathing settle before the next one.' },
        ],
      },
    ],
    cooldown: [
      S('i-quad', 'Standing Quad Stretch', ['quads'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'Heel to glute, knees together, hips forward. Hold a wall if needed.' }),
      S('i-hamstring', 'Seated Hamstring Stretch', ['hamstrings'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'One leg straight, reach toward the toes with a long back.' }),
      S('i-figure-four', 'Figure-Four Stretch', ['glutes'], 'static', { sets: 1, seconds: 30, sides: 'each', cue: 'On your back, ankle over the opposite knee. Pull the thigh toward you.' }),
      S('i-childs', 'Child’s Pose', ['lats', 'lower-back'], 'static', { sets: 1, seconds: 45, cue: 'Knees wide, hips to heels, arms long. Breathe into your back.' }),
    ],
  },
};

// Strength days end with a Zone 2 row (the B days add theirs in b-days.js).
for (const id of ['upper', 'lower']) SEED_DAYS[id].blocks.push(cardioBlock(id));
// Lower days start with jumps (the flow goes in front of them).
SEED_DAYS.lower.blocks.unshift(jumpBlock('lower'));

/** Bumped when a built-in routine is added; existing data gets it once. */
export const SEED_VERSION = 20;
export const SEED_ADDED = { conditioning: 2, mobility: 3, 'upper-b': 4, 'lower-b': 4, zone2: 9, intervals: 10, flow: 20 };
