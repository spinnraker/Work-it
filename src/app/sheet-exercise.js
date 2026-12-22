// The exercise sheet: edit one, or make your own.

import * as E from '../engine/index.js';
import { day, esc, list, shortDate } from './helpers.js';
import { progressText } from './sheet-progress.js';
import { seg, stepper } from './sheets.js';
import { S } from './store.js';
import { suggestionFor } from './views.js';

// ----- exercise (edit / add) -----

export function destinations() {
  const d = day();
  const out = [['warmup', 'Warm-up']];
  d.blocks.forEach((b, i) => out.push([`b${i}`, b.name || `Block ${i + 1}`]));
  out.push(['new', 'New block'], ['cooldown', 'Cool-down']);
  return out;
}

export function destKind(dest) { return dest === 'warmup' || dest === 'cooldown' ? 'stretch' : 'interval'; }

export function itemSheet() {
  const { draft: x, mode } = S.sheet;
  const isAdd = mode === 'add';
  const interval = x.kind === 'interval';
  const picker = isAdd ? `<div class="field"><span>Add to</span>
      <div class="chips">${destinations().map(([v, l]) => `<button class="chip" data-action="dest" data-value="${v}" aria-pressed="${S.sheet.dest === v}">${esc(l)}</button>`).join('')}</div></div>` : '';
  const last = !isAdd && interval ? E.lastWeight(S.state.sessions, x.name) : null;
  const live = !isAdd ? list(S.sheet.sec, S.sheet.b)[S.sheet.i] : null;
  const sg = live ? suggestionFor(live, S.sheet.sec) : null;
  const nudge = sg ? `<div class="nudge-box">
      <b>${sg.weeks} weeks at ${esc(E.lb(live.weight))}</b>
      <p>${sg.workouts} workouts at this weight since ${esc(shortDate(sg.since))}. Ready for ${esc(E.lb(sg.to))}?</p>
      <div class="nudge-actions"><button class="btn small" data-action="sugg-up">Go up to ${esc(E.lb(sg.to))}</button>
        <button class="btn small ghost" data-action="sugg-hold">Not yet</button></div>
    </div>` : '';
  const prog = live && S.sheet.sec === 'block' ? E.exerciseProgress(S.state.sessions, live.name) : null;
  const weightFmt = (w) => (w ? E.lb(w) : 'Bodyweight');
  const fields = interval
    ? `<div class="field"><span>Interval</span>${stepper('seconds', x.seconds, 'time', 15, 3600, (v) => (S.sheet.sec === 'block' && (day().blocks[S.sheet.b] || {}).rounds === 1 ? E.clock(v) : `${E.clock(v)} each`))}</div>
       <div class="field"><span>Weight</span>${stepper('weight', x.weight || 0, 'weight', 0, 200, weightFmt)}
       ${last && last.weight !== x.weight ? `<p class="hint" style="text-align:center">Last time: ${esc(last.weight ? E.lb(last.weight) : 'bodyweight')} on ${esc(shortDate(last.date))}</p>` : ''}</div>`
    : `<div class="field"><span>Type</span>${seg('kind', x.kind, [['static', 'Static hold'], ['dynamic', 'Dynamic reps']])}</div>
       <div class="field"><span>Sets</span>${stepper('sets', x.sets, 'sets', 1, 5)}</div>
       ${x.kind === 'dynamic'
        ? `<div class="field"><span>Reps</span>${stepper('reps', x.reps, 'reps', 2, 30)}</div>`
        : `<div class="field"><span>Hold</span>${stepper('seconds', x.seconds, 'hold', 5, 120, E.clock)}</div>`}
       <div class="field"><span>Sides</span>${seg('sides', x.sides, [['none', 'Both together'], ['each', 'Each side']])}</div>`;
  const n = list(S.sheet.sec, S.sheet.b).length;
  const actions = isAdd ? '' : `<div class="form-actions"><button class="btn ghost block" data-action="swap">Swap for another exercise</button></div>
    <div class="detail-actions">
      <button class="link" data-action="move" data-delta="-1" ${S.sheet.i === 0 ? 'disabled' : ''}>Move up</button>
      <button class="link" data-action="move" data-delta="1" ${S.sheet.i >= n - 1 ? 'disabled' : ''}>Move down</button>
      <button class="link danger" data-action="remove">Remove</button>
    </div>`;
  return `<div class="sheet-top"><button data-action="close">Cancel</button>
      <button class="done" data-action="save-item" ${x.name.trim() ? '' : 'disabled'}>${isAdd ? 'Add' : 'Save'}</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">${isAdd ? 'Your own exercise' : esc(x.name || 'Exercise')}</h1>
    ${prog ? `<button class="link" data-action="progress" data-name="${esc(live.name)}">Progress · ${esc(progressText(prog))} ›</button>` : ''}
    ${nudge}
    ${picker}
    <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(x.name)}" placeholder="e.g. Push Up" maxlength="80" autocomplete="off"></label>
    <div class="field"><span>Muscles</span>
      <div class="chips">${E.MUSCLE_IDS.map((m) => `<button class="chip" data-action="muscle" data-value="${m}" aria-pressed="${x.muscles.includes(m)}">${esc(E.MUSCLES[m].name)}</button>`).join('')}</div></div>
    ${fields}
    <label class="field"><span>Cue</span><textarea data-field="cue" rows="2" placeholder="One line of form cues, shown during the workout">${esc(x.cue)}</textarea></label>
    ${actions}`;
}
