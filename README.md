# Work it

Upper body and lower body interval workouts that run themselves: warm-up, timed circuits, then cool-down stretches. It times every interval and rest with tones, a voice announces the next exercise, the screen shows and the weight to grab, and keeps your log. Same look and setup as Habito, DTF and Pomo: black and white, no account, works offline.

## Use it

```sh
npm start          # http://localhost:8080
npm test           # engine tests
```

Works on phones and tablets, portrait or landscape. While a workout runs the screen always fits without scrolling: the timer shrinks to whatever room is left. In landscape the workout screen puts the exercise on the left and the timer and controls on the right; on wide screens the Workout tab and the Log go into two columns too. No dependencies and no build step. To put it on your iPhone, host the folder on any static host (GitHub Pages works: Settings → Pages → deploy from this branch), open it in Safari, then Share → Add to Home Screen. It runs full-screen and offline. Data stays on the device; use ⋯ → Export backup to keep a copy.

## The starting routines

**Upper Body Day**: 15 exercises · 7 muscles

| Section | Exercises |
|---|---|
| Warm-up | Chest Expansion (static, 2 × 0:15) · Bench T-Spine Stretch (static, 2 × 0:15) · Backward Arm Circle (dynamic, 2 × 8 reps) |
| Heavy Lifts · 3 rounds, 0:45 between rounds | Dumbbell Bench Press 17.5 lb · Pull Up · Side Laterals to Front Raise 5 lb (0:45 each) |
| Heavy Lifts 2 · 3 rounds, 0:45 between rounds | Dumbbell Reverse Fly 5 lb · Dumbbell Bicep Curl 15 lb · Dumbbell Kickbacks 10 lb (0:45 each) |
| Core · 3 rounds | Plank · Cat Cow (0:45 each) |
| Cool-down | Doorway Chest Stretch · Cross-Body Shoulder Stretch · Overhead Triceps Stretch · Child’s Pose |

**Lower Body Day**: 14 exercises · 7 muscles, plus Jumps

| Section | Exercises |
|---|---|
| Warm-up | Lunge with Ankle Grab (static, 2 × 0:15 per side) · Bird Dog (dynamic, 2 × 8 reps) |
| Jumps · 3 rounds | Squat Jump · Jump Rope (0:20 each) |
| Heavy Lifts · 3 rounds, 0:45 between rounds | Dumbbell Sumo Squat 20 lb · Dumbbell Glute Bridge 20 lb · Dumbbell Lunge 5 lb (0:45 each) |
| Heavy Lifts 2 · 3 rounds, 0:45 between rounds | TRX Squat · Dumbbell Calf Raise 15 lb · Standing Hip Abduction (0:45 each) |
| Core · 3 rounds | Plank · Cat Cow (0:45 each) |
| Cool-down | Standing Quad Stretch · Figure-Four Stretch · Seated Hip Cross-Over · Knees to Chest |

**Conditioning**: about 30 minutes, built as named blocks

| Block | What |
|---|---|
| Warm-up | Inchworm · Push-Up to Downward Dog · Tabletop Cat Cow · Alt. World’s Greatest Stretch · TRX T Fly (0:40 each) · Easy Row (1:30) |
| Sprint Row · 6 rounds | 0:30 Row Sprint (hard, about 9 out of 10) · 0:30 Recovery Row (very easy) |
| Conditioning | AMRAP 6:00: 8 TRX Rows · 20 Mountain Climbers (10 per leg) · 8 Squats (count your rounds) |
| Strength | Alt. KB Goblet Forward Lunge · KB High Pull · KB Goblet Squat · Russian KB Swing · KB High Plank Drag (1:00 each) |
| Cool-down | Child’s Pose · Tabletop Thread the Needle · Lizard · Half Split (0:45 per side) |

If you already had the app, Conditioning is added once to the end of your routines; delete it and it stays deleted. Set kettlebell weights with ⋯ on each move.

**Mobility Flow** is its own 5-minute routine: 9 moves × 0:30, one round, no rest. Body Waves · Zen Swings · Arm Swings · Full Twists · March Claps · Squat Reaches · Down Up Dogs · Cossack Side Lunge · 90/90. Pick it from Routines any time, or tap **Warm up with Mobility Flow** above Start workout on a lifting day (if you skip it, go lighter on the first round). Finishing it keeps your day streak, but the day's lift, swim or Mobility is still waiting. Until 1.51 it opened every routine; saved routines from then lose it once, and changes you made to it in Upper Body Day carry over.

Everything in a routine always runs: there's no on/off. A workout goes warm-up stretches → the routine's blocks → cool-down.

**Upper Body Day B** and **Lower Body Day B**: same shape as the A days, different moves, for variety. Alternate them with the A days.

| Day | Warm-up | Blocks · 3 rounds (Heavy Lifts / Heavy Lifts 2 / Core) | Cool-down |
|---|---|---|---|
| Upper B | Forward Arm Circle · Thread the Needle · Inchworm | Incline Dumbbell Press 15 lb · Bent-Over Dumbbell Row 15 lb · Arnold Press 10 lb / TRX Row · Hammer Curl 15 lb · Overhead Triceps Extension 12.5 lb / Renegade Row 10 lb · Dead Bug | Doorway Chest · Cross-Body Shoulder · Overhead Triceps · Standing Side Bend |
| Lower B | Leg Swing · World’s Greatest Stretch | Jumps: Squat Jump · Jump Rope / Goblet Squat 15 lb · Dumbbell Romanian Deadlift 15 lb · Dumbbell Step Up 5 lb / Dumbbell Hip Thrust 20 lb · TRX Hamstring Curl · TRX Crossing Balance Lunge / Side Plank | Pigeon Pose · Seated Hamstring · Lizard Hold · Cobra |

**No running.** Cardio is on the rowing machine: Conditioning’s warm-up jog is an Easy Row and its run became a Row (now sprints, see below). Saved routines from earlier versions were switched over too (any interval named Run or Jog), keeping your times.

**Zone 2 Row**: about 40 minutes of steady cardio. Not in the default rotation: pick it from Routines whenever you want an easy day. 5:00 easy row → **30:00 Zone 2 row** (easy to moderate: you can still talk in short sentences, about 20–22 strokes a minute) → cool-down for legs, hips and back.

**Row Intervals**: about 38 minutes. 5:00 easy row → **4 rounds of 4:00 Hard Row** (about 8 out of 10, only a few words at a time, 26–30 strokes a minute) **and 3:00 Recovery Row** → cool-down.

**Lift heavy, jump, sprint** (1.27, following Stacy Sims' training approach for women): keep easy work easy, make hard work short and truly hard, and lift heavy.

| What | How |
|---|---|
| Heavy Lifts | The first block of each strength day. Pick a weight where the last 2 reps of each interval are hard; 0:45 between rounds. The ↑ / ↓ arrows and the 4-week suggestion still apply. |
| Jumps | Lower days start with 3 short rounds of Squat Jumps (about 8, for the big landings that build bone) and Jump Rope, before lifting. Land soft; swap for fast step-ups if your knees complain. |
| Sprints | Conditioning's steady 7:00 row is now 6 × 0:30 hard with 0:30 very easy (1:1). |
| Intervals | Row Intervals is in the rotation; Zone 2 Row isn't (since 1.28), but it's still in your routines to pick any time. |
| Easy | Zone 2 Row and the 5:00 finishers stay easy, at a pace you can talk at. |

If you already had the app, these changes apply once, only where a routine still has the original (a block rest, move or row you changed yourself stays as you set it), and Row Intervals takes the second Zone 2 slot in the default rotation, keeping your place.

**Cardio finisher**: every strength day (Upper, Lower, Upper B, Lower B) ends with a 5:00 easy row before the cool-down (15:00 in 1.26–1.27). Change its length with ⋯ on the row.

**Mobility**: about 30 minutes on a mat, no equipment. Reps and breaths are timed at roughly 8 seconds each, with 5 s to change position.

| Block | Rounds | What |
|---|---|---|
| Movement Prep | 2× | Full Breaths (5) · Child’s Pose (5 breaths) · Cat Cow (5) |
| Mobility 1 | 2× | Bird Dogs Each Side (5) · Thread the Needle Each Side (3) |
| Mobility 2 | 2× | Kneeling Hip Flexor into Half Splits (5) and Kneeling Quad Stretch (4–5 breaths), right leg then left |
| Mobility 3 | 2× | Seated Side Bends (6) · Seated Forward Fold (5 breaths) · 90/90 Supported Switches (12) |
| Mobility 4 | 1× | Hip Twisters (12) · Lying Knee Hug to Spinal Twist Each Side · Figure 4 Stretch Each Leg · Down Dog · Child’s Pose (5 breaths each) |

“Each side” moves are one interval: switch sides at the halfway blip.

The cool-down stretches target the muscles that day works, so they don't add to the muscle count.

## Your own routines

Upper and Lower are just the two routines you start with. Tap **Switch** (it reads **Routines** once you have more than two) to see them all:

- **Tap a routine** to do it now.
- **New routine**: name it ("Full Body", "Arms & Abs", "Hotel TRX") and start blank (one empty block, fill it from the library) or as a copy of any routine you have.
- **⋯ on a routine**: rename, move it earlier or later in the rotation, duplicate, reset (Upper and Lower only) or delete. You always keep at least one.
- **Rotation**: the cycle the app follows, separate from the routine list, so a routine can come up more than once. The default is Upper → Lower → Conditioning → Mobility → Upper B → Lower B → Row Intervals → Conditioning → Mobility, then repeat (A and B days alternate). Finishing a workout moves to the next slot; ending early doesn't. Routines → **Edit rotation** reorders, adds or removes slots, or makes any slot up next. If you do a routine out of turn, the rotation carries on from that routine's next slot. New routines aren't added to the rotation until you add them.

Each routine has its own warm-up, blocks, cool-down, weights and ↑/↓ arrows. The log and streak count every routine. Deleting a routine keeps its past workouts in the log.

## Training level: Beginner

Both levels are made for something short every day (about 25 minutes on Express, 30–36 on Standard), never lifting two days in a row.

New to training? Tap **Beginner** on the Workout tab before your first workout, or Routines → **Training level**. It's optional and off by default.

| | Beginner | Building |
|---|---|---|
| Rotation | Upper → Mobility → Lower → Mobility → Upper B → Mobility → Lower B → Mobility | Upper → Mobility → Lower → Conditioning → Upper B → Mobility → Lower B → Row Intervals |
| Length | Standard | Stays as it is |
| Jumps | Out | Back on Lower days |
| Pull Up, Renegade Row | TRX Row, Dumbbell Row | The same, until you swap them |

You move up on your own after a workout, once **all** of these are true. The line under the routine's name shows where you are; tap it for the full list.

- 6 weeks on Beginner
- 15 strength workouts, at least half done
- 4 of them in the last 2 weeks, so not right after a break
- 25% or fewer "Too hard" ratings over your last 4 rated workouts

Mobility keeps the habit but doesn't count as a strength workout. Moving up leaves a rotation you changed yourself alone. Too soon? **Go back to Beginner** waits at least 2 more weeks. **Turn off** brings back the rotation, length, jumps and exercises you had before. Workouts with your own routines don't count toward moving up.

## Weekly schedule

Routines → **Weekly schedule**: pick Lift, Swim or Mobility for each weekday, then **Turn on**. Routines then shows the next 7 days and your lifting order. Off by default, and it starts filled in as Mon lift · Tue swim · Wed Mobility · Thu swim · Fri lift · Sat Mobility · Sun lift.

- **Lifting days** open on the next lift in your rotation. Only lifts move the rotation, so a missed day, Mobility or rowing never skips one. Mobility, Conditioning, Row Intervals and Zone 2 Row slots are passed over; your own routines count as lifts.
- **Swim days** show a swim screen. Tap **Done** afterwards: no minutes or distance. It counts for the day streak, the week streak, This week and the calendar. Forgot? The next day offers **Swam yesterday?** Delete a swim from History.
- **Row instead** of swimming: an easy row, about 25 minutes, or Row Intervals at Express length (hidden while you're on Beginner).
- Pick any routine from Routines to do that today instead; the schedule is back the next day.

## Express, Standard or Full

Under the routine's name, pick how long today's workout is (each button shows its minutes). The app remembers your choice. **Standard** is the everyday setting:

| Length | What runs | Upper / Lower |
|---|---|---|
| **Express** | The whole warm-up and cool-down, a shorter main part (below), and the finisher row | about 24–27 min |
| **Standard** | Every exercise, the whole warm-up and cool-down, the first Heavy Lifts and Jumps at full rounds; other 3-round circuits at 2 rounds; the 5:00 finisher row. Sprints keep all rounds; Row Intervals runs 3 of 4. | about 32–36 min |
| **Full** | Everything, as the routine is written, and where you edit it | about 37–42 min |

Express and Standard use the routine's own exercises, weights and times, so your edits and the ↑ / ↓ arrows carry over. To change a weight before you start, tap **−** / **+** next to it in the list. It steps through the weights you own (Settings → Your weights) and sticks for next time. For anything else, switch to Full to edit. Any length moves the rotation on, and the Log shows "· Express" or "· Standard".

Short on time? Tap **Express** under the routine's name (each button shows its minutes). Express keeps the **whole warm-up and cool-down** (warm-up stretches, any warm-up block, every cool-down stretch) and trims only the main part (all six lifts for 2 rounds, no Core), so it runs about 16–27 minutes. It uses the routine's own exercises, weights and times, so your edits and the ↑ / ↓ arrows carry over. The app remembers your choice; tap **Full** for the whole routine (and to edit it). An Express workout moves the rotation on like a full one and shows in the Log as "· Express".

| Routine | Main part in Express |
|---|---|
| Upper / Upper B | Both Heavy Lifts groups × 2 rounds |
| Lower / Lower B | Jumps × 1 round · both Heavy Lifts groups × 2 rounds |
| Conditioning | Sprint Row, all 6 rounds (after its Warm-up block) |
| Row Intervals | 2 × (2:00 hard, 1:30 easy) (after the 5:00 easy row) |
| Zone 2 Row | 5:00 easy · 6:00 Zone 2 |
| Mobility | Movement Prep and Mobility 1–4, one round each |
| Your own routines | Its blocks in order at up to 2 rounds, dropping the last ones until it fits in about 23 minutes |

Strength days also keep their 5:00 finisher row.

## The workout

Tap **Start workout** and put the phone where you can see it.

- **Warm-up and cool-down**: each stretch gets a "Next up" card (6 s), a short get-ready, then the hold or the reps. Dynamic stretches are paced at 3 s a rep (change it in ⋯). "Each side" stretches do left, then right.
- **Timed intervals** run as a circuit: every exercise in the block once, then the next round. 10 s rest between exercises, 30 s between rounds. During each rest the screen shows the next exercise and which dumbbells to grab.
- Tones: ticks count down the last 3 seconds of every timer, a long high tone starts each interval and a falling pair ends it. A quick double blip marks halfway (intervals of 40 s or more), a rising pair starts a new round, and two low taps mean switch sides. Back-to-back intervals get a single "go" instead of a stop and a start on top of each other. Each step's sounds are scheduled ahead on the audio clock, so they land on time; pause, skip and back cancel them cleanly.
- **Voice** (⋯ → Voice): announces the next exercise by name, never weights. During a rest: "Next: Dumbbell bench press." Six seconds before back-to-back moves switch (the flow, Strength): "Next: Zen swings." At each block: "Mobility flow. First up: Body waves." Plus "Round 2 of 3" and "Switch sides." Names are tidied for speech (90/90 → "ninety ninety", KB → "kettlebell", Alt. → "alternating").
  - It uses the best voice installed on the phone, Premium first, then Enhanced; pick another and set the speed under ⋯ → Voice, and Test voice plays a sample.
  - **Premium voice on iPhone**: Settings → Accessibility → Spoken Content → Voices → English → pick one marked Premium (Ava, Zoe, Evan…) and download it, then choose it in the app. Web apps can only use voices installed on the phone.
- **Sounds and music** (⋯ → With music). iPhone lets a web app do one of two things:
  - **Play over music** (default): your music keeps playing and the cues play on top. The ringer switch has to be on ring, or iOS mutes the cues.
  - **Play on silent**: cues play with the switch on silent, but iOS pauses your music for the workout.
  
  ⋯ → Test sound checks them.
- Controls: **Back** restarts the interval (or goes to the previous one), **Pause**, **Skip** (skips a rest, or moves on without counting the interval), **End**.
- The screen stays awake. Switching away pauses. Closing or reloading keeps your place; tap **Resume workout**.

## Building muscle: weights adjust on their own

Muscle grows from sets taken close to failure with a load that keeps going up. So after a workout, rate each strength exercise by **reps left in the tank** at the end of the interval (how many more you could have done with good form). Aim for **1–2 left**.

| Rating | Next time |
|---|---|
| **3+ left** | Up a dumbbell now |
| **1–2 left** (the target) | Up a dumbbell after 2 workouts in a row at 1–2 left at this weight |
| **Too hard** (form broke, or couldn't finish) | Same weight again; down a dumbbell if it's too hard twice in a row |

- Weights only move between the ones you own, set in ⋯ → Settings → **Your weights**:

  | | Weights (lb) |
  |---|---|
  | Dumbbells | 3, 5, 8, 10, 12, 15, 17.5, 20, 25, 30, 35 |
  | Kettlebells (moves with "KB" in the name) | 10, 20, 30 |

  So "up" from 5 lb is 8 lb, and a kettlebell goes 10 → 20 → 30. At your heaviest, the interval gets 5 seconds longer instead. Tick more weights in Settings if you buy some.
- Bodyweight moves get 5 seconds more or less per interval (0:15–2:00).
- Changes apply when you save the review; the toast says how many went up or down, and the past workout in the Log shows each one ("↑ next time 17.5 lb"). Editing a rating later doesn't change weights again.
- Only strength work is rated: not the warm-ups, Mobility Flow, Jumps, rowing, the AMRAP or the Mobility routine.
- The ↑ / ↓ arrows still let you nudge any exercise yourself.

**Every 4 weeks** the app also suggests going heavier on its own. When you've done a weighted exercise at the same weight for 4 weeks (at least 3 workouts, and the last one wasn't rated too hard), it shows ↑ with "4 wks at 15 lb · ready for 17.5 lb", and the top of the routine says how many are ready. Tap ↑ to go up, or open the exercise (⋯) and tap **Not yet** to be asked again in 4 weeks. Any weight change restarts the 4-week count. It's worked out from your log, so nothing extra to track.

Editing an exercise shows the weight you used last time.

## During a workout

- **Change a weight**: tap **−** / **+** under the exercise's name. It steps through the weights you own and sticks in the routine, like changing it before you start. The Log records the weight you ended on.
- **Swap**: tap **Swap** to pause and pick another exercise from the library. It takes that spot, with the same interval length, for the rest of this workout only; your routine stays as it is. If you'd already done some rounds, the Log shows both exercises. The interval you were on starts over. The one you swap in isn't rated.
- **AMRAP**: tap **+** each time you finish a round. You see last time's count and your best at the same length. Fix the number after the workout if you missed one. Any interval whose name starts with "AMRAP" gets the counter.
- Swap covers everything in the blocks except the AMRAP; warm-up and cool-down stretches are changed in the routine.

## Editing

- **⋯ on an exercise**: name, muscles, interval length, weight (or sets, hold, reps and sides for stretches), a one-line form cue, move up/down, remove, or **Swap for another exercise** (opens the library on the same muscle; the new one keeps the spot and interval length).
- **Drag ≡** on an exercise to reorder it within its block, warm-up or cool-down. The page scrolls when you drag near the top or bottom. With a keyboard, focus ≡ and use the arrow keys.
- **⋯ on a block**: a name ("Strength", "Row"), rounds, rest between exercises, rest between rounds, set every interval in the block at once, move or delete the block.
- **⋯ on Warm-up / Cool-down**: add a stretch. Stretches always run; remove one with ⋯ on the stretch.
- **Add exercise** opens the exercise library. Choose where it goes (warm-up, a block, a new block, or cool-down), then tap as many as you want. Or **Make your own**.

## Exercise library

About 100 exercises to switch things up, each with muscles, a form cue and a starting weight:

| | Count | Examples |
|---|---|---|
| **TRX** | 24 | Row, Single Arm Row, Chest Press, Chest Fly, Atomic Push Up, Bicep Curl, Triceps Press, Y Fly, T Fly, Face Pull, Squat, Jump Squat, Pistol Squat, Suspended Lunge, Crossing Balance Lunge, Side Lunge, Hamstring Curl, Hip Press, Knee Tuck, Pike, Mountain Climber, Plank, Side Plank, Calf Raise |
| **Dumbbell** | 36 | Bench, Incline and Floor Press, Fly, Pullover, Rows (single, bent-over, renegade), Reverse Fly, Shoulder and Arnold Press, Lateral and Front Raise, Upright Row, Curls (bicep, hammer, concentration), Kickbacks, Overhead Extension, Skull Crusher, Goblet and Sumo Squat, Lunges (forward, reverse, lateral), Bulgarian Split Squat, Step Up, Romanian Deadlift (two-leg and single), Hip Thrust, Glute Bridge, Calf Raise, Russian Twist, Woodchop, Suitcase Carry |
| **Bodyweight** | 20 | Pull Up, Push Up, Bench Dip, Plank, Side Plank, Dead Bug, Bicycle Crunch, Hollow Hold, Mountain Climber, Superman, Squat, Glute Bridge, Fire Hydrant, Clamshell, Side-Lying Leg Raise, Calf Raise … |
| **Stretches** | 24 | For warm-up and cool-down: arm circles, leg swings, World’s Greatest Stretch, inchworm, Thread the Needle, Pigeon Pose, hamstring and calf stretches … |

Filter by equipment and muscle, or search by name. Exercises for the muscles you're working come first. Dumbbell exercises start at the weight you last used for them, if you've done them before.

## Log

- **Log**: workouts this week, a day streak (days in a row with a workout at least half done, or 5 minutes of any, a Mobility Flow or a swim; today doesn't break it until it's over), a week streak (weeks with 2+ workouts), a month calendar (filled = finished, ring = ended early), and every workout with what you did, the weights, your ratings and your note.

- **Progress**: how each exercise has moved ("15 → 20 lb"), the latest five first. Tap one for a chart and every time you've done it; drag along the chart to read each workout. You can also tap an exercise in the Express or Standard list, or open it in Full. Weighted moves show weight, AMRAPs show rounds, and rated bodyweight moves show interval length (saved since 1.44).

- **Body fat**: tap **+ Add body fat** and type the percentage from your scale; the date can be in the past. The card shows the latest and the change since your first reading; the sheet has a chart and every reading (tap one to delete it). One reading a day: a second replaces the first.

## Sync between devices

⋯ → Settings → **Sync between devices**. Optional and off by default. It keeps one shared copy, `work-it-sync.json`, in a **private** GitHub repository of yours, never in the one that holds the app.

1. Make a private repository.
2. Create a [fine-grained key](https://github.com/settings/personal-access-tokens/new) for only that repository, with **Contents: Read and write**.
3. On the device with your workouts, enter `your-name/your-repository` and the key, then **Connect**. Do the same on the other device.

- **When**: on opening the app, on coming back to it, and a few seconds after saving. Never during a workout or with an edit open, and not while the app is closed. Offline changes go next time.
- **Combining**: workouts, swims and body fat readings from both devices are kept. A deletion on one is a deletion on both. If both changed the same routine or setting since the last sync, the latest change wins. Each routine, with its weights, counts as one thing.
- **Joining**: a device connecting to an existing copy takes its routines, weights and settings, and adds its own log.
- **Restoring a backup** with sync on adds the other device's workouts back instead of deleting them there.
- **Not synced**: a workout in progress, the chosen voice and the backup reminder.
- **Safety**: every sync first checks that the repository is private, and stops if it isn't. Both devices need the same version; an older one waits until it's updated. The key is kept in this browser's storage, not in backups or the shared copy. Turning sync off removes it. Revoke it on GitHub any time.

## Keeping your data safe

Everything is on this device only, so the app reminds you to back up: 2 weeks after your first workouts, then 4 weeks after each backup, once there are 3 workouts not backed up. **Later** asks again in a week. Settings shows when the last backup was. A warning appears if the device can't save changes, and after a workout the app asks the browser not to clear its storage (the browser decides).

## How it works

No build step: the browser loads `src/app/main.js` as an ES module and follows its imports. `npm test` runs the engine tests in Node from the same files.

```
src/
  engine/        pure logic, no DOM; tested in test/engine.test.js
    index.js       re-exports everything below, in load order
    seeds.js       the built-in routines        library.js   the exercise library
    b-days.js      Upper / Lower Day B          flow.js      the Mobility Flow
    plan.js        routine → timed steps        cues.js      tones and voice: what, when
    validate.js    loading saved data, upgrades clean.js     validating one exercise
    rotation.js    the cycle of routines        progression.js  ↑ / ↓ and the 4-week suggestion
    history.js     log stats                    state.js     defaults, fresh state
    exercise-log.js  progress, AMRAP scores     backup.js    when to remind you
    express.js     the Express version          program.js   Beginner, and moving up
    body-fat.js    body fat readings            week.js      the weekly schedule, swims
    sync-merge.js  combining two devices        regroup.js   1.52's groups of three
    rowing.js, routines.js, reorder.js, dates.js, muscles.js, version.js
  app/           the user interface
    main.js        start-up                     store.js     shared state (S) and saving
    views.js       Workout and Log tabs      runner.js    running a workout
    run-view.js    the workout screen           audio.js     tones, voice, wake lock
    actions.js     button → handler lookup      actions-*.js the handlers: routines, exercises, the rest
    events.js      page-wide listeners
    sheets.js      sheets and form controls     sheet-*.js   one file per kind of sheet
    backup.js      reminder, save warning
    drag.js, files.js, toast.js, updates.js, helpers.js, base.js
```

- **State** lives in one object, `S` in `store.js` (the saved data, the open sheet, the running workout…), so every module reads and writes the same values. It's saved to `localStorage` (`workit:v1`). Saved and imported data is validated on load. Anything that can't be read is set aside under a `workit:v1:unreadable:*` key instead of being overwritten.
- **Running a workout**: starting one snapshots the routine and compiles it into a flat list of timed steps (intro → get ready → work → rest …). `runner.js` walks that list with a wall-clock timer, so pause, back and resume-after-reload stay accurate. Tones are scheduled on the audio clock; editing a routine only changes future workouts.
- **Built-in routines** are assembled as the engine loads: `seeds.js`, then the B days, then the Mobility Flow. Saved data from older versions is upgraded once in `validate.js`.
- **Offline**: `sw.js` caches every file. Each release bumps the version (`src/engine/version.js`, `package.json`, the `CACHE` name in `sw.js`, `CHANGELOG.md`); `npm test` checks they agree and that every module is in the cache list. The app shows its version in ⋯ → Settings, and when a new one has downloaded a banner offers to reload into it.
