// What the tones and the voice do at each step, and when.

// ---------- sound cues ----------
//
// Each step's sounds are worked out ahead and scheduled on the audio clock,
// so they land on time even when the page is busy.

/** The sound that marks the start of a step, if any. */
export function enterCue(step) {
  if (!step) return null;
  if (step.kind === 'intro') return 'tap';
  if (step.kind === 'work') return 'go';
  if (step.kind === 'rest' && step.label === 'Switch sides') return 'sides';
  if (step.kind === 'rest' && step.label === 'Round rest') return 'round';
  return null;
}

/**
 * Sounds for step `i`, `elapsed` seconds in: { at: seconds from now, cue }.
 * The last 3 seconds tick (not on intro cards), long block intervals get a
 * halfway blip, and the step's end carries the next step's start sound. A
 * work interval ends with the stop tone unless another one starts straight
 * away, so back-to-back intervals get one clean "go" instead of two tones.
 */
export function stepCues(steps, i, elapsed = 0) {
  const s = steps[i];
  if (!s) return [];
  const out = [];
  const left = s.duration - elapsed;
  if (s.kind !== 'intro' && s.duration >= 5) {
    for (const n of [3, 2, 1]) {
      const at = left - n;
      if (at >= -0.05) out.push({ at: Math.max(0, at), cue: 'tick' });
    }
  }
  if (s.kind === 'work' && s.section === 'block' && s.duration >= 40) {
    const at = s.duration / 2 - elapsed;
    if (at > 0.05) out.push({ at, cue: 'half' });
  }
  const next = steps[i + 1];
  if (next) {
    let at = Math.max(0, left);
    if (s.kind === 'work' && next.kind !== 'work') { out.push({ at, cue: 'stop' }); at += 0.55; }
    const c = enterCue(next);
    if (c) out.push({ at, cue: c });
  }
  return out.sort((a, b) => a.at - b.at);
}

// ---------- voice ----------
//
// The voice announces what's next. Wording and timing are worked out here;
// the app speaks it with the best voice the phone has.

export const NEXT_WARNING = 6; // seconds before back-to-back intervals switch

/** An exercise name as it should be read aloud. */
export function spokenName(name) {
  return String(name)
    .replace(/^AMRAP:?\s*/i, 'As many rounds as possible: ')
    .replace(/\bAlt\.\s*/g, 'Alternating ')
    .replace(/\bKB\b/g, 'kettlebell')
    .replace(/\bTRX\b/g, 'T R X')
    .replace(/\bDB\b/g, 'dumbbell')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 $2')
    .replace(/\s*·\s*/g, ', ')
    .replace(/[()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Just the exercise's name (no weight). */
export function spokenItem(it) {
  return it ? spokenName(it.name) : '';
}

/**
 * What to say during step `i`, `elapsed` seconds in: [{ at, text }].
 * ctx.item(ex) gives the exercise for a step, ctx.blockName(bi) a block's name.
 *   intro card       "Mobility flow. First up: Body waves." / "Next: Chest expansion."
 *   rest             "Next: Dumbbell bench press."
 *   round rest       "Round 2 of 3. Next: …"
 *   switching sides  "Switch sides."
 *   back-to-back     6 s before the end: "Next: Zen swings."
 * Announcements at the start of a step are skipped when resuming partway in.
 */
export function stepSpeech(steps, i, elapsed, ctx) {
  const s = steps[i];
  if (!s) return [];
  const out = [];
  const atStart = (text) => { if (elapsed < 0.5) out.push({ at: 0, text }); };
  if (s.kind === 'intro') {
    if (s.section === 'block') {
      const title = ctx.blockName(s.block) || 'Timed intervals';
      atStart(`${title}. ${s.rounds > 1 ? `${s.rounds} rounds. ` : ''}First up: ${spokenItem(ctx.item(s.ex))}.`);
    } else {
      const first = i === 0 || steps[i - 1].section !== s.section;
      const label = s.section === 'warmup' ? 'Warm-up' : 'Cool-down';
      atStart(first ? `${label}. First up: ${spokenItem(ctx.item(s.ex))}.` : `Next: ${spokenItem(ctx.item(s.ex))}.`);
    }
  } else if (s.kind === 'rest') {
    if (s.label === 'Switch sides') atStart('Switch sides.');
    else if (s.label === 'Round rest') atStart(`Round ${s.round} of ${s.rounds}. Next: ${spokenItem(ctx.item(s.ex))}.`);
    else if (s.section === 'block') atStart(`Next: ${spokenItem(ctx.item(s.ex))}.`);
  } else if (s.kind === 'work') {
    const next = steps[i + 1];
    if (next && next.kind === 'work' && next.ex !== s.ex) {
      const at = Math.max(0, s.duration - NEXT_WARNING) - elapsed;
      if (at >= 0) out.push({ at, text: `Next: ${spokenItem(ctx.item(next.ex))}.` });
    }
  }
  return out;
}
