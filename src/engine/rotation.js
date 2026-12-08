// The rotation: the cycle of routines, where routines can repeat.

// ---------- rotation ----------
//
// The rotation is its own sequence of routine ids, separate from the routine
// list, so a routine can come up more than once per cycle. `rotationAt` is
// the slot that's up next.

export const DEFAULT_ROTATION = ['upper', 'lower', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'intervals', 'conditioning', 'mobility'];

/** The 1.27 default, with one Zone 2 day. 1.28 took Zone 2 out; each old slot maps to the new one (Zone 2's to the slot after it). */
export const OLD_ROTATION_127 = ['upper', 'lower', 'zone2', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'intervals', 'conditioning', 'mobility'];
export const SLOT_127_TO_128 = [0, 1, 2, 2, 3, 4, 5, 6, 7, 8];

/** The 1.26 default, with Zone 2 twice. 1.27 made the second one Row Intervals (same slot). */
export const OLD_ROTATION_10 = ['upper', 'lower', 'zone2', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'zone2', 'conditioning', 'mobility'];

/** The default before Zone 2 days (1.14–1.25), and where each of its slots sits in the 1.26/1.27 one. */
export const OLD_ROTATION_8 = ['upper', 'lower', 'conditioning', 'mobility', 'upper-b', 'lower-b', 'conditioning', 'mobility'];
export const OLD_TO_NEW_SLOT = [0, 1, 3, 4, 5, 6, 8, 9];

export function defaultRotation(days) {
  const r = DEFAULT_ROTATION.filter((id) => days[id]);
  return r.length ? r : Object.keys(days);
}

/**
 * Rotation from saved data. Data from before rotations existed gets the
 * default cycle (A days, Conditioning, Mobility, B days, Conditioning,
 * Mobility), starting at whichever routine was up next.
 */
export function cleanRotation(raw, days, order) {
  const saved = Array.isArray(raw.rotation);
  let rotation = (saved ? raw.rotation : defaultRotation(days)).filter((id) => typeof id === 'string' && days[id]).slice(0, 100);
  if (!rotation.length) rotation = order.slice();
  let current = days[raw.current] ? raw.current : rotation[0];
  let at;
  if (saved && Number.isInteger(raw.rotationAt)) at = Math.min(rotation.length - 1, Math.max(0, raw.rotationAt));
  else at = Math.max(0, rotation.indexOf(current));
  return { rotation, rotationAt: at, current };
}

/**
 * The slot that's up next after finishing routine `id`. Normally the slot
 * after the one that was up; if you did a different routine, the slot after
 * that routine's next appearance; if it isn't in the rotation, no change.
 */
export function advanceRotation(rotation, at, id) {
  const n = rotation.length;
  if (!n) return 0;
  for (let k = 0; k < n; k++) {
    const i = (at + k) % n;
    if (rotation[i] === id) return (i + 1) % n;
  }
  return at % n;
}

/** Remove every slot for a deleted routine, keeping "up next" on the same slot (or the next one). */
export function removeFromRotation(rotation, at, id) {
  const before = rotation.slice(0, at).filter((x) => x === id).length;
  const out = rotation.filter((x) => x !== id);
  const next = out.length ? (at - before) % out.length : 0;
  return { rotation: out, rotationAt: Math.max(0, next) };
}

/** The routine after `id` in the rotation, wrapping around. */
export function nextInOrder(order, id) {
  const k = order.indexOf(id);
  return k === -1 ? order[0] : order[(k + 1) % order.length];
}

/** Which routine to suggest next: the one after the last completed workout's. */
export function nextDay(sessions, order, fallback) {
  const last = sessions.filter((s) => s.status === 'completed').sort((a, b) => b.startedAt - a.startedAt)[0];
  if (!last || !order.includes(last.dayId)) return fallback;
  return nextInOrder(order, last.dayId);
}
