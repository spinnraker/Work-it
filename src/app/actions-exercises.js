// Buttons for exercises and blocks: edit, add from the library, swap, reorder, go heavier.

import * as E from '../engine/index.js';
import { Cues } from './audio.js';
import { sheetEl } from './base.js';
import { day, list, plural, shortDate, today } from './helpers.js';
import { destKind } from './sheet-exercise.js';
import { destTo, libPick, newDraft, openLibrary, saveItem } from './sheet-library.js';
import { closeSheet, openSheet, renderSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';
import { arrowFor, render, suggestionFor } from './views.js';

export function openItem(sec, b, i) {
  const it = list(sec, b)[i];
  if (!it) return;
  openSheet({ type: 'item', mode: 'edit', sec, b, i, draft: JSON.parse(JSON.stringify(it)) });
}

export function openAdd(dest) {
  const { sec, b } = destTo(dest);
  openSheet({ type: 'item', mode: 'add', dest, sec, b, i: -1, draft: newDraft(dest) });
}

export function stepDraft(field, delta) {
  if (S.sheet.type === 'settings') {
    const s = S.state.settings;
    if (field === 'repSeconds') s.repSeconds = Math.min(6, Math.max(2, s.repSeconds + delta));
    save();
    renderSheet();
    return;
  }
  const x = S.sheet.draft;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  if (S.sheet.type === 'review') { // field: rounds:<exercise id>
    const id = field.slice('rounds:'.length);
    x.rounds[id] = clamp((x.rounds[id] || 0) + delta, 0, 999);
    const y = sheetEl.scrollTop;
    renderSheet();
    sheetEl.scrollTop = y;
    return;
  }
  switch (field) {
    case 'seconds': x.seconds = x.kind === 'interval' ? E.stepSeconds(x.seconds, delta) : clamp(x.seconds + delta * 5, 5, 120); break;
    case 'weight': {
      const w = E.nextWeight(x.weight || 0, delta > 0 ? 'up' : 'down', E.weightsFor(x, S.state.settings));
      x.weight = E.cleanWeight(clamp(w || 0, 0, 200));
      break;
    }
    case 'sets': x.sets = clamp(x.sets + delta, 1, 5); break;
    case 'reps': x.reps = clamp(x.reps + delta, 2, 30); break;
    case 'rounds': x.rounds = clamp(x.rounds + delta, 1, 8); break;
    case 'rest': x.rest = clamp(x.rest + delta * 5, 0, 60); break;
    case 'roundRest': x.roundRest = clamp(x.roundRest + delta * 15, 0, 180); break;
    case 'allSeconds': x.allSeconds = E.stepSeconds(x.allSeconds, delta); x.allTouched = true; break;
  }
  renderSheet();
}

export function setSeg(field, value) {
  if (S.sheet.type === 'week') {
    if (!E.WEEK_KINDS.includes(value)) return;
    S.state.week.days[Number(field.slice(5))] = value;
    E.syncWeek(S.state, today(), true);
    save();
    const y = sheetEl.scrollTop;
    renderSheet();
    sheetEl.scrollTop = y;
    return;
  }
  if (S.sheet.type === 'settings') {
    const s = S.state.settings;
    if (field === 'tones') s.tones = value === 'on';
    if (field === 'audioMode') s.audioMode = value === 'silent' ? 'silent' : 'mix';
    if (field === 'voice') s.voice = value === 'on';
    if (field === 'voiceRate') s.voiceRate = Number(value) || 1;
    if (field === 'voice' || field === 'voiceRate') {
      save();
      renderSheet();
      if (s.voice) { Cues.unlock(s); Cues.say('Next: Dumbbell bench press.'); }
      return;
    }
    save();
    renderSheet();
    if (s.tones && (field === 'tones' || field === 'audioMode')) {
      Cues.unlock(s);
      Cues.go();
      setTimeout(() => { if (!S.R) Cues.release(); }, 1500);
    }
    return;
  }
  if (S.sheet.type === 'review') {
    const s = S.state.sessions.find((x) => x.id === S.sheet.id);
    const rated = E.ratedResults(s, S.state.days[s.dayId]);
    const r = rated[Number(field.slice(5))];
    if (r) S.sheet.draft.ratings[r.id] = S.sheet.draft.ratings[r.id] === value ? '' : value;
    const y = sheetEl.scrollTop;
    renderSheet();
    sheetEl.scrollTop = y;
    return;
  }
  const x = S.sheet.draft;
  if (field === 'kind') {
    x.kind = value;
    if (value === 'static' && x.seconds > 120) x.seconds = 30;
  }
  if (field === 'sides') x.sides = value;
  renderSheet();
}

/** data-action → what it does. Each gets { el, ds: el.dataset, b, i }. */
export const exerciseActions = {
  item({ ds, b, i }) {
    openItem(ds.sec, b, i);
  },
  trend({ ds, b, i }) {
    const it = list(ds.sec, b)[i];
    const dir = it && arrowFor(it, ds.sec);
    if (!dir) return;
    const p = E.progress(it, dir, S.state.settings);
    it.weight = p.weight;
    it.seconds = p.seconds;
    it.trend = null;
    it.holdUntil = null;
    save();
    render();
    toast(`${it.name}: ${it.weight ? E.lb(it.weight) : E.clock(it.seconds)}`);
  },
  add() {
    // Default to the first block that isn't a Mobility Flow block.
    const k = day().blocks.findIndex((bl) => !/^flow-/.test(bl.id));
    const dest = k >= 0 ? `b${k}` : 'new';
    openLibrary('add', { ...destTo(dest), dest });
  },
  'add-to'({ ds }) {
    openLibrary('add', { ...destTo(ds.value), dest: ds.value });
  },
  'make-own'() {
    openAdd(S.sheet.dest);
  },
  swap() {
    openLibrary('swap', { sec: S.sheet.sec, b: S.sheet.b, i: S.sheet.i });
  },
  'lib-dest'({ ds }) {
    const to = destTo(ds.value);
    const kind = destKind(ds.value);
    Object.assign(S.sheet, { dest: ds.value, sec: to.sec, b: to.b });
    if (kind !== S.sheet.kind) Object.assign(S.sheet, { kind, eq: '', muscle: '' });
    const y = sheetEl.scrollTop;
    renderSheet();
    sheetEl.scrollTop = y;
  },
  // Same as lib-muscle.
  'lib-eq'(ctx) { exerciseActions["lib-muscle"](ctx); },
  'lib-muscle'({ ds }) {
    S.sheet[ds.action === 'lib-eq' ? 'eq' : 'muscle'] = ds.value;
    const y = sheetEl.scrollTop;
    const sx = (sheetEl.querySelector('.chips.scroll') || {}).scrollLeft || 0;
    renderSheet();
    sheetEl.scrollTop = y;
    const sc = sheetEl.querySelector('.chips.scroll');
    if (sc) sc.scrollLeft = sx;
  },
  'lib-pick'({ ds }) {
    libPick(ds.value);
  },
  block({ b }) {
    const bl = day().blocks[b];
    const secs = bl.items.map((x) => x.seconds);
    openSheet({ type: 'block', b, draft: { name: bl.name || '', rounds: bl.rounds, rest: bl.rest, roundRest: bl.roundRest, allSeconds: secs[0] || 45, allTouched: false } });
  },
  section({ ds }) {
    openSheet({ type: 'section', sec: ds.sec });
  },
  step({ ds }) {
    stepDraft(ds.field, Number(ds.delta));
  },
  seg({ ds }) {
    setSeg(ds.field, ds.value);
  },
  muscle({ ds }) {
    const m = S.sheet.draft.muscles;
    const k = m.indexOf(ds.value);
    if (k === -1) m.push(ds.value); else m.splice(k, 1);
    renderSheet();
  },
  dest({ ds }) {
    const was = destKind(S.sheet.dest);
    S.sheet.dest = ds.value;
    const to = destTo(ds.value);
    S.sheet.sec = to.sec;
    S.sheet.b = to.b;
    if (destKind(ds.value) !== was) S.sheet.draft = newDraft(ds.value);
    renderSheet();
  },
  'sugg-up'() {
    const it = list(S.sheet.sec, S.sheet.b)[S.sheet.i];
    const sg = it && suggestionFor(it, S.sheet.sec);
    if (!sg) return;
    it.weight = sg.to;
    it.trend = null;
    it.holdUntil = null;
    save();
    closeSheet();
    toast(`${it.name}: ${E.lb(it.weight)}`);
  },
  'sugg-hold'() {
    const it = list(S.sheet.sec, S.sheet.b)[S.sheet.i];
    if (!it) return;
    it.holdUntil = E.addDays(today(), E.PROGRESS_DAYS);
    save();
    closeSheet();
    toast(`OK · asking again ${shortDate(it.holdUntil)}`);
  },
  'save-item'() {
    saveItem();
  },
  move({ ds }) {
    const arr = list(S.sheet.sec, S.sheet.b);
    const j = S.sheet.i + Number(ds.delta);
    if (j < 0 || j >= arr.length) return;
    [arr[S.sheet.i], arr[j]] = [arr[j], arr[S.sheet.i]];
    save();
    closeSheet();
  },
  remove() {
    const arr = list(S.sheet.sec, S.sheet.b);
    const it = arr[S.sheet.i];
    if (!confirm(`Remove ${it.name} from ${day().name}?`)) return;
    arr.splice(S.sheet.i, 1);
    save();
    closeSheet();
    toast(`Removed ${it.name}`);
  },
  'save-block'() {
    const bl = day().blocks[S.sheet.b];
    const x = S.sheet.draft;
    bl.name = x.name.trim().slice(0, 40);
    bl.rounds = x.rounds;
    bl.rest = x.rest;
    bl.roundRest = x.roundRest;
    if (x.allTouched) bl.items.forEach((it) => { it.seconds = x.allSeconds; });
    save();
    closeSheet();
  },
  'block-move'({ ds }) {
    const arr = day().blocks;
    const j = S.sheet.b + Number(ds.delta);
    if (j < 0 || j >= arr.length) return;
    [arr[S.sheet.b], arr[j]] = [arr[j], arr[S.sheet.b]];
    save();
    closeSheet();
  },
  'block-remove'() {
    const bl = day().blocks[S.sheet.b];
    const msg = bl.items.length ? `Delete block ${S.sheet.b + 1} and its ${plural(bl.items.length, 'exercise')}?` : `Delete block ${S.sheet.b + 1}?`;
    if (!confirm(msg)) return;
    day().blocks.splice(S.sheet.b, 1);
    save();
    closeSheet();
  },
};
