// Buttons for routines and the rotation: pick, create, copy, rename, reorder, delete.

import * as E from '../engine/index.js';
import { today } from './helpers.js';
import { closeSheet, openSheet, renderSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';

/** data-action → what it does. Each gets { el, ds: el.dataset, b, i }. */
export const routineActions = {
  switch() {
    openSheet({ type: 'routines' });
  },
  'pick-routine'({ ds }) {
    if (!S.state.days[ds.id]) return;
    S.state.current = ds.id;
    S.state.week.picked = today(); // on a swim day, this routine instead
    save();
    closeSheet();
    window.scrollTo(0, 0);
  },
  routine({ ds }) {
    const d = S.state.days[ds.id];
    if (d) openSheet({ type: 'routine', id: d.id, draft: { name: d.name } });
  },
  'new-routine'() {
    openSheet({ type: 'new-routine', draft: { name: '', from: '' } });
  },
  'routine-from'({ ds }) {
    S.sheet.draft.from = ds.value;
    renderSheet();
  },
  'edit-rotation'() {
    openSheet({ type: 'rotation' });
  },
  'rot-next'({ ds }) {
    const k = Number(ds.i);
    const id = S.state.rotation[k];
    if (!S.state.days[id]) return;
    S.state.rotationAt = k;
    S.state.current = id;
    save();
    renderSheet();
    toast(`Up next: ${S.state.days[id].name}`);
  },
  'rot-move'({ ds }) {
    const k = Number(ds.i);
    const j = k + Number(ds.delta);
    const r = S.state.rotation;
    if (j < 0 || j >= r.length) return;
    [r[k], r[j]] = [r[j], r[k]];
    if (S.state.rotationAt === k) S.state.rotationAt = j;
    else if (S.state.rotationAt === j) S.state.rotationAt = k;
    save();
    renderSheet();
  },
  'rot-remove'({ ds }) {
    const k = Number(ds.i);
    const r = S.state.rotation;
    if (r.length < 2) return;
    r.splice(k, 1);
    if (k < S.state.rotationAt) S.state.rotationAt--;
    S.state.rotationAt %= r.length;
    save();
    renderSheet();
  },
  'rot-add'({ ds }) {
    if (!S.state.days[ds.id]) return;
    S.state.rotation.push(ds.id);
    save();
    renderSheet();
    toast(`Added ${S.state.days[ds.id].name}`);
  },
  'rot-reset'() {
    if (!confirm('Reset the rotation to Upper, Lower, Conditioning, Mobility, Upper B, Lower B, Conditioning, Mobility?')) return;
    S.state.rotation = E.defaultRotation(S.state.days);
    S.state.rotationAt = Math.max(0, S.state.rotation.indexOf(S.state.current));
    save();
    renderSheet();
  },
  'create-routine'() {
    const from = S.sheet.draft.from ? S.state.days[S.sheet.draft.from] : null;
    const r = E.newRoutine(S.sheet.draft.name, from, S.state.days);
    S.state.days[r.id] = r;
    S.state.order.push(r.id);
    S.state.current = r.id;
    save();
    closeSheet();
    window.scrollTo(0, 0);
    toast(`${r.name} created · add it to your rotation under Routines`);
  },
  'save-routine'() {
    const d = S.state.days[S.sheet.id];
    const name = S.sheet.draft.name.trim().slice(0, 60);
    if (d && name) d.name = name;
    save();
    openSheet({ type: 'routines' });
  },
  'routine-copy'() {
    const d = S.state.days[S.sheet.id];
    const r = E.newRoutine(`${d.name} copy`, d, S.state.days);
    S.state.days[r.id] = r;
    S.state.order.splice(S.state.order.indexOf(d.id) + 1, 0, r.id);
    save();
    openSheet({ type: 'routine', id: r.id, draft: { name: r.name } });
    toast('Copied · rename it here');
  },
  'routine-move'({ ds }) {
    const k = S.state.order.indexOf(S.sheet.id);
    const j = k + Number(ds.delta);
    if (k === -1 || j < 0 || j >= S.state.order.length) return;
    [S.state.order[k], S.state.order[j]] = [S.state.order[j], S.state.order[k]];
    save();
    renderSheet();
  },
  'routine-reset'() {
    const d = S.state.days[S.sheet.id];
    if (!E.SEED_DAYS[d.id] || !confirm(`Reset ${d.name} to the original exercises? Your log is kept.`)) return;
    S.state.days[d.id] = JSON.parse(JSON.stringify(E.SEED_DAYS[d.id]));
    save();
    openSheet({ type: 'routines' });
    toast(`${S.state.days[d.id].name} reset`);
  },
  'routine-delete'() {
    const d = S.state.days[S.sheet.id];
    if (S.state.order.length < 2) return;
    if (!confirm(`Delete ${d.name}? Past workouts stay in your log.`)) return;
    delete S.state.days[d.id];
    S.state.order = S.state.order.filter((id) => id !== d.id);
    Object.assign(S.state, E.removeFromRotation(S.state.rotation, S.state.rotationAt, d.id));
    if (!S.state.rotation.length) { S.state.rotation = S.state.order.slice(); S.state.rotationAt = 0; }
    if (S.state.current === d.id) S.state.current = S.state.rotation[S.state.rotationAt] || S.state.order[0];
    save();
    openSheet({ type: 'routines' });
    toast(`${d.name} deleted`);
  },
};
