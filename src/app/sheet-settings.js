// Settings: sounds, voice, data and version.

import * as E from '../engine/index.js';
import { hasSpeech, pickVoice, voiceList, voiceQuality } from './audio.js';
import { lastBackupLabel } from './backup.js';
import { esc } from './helpers.js';
import { syncLabel } from './sheet-sync.js';
import { seg, stepper } from './sheets.js';
import { S } from './store.js';

// ----- settings -----

export function voiceFields(s) {
  if (!hasSpeech()) return '<p class="hint">This browser can’t speak.</p>';
  const list = voiceList();
  const cur = pickVoice(s.voiceName);
  const best = list[0];
  const rows = list.slice(0, 12).map((v) => {
    const on = cur && v.name === cur.name;
    const q = voiceQuality(v);
    return `<button class="row-btn voice-row" data-action="pick-voice" data-value="${esc(v.name)}" aria-pressed="${on}">
      <b>${esc(v.name.replace(/ \((Premium|Enhanced)\)$/i, ''))}${q ? ` <em>${q}</em>` : ''}</b><span>${on ? '✓' : esc(v.lang)}</span></button>`;
  }).join('');
  const premium = list.some((v) => voiceQuality(v) === 'Premium');
  const RATES = [[0.9, 'Calm'], [1, 'Normal'], [1.1, 'Brisk']];
  const rate = RATES.reduce((a, [v]) => (Math.abs(v - s.voiceRate) < Math.abs(a - s.voiceRate) ? v : a), 1);
  return `<div class="field"><span>Which voice</span>
      <div class="rows voices">${rows || '<p class="hint">Loading voices…</p>'}</div>
      ${s.voiceName && best && s.voiceName !== best.name ? '' : '<p class="hint">Using the best voice on this phone.</p>'}
      ${premium ? '' : `<p class="hint"><b>For a premium voice on iPhone:</b> Settings → Accessibility → Spoken Content → Voices → English, pick a voice marked <b>Premium</b> (e.g. Ava, Zoe or Evan) and download it. Then come back here and choose it.</p>`}</div>
    <div class="field"><span>Voice speed</span>${seg('voiceRate', rate, RATES)}
      <div class="form-actions" style="margin-top:14px"><button class="btn ghost block" data-action="test-voice">Test voice</button></div></div>`;
}

function gearField(kind, label, choices, owned) {
  const all = [...new Set([...choices, ...owned])].sort((a, b) => a - b);
  return `<div class="field"><span>${label} (lb)</span>
    <div class="chips">${all.map((w) => `<button class="chip" data-action="gear" data-kind="${kind}" data-value="${w}" aria-pressed="${owned.includes(w)}">${esc(String(w))}</button>`).join('')}</div></div>`;
}

export function settingsSheet() {
  const s = S.state.settings;
  return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
    <h1 id="sheet-title" class="detail-name" tabindex="-1">Settings</h1>
    <div class="field"><span>Sounds</span>${seg('tones', s.tones ? 'on' : 'off', [['on', 'On'], ['off', 'Off']])}
      <p class="hint">Ticks count down the last 3 seconds. A long high tone starts each interval, a falling pair ends it. Two blips at halfway, a rising pair for a new round, two low taps to switch sides.</p></div>
    <div class="field"><span>With music</span>${seg('audioMode', s.audioMode, [['mix', 'Play over music'], ['silent', 'Play on silent']])}
      <p class="hint">${s.audioMode === 'mix'
        ? '<b>Play over music:</b> your music keeps playing and the cues play on top. On iPhone, flip the side switch to ring (no orange showing) or the cues are muted.'
        : '<b>Play on silent:</b> cues play even with the side switch on silent, but iPhone pauses your music during a workout. It comes back when you finish.'}
      iPhone only lets a web app do one or the other.</p>
      <div class="form-actions" style="margin-top:14px"><button class="btn ghost block" data-action="test-sound">Test sound</button></div></div>
    <div class="field"><span>Voice</span>${seg('voice', s.voice ? 'on' : 'off', [['on', 'On'], ['off', 'Off']])}
      <p class="hint">Announces the next exercise by name: during rests, 6 seconds before back-to-back moves switch, and at the start of each block.</p></div>
    ${s.voice ? voiceFields(s) : ''}
    <div class="section-label">Your weights</div>
    ${gearField('dumbbells', 'Dumbbells', E.DUMBBELL_CHOICES, s.dumbbells)}
    ${gearField('kettlebells', 'Kettlebells', E.KETTLEBELL_CHOICES, s.kettlebells)}
    <p class="hint">Weights only move between the ones you have: the arrows, the 4-week nudge and the after-workout ratings. At your heaviest, intervals get 5 seconds longer instead.</p>
    <div class="field"><span>Dynamic stretch pace</span>${stepper('repSeconds', s.repSeconds, 'pace', 2, 6, (v) => `${v} s per rep`)}</div>
    <div class="section-label">Data</div>
    <div class="rows">
      <button class="row-btn" data-action="sync">Sync between devices <span>${esc(syncLabel())}</span></button>
      <button class="row-btn" data-action="export">Export backup <span>${esc(lastBackupLabel())}</span></button>
      <button class="row-btn" data-action="import">Import backup <span>Replaces data</span></button>
    </div>
    <div class="section-label">About</div>
    <div class="rows">
      <div class="row-btn" style="cursor:default"><b>Version</b><span id="version">${esc(E.VERSION)} · ${esc(E.fromKey(E.RELEASED).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))}</span></div>
      <button class="row-btn" data-action="check-update">Check for updates <span>${S.updateReady ? 'Ready to install' : ''}</span></button>
    </div>
    <p class="hint" style="margin-top:20px">Everything stays on this device unless you turn on sync. No account.</p>`;
}
