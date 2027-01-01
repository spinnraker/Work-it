// Backups: sharing, downloading and importing a file.

import * as E from '../engine/index.js';
import { plural } from './helpers.js';
import { closeSheet } from './sheets.js';
import { S, save } from './store.js';
import { afterRestore } from './sync.js';
import { toast } from './toast.js';

// ---------- files ----------

/** Resolves to true once the file is handed over, false if you closed the share sheet. */
export async function shareFile(text, name, type, title) {
  // Downloads are unreliable in an iPhone home-screen app; the share sheet
  // lets you save to Files instead.
  const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && typeof File === 'function') {
    const file = new File([text], name, { type });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title });
        return true;
      } catch (e) {
        if (e && e.name === 'AbortError') return false;
      }
    }
  }
  download(text, name, type);
  return true;
}

export function download(text, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.hidden = true;
  document.body.appendChild(input);
  input.onchange = () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    file.text().then((text) => {
      const raw = JSON.parse(text);
      if (!raw || !raw.days) throw new Error('not a backup');
      const { state: next, dropped } = E.normalize(raw);
      const note = dropped ? ` ${plural(dropped, 'record')} in it can’t be read and will be skipped.` : '';
      if (!confirm(`Replace all current data with this backup?${note}`)) return;
      S.state = next;
      S.state.backup = { at: Date.now(), snoozeUntil: null }; // the file just read is the backup
      save();
      afterRestore();
      closeSheet();
      toast('Backup restored');
    }).catch(() => toast('That file isn’t a Work it backup'));
  };
  input.click();
}
