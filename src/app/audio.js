// Tones, the voice, vibration and keeping the screen awake.

import { S } from './store.js';

// ---------- cues: sounds, vibration, screen ----------
//
// No voice: every cue is a short tone, scheduled ahead on the audio clock so
// it lands on time (see E.stepCues).
//
// iPhone gives a web page two choices, and no way to have both:
//   'mix'    (default): an "ambient" audio session. Cues play over your music,
//            but iOS mutes them when the ring/silent switch is on silent.
//   'silent': a "playback" session (on older iOS, a looping silent <audio>
//            holds it). Cues play with the switch on silent, but other
//            audio such as music pauses, because iOS lets one player play at a time.

/** A one-second silent WAV, looped to hold the playback session on older iOS. */
export function silentWav() {
  const rate = 8000;
  const n = rate;
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const str = (o, t) => { for (let k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, n, true);
  for (let k = 0; k < n; k++) v.setUint8(44 + k, 128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

// ---------- voice ----------
//
// Web pages can only use voices installed on the phone. Apple's "Premium"
// and "Enhanced" voices sound far better than the default ones; they're free
// but have to be downloaded once in iOS Settings (see Settings in the app).

// Built-in novelty voices on Apple devices; not useful for exercise cues.
export const NOVELTY = new Set(['Albert', 'Bad News', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Good News', 'Jester',
  'Organ', 'Superstar', 'Trinoids', 'Whisper', 'Wobble', 'Zarvox', 'Deranged', 'Hysterical', 'Pipe Organ', 'Eddy', 'Flo',
  'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley']);
export const hasSpeech = () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';

/** Voices in the phone's language (or English), best-sounding first. */
export function voiceList() {
  if (!hasSpeech()) return [];
  const all = speechSynthesis.getVoices().filter((v) => !NOVELTY.has(v.name.replace(/ \(.*\)$/, '')));
  const lang = (navigator.language || 'en').slice(0, 2).toLowerCase();
  let list = all.filter((v) => v.lang.toLowerCase().startsWith(lang));
  if (!list.length) list = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const rank = (v) => (/premium/i.test(v.name) ? 0 : /enhanced|neural|natural/i.test(v.name) ? 1 : /google|siri/i.test(v.name) ? 2 : 3);
  const local = (v) => (v.lang.toLowerCase() === (navigator.language || '').toLowerCase() ? 0 : 1);
  const seen = new Set();
  return list.filter((v) => !seen.has(v.name) && seen.add(v.name))
    .sort((a, b) => rank(a) - rank(b) || local(a) - local(b) || a.name.localeCompare(b.name));
}

export function voiceQuality(v) {
  return /premium/i.test(v.name) ? 'Premium' : /enhanced|neural|natural/i.test(v.name) ? 'Enhanced' : '';
}

/** The chosen voice, or the best one installed. */
export function pickVoice(name) {
  const list = voiceList();
  return (name && list.find((v) => v.name === name)) || list[0] || null;
}

export const Cues = {
  ctx: null,
  out: null,
  keeper: null,
  tones: true,
  mode: 'mix',
  live: new Set(), // scheduled oscillators, so pause/skip can silence them
  voice: true,
  voiceName: '',
  voiceRate: 1,
  held: [], // iOS drops utterances that get garbage-collected mid-speech
  talk: [], // pending speech timers

  /** Must run inside a tap: iOS only allows audio after a user gesture. */
  unlock(opts) {
    this.tones = opts.tones;
    this.mode = opts.audioMode === 'silent' ? 'silent' : 'mix';
    this.voice = opts.voice !== false;
    this.voiceName = opts.voiceName || '';
    this.voiceRate = opts.voiceRate || 1;
    // iOS only lets a page speak after it has spoken inside a tap.
    if (this.voice && hasSpeech()) {
      try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); } catch (e) { /* no speech */ }
    }
    if (!this.tones) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = this.mode === 'silent' ? 'playback' : 'ambient';
      if (this.mode === 'silent' && !navigator.audioSession) {
        if (!this.keeper) {
          this.keeper = new Audio(silentWav());
          this.keeper.loop = true;
          this.keeper.setAttribute('playsinline', '');
        }
        this.keeper.play().catch(() => {});
      } else if (this.keeper) {
        this.keeper.pause();
      }
    } catch (e) { /* not supported */ }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !this.ctx) {
        this.ctx = new AC({ latencyHint: 'interactive' });
        // Even out loudness so short beeps cut through on a phone speaker.
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.ratio.value = 4;
        this.out = this.ctx.createGain();
        this.out.gain.value = 1;
        this.out.connect(comp).connect(this.ctx.destination);
      }
      this.wake();
      // iOS starts the context only once something plays inside the tap.
      this.beep(440, 20, 0, 0.0002);
    } catch (e) { /* no audio */ }
  },
  /** iOS suspends ("interrupts") the context after calls, Siri or other apps. */
  wake() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },
  /** End of a workout: hand the audio session back. */
  release() {
    this.cancel();
    if (this.keeper) this.keeper.pause();
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* ignore */ }
  },
  beep(freq, ms, delay = 0, vol = 0.5) {
    if (!this.tones || !this.ctx) return;
    try {
      const t = this.ctx.currentTime + Math.max(0, delay);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle'; // brighter than a sine, still soft
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.setValueAtTime(vol, t + Math.max(0.012, ms / 1000 - 0.06));
      g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(this.out || this.ctx.destination);
      o.onended = () => { this.live.delete(o); g.disconnect(); };
      this.live.add(o);
      o.start(t);
      o.stop(t + ms / 1000 + 0.02);
    } catch (e) { /* ignore */ }
  },
  /** Silence everything scheduled (pause, skip, back, end): tones and speech. */
  cancel() {
    for (const o of this.live) { try { o.onended = null; o.stop(); o.disconnect(); } catch (e) { /* already done */ } }
    this.live.clear();
    this.talk.forEach(clearTimeout);
    this.talk = [];
    if (hasSpeech()) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  },
  say(text) {
    if (!this.voice || !hasSpeech() || !text) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice(this.voiceName);
      // If the voice can't be used, speak with the default one rather than not at all.
      if (v) { try { u.voice = v; u.lang = v.lang; } catch (e) { /* default voice */ } }
      u.rate = this.voiceRate;
      u.volume = 1;
      this.held.push(u);
      if (this.held.length > 20) this.held.shift();
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  },
  /** Schedule speech from E.stepSpeech: [{ at: seconds from now, text }]. */
  speak(list) {
    if (!this.voice) return;
    for (const { at, text } of list) {
      if (at < 0.05) this.say(text);
      else this.talk.push(setTimeout(() => this.say(text), at * 1000));
    }
  },
  /** Schedule cues from E.stepCues: [{ at: seconds from now, cue }]. */
  play(list) {
    if (!this.tones || !this.ctx) return;
    this.wake();
    for (const { at, cue } of list) if (this[cue]) this[cue](at);
  },
  buzz(p, d = 0) {
    if (!this.tones || !navigator.vibrate) return;
    if (d > 0.05) setTimeout(() => navigator.vibrate(p), d * 1000); else navigator.vibrate(p);
  },
  // Phone speakers are weak below ~500 Hz, so every cue sits above that.
  go(d = 0) { this.beep(1319, 380, d, 0.7); this.buzz(60, d); },                       // work starts: one long high tone
  stop(d = 0) { this.beep(1047, 160, d); this.beep(784, 320, d + 0.18); this.buzz(30, d); }, // work ends: falling pair
  tick(d = 0) { this.beep(880, 110, d, 0.45); },                                       // last 3 seconds of a timer
  tap(d = 0) { this.beep(784, 90, d, 0.35); this.buzz(8, d); },                        // next exercise card
  half(d = 0) { this.beep(1568, 80, d); this.beep(1568, 80, d + 0.13); },              // halfway: quick double blip
  sides(d = 0) { this.beep(659, 110, d); this.beep(659, 110, d + 0.18); this.buzz([20, 80, 20], d); }, // switch sides
  round(d = 0) { this.beep(784, 160, d); this.beep(1175, 300, d + 0.18); },            // new round: rising pair
  done(d = 0) { [784, 988, 1175, 1568].forEach((f, i) => this.beep(f, 240, d + i * 0.14)); },
  test() { this.play([{ at: 0, cue: 'tick' }, { at: 0.5, cue: 'tick' }, { at: 1, cue: 'tick' }, { at: 1.5, cue: 'go' }, { at: 2.6, cue: 'stop' }]); },
};

export async function lockScreen() {
  try {
    if ('wakeLock' in navigator && !document.hidden && !S.wakeLock) {
      S.wakeLock = await navigator.wakeLock.request('screen');
      S.wakeLock.addEventListener('release', () => { S.wakeLock = null; });
    }
  } catch (e) { /* not supported: rely on Auto-Lock setting */ }
}
export function releaseScreen() {
  if (S.wakeLock) S.wakeLock.release().catch(() => {});
  S.wakeLock = null;
}
