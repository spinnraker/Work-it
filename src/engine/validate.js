// Loading saved or imported data: validation and one-time upgrades.


import { cleanFat } from './body-fat.js';
import { cleanItem, cleanWeight, int, isKey, rid, str } from './clean.js';
import { addFlow, flowBlock, takeFlowOut } from './flow.js';
import { regroupLifts } from './regroup.js';
import { MUSCLES } from './muscles.js';
import { DEFAULT_ROTATION, OLD_ROTATION_10, OLD_ROTATION_127, OLD_ROTATION_8, OLD_TO_NEW_SLOT, SLOT_127_TO_128, cleanRotation, defaultRotation } from './rotation.js';
import { upgradeProgram } from './program.js';
import { runningToRowing } from './rowing.js';
import { DEFAULT_DUMBBELLS, DEFAULT_KETTLEBELLS, cleanWeights, isKettlebell, snapWeight, weightsFor } from './progression.js';
import { KB_START, JUMP_ROPE, SCAP_SWAP, AMRAP_124_CUE, AMRAP_124_NAME, AMRAP_CUE, AMRAP_NAME, BLOCK_REST, FINISHER_SECONDS, HEAVY_NAME, HEAVY_REST, OLD_AMRAP_NAME, OLD_RECOVER_CUE, RECOVER_CUE, SEED_ADDED, SPRINT_OFF, SPRINT_ON, SEED_DAYS, SEED_VERSION, cardioBlock, jumpBlock, sprintBlock } from './seeds.js';
import { freshState } from './state.js';
import { cleanSwims, cleanWeek } from './week.js';

export function cleanStretches(list, counter) {
  if (!Array.isArray(list)) return [];
  return list.map((x) => {
    const it = cleanItem(x, 'static');
    if (!it) { counter.n++; return null; }
    if (it.kind === 'interval') it.kind = 'static';
    return it;
  }).filter(Boolean);
}

export function cleanBlock(b, counter) {
  if (!b || typeof b !== 'object' || !Array.isArray(b.items)) { counter.n++; return null; }
  return {
    id: str(b.id) || `b-${rid()}`,
    name: str(b.name).trim().slice(0, 40),
    rounds: int(b.rounds, 1, 10, 3),
    rest: int(b.rest, 0, 300, BLOCK_REST),
    roundRest: int(b.roundRest, 0, 600, 30),
    items: b.items.map((x) => {
      const it = cleanItem(x, 'interval');
      if (!it) { counter.n++; return null; }
      it.kind = 'interval';
      return it;
    }).filter(Boolean),
  };
}

export const isId = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);

/** A routine. `id` is its key; `fallbackName` is used if the name is missing. */
export function cleanDay(d, id, counter, fallbackName = 'Routine') {
  if (!d || typeof d !== 'object') { counter.n++; return null; }
  return {
    id,
    name: str(d.name).trim().slice(0, 60) || fallbackName,
    warmup: cleanStretches(d.warmup, counter),
    blocks: Array.isArray(d.blocks) ? d.blocks.map((b) => cleanBlock(b, counter)).filter(Boolean) : [],
    cooldown: cleanStretches(d.cooldown, counter),
  };
}

export function cleanResult(r) {
  if (!r || typeof r !== 'object' || typeof r.name !== 'string') return null;
  return {
    id: str(r.id),
    name: r.name,
    section: ['warmup', 'block', 'cooldown'].includes(r.section) ? r.section : 'block',
    muscles: Array.isArray(r.muscles) ? r.muscles.filter((m) => MUSCLES[m]) : [],
    weight: cleanWeight(r.weight),
    done: int(r.done, 0, 1000, 0),
    target: int(r.target, 0, 1000, 0),
    status: ['done', 'partial', 'skipped', 'not reached'].includes(r.status) ? r.status : 'partial',
    rating: ['easy', 'right', 'hard'].includes(r.rating) ? r.rating : null,
    cardioSec: int(r.cardioSec, 0, 86400, 0),
    // 1.44: interval length, and rounds counted in an AMRAP (null: not known).
    seconds: r.seconds == null ? null : int(r.seconds, 5, 3600, null),
    rounds: r.rounds == null ? null : int(r.rounds, 0, 999, null),
    // What the review changed for next time (1.40): { dir, weight, seconds }.
    change: r.change && (r.change.dir === 'up' || r.change.dir === 'down')
      ? { dir: r.change.dir, weight: cleanWeight(r.change.weight), seconds: int(r.change.seconds, 5, 3600, 45) } : null,
  };
}

const CARDIO_KINDS = ['walk', 'bike', 'row', 'swim', 'other'];

/** Cardio logged outside the app before 1.48. Kept so old entries stay in the log. */
export function cleanCardio(c) {
  if (!c || typeof c !== 'object' || !isKey(c.date)) return null;
  return {
    id: str(c.id) || `c-${rid()}`,
    date: c.date,
    minutes: int(c.minutes, 1, 600, 30),
    kind: CARDIO_KINDS.includes(c.kind) ? c.kind : 'other',
  };
}

/**
 * 1.26: the default rotation gained two Zone 2 days. A rotation still on the
 * old default moves to the new one, keeping your place; a rotation you've
 * changed is left alone.
 */
/** 1.41: every weight moves to the closest dumbbell or kettlebell you own; kettlebell moves with no weight get a starting bell. */
function ownWeights(days, gear) {
  for (const d of Object.values(days)) {
    for (const b of d.blocks) {
      for (const it of b.items) {
        if (!it.weight && isKettlebell(it) && KB_START[it.name]) it.weight = KB_START[it.name];
        if (it.weight) it.weight = snapWeight(it.weight, weightsFor(it, gear));
      }
    }
  }
}

function upgradeRotation(r, seedVersion, days) {
  if (seedVersion >= 11 || !DEFAULT_ROTATION.every((id) => days[id])) return r;
  const is = (old) => r.rotation.length === old.length && r.rotation.every((id, k) => id === old[k]);
  // Move to a new cycle at slot `at`; if what was up next was showing, show the new up next.
  const move = (rotation, at) => {
    const showing = r.current === r.rotation[r.rotationAt];
    r = { ...r, rotation: rotation.slice(), rotationAt: at, current: showing ? rotation[at] : r.current };
  };
  if (seedVersion < 9 && is(OLD_ROTATION_8)) move(OLD_ROTATION_127, OLD_TO_NEW_SLOT[r.rotationAt] || 0);
  // 1.27: the second Zone 2 day became Row Intervals, in the same slot.
  else if (is(OLD_ROTATION_10)) move(OLD_ROTATION_127, r.rotationAt);
  // 1.28: Zone 2 left the rotation; its slot's turn goes to the routine after it.
  if (is(OLD_ROTATION_127)) move(DEFAULT_ROTATION, SLOT_127_TO_128[r.rotationAt] || 0);
  return r;
}

/**
 * 1.27: Stacy Sims' approach. Heavy blocks get longer rest between rounds,
 * Lower Body Day swaps two bodyweight moves for heavier lifts, lower days
 * gain a short jump block, and Conditioning's steady row becomes sprints.
 * Each change applies only where the routine still has the original.
 */
function simsUpgrade(days) {
  const HEAVY = { upper: 'u-b1', lower: 'l-b1', 'upper-b': 'ub-b1', 'lower-b': 'lb-b1' };
  for (const [dayId, blockId] of Object.entries(HEAVY)) {
    const b = days[dayId] && days[dayId].blocks.find((x) => x.id === blockId);
    if (!b) continue;
    if (b.roundRest === 30) b.roundRest = HEAVY_REST;
    if (!b.name) b.name = HEAVY_NAME;
  }
  const lower = days.lower && days.lower.blocks.find((x) => x.id === 'l-b1');
  if (lower) {
    const seed = SEED_DAYS.lower.blocks.find((x) => x.id === 'l-b1').items;
    const swap = { 'Single Leg Kickback': 'db-glute-bridge', 'Reverse Lunge': 'db-sumo-squat' };
    lower.items = lower.items.map((it) => {
      const to = swap[it.name] && seed.find((x) => x.id === swap[it.name]);
      return to && !lower.items.some((x) => x.name === to.name) ? JSON.parse(JSON.stringify(to)) : it;
    });
  }
  for (const id of ['lower', 'lower-b']) {
    const d = days[id];
    if (!d || d.blocks.some((b) => /^jumps-/.test(b.id))) continue;
    const at = d.blocks.findIndex((b) => /^flow-/.test(b.id)) + 1;
    d.blocks.splice(at, 0, jumpBlock(id));
  }
  const c = days.conditioning;
  const k = c ? c.blocks.findIndex((b) => b.id === 'c-run' && b.items.length === 1 && b.items[0].name === 'Row') : -1;
  if (k >= 0) c.blocks[k] = sprintBlock();
}

/** The training level (1.45), with what it changed so it can be put back. */
function cleanProgram(p, days) {
  if (!p || typeof p !== 'object' || !['beginner', 'building'].includes(p.level) || !isKey(p.since)) return null;
  const s = p.saved && typeof p.saved === 'object' ? p.saved : {};
  const each = (o, clean) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {})
    .map(([id, x]) => [id, isId(id) ? clean(x) : null]).filter(([, x]) => x));
  const rotation = (Array.isArray(s.rotation) ? s.rotation : []).filter(isId).slice(0, 100);
  return {
    level: p.level,
    since: p.since,
    holdUntil: isKey(p.holdUntil) ? p.holdUntil : null,
    notice: p.notice === true,
    saved: {
      rotation: rotation.length ? rotation : defaultRotation(days),
      mode: ['express', 'standard', 'full'].includes(s.mode) ? s.mode : 'standard',
      jumps: each(s.jumps, (b) => cleanBlock(b, { n: 0 })),
      moves: each(s.moves, (it) => cleanItem(it, 'interval')),
    },
  };
}

/** Validate loaded/imported data. Returns { state, dropped } where dropped counts unreadable records. */
export function normalize(raw) {
  const base = freshState();
  if (!raw || typeof raw !== 'object') return { state: base, dropped: 1 };
  const counter = { n: 0 };
  const rawDays = raw.days && typeof raw.days === 'object' && !Array.isArray(raw.days) ? raw.days : null;
  let days = {};
  if (rawDays) {
    for (const [id, d] of Object.entries(rawDays)) {
      if (!isId(id)) { counter.n++; continue; }
      const clean = cleanDay(d, id, counter, SEED_DAYS[id] ? SEED_DAYS[id].name : 'Routine');
      if (clean) days[id] = clean;
    }
  }
  const seedVersion = int(raw.seedVersion, 1, 1000, 1);
  if (!Object.keys(days).length) days = base.days;
  // Built-in routines added since this data was saved (once; deleting one later sticks).
  else for (const [id, v] of Object.entries(SEED_ADDED)) if (v > seedVersion && !days[id]) days[id] = JSON.parse(JSON.stringify(SEED_DAYS[id]));
  if (seedVersion < 4) runningToRowing(days);
  if (seedVersion < 5) for (const d of Object.values(days)) addFlow(d);
  // 1.16: the flow's moves changed. Every flow block gets the new list; it keeps its place, name and on/off.
  if (seedVersion < 6) for (const d of Object.values(days)) for (const b of d.blocks) if (/^flow-/.test(b.id)) b.items = flowBlock(d.id).items;
  // 1.23: shorter rest between back-to-back exercises. Blocks still on the old 15 s default get the new one; your own times stay.
  if (seedVersion < 7) for (const d of Object.values(days)) for (const b of d.blocks) if (b.rest === 15) b.rest = BLOCK_REST;
  // 1.24: mountain climbers instead of burpees in the AMRAP. Only if it still has its original name; its time is kept.
  if (seedVersion < 8) {
    for (const d of Object.values(days)) {
      for (const b of d.blocks) {
        for (const it of b.items) {
          if (it.name !== OLD_AMRAP_NAME) continue;
          it.name = AMRAP_NAME;
          it.cue = AMRAP_CUE;
          it.muscles = ['lats', 'abs', 'quads'];
        }
      }
    }
  }
  // 1.26: more aerobic exercise. Rowing counts as cardio; strength days end with a 15-minute Zone 2 row.
  if (seedVersion < 9) {
    for (const d of Object.values(days)) {
      for (const b of d.blocks) for (const it of b.items) if (/^(easy row|row|zone 2 row)$/i.test(it.name)) it.cardio = true;
    }
    for (const id of ['upper', 'lower', 'upper-b', 'lower-b']) {
      const d = days[id];
      if (d && !d.blocks.some((b) => /^cardio-/.test(b.id))) d.blocks.push(cardioBlock(id));
    }
  }
  if (seedVersion < 10) simsUpgrade(days);
  // 1.28: heavy rest 1:00 instead of 1:30, and a 5-minute finisher instead of 15. Only where still at the old default.
  if (seedVersion < 11) {
    for (const d of Object.values(days)) {
      for (const b of d.blocks) {
        if (/^(u|l|ub|lb)-b1$/.test(b.id) && b.roundRest === 90) b.roundRest = HEAVY_REST;
        if (/^cardio-/.test(b.id)) for (const it of b.items) if (it.seconds === 900) it.seconds = FINISHER_SECONDS;
      }
    }
  }
  // 1.30: 0:45 between Heavy Lifts rounds. Only blocks still at 1.28's 1:00.
  if (seedVersion < 12) for (const d of Object.values(days)) for (const b of d.blocks) if (/^(u|l|ub|lb)-b1$/.test(b.id) && b.roundRest === 60) b.roundRest = HEAVY_REST;
  // 1.33: Lymphatic Steps is out of every routine (a block it would leave empty keeps it).
  if (seedVersion < 13) {
    for (const d of Object.values(days)) {
      for (const b of d.blocks) {
        const kept = b.items.filter((it) => it.name !== 'Lymphatic Steps');
        if (kept.length) b.items = kept;
      }
    }
  }
  // 1.34: Conditioning's sprints go 1:1, 30 s on and 30 s off. Only times still at 1.27's 20 s / 100 s.
  if (seedVersion < 14) {
    for (const d of Object.values(days)) {
      const b = d.blocks.find((x) => x.id === 'c-sprint');
      if (!b) continue;
      for (const it of b.items) {
        if (it.name === 'Row Sprint' && it.seconds === 20) it.seconds = SPRINT_ON;
        if (it.name === 'Recovery Row' && it.seconds === 100) {
          it.seconds = SPRINT_OFF;
          if (it.cue === OLD_RECOVER_CUE) it.cue = RECOVER_CUE;
        }
      }
    }
  }
  // 1.35: TRX rows instead of pull-ups in the AMRAP. Only if it still has its 1.24 name; its time is kept, and a cue you wrote stays.
  if (seedVersion < 15) {
    for (const d of Object.values(days)) {
      for (const b of d.blocks) {
        for (const it of b.items) {
          if (it.name !== AMRAP_124_NAME) continue;
          it.name = AMRAP_NAME;
          if (it.cue === AMRAP_124_CUE) it.cue = AMRAP_CUE;
        }
      }
    }
  }
  // 1.36: no Scapular Pull-Ups. A TRX T Fly takes its place in any routine, keeping its time.
  if (seedVersion < 16) {
    for (const d of Object.values(days)) {
      for (const b of d.blocks) {
        b.items = b.items.map((it) => (it.name === 'Scapular Pull-Up' && !b.items.some((x) => x.name === SCAP_SWAP.name)
          ? { ...JSON.parse(JSON.stringify(SCAP_SWAP)), id: `${it.id}-t-fly`, seconds: it.seconds } : it));
      }
    }
  }
  // 1.39: Jump Rope instead of Pogo Hops, keeping the time.
  if (seedVersion < 17) {
    for (const d of Object.values(days)) {
      for (const b of d.blocks) {
        b.items = b.items.map((it) => (it.name === 'Pogo Hops' && !b.items.some((x) => x.name === JUMP_ROPE.name)
          ? { ...it, id: `${it.id}-rope`, name: JUMP_ROPE.name, muscles: JUMP_ROPE.muscles.slice(), cue: JUMP_ROPE.cue, trend: null } : it));
      }
    }
  }
  // Rotation order: the saved order first, then any routine it's missing.
  const order = (Array.isArray(raw.order) ? raw.order : []).filter((id, k, a) => days[id] && a.indexOf(id) === k);
  for (const id of Object.keys(days)) if (!order.includes(id)) order.push(id);
  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings = {
    tones: s.tones !== false,
    audioMode: s.audioMode === 'silent' ? 'silent' : 'mix',
    voice: s.voice !== false,
    voiceName: str(s.voiceName).slice(0, 200),
    voiceRate: Number.isFinite(Number(s.voiceRate)) ? Math.min(1.2, Math.max(0.8, Number(s.voiceRate))) : 1,
    repSeconds: int(s.repSeconds, 2, 6, 3),
    // 1.37: Express on/off became a length; Full users move to the new everyday Standard.
    mode: ['express', 'standard', 'full'].includes(s.mode) ? s.mode : s.express === true ? 'express' : 'standard',
    dumbbells: cleanWeights(s.dumbbells, DEFAULT_DUMBBELLS),
    kettlebells: cleanWeights(s.kettlebells, DEFAULT_KETTLEBELLS),
  };
  // 1.41: weights snap to the dumbbells and kettlebells you own; kettlebell moves get a bell.
  if (seedVersion < 18) ownWeights(days, settings);
  // 1.52: the Mobility Flow is its own routine, and strength days have six lifts.
  if (seedVersion < 20 && rawDays) {
    regroupLifts(days, settings);
    takeFlowOut(days);
    // In the exact form a reload gives, or sync would take the upgrade for an edit.
    for (const [id, d] of Object.entries(days)) days[id] = cleanDay(d, id, { n: 0 }, d.name);
  }
  const cardio = [];
  for (const c of Array.isArray(raw.cardio) ? raw.cardio : []) {
    const clean = cleanCardio(c);
    if (clean) cardio.push(clean); else counter.n++;
  }
  const sessions = [];
  for (const x of Array.isArray(raw.sessions) ? raw.sessions : []) {
    if (!x || !isKey(x.date) || !Array.isArray(x.results)) { counter.n++; continue; }
    sessions.push({
      id: str(x.id) || `s-${rid()}`,
      date: x.date,
      dayId: isId(x.dayId) ? x.dayId : 'upper',
      dayName: str(x.dayName) || (SEED_DAYS[x.dayId] ? SEED_DAYS[x.dayId].name : 'Workout'),
      startedAt: Number(x.startedAt) || 0,
      endedAt: Number(x.endedAt) || 0,
      durationSec: int(x.durationSec, 0, 86400, 0),
      status: x.status === 'completed' ? 'completed' : 'ended',
      completionPct: Math.min(100, Math.max(0, Number(x.completionPct) || 0)),
      results: x.results.map(cleanResult).filter(Boolean),
      note: str(x.note).slice(0, 2000),
      reviewed: !!x.reviewed,
    });
  }
  const bk = raw.backup && typeof raw.backup === 'object' ? raw.backup : {};
  const backup = { at: Number(bk.at) > 0 ? Number(bk.at) : null, snoozeUntil: isKey(bk.snoozeUntil) ? bk.snoozeUntil : null };
  let active = null;
  const a = raw.active;
  if (a && typeof a === 'object' && isKey(a.date) && a.snapshot && typeof a.snapshot === 'object') {
    const id = isId(a.snapshot.id) ? a.snapshot.id : 'upper';
    const c2 = { n: 0 };
    active = {
      id: str(a.id) || `s-${rid()}`,
      date: a.date,
      startedAt: Number(a.startedAt) || Date.now(),
      snapshot: cleanDay(a.snapshot, id, c2, 'Workout'),
      repSeconds: int(a.repSeconds, 2, 6, 3),
      stepIndex: int(a.stepIndex, 0, 100000, 0),
      done: Array.isArray(a.done) ? a.done.filter(Number.isInteger) : [],
      activeMs: Math.max(0, Number(a.activeMs) || 0),
      swaps: (Array.isArray(a.swaps) ? a.swaps : []).map((w) => {
        const item = w && cleanItem(w.item, 'interval');
        return item && Number.isInteger(w.ex) && Number.isInteger(w.at) ? { ex: w.ex, at: w.at, item } : null;
      }).filter(Boolean),
      amrap: Object.fromEntries(Object.entries(a.amrap && typeof a.amrap === 'object' ? a.amrap : {})
        .filter(([k, n]) => /^\d+$/.test(k) && Number.isInteger(n) && n >= 0 && n <= 999)),
    };
  }
  const state = { days, order, ...upgradeRotation(cleanRotation(raw, days, order), seedVersion, days), seedVersion: Math.max(seedVersion, SEED_VERSION), settings, sessions, cardio, bodyFat: cleanFat(raw.bodyFat, counter), week: cleanWeek(raw.week), swims: cleanSwims(raw.swims, counter), backup, program: cleanProgram(raw.program, days), active };
  if (seedVersion < 19) upgradeProgram(state);
  return { state, dropped: counter.n };
}
