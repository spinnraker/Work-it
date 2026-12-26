// Block, warm-up / cool-down, after-workout review and past workout sheets.

import * as E from '../engine/index.js';
import { SEC_NAME } from './base.js';
import { CARDIO_KINDS, day, esc, longDate, minutes, plural, today } from './helpers.js';
import { closeSheet, seg, stepper } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';

// ----- block -----

export function blockSheet() {
  const x = S.sheet.draft;
  const n = day().blocks[S.sheet.b].items.length;
  return `<div class="sheet-top"><button data-action="close">Cancel</button><button class="done" data-action="save-block">Save</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">${esc(x.name.trim() || `Block ${S.sheet.b + 1}`)}</h1>
    <p class="lead">${n > 1 ? `A circuit: each of the ${n} exercises once per round.` : 'One exercise, repeated each round.'}</p>
    <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(x.name)}" placeholder="Timed intervals" maxlength="40" autocomplete="off"></label>
    <div class="field"><span>Rounds</span>${stepper('rounds', x.rounds, 'rounds', 1, 8)}</div>
    ${n > 1 ? `<div class="field"><span>Rest between exercises</span>${stepper('rest', x.rest, 'rest', 0, 60, (v) => (v ? E.clock(v) : 'None'))}</div>` : ''}
    <div class="field"><span>Rest between rounds</span>${stepper('roundRest', x.roundRest, 'round rest', 0, 180, (v) => (v ? E.clock(v) : 'None'))}</div>
    <div class="field"><span>Every interval in this block</span>${stepper('allSeconds', x.allSeconds, 'time', 15, 3600, (v) => `${E.clock(v)} each`)}
      <p class="hint" style="text-align:center">${x.allTouched ? 'Will set all of them' : 'Leave as is to keep each exercise’s own time'}</p></div>
    <div class="detail-actions">
      <button class="link" data-action="block-move" data-delta="-1" ${S.sheet.b === 0 ? 'disabled' : ''}>Move up</button>
      <button class="link" data-action="block-move" data-delta="1" ${S.sheet.b >= day().blocks.length - 1 ? 'disabled' : ''}>Move down</button>
      <button class="link danger" data-action="block-remove">Delete block</button>
    </div>`;
}

// ----- warm-up / cool-down -----

export function sectionSheet() {
  return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">${SEC_NAME[S.sheet.sec]}</h1>
    <p class="lead">${S.sheet.sec === 'warmup' ? 'Stretches before the intervals. Always part of the workout.' : 'Stretches after the workout, picked for the muscles this day works. Always part of the workout.'}</p>
    <div class="form-actions"><button class="btn ghost block" data-action="add-to" data-value="${S.sheet.sec}">Add a stretch</button></div>`;
}

// ----- after a workout -----

export function reviewSheet() {
  const s = S.state.sessions.find((x) => x.id === S.sheet.id);
  if (!s) return '';
  const x = S.sheet.draft;
  const d = S.state.days[s.dayId];
  const rated = E.ratedResults(s, d);
  const intervals = s.results.filter((r) => r.section === 'block').reduce((a, r) => a + r.done, 0);
  const rows = rated.map((r, i) => `<div class="rate">
      <div class="rate-head"><div><b>${esc(r.name)}</b><span>${r.weight ? esc(E.lb(r.weight)) : 'Bodyweight'} · ${r.done} of ${r.target}</span></div></div>
      ${seg(`rate-${i}`, x.ratings[r.id] || '', [['easy', '3+ left'], ['right', '1–2 left'], ['hard', 'Too hard']])}
    </div>`).join('');
  const before = S.state.sessions.filter((y) => y.id !== s.id && y.startedAt < s.startedAt);
  const amraps = s.results.filter((r) => r.section === 'block' && E.isAmrap(r) && (r.done > 0 || r.rounds != null)).map((r) => {
    const n = x.rounds[r.id] != null ? x.rounds[r.id] : r.rounds;
    if (n != null) x.rounds[r.id] = n;
    const rec = E.amrapRecord(before, r.name, r.seconds);
    const note = !rec ? '' : n > rec.best ? `New best. It was ${rec.best}.` : `Last time ${rec.last} · best ${rec.best}`;
    return `<div class="field"><span>AMRAP rounds</span>${stepper(`rounds:${esc(r.id)}`, n || 0, 'rounds', 0, 999, (v) => (n == null ? 'Not counted' : plural(v, 'round')))}
      <p class="hint" style="text-align:center">${esc(r.name.replace(/^AMRAP:?\s*/i, ''))}${note ? `<br>${note}` : ''}</p></div>`;
  }).join('');
  return `<div class="sheet-top"><button data-action="close">Skip</button><button class="done" data-action="save-review">Save</button></div>
    <div class="date" style="margin-top:20px">${esc(s.dayName)}</div>
    <h1 id="sheet-title" tabindex="-1">${s.status === 'completed' ? 'Workout done' : 'Ended early'}</h1>
    <div class="stats">
      <div class="stat"><b>${minutes(s.durationSec).replace(' min', '')}</b><small>Minutes</small></div>
      <div class="stat"><b>${intervals}</b><small>Intervals</small></div>
      <div class="stat"><b>${s.completionPct}%</b><small>Done</small></div>
    </div>
    ${amraps}
    ${/* logged before 1.47, when there was a Bodyweight only switch */ !rows && / · Bodyweight$/.test(s.dayName) ? '<p class="hint" style="margin-top:20px">Bodyweight-only workouts aren’t rated, so your weights stay as they are.</p>' : ''}
    ${rows ? `<div class="section-label">Reps left in the tank?</div>
    <p class="hint">At the end of each interval, how many more could you have done with good form? For building muscle, aim for 1–2. The app adjusts for next time: 3+ left goes up a dumbbell now, 1–2 left twice in a row goes up, too hard twice in a row goes down. Bodyweight moves get 5 seconds more or less.</p>
    <div class="rows" style="border-top:0">${rows}</div>` : ''}
    <label class="field"><span>Note</span><textarea data-field="note" rows="3" placeholder="Anything to remember for next time">${esc(x.note)}</textarea></label>`;
}

export function saveReview() {
  const s = S.state.sessions.find((x) => x.id === S.sheet.id);
  if (!s) { closeSheet(); return; }
  const d = S.state.days[s.dayId];
  const all = d ? d.blocks.flatMap((b) => b.items) : [];
  const earlier = S.state.sessions.filter((x) => x.id !== s.id && x.startedAt < s.startedAt);
  // Load changes apply once, when a workout is first rated (not when a rating is edited later).
  const apply = !s.reviewed;
  for (const r of s.results) {
    const rating = S.sheet.draft.ratings[r.id];
    if (!rating || r.section !== 'block' || !E.rateable(d, r.id)) continue;
    r.rating = rating;
    const it = all.find((y) => y.id === r.id);
    if (!it || !apply) continue;
    const c = E.loadChange(it, rating, earlier, S.state.settings);
    if (!c) continue;
    it.weight = c.weight;
    it.seconds = c.seconds;
    it.trend = null;
    it.holdUntil = null;
    r.change = { dir: c.dir, weight: c.weight, seconds: c.seconds };
  }
  for (const r of s.results) if (S.sheet.draft.rounds[r.id] != null) r.rounds = S.sheet.draft.rounds[r.id];
  s.note = S.sheet.draft.note.trim();
  s.reviewed = true;
  const up = E.checkLevel(S.state, today());
  save();
  closeSheet();
  const ups = s.results.filter((r) => r.change && r.change.dir === 'up').length;
  const downs = s.results.filter((r) => r.change && r.change.dir === 'down').length;
  const msg = ups || downs ? `Next time: ${[ups ? `${ups} up` : '', downs ? `${downs} down` : ''].filter(Boolean).join(', ')}` : 'Saved';
  if (up) toast(msg, 'You’ve moved up to Building'); else toast(msg);
}

// ----- past workout -----

export function sessionSheet() {
  const s = S.state.sessions.find((x) => x.id === S.sheet.id);
  if (!s) return '';
  const t = new Date(s.startedAt);
  const time = s.startedAt ? t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
  const RATE = { easy: '3+ left', right: '1–2 left', hard: 'too hard' };
  const changed = (c) => (c ? `${c.dir === 'up' ? '↑' : '↓'} next time ${c.weight ? E.lb(c.weight) : E.clock(c.seconds)}` : '');
  const group = (sec, label) => {
    const rs = s.results.filter((r) => r.section === sec);
    if (!rs.length) return '';
    return `<div class="section-label">${label}</div><div class="results">${rs.map((r) => `<p>${esc(r.name)}<span>${[
      r.weight ? E.lb(r.weight) : '',
      r.rounds != null ? plural(r.rounds, 'round') : '',
      `${r.done}/${r.target}`,
      r.status === 'done' ? '' : r.status,
      r.rating ? RATE[r.rating] : '',
      changed(r.change),
    ].filter(Boolean).map(esc).join(' · ')}</span></p>`).join('')}</div>`;
  };
  return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <div class="date" style="margin-top:20px">${esc(longDate(s.date))}${time ? ` · ${esc(time)}` : ''}</div>
    <h1 id="sheet-title" tabindex="-1">${esc(s.dayName)}</h1>
    <div class="stats">
      <div class="stat"><b>${minutes(s.durationSec).replace(' min', '')}</b><small>Minutes</small></div>
      <div class="stat"><b>${s.results.filter((r) => r.section === 'block').reduce((a, r) => a + r.done, 0)}</b><small>Intervals</small></div>
      <div class="stat"><b>${s.completionPct}%</b><small>${s.status === 'completed' ? 'Finished' : 'Ended early'}</small></div>
    </div>
    ${group('warmup', 'Warm-up')}${group('block', 'Timed intervals')}${group('cooldown', 'Cool-down')}
    ${s.note ? `<div class="section-label">Note</div><p class="note">${esc(s.note)}</p>` : ''}
    <div class="detail-actions">
      ${s.reviewed ? '' : '<button class="link" data-action="review">Rate this workout</button>'}
      <button class="link danger" data-action="delete-session">Delete</button>
    </div>`;
}

// ----- add cardio -----

export function cardioSheet() {
  const x = S.sheet.draft;
  return `<div class="sheet-top"><button data-action="close">Cancel</button><button class="done" data-action="save-cardio">Add</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Add cardio</h1>
    <p class="lead">Cardio outside the app counts toward your ${E.CARDIO_GOAL} minutes a week. Rowing in your workouts is counted for you.</p>
    <div class="field"><span>What</span>
      <div class="chips">${CARDIO_KINDS.map(([k, l]) => `<button class="chip" data-action="cardio-kind" data-value="${k}" aria-pressed="${x.kind === k}">${l}</button>`).join('')}</div></div>
    <div class="field"><span>Minutes</span>${stepper('cardioMin', x.minutes, 'minutes', 5, 240, (v) => `${v} min`)}</div>
    <div class="field"><span>When</span>${seg('cardioDay', x.when, [['today', 'Today'], ['yesterday', 'Yesterday']])}</div>`;
}
