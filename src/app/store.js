// App state shared by every module (S), and saving it to the device.

import * as E from '../engine/index.js';
import { STORE } from './base.js';

/**
 * Everything that changes while the app runs, in one place, so every module
 * reads and writes the same values. main.js fills in `state` on start.
 */
export const S = {
  state: null,        // the saved data: routines, rotation, settings, log
  view: 'workout',    // the tab on screen
  sheet: null,        // the full-screen sheet that's open, if any
  opener: null,       // what had focus before the sheet opened
  lastToday: '',      // to notice midnight
  calMonth: '',       // the month shown on the Log calendar
  R: null,            // the workout that's running, if any (runner.js)
  drag: null,         // a drag in progress (drag.js)
  toasting: false,    // a toast is on screen (toast.js)
  wakeLock: null,     // the screen wake lock (audio.js)
  swReg: null,        // the service worker registration (updates.js)
  saveFailed: false,  // the last save didn't go through (backup.js shows a banner)
  info: false,        // the ⓘ note about the workout length is open
  updateReady: false, // a new version is waiting (updates.js)
};

// ---------- storage ----------

export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORE);
    if (raw) {
      const { state: s, dropped } = E.normalize(JSON.parse(raw));
      if (dropped) localStorage.setItem(`${STORE}:unreadable:${Date.now()}`, raw);
      return s;
    }
  } catch (e) {
    // Unreadable data: keep a copy instead of overwriting it on the next save.
    try { if (raw) localStorage.setItem(`${STORE}:unreadable:${Date.now()}`, raw); } catch (e2) { /* storage unavailable */ }
  }
  return E.freshState();
}

export function save() {
  let failed = false;
  try { localStorage.setItem(STORE, JSON.stringify(S.state)); } catch (e) { failed = true; }
  window.dispatchEvent(new Event('workit:saved')); // sync.js sends it on
  if (failed === S.saveFailed) return;
  S.saveFailed = failed;
  window.dispatchEvent(new Event('workit:save')); // backup.js shows or hides the warning
}
