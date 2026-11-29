// Drag ≡ to reorder exercises (touch, mouse and keyboard).

import * as E from '../engine/index.js';
import { app, dock } from './base.js';
import { list } from './helpers.js';
import { S, save } from './store.js';
import { render } from './views.js';

// ---------- drag to reorder ----------
//
// Press the ≡ handle and drag. The row follows your finger, the others slide
// out of the way, and the page scrolls when you get near the top or bottom.
// Only the handle starts a drag, so scrolling the list still works normally.

export const SCROLL_EDGE = 80;

export function moveItem(sec, b, from, to) {
  const arr = list(sec, b);
  if (from === to || !arr[from]) return;
  const next = E.moveTo(arr, from, to);
  arr.splice(0, arr.length, ...next);
  save();
}

app.addEventListener('pointerdown', (ev) => {
  const grip = ev.target.closest('[data-grip]');
  if (!grip || S.drag || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
  const box = grip.closest('.reorder');
  const rows = [...box.querySelectorAll(':scope > .ex')];
  const el = grip.closest('.ex');
  const from = rows.indexOf(el);
  if (from === -1) return;
  ev.preventDefault();
  try { grip.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
  const rects = rows.map((r) => r.getBoundingClientRect());
  S.drag = {
    id: ev.pointerId, grip, el, rows, from, to: from,
    sec: grip.dataset.sec, b: Number(grip.dataset.b),
    startY: ev.clientY + window.scrollY, y: ev.clientY,
    mids: rects.map((r) => r.top + window.scrollY + r.height / 2),
    h: rects[from].height,
    raf: 0,
  };
  el.classList.add('dragging');
  box.classList.add('sorting');
  if (navigator.vibrate) navigator.vibrate(10);
  dragFrame();
});

/** One animation frame: follow the finger, shuffle the others, scroll near the edges. */
export function dragFrame() {
  if (!S.drag) return;
  const top = SCROLL_EDGE;
  const bottom = window.innerHeight - SCROLL_EDGE - (dock.hidden ? 0 : dock.offsetHeight - 40);
  let speed = 0;
  if (S.drag.y < top) speed = -Math.ceil((top - S.drag.y) / 6);
  else if (S.drag.y > bottom) speed = Math.ceil((S.drag.y - bottom) / 6);
  if (speed) window.scrollBy(0, Math.max(-24, Math.min(24, speed)));
  const dy = S.drag.y + window.scrollY - S.drag.startY;
  S.drag.to = E.dropIndex(S.drag.mids, S.drag.from, S.drag.mids[S.drag.from] + dy);
  S.drag.el.style.transform = `translateY(${dy}px)`;
  S.drag.rows.forEach((r, k) => {
    if (k === S.drag.from) return;
    let shift = 0;
    if (S.drag.from < S.drag.to && k > S.drag.from && k <= S.drag.to) shift = -S.drag.h;
    if (S.drag.from > S.drag.to && k < S.drag.from && k >= S.drag.to) shift = S.drag.h;
    r.style.transform = shift ? `translateY(${shift}px)` : '';
  });
  S.drag.raf = requestAnimationFrame(dragFrame);
}

app.addEventListener('pointermove', (ev) => {
  if (!S.drag || ev.pointerId !== S.drag.id) return;
  ev.preventDefault();
  S.drag.y = ev.clientY;
});

export function endDrag(ev, cancel) {
  if (!S.drag || (ev && ev.pointerId !== S.drag.id)) return;
  const d = S.drag;
  S.drag = null;
  cancelAnimationFrame(d.raf);
  const box = d.el.parentElement;
  if (box) box.classList.remove('sorting');
  if (!cancel && d.to !== d.from) {
    const name = list(d.sec, d.b)[d.from].name;
    moveItem(d.sec, d.b, d.from, d.to);
    render();
    const g = app.querySelector(`[data-grip][data-sec="${d.sec}"][data-b="${d.b}"][data-i="${d.to}"]`);
    if (g) g.focus({ preventScroll: true });
    announce(`${name} moved to ${d.to + 1} of ${d.rows.length}`);
  } else {
    d.rows.forEach((r) => { r.style.transform = ''; });
    d.el.classList.remove('dragging');
  }
}
app.addEventListener('pointerup', (ev) => endDrag(ev, false));
app.addEventListener('pointercancel', (ev) => endDrag(ev, true));
// iOS: stop the page from scrolling under a drag that started on a handle.
app.addEventListener('touchmove', (ev) => { if (S.drag) ev.preventDefault(); }, { passive: false });

// Keyboard: arrow keys on a focused handle move the exercise.
app.addEventListener('keydown', (ev) => {
  const grip = ev.target.closest && ev.target.closest('[data-grip]');
  if (!grip || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
  ev.preventDefault();
  const { sec } = grip.dataset;
  const b = Number(grip.dataset.b);
  const i = Number(grip.dataset.i);
  const n = list(sec, b).length;
  const to = i + (ev.key === 'ArrowUp' ? -1 : 1);
  if (to < 0 || to >= n) return;
  const name = list(sec, b)[i].name;
  moveItem(sec, b, i, to);
  render();
  const g = app.querySelector(`[data-grip][data-sec="${sec}"][data-b="${b}"][data-i="${to}"]`);
  if (g) g.focus({ preventScroll: true });
  announce(`${name} moved to ${to + 1} of ${n}`);
});

// Screen reader announcement without a visible toast.
export const live = document.createElement('div');
live.className = 'sr-only';
live.setAttribute('aria-live', 'polite');
document.body.appendChild(live);
export function announce(msg) { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 30); }
