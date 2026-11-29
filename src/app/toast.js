// Short messages at the bottom of the screen.

import { toastEl } from './base.js';
import { S } from './store.js';

// ---------- toasts ----------

export const queue = [];

export function toast(...msgs) {
  queue.length = 0;
  queue.push(...msgs);
  if (!S.toasting) nextToast();
}

export function nextToast() {
  const msg = queue.shift();
  if (!msg) { S.toasting = false; return; }
  S.toasting = true;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(nextToast, 260);
  }, 1800);
}
