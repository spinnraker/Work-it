// Loading saved or imported data: validation and one-time upgrades.


import { cleanItem, cleanWeight, int, isKey, rid, str } from './clean.js';
import { addFlow, flowBlock } from './flow.js';
import { MUSCLES } from './muscles.js';
import { DEFAULT_ROTATION, OLD_ROTATION_8, OLD_TO_NEW_SLOT, cleanRotation } from './rotation.js';
import { runningToRowing } from './rowing.js';
import { AMRAP_CUE, AMRAP_NAME, BLOCK_REST, OLD_AMRAP_NAME, SEED_ADDED, SEED_DAYS, SEED_VERSION, cardioBlock } from './seeds.js';
import { freshState } from './state.js';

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
  };
}

const CARDIO_KINDS = ['walk', 'bike', 'row', 'swim', 'other'];

/** Cardio done outside the app ("Add cardio" in the Log). */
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
function upgradeRotation(r, seedVersion, days) {
  const same = r.rotation.length === OLD_ROTATION_8.length && r.rotation.every((id, k) => id === OLD_ROTATION_8[k]);
  if (seedVersion >= 9 || !same || !days.zone2) return r;
  return { ...r, rotation: DEFAULT_ROTATION.slice(), rotationAt: OLD_TO_NEW_SLOT[r.rotationAt] || 0 };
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
  };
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
    };
  }
  return {
    state: { days, order, ...upgradeRotation(cleanRotation(raw, days, order), seedVersion, days), seedVersion: Math.max(seedVersion, SEED_VERSION), settings, sessions, cardio, active },
    dropped: counter.n,
  };
}
