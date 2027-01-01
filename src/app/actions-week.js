// Buttons for the weekly schedule and swim days.

import * as E from '../engine/index.js';
import { shortDate, today } from './helpers.js';
import { beginSession } from './runner.js';
import { closeSheet, openSheet, renderSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';
import { render } from './views.js';

function mark(date) {
  if (!S.state.swims.includes(date)) S.state.swims = [...S.state.swims, date].sort();
  save();
  render();
  toast(`Swim done · ${E.dayStreak(E.activeDays(S.state), today())} day streak`);
}

function unmark(date) {
  S.state.swims = S.state.swims.filter((d) => d !== date);
  save();
  render();
}

/** data-action → what it does. Each gets { el, ds: el.dataset, b, i }. */
export const weekActions = {
  week() {
    openSheet({ type: 'week', back: S.sheet });
  },
  'week-on'() {
    Object.assign(S.state.week, { on: true, picked: null });
    E.syncWeek(S.state, today(), true);
    save();
    closeSheet();
    window.scrollTo(0, 0);
    toast('Weekly schedule is on');
  },
  'week-off'() {
    S.state.week.on = false;
    save();
    renderSheet();
    toast('Weekly schedule is off');
  },
  'swim-done'() { mark(today()); },
  'swim-yesterday'() { mark(E.addDays(today(), -1)); },
  'swim-undo'() { unmark(today()); },
  'swim-entry'({ ds }) {
    if (confirm(`Delete the swim on ${shortDate(ds.date)}?`)) unmark(ds.date);
  },
  'row-instead'({ ds }) {
    const d = ds.id === 'intervals' ? E.expressDay(S.state.days.intervals) : E.rowInstead(S.state);
    if (d) beginSession(d);
  },
};
