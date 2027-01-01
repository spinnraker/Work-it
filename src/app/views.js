// The two tabs: Workout and Log.

import * as E from '../engine/index.js';
import { backupBanner } from './backup.js';
import { DAY_LETTERS, ICON, SEC_NAME, app, dock } from './base.js';
import { blockLabel, cardioLabel, day, esc, lengthMode, longDate, minutes, plural, shortDate, today } from './helpers.js';
import { closeStale } from './runner.js';
import { bodyFatCard } from './sheet-body-fat.js';
import { levelBanner, levelLine } from './sheet-program.js';
import { progressRow } from './sheet-progress.js';
import { syncBanner } from './sheet-sync.js';
import { swimDock, swimView, weekLine } from './sheet-week.js';
import { S } from './store.js';

// ---------- main views ----------

export function render() {
  closeStale();
  const t = today();
  const body = S.view === 'workout' ? workoutView(t) : logView(t);
  app.innerHTML = top() + body;
  app.classList.toggle('has-dock', S.view === 'workout');
  app.dataset.view = S.view; // lets the wide layout arrange each tab
  renderDock();
}

export function top() {
  const tab = (id, label) =>
    `<button class="tab" data-action="view" data-view="${id}" ${S.view === id ? 'aria-current="page"' : ''}>${label}</button>`;
  return `<header class="top">
    <nav class="tabs" aria-label="Sections">${tab('workout', 'Workout')}${tab('log', 'Log')}</nav>
    <button class="icon-btn" data-action="settings" aria-label="Settings">${ICON.more}</button>
  </header>`;
}

export function renderDock() {
  app.classList.remove('has-warm');
  if (S.view !== 'workout') { dock.hidden = true; dock.innerHTML = ''; return; }
  dock.hidden = false;
  const a = S.state.active && S.state.active.date === today() ? S.state.active : null;
  if (!a && E.showSwim(S.state, today())) { dock.innerHTML = swimDock(today()); return; }
  const label = a ? 'Resume workout' : 'Start workout';
  const mode = lengthMode();
  const plan = E.dayForMode(day(), mode);
  const warm = a ? null : E.warmUp(S.state, day().id, today());
  app.classList.toggle('has-warm', warm === 'offer');
  const sub = a ? `${esc(a.snapshot.name)} · in progress` : `≈ ${minutes(E.estimateSeconds(E.buildPlan(plan, { repSeconds: S.state.settings.repSeconds })))}${day().id === 'flow' ? '' : ` · ${MODE_NAME[mode]}`}${warm === 'done' ? ' · ✓ Warmed up' : ''}`;
  dock.innerHTML = `${warm === 'offer' ? '<button class="btn ghost block warm-btn" data-action="warm-up">Warm up with Mobility Flow</button>' : ''}<button class="btn big block" data-action="start">${label}</button><div class="dock-sub">${sub}</div>`;
}

export function moreBtn(attrs, label) {
  return `<button class="more" ${attrs} aria-label="${esc(label)}">${ICON.more}</button>`;
}

/** The 4-week "go heavier" suggestion for an exercise in a block, if any. */
export function suggestionFor(it, sec) {
  return sec === 'block' ? E.weightSuggestion(it, S.state.sessions, today(), S.state.settings) : null;
}

/** Which way the arrow points: a rating says so, or 4 weeks at one weight says up. */
export function arrowFor(it, sec) {
  return it.trend || (suggestionFor(it, sec) ? 'up' : null);
}

export function row(it, sec, b, i, rounds, count) {
  const at = `data-sec="${sec}" data-b="${b}" data-i="${i}"`;
  const dir = arrowFor(it, sec);
  const sg = suggestionFor(it, sec);
  const trend = dir
    ? `<button class="trend" data-action="trend" ${at} aria-label="${dir === 'up' ? 'Go up' : 'Go down'}: ${esc(trendText(it, dir))}">${dir === 'up' ? ICON.up : ICON.down}</button>`
    : '';
  const nudge = sg ? `<em class="nudge">${sg.weeks} wks at ${esc(E.lb(it.weight))} · ready for ${esc(E.lb(sg.to))}</em>` : '';
  return `<div class="ex">
    <button class="ex-body" data-action="item" ${at}><b>${esc(it.name)}</b><span>${esc(E.describe(it, rounds))}</span>${nudge}</button>
    ${trend}
    ${moreBtn(`data-action="item" ${at}`, `Edit ${it.name}`)}
    ${count > 1 ? `<button class="grip" data-grip ${at} aria-label="Reorder ${esc(it.name)}, ${i + 1} of ${count}. Drag, or use the arrow keys.">${ICON.grip}</button>` : ''}
  </div>`;
}

export function trendText(it, dir = it.trend) {
  const p = E.progress(it, dir, S.state.settings);
  return it.weight ? (p.weight ? E.lb(p.weight) : 'bodyweight') : `${E.clock(p.seconds)} intervals`;
}

export function stretchSection(sec) {
  const d = day();
  const items = d[sec];
  if (!items.length) return '';
  const secs = E.sectionSeconds(d, sec, S.state.settings.repSeconds);
  return `<section class="sec">
    <div class="sec-head"><h2>${SEC_NAME[sec]}</h2><span class="sec-time">+${Math.max(1, Math.round(secs / 60))}m</span>
      ${moreBtn(`data-action="section" data-sec="${sec}"`, `${SEC_NAME[sec]} options`)}</div>
    <div class="reorder">${items.map((it, i) => row(it, sec, -1, i, it.sets, items.length)).join('')}</div>
  </section>`;
}

const MODE_NAME = { express: 'Express', standard: 'Standard', full: 'Full' };
const MODE_NOTE = {
  express: 'The whole warm-up and cool-down, with a shorter main part: all six lifts for 2 rounds, or fewer intervals. Strength days end with a 5-minute easy row.',
  standard: 'Every exercise, the whole warm-up and cool-down, and the first Heavy Lifts at full rounds. Other circuits run 2 rounds. Strength days end with a 5-minute easy row.',
  full: 'Everything, as the routine is written. Tap ⋯ to edit anything, or drag ≡ to reorder.',
};

const FLOW_NOTE = 'Nine moves, 30 seconds each. Do it any time, or as the warm-up before you lift. It keeps your day streak and doesn’t use up the day’s plan. Tap ⋯ to edit anything.';

/** Express, Standard or Full: which version of the routine Start runs. */
function modeSeg() {
  const mode = S.state.settings.mode;
  const mins = (m) => Math.round(E.estimateSeconds(E.buildPlan(E.dayForMode(day(), m), { repSeconds: S.state.settings.repSeconds })) / 60);
  const b = (m) => `<button data-action="mode" data-value="${m}" aria-pressed="${mode === m}">${MODE_NAME[m]}<small>${mins(m)} min</small></button>`;
  return `<div class="seg mode-seg" role="group" aria-label="Workout length">${E.MODES.map(b).join('')}</div>`;
}

/** − 15 lb + : change a weight right from the Express / Standard list. Steps through the weights you own. */
function weightStepper(it) {
  const owned = E.weightsFor(it, S.state.settings);
  const down = E.nextWeight(it.weight, 'down', owned);
  const up = E.nextWeight(it.weight, 'up', owned);
  const btn = (dir, label, ok) => `<button data-action="wstep" data-id="${esc(it.id)}" data-dir="${dir}" aria-label="${label} ${esc(it.name)}"${ok ? '' : ' disabled'}>${dir === 'up' ? '+' : '−'}</button>`;
  return `<div class="wstep">${btn('down', 'Lighter', !!down)}<b>${esc(E.lb(it.weight))}</b>${btn('up', 'Heavier', up && up !== it.weight)}</div>`;
}

/** What the picked length does, behind the ⓘ. */
function modeNote(mode) {
  if (mode === 'full') return MODE_NOTE.full;
  return `${MODE_NOTE[mode]} Same exercises and weights as the routine. Tap − / + to change a weight; it sticks for next time too. Tap an exercise you’ve done to see its progress. Switch to Full to edit anything else.`;
}

/** Express or Standard, read-only: it follows the routine, so edits happen in Full. */
function modeList(d, mode) {
  const x = E.dayForMode(d, mode);
  const tracked = new Set(E.progressList(S.state.sessions).map((p) => p.name));
  const busy = !!(S.state.active && S.state.active.date === today());
  const ro = (it, rounds) => {
    const text = `<b>${esc(it.name)}</b><span>${esc(E.describe(it.weight && !busy ? { ...it, weight: null } : it, rounds))}</span>`;
    const body = it.kind === 'interval' && tracked.has(it.name)
      ? `<button class="ex-body" data-action="progress" data-name="${esc(it.name)}">${text}</button>`
      : `<div class="ex-body">${text}</div>`;
    return `<div class="ex">${body}${it.weight && !busy ? weightStepper(it) : ''}</div>`;
  };
  const blocks = x.blocks.map((b) => `<div class="block">
      <div class="sec-head"><h3>${esc(blockLabel(b))}</h3></div>
      <div class="circuit">${b.items.map((it) => ro(it, b.rounds)).join('')}</div>
    </div>`).join('');
  const sec = (k) => (x[k].length ? `<section class="sec"><div class="sec-head"><h2>${SEC_NAME[k]}</h2></div>${x[k].map((it) => ro(it, it.sets)).join('')}</section>` : '');
  return `${sec('warmup')}<section class="sec">${blocks}</section>${sec('cooldown')}`;
}

export function workoutView(t) {
  const d = day();
  const mode = lengthMode();
  const st = E.dayStats(E.dayForMode(d, mode));
  const a = S.state.active && S.state.active.date === t ? S.state.active : null;
  if (E.showSwim(S.state, t)) return swimView(t, `${levelLine()}${syncBanner()}${levelBanner()}${a ? '' : backupBanner()}`);
  const blocks = d.blocks.map((b, bi) => `<div class="block">
      <div class="sec-head"><h3>${esc(blockLabel(b))}</h3>
        ${moreBtn(`data-action="block" data-b="${bi}"`, `Block ${bi + 1} options`)}</div>
      <div class="circuit reorder">${b.items.map((it, i) => row(it, 'block', bi, i, b.rounds, b.items.length)).join('') || '<p class="hint" style="padding-bottom:12px">Empty block. Add an exercise to it.</p>'}</div>
    </div>`).join('');
  return `<div class="day-top">
    <div class="date">${esc(longDate(t))}</div>
    <div class="day-head"><h1>${esc(d.name)}</h1>
      <button class="pill" data-action="switch">${ICON.swap}${S.state.order.length > 2 ? 'Routines' : 'Switch'}</button></div>
    <p class="day-sub"><span>${st.exercises ? `${plural(st.exercises, 'exercise')} · ${plural(st.muscles, 'muscle')}` : 'Empty. Tap Add exercise to fill it from the library.'}</span><button class="info-btn" data-action="info" aria-expanded="${S.info}" aria-label="About this workout length">${ICON.info}</button></p>
    ${weekLine()}
    ${(() => {
      const r = S.state.rotation;
      if (S.state.week.on || r[S.state.rotationAt] !== d.id || r.length < 2) return '';
      const then = S.state.days[r[(S.state.rotationAt + 1) % r.length]];
      return `<p class="rot-line">Rotation ${S.state.rotationAt + 1} of ${r.length}${then ? ` · then ${esc(then.name)}` : ''}</p>`;
    })()}
    ${levelLine()}
    ${(() => {
      const n = d.blocks.flatMap((b) => b.items).filter((it) => suggestionFor(it, 'block')).length;
      return n ? `<p class="nudge-note">${ICON.up}<span>${n === 1 ? '1 exercise has' : `${n} exercises have`} been at the same weight for 4 weeks. Tap ↑ to go up a dumbbell.</span></p>` : '';
    })()}
    ${d.id === 'flow' ? '' : modeSeg()}
    ${S.info ? `<p class="hint express-note">${d.id === 'flow' ? FLOW_NOTE : modeNote(mode)}</p>` : ''}
    ${syncBanner()}${levelBanner()}
    ${a ? '' : backupBanner()}
    ${a && a.snapshot.id !== d.id ? `<div class="banner"><span><b>${esc(a.snapshot.name)}</b> is in progress</span><button class="btn small" data-action="start">Resume</button></div>` : ''}
    </div>
    <div class="day-list">
    ${mode !== 'full' ? modeList(d, mode) : `${stretchSection('warmup')}
    <section class="sec">${blocks}</section>
    ${stretchSection('cooldown')}
    <button class="add-row" data-action="add"><i aria-hidden="true">+</i>Add exercise</button>`}
    </div>`;
}

export function calendar(t) {
  const [y, m] = S.calMonth.split('-').map(Number);
  const first = `${S.calMonth}-01`;
  const days = new Date(y, m, 0).getDate();
  const active = E.activeDays(S.state);
  const full = new Set(active.filter((s) => s.status === 'completed').map((s) => s.date));
  const part = new Set(active.map((s) => s.date));
  const lead = E.weekday(first);
  let cells = DAY_LETTERS.map((l) => `<span>${l}</span>`).join('');
  for (let i = 0; i < lead; i++) cells += '<i class="blank"></i>';
  for (let d = 1; d <= days; d++) {
    const k = `${S.calMonth}-${String(d).padStart(2, '0')}`;
    const cls = full.has(k) ? 'full' : part.has(k) ? 'part' : '';
    cells += `<i class="${cls} ${k === t ? 'today' : ''}">${d}</i>`;
  }
  const label = E.fromKey(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const atNow = S.calMonth >= t.slice(0, 7);
  return `<div class="month-head"><div class="section-label">${esc(label)}</div>
      <div class="month-nav"><button data-action="month" data-delta="-1" aria-label="Previous month">‹</button>
      <button data-action="month" data-delta="1" aria-label="Next month" ${atNow ? 'disabled' : ''}>›</button></div></div>
    <div class="cal" aria-hidden="true">${cells}</div>
    <div class="cal-legend"><span><i></i>Finished</span><span><i class="p"></i>Ended early</span></div>`;
}

/** The exercises done most recently, with how their weight has moved. */
function progressCard() {
  const all = E.progressList(S.state.sessions);
  if (!all.length) return '';
  const SHOW = 5;
  return `<div class="prog-card"><div class="section-label">Progress</div>
    <div class="rows">${all.slice(0, SHOW).map(progressRow).join('')}</div>
    ${all.length > SHOW ? `<button class="link" data-action="progress-list">All ${all.length} exercises ›</button>` : ''}</div>`;
}

export function logView(t) {
  const active = E.activeDays(S.state);
  // Workouts, and cardio logged before 1.48 (it can still be deleted), newest first.
  const entries = [
    ...S.state.sessions.map((x) => ({ at: x.startedAt, html: `<button class="srow" data-action="session" data-id="${esc(x.id)}">
      <div class="srow-head"><b>${esc(x.dayName)}</b><span>${x.completionPct}%</span></div>
      <div class="srow-sub">${esc(shortDate(x.date))} · ${minutes(x.durationSec)}${x.status === 'completed' ? '' : ' · ended early'}</div>
      <div class="mini"><i style="width:${x.completionPct}%"></i></div>
    </button>` })),
    ...(S.state.cardio || []).map((c) => ({ at: E.fromKey(c.date).getTime(), html: `<button class="srow" data-action="cardio-entry" data-id="${esc(c.id)}">
      <div class="srow-head"><b>${esc(cardioLabel(c.kind))}</b><span>${c.minutes} min</span></div>
      <div class="srow-sub">${esc(shortDate(c.date))} · cardio</div>
    </button>` })),
    ...S.state.swims.map((d) => ({ at: E.fromKey(d).getTime(), html: `<button class="srow" data-action="swim-entry" data-date="${esc(d)}">
      <div class="srow-head"><b>Swim</b><span>✓</span></div>
      <div class="srow-sub">${esc(shortDate(d))}</div>
    </button>` })),
  ].sort((a, b) => b.at - a.at);
  const rows = entries.slice(0, 80).map((e) => e.html).join('');
  return `<div class="log-side">
    <div class="date">${esc(longDate(t))}</div>
    <h1>Log</h1>
    ${backupBanner()}
    ${bodyFatCard()}
    <div class="stats four">
      <div class="stat"><b>${E.weekCount(active, t)}</b><small>This week</small></div>
      <div class="stat"><b>${E.dayStreak(active, t)}</b><small>Day streak</small></div>
      <div class="stat"><b>${E.weekStreak(active, t)}</b><small>Week streak</small></div>
      <div class="stat"><b>${S.state.sessions.filter((x) => x.status === 'completed' && x.dayId !== 'flow').length}</b><small>Workouts</small></div>
    </div>
    <p class="hint">Any workout of 5 minutes or more, a Mobility Flow or a swim keeps the day streak. A week counts with 2 or more workouts.</p>
    ${calendar(t)}
    </div>
    <div class="log-list">
    ${progressCard()}
    <div class="section-label">History</div>
    <div class="rows">${rows || '<p class="empty-note">No workouts yet.</p>'}</div>
    </div>`;
}
