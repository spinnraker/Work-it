// Weekly schedule: the sheet, the swim-day screen, and its line on the Workout tab.

import * as E from '../engine/index.js';
import { ICON } from './base.js';
import { esc, longDate, minutes, today } from './helpers.js';
import { seg } from './sheets.js';
import { S } from './store.js';

const KINDS = E.WEEK_KINDS.map((k) => [k, E.KIND_NAME[k]]);
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function weekSheet() {
  const w = S.state.week;
  return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Weekly schedule</h1>
    <p class="lead">${w.on ? 'On. The app opens on the right thing each day.' : 'Pick what each day is for, then turn it on.'}</p>
    ${WEEKDAYS.map((d, i) => `<div class="field week-day"><span>${d}</span>${seg(`week-${i}`, w.days[i], KINDS)}</div>`).join('')}
    <p class="hint">Lifting days take the next lift in your rotation, so a missed day never skips one. Swim days need one tap on Done. You can still pick any routine on any day.</p>
    ${w.on
    ? '<div class="detail-actions"><button class="link danger" data-action="week-off">Turn off weekly schedule</button></div>'
    : '<div class="form-actions"><button class="btn block" data-action="week-on">Turn on</button></div>'}`;
}

/** "Lifting day · tomorrow: Swim" */
export function weekLine() {
  const t = today();
  const p = E.planFor(S.state, t);
  if (!p) return '';
  const next = E.KIND_NAME[E.planFor(S.state, E.addDays(t, 1)).kind];
  const missed = E.missedSwim(S.state, t);
  return `<p class="rot-line">${p.done ? '✓ Done for today' : `${p.kind === 'lift' ? 'Lifting' : E.KIND_NAME[p.kind]} day`} · tomorrow: ${next}</p>
    ${missed ? '<p class="rot-line"><button class="level-line" data-action="swim-yesterday">Swam yesterday? Mark it done ›</button></p>' : ''}`;
}

export function swimView(t, extra) {
  const { done } = E.planFor(S.state, t);
  const row = E.rowInstead(S.state);
  const mins = (d) => minutes(E.estimateSeconds(E.buildPlan(d, { repSeconds: S.state.settings.repSeconds })));
  // Hard rowing waits until after Beginner.
  const hard = !(S.state.program && S.state.program.level === 'beginner') && S.state.days.intervals;
  const btn = (id, name, d) => `<button class="row-btn" data-action="row-instead" data-id="${id}"><b>${name}</b><span>≈ ${mins(d)} ›</span></button>`;
  const busy = S.state.active && S.state.active.date === t;
  return `<div class="day-top">
    <div class="date">${esc(longDate(t))}</div>
    <div class="day-head"><h1>Swim</h1><button class="pill" data-action="switch">${ICON.swap}Routines</button></div>
    <p class="day-sub"><span>30 minutes at most</span></p>
    ${weekLine()}${extra}</div>
    <div class="day-list">
    <section class="sec"><div class="sec-head"><h2>In the pool</h2></div>
      <ul class="level-list"><li>Start with 15–20 minutes and build up to 30 over a few weeks</li>
      <li>Swim 1–2 lengths, rest 20–30 seconds, repeat</li>
      <li>Sore shoulders? Use a kickboard, or skip this one</li></ul></section>
    ${done || busy || !(row || hard) ? '' : `<section class="sec"><div class="sec-head"><h2>Row instead</h2></div>
      <div class="rows">${row ? btn('zone2', 'Easy row', row) : ''}${hard ? btn('intervals', 'Row Intervals (hard)', E.expressDay(S.state.days.intervals)) : ''}</div></section>`}
    </div>`;
}

/** The bottom button on a swim day. */
export function swimDock(t) {
  return S.state.swims.includes(t)
    ? '<button class="btn ghost big block" data-action="swim-undo">Undo</button><div class="dock-sub">✓ Swim done</div>'
    : `<button class="btn big block" data-action="swim-done">Done</button><div class="dock-sub">${E.planFor(S.state, t).done ? '✓ You rowed instead' : 'Tap after your swim'}</div>`;
}
