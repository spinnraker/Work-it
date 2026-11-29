// New versions: the reload banner and Check for updates.

import * as E from '../engine/index.js';
import { pause } from './runner.js';
import { renderSheet } from './sheets.js';
import { S } from './store.js';
import { toast } from './toast.js';

// ---------- updates ----------
//
// The service worker serves the cached app, then fetches the new files in the
// background. When a new version takes over, show a banner to reload into it
// (never on the very first install, and never by itself mid-workout).

export const banner = document.createElement('div');
banner.className = 'update';
banner.hidden = true;
banner.setAttribute('role', 'status');
document.body.appendChild(banner);

export function showUpdate() {
  S.updateReady = true;
  banner.innerHTML = `<span>A new version of Work it is ready</span><button data-action="apply-update">Reload</button>`;
  banner.hidden = false;
  if (S.sheet && S.sheet.type === 'settings') renderSheet();
}

export function applyUpdate() {
  if (S.R && !confirm('Reload now? Your workout pauses and picks up where you left off.')) return;
  if (S.R) pause();
  location.reload();
}

export function checkForUpdate() {
  if (S.updateReady) { applyUpdate(); return; }
  if (!S.swReg) { toast(`You have ${E.VERSION}`); return; }
  S.swReg.update().then(() => {
    if (S.swReg.installing || S.swReg.waiting) toast('Downloading the update…');
    else toast(`Up to date · ${E.VERSION}`);
  }).catch(() => toast('Can’t check while offline'));
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) showUpdate(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    S.swReg = reg;
    // Look for a new version whenever the app comes back to the front.
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !S.R) reg.update().catch(() => {}); });
  }).catch(() => {});
}
