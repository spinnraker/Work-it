// Sync between devices, through a file in a private GitHub repository of your
// own. Off until you connect it in Settings. The repository name and key are
// kept on this device only, apart from the saved data, so they're never in a
// backup or in the shared file.

import * as E from '../engine/index.js';
import { today } from './helpers.js';
import { renderSheet } from './sheets.js';
import { STORE } from './base.js';
import { S, save } from './store.js';
import { toast } from './toast.js';
import { render } from './views.js';

const KEY = 'workit:sync';
const FILE = 'work-it-sync.json';
const API = 'https://api.github.com/repos/';

/** { repo, token, base, seen, times, last, error, stuck }, or null when off. */
let meta = null;
try { meta = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* unreadable: off */ }
if (!meta || !meta.repo || !meta.token) meta = null;

let running = false;
let applying = false;
let timer = null;

export const syncInfo = () => meta && { repo: meta.repo, last: meta.last, error: meta.error, stuck: meta.stuck, running };

function saveMeta() {
  try {
    if (meta) localStorage.setItem(KEY, JSON.stringify(meta)); else localStorage.removeItem(KEY);
  } catch (e) { /* storage full: the worst case is comparing with an older sync */ }
}

/** Before the saved data is loaded: is this version about to upgrade it? If so, save right after loading. */
export function beforeLoad() {
  if (!meta || !meta.base) return false;
  try {
    const raw = JSON.parse(localStorage.getItem(STORE));
    if (!raw || !raw.days || raw.seedVersion >= E.SEED_VERSION) return false;
    Object.assign(meta, E.afterUpgrade(raw, meta, Date.now()));
    saveMeta();
    return true;
  } catch (e) { return false; } // unreadable: load() deals with it
}

// ---------- GitHub ----------

/** A problem to show. `stuck`: it won't fix itself, so the Workout tab says so too. */
class SyncError extends Error {
  constructor(message, stuck = false) { super(message); this.stuck = stuck; }
}

async function call(m, path, opts = {}) {
  let res;
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 30000);
  try {
    res = await fetch(`${API}${m.repo}${path}`, {
      ...opts, cache: 'no-store', signal: stop.signal,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${m.token}` },
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) throw new SyncError('GitHub didn’t accept the key. It may have expired or been mistyped.', true);
    if (res.status === 429 || (res.status === 403 && /rate limit/i.test(body.message || ''))) throw new SyncError('GitHub is busy. It’ll try again later.');
    if (res.status >= 500) throw new SyncError('GitHub isn’t responding. It’ll try again later.');
    return { status: res.status, body };
  } catch (e) {
    if (e instanceof SyncError) throw e;
    throw new SyncError('No connection. It’ll sync when you’re back online.');
  } finally { clearTimeout(t); }
}

const encode = (text) => {
  const bytes = new TextEncoder().encode(text);
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(out);
};
const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

/** Workouts and body fat never go to a public repository. Checked on every sync, before anything is sent. */
async function checkPrivate(m) {
  const { status, body } = await call(m, '');
  if (status !== 200) throw new SyncError(`Can’t find ${m.repo}, or the key doesn’t open it.`, true);
  if (body.private !== true) throw new SyncError(`${m.repo} is public. Make it private first; nothing was sent.`, true);
}

/** The shared copy: { sha, state, times }, or null if there isn't one yet. */
async function pull(m) {
  const { status, body } = await call(m, `/contents/${FILE}`);
  if (status === 404) return null;
  if (status !== 200) throw new SyncError('The key can’t read that repository. Give it Contents: Read and write.', true);
  let text = body.encoding === 'base64' ? body.content : '';
  if (!text) { // over 1 MB: GitHub sends it separately
    const blob = await call(m, `/git/blobs/${body.sha}`);
    if (blob.status !== 200) throw new SyncError('Couldn’t read the shared copy. It’ll try again later.');
    text = blob.body.content;
  }
  let file;
  try { file = JSON.parse(decode(text)); } catch (e) { file = null; }
  if (!file || !file.state || !file.state.days) throw new SyncError(`${FILE} in ${m.repo} can’t be read, so it was left alone.`, true);
  // A newer version may save things this one would drop.
  if (E.newerVersion(file.version, E.VERSION)) throw new SyncError('Your other device has a newer Work it. Update this one: Settings → Check for updates.', true);
  const { state, dropped } = E.normalize(file.state);
  if (dropped) throw new SyncError('Part of the shared copy can’t be read, so it was left alone.', true);
  return { sha: body.sha, state, times: file.times || {} };
}

/** Send the combined copy. False if the other device got there first. */
async function push(m, units, times, sha) {
  const shared = E.fromUnits(units, E.freshState());
  const content = encode(JSON.stringify({ app: 'work-it', version: E.VERSION, times, state: shared }));
  const { status } = await call(m, `/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message: 'Sync', content, ...(sha ? { sha } : {}) }) });
  if (status === 200 || status === 201) return true;
  if (status === 409 || status === 422) return false;
  throw new SyncError('The key can’t save to that repository. Give it Contents: Read and write.', true);
}

// ---------- syncing ----------

/** Not while you're working out or in the middle of an edit. */
const busy = () => !!(S.R || S.drag || (S.sheet && !['sync', 'settings'].includes(S.sheet.type)));

/** Note which units changed since last looked at. */
function stamp(m) {
  const units = E.toUnits(S.state);
  const now = E.prints(units);
  m.times = E.stampChanges(m.seen, now, m.times, Date.now());
  m.seen = now;
  return units;
}

/** One sync. Returns false if it has to wait until you're done with something. */
async function run(m, onJoin) {
  await checkPrivate(m);
  for (let tries = 0; tries < 4; tries++) {
    const remote = await pull(m);
    if (remote && !m.base && onJoin && !onJoin()) throw new SyncError('Not connected');
    if (busy()) return false;
    // From here to the save nothing waits, so nothing can change in between.
    const units = stamp(m);
    if (E.lostLog(units, m.base)) { m.base = null; m.times = {}; }
    let out = { units, times: m.times };
    if (remote) {
      const theirs = E.toUnits(remote.state);
      const theirPrints = E.prints(theirs);
      out = E.mergeUnits(units, theirs, m.base, m.times, remote.times);
      const mixed = E.prints(out.units);
      if (!E.samePrints(mixed, m.seen)) {
        S.state = E.fromUnits(out.units, S.state);
        if (S.state.week.picked !== today()) E.syncWeek(S.state, today(), true);
        applying = true;
        save();
        applying = false;
        render();
        m.seen = E.prints(E.toUnits(S.state));
      }
      m.times = out.times;
      m.base = theirPrints; // this device now has everything the shared copy had
      if (m === meta) saveMeta();
      if (E.samePrints(mixed, theirPrints)) return true;
    }
    if (await push(m, out.units, out.times, remote && remote.sha)) {
      m.base = E.prints(E.toUnits(E.fromUnits(out.units, E.freshState())));
      return true;
    }
  }
  throw new SyncError('Your other device is syncing too. It’ll try again later.');
}

function showStatus() {
  if (S.sheet && ['sync', 'settings'].includes(S.sheet.type)) renderSheet();
}

/** Sync now if it's on. Quiet unless `say`. */
export async function syncNow(say = false) {
  if (!meta || running) return;
  clearTimeout(timer);
  timer = null;
  if (busy()) { later(10000); return; }
  running = true;
  showStatus();
  const m = meta;
  const wasStuck = m.stuck;
  try {
    const done = await run(m);
    if (!done) later(10000);
    else Object.assign(m, { last: Date.now(), error: null, stuck: false });
  } catch (e) {
    const known = e instanceof SyncError;
    if (!known) console.error(e);
    Object.assign(m, { error: known ? e.message : 'Something went wrong. Your data on this device is safe.', stuck: known ? e.stuck : true });
  }
  running = false;
  if (m !== meta) return; // turned off meanwhile
  saveMeta();
  showStatus();
  if (wasStuck !== m.stuck && !S.R && !S.sheet) render();
  if (say) toast(m.error ? 'Sync didn’t work' : 'Synced');
}

function later(ms) {
  if (!meta) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = null; syncNow(); }, ms);
}

/** Connect to a repository and sync for the first time. Nothing is kept if it fails. Returns an error message or null. */
export async function connect(repo, token) {
  if (running) return 'Still working on it';
  running = true;
  const m = { repo, token, base: null, seen: E.prints(E.toUnits(S.state)), times: {}, last: null, error: null, stuck: false };
  let asked = false;
  const join = () => asked || (asked = confirm('Found data from your other device. Workouts, swims and body fat from both will be combined. Routines, weights and settings will come from the other device. Continue?'));
  let error = null;
  try {
    if (!await run(m, join)) error = 'Finish what’s open first, then try again.';
  } catch (e) {
    if (!(e instanceof SyncError)) console.error(e);
    error = e instanceof SyncError ? e.message : 'Something went wrong. Your data on this device is safe.';
  }
  running = false;
  if (error) return error;
  m.last = Date.now();
  meta = m;
  saveMeta();
  return null;
}

/** Turn off and forget the key. The data stays, here and in the repository. */
export function disconnect() {
  meta = null;
  clearTimeout(timer);
  saveMeta();
}

/** After restoring a backup: what it lacks is missing, not deleted, and its routines and settings count as new. */
export function afterRestore() {
  if (!meta) return;
  const now = Date.now();
  meta.base = {};
  meta.seen = E.prints(E.toUnits(S.state));
  meta.times = Object.fromEntries(Object.keys(meta.seen).filter((k) => !k.startsWith('s:')).map((k) => [k, now]));
  saveMeta();
  later(1000);
}

// ---------- when ----------

window.addEventListener('workit:saved', () => { if (meta && !applying) later(4000); });
window.addEventListener('online', () => syncNow());
document.addEventListener('visibilitychange', () => {
  // Coming back: get the other device's changes. Leaving: send any that are waiting.
  if (!document.hidden || timer) syncNow();
});
