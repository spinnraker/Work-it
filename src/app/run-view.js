// Drawing the workout screen and its controls.

import * as E from '../engine/index.js';
import { ICON, RING_C, SEC_NAME, runEl } from './base.js';
import { blockTitle, esc, plural } from './helpers.js';
import { back, changeWeight, countRound, finish, itemOf, openRunSwap, pause, resume, sideWord, skip } from './runner.js';
import { S } from './store.js';

// ---------- workout rendering ----------

export function where(step) {
  if (step.section === 'block') {
    const bl = S.state.active.snapshot.blocks[step.block];
    const title = bl && bl.name ? bl.name : `Block ${step.block + 1}`;
    return step.rounds > 1 ? `${title} · Round ${step.round} of ${step.rounds}` : title;
  }
  const n = S.R.flat.filter((f) => f.section === step.section);
  const k = n.findIndex((f) => f.item === itemOf(step));
  return `${SEC_NAME[step.section]} · ${k + 1} of ${n.length}`;
}

export function nextWork(i) {
  for (let j = i + 1; j < S.R.steps.length; j++) if (S.R.steps[j].kind === 'work') return S.R.steps[j];
  return null;
}

/** − 15 lb + and Swap, for the exercise on screen. */
function changeRow(it) {
  const owned = E.weightsFor(it, S.state.settings);
  const btn = (run, label, sign, ok) => `<button data-run="${run}" aria-label="${label}"${ok ? '' : ' disabled'}>${sign}</button>`;
  const up = E.nextWeight(it.weight, 'up', owned);
  const weight = it.weight ? `<div class="wstep">${btn('lighter', 'Lighter', '−', !!E.nextWeight(it.weight, 'down', owned))}<b>${esc(E.lb(it.weight))}</b>${btn('heavier', 'Heavier', '+', up && up !== it.weight)}</div>` : '';
  return `<div class="s-change">${weight}<button class="s-swap" data-run="swap">${ICON.swap}Swap</button></div>`;
}

/** The round counter during an AMRAP, with the score to beat. */
function roundCounter(it) {
  const n = S.state.active.amrap[S.R.index] || 0;
  const rec = E.amrapRecord(S.state.sessions, it.name, it.seconds);
  return `<div class="s-count"><button data-run="round-down" aria-label="One round less"${n ? '' : ' disabled'}>−</button>
      <span role="status"><b>${n}</b> ${n === 1 ? 'round' : 'rounds'}</span>
      <button class="plus" data-run="round-up" aria-label="Count a round">+</button></div>
    ${rec ? `<p class="s-next">Last time <b>${rec.last}</b> · best <b>${rec.best}</b></p>` : ''}`;
}

export function renderRun() {
  if (!S.R) return;
  const focused = runEl.contains(document.activeElement) ? document.activeElement.dataset.run : null;
  const step = S.R.steps[S.R.index];
  const it = itemOf(step);
  const paused = S.R.pausedAt != null;
  const overall = Math.round((S.R.index / S.R.steps.length) * 100);
  const isWork = step.kind === 'work';
  const blockIntro = step.kind === 'intro' && step.section === 'block';
  const amrap = step.section === 'block' && E.isAmrap(it);
  const canChange = step.section === 'block' && !blockIntro && !amrap;
  const phase = isWork ? step.label : step.kind === 'intro' ? 'Up next' : step.label;

  const head = blockIntro
    ? `<div class="s-head"><div><div class="s-name">${esc(blockTitle(S.state.active.snapshot.blocks[step.block]))}</div><div class="s-meta">${step.rounds > 1 ? plural(step.rounds, 'round') : E.clock(S.R.flat.filter((f) => f.section === 'block' && f.block === step.block).reduce((a, f) => a + f.item.seconds, 0))}</div></div></div>
       <ul class="s-list ${S.R.flat.filter((f) => f.section === 'block' && f.block === step.block).length > 6 ? 'many' : ''}">${S.R.flat.filter((f) => f.section === 'block' && f.block === step.block)
        .map((f) => `<li>${esc(f.item.name)}${f.item.weight ? ` · ${E.lb(f.item.weight)}` : ''} · ${E.clock(f.item.seconds)}</li>`).join('')}</ul>`
    : `<div class="s-head"><div>
        <div class="s-name">${esc(it.name)}</div>
        <div class="s-meta">${[it.weight && !canChange ? E.lb(it.weight) : '', it.kind === 'dynamic' ? `${it.reps} reps` : '', it.muscles.map((m) => E.MUSCLES[m].name).join(', ')].filter(Boolean).map(esc).join(' · ')}</div>
      </div></div>
      ${it.cue ? `<p class="s-cue">${esc(it.cue)}</p>` : ''}
      ${canChange ? changeRow(it) : ''}`;

  const side = step.side ? `<span class="side ${step.side}">${sideWord(step.side)}</span>` : '';
  const roundWord = step.section === 'block' ? 'Round' : 'Set';
  const repLine = step.rounds > 1 || (step.rounds && step.side) ? `<div class="s-rep"><span>${roundWord} ${step.round} of ${step.rounds}</span>${side}</div>` : '';

  let next = '';
  const nw = isWork ? nextWork(S.R.index) : null;
  if (isWork && nw && nw.ex !== step.ex) {
    const n = itemOf(nw);
    next = `<p class="s-next">Then: <b>${esc(n.name)}</b>${n.weight ? ` · ${E.lb(n.weight)}` : ''}</p>`;
  } else if (!isWork && step.kind === 'rest' && step.section === 'block') {
    next = `<p class="s-next">${it.weight ? `Grab the <b>${E.lb(it.weight)}</b> ${E.gearName(it)}` : 'Get set'}</p>`;
  }

  const canSkipAhead = !isWork;
  const note = paused ? `<div class="paused-note">${S.R.reenter ? 'Paused · tap play to continue' : 'Paused'}</div>` : '';

  runEl.innerHTML = `<div class="sheet-inner${amrap && isWork ? ' counting' : ''}">
    <div class="s-top">
      <button data-run="end">End</button>
      <span class="count">${esc(where(step))}</span>
      <span class="elapsed" id="elapsed">${E.clock(S.R.activeMs / 1000)}</span>
    </div>
    <div class="s-bar" aria-hidden="true"><i style="width:${overall}%"></i></div>
    <div class="s-info">${head}</div>
    <div class="s-main">
    <div class="s-stage">
      <div class="ring ${isWork ? 'work' : 'rest'}" role="timer" aria-live="off">
        <svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)"><circle class="track" cx="50" cy="50" r="46"/>
          <circle class="arc" id="arc" cx="50" cy="50" r="46" stroke-dasharray="${RING_C} ${RING_C}" stroke-dashoffset="0"/></g></svg>
        <div class="ring-in"><b id="clock">${step.duration}</b><small>${esc(phase)}</small></div>
      </div>
      ${amrap && isWork ? roundCounter(it) : ''}
      ${repLine}
      ${next}
      ${note}
      ${canSkipAhead && !paused ? `<button class="s-now" data-run="skip">${step.kind === 'rest' ? 'Skip rest' : 'Start now'}</button>` : ''}
    </div>
    <div class="controls">
      <button class="ctl" data-run="back" aria-label="Back"><i>${ICON.back}</i>Back</button>
      <button class="ctl main" data-run="${paused ? 'resume' : 'pause'}" aria-label="${paused ? 'Resume' : 'Pause'}"><i>${paused ? ICON.play : ICON.pause}</i></button>
      <button class="ctl" data-run="skip" aria-label="Skip"><i>${ICON.skip}</i>Skip</button>
    </div>
    </div>
  </div>`;
  const again = focused && runEl.querySelector(`[data-run="${focused}"]:not(:disabled)`);
  if (again) again.focus({ preventScroll: true });
  const elapsed = S.R.reenter ? 0 : (paused ? S.R.pausedAt : Date.now()) - S.R.stepStart;
  updateClock(step.duration * 1000 - elapsed, step.duration * 1000);
}

export function updateClock(remaining, total) {
  const clock = document.getElementById('clock');
  const arc = document.getElementById('arc');
  const s = Math.max(0, Math.ceil(remaining / 1000));
  if (clock) {
    clock.textContent = s >= 60 ? E.clock(s) : String(s);
    clock.classList.toggle('long', s >= 60); // m:ss needs a smaller size to stay inside the ring
  }
  if (arc) arc.setAttribute('stroke-dashoffset', String(RING_C * Math.min(1, Math.max(0, 1 - remaining / total))));
}

runEl.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-run]');
  if (!el || !S.R) return;
  switch (el.dataset.run) {
    case 'pause': pause(); break;
    case 'resume': resume(); break;
    case 'back': back(); break;
    case 'skip': skip(); break;
    case 'lighter': changeWeight('down'); break;
    case 'heavier': changeWeight('up'); break;
    case 'swap': openRunSwap(); break;
    case 'round-up': countRound(1); break;
    case 'round-down': countRound(-1); break;
    case 'end': {
      const wasPaused = S.R.pausedAt != null;
      pause();
      if (confirm('End this workout? What you’ve done so far is saved to your log.')) finish('ended');
      else if (!wasPaused) resume();
      break;
    }
  }
});
