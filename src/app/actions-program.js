// Buttons for the training level.

import * as E from '../engine/index.js';
import { today } from './helpers.js';
import { closeSheet, openSheet } from './sheets.js';
import { S, save } from './store.js';
import { toast } from './toast.js';
import { render } from './views.js';

function done(msg) {
  E.syncWeek(S.state, today(), true);
  save();
  closeSheet();
  window.scrollTo(0, 0);
  toast(msg);
}

/** data-action → what it does. Each gets { el, ds: el.dataset, b, i }. */
export const programActions = {
  level() {
    if (S.state.program && S.state.program.notice) { S.state.program.notice = false; save(); }
    openSheet({ type: 'program', back: S.sheet });
  },
  'level-ok'() {
    S.state.program.notice = false;
    save();
    render();
  },
  'level-start'() {
    E.startBeginner(S.state, today());
    done('Beginner is on');
  },
  'level-up'() {
    if (!confirm('Move up to Building now? Jumps and hard rowing are easier on you after a few weeks of lifting.')) return;
    E.moveUp(S.state);
    done('Moved up to Building');
  },
  'level-back'() {
    E.startBeginner(S.state, today());
    done('Back on Beginner for at least 2 weeks');
  },
  'level-off'() {
    if (!confirm('Turn off the training level? Your earlier rotation, length and exercises come back. Your log is kept.')) return;
    E.stopProgram(S.state);
    done('Training level is off');
  },
};
