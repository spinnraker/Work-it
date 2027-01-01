// Combining two devices' data. Pure logic: src/app/sync.js does the sending.

import { SEED_DAYS, SEED_VERSION } from './seeds.js';
import { normalize } from './validate.js';
import { isLift } from './week.js';

// ---------- units ----------
//
// The saved data is split into units: each workout, swim, body fat reading,
// routine and setting is one. Each device remembers a fingerprint of every
// unit as it was at the last sync (the base), so a three-way comparison can
// tell "changed here" from "changed there" and "deleted" from "never had it".
//
// Not synced: the workout in progress, the backup reminder, the voice (each
// device has its own list), and which routine is on screen.

const LOG = /^(s|c|swim|fat):/;
const LOCAL_SETTINGS = ['voiceName'];

/** JSON with sorted keys, so equal data always gives equal text. */
function stable(x) {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${stable(x[k])}`).join(',')}}`;
  return JSON.stringify(x === undefined ? null : x);
}

/** A 53-bit fingerprint (cyrb53). */
function hash(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** With the schedule on, a place in the rotation means the lift it leads to. */
function place(state) {
  const r = state.rotation;
  if (!state.week.on) return state.rotationAt;
  for (let k = 0; k < r.length; k++) {
    const i = (state.rotationAt + k) % r.length;
    if (isLift(r[i])) return i;
  }
  return state.rotationAt;
}

/** The saved data as { unit key: value }. */
export function toUnits(raw) {
  const s = normalize(raw).state;
  const u = {
    order: s.order,
    rotation: { rotation: s.rotation, at: place(s) },
    week: { on: s.week.on, days: s.week.days },
    program: s.program,
  };
  for (const [id, d] of Object.entries(s.days)) u[`day:${id}`] = d;
  for (const [k, v] of Object.entries(s.settings)) if (!LOCAL_SETTINGS.includes(k)) u[`set:${k}`] = v;
  for (const x of s.sessions) u[`s:${x.id}`] = x;
  for (const x of s.cardio) u[`c:${x.id}`] = x;
  for (const d of s.swims) u[`swim:${d}`] = true;
  for (const x of s.bodyFat) u[`fat:${x.date}`] = x.value;
  return u;
}

/** Fingerprints of units: { key: hash }. */
export function prints(units) {
  return Object.fromEntries(Object.entries(units).map(([k, v]) => [k, hash(stable(v))]));
}

export function samePrints(a, b) {
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every((x) => a[x] === b[x]);
}

/** When each unit last changed here: units that differ from `seen` get `now`. Workouts don't need it. */
export function stampChanges(seen, next, times, now) {
  const out = { ...times };
  for (const k of new Set([...Object.keys(seen), ...Object.keys(next)])) {
    if (!k.startsWith('s:') && seen[k] !== next[k]) out[k] = now;
  }
  return out;
}

/**
 * A new version can change the routines once, as it loads (see validate.js).
 * That isn't an edit of yours, so it mustn't win over real changes made on the
 * other device. `raw` is the saved data from before, `m` what this device
 * remembers about the last sync. Returns m's new { base, seen, times }.
 */
export function afterUpgrade(raw, m, now) {
  const before = prints(toUnits({ ...raw, seedVersion: SEED_VERSION })); // read as it is, not upgraded
  const after = prints(toUnits(raw));
  const base = { ...m.base };
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (base[k] !== before[k]) continue; // changed here and not sent yet: still counts as a change
    if (after[k] === undefined) delete base[k]; else base[k] = after[k];
  }
  return { base, seen: after, times: stampChanges(m.seen, before, m.times, now) };
}

/** The same workout changed on both: the one that's been rated more wins. */
function moreRated(a, b) {
  const score = (x) => (x.reviewed ? 1000 : 0) + x.results.filter((r) => r.rating).length;
  if (score(a) !== score(b)) return score(a) > score(b);
  return stable(a) > stable(b); // either would do, but both devices must choose the same one
}

/**
 * Combine this device (L) with the shared copy (R). `base`: fingerprints from
 * the last sync, or null the first time this device joins. Then the logs are
 * combined, and routines, weights and settings come from the shared copy.
 */
export function mergeUnits(L, R, base, timesL = {}, timesR = {}) {
  const l = prints(L);
  const r = prints(R);
  const units = {};
  const times = {};
  for (const k of new Set([...Object.keys(L), ...Object.keys(R)])) {
    const log = LOG.test(k);
    let mine;
    if (l[k] === r[k]) mine = (timesL[k] || 0) > (timesR[k] || 0);
    else if (!base && !log) mine = r[k] === undefined && k.startsWith('day:') && !SEED_DAYS[k.slice(4)];
    else if (base && l[k] === base[k]) mine = false;
    else if (base && r[k] === base[k]) mine = true;
    // Changed on both. An edit beats a deletion; otherwise the latest change wins.
    else if (l[k] === undefined) mine = false;
    else if (r[k] === undefined) mine = true;
    else if (k.startsWith('s:')) mine = moreRated(L[k], R[k]);
    else mine = (timesL[k] || 0) > (timesR[k] || 0);
    const from = mine ? L : R;
    if (from[k] !== undefined) units[k] = from[k];
    const t = (mine ? timesL : timesR)[k];
    if (t) times[k] = t;
  }
  return { units, times };
}

/** Units back into saved data, keeping what belongs to this device from `local`. */
export function fromUnits(units, local) {
  const pick = (p) => Object.entries(units).filter(([k]) => k.startsWith(p)).map(([k, v]) => [k.slice(p.length), v]);
  const { state } = normalize(JSON.parse(JSON.stringify({
    ...local,
    days: Object.fromEntries(pick('day:')),
    order: units.order,
    rotation: units.rotation.rotation,
    rotationAt: units.rotation.at,
    week: { ...local.week, ...units.week },
    program: units.program,
    settings: { ...local.settings, ...Object.fromEntries(pick('set:')) },
    sessions: pick('s:').map(([, v]) => v).sort((a, b) => a.startedAt - b.startedAt),
    cardio: pick('c:').map(([, v]) => v),
    swims: pick('swim:').map(([d]) => d),
    bodyFat: pick('fat:').map(([date, value]) => ({ date, value })),
  })));
  state.active = local.active; // the same object: a running workout holds on to it
  const moved = state.rotationAt !== local.rotationAt || stable(state.rotation) !== stable(local.rotation);
  if (moved && state.days[state.rotation[state.rotationAt]]) state.current = state.rotation[state.rotationAt];
  return state;
}

/** This device's log is suddenly empty (storage cleared, say): join again instead of deleting everywhere. */
export function lostLog(units, base) {
  const n = (x) => Object.keys(x).filter((k) => k.startsWith('s:')).length;
  return !!base && n(base) > 0 && n(units) === 0;
}

/** Is version a newer than b? "1.51.0" */
export function newerVersion(a, b) {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
