// Buttons for sync.

import { closeSheet, openSheet, renderSheet } from './sheets.js';
import { S } from './store.js';
import { connect, disconnect, syncNow } from './sync.js';
import { toast } from './toast.js';

const draft = () => ({ repo: '', token: '', error: '', busy: false });

/** data-action → what it does. Each gets { el, ds: el.dataset, b, i }. */
export const syncActions = {
  sync() {
    openSheet({ type: 'sync', draft: draft(), back: S.sheet });
  },
  async 'sync-connect'() {
    const sheet = S.sheet;
    const x = sheet.draft;
    if (x.busy) return;
    const repo = x.repo.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/(\.git)?\/*$/, '');
    const token = x.token.trim();
    x.error = !/^[\w.-]+\/[\w.-]+$/.test(repo) ? 'Write the repository as your-name/its-name.' : !/^[\w-]{20,}$/.test(token) ? 'That doesn’t look like a whole key.' : '';
    if (!x.error) {
      x.busy = true;
      renderSheet();
      x.error = await connect(repo, token) || '';
      x.busy = false;
      if (!x.error) { x.token = ''; toast('Sync is on'); }
    }
    if (S.sheet === sheet) renderSheet();
  },
  'sync-now'() { syncNow(true); },
  'sync-off'() {
    if (!confirm('Turn off sync on this device? The key is removed from it. Your data stays here and in the repository.')) return;
    disconnect();
    if (S.sheet.back) openSheet(S.sheet.back); else closeSheet();
    toast('Sync is off');
  },
};
