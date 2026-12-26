// Exercise progress: the list of exercises, and one exercise over time.

import * as E from '../engine/index.js';
import { sheetEl } from './base.js';
import { esc, plural, shortDate } from './helpers.js';
import { S } from './store.js';

const RATE = { easy: '3+ left', right: '1–2 left', hard: 'too hard' };
const LABEL = { weight: 'Weight', rounds: 'Rounds', seconds: 'Interval length', fat: 'Body fat' };

/** A value with its unit: "20 lb", "5 rounds", "0:50". */
function show(metric, v) {
  if (v == null) return '–';
  if (metric === 'fat') return `${v}%`;
  return metric === 'weight' ? E.lb(v) : metric === 'rounds' ? plural(v, 'round') : E.clock(v);
}
const bare = (metric, v) => (metric === 'seconds' ? E.clock(v) : String(v));

/** "15 → 20 lb", or just "20 lb" while it hasn't changed. */
export function progressText(p) {
  if (p.last == null) return plural(p.entries.length, 'workout');
  return p.first === p.last ? show(p.metric, p.last) : `${bare(p.metric, p.first)} → ${show(p.metric, p.last)}`;
}

export function progressRow(p) {
  const last = p.entries[p.entries.length - 1];
  return `<button class="srow" data-action="progress" data-name="${esc(p.name)}">
    <div class="srow-head"><b>${esc(p.name)}</b><span>${esc(progressText(p))}</span></div>
    <div class="srow-sub">${plural(p.entries.length, 'time')} · last ${esc(shortDate(last.date))}</div></button>`;
}

export function progressListSheet() {
  const all = E.progressList(S.state.sessions).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Progress</h1>
    <p class="lead">Tap an exercise to see it over time.</p>
    <div class="rows">${all.map(progressRow).join('')}</div>`;
}

// ---------- chart ----------
//
// One line, stepped: a weight holds until the workout where it changes. Body
// fat readings are joined straight instead. The
// list below the chart has every value, so nothing depends on hovering.

const W = 360, H = 180, L = 40, RIGHT = 12, T = 14, B = 26;

function geometry(p) {
  const day = (k) => E.fromKey(k).getTime();
  const x0 = day(p.points[0].date);
  const x1 = day(p.points[p.points.length - 1].date);
  const vs = p.points.map((q) => q.value);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const y = (v) => (hi === lo ? (T + H - B) / 2 : T + 8 + (1 - (v - lo) / (hi - lo)) * (H - B - T - 16));
  // Same-day entries only: spread them evenly instead of by date.
  const x = (q, i) => L + 8 + (x1 > x0 ? (day(q.date) - x0) / (x1 - x0) : i / (p.points.length - 1)) * (W - L - RIGHT - 16);
  return { lo, hi, y, pts: p.points.map((q, i) => ({ ...q, x: x(q, i), y: y(q.value) })) };
}

const tip = (p, q) => `${shortDate(q.date)} · ${show(p.metric, q.value)}`;
const md = (key) => E.fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function chart(p) {
  const g = geometry(p);
  const last = g.pts[g.pts.length - 1];
  const path = g.pts.map((q, i) => (i ? (p.metric === 'fat' ? `L${q.x.toFixed(1)} ${q.y.toFixed(1)}` : `H${q.x.toFixed(1)}V${q.y.toFixed(1)}`) : `M${q.x.toFixed(1)} ${q.y.toFixed(1)}`)).join('');
  const line = (v) => `<line class="grid" x1="${L}" x2="${W - RIGHT}" y1="${g.y(v)}" y2="${g.y(v)}"/><text x="${L - 8}" y="${g.y(v) + 4}" text-anchor="end">${bare(p.metric, v)}</text>`;
  const spaced = g.pts.length < 2 || (last.x - g.pts[0].x) / (g.pts.length - 1) >= 12; // no room: just the line and its end
  return `<figure class="chart" data-chart>
    <figcaption><span>${LABEL[p.metric]}</span><output data-tip>${esc(tip(p, last))}</output></figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${LABEL[p.metric]}: ${progressText(p)} over ${plural(p.points.length, p.metric === 'fat' ? 'reading' : 'workout')}`)}">
      ${line(g.lo)}${g.hi > g.lo ? line(g.hi) : ''}
      <line class="cross" x1="${last.x}" x2="${last.x}" y1="${T}" y2="${H - B}"/>
      <path d="${path}"/>
      ${g.pts.map((q, i) => (spaced || i === g.pts.length - 1 ? `<circle cx="${q.x}" cy="${q.y}" r="4"/>` : '')).join('')}
      <circle class="on" cx="${last.x}" cy="${last.y}" r="6"/>
      <text x="${L}" y="${H - 6}">${esc(md(p.points[0].date))}</text>
      <text x="${W - RIGHT}" y="${H - 6}" text-anchor="end">${esc(md(last.date))}</text>
    </svg></figure>`;
}

/** Hover or drag a finger along the chart: the nearest workout's date and value. */
function follow(ev) {
  const fig = ev.target.closest && ev.target.closest('[data-chart]');
  if (!fig || !S.sheet) return;
  const p = S.sheet.type === 'body-fat' ? E.fatProgress(S.state.bodyFat) : E.exerciseProgress(S.state.sessions, S.sheet.name);
  if (!p) return;
  const svg = fig.querySelector('svg');
  const r = svg.getBoundingClientRect();
  const x = ((ev.clientX - r.left) / r.width) * W;
  const q = geometry(p).pts.reduce((a, b) => (Math.abs(b.x - x) <= Math.abs(a.x - x) ? b : a));
  fig.querySelector('[data-tip]').textContent = tip(p, q);
  const cross = svg.querySelector('.cross');
  cross.setAttribute('x1', q.x);
  cross.setAttribute('x2', q.x);
  const on = svg.querySelector('.on');
  on.setAttribute('cx', q.x);
  on.setAttribute('cy', q.y);
}
sheetEl.addEventListener('pointermove', follow);
sheetEl.addEventListener('pointerdown', follow);

// ---------- one exercise ----------

export function progressSheet() {
  const p = E.exerciseProgress(S.state.sessions, S.sheet.name);
  const top = `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">${esc(S.sheet.name)}</h1>`;
  if (!p) return `${top}<p class="lead">Nothing logged yet.</p>`;
  const stat = (v, l) => `<div class="stat"><b>${esc(v == null ? '–' : bare(p.metric, v))}</b><small>${l}${p.metric === 'weight' ? ' (lb)' : ''}</small></div>`;
  const rows = p.entries.slice().reverse().map((e) => `<p>${esc(shortDate(e.date))}<span>${[
    e.weight ? E.lb(e.weight) : '',
    e.rounds != null ? plural(e.rounds, 'round') : '',
    e.seconds ? E.clock(e.seconds) : '',
    `${e.done}/${e.target}`,
    e.rating ? RATE[e.rating] : '',
  ].filter(Boolean).map(esc).join(' · ')}</span></p>`).join('');
  return `${top}
    <div class="stats">${stat(p.first, 'Started')}${stat(p.last, 'Last time')}${stat(p.best, 'Best')}</div>
    ${p.points.length > 1 ? chart(p) : `<p class="hint">${p.metric === 'seconds' && !p.points.length ? 'Interval lengths are saved from now on, so the chart starts with your next workouts.' : 'The chart appears after two workouts.'}</p>`}
    <div class="section-label">${plural(p.entries.length, 'time')}</div>
    <div class="results">${rows}</div>`;
}
