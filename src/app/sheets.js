// Full-screen sheets: opening, closing, and shared form controls.

import { app, dock, runEl, sheetEl } from './base.js';
import { esc } from './helpers.js';
import { bodyFatSheet } from './sheet-body-fat.js';
import { itemSheet } from './sheet-exercise.js';
import { librarySheet } from './sheet-library.js';
import { progressListSheet, progressSheet } from './sheet-progress.js';
import { programSheet } from './sheet-program.js';
import { newRoutineSheet, rotationSheet, routineSheet, routinesSheet } from './sheet-routines.js';
import { settingsSheet } from './sheet-settings.js';
import { syncSheet } from './sheet-sync.js';
import { weekSheet } from './sheet-week.js';
import { blockSheet, reviewSheet, sectionSheet, sessionSheet } from './sheet-workout.js';
import { S } from './store.js';
import { render } from './views.js';

// ---------- sheets ----------

export function openSheet(s) {
  if (!S.sheet) S.opener = document.activeElement;
  S.sheet = s;
  document.body.style.overflow = 'hidden';
  app.inert = true;
  dock.inert = true;
  runEl.inert = true;
  renderSheet();
  sheetEl.scrollTop = 0;
  const title = sheetEl.querySelector('#sheet-title');
  if (title) title.focus({ preventScroll: true });
}

export function closeSheet() {
  S.sheet = null;
  runEl.inert = false;
  renderSheet();
  if (!S.R) {
    app.inert = false;
    dock.inert = false;
    document.body.style.overflow = '';
  }
  render();
  if (S.opener && S.opener.isConnected) S.opener.focus({ preventScroll: true });
  S.opener = null;
}

export function renderSheet() {
  if (!S.sheet) {
    sheetEl.hidden = true;
    sheetEl.innerHTML = '';
    return;
  }
  sheetEl.hidden = false;
  const html = {
    item: itemSheet,
    block: blockSheet,
    section: sectionSheet,
    review: reviewSheet,
    library: librarySheet,
    session: sessionSheet,
    settings: settingsSheet,
    routines: routinesSheet,
    rotation: rotationSheet,
    routine: routineSheet,
    'new-routine': newRoutineSheet,
    program: programSheet,
    week: weekSheet,
    sync: syncSheet,
    'body-fat': bodyFatSheet,
    progress: progressSheet,
    'progress-list': progressListSheet,
  }[S.sheet.type]();
  sheetEl.innerHTML = `<div class="sheet-inner">${html}</div>`;
}

export function stepper(field, value, label, min, max, fmt) {
  return `<div class="stepper">
    <button data-action="step" data-field="${field}" data-delta="-1" aria-label="Less ${esc(label)}" ${value <= min ? 'disabled' : ''}>−</button>
    <output>${esc(fmt ? fmt(value) : value)}</output>
    <button data-action="step" data-field="${field}" data-delta="1" aria-label="More ${esc(label)}" ${value >= max ? 'disabled' : ''}>+</button>
  </div>`;
}

export function seg(field, value, options) {
  return `<div class="seg" role="group">${options.map(([v, label]) =>
    `<button data-action="seg" data-field="${field}" data-value="${esc(v)}" aria-pressed="${String(value) === String(v)}">${esc(label)}</button>`).join('')}</div>`;
}
