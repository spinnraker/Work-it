// The exercise library: browse, add and swap.

import * as E from '../engine/index.js';
import { SEC_NAME, sheetEl } from './base.js';
import { day, esc, list, plural, uid } from './helpers.js';
import { swapInRun } from './runner.js';
import { destKind, destinations } from './sheet-exercise.js';
import { closeSheet, openSheet, renderSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';

// ----- library -----

export const LIB = E.library();

/** The exercise being swapped: in the routine, or (run) in the workout that's running. */
function swapTarget(s) {
  return s.run ? S.R.flat[s.ex].item : list(s.sec, s.b)[s.i];
}

export function openLibrary(mode, opts) {
  const s = { type: 'library', mode, eq: '', muscle: '', q: '', ...opts };
  if (mode === 'swap') {
    const it = swapTarget(s);
    if (s.run && / · Bodyweight$/.test(S.state.active.snapshot.name)) s.eq = 'bodyweight';
    s.muscle = it.muscles[0] || '';
    s.kind = it.kind === 'interval' ? 'interval' : 'stretch';
  } else {
    s.kind = destKind(s.dest);
  }
  openSheet(s);
  const on = sheetEl.querySelector('.chips.scroll [aria-pressed="true"]');
  if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.offsetLeft - 20;
}

export function libMatches() {
  const target = S.sheet.mode === 'swap' ? swapTarget(S.sheet) : null;
  const prefer = target ? target.muscles : E.dayStats(day()).muscleIds;
  return E.filterLibrary(LIB, { kind: S.sheet.kind, equipment: S.sheet.eq, muscle: S.sheet.muscle, q: S.sheet.q, prefer });
}

export function libRows() {
  const found = libMatches();
  const here = S.sheet.mode === 'add' ? new Set(list(S.sheet.sec, S.sheet.b).map((x) => x.name)) : new Set();
  const target = S.sheet.mode === 'swap' ? swapTarget(S.sheet) : null;
  const rows = found.map((x) => {
    const added = here.has(x.name) || (target && target.name === x.name);
    const sub = [E.EQUIPMENT[x.equipment], x.muscles.map((m) => E.MUSCLES[m].name).join(', '),
      x.kind === 'interval' ? (x.weight ? E.lb(x.weight) : '') : E.describe(x, x.sets).replace(/^\w+ stretch · /, '')]
      .filter(Boolean).join(' · ');
    return `<button class="lib-row" data-action="lib-pick" data-value="${esc(x.name)}" ${added ? 'disabled' : ''}>
        <span><b>${esc(x.name)}</b><small>${esc(sub)}</small></span>
        <i aria-hidden="true">${added ? (target ? 'Current' : 'Added') : S.sheet.mode === 'swap' ? 'Swap' : '+'}</i>
      </button>`;
  }).join('');
  return `<p class="lib-count">${plural(found.length, 'exercise')}</p>${rows || '<p class="empty-note">Nothing matches. Try another filter.</p>'}`;
}

export function librarySheet() {
  const swap = S.sheet.mode === 'swap';
  const target = swap ? swapTarget(S.sheet) : null;
  const chip = (action, value, label, on) => `<button class="chip" data-action="${action}" data-value="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
  const eqs = S.sheet.kind === 'interval' ? [['', 'All'], ['trx', 'TRX'], ['dumbbell', 'Dumbbell'], ['kettlebell', 'Kettlebell'], ['rower', 'Rower'], ['bodyweight', 'Bodyweight']] : [];
  const muscles = E.MUSCLE_IDS.filter((m) => LIB.some((x) => x.muscles.includes(m) && (S.sheet.kind === 'stretch') === (x.equipment === 'stretch')));
  return `<div class="sheet-top">${swap ? '<button data-action="close">Cancel</button><span></span>' : '<span></span><button class="done" data-action="close">Done</button>'}</div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">${swap ? `Swap ${esc(target.name)}` : 'Exercise library'}</h1>
    <p class="lead">${S.sheet.run ? 'Just for this workout: your routine stays as it is. The interval length stays the same.' : swap ? 'Pick one to take its place. It keeps the same spot and interval length.' : 'Tap to add. Add as many as you like.'}</p>
    ${swap ? '' : `<div class="field"><span>Add to</span><div class="chips">${destinations().map(([v, l]) => chip('lib-dest', v, l, S.sheet.dest === v)).join('')}</div></div>`}
    <label class="field lib-search"><span class="sr-only">Search</span>
      <input type="search" data-lib="q" value="${esc(S.sheet.q)}" placeholder="Search" autocomplete="off" enterkeyhint="search"></label>
    ${eqs.length ? `<div class="chips">${eqs.map(([v, l]) => chip('lib-eq', v, l, S.sheet.eq === v)).join('')}</div>` : ''}
    <div class="chips scroll">${chip('lib-muscle', '', 'All muscles', !S.sheet.muscle)}${muscles.map((m) => chip('lib-muscle', m, E.MUSCLES[m].name, S.sheet.muscle === m)).join('')}</div>
    <div id="lib-list" class="lib-list">${libRows()}</div>
    ${swap ? '' : '<div class="form-actions"><button class="btn ghost block" data-action="make-own">Make your own</button></div>'}`;
}

export function refreshLibList() {
  const el = document.getElementById('lib-list');
  if (el) el.innerHTML = libRows();
}

export function libPick(name) {
  const entry = LIB.find((x) => x.name === name);
  if (!entry) return;
  const last = E.lastWeight(S.state.sessions, name);
  if (S.sheet.run) {
    const it = E.fromLibrary(entry, { kind: 'interval', seconds: swapTarget(S.sheet).seconds, last });
    it.weight = E.snapWeight(it.weight, E.weightsFor(it, S.state.settings));
    swapInRun(S.sheet.ex, it);
    closeSheet();
    return;
  }
  if (S.sheet.mode === 'swap') {
    const arr = list(S.sheet.sec, S.sheet.b);
    const old = arr[S.sheet.i];
    arr[S.sheet.i] = E.fromLibrary(entry, { kind: S.sheet.kind, seconds: old.kind === 'interval' ? old.seconds : 0, last });
    save();
    closeSheet();
    toast(`Swapped in ${entry.name}`);
    return;
  }
  const d = day();
  if (S.sheet.dest === 'new') {
    d.blocks.push({ id: `b-${uid()}`, rounds: 3, rest: E.BLOCK_REST, roundRest: 30, items: [] });
    S.sheet.dest = `b${d.blocks.length - 1}`; // more picks go to the same new block
    const to = destTo(S.sheet.dest);
    S.sheet.sec = to.sec;
    S.sheet.b = to.b;
  }
  const arr = list(S.sheet.sec, S.sheet.b);
  const seconds = S.sheet.kind === 'interval' && arr.length ? arr[0].seconds : 0;
  arr.push(E.fromLibrary(entry, { kind: S.sheet.kind, seconds, last }));
  save();
  const y = sheetEl.scrollTop;
  renderSheet();
  sheetEl.scrollTop = y;
  const where = S.sheet.sec === 'block' ? (day().blocks[S.sheet.b].name || `Block ${S.sheet.b + 1}`) : SEC_NAME[S.sheet.sec];
  toast(`Added ${entry.name} to ${where}`);
}

export function newDraft(dest) {
  const interval = destKind(dest) === 'interval';
  return {
    id: '', name: '', muscles: [], kind: interval ? 'interval' : 'static',
    sets: interval ? 2 : 1, seconds: interval ? 45 : 30, reps: 8, weight: null, sides: 'none', cue: '', trend: null,
  };
}

export function destTo(dest) {
  if (dest === 'warmup' || dest === 'cooldown') return { sec: dest, b: -1 };
  if (dest === 'new') return { sec: 'block', b: day().blocks.length };
  return { sec: 'block', b: Number(dest.slice(1)) };
}

export function saveItem() {
  const x = S.sheet.draft;
  const it = E.cleanItem({ ...x, id: x.id || `x-${uid()}` }, x.kind);
  if (!it) return;
  const d = day();
  if (S.sheet.mode === 'add') {
    if (S.sheet.dest === 'new') d.blocks.push({ id: `b-${uid()}`, rounds: 3, rest: E.BLOCK_REST, roundRest: 30, items: [] });
    const { sec, b } = destTo(S.sheet.dest);
    if (sec === 'block') it.kind = 'interval';
    else if (it.kind === 'interval') it.kind = 'static';
    list(sec, b).push(it);
    toast(`Added ${it.name}`);
  } else {
    list(S.sheet.sec, S.sheet.b)[S.sheet.i] = it;
  }
  save();
  closeSheet();
}
