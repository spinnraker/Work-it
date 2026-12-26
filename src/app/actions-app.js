// Buttons for the rest of the app: tabs, starting a workout, settings, the review and the log, backups.

import * as E from '../engine/index.js';
import { Cues } from './audio.js';
import { backupLater, exportBackup } from './backup.js';
import { importData } from './files.js';
import { cardioLabel, day, shortDate, today, uid } from './helpers.js';
import { beginSession } from './runner.js';
import { saveReview } from './sheet-workout.js';
import { closeSheet, openSheet, renderSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';
import { applyUpdate, checkForUpdate } from './updates.js';
import { render } from './views.js';

/** data-action → what it does. Each gets { el, ds: el.dataset, b, i }. */
export const appActions = {
  view({ ds }) {
    S.view = ds.view;
    render();
    window.scrollTo(0, 0);
  },
  start() {
    beginSession();
  },
  mode({ ds }) {
    S.state.settings.mode = E.MODES.includes(ds.value) ? ds.value : 'standard';
    save();
    render();
  },
  gear({ ds }) {
    const s = S.state.settings;
    const kind = ds.kind === 'kettlebells' ? 'kettlebells' : 'dumbbells';
    const w = Number(ds.value);
    s[kind] = E.cleanWeights(s[kind].includes(w) ? s[kind].filter((x) => x !== w) : [...s[kind], w], []);
    save();
    renderSheet();
  },
  wstep({ ds }) {
    const it = day().blocks.flatMap((b) => b.items).find((x) => x.id === ds.id);
    if (!it || !it.weight) return;
    const w = E.nextWeight(it.weight, ds.dir === 'up' ? 'up' : 'down', E.weightsFor(it, S.state.settings));
    if (!w || w === it.weight) return;
    it.weight = w;
    it.trend = null;
    it.holdUntil = null;
    save();
    render();
  },
  bodyweight({ ds }) {
    S.state.settings.bodyweight = ds.value === 'on';
    save();
    render();
  },
  settings() {
    openSheet({ type: 'settings' });
  },
  close() {
    if (S.sheet && S.sheet.back) openSheet(S.sheet.back);
    else if (S.sheet && S.sheet.type === 'review' && !S.sheet.fresh) openSheet({ type: 'session', id: S.sheet.id });
    else if (S.sheet && (S.sheet.type === 'routine' || S.sheet.type === 'new-routine' || S.sheet.type === 'rotation')) openSheet({ type: 'routines' });
    else {
      // Skipping the review still counts the workout toward moving up a level.
      const up = !!S.sheet && S.sheet.type === 'review' && E.checkLevel(S.state, today());
      if (up) save();
      closeSheet();
      if (up) toast('You’ve moved up to Building');
    }
  },
  'save-review'() {
    saveReview();
  },
  review() {
    const s = S.state.sessions.find((x) => x.id === S.sheet.id);
    const ratings = {};
    const rounds = {};
    s.results.forEach((r) => { if (r.rating) ratings[r.id] = r.rating; if (r.rounds != null) rounds[r.id] = r.rounds; });
    openSheet({ type: 'review', id: s.id, draft: { ratings, rounds, note: s.note }, fresh: false });
  },
  'add-cardio'() {
    openSheet({ type: 'cardio', draft: { kind: 'walk', minutes: 30, when: 'today' } });
  },
  'cardio-kind'({ ds }) {
    S.sheet.draft.kind = ds.value;
    renderSheet();
  },
  'save-cardio'() {
    const x = S.sheet.draft;
    const date = x.when === 'yesterday' ? E.addDays(today(), -1) : today();
    if (!S.state.cardio) S.state.cardio = [];
    S.state.cardio.push({ id: `c-${uid()}`, date, minutes: x.minutes, kind: x.kind });
    save();
    closeSheet();
    toast(`Added ${x.minutes} min · ${cardioLabel(x.kind)}`);
  },
  'cardio-entry'({ ds }) {
    const c = (S.state.cardio || []).find((y) => y.id === ds.id);
    if (!c || !confirm(`Delete ${c.minutes} min ${cardioLabel(c.kind).toLowerCase()} on ${shortDate(c.date)}?`)) return;
    S.state.cardio = S.state.cardio.filter((y) => y.id !== c.id);
    save();
    render();
  },
  'body-fat'() {
    openSheet({ type: 'body-fat', draft: { value: '', date: today() } });
  },
  'body-fat-save'() {
    const { value, date } = S.sheet.draft;
    const v = E.parseFat(value);
    if (v == null) { toast(`Enter a percentage from ${E.FAT_MIN} to ${E.FAT_MAX}`); return; }
    if (!E.isKey(date) || date > today()) { toast('Pick today or an earlier date'); return; }
    const old = S.state.bodyFat.find((x) => x.date === date);
    if (old && old.value !== v && !confirm(`Replace ${old.value}% on ${shortDate(date)} with ${v}%?`)) return;
    S.state.bodyFat = E.addFat(S.state.bodyFat, date, v);
    save();
    closeSheet();
    toast(`Saved ${v}% · ${shortDate(date)}`);
  },
  'body-fat-delete'({ ds }) {
    const r = S.state.bodyFat.find((x) => x.date === ds.date);
    if (!r || !confirm(`Delete ${r.value}% on ${shortDate(r.date)}?`)) return;
    S.state.bodyFat = S.state.bodyFat.filter((x) => x !== r);
    save();
    renderSheet();
  },
  session({ ds }) {
    openSheet({ type: 'session', id: ds.id });
  },
  'delete-session'() {
    if (!confirm('Delete this workout from your log?')) return;
    S.state.sessions = S.state.sessions.filter((x) => x.id !== S.sheet.id);
    save();
    closeSheet();
  },
  month({ ds }) {
    const [y, m] = S.calMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + Number(ds.delta), 1);
    S.calMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    render();
  },
  'pick-voice'({ ds }) {
    S.state.settings.voiceName = ds.value;
    save();
    renderSheet();
    Cues.unlock(S.state.settings);
    Cues.say('Next: Mobility flow. First up: body waves.');
  },
  'test-voice'() {
    Cues.unlock(S.state.settings);
    Cues.say('Next: Dumbbell bench press.');
  },
  'test-sound'() {
    Cues.unlock(S.state.settings);
    if (!S.state.settings.tones) { toast('Sounds are off'); return; }
    Cues.test();
    setTimeout(() => { if (!S.R) Cues.release(); }, 3000);
  },
  export() {
    exportBackup();
  },
  'backup-later'() {
    backupLater();
  },
  info() {
    S.info = !S.info;
    render();
  },
  progress({ ds }) {
    openSheet({ type: 'progress', name: ds.name, back: S.sheet });
  },
  'progress-list'() {
    openSheet({ type: 'progress-list' });
  },
  'check-update'() {
    checkForUpdate();
  },
  'apply-update'() {
    applyUpdate();
  },
  import() {
    importData();
  },
};
