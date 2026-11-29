// Moving an exercise within a list (drag and drop).

// ---------- reordering ----------

/** A copy of `list` with the element at `from` moved to `to`. */
export function moveTo(list, from, to) {
  const out = list.slice();
  if (from < 0 || from >= out.length) return out;
  const [x] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}

/**
 * Where a dragged row lands. `mids` are the vertical midpoints of every row
 * before the drag started; `y` is the dragged row's current midpoint. It
 * passes another row once its middle crosses that row's middle.
 */
export function dropIndex(mids, from, y) {
  let to = from;
  for (let k = from + 1; k < mids.length; k++) if (y > mids[k]) to = k;
  for (let k = from - 1; k >= 0; k--) if (y < mids[k]) to = k;
  return to;
}
