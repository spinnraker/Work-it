// What every button does. Buttons say what they do with data-action="…";
// the handlers live in actions-*.js, grouped by area.

import { appActions } from './actions-app.js';
import { exerciseActions } from './actions-exercises.js';
import { programActions } from './actions-program.js';
import { routineActions } from './actions-routines.js';
import { syncActions } from './actions-sync.js';
import { weekActions } from './actions-week.js';

const HANDLERS = { ...appActions, ...exerciseActions, ...routineActions, ...programActions, ...weekActions, ...syncActions };

export function handle(el) {
  const ds = el.dataset;
  const b = ds.b != null ? Number(ds.b) : -1;
  const i = ds.i != null ? Number(ds.i) : -1;
  const run = HANDLERS[ds.action];
  if (run) run({ el, ds, b, i });
}
