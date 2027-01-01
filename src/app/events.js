// Page-wide listeners: taps, typing, keys, and the app going to the background.

import { handle } from './actions.js';
import { hasSpeech, lockScreen } from './audio.js';
import { sheetEl } from './base.js';
import { today } from './helpers.js';
import { pause, resume } from './runner.js';
import { refreshLibList } from './sheet-library.js';
import { closeSheet, openSheet, renderSheet } from './sheets.js';
import { S, save } from './store.js';
import * as E from '../engine/index.js';
import { render } from './views.js';

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  handle(el);
});

sheetEl.addEventListener('input', (ev) => {
  const el = ev.target;
  if (S.sheet && S.sheet.type === 'library' && el.dataset.lib === 'q') {
    S.sheet.q = el.value;
    refreshLibList();
    return;
  }
  if (!S.sheet || !S.sheet.draft || !el.dataset.field) return;
  S.sheet.draft[el.dataset.field] = el.value;
  const done = sheetEl.querySelector('[data-action="save-item"], [data-needs-name]');
  if (done && el.dataset.field === 'name') done.disabled = !el.value.trim();
});

document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  if (S.sheet) {
    if (S.sheet.back) openSheet(S.sheet.back);
    else if (S.sheet.type === 'review' && !S.sheet.fresh) openSheet({ type: 'session', id: S.sheet.id });
    else closeSheet();
  } else if (S.R) {
    if (S.R.pausedAt == null) pause(); else resume();
  }
});

// Pause when the app goes to the background: timers don't run there.
export function checkDay() {
  const t = today();
  if (t !== S.lastToday) {
    S.lastToday = t;
    if (!S.R && E.syncWeek(S.state, t)) save();
    if (!S.R && !S.sheet) render();
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (S.R) pause(); }
  else { checkDay(); if (S.R) lockScreen(); }
});
window.addEventListener('pagehide', () => { if (S.R) pause(); });
setInterval(checkDay, 60000);

// Voices load asynchronously in most browsers.
if (hasSpeech()) {
  speechSynthesis.addEventListener('voiceschanged', () => { if (S.sheet && S.sheet.type === 'settings') renderSheet(); });
}
