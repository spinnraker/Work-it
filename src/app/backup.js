// Protecting your data: the backup reminder, the "not saving" warning, and
// asking the browser to keep the app's storage.

import * as E from '../engine/index.js';
import { shareFile } from './files.js';
import { plural, today } from './helpers.js';
import { renderSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';
import { render } from './views.js';

/** "today", "3 days ago", "5 weeks ago" */
function ago(days) {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return days < 14 ? `${days} days ago` : `${Math.floor(days / 7)} weeks ago`;
}

/** For Settings: "Last: 5 weeks ago" or "Never". */
export function lastBackupLabel() {
  const b = E.backupStatus(S.state, today());
  return b.at ? `Last: ${ago(b.days)}` : 'Never backed up';
}

/** The reminder on the Workout and Log tabs, when it's due. */
export function backupBanner() {
  const b = E.backupStatus(S.state, today());
  if (!b.due) return '';
  return `<div class="banner backup"><span><b>${b.at ? `Last backup ${ago(b.days)}` : 'No backup yet'}</b><small>${plural(b.count, 'workout')} saved only on this device</small></span>
    <span class="banner-btns"><button class="link" data-action="backup-later">Later</button><button class="btn small" data-action="export">Back up</button></span></div>`;
}

export async function exportBackup() {
  const at = Date.now();
  const ok = await shareFile(JSON.stringify(S.state, null, 1), `work-it-${today()}.json`, 'application/json', 'Work it backup');
  if (!ok) return;
  S.state.backup = { at, snoozeUntil: null };
  save();
  render();
  if (S.sheet && S.sheet.type === 'settings') renderSheet();
  toast('Backup exported');
}

export function backupLater() {
  S.state.backup = { ...S.state.backup, snoozeUntil: E.snoozeBackup(today()) };
  save();
  render();
}

/** Ask the browser not to clear the log when the device runs low on space. Asked after a workout is logged. */
export async function keepStorage() {
  try {
    const st = navigator.storage;
    if (st && st.persist && !(await st.persisted())) await st.persist();
  } catch (e) { /* not supported */ }
}

// ---------- not saving ----------

const warn = document.createElement('div');
warn.className = 'update not-saving';
warn.hidden = true;
warn.setAttribute('role', 'alert');
document.body.appendChild(warn);

window.addEventListener('workit:save', () => {
  warn.innerHTML = '<span>Changes aren’t being saved: this device’s storage is full or blocked. Back up before closing.</span><button data-action="export">Back up</button>';
  warn.hidden = !S.saveFailed;
});
