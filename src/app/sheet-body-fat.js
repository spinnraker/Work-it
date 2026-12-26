// Body fat: the card in the Log, and the sheet to add a reading and see them all.

import * as E from '../engine/index.js';
import { esc, plural, shortDate, today } from './helpers.js';
import { chart } from './sheet-progress.js';
import { S } from './store.js';

/** "3.8 points down since Tue, Dec 22" */
function sinceFirst(list) {
  if (list.length < 2) return 'Your first reading. Add one every week or so.';
  const d = Math.round((list[list.length - 1].value - list[0].value) * 10) / 10;
  const since = `since ${shortDate(list[0].date)}`;
  return d ? `${plural(Math.abs(d), 'point')} ${d < 0 ? 'down' : 'up'} ${since}` : `No change ${since}`;
}

export function bodyFatCard() {
  const list = S.state.bodyFat;
  const last = list[list.length - 1];
  return `<div class="log-card">
    <div class="log-card-head"><span class="section-label">Body fat</span>
      <button class="btn small ghost" data-action="body-fat">${last ? '+ Add reading' : '+ Add body fat'}</button></div>
    ${last ? `<div class="log-card-num"><b>${last.value}%</b> ${esc(shortDate(last.date))}</div>` : ''}
    <p class="hint">${last ? esc(sinceFirst(list)) : 'Type in the percentage from your scale to see how it changes.'}</p>
  </div>`;
}

export function bodyFatSheet() {
  const x = S.sheet.draft;
  const list = S.state.bodyFat;
  const rows = list.slice().reverse().map((r) => `<button class="row-btn" data-action="body-fat-delete" data-date="${esc(r.date)}" aria-label="Delete ${r.value}% on ${esc(shortDate(r.date))}"><b>${r.value}%</b><span>${esc(shortDate(r.date))} ×</span></button>`).join('');
  return `<div class="sheet-top"><button data-action="close">Close</button><button class="done" data-action="body-fat-save">Save</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Body fat</h1>
    <label class="field"><span>Body fat %</span><input type="text" inputmode="decimal" data-field="value" value="${esc(x.value)}" placeholder="e.g. 32.5" maxlength="6" autocomplete="off"></label>
    <label class="field"><span>Date</span><input type="date" data-field="date" value="${esc(x.date)}" max="${today()}"></label>
    <p class="hint">Scales swing a point or more with hydration. Measure at the same time of day and go by the trend.</p>
    ${list.length > 1 ? chart(E.fatProgress(list)) : ''}
    ${list.length ? `<div class="section-label">${plural(list.length, 'reading')}</div><div class="rows">${rows}</div>` : ''}`;
}
