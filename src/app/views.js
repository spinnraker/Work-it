// The three tabs: Workout, Body and Log.

import * as Figure from './figure.js';
import * as E from '../engine/index.js';
import { DAY_LETTERS, ICON, SEC_NAME, app, dock } from './base.js';
import { blockLabel, day, esc, longDate, minutes, plural, shortDate, today } from './helpers.js';
import { closeStale } from './runner.js';
import { S } from './store.js';

// ---------- body diagram (figure.js) ----------

export function figure(levels, view) { return Figure.svg(levels, view); }

// ---------- main views ----------

export function render() {
  closeStale();
  const t = today();
  const body = S.view === 'workout' ? workoutView(t) : S.view === 'body' ? bodyView(t) : logView(t);
  app.innerHTML = top() + body;
  app.classList.toggle('has-dock', S.view === 'workout');
  renderDock();
}

export function top() {
  const tab = (id, label) =>
    `<button class="tab" data-action="view" data-view="${id}" ${S.view === id ? 'aria-current="page"' : ''}>${label}</button>`;
  return `<header class="top">
    <nav class="tabs" aria-label="Sections">${tab('workout', 'Workout')}${tab('body', 'Body')}${tab('log', 'Log')}</nav>
    <button class="icon-btn" data-action="settings" aria-label="Settings">${ICON.more}</button>
  </header>`;
}

export function renderDock() {
  if (S.view !== 'workout') { dock.hidden = true; dock.innerHTML = ''; return; }
  dock.hidden = false;
  const a = S.state.active && S.state.active.date === today() ? S.state.active : null;
  const label = a ? 'Resume workout' : 'Start workout';
  const sub = a ? `${esc(a.snapshot.name)} · in progress` : `≈ ${minutes(E.estimateSeconds(E.buildPlan(day(), { repSeconds: S.state.settings.repSeconds })))}`;
  dock.innerHTML = `<button class="btn big block" data-action="start">${label}</button><div class="dock-sub">${sub}</div>`;
}

export function moreBtn(attrs, label) {
  return `<button class="more" ${attrs} aria-label="${esc(label)}">${ICON.more}</button>`;
}

/** The 4-week "go heavier" suggestion for an exercise in a block, if any. */
export function suggestionFor(it, sec) {
  return sec === 'block' ? E.weightSuggestion(it, S.state.sessions, today()) : null;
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
  const p = E.progress(it, dir);
  return it.weight ? (p.weight ? E.lb(p.weight) : 'bodyweight') : `${E.clock(p.seconds)} intervals`;
}

export function stretchSection(sec) {
  const d = day();
  const on = sec === 'warmup' ? d.warmupOn : d.cooldownOn;
  const items = d[sec];
  if (!items.length) return '';
  const secs = E.sectionSeconds(d, sec, S.state.settings.repSeconds);
  if (!on) {
    // Off: one line instead of a greyed-out list.
    return `<section class="sec off collapsed">
      <div class="sec-head"><h3>${SEC_NAME[sec]} · Off</h3>
        ${moreBtn(`data-action="section" data-sec="${sec}"`, `${SEC_NAME[sec]} options`)}</div>
      <p class="off-note">${plural(items.length, 'stretch').replace('stretchs', 'stretches')} kept. ⋯ to turn back on.</p>
    </section>`;
  }
  return `<section class="sec">
    <div class="sec-head"><h2>${SEC_NAME[sec]}</h2><span class="sec-time">+${Math.max(1, Math.round(secs / 60))}m</span>
      ${moreBtn(`data-action="section" data-sec="${sec}"`, `${SEC_NAME[sec]} options`)}</div>
    <div class="reorder">${items.map((it, i) => row(it, sec, -1, i, it.sets, items.length)).join('')}</div>
  </section>`;
}

export function workoutView(t) {
  const d = day();
  const st = E.dayStats(d);
  const a = S.state.active && S.state.active.date === t ? S.state.active : null;
  const blocks = d.blocks.map((b, bi) => `<div class="block ${b.off ? 'off' : ''}">
      <div class="sec-head"><h3>${esc(blockLabel(b))}${b.off ? ' · Off' : ''}</h3>
        ${moreBtn(`data-action="block" data-b="${bi}"`, `Block ${bi + 1} options`)}</div>
      ${b.off ? `<p class="off-note">${plural(b.items.length, 'exercise')} kept. ⋯ to turn back on.</p>` : `<div class="circuit reorder">${b.items.map((it, i) => row(it, 'block', bi, i, b.rounds, b.items.length)).join('') || '<p class="hint" style="padding-bottom:12px">Empty block. Add an exercise to it.</p>'}</div>`}
    </div>`).join('');
  return `<div class="date">${esc(longDate(t))}</div>
    <div class="day-head"><h1>${esc(d.name)}</h1>
      <button class="pill" data-action="switch">${ICON.swap}${S.state.order.length > 2 ? 'Routines' : 'Switch'}</button></div>
    <p class="day-sub">${st.exercises ? `${plural(st.exercises, 'exercise')} · ${plural(st.muscles, 'muscle')}` : 'Empty. Tap Add exercise to fill it from the library.'}</p>
    ${(() => {
      const r = S.state.rotation;
      if (r[S.state.rotationAt] !== d.id || r.length < 2) return '';
      const then = S.state.days[r[(S.state.rotationAt + 1) % r.length]];
      return `<p class="rot-line">Rotation ${S.state.rotationAt + 1} of ${r.length}${then ? ` · then ${esc(then.name)}` : ''}</p>`;
    })()}
    ${(() => {
      const n = d.blocks.flatMap((b) => b.items).filter((it) => suggestionFor(it, 'block')).length;
      return n ? `<p class="nudge-note">${ICON.up}<span>${n === 1 ? '1 exercise has' : `${n} exercises have`} been at the same weight for 4 weeks. Tap ↑ to go up a dumbbell.</span></p>` : '';
    })()}
    ${a && a.snapshot.id !== d.id ? `<div class="banner"><span><b>${esc(a.snapshot.name)}</b> is in progress</span><button class="btn small" data-action="start">Resume</button></div>` : ''}
    ${stretchSection('warmup')}
    <section class="sec">${blocks}</section>
    ${stretchSection('cooldown')}
    <button class="add-row" data-action="add"><i aria-hidden="true">+</i>Add exercise</button>`;
}

export function bodyView(t) {
  const rep = E.muscleReport(S.state.sessions, t);
  const levels = {};
  for (const m of E.MUSCLE_IDS) {
    if (rep[m].week) levels[m] = 'on';
    else if (rep[m].last) levels[m] = 'was';
  }
  const inPlan = (m) => S.state.order.filter((id) => E.dayStats(S.state.days[id]).muscleIds.includes(m));
  const ids = E.MUSCLE_IDS.filter((m) => rep[m].last || inPlan(m).length);
  ids.sort((x, y) => rep[y].week - rep[x].week || (rep[y].last || '').localeCompare(rep[x].last || ''));
  const rows = ids.map((m) => {
    const r = rep[m];
    const days = inPlan(m).map((id) => S.state.days[id].name.replace(/ Day$/, '')).join(', ');
    const sub = r.last ? `Last ${r.last === t ? 'today' : shortDate(r.last)}${days ? ` · ${days}` : ''}` : `Not worked yet${days ? ` · ${days}` : ''}`;
    return `<div class="mrow"><div><b>${esc(r.name)}</b><span>${esc(sub)}</span></div>
      <em class="${r.week ? '' : 'zero'}">${r.week ? `${r.week}×` : '—'}</em></div>`;
  }).join('');
  const worked = E.MUSCLE_IDS.filter((m) => rep[m].week).length;
  return `<div class="date">Last 7 days</div>
    <h1>${worked ? plural(worked, 'muscle') : 'Body'}</h1>
    <p class="day-sub">${worked ? 'worked this week' : 'Finish a workout to see what it hit.'}</p>
    <div class="figures">
      <figure>${figure(levels, 'front')}<figcaption>Front</figcaption></figure>
      <figure>${figure(levels, 'back')}<figcaption>Back</figcaption></figure>
    </div>
    <div class="legend"><span><i style="background:var(--fg)"></i>This week</span><span><i style="background:var(--muted)"></i>Earlier</span><span><i style="background:var(--muscle)"></i>Not yet</span></div>
    <div class="section-label">Muscles · workouts this week</div>
    <div class="rows">${rows}</div>`;
}

export function calendar(t) {
  const [y, m] = S.calMonth.split('-').map(Number);
  const first = `${S.calMonth}-01`;
  const days = new Date(y, m, 0).getDate();
  const full = new Set(S.state.sessions.filter((s) => s.status === 'completed').map((s) => s.date));
  const part = new Set(S.state.sessions.map((s) => s.date));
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

export function logView(t) {
  const s = S.state.sessions.slice().sort((a, b) => b.startedAt - a.startedAt);
  const rows = s.slice(0, 60).map((x) => `<button class="srow" data-action="session" data-id="${esc(x.id)}">
      <div class="srow-head"><b>${esc(x.dayName)}</b><span>${x.completionPct}%</span></div>
      <div class="srow-sub">${esc(shortDate(x.date))} · ${minutes(x.durationSec)}${x.status === 'completed' ? '' : ' · ended early'}</div>
      <div class="mini"><i style="width:${x.completionPct}%"></i></div>
    </button>`).join('');
  return `<div class="date">${esc(longDate(t))}</div>
    <h1>Log</h1>
    <div class="stats">
      <div class="stat"><b>${E.weekCount(S.state.sessions, t)}</b><small>This week</small></div>
      <div class="stat"><b>${E.weekStreak(S.state.sessions, t)}</b><small>Week streak</small></div>
      <div class="stat"><b>${S.state.sessions.filter((x) => x.status === 'completed').length}</b><small>Workouts</small></div>
    </div>
    <p class="hint">A week counts toward the streak with 2 or more workouts.</p>
    ${calendar(t)}
    <div class="section-label">History</div>
    <div class="rows">${rows || '<p class="empty-note">No workouts yet.</p>'}</div>`;
}
