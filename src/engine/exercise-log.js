// One exercise over time, worked out from the log: weights, AMRAP rounds, interval lengths.

// ---------- exercise progress ----------

/** An "as many rounds as possible" interval, by name. */
export const isAmrap = (item) => /^AMRAP\b/i.test((item && item.name) || '');

/** Every time an exercise was done in a block, oldest first. */
export function exerciseEntries(sessions, name) {
  const out = [];
  for (const s of sessions.slice().sort((a, b) => a.startedAt - b.startedAt)) {
    for (const r of s.results) {
      if (r.name !== name || r.section !== 'block' || !(r.done > 0 || r.rounds != null)) continue;
      out.push({
        sessionId: s.id, date: s.date, weight: r.weight || null, seconds: r.seconds || null,
        rounds: r.rounds != null ? r.rounds : null, done: r.done, target: r.target, rating: r.rating || null, cardio: !!r.cardioSec,
      });
    }
  }
  return out;
}

/**
 * How an exercise has gone. `metric` is what there is to follow: 'rounds'
 * (AMRAP), 'weight', or 'seconds' (bodyweight strength, which gets longer
 * intervals). Null for anything that isn't strength work or an AMRAP, such as
 * the Mobility Flow or rowing, and for exercises never done.
 */
export function exerciseProgress(sessions, name) {
  const entries = exerciseEntries(sessions, name);
  const metric = entries.some((e) => e.rounds != null) ? 'rounds'
    : entries.some((e) => e.weight) ? 'weight'
      : entries.some((e) => e.rating) && !entries.some((e) => e.cardio) ? 'seconds' : null;
  if (!metric) return null;
  // Interval lengths are saved since 1.44, so older bodyweight entries have no value.
  const points = entries.filter((e) => e[metric] != null).map((e) => ({ date: e.date, value: e[metric] }));
  const values = points.map((p) => p.value);
  return {
    name, metric, entries, points,
    first: values.length ? values[0] : null,
    last: values.length ? values[values.length - 1] : null,
    best: values.length ? Math.max(...values) : null,
  };
}

/** Every exercise with progress to show, the most recently done first. */
export function progressList(sessions) {
  const names = [];
  for (const s of sessions.slice().sort((a, b) => b.startedAt - a.startedAt)) {
    for (const r of s.results) if (r.section === 'block' && !names.includes(r.name)) names.push(r.name);
  }
  return names.map((n) => exerciseProgress(sessions, n)).filter(Boolean);
}

/** The AMRAP score to beat: last time and best, at the same length. Null if never counted. */
export function amrapRecord(sessions, name, seconds) {
  const e = exerciseEntries(sessions, name).filter((x) => x.rounds != null && x.seconds === seconds);
  return e.length ? { last: e[e.length - 1].rounds, best: Math.max(...e.map((x) => x.rounds)) } : null;
}
