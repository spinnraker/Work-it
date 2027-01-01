// Routines, the rotation editor and new routines.

import * as E from '../engine/index.js';
import { esc, minutes, plural, routines, today } from './helpers.js';
import { S } from './store.js';
import { moreBtn } from './views.js';

// ----- routines -----

export function routineSub(d) {
  const st = E.dayStats(d);
  const sec = E.estimateSeconds(E.buildPlan(d, { repSeconds: S.state.settings.repSeconds }));
  return st.exercises ? `${plural(st.exercises, 'exercise')} · ${plural(st.muscles, 'muscle')} · ≈ ${minutes(sec)}` : 'No exercises yet';
}

/** With the weekly schedule on: the next seven days, then the order lifts come in. */
function weekSections() {
  const t = today();
  const name = (id) => S.state.days[id].name;
  const days = E.upcoming(S.state, t).map((x) => `<li class="${x.date === t ? 'next' : ''}"><i>${esc(E.fromKey(x.date).toLocaleDateString(undefined, { weekday: 'short' }))}</i>${esc(x.id ? name(x.id) : E.KIND_NAME[x.kind])}${x.date === t ? `<em>${x.done ? '✓ Done' : 'Today'}</em>` : ''}</li>`).join('');
  const lifts = E.liftOrder(S.state).map((x, k) => `<li class="${x.next ? 'next' : ''}"><i>${k + 1}</i>${esc(name(x.id))}${x.next ? '<em>Up next</em>' : ''}</li>`).join('');
  return `<div class="section-label" style="margin-top:20px">Next 7 days</div>
    <ol class="rotation week-list">${days}</ol>
    <div class="form-actions" style="margin-top:14px"><button class="btn ghost block" data-action="week">Edit weekly schedule</button></div>
    <div class="section-label">Lifting order</div>
    <p class="hint">Each lifting day takes the next one. If you miss a day, it waits.</p>
    <ol class="rotation">${lifts}</ol>
    <div class="detail-actions"><button class="link" data-action="edit-rotation">Edit lifting order</button></div>`;
}

export function routinesSheet() {
  const list = routines();
  const rows = list.map((d, k) => {
    const on = d.id === S.state.current;
    return `<div class="routine-row ${on ? 'on' : ''}">
      <button class="routine-pick" data-action="pick-routine" data-id="${esc(d.id)}" aria-pressed="${on}">
        <i aria-hidden="true">${k + 1}</i>
        <span><b>${esc(d.name)}</b><small>${esc(routineSub(d))}</small></span>
      </button>
      ${moreBtn(`data-action="routine" data-id="${esc(d.id)}"`, `Edit ${d.name}`)}
    </div>`;
  }).join('');
  const rot = S.state.rotation.map((id, k) => {
    const nm = S.state.days[id] ? S.state.days[id].name : id;
    return `<li class="${k === S.state.rotationAt ? 'next' : ''}"><i>${k + 1}</i>${esc(nm)}${k === S.state.rotationAt ? '<em>Up next</em>' : ''}</li>`;
  }).join('');
  return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Routines</h1>
    ${S.state.week.on ? weekSections() : `<div class="section-label" style="margin-top:20px">Rotation</div>
    <p class="hint">After you finish a workout, the next one in this cycle comes up, then it repeats.</p>
    <ol class="rotation">${rot}</ol>
    <div class="form-actions" style="margin-top:14px"><button class="btn ghost block" data-action="edit-rotation">Edit rotation</button></div>`}
    <div class="section-label">Training level</div>
    <div class="rows"><button class="row-btn" data-action="level">${S.state.program ? E.LEVEL_NAME[S.state.program.level] : 'Beginner'} <span>${S.state.program ? 'On ›' : 'Off ›'}</span></button></div>
    ${S.state.week.on ? '' : `<div class="section-label">Weekly schedule</div>
    <div class="rows"><button class="row-btn" data-action="week">Lifting, swim and Mobility days <span>Off ›</span></button></div>`}
    <div class="section-label">All routines</div>
    <p class="hint">Tap one to do it now. ${S.state.week.on ? 'Your schedule is back tomorrow.' : 'The rotation picks up from there.'}</p>
    <div class="rows routines">${rows}</div>
    <div class="form-actions"><button class="btn block" data-action="new-routine">New routine</button></div>`;
}

export function routineSheet() {
  const d = S.state.days[S.sheet.id];
  if (!d) return '';
  const k = S.state.order.indexOf(d.id);
  const n = S.state.order.length;
  return `<div class="sheet-top"><button data-action="close">Cancel</button>
      <button class="done" data-action="save-routine" data-needs-name ${S.sheet.draft.name.trim() ? '' : 'disabled'}>Save</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">${esc(d.name)}</h1>
    <p class="lead">${esc(routineSub(d))}</p>
    <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(S.sheet.draft.name)}" maxlength="60" autocomplete="off"></label>
    <div class="field"><span>Place in list</span>${stepperLike(k, n)}</div>
    <div class="form-actions"><button class="btn ghost block" data-action="routine-copy">Duplicate</button></div>
    <div class="detail-actions">
      ${E.SEED_DAYS[d.id] ? '<button class="link" data-action="routine-reset">Reset to original</button>' : ''}
      <button class="link danger" data-action="routine-delete" ${n < 2 ? 'disabled' : ''}>Delete routine</button>
    </div>
    ${n < 2 ? '<p class="hint">You need at least one routine.</p>' : ''}`;
}

export function rotationSheet() {
  const r = S.state.rotation;
  const rows = r.map((id, k) => {
    const nm = S.state.days[id] ? S.state.days[id].name : id;
    const next = k === S.state.rotationAt;
    return `<div class="rot-row ${next ? 'next' : ''}">
      <button class="rot-pick" data-action="rot-next" data-i="${k}" aria-label="Make ${esc(nm)} up next">
        <i aria-hidden="true">${k + 1}</i><span><b>${esc(nm)}</b>${next ? '<small>Up next</small>' : ''}</span></button>
      <button class="rot-btn" data-action="rot-move" data-i="${k}" data-delta="-1" aria-label="Earlier" ${k === 0 ? 'disabled' : ''}>↑</button>
      <button class="rot-btn" data-action="rot-move" data-i="${k}" data-delta="1" aria-label="Later" ${k === r.length - 1 ? 'disabled' : ''}>↓</button>
      <button class="rot-btn" data-action="rot-remove" data-i="${k}" aria-label="Remove from rotation" ${r.length < 2 ? 'disabled' : ''}>×</button>
    </div>`;
  }).join('');
  return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Rotation</h1>
    <p class="lead">Finishing a workout moves to the next slot. A routine can be in here more than once. Tap a slot to make it up next.${S.state.week.on ? ' Your weekly schedule decides the days, so only the lifts in here are used.' : ''}</p>
    <div class="rows">${rows}</div>
    <div class="field"><span>Add to the end</span>
      <div class="chips">${routines().map((d) => `<button class="chip" data-action="rot-add" data-id="${esc(d.id)}">+ ${esc(d.name)}</button>`).join('')}</div></div>
    <div class="detail-actions"><button class="link" data-action="rot-reset">Reset to Upper, Lower, Conditioning, Mobility, alternating A and B</button></div>`;
}

export function stepperLike(k, n) {
  return `<div class="stepper">
    <button data-action="routine-move" data-delta="-1" aria-label="Earlier" ${k <= 0 ? 'disabled' : ''}>↑</button>
    <output>${k + 1} of ${n}</output>
    <button data-action="routine-move" data-delta="1" aria-label="Later" ${k >= n - 1 ? 'disabled' : ''}>↓</button>
  </div>`;
}

export function newRoutineSheet() {
  const x = S.sheet.draft;
  const chip = (v, label) => `<button class="chip" data-action="routine-from" data-value="${esc(v)}" aria-pressed="${x.from === v}">${esc(label)}</button>`;
  return `<div class="sheet-top"><button data-action="close">Cancel</button>
      <button class="done" data-action="create-routine" data-needs-name ${x.name.trim() ? '' : 'disabled'}>Create</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">New routine</h1>
    <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(x.name)}" placeholder="e.g. Full Body" maxlength="60" autocomplete="off"></label>
    <div class="field"><span>Start from</span>
      <div class="chips">${chip('', 'Blank')}${routines().map((d) => chip(d.id, `Copy of ${d.name}`)).join('')}</div>
      <p class="hint">${x.from ? 'Starts with the same warm-up, blocks and cool-down. Change anything after.' : 'Starts with one empty block. Add exercises from the library.'}</p></div>`;
}
