// Small helpers: dates, escaping, plurals, the current routine.

import * as E from '../engine/index.js';
import { S } from './store.js';

// ---------- helpers ----------

export function today() { return E.toKey(new Date()); }

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
export function plural(n, word) { return `${n} ${word}${n === 1 ? '' : 's'}`; }
export function day() { return S.state.days[S.state.current]; }
/** The length Start runs. The Mobility Flow has only one. */
export function lengthMode() { return S.state.current === 'flow' ? 'full' : S.state.settings.mode; }
/** "Strength", or "Timed intervals" for a block without a name. */
export function blockTitle(b) { return (b && b.name) || 'Timed intervals'; }

/** Block header: "Strength · 3 rounds", "Run" (one round), "Timed intervals · 3 rounds". */
export function blockLabel(b) { return b.rounds > 1 ? `${blockTitle(b)} · ${plural(b.rounds, 'round')}` : blockTitle(b); }

export function routines() { return S.state.order.map((id) => S.state.days[id]).filter(Boolean); }

export function longDate(key) {
  return E.fromKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}
export function shortDate(key) {
  return E.fromKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
export function minutes(sec) {
  const m = Math.round(sec / 60);
  return m < 1 ? '<1 min' : `${m} min`;
}

export function list(sec, b) {
  const d = day();
  if (sec === 'warmup') return d.warmup;
  if (sec === 'cooldown') return d.cooldown;
  return d.blocks[b] ? d.blocks[b].items : [];
}

/** Kinds of cardio in entries logged before 1.48. */
const CARDIO_KINDS = [['walk', 'Walk'], ['bike', 'Bike'], ['row', 'Row'], ['swim', 'Swim'], ['other', 'Other']];
export const cardioLabel = (kind) => (CARDIO_KINDS.find(([k]) => k === kind) || ['', 'Cardio'])[1];
