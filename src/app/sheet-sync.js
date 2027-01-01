// Sync: the sheet in Settings, and the notice when it needs you.

import { esc } from './helpers.js';
import { S } from './store.js';
import { syncInfo } from './sync.js';

function when(ms) {
  const min = Math.floor((Date.now() - ms) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  return new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** For Settings: "Off", "Synced 5 min ago", "Needs attention". */
export function syncLabel() {
  const i = syncInfo();
  if (!i) return 'Off';
  if (i.running) return 'Syncing…';
  if (i.stuck) return 'Needs attention';
  return i.last ? `Synced ${when(i.last)}` : 'On';
}

export function syncBanner() {
  const i = syncInfo();
  if (!i || !i.stuck) return '';
  return `<div class="banner backup"><span><b>Sync has stopped</b><small>${esc(i.error)}</small></span>
    <button class="btn small" data-action="sync">Fix</button></div>`;
}

export function syncSheet() {
  const i = syncInfo();
  const x = S.sheet.draft;
  const top = `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Sync</h1>`;
  if (i) {
    return `${top}
      <p class="lead">${esc(i.repo)}</p>
      <p class="hint">${esc(i.running ? 'Syncing…' : i.error || `Synced ${when(i.last)}`)}</p>
      <div class="form-actions"><button class="btn block" data-action="sync-now" ${i.running ? 'disabled' : ''}>Sync now</button></div>
      <p class="hint">It also syncs when you open the app and a few seconds after you save something. It can’t sync while the app is closed.</p>
      <div class="detail-actions"><button class="link danger" data-action="sync-off">Turn off sync</button></div>`;
  }
  const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
  return `${top}
    <p class="lead">Keep two devices the same, through a private GitHub repository of yours. Start with the device that has your workouts.</p>
    <ol class="level-list">
      <li>Export a backup first, in Settings.</li>
      <li>On GitHub, ${link('https://github.com/settings/personal-access-tokens/new', 'create a key')}. Under Repository access pick <b>Only select repositories</b> and your sync repository. Under Permissions add <b>Contents: Read and write</b>.</li>
      <li>Paste it here. Then do step 3 on your other device with the same key.</li></ol>
    <label class="field"><span>Repository</span><input type="text" data-field="repo" value="${esc(x.repo)}" placeholder="your-name/your-repository" maxlength="200" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
    <label class="field"><span>Key</span><input type="password" data-field="token" value="${esc(x.token)}" placeholder="github_pat_…" maxlength="300" autocomplete="off"></label>
    <p class="hint">${x.error ? `<b>${esc(x.error)}</b>` : 'The key stays on this device. It’s never in a backup.'}</p>
    <div class="form-actions"><button class="btn block" data-action="sync-connect" ${x.busy ? 'disabled' : ''}>${x.busy ? 'Connecting…' : 'Connect'}</button></div>`;
}
