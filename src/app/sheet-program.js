// Training level: the sheet, and its lines on the Workout tab.

import * as E from '../engine/index.js';
import { esc, today } from './helpers.js';
import { S } from './store.js';

const BEGINNER = `<ul class="level-list">
  <li>Rotation: Upper, Lower, Upper B, Lower B. Aim for 3 days a week.</li>
  <li>Standard length, about 30–36 minutes</li>
  <li>TRX Row instead of Pull Up, Dumbbell Row instead of Renegade Row</li>
  <li>No jumps, sprints or hard rowing yet. Walk on other days and log it with + Add cardio.</li></ul>`;
const BUILDING = `<ul class="level-list">
  <li>Jumps are back on Lower days. Knees complain? Swap or delete them.</li>
  <li>Conditioning and Row Intervals join the rotation</li>
  <li>Full length, about 39–44 minutes</li>
  <li>TRX Row and Dumbbell Row stay until you swap them</li></ul>`;

export function programSheet() {
  const p = S.state.program;
  const g = E.levelProgress(S.state, today());
  const head = `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">${p ? E.LEVEL_NAME[p.level] : 'Beginner'}</h1>`;
  if (!p) {
    return `${head}
      <p class="lead">New to training? Start here. The app moves you up when you’re ready.</p>
      <div class="section-label">What changes</div>${BEGINNER}
      <p class="hint">Preset weights are guesses: go lighter for the first two weeks while you learn the moves. You can turn this off any time and get your setup back.</p>
      <div class="form-actions"><button class="btn block" data-action="level-start">Start Beginner</button></div>`;
  }
  const off = '<button class="link danger" data-action="level-off">Turn off training level</button>';
  if (!g) {
    return `${head}
      <p class="lead">You’ve moved up from Beginner.</p>
      <div class="section-label">What changed</div>${BUILDING}
      <p class="hint">Anything you’d changed yourself, like the rotation or length, stays your way.</p>
      <div class="detail-actions"><button class="link" data-action="level-back">Go back to Beginner</button>${off}</div>`;
  }
  return `${head}
    <p class="lead">You move up to Building on your own once all of these are ticked. It’s checked after each workout.</p>
    <div class="results">${g.checks.map((c) => `<p>${c.ok ? '✓ ' : ''}${esc(c.label)}<span>${esc(c.value)}</span></p>`).join('')}</div>
    <div class="section-label">For now</div>${BEGINNER}
    <div class="section-label">Next: Building</div>${BUILDING}
    <div class="detail-actions"><button class="link" data-action="level-up">Move up now</button>${off}</div>`;
}

/** Under the routine's name: "Beginner · week 2 · 4 of 15 workouts". */
export function levelLine() {
  const g = E.levelProgress(S.state, today());
  if (!g) return '';
  return `<p class="rot-line"><button class="level-line" data-action="level">Beginner · week ${g.week} · ${Math.min(g.workouts, E.READY_WORKOUTS)} of ${E.READY_WORKOUTS} workouts ›</button></p>`;
}

/** The offer before a first workout, and the news after moving up. */
export function levelBanner() {
  const p = S.state.program;
  if (p && p.notice) {
    return `<div class="banner backup"><span><b>You’ve moved up to Building</b><small>Jumps, sprints and longer workouts</small></span>
      <span class="banner-btns"><button class="link" data-action="level-ok">OK</button><button class="btn small" data-action="level">See what’s new</button></span></div>`;
  }
  if (p || S.state.sessions.length || S.state.active) return '';
  return `<div class="banner backup"><span><b>New to training?</b><small>Start easier and move up on your own</small></span>
    <button class="btn small" data-action="level">Beginner</button></div>`;
}
