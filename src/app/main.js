// Work it: start-up. Loads the saved data, wires up every listener, and draws
// the first screen. Each module under src/app/ is one part of the app; the
// pure logic they share lives in src/engine/.

import * as E from '../engine/index.js';
import { today } from './helpers.js';
import { S, load, save } from './store.js';
import { toast } from './toast.js';
import { render } from './views.js';

import './events.js';   // taps, typing, keys, background
import './drag.js';     // drag to reorder
import './run-view.js'; // workout screen controls
import './backup.js';    // save warning
import { beforeLoad, syncNow } from './sync.js'; // sync between devices
import './updates.js';  // service worker and update banner

const upgraded = beforeLoad();
S.state = load();
S.lastToday = today();
if (E.syncWeek(S.state, today()) || upgraded) save();
S.calMonth = today().slice(0, 7);
// For checking the app from the browser console (and the test scripts).
window.WorkEngine = E;

render();
if (S.state.active && S.state.active.date === today()) toast('Workout in progress · tap Resume');
syncNow();
