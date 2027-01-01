import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as E from '../src/engine/index.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const clone = (x) => JSON.parse(JSON.stringify(x));

// The built-in routines without the blocks added later to every routine (the
// Mobility Flow in 1.15, the cardio finisher in 1.26, jumps in 1.27). Tests of general mechanics use these.
const preFlow = (d) => {
  const c = clone(d);
  c.blocks = c.blocks.filter((b) => !/^(flow|cardio|jumps)-/.test(b.id));
  return c;
};
const SEED = Object.fromEntries(Object.entries(E.SEED_DAYS).map(([k, v]) => [k, preFlow(v)]));

test('seed days match the plan: counts of exercises and muscles', () => {
  const up = E.dayStats(SEED.upper);
  const low = E.dayStats(SEED.lower);
  // Workout exercises + 4 cool-down stretches; cool-downs target muscles already worked.
  assert.equal(up.exercises, 15);
  assert.equal(up.muscles, 7);
  assert.equal(low.exercises, 14);
  assert.equal(low.muscles, 7); // 1.27: the glute bridge adds hamstrings; 1.52: calf raises
  assert.equal(SEED.upper.cooldown.length, 4);
  assert.equal(SEED.lower.cooldown.length, 4);
});

test('describe matches the app’s wording', () => {
  const u = SEED.upper;
  assert.equal(E.describe(u.blocks[1].items[1], 3), '3 intervals · 15 lb · 0:45 each');
  assert.equal(E.describe(u.blocks[0].items[0], 3), '3 intervals · 17.5 lb · 0:45 each');
  assert.equal(E.describe(u.blocks[0].items[1], 3), '3 intervals · 0:45 each');
  assert.equal(E.describe(u.warmup[0], 2), 'Static stretch · 2 sets · 0:15');
  assert.equal(E.describe(u.warmup[2], 2), 'Dynamic stretch · 2 sets · 8 reps');
});

test('a block runs as a circuit: every exercise once per round', () => {
  const day = clone(SEED.upper);
  day.warmup = [];
  day.cooldown = [];
  day.blocks = [day.blocks[0]];
  const steps = E.buildPlan(day);
  const work = steps.filter((s) => s.kind === 'work');
  assert.equal(work.length, 9);
  const flat = E.flatten(day);
  assert.deepEqual(work.slice(0, 3).map((s) => flat[s.ex].item.name), ['Dumbbell Bench Press', 'Pull Up', 'Side Laterals to Front Raise']);
  assert.deepEqual(work.map((s) => s.round), [1, 1, 1, 2, 2, 2, 3, 3, 3]);
  // Between exercises: rest; between rounds: round rest.
  const rests = steps.filter((s) => s.kind === 'rest');
  assert.equal(rests.filter((s) => s.label === 'Round rest').length, 2);
  assert.equal(rests.filter((s) => s.label === 'Rest').length, 6);
  // Each rest points at the exercise that comes next.
  const i = steps.findIndex((s) => s.kind === 'rest');
  assert.equal(steps[i].next, steps[i + 1].ex);
});

test('stretches with sides run left then right', () => {
  const day = clone(SEED.lower);
  day.blocks = [];
  day.cooldown = [];
  const steps = E.buildPlan(day);
  const flat = E.flatten(day);
  const lunge = steps.filter((s) => s.kind === 'work' && flat[s.ex].item.id === 'lunge-ankle-grab');
  assert.deepEqual(lunge.map((s) => s.side), ['left', 'right', 'left', 'right']);
  assert.ok(steps.some((s) => s.label === 'Switch sides'));
});

test('dynamic stretches are paced by reps', () => {
  const day = clone(SEED.upper);
  day.blocks = [];
  day.cooldown = [];
  const steps = E.buildPlan(day, { repSeconds: 3 });
  const flat = E.flatten(day);
  const circle = steps.find((s) => s.kind === 'work' && flat[s.ex].item.kind === 'dynamic');
  assert.equal(circle.duration, 24);
});

test('turning the warm-up or cool-down off removes it from the plan', () => {
  const day = clone(SEED.upper);
  const full = E.buildPlan(day).length;
  day.warmup = [];
  day.cooldown = [];
  const plan = E.buildPlan(day);
  assert.ok(plan.length < full);
  assert.ok(plan.every((s) => s.section === 'block'));
});

test('a 30-minute day lands near 30 minutes', () => {
  for (const id of ['upper', 'lower', 'conditioning', 'mobility', 'lower-b']) {
    const min = E.estimateSeconds(E.buildPlan(SEED[id])) / 60;
    assert.ok(min > 20 && min < 40, `${id}: ${min}`);
  }
});

test('summarize counts done intervals and completion', () => {
  const day = clone(SEED.upper);
  const steps = E.buildPlan(day);
  const work = steps.map((s, i) => (s.kind === 'work' ? i : -1)).filter((i) => i >= 0);
  const all = E.summarize(day, steps, work, 'completed', steps.length);
  assert.equal(all.completionPct, 100);
  assert.ok(all.results.every((r) => r.status === 'done'));

  const half = work.slice(0, Math.floor(work.length / 2));
  const at = half[half.length - 1] + 1;
  const part = E.summarize(day, steps, half, 'ended', at);
  assert.ok(part.completionPct > 0 && part.completionPct < 100);
  assert.equal(part.results[part.results.length - 1].status, 'not reached');
});

test('back restarts the current interval, or goes to the previous one', () => {
  const steps = E.buildPlan(SEED.upper);
  const w = steps.map((s, i) => (s.kind === 'work' ? i : -1)).filter((i) => i >= 0);
  assert.equal(E.backTarget(steps, w[3], 10000), w[3]);
  assert.equal(E.backTarget(steps, w[3], 500), w[2]);
  assert.equal(E.backTarget(steps, w[3] - 1, 0), w[2]); // from a rest
});

test('progression: next dumbbell up or down, or more time for bodyweight', () => {
  assert.deepEqual(E.progress({ weight: 15, seconds: 45 }, 'up'), { weight: 17.5, seconds: 45 });
  assert.deepEqual(E.progress({ weight: 25, seconds: 45 }, 'up'), { weight: 30, seconds: 45 });
  assert.deepEqual(E.progress({ weight: 25, seconds: 45 }, 'down'), { weight: 22.5, seconds: 45 });
  assert.deepEqual(E.progress({ weight: 2.5, seconds: 45 }, 'down'), { weight: null, seconds: 45 });
  assert.deepEqual(E.progress({ weight: null, seconds: 45 }, 'up'), { weight: null, seconds: 50 });
  assert.deepEqual(E.progress({ weight: null, seconds: 15 }, 'down'), { weight: null, seconds: 15 });
  assert.equal(E.trendFor('easy'), 'up');
  assert.equal(E.trendFor('hard'), 'down');
  assert.equal(E.trendFor('right'), null);
});

test('the next routine follows the rotation after a completed workout', () => {
  const order = ['upper', 'lower', 'full'];
  assert.equal(E.nextDay([], order, 'upper'), 'upper');
  assert.equal(E.nextDay([{ status: 'completed', dayId: 'upper', startedAt: 1 }], order, 'upper'), 'lower');
  assert.equal(E.nextDay([{ status: 'completed', dayId: 'full', startedAt: 1 }], order, 'lower'), 'upper');
  assert.equal(E.nextDay([
    { status: 'completed', dayId: 'upper', startedAt: 1 },
    { status: 'completed', dayId: 'lower', startedAt: 2 },
    { status: 'ended', dayId: 'upper', startedAt: 3 },
  ], order, 'upper'), 'full');
  // A deleted routine falls back.
  assert.equal(E.nextDay([{ status: 'completed', dayId: 'gone', startedAt: 1 }], order, 'lower'), 'lower');
  assert.equal(E.nextInOrder(['a'], 'a'), 'a');
});

test('new routines: blank or a copy with fresh ids', () => {
  const blank = E.newRoutine('  Arms & Abs ', null, {});
  assert.equal(blank.name, 'Arms & Abs');
  assert.equal(blank.blocks.length, 1);
  assert.equal(E.buildPlan(blank).length, 0);
  assert.equal(E.newRoutine('', null).name, 'New routine');
  const src = clone(SEED.upper);
  src.blocks[0].items[1].trend = 'up';
  const copy = E.newRoutine('Upper 2', src, {});
  assert.notEqual(copy.id, src.id);
  assert.equal(E.flatten(copy).length, E.flatten(src).length);
  const ids = (d) => E.flatten(d, { all: true }).map((f) => f.item.id);
  assert.ok(ids(copy).every((id) => !ids(src).includes(id)));
  assert.equal(copy.blocks[0].items[1].trend, null);
  assert.equal(src.blocks[0].items[1].trend, 'up');
});

test('normalize keeps custom routines and their order, and migrates old data', () => {
  const s = E.freshState();
  const full = E.newRoutine('Full Body', null, s.days);
  s.days[full.id] = full;
  s.order = [full.id, 'upper', 'lower', 'conditioning', 'mobility', 'zone2', 'upper-b', 'lower-b', 'intervals', 'flow'];
  s.current = full.id;
  const { state } = E.normalize(clone(s));
  assert.deepEqual(state.order, [full.id, 'upper', 'lower', 'conditioning', 'mobility', 'zone2', 'upper-b', 'lower-b', 'intervals', 'flow']);
  assert.equal(state.days[full.id].name, 'Full Body');
  assert.equal(state.current, full.id);
  // Data saved before routines existed: no order, upper/lower only.
  const old = clone(E.freshState());
  delete old.order;
  delete old.seedVersion;
  delete old.days.conditioning;
  delete old.days.mobility;
  delete old.days['upper-b'];
  delete old.days['lower-b'];
  delete old.days.zone2;
  delete old.days.intervals;
  delete old.days.flow;
  old.current = 'lower';
  const m = E.normalize(old).state;
  assert.deepEqual(m.order, ['upper', 'lower', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'zone2', 'intervals', 'flow']); // new built-ins added once
  assert.equal(m.seedVersion, E.SEED_VERSION);
  assert.equal(m.current, 'lower');
  // Bad ids are dropped; a missing current falls back to the first routine.
  const bad = clone(E.freshState());
  bad.days['no spaces!'] = full;
  bad.current = 'nope';
  const b = E.normalize(bad);
  assert.equal(b.dropped, 1);
  assert.equal(b.state.current, 'upper');
});

test('week count and streak come from history', () => {
  const today = '2026-11-20'; // Friday
  const sess = (date, muscles, done = 3) => ({ date, status: 'completed', completionPct: 100, results: [{ section: 'block', muscles, done }] });
  const sessions = [
    sess('2026-11-17', ['chest']),
    sess('2026-11-19', ['quads']),
    sess('2026-11-10', ['chest']),
    sess('2026-11-12', ['quads']),
  ];
  assert.equal(E.weekCount(sessions, today), 2);
  assert.equal(E.weekStreak(sessions, today), 2);
});

test('normalize keeps good data and sets aside bad records', () => {
  const s = E.freshState();
  s.sessions.push({ id: 'a', date: '2026-11-20', dayId: 'lower', status: 'completed', completionPct: 100, results: [{ name: 'Plank', muscles: ['abs', 'nope'], done: 3, target: 3 }] });
  s.sessions.push({ date: 'bad' });
  s.days.upper.blocks[0].items.push({ name: '' });
  const { state, dropped } = E.normalize(JSON.parse(JSON.stringify(s)));
  assert.equal(dropped, 2);
  assert.equal(state.sessions.length, 1);
  assert.deepEqual(state.sessions[0].results[0].muscles, ['abs']);
  assert.equal(state.days.upper.blocks[0].items.length, 3);
  assert.equal(state.days.upper.blocks[0].items[0].weight, 17.5);
  assert.equal(E.normalize(null).dropped, 1);
});

test('library has every built-in exercise once, tagged by equipment', () => {
  const lib = E.library();
  const names = lib.map((x) => x.name);
  assert.equal(new Set(names).size, names.length);
  for (const d of Object.values(SEED)) {
    for (const it of [...d.warmup, ...d.blocks.flatMap((b) => b.items), ...d.cooldown]) {
      if (it.library !== false) assert.ok(names.includes(it.name), it.name);
    }
  }
  const count = (eq) => lib.filter((x) => x.equipment === eq).length;
  assert.ok(count('trx') >= 20);
  assert.ok(count('dumbbell') >= 30);
  for (const x of lib) {
    assert.ok(E.EQUIPMENT[x.equipment], x.name);
    assert.ok(x.muscles.length && x.muscles.every((m) => E.MUSCLES[m]), x.name);
    assert.ok(x.cue, x.name);
    if (x.equipment === 'dumbbell') assert.ok(x.weight > 0, x.name);
    if (x.equipment === 'stretch') assert.notEqual(x.kind, 'interval', x.name);
    else assert.equal(x.kind, 'interval', x.name);
  }
});

test('library filters by kind, equipment, muscle and search words', () => {
  const lib = E.library();
  const trxBack = E.filterLibrary(lib, { equipment: 'trx', muscle: 'lats' });
  assert.ok(trxBack.length >= 2 && trxBack.every((x) => x.equipment === 'trx' && x.muscles.includes('lats')));
  assert.ok(E.filterLibrary(lib, { kind: 'stretch' }).every((x) => x.equipment === 'stretch'));
  assert.ok(E.filterLibrary(lib).every((x) => x.equipment !== 'stretch'));
  assert.deepEqual(E.filterLibrary(lib, { q: 'bulgarian' }).map((x) => x.name), ['Bulgarian Split Squat']);
  assert.ok(E.filterLibrary(lib, { q: 'trx row' }).some((x) => x.name === 'TRX Row'));
  const pref = E.filterLibrary(lib, { prefer: ['calves'] });
  assert.ok(pref[0].muscles.includes('calves'));
});

test('fromLibrary keeps the block’s interval length and your last weight', () => {
  const lib = E.library();
  const curl = lib.find((x) => x.name === 'Hammer Curl');
  const it = E.fromLibrary(curl, { kind: 'interval', seconds: 40, last: { weight: 20 } });
  assert.equal(it.seconds, 40);
  assert.equal(it.weight, 20);
  assert.equal(it.trend, null);
  assert.notEqual(it.id, curl.id);
  const fresh = E.fromLibrary(curl, { kind: 'interval' });
  assert.equal(fresh.weight, 15);
  const pigeon = E.fromLibrary(lib.find((x) => x.name === 'Pigeon Pose'), { kind: 'stretch' });
  assert.equal(pigeon.kind, 'static');
  assert.equal(pigeon.sides, 'each');
});

test('reordering: move an item, and where a dragged row lands', () => {
  assert.deepEqual(E.moveTo(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(E.moveTo(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(E.moveTo(['a', 'b'], 1, 1), ['a', 'b']);
  assert.deepEqual(E.moveTo(['a', 'b'], 0, 9), ['b', 'a']);
  const mids = [50, 150, 250, 350]; // four 100px rows
  assert.equal(E.dropIndex(mids, 0, 60), 0);   // barely moved
  assert.equal(E.dropIndex(mids, 0, 151), 1);  // past row 1's middle
  assert.equal(E.dropIndex(mids, 0, 999), 3);  // dragged to the bottom
  assert.equal(E.dropIndex(mids, 3, 249), 2);
  assert.equal(E.dropIndex(mids, 3, -50), 0);  // dragged to the top
  assert.equal(E.dropIndex(mids, 1, 150), 1);
});

test('the Conditioning routine: named one-round blocks, about 30 minutes', () => {
  const d = SEED.conditioning;
  assert.deepEqual(d.blocks.map((b) => b.name), ['Warm-up', 'Sprint Row', 'Conditioning', 'Strength']);
  assert.deepEqual(d.blocks.map((b) => b.rounds), [1, E.SPRINT_ROUNDS, 1, 1]);
  assert.equal(d.cooldown.length, 4);
  const min = E.estimateSeconds(E.buildPlan(d)) / 60;
  assert.ok(min > 27 && min < 32, String(min));
  const [sprint, recover] = d.blocks[1].items;
  assert.equal(sprint.name, 'Row Sprint');
  assert.equal(E.describe(sprint, 1), '0:30');
  assert.equal(recover.seconds, 30, '1:1');
  // The AMRAP isn't offered in the library; the kettlebell moves are.
  const lib = E.library();
  assert.ok(!lib.some((x) => x.name.startsWith('AMRAP')));
  assert.equal(lib.find((x) => x.name === 'Russian KB Swing').equipment, 'kettlebell');
  // Deleting it sticks: data already at this seed version doesn't get it back.
  const s = clone(E.freshState());
  delete s.days.conditioning;
  s.order = ['upper', 'lower', 'mobility', 'upper-b', 'lower-b', 'zone2', 'intervals', 'flow'];
  assert.deepEqual(E.normalize(s).state.order, ['upper', 'lower', 'mobility', 'upper-b', 'lower-b', 'zone2', 'intervals', 'flow']);
  // Block names survive a save.
  assert.equal(E.normalize(clone(E.freshState())).state.days.conditioning.blocks[1].name, 'Sprint Row');
});

test('interval lengths step finer when short, coarser when long', () => {
  assert.equal(E.stepSeconds(45, 1), 50);
  assert.equal(E.stepSeconds(120, 1), 135);
  assert.equal(E.stepSeconds(120, -1), 115);
  assert.equal(E.stepSeconds(300, 1), 330);
  assert.equal(E.stepSeconds(300, -1), 285);
  assert.equal(E.stepSeconds(600, 1), 660);
  assert.equal(E.stepSeconds(1800, 1), 1860);
  assert.equal(E.stepSeconds(3600, 1), 3600);
  assert.equal(E.stepSeconds(15, -1), 15);
});

test('sound cues: countdown, halfway and the next step’s start, timed from now', () => {
  const steps = [
    { kind: 'ready', duration: 5, section: 'block' },
    { kind: 'work', duration: 40, section: 'block' },
    { kind: 'work', duration: 40, section: 'block' },
    { kind: 'rest', duration: 15, section: 'block', label: 'Round rest' },
    { kind: 'work', duration: 40, section: 'block' },
  ];
  // Get ready: 3-2-1 then go.
  assert.deepEqual(E.stepCues(steps, 0), [
    { at: 2, cue: 'tick' }, { at: 3, cue: 'tick' }, { at: 4, cue: 'tick' }, { at: 5, cue: 'go' },
  ]);
  // Work into work: halfway, countdown, then just "go" (no stop tone on top of it).
  assert.deepEqual(E.stepCues(steps, 1).map((c) => c.cue), ['half', 'tick', 'tick', 'tick', 'go']);
  // Work into a round rest: stop, then the round sound a beat later.
  const end = E.stepCues(steps, 2).slice(-2);
  assert.deepEqual(end, [{ at: 40, cue: 'stop' }, { at: 40.55, cue: 'round' }]);
  // Resuming 30 s in: only what's still ahead, timed from now.
  assert.deepEqual(E.stepCues(steps, 1, 30), [
    { at: 7, cue: 'tick' }, { at: 8, cue: 'tick' }, { at: 9, cue: 'tick' }, { at: 10, cue: 'go' },
  ]);
  // Last step: countdown, nothing after (the finish chime handles the end).
  assert.deepEqual(E.stepCues(steps, 4).map((c) => c.cue), ['half', 'tick', 'tick', 'tick']);
  // Intro cards don't tick.
  assert.deepEqual(E.stepCues([{ kind: 'intro', duration: 6 }, { kind: 'ready', duration: 5 }], 0), []);
  assert.equal(E.enterCue({ kind: 'rest', label: 'Switch sides' }), 'sides');
  assert.equal(E.enterCue({ kind: 'rest', label: 'Rest' }), null);
});

test('every step of a real workout gets its start sound exactly once', () => {
  const steps = E.buildPlan(SEED.conditioning);
  const starts = steps.map((s) => E.enterCue(s)).filter(Boolean).length - (E.enterCue(steps[0]) ? 1 : 0);
  const scheduled = steps.reduce((n, _, i) => n + E.stepCues(steps, i).filter((c) => c.cue !== 'tick' && c.cue !== 'half' && c.cue !== 'stop').length, 0);
  assert.equal(scheduled, starts);
});

test('audio mode defaults to mixing with music', () => {
  assert.equal(E.freshState().settings.audioMode, 'mix');
  assert.equal(E.normalize({ days: {}, settings: { audioMode: 'silent' } }).state.settings.audioMode, 'silent');
  assert.equal(E.normalize({ days: {}, settings: { audioMode: 'weird' } }).state.settings.audioMode, 'mix');
});

test('the version agrees everywhere it appears', () => {
  assert.match(E.VERSION, /^\d+\.\d+\.\d+$/);
  assert.match(E.RELEASED, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version, E.VERSION, 'package.json');
  assert.ok(fs.readFileSync(path.join(root, 'sw.js'), 'utf8').includes(`const CACHE = 'workit-${E.VERSION}'`), 'sw.js CACHE');
  assert.ok(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').includes(`**${E.VERSION}**`), 'CHANGELOG.md');
});

test('the Mobility routine: five named blocks, about 30 minutes, added once to existing data', () => {
  const d = SEED.mobility;
  assert.deepEqual(d.blocks.map((b) => b.name), ['Movement Prep', 'Mobility 1', 'Mobility 2', 'Mobility 3', 'Mobility 4']);
  assert.deepEqual(d.blocks.map((b) => b.rounds), [2, 2, 2, 2, 1]);
  assert.equal(d.warmup.length + d.cooldown.length, 0);
  const min = E.estimateSeconds(E.buildPlan(d)) / 60;
  assert.ok(min > 28 && min < 31, String(min));
  const ids = E.flatten(d, { all: true }).map((f) => f.item.id);
  assert.equal(new Set(ids).size, ids.length, 'item ids are unique within the routine');
  // Data saved at 1.10 (seed version 2) gets Mobility, and keeps its own order and Conditioning as-is.
  const s = clone(E.freshState());
  delete s.days.mobility;
  delete s.days['upper-b'];
  delete s.days['lower-b'];
  delete s.days.zone2;
  delete s.days.intervals;
  delete s.days.flow;
  s.seedVersion = 2;
  s.order = ['lower', 'conditioning', 'upper'];
  const n = E.normalize(s).state;
  assert.deepEqual(n.order, ['lower', 'conditioning', 'upper', 'mobility', 'upper-b', 'lower-b', 'zone2', 'intervals', 'flow']);
  assert.equal(n.days.mobility.name, 'Mobility');
  // Every library entry is still valid with the new moves in it.
  const lib = E.library();
  assert.equal(new Set(lib.map((x) => x.name)).size, lib.length);
  assert.ok(lib.some((x) => x.name === '90/90 Supported Switches' && x.equipment === 'bodyweight'));
});

test('4-week weight suggestion', () => {
  const today = '2026-11-25';
  const item = { name: 'Dumbbell Bicep Curl', kind: 'interval', weight: 15, seconds: 45, trend: null, holdUntil: null };
  let n = 0;
  const sess = (date, weight, rating = null, name = item.name) => ({ date, startedAt: E.fromKey(date).getTime() + n++, results: [{ name, section: 'block', weight, done: 3, rating }] });
  const weekly = (from, count, weight) => Array.from({ length: count }, (_, k) => sess(E.addDays(from, k * 7), weight));

  // 5 weekly workouts at 15 lb, the first 28 days ago: suggest 17.5.
  let h = weekly('2026-10-28', 5, 15);
  let s = E.weightSuggestion(item, h, today);
  assert.deepEqual({ since: s.since, weeks: s.weeks, workouts: s.workouts, to: s.to }, { since: '2026-10-28', weeks: 4, workouts: 5, to: 17.5 });
  // Only 27 days: not yet.
  assert.equal(E.weightSuggestion(item, weekly('2026-10-29', 4, 15), today), null);
  // Fewer than 3 workouts at this weight, however long ago: not yet.
  assert.equal(E.weightSuggestion(item, [sess('2026-10-01', 15), sess('2026-11-20', 15)], today), null);
  // The clock restarts when the weight changes: 12.5 for weeks, 15 only since Nov 11.
  h = [...weekly('2026-09-01', 8, 12.5), ...weekly('2026-11-11', 3, 15)];
  assert.equal(E.weightSuggestion(item, h, today), null);
  // ...and 4 weeks after that change it asks again.
  assert.ok(E.weightSuggestion(item, h, '2026-12-09'));
  // Last one rated too hard, or already flagged to go down: no.
  h = [...weekly('2026-10-21', 5, 15), sess('2026-11-24', 15, 'hard')];
  assert.equal(E.weightSuggestion(item, h, today), null);
  h = weekly('2026-10-21', 5, 15);
  assert.equal(E.weightSuggestion({ ...item, trend: 'down' }, h, today), null);
  // "Not yet" holds it until the date passes.
  assert.equal(E.weightSuggestion({ ...item, holdUntil: '2026-12-23' }, h, today), null);
  assert.ok(E.weightSuggestion({ ...item, holdUntil: '2026-12-23' }, h, '2026-12-23'));
  // Bodyweight and stretches never get one; other exercises' history doesn't count.
  assert.equal(E.weightSuggestion({ ...item, weight: null }, h, today), null);
  assert.equal(E.weightSuggestion(item, weekly('2026-10-01', 6, 15).map((x) => ({ ...x, results: [{ ...x.results[0], name: 'Hammer Curl' }] })), today), null);
  // 25 lb steps by 5.
  assert.equal(E.weightSuggestion({ ...item, weight: 25 }, weekly('2026-10-21', 5, 25), today).to, 30);
  // holdUntil survives a save.
  assert.equal(E.cleanItem({ ...item, holdUntil: '2026-12-23' }, 'interval').holdUntil, '2026-12-23');
  assert.equal(E.cleanItem({ ...item, holdUntil: 'soon' }, 'interval').holdUntil, null);
});

test('Upper and Lower Body Day B: library moves, same muscles as their A days, no repeats from A', () => {
  const ub = SEED['upper-b'];
  const lb = SEED['lower-b'];
  assert.equal(ub.name, 'Upper Body Day B');
  assert.equal(lb.name, 'Lower Body Day B');
  const names = (d) => d.blocks.flatMap((b) => b.items).map((it) => it.name);
  assert.deepEqual(names(ub), ['Incline Dumbbell Press', 'Bent-Over Dumbbell Row', 'Arnold Press', 'TRX Row', 'Hammer Curl', 'Overhead Triceps Extension', 'Renegade Row', 'Dead Bug']);
  assert.deepEqual(names(lb), ['Goblet Squat', 'Dumbbell Romanian Deadlift', 'Dumbbell Step Up', 'Dumbbell Hip Thrust', 'TRX Hamstring Curl', 'TRX Crossing Balance Lunge', 'Side Plank']);
  for (const [b, a] of [[ub, SEED.upper], [lb, SEED.lower]]) {
    const all = (d) => E.flatten(d, { all: true }).map((f) => f.item);
    assert.deepEqual(new Set(all(b).map((x) => x.id)).size, all(b).length, 'unique ids');
    const aNames = new Set(names(a));
    assert.ok(names(b).every((n) => !aNames.has(n)), 'no interval repeats from day A');
    const aMuscles = new Set(E.dayStats(a).muscleIds.filter((m) => m !== 'lower-back' && m !== 'calves')); // B's calf work is Jump Rope, in Jumps
    assert.ok([...aMuscles].every((m) => E.dayStats(b).muscleIds.includes(m)), `${b.name} covers ${[...aMuscles]}`);
  }
  // Starting weights as agreed.
  const w = (d, n) => d.blocks.flatMap((b) => b.items).find((it) => it.name === n).weight;
  assert.equal(w(lb, 'Goblet Squat'), 15);
  assert.equal(w(lb, 'Dumbbell Step Up'), 5);
  assert.equal(w(lb, 'Dumbbell Hip Thrust'), 20);
  assert.equal(w(ub, 'Incline Dumbbell Press'), 15);
  assert.ok(!names(lb).includes('Bulgarian Split Squat'));
  // Both survive a save.
  const st = E.normalize(clone(E.freshState())).state;
  assert.equal(st.days['lower-b'].blocks.find((b) => b.id === 'lb-b1').items[2].name, 'Dumbbell Step Up');
});

test('no running: saved routines switch Run and Jog to the rower, keeping their times', () => {
  // Conditioning as saved by 1.12, plus a custom routine with a run in it.
  const s = clone(E.freshState());
  s.seedVersion = 3;
  for (const k of Object.keys(s.days)) s.days[k] = preFlow(s.days[k]);
  delete s.days['upper-b'];
  delete s.days['lower-b'];
  const c = s.days.conditioning;
  c.blocks[0].items[5] = { id: 'jog', name: 'Jog', kind: 'interval', seconds: 120, muscles: ['quads', 'calves'] };
  c.blocks[1] = { id: 'c-run', name: 'Run', rounds: 1, rest: 0, roundRest: 0, items: [{ id: 'run', name: 'Run', kind: 'interval', seconds: 480, muscles: ['quads'] }] };
  s.days['r-mine'] = { name: 'Mine', warmup: [], cooldown: [], blocks: [{ rounds: 2, items: [{ id: 'x', name: 'run', kind: 'interval', seconds: 300, muscles: ['quads'] }, { id: 'y', name: 'Running Lunge', kind: 'interval', seconds: 45, muscles: ['quads'] }] }] };
  s.order.push('r-mine');
  const n = E.normalize(s).state;
  const cc = n.days.conditioning;
  assert.equal(cc.blocks[0].items[5].name, 'Easy Row');
  assert.equal(cc.blocks[0].items[5].seconds, 120, 'your time is kept');
  // The run became a steady Row (1.13), which 1.27 then turned into sprints.
  assert.equal(cc.blocks[1].name, 'Sprint Row');
  assert.equal(cc.blocks[1].items[0].name, 'Row Sprint');
  assert.equal(n.days['r-mine'].blocks[0].items[0].name, 'Row');
  assert.equal(n.days['r-mine'].blocks[0].items[1].name, 'Running Lunge', 'only exact Run/Jog');
  assert.ok(n.days['upper-b'] && n.days['lower-b']);
  // Already converted data isn't touched again (a later "Run" you add yourself stays).
  const later = clone(n);
  later.days['r-mine'].blocks[0].items[0].name = 'Run';
  assert.equal(E.normalize(later).state.days['r-mine'].blocks[0].items[0].name, 'Run');
  // Nothing in any built-in routine or the library runs.
  for (const d of Object.values(SEED)) assert.ok(E.flatten(d, { all: true }).every((f) => !/^(run|jog)$/i.test(f.item.name)), d.name);
  assert.ok(!E.library().some((x) => /^(run|jog)$/i.test(x.name)));
  assert.deepEqual(E.library().filter((x) => x.equipment === 'rower').map((x) => x.name).sort(), ['Easy Row', 'Hard Row', 'Recovery Row', 'Row Sprint', 'Zone 2 Row']);
});

test('rotation: its own cycle where routines repeat, alternating A and B days', () => {
  const st = E.freshState();
  assert.deepEqual(st.rotation, ['upper', 'lower', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'intervals', 'conditioning', 'mobility']);
  // Walk two full cycles by finishing whatever is up next.
  let at = 0;
  const seq = [];
  for (let k = 0; k < 18; k++) { const id = st.rotation[at]; seq.push(id); at = E.advanceRotation(st.rotation, at, id); }
  assert.deepEqual(seq.slice(0, 9), st.rotation);
  assert.deepEqual(seq.slice(9), st.rotation);
  // After the first Mobility comes Upper B, after the second comes Upper A again.
  assert.equal(st.rotation[E.advanceRotation(st.rotation, 3, 'mobility')], 'upper-b');
  assert.equal(st.rotation[E.advanceRotation(st.rotation, 8, 'mobility')], 'upper');
  // Doing something else: jump past that routine's next slot.
  assert.equal(E.advanceRotation(st.rotation, 0, 'conditioning'), 3);
  assert.equal(E.advanceRotation(st.rotation, 4, 'lower'), 2, 'wraps around to the next Lower');
  // A routine that isn't in the rotation doesn't move it.
  assert.equal(E.advanceRotation(st.rotation, 5, 'r-hotel'), 5);
});

test('rotation from saved data: default cycle for older data, cleaned up otherwise', () => {
  const s = clone(E.freshState());
  delete s.rotation;
  delete s.rotationAt;
  s.current = 'mobility';
  const n = E.normalize(s).state;
  assert.equal(n.rotation.length, 9);
  assert.equal(n.rotation[n.rotationAt], 'mobility', 'picks up where you were');
  assert.equal(n.current, 'mobility');
  // Deleted routines drop out of the default; unknown ids are removed.
  const t = clone(E.freshState());
  delete t.days['upper-b'];
  delete t.rotation;
  assert.deepEqual(E.normalize(t).state.rotation, ['upper', 'lower', 'conditioning', 'mobility', 'lower-b', 'intervals', 'conditioning', 'mobility']);
  const u = clone(E.freshState());
  u.rotation = ['upper', 'gone', 'lower'];
  u.rotationAt = 9;
  const un = E.normalize(u).state;
  assert.deepEqual(un.rotation, ['upper', 'lower']);
  assert.equal(un.rotationAt, 1);
  // Custom rotations survive a save.
  const v = clone(E.freshState());
  v.rotation = ['lower', 'lower', 'mobility'];
  v.rotationAt = 2;
  assert.deepEqual(E.normalize(v).state.rotation, ['lower', 'lower', 'mobility']);
  assert.equal(E.normalize(v).state.rotationAt, 2);
});

test('removing a routine from the rotation keeps up-next on the same slot', () => {
  const r = ['upper', 'lower', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'conditioning', 'mobility'];
  // Up next: Upper B (slot 4). Remove Conditioning (slots 2 and 6) → Upper B is now slot 3.
  let x = E.removeFromRotation(r, 4, 'conditioning');
  assert.deepEqual(x.rotation, ['upper', 'lower', 'mobility', 'upper-b', 'lower-b', 'mobility']);
  assert.equal(x.rotation[x.rotationAt], 'upper-b');
  // Up next is the removed one → the slot after it.
  x = E.removeFromRotation(r, 2, 'conditioning');
  assert.equal(x.rotation[x.rotationAt], 'mobility');
  // Removing the last slot wraps to the start.
  x = E.removeFromRotation(['upper', 'mobility'], 1, 'mobility');
  assert.deepEqual(x, { rotation: ['upper'], rotationAt: 0 });
});

const isFlow = (b) => /^flow-/.test(b.id) || b.name === 'Mobility Flow';

test('Mobility Flow: a 5-minute routine of its own, in no other routine', () => {
  const f = E.SEED_DAYS.flow;
  assert.equal(f.name, 'Mobility Flow');
  assert.equal(f.blocks.length, 1);
  assert.deepEqual([f.blocks[0].rounds, f.blocks[0].rest, f.warmup.length, f.cooldown.length], [1, 0, 0, 0]);
  assert.deepEqual(f.blocks[0].items.map((x) => x.seconds), new Array(9).fill(30));
  assert.deepEqual(f.blocks[0].items.map((x) => x.name), ['Body Waves', 'Zen Swings', 'Arm Swings', 'Full Twists', 'March Claps', 'Squat Reaches', 'Down Up Dogs', 'Cossack Side Lunge', '90/90']);
  for (const mode of E.MODES) assert.equal(E.dayForMode(f, mode), f, 'one length');
  const min = (d) => E.estimateSeconds(E.buildPlan(d)) / 60;
  assert.ok(min(f) > 4 && min(f) < 5.5, String(min(f)));
  for (const d of Object.values(E.SEED_DAYS)) {
    assert.ok(!('warmupOn' in d) && !('cooldownOn' in d), `${d.name}: no on/off for stretches`);
    if (d.id === 'flow') continue;
    assert.ok(!d.blocks.some(isFlow), d.name);
    assert.ok(min(d) > 29 && min(d) < 46, `${d.name}: ${min(d)}`);
  }
  assert.ok(Object.values(E.SEED_DAYS).every((d) => d.blocks.every((b) => !('off' in b))), 'no on/off on blocks');
  assert.ok(E.library().some((x) => x.name === 'Down Up Dogs' && x.equipment === 'bodyweight'));
  // No halfway blip on the flow's 30 s moves; still there on 45 s intervals.
  const cues = (d, name) => { const steps = E.buildPlan(d); const flat = E.flatten(d); return E.stepCues(steps, steps.findIndex((x) => x.kind === 'work' && flat[x.ex].item.name === name)); };
  assert.ok(!cues(f, 'Zen Swings').some((x) => x.cue === 'half'));
  assert.ok(cues(E.SEED_DAYS.upper, 'Pull Up').some((x) => x.cue === 'half'));
});

test('data from before the Mobility Flow (1.14), or with its first moves (1.15), loads with it as its own routine', () => {
  for (const v of [4, 5]) {
    const s = clone(E.freshState());
    s.seedVersion = v;
    delete s.days.flow;
    for (const k of Object.keys(s.days)) s.days[k] = preFlow(s.days[k]);
    const old = (id) => ({ id: `flow-${id}`, name: 'Mobility Flow', rounds: 1, rest: 0, roundRest: 0, items: [{ id: `o-${id}`, name: 'Body Bounces', kind: 'interval', seconds: 30, muscles: ['abs'] }] });
    if (v === 5) for (const d of Object.values(s.days)) d.blocks.unshift(old(d.id));
    s.days['r-hotel'] = { id: 'r-hotel', name: 'Hotel TRX', warmup: [], cooldown: [], blocks: [{ id: 'h', rounds: 2, items: [{ id: 'h1', name: 'TRX Row', kind: 'interval', seconds: 45, muscles: ['lats'] }] }] };
    s.order = [...Object.keys(s.days)];
    const n = E.normalize(s).state;
    assert.deepEqual(n.days.flow.blocks[0].items.map((x) => x.name), E.SEED_DAYS.flow.blocks[0].items.map((x) => x.name));
    for (const d of Object.values(n.days)) {
      if (d.id !== 'flow') assert.ok(!d.blocks.some(isFlow), d.name);
      const ids = E.flatten(d, { all: true }).map((f) => f.item.id);
      assert.equal(new Set(ids).size, ids.length, `${d.name}: unique ids`);
    }
    assert.equal(n.days['r-hotel'].blocks[0].items[0].name, 'TRX Row');
    assert.equal(n.days.upper.warmup.length, 3, 'warm-up stretches kept');
    assert.ok(E.flatten(n.days.conditioning).some((f) => f.item.name === 'Inchworm'));
  }
});

test('voice: names read aloud cleanly', () => {
  assert.equal(E.spokenName('90/90'), '90 90');
  assert.equal(E.spokenName('Alt. KB Goblet Forward Lunge'), 'Alternating kettlebell Goblet Forward Lunge');
  assert.equal(E.spokenName('TRX Row'), 'T R X Row');
  assert.equal(E.spokenName('Kneeling Quad Stretch (Right)'), 'Kneeling Quad Stretch Right');
  assert.equal(E.spokenName('AMRAP: 8 Pull-Ups · 8 Burpees · 8 Squats'), 'As many rounds as possible: 8 Pull-Ups, 8 Burpees, 8 Squats');
  assert.equal(E.spokenItem({ name: 'Dumbbell Bench Press', weight: 17.5 }), 'Dumbbell Bench Press', 'name only, no weight');
  assert.equal(E.spokenItem({ name: 'Plank', weight: null }), 'Plank');
});

test('voice: announces what is next, at the right moments', () => {
  // A routine with the flow in it, as you can still build.
  const d = clone(E.SEED_DAYS.upper);
  d.blocks.unshift(clone(E.SEED_DAYS.flow.blocks[0]));
  const steps = E.buildPlan(d);
  const flat = E.flatten(d);
  const ctx = { item: (ex) => flat[ex].item, blockName: (bi) => d.blocks[bi].name };
  const say = (i, el = 0) => E.stepSpeech(steps, i, el, ctx);
  const idx = (pred) => steps.findIndex(pred);
  // The warm-up stretches come first, then the flow's block intro.
  assert.deepEqual(say(0), [{ at: 0, text: 'Warm-up. First up: Chest Expansion.' }]);
  const flowIntro = idx((s) => s.kind === 'intro' && s.section === 'block');
  assert.deepEqual(say(flowIntro), [{ at: 0, text: 'Mobility Flow. First up: Body Waves.' }]);
  // Back-to-back flow moves: 6 s before the switch.
  const bw = idx((s) => s.kind === 'work' && flat[s.ex].item.name === 'Body Waves');
  assert.deepEqual(say(bw), [{ at: 24, text: 'Next: Zen Swings.' }]);
  assert.deepEqual(say(bw, 20), [{ at: 4, text: 'Next: Zen Swings.' }], 'timed from now');
  assert.deepEqual(say(bw, 25), [], 'already passed');
  // The last flow move hands over to an intro card, which does the announcing.
  const last = idx((s) => s.kind === 'work' && flat[s.ex].item.name === '90/90');
  assert.deepEqual(say(last), []);
  // Next block's intro, with rounds.
  assert.equal(say(last + 1)[0].text, 'Heavy Lifts. 3 rounds. First up: Dumbbell Bench Press.');
  // Rest between exercises: the next exercise's name.
  const r = idx((s) => s.kind === 'rest' && s.label === 'Rest' && flat[s.ex].item.name === 'Pull Up');
  assert.deepEqual(say(r), [{ at: 0, text: 'Next: Pull Up.' }]);
  assert.deepEqual(say(r, 3), [], 'no repeat when resuming partway');
  // Round rest.
  const rr = idx((s) => s.label === 'Round rest');
  assert.equal(say(rr)[0].text, 'Round 2 of 3. Next: Dumbbell Bench Press.');
  // Cool-down: first one is introduced, then "Next".
  const cd = steps.map((s, i) => [s, i]).filter(([s]) => s.kind === 'intro' && s.section === 'cooldown').map(([, i]) => i);
  assert.equal(say(cd[0])[0].text, 'Cool-down. First up: Doorway Chest Stretch.');
  assert.equal(say(cd[1])[0].text, 'Next: Cross-Body Shoulder Stretch.');
  const sw = idx((s) => s.label === 'Switch sides');
  assert.deepEqual(say(sw), [{ at: 0, text: 'Switch sides.' }]);
  // Work followed by a rest says nothing (the rest announces).
  const pu = idx((s) => s.kind === 'work' && flat[s.ex].item.name === 'Pull Up');
  assert.deepEqual(say(pu), []);
});

test('voice settings default on, and are cleaned on load', () => {
  const st = E.freshState().settings;
  assert.equal(st.voice, true);
  assert.equal(st.voiceName, '');
  assert.equal(st.voiceRate, 1);
  const n = E.normalize({ days: {}, settings: { voice: false, voiceName: 'Ava (Premium)', voiceRate: 3 } }).state.settings;
  assert.deepEqual([n.voice, n.voiceName, n.voiceRate], [false, 'Ava (Premium)', 1.2]);
});

test('every app and engine module is in the offline cache list', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const dir of ['src/engine', 'src/app']) {
    for (const f of fs.readdirSync(path.join(root, dir)).filter((x) => x.endsWith('.js'))) {
      assert.ok(sw.includes(`'${dir}/${f}'`), `${dir}/${f} missing from sw.js FILES`);
    }
  }
  assert.ok(fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes('src="src/app/main.js"'));
  // And the other way round: a listed file that doesn't exist would stop the whole cache installing.
  const listed = [...sw.matchAll(/^  '([^']+)',$/gm)].map((m) => m[1]).filter((f) => f !== './');
  for (const f of listed) assert.ok(fs.existsSync(path.join(root, f)), `sw.js lists ${f}, which doesn't exist`);
});

test('warm-up and cool-down stretches always run: no on/off', () => {
  // Saved by 1.20 with both sections switched off.
  const s = clone(E.freshState());
  for (const d of Object.values(s.days)) { d.warmupOn = false; d.cooldownOn = false; }
  const n = E.normalize(s).state;
  const up = n.days.upper;
  assert.ok(!('warmupOn' in up) && !('cooldownOn' in up), 'the switch is gone from saved data');
  const sections = new Set(E.flatten(up).map((f) => f.section));
  assert.ok(sections.has('warmup') && sections.has('cooldown'), 'both run again');
  const steps = E.buildPlan(up);
  const flat = E.flatten(up);
  assert.equal(steps.find((x) => x.kind === 'work').section, 'warmup', 'stretches come first');
  assert.equal(flat[steps.filter((x) => x.kind === 'work').at(-1).ex].item.name, 'Child’s Pose', 'and the cool-down last');
  // Section times are still worked out per section.
  assert.ok(E.sectionSeconds(up, 'warmup') > 60);
  assert.ok(E.sectionSeconds(up, 'cooldown') > 60);
  // Every built-in routine with stretches now runs them; lengths grow accordingly.
  for (const d of Object.values(E.SEED_DAYS).filter((x) => x.id !== 'flow')) {
    const min = E.estimateSeconds(E.buildPlan(d)) / 60;
    assert.ok(min > 29 && min < 58, `${d.name}: ${min}`);
  }
});

test('blocks have no on/off: saved blocks that were off run again', () => {
  // Saved by 1.21: Conditioning's Warm-up block and Mobility's Movement Prep off.
  const s = clone(E.freshState());
  s.days.conditioning.blocks.find((b) => b.id === 'c-warm').off = true;
  s.days.mobility.blocks.find((b) => b.id === 'm-prep').off = true;
  const n = E.normalize(s).state;
  for (const d of [n.days.conditioning, n.days.mobility]) assert.ok(d.blocks.every((b) => !('off' in b)), d.name);
  const run = (d) => new Set(E.flatten(d).map((f) => f.item.name));
  assert.ok(run(n.days.conditioning).has('Inchworm') && run(n.days.conditioning).has('Easy Row'));
  assert.ok(run(n.days.mobility).has('Full Breaths'));
  const min = (d) => E.estimateSeconds(E.buildPlan(d)) / 60;
  assert.ok(min(n.days.conditioning) > 27 && min(n.days.conditioning) < 32, String(min(n.days.conditioning)));
  assert.ok(min(n.days.mobility) > 28 && min(n.days.mobility) < 31, String(min(n.days.mobility)));
});

test('rest between back-to-back exercises is 10 s; your own rest times are kept', () => {
  assert.equal(E.BLOCK_REST, 10);
  // Built-in circuits use it (Mobility keeps its 5 s).
  const up = E.SEED_DAYS.upper;
  assert.deepEqual(up.blocks.map((b) => b.rest), [10, 10, 10, 0]); // circuits, cardio finisher
  assert.deepEqual(E.SEED_DAYS['lower-b'].blocks.map((b) => b.rest), [10, 10, 10, 10, 0]); // jumps, circuits, finisher
  assert.ok(E.SEED_DAYS.mobility.blocks.every((b) => b.rest === 5));
  const rests = E.buildPlan(up).filter((x) => x.kind === 'rest' && x.label === 'Rest' && x.section === 'block');
  assert.ok(rests.length && rests.every((x) => x.duration === 10));
  // New routines and new blocks use it too.
  assert.equal(E.newRoutine('X', null, {}).blocks[0].rest, 10);
  assert.equal(E.normalize({ seedVersion: E.SEED_VERSION, days: { r: { name: 'R', warmup: [], cooldown: [], blocks: [{ items: [] }] } } }).state.days.r.blocks[0].rest, 10);
  // Saved by 1.22: blocks on the old 15 s default move to 10; a block you set to 20 stays.
  const s = clone(E.freshState());
  s.seedVersion = 6;
  for (const d of Object.values(s.days)) for (const b of d.blocks) if (b.rest === 10) b.rest = 15;
  s.days.upper.blocks[2].rest = 20;
  const n = E.normalize(s).state;
  assert.deepEqual(n.days.upper.blocks.map((b) => b.rest), [10, 10, 20, 0]);
  assert.ok(n.days.mobility.blocks.slice(1).every((b) => b.rest === 5), 'Mobility untouched');
  // Only once: a 15 you choose later stays 15.
  n.days.lower.blocks[1].rest = 15;
  assert.equal(E.normalize(clone(n)).state.days.lower.blocks[1].rest, 15);
});

test('Conditioning AMRAP: mountain climbers instead of burpees, saved routines too', () => {
  const amrap = (d) => d.blocks.flatMap((b) => b.items).find((it) => it.id === 'amrap-pbs');
  assert.equal(amrap(E.SEED_DAYS.conditioning).name, 'AMRAP: 8 TRX Rows · 20 Mountain Climbers · 8 Squats');
  assert.ok(!JSON.stringify(E.SEED_DAYS).includes('Burpee'), 'no burpees in any built-in routine');
  assert.equal(E.spokenName(amrap(E.SEED_DAYS.conditioning).name), 'As many rounds as possible: 8 T R X Rows, 20 Mountain Climbers, 8 Squats'); // the voice spells TRX
  // Saved by 1.23 with the old AMRAP, set to 7 minutes.
  const s = clone(E.freshState());
  s.seedVersion = 7;
  const old = amrap(s.days.conditioning);
  old.name = 'AMRAP: 8 Pull-Ups · 8 Burpees · 8 Squats';
  old.cue = 'As many rounds as you can. Count your rounds.';
  old.seconds = 420;
  const n = amrap(E.normalize(s).state.days.conditioning);
  assert.equal(n.name, 'AMRAP: 8 TRX Rows · 20 Mountain Climbers · 8 Squats', 'through 1.24 and 1.35');
  assert.match(n.cue, /10 per leg/);
  assert.equal(n.seconds, 420, 'your time is kept');
  assert.ok(n.muscles.includes('abs'));
  // Renamed by you: left alone.
  const t = clone(E.freshState());
  t.seedVersion = 7;
  amrap(t.days.conditioning).name = 'My AMRAP with burpees';
  assert.equal(amrap(E.normalize(t).state.days.conditioning).name, 'My AMRAP with burpees');
});

test('more aerobic exercise: Zone 2 day, cardio finishers, rotation', () => {
  // Strength days end with a 5-minute easy row (15 in 1.26–1.27), before the cool-down.
  for (const id of ['upper', 'lower', 'upper-b', 'lower-b']) {
    const d = E.SEED_DAYS[id];
    const last = d.blocks.at(-1);
    assert.equal(last.name, 'Cardio Finisher', d.name);
    assert.equal(last.items[0].name, 'Zone 2 Row');
    assert.equal(last.items[0].seconds, 300);
    const steps = E.buildPlan(d);
    const flat = E.flatten(d);
    const works = steps.filter((x) => x.kind === 'work');
    assert.equal(flat[works.findLast((x) => x.section === 'block').ex].item.name, 'Zone 2 Row', 'last thing before the cool-down');
    assert.equal(works.at(-1).section, 'cooldown');
  }
  // The Zone 2 day: 5 easy minutes, 30 in Zone 2, cool-down. About 40 minutes.
  const z = E.SEED_DAYS.zone2;
  assert.deepEqual(z.blocks.map((b) => b.name), ['Steady Row']);
  assert.deepEqual(z.blocks[0].items.map((x) => [x.name, x.seconds]), [['Easy Row', 300], ['Zone 2 Row', 1800]]);
  assert.match(z.blocks[0].items[1].cue, /talk in short sentences/);
  const zmin = E.estimateSeconds(E.buildPlan(z)) / 60;
  assert.ok(zmin > 36 && zmin < 43, String(zmin));
  // Zone 2 is out of the rotation (1.28) but stays a routine; per full cycle the routines hold about 70 minutes of rowing.
  const rot = E.freshState().rotation;
  assert.equal(rot.filter((x) => x === 'zone2').length, 0);
  assert.ok(E.freshState().order.includes('zone2'));
  assert.equal(rot.filter((x) => x === 'intervals').length, 1);
  const rowMin = rot.reduce((n, id) => n + E.flatten(E.SEED_DAYS[id]).filter((f) => f.item.cardio).reduce((m, f) => m + f.item.seconds * f.rounds, 0), 0) / 60;
  assert.ok(rowMin >= 63 && rowMin <= 73, String(rowMin));
  // A finished workout records its cardio.
  const steps = E.buildPlan(z);
  const all = steps.map((x, k) => (x.kind === 'work' ? k : -1)).filter((k) => k >= 0);
  const sum = E.summarize(z, steps, all, 'completed', steps.length);
  assert.equal(sum.results.reduce((n, r) => n + r.cardioSec, 0), 2100);
  assert.equal(sum.results.find((r) => r.section === 'cooldown').cardioSec, 0, 'only rowing counts');
});

test('1.26 upgrade: finishers added once, rows count as cardio, default rotation gains Zone 2, your place kept', () => {
  const s = clone(E.freshState());
  s.seedVersion = 8;
  for (const d of Object.values(s.days)) { d.blocks = d.blocks.filter((b) => !/^cardio-/.test(b.id)); for (const b of d.blocks) for (const it of b.items) delete it.cardio; }
  delete s.days.zone2;
  s.order = s.order.filter((x) => x !== 'zone2');
  s.rotation = ['upper', 'lower', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'conditioning', 'mobility'];
  s.rotationAt = 6; // the second Conditioning
  s.days.lower.blocks[0].items[0].seconds = 50; // your own change, kept
  const n = E.normalize(s).state;
  for (const id of ['upper', 'lower', 'upper-b', 'lower-b']) assert.equal(n.days[id].blocks.filter((b) => /^cardio-/.test(b.id)).length, 1, id);
  assert.ok(!n.days.conditioning.blocks.some((b) => /^cardio-/.test(b.id)), 'Conditioning gets no finisher');
  assert.ok(n.days.zone2, 'Zone 2 day added');
  const rows = n.days.conditioning.blocks.flatMap((b) => b.items).filter((it) => /Row$/.test(it.name));
  assert.ok(rows.length >= 2 && rows.every((it) => it.cardio), 'rows count as cardio');
  assert.equal(n.rotation.length, 9); // through 1.26 and 1.27 to 1.28's cycle
  assert.equal(n.rotation[n.rotationAt], 'conditioning');
  assert.equal(n.rotationAt, 7, 'still the second Conditioning');
  assert.equal(n.days.lower.blocks[0].items[0].seconds, 50);
  // Loading again changes nothing more.
  const again = E.normalize(clone(n)).state;
  assert.equal(again.days.upper.blocks.filter((b) => /^cardio-/.test(b.id)).length, 1);
  // A rotation you've changed is left alone.
  const t = clone(s);
  t.rotation = ['upper', 'conditioning'];
  t.rotationAt = 1;
  assert.deepEqual(E.normalize(t).state.rotation, ['upper', 'conditioning']);
  // Logged cardio is cleaned on load.
  const c = E.normalize({ ...clone(E.freshState()), cardio: [{ date: '2026-12-07', minutes: 30, kind: 'walk' }, { date: 'bad' }, { date: '2026-12-07', minutes: 9999, kind: 'skydive' }] });
  assert.deepEqual(c.state.cardio.map((x) => [x.minutes, x.kind]), [[30, 'walk'], [600, 'other']]);
  assert.equal(c.dropped, 1);
});

test('lift heavy, jump, sprint: heavy blocks rest longer, lower days jump, Conditioning sprints, Row Intervals day', () => {
  const heavy = { upper: 'u-b1', lower: 'l-b1', 'upper-b': 'ub-b1', 'lower-b': 'lb-b1' };
  for (const [id, bid] of Object.entries(heavy)) {
    const b = E.SEED_DAYS[id].blocks.find((x) => x.id === bid);
    assert.equal(b.name, 'Heavy Lifts', id);
    assert.equal(b.roundRest, E.HEAVY_REST);
  }
  assert.equal(E.HEAVY_REST, 45);
  // Lower Body Day lifts heavier: glute bridge and sumo squat in place of two bodyweight moves.
  const l = E.SEED_DAYS.lower.blocks.find((x) => x.id === 'l-b1').items.map((x) => x.name);
  assert.deepEqual(l, ['Dumbbell Sumo Squat', 'Dumbbell Glute Bridge', 'Dumbbell Lunge']);
  // Lower days jump first, before lifting; upper days don't.
  for (const id of ['lower', 'lower-b']) {
    const ids = E.SEED_DAYS[id].blocks.map((b) => b.id);
    assert.equal(ids[0], `jumps-${id}`, id);
    const j = E.SEED_DAYS[id].blocks[0];
    assert.deepEqual([j.rounds, ...j.items.map((x) => x.seconds)], [3, 20, 20]);
  }
  assert.ok(!E.SEED_DAYS.upper.blocks.some((b) => /^jumps-/.test(b.id)));
  // Conditioning: 6 × (30 s hard, 30 s easy) instead of 7 steady minutes.
  const sp = E.SEED_DAYS.conditioning.blocks.find((b) => b.id === 'c-sprint');
  assert.equal(sp.rounds, 6);
  assert.ok(sp.items.every((x) => x.cardio));
  // Row Intervals: 5 easy, then 4 × (4 hard, 3 easy), cool-down.
  const iv = E.SEED_DAYS.intervals;
  assert.deepEqual(iv.blocks.map((b) => b.name), ['Warm-up', 'Intervals']);
  assert.deepEqual(iv.blocks[1].items.map((x) => [x.name, x.seconds]), [['Hard Row', 240], ['Recovery Row', 180]]);
  assert.equal(iv.blocks[1].rounds, 4);
  const imin = E.estimateSeconds(E.buildPlan(iv)) / 60;
  assert.ok(imin > 35 && imin < 41, String(imin));
  const rot = E.freshState().rotation;
  assert.deepEqual(rot.slice(4, 7), ['upper-b', 'lower-b', 'intervals']);
});

test('1.27 upgrade: heavy rest, lower swaps, jumps and sprints added once; your own changes kept; your place kept', () => {
  // Data as saved by 1.26.
  const s = clone(E.freshState());
  s.seedVersion = 9;
  delete s.days.intervals;
  s.order = s.order.filter((x) => x !== 'intervals');
  s.rotation = ['upper', 'lower', 'zone2', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'zone2', 'conditioning', 'mobility'];
  s.rotationAt = 7; // the second Zone 2
  for (const id of ['lower', 'lower-b']) s.days[id].blocks = s.days[id].blocks.filter((b) => !/^jumps-/.test(b.id));
  for (const id of ['u-b1', 'l-b1', 'ub-b1']) {
    const b = Object.values(s.days).flatMap((d) => d.blocks).find((x) => x.id === id);
    b.roundRest = 30;
    delete b.name;
  }
  s.days['lower-b'].blocks.find((x) => x.id === 'lb-b1').roundRest = 45; // your own rest, kept
  const lb1 = s.days.lower.blocks.find((x) => x.id === 'l-b1');
  lb1.items[1] = { id: 'single-leg-kickback', name: 'Single Leg Kickback', kind: 'interval', seconds: 45, muscles: ['glutes'] };
  lb1.items[0] = { id: 'my-move', name: 'My Own Move', kind: 'interval', seconds: 45, muscles: ['quads'] }; // swapped by you, kept
  const c = s.days.conditioning;
  c.blocks[c.blocks.findIndex((b) => b.id === 'c-sprint')] = { id: 'c-run', name: 'Row', rounds: 1, rest: 0, roundRest: 0, items: [{ id: 'row', name: 'Row', kind: 'interval', seconds: 420, muscles: ['quads'], equipment: 'rower', cardio: true }] };
  const n = E.normalize(s).state;
  assert.equal(n.days.upper.blocks.find((x) => x.id === 'u-b1').roundRest, E.HEAVY_REST);
  assert.equal(n.days.upper.blocks.find((x) => x.id === 'u-b1').name, 'Heavy Lifts');
  assert.equal(n.days['lower-b'].blocks.find((x) => x.id === 'lb-b1').roundRest, 45);
  assert.deepEqual(n.days.lower.blocks.find((x) => x.id === 'l-b1').items.map((x) => x.name), ['My Own Move', 'Dumbbell Glute Bridge', 'Dumbbell Lunge']);
  for (const id of ['lower', 'lower-b']) assert.equal(n.days[id].blocks[0].id, `jumps-${id}`);
  assert.equal(n.days.conditioning.blocks.find((b) => b.id === 'c-sprint').rounds, 6);
  assert.ok(!n.days.conditioning.blocks.some((b) => b.id === 'c-run'));
  assert.ok(n.days.intervals, 'Row Intervals added');
  assert.equal(n.rotation[6], 'intervals');
  assert.equal(n.rotationAt, 6, 'your place is kept');
  assert.equal(E.normalize({ ...clone(s), current: 'zone2' }).state.current, 'intervals', 'shows what is up next');
  assert.equal(E.normalize({ ...clone(s), rotationAt: 2, current: 'zone2' }).state.current, 'conditioning', 'Zone 2 left the rotation: what comes after it is up next');
  // Loading again changes nothing more.
  const again = E.normalize(clone(n)).state;
  const shape = (st) => Object.fromEntries(Object.entries(st.days).map(([k, d]) => [k, d.blocks.map((b) => [b.id, b.roundRest, b.items.map((x) => x.name)])]));
  assert.deepEqual(shape(again), shape(n));
  // A Conditioning row you changed is left alone.
  const t = clone(s);
  t.days.conditioning.blocks.find((b) => b.id === 'c-run').items[0].name = 'Long Row';
  assert.ok(E.normalize(t).state.days.conditioning.blocks.some((b) => b.id === 'c-run'));
});

test('1.28 upgrade: Zone 2 out of the rotation, heavy rest 1:00, 5-minute finisher; your own times kept', () => {
  // Data as saved by 1.27.
  const s = clone(E.freshState());
  s.seedVersion = 10;
  s.rotation = ['upper', 'lower', 'zone2', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'intervals', 'conditioning', 'mobility'];
  for (const d of Object.values(s.days)) for (const b of d.blocks) {
    if (/^(u|l|ub|lb)-b1$/.test(b.id)) b.roundRest = 90;
    if (/^cardio-/.test(b.id)) b.items[0].seconds = 900;
  }
  s.days['upper-b'].blocks.find((b) => b.id === 'ub-b1').roundRest = 120; // yours, kept
  s.days['lower-b'].blocks.find((b) => /^cardio-/.test(b.id)).items[0].seconds = 600; // yours, kept
  const at = (k, current) => E.normalize({ ...clone(s), rotationAt: k, current }).state;
  const n = at(7, 'intervals');
  assert.deepEqual(n.rotation, E.DEFAULT_ROTATION);
  assert.ok(!n.rotation.includes('zone2'));
  assert.ok(n.days.zone2, 'the Zone 2 routine is still there');
  assert.equal(n.rotation[n.rotationAt], 'intervals', 'your place is kept');
  assert.equal(n.current, 'intervals');
  const z = at(2, 'zone2');
  assert.equal(z.rotation[z.rotationAt], 'conditioning', 'Zone 2 was up next: Conditioning is now');
  assert.equal(z.current, 'conditioning');
  assert.equal(at(8, 'conditioning').rotationAt, 7);
  assert.equal(at(2, 'upper').current, 'upper', 'a routine you picked yourself stays picked');
  assert.equal(n.days.upper.blocks.find((b) => b.id === 'u-b1').roundRest, E.HEAVY_REST);
  assert.equal(n.days['upper-b'].blocks.find((b) => b.id === 'ub-b1').roundRest, 120);
  assert.equal(n.days.upper.blocks.find((b) => /^cardio-/.test(b.id)).items[0].seconds, 300);
  assert.equal(n.days['lower-b'].blocks.find((b) => /^cardio-/.test(b.id)).items[0].seconds, 600);
  // A rotation you changed is left alone, and loading again changes nothing.
  assert.deepEqual(E.normalize({ ...clone(s), rotation: ['upper', 'zone2'], rotationAt: 1 }).state.rotation, ['upper', 'zone2']);
  assert.deepEqual(E.normalize(clone(n)).state.rotation, n.rotation);
});

test('Express: a 15 to 30-minute version of every routine, warm-up and cool-down whole', () => {
  for (const [id, d] of Object.entries(E.SEED_DAYS).filter(([k]) => k !== 'flow')) {
    const x = E.expressDay(d);
    const min = E.estimateSeconds(E.buildPlan(x)) / 60;
    assert.ok(min >= 15 && min <= 28, `${id}: ${min}`);
    assert.equal(x.id, d.id, 'same id: the rotation and ↑ / ↓ work as usual');
    assert.equal(x.name, `${d.name} · Express`);
    // Nothing is cut from the warm-up or the cool-down.
    assert.deepEqual(x.warmup, d.warmup);
    assert.deepEqual(x.cooldown, d.cooldown);
    const warmBlock = d.blocks.find((b) => /^(c-warm|i-warm|m-prep)$/.test(b.id));
    if (warmBlock) assert.deepEqual(x.blocks.find((b) => b.id === warmBlock.id).items, warmBlock.items, `${id}: warm-up block`);
    // Every exercise is one of the routine's own, with its weight.
    const own = new Map(E.flatten(d, { all: true }).map((f) => [f.item.id, f.item]));
    for (const f of E.flatten(x, { all: true })) {
      assert.ok(own.has(f.item.id), `${id}: ${f.item.name}`);
      assert.equal(f.item.weight, own.get(f.item.id).weight);
    }
    assert.deepEqual(x.blocks.filter((b) => /^cardio-/.test(b.id)), d.blocks.filter((b) => /^cardio-/.test(b.id)), `${id}: finisher`);
  }
  // Strength days keep all six lifts for 2 rounds, and lower days the jumps.
  for (const id of ['upper', 'upper-b', 'lower', 'lower-b']) assert.deepEqual(E.expressDay(E.SEED_DAYS[id]).blocks.filter((b) => /^Heavy/.test(b.name)).map((b) => [b.rounds, b.items.length]), [[2, 3], [2, 3]], id);
  const lx = E.expressDay(E.SEED_DAYS.lower);
  assert.deepEqual(lx.blocks.map((b) => [b.name, b.rounds]), [['Jumps', 1], ['Heavy Lifts', 2], ['Heavy Lifts 2', 2], ['Cardio Finisher', 1]]);
  assert.deepEqual(E.expressDay(E.SEED_DAYS.conditioning).blocks.map((b) => [b.name, b.rounds]), [['Warm-up', 1], ['Sprint Row', 6]]);
  assert.deepEqual(E.expressDay(E.SEED_DAYS.intervals).blocks[1].items.map((x) => x.seconds), [120, 90]);
  // Your edits carry over: a new weight, a swapped move.
  const u = clone(E.SEED_DAYS.upper);
  u.blocks.find((b) => b.id === 'u-b1').items[2].weight = 25;
  assert.equal(E.expressDay(u).blocks.find((b) => b.id === 'u-b1').items[2].weight, 25);
  // A routine of your own, or a built-in whose blocks you removed: blocks in order, trimmed to fit.
  const mine = { id: 'r-x', name: 'Mine', warmup: [], cooldown: [], blocks: [1, 2, 3, 4].map((k) => ({ id: `b${k}`, name: '', rounds: 3, rest: 10, roundRest: 30, items: [0, 1, 2, 3].map((j) => ({ id: `x${k}${j}`, name: `M${k}${j}`, kind: 'interval', seconds: 45, sets: 2, reps: 8, weight: null, sides: 'none', muscles: ['abs'] })) })) };
  const mx = E.expressDay(mine);
  assert.ok(mx.blocks.length >= 1 && mx.blocks.length < 4);
  assert.ok(mx.blocks.every((b) => b.rounds <= 2));
  assert.ok(E.estimateSeconds(E.buildPlan(mx)) <= 23 * 60);
  const gone = clone(E.SEED_DAYS.upper);
  gone.blocks = gone.blocks.filter((b) => !/^u-b/.test(b.id));
  gone.blocks.push({ id: 'b-new', name: '', rounds: 3, rest: 10, roundRest: 30, items: [clone(E.SEED_DAYS.upper.blocks[1].items[0])] });
  assert.ok(E.expressDay(gone).blocks.some((b) => b.id === 'b-new'));
  // The setting is saved and cleaned.
  // The length setting: Standard by default; 1.29–1.36's Express on stays Express, off moves to Standard.
  assert.equal(E.freshState().settings.mode, 'standard');
  const mode = (settings) => E.normalize({ ...clone(E.freshState()), settings }).state.settings.mode;
  assert.equal(mode({ express: true }), 'express');
  assert.equal(mode({ express: false }), 'standard');
  assert.equal(mode({ express: 'yes' }), 'standard');
  assert.equal(mode({ mode: 'full' }), 'full');
  assert.equal(mode({ mode: 'huge' }), 'standard');
});

test('1.30 upgrade: 0:45 between Heavy Lifts rounds; a rest you set yourself stays', () => {
  const s = clone(E.freshState());
  s.seedVersion = 11;
  for (const d of Object.values(s.days)) for (const b of d.blocks) if (/^(u|l|ub|lb)-b1$/.test(b.id)) b.roundRest = 60;
  s.days.lower.blocks.find((b) => b.id === 'l-b1').roundRest = 90; // yours
  const n = E.normalize(s).state;
  for (const [id, bid] of [['upper', 'u-b1'], ['upper-b', 'ub-b1'], ['lower-b', 'lb-b1']]) assert.equal(n.days[id].blocks.find((b) => b.id === bid).roundRest, 45, id);
  assert.equal(n.days.lower.blocks.find((b) => b.id === 'l-b1').roundRest, 90);
  // Only once: a 1:00 you choose later stays.
  n.days.upper.blocks.find((b) => b.id === 'u-b1').roundRest = 60;
  assert.equal(E.normalize(clone(n)).state.days.upper.blocks.find((b) => b.id === 'u-b1').roundRest, 60);
});

test('1.33 upgrade: Lymphatic Steps leaves every routine, custom ones included', () => {
  assert.ok(!E.FLOW.some((x) => x[1] === 'Lymphatic Steps'));
  assert.ok(!E.library().some((x) => x.name === 'Lymphatic Steps'));
  const s = clone(E.freshState());
  s.seedVersion = 12;
  const step = (id) => ({ id, name: 'Lymphatic Steps', kind: 'interval', seconds: 30, muscles: ['calves'] });
  for (const d of Object.values(s.days)) d.blocks[0].items.splice(1, 0, step(`${d.id}-lymphatic-steps`));
  s.days['r-mine'] = { id: 'r-mine', name: 'Mine', warmup: [], cooldown: [], blocks: [
    { id: 'a', rounds: 2, items: [step('m1'), { id: 'm2', name: 'TRX Row', kind: 'interval', seconds: 45, muscles: ['lats'] }] },
    { id: 'b', rounds: 1, items: [step('m3')] }] };
  s.order.push('r-mine');
  const n = E.normalize(s).state;
  for (const d of Object.values(n.days)) {
    if (d.id === 'r-mine') continue;
    assert.ok(!E.flatten(d, { all: true }).some((f) => f.item.name === 'Lymphatic Steps'), d.name);
    assert.equal(d.blocks[0].items.length, E.SEED_DAYS[d.id].blocks[0].items.length, d.name);
  }
  assert.deepEqual(n.days['r-mine'].blocks.map((b) => b.items.map((x) => x.name)), [['TRX Row'], ['Lymphatic Steps']], 'a block it would empty keeps it');
});

test('1.34 upgrade: Conditioning sprints go 1:1, 30 s on and 30 s off; your own times stay', () => {
  const sp = E.SEED_DAYS.conditioning.blocks.find((b) => b.id === 'c-sprint');
  assert.deepEqual(sp.items.map((x) => x.seconds), [30, 30]);
  const s = clone(E.freshState());
  s.seedVersion = 13;
  const old = (d) => d.blocks.find((b) => b.id === 'c-sprint').items;
  const [on, off] = old(s.days.conditioning);
  on.seconds = 20;
  off.seconds = 100;
  off.cue = 'Very easy. Breathe all the way down before the next sprint.';
  const n = E.normalize(clone(s)).state;
  assert.deepEqual(old(n.days.conditioning).map((x) => x.seconds), [30, 30]);
  assert.match(old(n.days.conditioning)[1].cue, /Catch your breath/);
  // A sprint time you set yourself stays.
  on.seconds = 25;
  assert.equal(old(E.normalize(clone(s)).state.days.conditioning)[0].seconds, 25);
});

test('1.35 upgrade: TRX rows instead of pull-ups in the AMRAP; your time and your own cue stay', () => {
  const amrap = (d) => d.blocks.flatMap((b) => b.items).find((it) => it.id === 'amrap-pbs');
  assert.ok(!amrap(E.SEED_DAYS.conditioning).name.includes('Pull-Up'));
  assert.match(amrap(E.SEED_DAYS.conditioning).cue, /TRX rows/);
  const s = clone(E.freshState());
  s.seedVersion = 14;
  const old = amrap(s.days.conditioning);
  old.name = 'AMRAP: 8 Pull-Ups · 20 Mountain Climbers · 8 Squats';
  old.cue = 'As many rounds as you can. Mountain climbers: 20 in all, 10 per leg. Count your rounds.';
  old.seconds = 300;
  const n = amrap(E.normalize(clone(s)).state.days.conditioning);
  assert.equal(n.name, 'AMRAP: 8 TRX Rows · 20 Mountain Climbers · 8 Squats');
  assert.match(n.cue, /TRX rows/);
  assert.equal(n.seconds, 300);
  old.cue = 'My cue';
  assert.equal(amrap(E.normalize(clone(s)).state.days.conditioning).cue, 'My cue');
  old.name = 'My AMRAP';
  assert.equal(amrap(E.normalize(clone(s)).state.days.conditioning).name, 'My AMRAP', 'renamed by you: left alone');
});

test('1.36 upgrade: no Scapular Pull-Ups; a TRX T Fly takes their place, keeping the time', () => {
  assert.ok(!JSON.stringify(E.SEED_DAYS).includes('Scapular'));
  assert.ok(!E.library().some((x) => x.name === 'Scapular Pull-Up'));
  const warm = (d) => d.blocks.find((b) => b.id === 'c-warm').items;
  assert.deepEqual(warm(E.SEED_DAYS.conditioning).map((x) => x.name), ['Inchworm', 'Push-Up to Downward Dog', 'Tabletop Cat Cow', 'Alt. World’s Greatest Stretch', 'TRX T Fly', 'Easy Row']);
  const s = clone(E.freshState());
  s.seedVersion = 15;
  warm(s.days.conditioning)[4] = { id: 'scapular-pull-up', name: 'Scapular Pull-Up', kind: 'interval', seconds: 45, muscles: ['lats'] };
  s.days['r-mine'] = { id: 'r-mine', name: 'Mine', warmup: [], cooldown: [], blocks: [{ id: 'a', rounds: 2, items: [{ id: 'sp', name: 'Scapular Pull-Up', kind: 'interval', seconds: 30, muscles: ['lats'] }] }] };
  s.order.push('r-mine');
  const n = E.normalize(s).state;
  const t = warm(n.days.conditioning)[4];
  assert.deepEqual([t.name, t.seconds], ['TRX T Fly', 45]);
  assert.equal(n.days['r-mine'].blocks[0].items[0].name, 'TRX T Fly');
  const ids = E.flatten(n.days.conditioning, { all: true }).map((f) => f.item.id);
  assert.equal(new Set(ids).size, ids.length, 'unique ids');
  assert.ok(!JSON.stringify(n.days).includes('Scapular'));
});

test('Standard: every exercise, warm-up and cool-down whole, Heavy Lifts and Jumps full, other circuits 2 rounds, easy row last', () => {
  const m = (d) => E.estimateSeconds(E.buildPlan(d)) / 60;
  for (const [id, d] of Object.entries(E.SEED_DAYS).filter(([k]) => k !== 'flow')) {
    const s = E.standardDay(d);
    assert.equal(s.id, d.id);
    assert.equal(s.name, `${d.name} · Standard`);
    assert.deepEqual(s.warmup, d.warmup);
    assert.deepEqual(s.cooldown, d.cooldown);
    assert.deepEqual(s.blocks.filter((b) => /^cardio-/.test(b.id)), d.blocks.filter((b) => /^cardio-/.test(b.id)), `${id}: finisher`);
    // Every exercise is still there.
    const names = (x) => new Set(E.flatten(x, { all: true }).filter((f) => !/^cardio-/.test(x.blocks[f.block] ? x.blocks[f.block].id : '')).map((f) => f.item.name));
    const kept = names(s);
    for (const n of names(d)) if (n !== 'Zone 2 Row' || id === 'zone2') assert.ok(kept.has(n), `${id}: ${n}`);
    const min = m(s);
    assert.ok(min <= m(d) + 0.01, `${id}: not longer than Full`);
    assert.ok(min >= m(E.expressDay(d)) - 0.01, `${id}: not shorter than Express`);
    assert.ok(min >= 28 && min <= 41, `${id}: ${min}`);
  }
  const up = E.standardDay(E.SEED_DAYS.upper);
  assert.deepEqual(up.blocks.map((b) => [b.id, b.rounds]), [['u-b1', 3], ['u-b2', 2], ['u-b3', 2], ['cardio-upper', 1]]);
  const lo = E.standardDay(E.SEED_DAYS.lower);
  assert.deepEqual(lo.blocks.map((b) => b.rounds), [3, 3, 2, 2, 1]);
  assert.equal(E.standardDay(E.SEED_DAYS.conditioning).blocks.find((b) => b.id === 'c-sprint').rounds, 6, 'sprints untouched');
  assert.equal(E.standardDay(E.SEED_DAYS.intervals).blocks.find((b) => b.id === 'i-row').rounds, 3);
  assert.ok(m(E.standardDay(E.SEED_DAYS.upper)) < 33);
  // dayForMode picks the version.
  assert.equal(E.dayForMode(E.SEED_DAYS.upper, 'full'), E.SEED_DAYS.upper);
  assert.ok(E.dayForMode(E.SEED_DAYS.upper, 'express').express);
  assert.ok(E.dayForMode(E.SEED_DAYS.upper, 'standard').standard);
});

test('1.39 upgrade: Jump Rope instead of Pogo Hops in the Jumps; Squat Jumps stay; the time is kept', () => {
  for (const id of ['lower', 'lower-b']) {
    const j = E.SEED_DAYS[id].blocks.find((b) => /^jumps-/.test(b.id));
    assert.deepEqual(j.items.map((x) => x.name), ['Squat Jump', 'Jump Rope'], id);
  }
  assert.ok(!JSON.stringify(E.SEED_DAYS).includes('Pogo'));
  const s = clone(E.freshState());
  s.seedVersion = 16;
  for (const id of ['lower', 'lower-b']) {
    const it = s.days[id].blocks.find((b) => /^jumps-/.test(b.id)).items[1];
    Object.assign(it, { id: `jump-${id}-pogo-hops`, name: 'Pogo Hops', cue: 'Small, quick bounces.', seconds: 25 });
  }
  const n = E.normalize(s).state;
  for (const id of ['lower', 'lower-b']) {
    const it = n.days[id].blocks.find((b) => /^jumps-/.test(b.id)).items[1];
    assert.deepEqual([it.name, it.seconds], ['Jump Rope', 25], id);
    assert.match(it.cue, /rope/);
  }
  assert.ok(!JSON.stringify(n.days).includes('Pogo'));
  const ids = E.flatten(n.days.lower, { all: true }).map((f) => f.item.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('building muscle: loads change from reps in reserve, today and last time at this weight', () => {
  const bench = { name: 'Dumbbell Bench Press', kind: 'interval', weight: 17.5, seconds: 45 };
  const sess = (t, weight, rating) => ({ startedAt: t, date: '2026-12-01', results: [{ name: bench.name, section: 'block', done: 3, weight, rating }] });
  // 3+ left: up a dumbbell now.
  assert.deepEqual(E.loadChange(bench, 'easy', []), { dir: 'up', why: '3+ reps left', weight: 20, seconds: 45 });
  // 1–2 left: the target. Up after two in a row at this weight.
  assert.equal(E.loadChange(bench, 'right', []), null);
  assert.equal(E.loadChange(bench, 'right', [sess(1, 17.5, 'hard')]), null);
  assert.equal(E.loadChange(bench, 'right', [sess(1, 17.5, 'right')]).weight, 20);
  assert.equal(E.loadChange(bench, 'right', [sess(1, 15, 'right')]), null, 'the last one was at another weight');
  assert.equal(E.loadChange(bench, 'right', [sess(1, 17.5, 'right'), sess(2, 17.5, null)]).weight, 20, 'unrated workouts are skipped');
  // Too hard: repeat once; down if twice in a row.
  assert.equal(E.loadChange(bench, 'hard', []), null);
  assert.equal(E.loadChange(bench, 'hard', [sess(1, 17.5, 'right')]), null);
  assert.deepEqual(E.loadChange(bench, 'hard', [sess(1, 17.5, 'hard')]), { dir: 'down', why: 'too hard twice in a row', weight: 15, seconds: 45 });
  // Bodyweight: 5 seconds more or less, within 0:15–2:00.
  const plank = { name: 'Plank', kind: 'interval', weight: null, seconds: 45 };
  assert.equal(E.loadChange(plank, 'easy', []).seconds, 50);
  assert.equal(E.loadChange({ ...plank, seconds: 120 }, 'easy', []), null, 'already at the cap');
  // Stretches and unrated: nothing.
  assert.equal(E.loadChange({ ...bench, kind: 'static' }, 'easy', []), null);
  assert.equal(E.loadChange(bench, null, []), null);
  // The change is kept with the workout.
  const s = clone(E.freshState());
  s.sessions = [{ id: 'a', date: '2026-12-18', startedAt: 1, status: 'completed', completionPct: 100, results: [{ id: 'x', name: 'Dumbbell Bench Press', section: 'block', done: 3, target: 3, weight: 17.5, rating: 'easy', change: { dir: 'up', weight: 20, seconds: 45 } }] }];
  assert.deepEqual(E.normalize(s).state.sessions[0].results[0].change, { dir: 'up', weight: 20, seconds: 45 });
});

test('only strength work is rated and adjusted: not warm-ups, jumps, rowing, the AMRAP or Mobility', () => {
  const ids = (id) => E.SEED_DAYS[id].blocks.flatMap((b) => b.items).filter((it) => E.rateable(E.SEED_DAYS[id], it.id)).map((it) => it.name);
  assert.deepEqual(ids('upper'), ['Dumbbell Bench Press', 'Pull Up', 'Side Laterals to Front Raise', 'Dumbbell Reverse Fly', 'Dumbbell Bicep Curl', 'Dumbbell Kickbacks', 'Plank', 'Cat Cow']);
  assert.deepEqual(ids('flow'), []);
  assert.ok(!ids('lower').includes('Squat Jump') && !ids('lower').includes('90/90') && !ids('lower').includes('Zone 2 Row'));
  assert.deepEqual(ids('conditioning'), ['Alt. KB Goblet Forward Lunge', 'KB High Pull', 'KB Goblet Squat', 'Russian KB Swing', 'KB High Plank Drag']);
  assert.deepEqual(ids('mobility'), []);
  assert.deepEqual(ids('intervals'), []);
  // Your own routines' blocks are rated.
  const mine = { blocks: [{ id: 'b-x', items: [{ id: 'm1', kind: 'interval', name: 'TRX Row' }] }] };
  assert.ok(E.rateable(mine, 'm1'));
  assert.ok(!E.rateable(mine, 'nope'));
  assert.ok(!E.rateable(undefined, 'm1'));
});

test('1.41: weights only move between the dumbbells and kettlebells you own', () => {
  const gear = { dumbbells: E.DEFAULT_DUMBBELLS.slice(), kettlebells: E.DEFAULT_KETTLEBELLS.slice() };
  const db = (w) => ({ name: 'Bicep Curl', kind: 'interval', weight: w, seconds: 45 });
  assert.equal(E.progress(db(5), 'up', gear).weight, 8);
  assert.equal(E.progress(db(8), 'down', gear).weight, 5);
  assert.equal(E.progress(db(15), 'up', gear).weight, 17.5);
  assert.equal(E.progress(db(25), 'up', gear).weight, 30);
  assert.equal(E.progress(db(3), 'down', gear).weight, null);
  // At the heaviest: same weight, 5 seconds longer
  assert.deepEqual(E.progress(db(35), 'up', gear), { weight: 35, seconds: 50 });
  // Kettlebells use their own list, found by name too
  const kb = { name: 'KB Goblet Squat', kind: 'interval', weight: 10, seconds: 60 };
  assert.equal(E.progress(kb, 'up', gear).weight, 20);
  assert.equal(E.progress({ ...kb, weight: 20 }, 'down', gear).weight, 10);
  // No list: the old 2.5 / 5 lb steps
  assert.equal(E.progress(db(5), 'up').weight, 7.5);
  // Nudge: nothing to suggest at the heaviest
  assert.equal(E.nextWeight(12, 'up', [10, 12]), 12);
  assert.equal(E.snapWeight(12.5, gear.dumbbells), 12);
  assert.equal(E.snapWeight(7.5, gear.dumbbells), 8);
  // Fresh state: every seeded weight is one you own
  const s = E.freshState();
  for (const d of Object.values(s.days)) for (const b of d.blocks) for (const it of b.items) {
    if (it.weight) assert.ok(E.weightsFor(it, s.settings).includes(it.weight), `${it.name} ${it.weight}`);
  }
});

test('1.41 upgrade: weights snap to what you own; kettlebell moves get a starting bell; your list is kept', () => {
  const s = E.freshState();
  const items = Object.values(s.days).flatMap((d) => d.blocks.flatMap((b) => b.items));
  const curl = items.find((it) => it.weight && !E.isKettlebell(it));
  curl.weight = 12.5;
  for (const it of items) if (E.isKettlebell(it)) it.weight = null;
  const swing = items.find((it) => it.name === 'Russian KB Swing');
  const raw = JSON.parse(JSON.stringify({ ...s, seedVersion: 17, settings: { ...s.settings, dumbbells: undefined, kettlebells: undefined } }));
  const out = E.normalize(raw).state;
  const all = Object.values(out.days).flatMap((d) => d.blocks.flatMap((b) => b.items));
  assert.equal(all.find((it) => it.id === curl.id).weight, 12);
  assert.equal(all.find((it) => it.id === swing.id).weight, 20);
  assert.deepEqual(out.settings.dumbbells, E.DEFAULT_DUMBBELLS);
  assert.deepEqual(out.settings.kettlebells, E.DEFAULT_KETTLEBELLS);
  // A saved list is kept as is
  const kept = E.normalize({ ...out, settings: { ...out.settings, dumbbells: [5, 10, 10, 'x', 20] } }).state;
  assert.deepEqual(kept.settings.dumbbells, [5, 10, 20]);
});

test('1.44: an exercise swapped mid-workout keeps what was done before the swap', () => {
  const day = clone(SEED.upper);
  day.warmup = []; day.cooldown = []; day.blocks = [day.blocks[0]];
  const steps = E.buildPlan(day);
  const old = day.blocks[0].items[1];
  const mine = steps.map((s, i) => (s.kind === 'work' && s.ex === 1 ? i : -1)).filter((i) => i >= 0);
  const work = steps.map((s, i) => (s.kind === 'work' ? i : -1)).filter((i) => i >= 0);
  day.blocks[0].items[1] = { ...clone(old), id: 'x-new', name: 'Dumbbell Hammer Curl', weight: 12 };
  assert.deepEqual(E.buildPlan(day), steps, 'the steps don’t move');
  const sum = (swaps) => E.summarize(day, steps, work, 'completed', steps.length, { swaps });
  const one = sum([{ ex: 1, item: old, at: mine[0] + 1 }]);
  assert.equal(one.completionPct, 100);
  assert.deepEqual(one.results.slice(1, 3).map((r) => [r.name, r.weight, r.done, r.target]), [[old.name, null, 1, 1], ['Dumbbell Hammer Curl', 12, 2, 2]]);
  // Swapped before doing any of it: only the new one is logged.
  assert.equal(sum([{ ex: 1, item: old, at: mine[0] }]).results.length, 3);
  // Swapped twice.
  const two = sum([{ ex: 1, item: old, at: mine[1] }, { ex: 1, item: { ...old, name: 'B' }, at: mine[2] }]);
  assert.deepEqual(two.results.filter((r) => r.target === 1).map((r) => r.name), [old.name, 'B', 'Dumbbell Hammer Curl']);
});

test('1.44: AMRAP rounds are logged, with the score to beat at the same length', () => {
  const day = clone(SEED.conditioning);
  const steps = E.buildPlan(day);
  const flat = E.flatten(day);
  const at = steps.findIndex((s) => s.kind === 'work' && E.isAmrap(flat[s.ex].item));
  const res = (amrap) => E.summarize(day, steps, [at], 'completed', steps.length, { amrap }).results.find((r) => E.isAmrap(r));
  assert.equal(res({ [at]: 5 }).rounds, 5);
  assert.equal(res({}).rounds, null);
  const s = (startedAt, rounds, seconds = 360) => ({ id: `${startedAt}`, date: '2026-12-01', startedAt, results: [{ ...res({}), rounds, seconds }] });
  const log = [s(3, 5), s(2, 6), s(1, 9, 600), s(4, null)];
  assert.deepEqual(E.amrapRecord(log, E.AMRAP_NAME, 360), { last: 5, best: 6 });
  assert.equal(E.amrapRecord([], E.AMRAP_NAME, 360), null);
});

test('1.44: progress for each exercise, from logs saved before it too', () => {
  const r = (name, weight, extra = {}) => ({ id: name, name, section: 'block', muscles: [], weight, done: 3, target: 3, status: 'done', rating: null, cardioSec: 0, ...extra });
  const s = (startedAt, results) => ({ id: `s${startedAt}`, date: `2026-12-0${startedAt}`, startedAt, results });
  const log = [
    s(2, [r('Press', 20), r('Zen Swings', null)]),
    s(1, [r('Press', 15), r('Row', null, { cardioSec: 90 }), r('Pull Up', null, { rating: 'right' })]),
    s(3, [r('Press', 17.5), r('Curl', 10, { done: 0 }), r('Pull Up', null, { rating: 'right', seconds: 50 })]),
  ];
  const p = E.exerciseProgress(log, 'Press');
  assert.deepEqual([p.metric, p.first, p.last, p.best, p.points.length], ['weight', 15, 17.5, 20, 3]);
  const up = E.exerciseProgress(log, 'Pull Up');
  assert.deepEqual([up.metric, up.entries.length, up.points.length], ['seconds', 2, 1]);
  assert.deepEqual(E.progressList(log).map((x) => x.name), ['Press', 'Pull Up']);
});

test('1.44: backup reminder', () => {
  const wk = (date) => ({ date, startedAt: E.fromKey(date).getTime(), endedAt: E.fromKey(date).getTime() });
  const st = (dates, backup) => ({ sessions: dates.map(wk), backup });
  const none = { at: null, snoozeUntil: null };
  const three = ['2026-12-01', '2026-12-03', '2026-12-05'];
  assert.equal(E.backupStatus(st([], none), '2026-12-22').due, false);
  assert.equal(E.backupStatus(st(three, none), '2026-12-10').due, false);
  assert.equal(E.backupStatus(st(three, none), '2026-12-22').due, true);
  assert.equal(E.backupStatus(st(three.slice(1), none), '2026-12-22').due, false);
  assert.equal(E.backupStatus(st(three, { at: null, snoozeUntil: '2026-12-25' }), '2026-12-22').due, false);
  const old = { at: E.fromKey('2026-11-20').getTime(), snoozeUntil: null };
  assert.deepEqual(E.backupStatus(st(three, old), '2026-12-22'), { at: old.at, days: 32, count: 3, due: true });
  assert.equal(E.backupStatus(st(three, { ...old, at: E.fromKey('2026-12-20').getTime() }), '2026-12-22').due, false);
});

test('1.44: new saved fields survive a reload, and older data loads without them', () => {
  const raw = E.freshState();
  const item = clone(SEED.upper.blocks[0].items[1]);
  raw.backup = { at: 5, snoozeUntil: '2026-12-29' };
  raw.active = { id: 'a', date: '2026-12-22', startedAt: 1, snapshot: clone(E.SEED_DAYS.upper), repSeconds: 3, stepIndex: 4, done: [2], activeMs: 9, swaps: [{ ex: 1, at: 4, item }, { ex: 'no' }], amrap: { 7: 3, x: 1 } };
  raw.sessions = [{ id: 's', date: '2026-12-20', startedAt: 1, results: [{ id: 'i', name: 'AMRAP: x', rounds: 4, seconds: 360, done: 1, target: 1 }, { id: 'j', name: 'Old', done: 1, target: 1 }] }];
  const { state, dropped } = E.normalize(clone(raw));
  assert.equal(dropped, 0);
  assert.deepEqual(state.backup, raw.backup);
  assert.deepEqual(state.active.swaps.map((w) => [w.ex, w.at, w.item.name]), [[1, 4, item.name]]);
  assert.deepEqual(state.active.amrap, { 7: 3 });
  assert.deepEqual(state.sessions[0].results.map((r) => [r.rounds, r.seconds]), [[4, 360], [null, null]]);
  delete raw.backup; delete raw.active.swaps; delete raw.active.amrap;
  const o = E.normalize(raw).state;
  assert.deepEqual([o.backup, o.active.swaps, o.active.amrap], [{ at: null, snoozeUntil: null }, [], {}]);
});

test('1.44: rests say kettlebell for kettlebell moves', () => {
  assert.equal(E.gearName({ name: 'KB Goblet Squat' }), 'kettlebell');
  assert.equal(E.gearName({ name: 'Dumbbell Bench Press' }), 'dumbbells');
});

// ---------- 1.45: training level ----------

const START = '2026-12-28';
const names = (d) => d.blocks.flatMap((b) => b.items.map((it) => it.name));
const hasJumps = (d) => d.blocks.some((b) => /^jumps-/.test(b.id));
/** n workouts, one every `gap` days from START, each with 4 ratings. */
const lifts = (n, gap, ratings = ['right', 'right', 'right', 'hard']) => Array.from({ length: n }, (_, k) => {
  const date = E.addDays(START, k * gap);
  return { id: `s${k}`, date, dayId: ['upper', 'lower', 'upper-b', 'lower-b'][k % 4], startedAt: E.fromKey(date).getTime(), status: 'completed', completionPct: 100, results: ratings.map((rating) => ({ rating })) };
});
const beginner = () => { const s = E.freshState(); E.startBeginner(s, START); return s; };

test('1.45: Beginner is strength days, Standard, no jumps, easier rows; off puts everything back', () => {
  const s = E.freshState();
  s.settings.mode = 'full';
  const before = clone(s);
  E.startBeginner(s, START);
  assert.deepEqual(s.rotation, ['upper', 'mobility', 'lower', 'mobility', 'upper-b', 'mobility', 'lower-b', 'mobility']);
  assert.equal(s.settings.mode, 'standard');
  assert.ok(!hasJumps(s.days.lower) && !hasJumps(s.days['lower-b']));
  assert.ok(names(s.days.upper).includes('TRX Row') && !names(s.days.upper).includes('Pull Up'));
  assert.ok(names(s.days['upper-b']).includes('Dumbbell Row') && !names(s.days['upper-b']).includes('Renegade Row'));
  for (const mode of E.MODES) for (const id of s.rotation) assert.ok(E.buildPlan(E.dayForMode(s.days[id], mode), {}).length);
  const { state, dropped } = E.normalize(clone(s));
  assert.equal(dropped, 0);
  assert.equal(state.program.saved.moves.upper.name, 'Pull Up');
  E.stopProgram(s);
  assert.deepEqual(s, before);
  E.stopProgram(state); // the same after a reload
  assert.deepEqual(state, E.normalize(before).state);
});

test('1.45: moves up only when every check passes', () => {
  const at = (sessions, today) => { const s = beginner(); s.sessions = sessions; return E.checkLevel(s, today); };
  const day = (n) => E.addDays(START, n);
  assert.equal(at(lifts(18, 2), day(35)), false);  // under 6 weeks
  assert.equal(at(lifts(14, 3), day(42)), false);  // too few workouts
  assert.equal(at(lifts(21, 2), day(41)), false);
  assert.equal(at(lifts(21, 2), day(42)), true);
  assert.equal(at(lifts(21, 2), day(60)), false);  // back from a break
  assert.equal(at(lifts(21, 2, ['hard', 'right']), day(42)), false);
  assert.equal(at(lifts(21, 2, []), day(42)), false); // nothing rated
  assert.equal(at(lifts(21, 2).map((x) => ({ ...x, dayId: 'mobility' })), day(42)), false);
  assert.equal(E.checkLevel(E.freshState(), day(42)), false);
});

test('1.45: moving up brings jumps and hard cardio, keeps your place and your own changes', () => {
  const s = beginner();
  s.rotationAt = 5; s.current = 'mobility'; // the third slot of Mobility's four
  E.moveUp(s);
  assert.deepEqual(s.rotation, ['upper', 'mobility', 'lower', 'conditioning', 'upper-b', 'mobility', 'lower-b', 'intervals']);
  assert.deepEqual([s.rotationAt, s.current], [5, 'mobility']);
  assert.equal(s.settings.mode, 'standard');
  assert.ok(hasJumps(s.days.lower) && hasJumps(s.days['lower-b']) && s.program.notice);
  assert.ok(names(s.days.upper).includes('TRX Row'));

  const own = beginner();
  own.rotation = ['upper', 'lower']; own.settings.mode = 'express';
  E.moveUp(own);
  assert.deepEqual([own.rotation, own.settings.mode], [['upper', 'lower'], 'express']);
});

test('1.45: going back to Beginner waits 2 weeks, and turning off still restores the original', () => {
  const s = beginner();
  s.sessions = lifts(30, 2);
  E.moveUp(s);
  E.startBeginner(s, E.addDays(START, 44));
  assert.ok(!hasJumps(s.days.lower));
  assert.equal(E.checkLevel(s, E.addDays(START, 57)), false);
  assert.equal(E.checkLevel(s, E.addDays(START, 58)), true);
  E.stopProgram(s);
  assert.deepEqual(s.days, E.freshState().days);
  assert.deepEqual(s.rotation, E.DEFAULT_ROTATION);
  assert.equal(E.normalize({ ...E.freshState(), program: { level: 'x' } }).state.program, null);
});

test('1.46: body fat readings: parsing, one per day, oldest first, and reloading', () => {
  assert.deepEqual(['37.8', '37,8 %', ' 30 ', 31.25].map(E.parseFat), [37.8, 37.8, 30, 31.3]);
  assert.deepEqual(['', 'abc', '0', '378', '-20', '1e1', null].map(E.parseFat), Array(7).fill(null));
  let l = E.addFat([], '2026-12-26', 37.5);
  l = E.addFat(l, '2026-12-22', 37.8);
  l = E.addFat(l, '2026-12-26', 37.4);
  assert.deepEqual(l, [{ date: '2026-12-22', value: 37.8 }, { date: '2026-12-26', value: 37.4 }]);
  const raw = { ...E.freshState(), bodyFat: l };
  assert.deepEqual(E.normalize(clone(raw)).state.bodyFat, l);
  const bad = E.normalize({ ...raw, bodyFat: [...l, { date: 'x', value: 30 }, null] });
  assert.deepEqual([bad.state.bodyFat, bad.dropped], [l, 2]);
  delete raw.bodyFat;
  assert.deepEqual(E.normalize(raw).state.bodyFat, []);
  assert.equal(E.fatProgress([]), null);
});

test('1.47: no Bodyweight only: data saved with it on loads, and Standard keeps the equipment', () => {
  const s = E.freshState();
  const { state, dropped } = E.normalize({ ...clone(s), settings: { ...s.settings, bodyweight: true } });
  assert.equal(dropped, 0);
  assert.ok(!('bodyweight' in state.settings));
  assert.ok(names(E.dayForMode(state.days.upper, 'standard')).includes('Dumbbell Bench Press'));
});

test('1.49: a level already on moves to the daily rotation once, keeping its place', () => {
  const old = beginner();
  Object.assign(old, { seedVersion: 18, rotation: ['upper', 'lower', 'upper-b', 'lower-b'], rotationAt: 3, current: 'lower-b' });
  const { state } = E.normalize(clone(old));
  assert.deepEqual([state.rotation.length, state.rotation[state.rotationAt], state.rotationAt, state.current], [8, 'lower-b', 6, 'lower-b']);
  assert.equal(E.normalize(clone({ ...old, seedVersion: 19 })).state.rotation.length, 4); // set by hand later: yours
  assert.deepEqual(E.normalize(clone({ ...old, rotation: ['upper', 'lower'], rotationAt: 0 })).state.rotation, ['upper', 'lower']);
  assert.equal(E.normalize(clone({ ...old, program: null })).state.rotation.length, 4);
  E.stopProgram(state);
  assert.deepEqual(state.rotation, E.DEFAULT_ROTATION);
});

test('1.49: both levels stay under about 40 minutes and never lift two days in a row', () => {
  const lift = ['upper', 'lower', 'upper-b', 'lower-b'];
  const s = beginner();
  for (let k = 0; k < 2; k++) {
    s.rotation.forEach((id, i) => {
      const min = E.estimateSeconds(E.buildPlan(E.dayForMode(s.days[id], s.settings.mode), { repSeconds: 3 })) / 60;
      assert.ok(min > 25 && min < 42, `${id}: ${min}`);
      assert.ok(!(lift.includes(id) && lift.includes(s.rotation[(i + 1) % s.rotation.length])));
    });
    E.moveUp(s);
  }
});

test('1.49: day streak', () => {
  const w = (date, x = {}) => ({ date, status: 'completed', completionPct: 100, durationSec: 1800, ...x });
  const three = [w('2026-12-24'), w('2026-12-25', { status: 'ended', completionPct: 15, durationSec: 300 }), w('2026-12-26')];
  assert.equal(E.dayStreak(three, '2026-12-26'), 3);
  assert.equal(E.dayStreak([...three, w('2026-12-26')], '2026-12-27'), 3); // today isn't over yet
  assert.equal(E.dayStreak(three, '2026-12-28'), 0);
  assert.equal(E.dayStreak([w('2026-12-24'), w('2026-12-25', { status: 'ended', completionPct: 5, durationSec: 60 }), w('2026-12-26')], '2026-12-26'), 1);
  assert.equal(E.dayStreak([], '2026-12-26'), 0);
});

// ---------- 1.50: weekly schedule ----------

// 2027-01-04 is a Monday.
const weekly = () => { const s = E.freshState(); E.startBeginner(s, '2027-01-04'); s.week.on = true; return s; };
/** Finish what the app opens on that date, the way runner.js does. */
const doDay = (s, date) => {
  E.syncWeek(s, date);
  if (E.showSwim(s, date)) { s.swims.push(date); return 'swim'; }
  const id = s.current;
  s.sessions.push({ id: date, date, dayId: id, startedAt: E.fromKey(date).getTime(), status: 'completed', completionPct: 100, durationSec: 1800, results: [] });
  if (E.movesRotation(s, id)) { s.rotationAt = E.advanceRotation(s.rotation, s.rotationAt, id); s.current = s.rotation[s.rotationAt]; }
  E.syncWeek(s, date, true);
  return id;
};

test('1.50: each weekday opens on the right thing, lifts stay in order, and every day counts for the streak', () => {
  for (const building of [false, true]) {
    const s = weekly();
    if (building) E.moveUp(s);
    const did = Array.from({ length: 14 }, (_, k) => doDay(s, E.addDays('2027-01-04', k)));
    assert.deepEqual(did, ['upper', 'swim', 'mobility', 'swim', 'lower', 'mobility', 'upper-b', 'lower-b', 'swim', 'mobility', 'swim', 'upper', 'mobility', 'lower']);
    assert.equal(E.dayStreak(E.activeDays(s), '2027-01-17'), 14);
    assert.ok(E.planFor(s, '2027-01-17').done);
  }
});

test('1.50: a missed lift waits, and Mobility or rowing never skips one', () => {
  const s = weekly();
  doDay(s, '2027-01-04');
  doDay(s, '2027-01-06');
  assert.equal(doDay(s, '2027-01-09'), 'mobility'); // missed Friday's lift
  assert.equal(doDay(s, '2027-01-10'), 'lower');
  const at = s.rotationAt;
  assert.ok(!E.movesRotation(s, 'intervals') && !E.movesRotation(s, 'zone2') && E.movesRotation(s, 'r-mine'));
  assert.equal(s.rotationAt, at);
  s.week.on = false;
  assert.ok(E.movesRotation(s, 'mobility'));
});

test('1.50: swim days: a pick of your own, rowing instead, a forgotten tap', () => {
  const s = weekly();
  E.syncWeek(s, '2027-01-05');
  assert.ok(E.showSwim(s, '2027-01-05'));
  s.week.picked = '2027-01-05'; s.current = 'mobility';
  assert.ok(!E.showSwim(s, '2027-01-05'));
  assert.equal(E.syncWeek(s, '2027-01-05'), false); // the pick stays today
  assert.equal(s.current, 'mobility');
  assert.ok(E.showSwim(s, '2027-01-07'));
  assert.equal(E.missedSwim(s, '2027-01-06'), '2027-01-05');
  s.sessions.push({ date: '2027-01-05', dayId: 'zone2', status: 'completed', completionPct: 100, startedAt: 1, results: [] });
  assert.ok(E.planFor(s, '2027-01-05').done);
  assert.equal(E.missedSwim(s, '2027-01-06'), null);
  const row = E.rowInstead(s);
  const min = E.estimateSeconds(E.buildPlan(row)) / 60;
  assert.ok(min > 20 && min <= 30, `${min}`);
  assert.ok(s.days.zone2.blocks.some((b) => b.items.some((it) => it.seconds === 1800))); // the routine itself is untouched
  delete s.days.zone2;
  assert.equal(E.rowInstead(s), null);
});

test('1.50: the schedule is off by default, and survives a reload', () => {
  const s = E.freshState();
  assert.equal(E.planFor(s, '2027-01-05'), null);
  assert.equal(E.syncWeek(s, '2027-01-05'), false);
  const on = weekly();
  on.swims = ['2027-01-05']; on.week.days[5] = 'swim';
  const r = E.normalize(clone(on)).state;
  assert.deepEqual([r.week, r.swims], [on.week, on.swims]);
  const old = clone(s); delete old.week; delete old.swims;
  assert.deepEqual(E.normalize(old).state.week, E.defaultWeek());
  const bad = E.normalize({ ...clone(on), week: { on: true, days: ['lift', 'nap'] }, swims: ['x', '2027-01-05', '2027-01-05'] });
  assert.deepEqual([bad.state.week.days, bad.state.swims, bad.dropped], [E.DEFAULT_WEEK, ['2027-01-05'], 1]);
});

test('1.50.1: the next 7 days, with swims and each lift by name', () => {
  const s = weekly();
  E.syncWeek(s, '2027-01-08');
  const up = (d) => E.upcoming(s, d).map((x) => x.id || x.kind);
  assert.deepEqual(up('2027-01-08'), ['upper', 'mobility', 'lower', 'upper-b', 'swim', 'mobility', 'swim']);
  doDay(s, '2027-01-08');
  assert.deepEqual(up('2027-01-08'), ['lift', 'mobility', 'lower', 'upper-b', 'swim', 'mobility', 'swim']);
  assert.ok(E.upcoming(s, '2027-01-08')[0].done);
  assert.deepEqual(E.liftOrder(s).map((x) => x.id + (x.next ? '*' : '')), ['upper', 'lower*', 'upper-b', 'lower-b']);
  s.rotation = ['mobility']; s.rotationAt = 0; // no lifts at all
  assert.deepEqual(up('2027-01-11')[0], 'lift');
  s.week.on = false;
  assert.deepEqual(E.upcoming(s, '2027-01-08'), []);
});

// ---------- 1.51: sync ----------

const sess = (id, date, x = {}) => ({ id, date, dayId: 'upper', dayName: 'Upper', startedAt: E.fromKey(date).getTime(), endedAt: 1, durationSec: 1800, status: 'completed', completionPct: 100, results: [], note: '', reviewed: false, ...x });
/** A device that syncs with `cloud` the way sync.js does. */
const device = (cloud, state = E.freshState()) => {
  const d = { state: E.normalize(clone(state)).state, base: null, times: {}, seen: null };
  d.seen = E.prints(E.toUnits(d.state));
  d.edit = (now, fn) => { fn(d.state); const p = E.prints(E.toUnits(d.state)); d.times = E.stampChanges(d.seen, p, d.times, now); d.seen = p; };
  d.sync = () => {
    const L = E.toUnits(d.state);
    if (E.lostLog(L, d.base)) { d.base = null; d.times = {}; }
    const m = cloud.file ? E.mergeUnits(L, E.toUnits(cloud.file.state), d.base, d.times, cloud.file.times) : { units: L, times: d.times };
    d.state = E.fromUnits(m.units, d.state);
    d.times = m.times;
    cloud.file = clone({ state: E.fromUnits(m.units, E.freshState()), times: m.times });
    d.seen = E.prints(E.toUnits(d.state));
    d.base = E.prints(E.toUnits(cloud.file.state));
    assert.deepEqual(d.seen, d.base);
  };
  return d;
};
const ids = (d) => d.state.sessions.map((s) => s.id);
const weight = (d) => d.state.days.upper.blocks.find((b) => b.id === 'u-b1').items[0];
const pair = () => {
  const cloud = {};
  const s = E.freshState();
  E.startBeginner(s, '2027-01-01'); s.week.on = true;
  s.sessions = [sess('a', '2027-01-01'), sess('b', '2027-01-03')];
  const one = device(cloud, s); const two = device(cloud);
  one.sync(); two.sync();
  return { cloud, one, two };
};

test('1.51: a second device joins with the first one’s setup, keeping its own log', () => {
  const cloud = {};
  const s = E.freshState();
  E.startBeginner(s, '2027-01-01'); s.sessions = [sess('a', '2027-01-01')]; s.settings.voiceName = 'Ava';
  const one = device(cloud, s);
  one.sync();
  const two = device(cloud);
  two.state.sessions = [sess('z', '2026-12-30')]; two.state.swims = ['2026-12-29'];
  const mine = E.newRoutine('Hotel', null, two.state.days); two.state.days[mine.id] = mine; two.state.order.push(mine.id);
  two.sync(); one.sync();
  for (const d of [one, two]) {
    assert.deepEqual(ids(d), ['z', 'a']);
    assert.equal(d.state.program.level, 'beginner');
    assert.equal(d.state.rotation.length, 8);
    assert.ok(d.state.days[mine.id]);
    assert.deepEqual(d.state.swims, ['2026-12-29']);
  }
  assert.deepEqual([one.state.settings.voiceName, two.state.settings.voiceName], ['Ava', '']);
});

test('1.51: changes on both devices are all kept, and deletions stay deleted', () => {
  const { one, two } = pair();
  one.edit(10, (s) => { s.sessions.push(sess('c', '2027-01-04')); s.sessions.shift(); s.bodyFat = [{ date: '2027-01-04', value: 30 }]; });
  two.edit(20, (s) => { s.sessions.push(sess('d', '2027-01-04', { startedAt: E.fromKey('2027-01-04').getTime() + 1 })); s.swims.push('2027-01-05'); weight({ state: s }).weight = 20; });
  one.sync(); two.sync(); one.sync();
  for (const d of [one, two]) {
    assert.deepEqual(ids(d), ['b', 'c', 'd']);
    assert.deepEqual([d.state.swims, d.state.bodyFat, weight(d).weight], [['2027-01-05'], [{ date: '2027-01-04', value: 30 }], 20]);
  }
  // Nothing changed: nothing to send.
  assert.ok(E.samePrints(E.prints(E.toUnits(one.state)), E.prints(E.toUnits(two.state))));
});

test('1.51: the same thing changed on both: latest wins, a rated workout wins, an edit beats a deletion', () => {
  const { one, two } = pair();
  one.edit(30, (s) => { weight({ state: s }).weight = 25; s.sessions[0].note = 'x'; s.sessions.pop(); });
  two.edit(20, (s) => { weight({ state: s }).weight = 10; s.sessions[0].reviewed = true; s.sessions[1].note = 'kept'; });
  one.sync(); two.sync(); one.sync();
  for (const d of [one, two]) {
    assert.equal(weight(d).weight, 25);
    assert.ok(d.state.sessions[0].reviewed);
    assert.equal(d.state.sessions[1].note, 'kept');
  }
});

test('1.51: opening a stale device doesn’t undo the other one’s lift', () => {
  const { one, two } = pair();
  one.edit(10, (s) => { s.sessions.push(sess('c', '2027-01-04')); s.rotationAt = E.advanceRotation(s.rotation, s.rotationAt, 'upper'); E.syncWeek(s, '2027-01-04', true); });
  one.sync();
  two.edit(99, (s) => E.syncWeek(s, '2027-01-05', true)); // opened later, before syncing
  two.sync();
  assert.equal(two.state.rotation[two.state.rotationAt], 'lower');
  assert.equal(two.state.current, 'lower');
});

test('1.51: a device that lost its storage gets everything back instead of deleting it', () => {
  const { one, two } = pair();
  two.state = E.freshState();
  two.sync(); one.sync();
  assert.deepEqual([ids(one), ids(two)], [['a', 'b'], ['a', 'b']]);
  assert.equal(two.state.program.level, 'beginner');
});

test('1.51: a running workout stays the same object, and versions compare by number', () => {
  const s = E.freshState();
  s.active = { id: 'run' };
  assert.equal(E.fromUnits(E.toUnits(E.freshState()), s).active, s.active);
  assert.ok(E.newerVersion('1.100.0', '1.51.0') && !E.newerVersion('1.51.0', '1.51.0') && !E.newerVersion('1.50.1', '1.51.0'));
});

// ---------- 1.52: six lifts, and Mobility Flow on its own ----------

/** What 1.51 saved for a Beginner with some changes of their own. */
const saved151 = () => JSON.parse(fs.readFileSync(path.join(root, 'test/fixtures/saved-1.51.json'), 'utf8'));
const liftGroups = (d) => d.blocks.filter((b) => /^Heavy/.test(b.name)).map((b) => b.items.map((it) => it.name));

test('1.52: every strength day has two groups of three lifts, and every TRX move stays', () => {
  const trx = { upper: 0, lower: 1, 'upper-b': 1, 'lower-b': 2 };
  for (const [id, n] of Object.entries(trx)) {
    const d = E.SEED_DAYS[id];
    assert.deepEqual(liftGroups(d).map((x) => x.length), [3, 3], id);
    assert.equal(liftGroups(d).flat().filter((x) => /^TRX/.test(x)).length, n, id);
    assert.ok(d.blocks.some((b) => b.name === 'Core'), id);
  }
});

test('1.52 upgrade: your weights, times, rests, ratings and swaps move into the new groups', () => {
  const raw = saved151();
  const { state: n, dropped } = E.normalize(raw);
  assert.equal(dropped, 0);
  assert.deepEqual(liftGroups(n.days.upper), [['Dumbbell Bench Press', 'TRX Row', 'Side Laterals to Front Raise'], ['Dumbbell Reverse Fly', 'Dumbbell Bicep Curl', 'Dumbbell Kickbacks']]);
  assert.deepEqual(liftGroups(n.days.lower), [['Dumbbell Sumo Squat', 'Dumbbell Glute Bridge', 'Reverse Lunge'], ['TRX Squat', 'Dumbbell Calf Raise', 'Standing Hip Abduction']]);
  const it = (d, name) => n.days[d].blocks.flatMap((b) => b.items).find((x) => x.name === name);
  assert.deepEqual([it('upper', 'Dumbbell Bench Press').weight, it('upper', 'Dumbbell Kickbacks').trend, it('upper-b', 'Hammer Curl').seconds, it('lower', 'Plank').seconds, it('lower', 'Reverse Lunge').weight], [25, 'up', 60, 30, 10]);
  assert.equal(n.days['upper-b'].blocks[0].roundRest, 90);
  // Nothing is lost but the flow, which leaves copies you made too.
  for (const [id, d] of Object.entries(raw.days)) {
    const now = new Set(E.flatten(n.days[id], { all: true }).map((f) => f.item.name));
    for (const b of d.blocks) if (!isFlow(b)) for (const x of b.items) assert.ok(now.has(x.name), `${id}: ${x.name}`);
    assert.ok(!n.days[id].blocks.some(isFlow), id);
  }
  assert.equal(n.days.flow.blocks[0].items.length, 9);
  assert.deepEqual([n.rotation, n.rotationAt, n.week.on, n.program.level], [raw.rotation, raw.rotationAt, true, 'beginner']);
  // Loading again changes nothing, and turning Beginner off still puts the harder moves and jumps back.
  assert.deepEqual(E.normalize(clone(n)).state, clone(n));
  assert.deepEqual(E.prints(E.toUnits(raw)), E.prints(E.toUnits(n)), 'sync sees no edit');
  E.stopProgram(n);
  assert.ok(liftGroups(n.days.upper).flat().includes('Pull Up'));
  assert.equal(n.days.lower.blocks[0].id, 'jumps-lower');
});

test('1.52 upgrade: a lift you removed stays out, one you added stays in, and a flow you edited is kept', () => {
  const raw = saved151();
  const u = raw.days.upper.blocks.find((b) => b.id === 'u-b1');
  const own = (k) => ({ ...clone(u.items[1]), id: `own${k}`, name: `Own ${k}` });
  raw.days.lower.blocks.find((b) => b.id === 'l-b1').items.splice(1, 1); // no glute bridge
  u.items.push(own(1), own(2));
  raw.days.upper.blocks.find(isFlow).items.length = 4;
  const n = E.normalize(raw).state;
  assert.ok(!liftGroups(n.days.lower).flat().includes('Dumbbell Glute Bridge'));
  assert.ok(liftGroups(n.days.upper).flat().includes('Own 1') && liftGroups(n.days.upper).flat().includes('Own 2'));
  assert.equal(n.days.flow.blocks[0].items.length, 4);
});

test('1.52: the Mobility Flow keeps the streak but never uses up a day, a slot or your pick', () => {
  const s = E.normalize(saved151()).state;
  const fri = '2027-01-08'; // a lifting day
  E.syncWeek(s, fri, true);
  const lift = s.current;
  const at = s.rotationAt;
  assert.equal(E.warmUp(s, lift, fri), 'offer');
  assert.equal(E.warmUp(s, 'mobility', fri), null);
  assert.equal(E.warmUp(s, 'flow', fri), null);
  const did = (date) => s.sessions.push({ date, dayId: 'flow', status: 'completed', completionPct: 100, durationSec: 282, startedAt: 1, results: [] });
  did(fri);
  E.afterFlow(s, fri);
  assert.deepEqual([s.current, s.rotationAt, E.planFor(s, fri).done, E.warmUp(s, lift, fri)], [lift, at, false, 'done']);
  assert.equal(E.dayStreak(E.activeDays(s), fri), 1);
  // As a warm-up for a routine you picked: it stays picked.
  s.current = 'upper-b'; s.week.picked = fri;
  E.afterFlow(s, fri);
  assert.deepEqual([s.current, s.week.picked], ['upper-b', fri]);
  // Picked from Routines on a swim day: the swim comes back.
  const tue = '2027-01-12';
  E.syncWeek(s, tue, true);
  s.current = 'flow'; s.week.picked = tue;
  assert.ok(!E.showSwim(s, tue));
  did(tue);
  E.afterFlow(s, tue);
  assert.ok(E.showSwim(s, tue) && !E.planFor(s, tue).done);
  // Without the schedule, the rotation stays put.
  s.week.on = false; s.current = 'flow';
  E.afterFlow(s, tue);
  assert.equal(s.current, s.rotation[s.rotationAt]);
});

test('1.52: a device that updates later doesn’t undo the other one’s new weights', () => {
  const raw = saved151();
  const then = E.prints(E.toUnits({ ...raw, seedVersion: E.SEED_VERSION })); // as last synced, by 1.51
  const join = (r, now) => ({ state: E.normalize(clone(r)).state, ...E.afterUpgrade(clone(r), { base: then, seen: then, times: {} }, now) });
  const bench = (s) => s.days.upper.blocks[0].items[0];
  // One updates and lifts heavier.
  const one = join(raw, 100);
  assert.deepEqual(one.times, {}, 'the upgrade isn’t an edit');
  bench(one.state).weight = 30;
  const p = E.prints(E.toUnits(one.state));
  const cloud = { units: E.toUnits(one.state), times: E.stampChanges(one.seen, p, one.times, 200) };
  // Two updates days later, with an edit of its own that was never sent.
  assert.deepEqual(one.seen, E.prints(E.toUnits(E.normalize(clone(raw)).state)));
  const mine = clone(raw);
  mine.days['lower-b'].blocks.find((b) => b.id === 'lb-b1').items[0].weight = 20;
  const two = join(mine, 900);
  assert.deepEqual(Object.keys(two.times), ['day:lower-b']);
  const m = E.mergeUnits(E.toUnits(two.state), cloud.units, two.base, two.times, cloud.times);
  const out = E.fromUnits(m.units, two.state);
  assert.equal(bench(out).weight, 30);
  assert.equal(out.days['lower-b'].blocks[0].items[0].weight, 20);
  assert.ok(out.days.flow);
});
