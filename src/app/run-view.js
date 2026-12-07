// Drawing the workout screen and its controls.

import * as E from '../engine/index.js';
import { ICON, RING_C, SEC_NAME, runEl } from './base.js';
import { blockTitle, esc, plural } from './helpers.js';
import { back, finish, itemOf, pause, resume, sideWord, skip } from './runner.js';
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

export function renderRun() {
  if (!S.R) return;
  const step = S.R.steps[S.R.index];
  const it = itemOf(step);
  const paused = S.R.pausedAt != null;
  const overall = Math.round((S.R.index / S.R.steps.length) * 100);
  const isWork = step.kind === 'work';
  const blockIntro = step.kind === 'intro' && step.section === 'block';
  const phase = isWork ? step.label : step.kind === 'intro' ? 'Up next' : step.label;

  const head = blockIntro
    ? `<div class="s-head"><div><div class="s-name">${esc(blockTitle(S.state.active.snapshot.blocks[step.block]))}</div><div class="s-meta">${step.rounds > 1 ? plural(step.rounds, 'round') : E.clock(S.R.flat.filter((f) => f.section === 'block' && f.block === step.block).reduce((a, f) => a + f.item.seconds, 0))}</div></div></div>
       <ul class="s-list ${S.R.flat.filter((f) => f.section === 'block' && f.block === step.block).length > 6 ? 'many' : ''}">${S.R.flat.filter((f) => f.section === 'block' && f.block === step.block)
        .map((f) => `<li>${esc(f.item.name)}${f.item.weight ? ` · ${E.lb(f.item.weight)}` : ''} · ${E.clock(f.item.seconds)}</li>`).join('')}</ul>`
    : `<div class="s-head"><div>
        <div class="s-name">${esc(it.name)}</div>
        <div class="s-meta">${[it.weight ? E.lb(it.weight) : '', it.kind === 'dynamic' ? `${it.reps} reps` : '', it.muscles.map((m) => E.MUSCLES[m].name).join(', ')].filter(Boolean).map(esc).join(' · ')}</div>
      </div></div>
      ${it.cue ? `<p class="s-cue">${esc(it.cue)}</p>` : ''}`;

  const side = step.side ? `<span class="side ${step.side}">${sideWord(step.side)}</span>` : '';
  const roundWord = step.section === 'block' ? 'Round' : 'Set';
  const repLine = step.rounds > 1 || (step.rounds && step.side) ? `<div class="s-rep"><span>${roundWord} ${step.round} of ${step.rounds}</span>${side}</div>` : '';

  let next = '';
  const nw = isWork ? nextWork(S.R.index) : null;
  if (isWork && nw && nw.ex !== step.ex) {
    const n = itemOf(nw);
    next = `<p class="s-next">Then: <b>${esc(n.name)}</b>${n.weight ? ` · ${E.lb(n.weight)}` : ''}</p>`;
  } else if (!isWork && step.kind === 'rest' && step.section === 'block') {
    next = `<p class="s-next">${it.weight ? `Grab the <b>${E.lb(it.weight)}</b> dumbbells` : 'Get set'}</p>`;
  }

  const canSkipAhead = !isWork;
  const note = paused ? `<div class="paused-note">${S.R.reenter ? 'Paused · tap play to continue' : 'Paused'}</div>` : '';

  runEl.innerHTML = `<div class="sheet-inner">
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
    case 'end': {
      const wasPaused = S.R.pausedAt != null;
      pause();
      if (confirm('End this workout? What you’ve done so far is saved to your log.')) finish('ended');
      else if (!wasPaused) resume();
      break;
    }
  }
});
