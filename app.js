(function () {
  'use strict';

  const E = window.WorkEngine;
  const STORE = 'workit:v1';
  const ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    skip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M6 11l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6"/></svg>',
    grip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>',
  };
  const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const RING_C = 2 * Math.PI * 46;
  const SEC_NAME = { warmup: 'Warm-up', cooldown: 'Cool-down' };

  const app = document.getElementById('app');
  const dock = document.getElementById('dock');
  const sheetEl = document.getElementById('sheet');
  const runEl = document.getElementById('run');
  const toastEl = document.getElementById('toast');

  let state = load();
  let view = 'workout';
  let sheet = null;
  let opener = null;
  let lastToday = today();
  let calMonth = today().slice(0, 7);

  // ---------- storage ----------

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORE);
      if (raw) {
        const { state: s, dropped } = E.normalize(JSON.parse(raw));
        if (dropped) localStorage.setItem(`${STORE}:unreadable:${Date.now()}`, raw);
        return s;
      }
    } catch (e) {
      // Unreadable data: keep a copy instead of overwriting it on the next save.
      try { if (raw) localStorage.setItem(`${STORE}:unreadable:${Date.now()}`, raw); } catch (e2) { /* storage unavailable */ }
    }
    return E.freshState();
  }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
  }

  // ---------- helpers ----------

  function today() { return E.toKey(new Date()); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function plural(n, word) { return `${n} ${word}${n === 1 ? '' : 's'}`; }
  function day() { return state.days[state.current]; }
  /** "Strength", or "Timed intervals" for a block without a name. */
  function blockTitle(b) { return (b && b.name) || 'Timed intervals'; }

  /** Block header: "Strength · 3 rounds", "Run" (one round), "Timed intervals · 3 rounds". */
  function blockLabel(b) { return b.rounds > 1 ? `${blockTitle(b)} · ${plural(b.rounds, 'round')}` : blockTitle(b); }

  function routines() { return state.order.map((id) => state.days[id]).filter(Boolean); }

  function longDate(key) {
    return E.fromKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  }
  function shortDate(key) {
    return E.fromKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function minutes(sec) {
    const m = Math.round(sec / 60);
    return m < 1 ? '<1 min' : `${m} min`;
  }

  function list(sec, b) {
    const d = day();
    if (sec === 'warmup') return d.warmup;
    if (sec === 'cooldown') return d.cooldown;
    return d.blocks[b] ? d.blocks[b].items : [];
  }

  // ---------- toasts ----------

  const queue = [];
  let toasting = false;

  function toast(...msgs) {
    queue.length = 0;
    queue.push(...msgs);
    if (!toasting) nextToast();
  }

  function nextToast() {
    const msg = queue.shift();
    if (!msg) { toasting = false; return; }
    toasting = true;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    setTimeout(() => {
      toastEl.classList.remove('show');
      setTimeout(nextToast, 260);
    }, 1800);
  }

  // ---------- files ----------

  function shareFile(text, name, type, title) {
    // Downloads are unreliable in an iPhone home-screen app; the share sheet
    // lets you save to Files instead.
    const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare && typeof File === 'function') {
      const file = new File([text], name, { type });
      if (navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title }).catch((e) => {
          if (e && e.name !== 'AbortError') download(text, name, type);
        });
        return;
      }
    }
    download(text, name, type);
  }

  function download(text, name, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.hidden = true;
    document.body.appendChild(input);
    input.onchange = () => {
      const file = input.files[0];
      input.remove();
      if (!file) return;
      file.text().then((text) => {
        const raw = JSON.parse(text);
        if (!raw || !raw.days) throw new Error('not a backup');
        const { state: next, dropped } = E.normalize(raw);
        const note = dropped ? ` ${plural(dropped, 'record')} in it can’t be read and will be skipped.` : '';
        if (!confirm(`Replace all current data with this backup?${note}`)) return;
        state = next;
        save();
        closeSheet();
        toast('Backup restored');
      }).catch(() => toast('That file isn’t a Work it backup'));
    };
    input.click();
  }

  // ---------- body diagram (figure.js) ----------

  function figure(levels, view) { return window.Figure.svg(levels, view); }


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
  function silentWav() {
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
  const NOVELTY = new Set(['Albert', 'Bad News', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Good News', 'Jester',
    'Organ', 'Superstar', 'Trinoids', 'Whisper', 'Wobble', 'Zarvox', 'Deranged', 'Hysterical', 'Pipe Organ', 'Eddy', 'Flo',
    'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley']);
  const hasSpeech = () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';

  /** Voices in the phone's language (or English), best-sounding first. */
  function voiceList() {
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

  function voiceQuality(v) {
    return /premium/i.test(v.name) ? 'Premium' : /enhanced|neural|natural/i.test(v.name) ? 'Enhanced' : '';
  }

  /** The chosen voice, or the best one installed. */
  function pickVoice(name) {
    const list = voiceList();
    return (name && list.find((v) => v.name === name)) || list[0] || null;
  }

  const Cues = {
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

  let wakeLock = null;
  async function lockScreen() {
    try {
      if ('wakeLock' in navigator && !document.hidden && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { /* not supported: rely on Auto-Lock setting */ }
  }
  function releaseScreen() {
    if (wakeLock) wakeLock.release().catch(() => {});
    wakeLock = null;
  }

  // ---------- workout runner ----------
  //
  // The engine compiles the workout into a flat list of timed steps; this walks it
  // with a wall-clock timer. Progress is saved on every step change, so a reload or
  // a backgrounded app resumes where it left off (paused).

  let R = null;
  const sideWord = (s) => (s === 'left' ? 'Left' : s === 'right' ? 'Right' : '');

  function beginSession() {
    closeStale();
    Cues.unlock(state.settings);
    let fresh = false;
    if (!state.active) {
      const snapshot = JSON.parse(JSON.stringify(day()));
      if (!E.buildPlan(snapshot).length) { toast('Add an exercise first'); return; }
      state.active = {
        id: uid(), date: today(), startedAt: Date.now(), snapshot,
        repSeconds: state.settings.repSeconds, stepIndex: 0, done: [], activeMs: 0,
      };
      save();
      fresh = true;
    }
    const a = state.active;
    const now = Date.now();
    const steps = E.buildPlan(a.snapshot, { repSeconds: a.repSeconds });
    R = {
      steps,
      flat: E.flatten(a.snapshot),
      index: Math.min(a.stepIndex, steps.length - 1),
      stepStart: now,
      pausedAt: fresh ? null : now,
      reenter: !fresh,
      lastTick: now,
      done: new Set(a.done),
      activeMs: a.activeMs,
      finished: false,
      timer: null,
    };
    runEl.hidden = false;
    app.inert = true;
    dock.inert = true;
    document.body.style.overflow = 'hidden';
    lockScreen();
    R.timer = setInterval(tick, 100);
    if (fresh) enterStep(0, now, false);
    else renderRun();
  }

  function persist() {
    const a = state.active;
    if (!a || !R) return;
    a.stepIndex = R.index;
    a.done = [...R.done];
    a.activeMs = Math.round(R.activeMs);
    save();
  }

  function accrue(now) {
    if (R.pausedAt == null && !R.finished) R.activeMs += Math.min(2000, Math.max(0, now - R.lastTick));
    R.lastTick = now;
  }

  function itemOf(step) { return R.flat[step.ex].item; }

  /** Schedule the rest of the current step's sounds, from where it is now. */
  function scheduleCues() {
    if (!R || R.finished || R.pausedAt != null) return;
    const step = R.steps[R.index];
    if (!step) return;
    const elapsed = Math.max(0, (Date.now() - R.stepStart) / 1000);
    Cues.play(E.stepCues(R.steps, R.index, elapsed));
    const snap = state.active.snapshot;
    Cues.speak(E.stepSpeech(R.steps, R.index, elapsed, {
      item: (ex) => R.flat[ex] && R.flat[ex].item,
      blockName: (bi) => (snap.blocks[bi] && snap.blocks[bi].name) || '',
    }));
  }

  /**
   * natural: the previous step ran out, so this step's start sound was already
   * scheduled at the right moment. Otherwise (skip, back, resume) clear what
   * was scheduled and play the start sound now.
   */
  function enterStep(i, startAt, natural) {
    if (i >= R.steps.length) { finish('completed'); return; }
    R.index = i;
    R.stepStart = startAt;
    R.reenter = false;
    if (!natural) {
      Cues.cancel();
      const c = E.enterCue(R.steps[i]);
      if (c) Cues.play([{ at: 0, cue: c }]);
    }
    scheduleCues();
    persist();
    renderRun();
  }

  function completeStep(natural) {
    if (!R || R.finished) return;
    const step = R.steps[R.index];
    const now = Date.now();
    if (natural && step.kind === 'work') R.done.add(R.index);
    // Chain from the scheduled end so timing doesn't drift, unless we're well behind.
    let startAt = now;
    if (natural) {
      const end = R.stepStart + step.duration * 1000;
      if (now - end < 1000) startAt = end;
    }
    enterStep(R.index + 1, startAt, natural);
  }

  function tick() {
    if (!R || R.finished) return;
    const now = Date.now();
    accrue(now);
    if (R.pausedAt != null) return;
    const step = R.steps[R.index];
    if (!step) return;
    const remaining = step.duration * 1000 - (now - R.stepStart);
    if (remaining <= 0) completeStep(true);
    else updateClock(remaining, step.duration * 1000);
    const el = document.getElementById('elapsed');
    if (el) el.textContent = E.clock(R.activeMs / 1000);
  }

  function pause() {
    if (!R || R.finished || R.pausedAt != null) return;
    const now = Date.now();
    accrue(now);
    R.pausedAt = now;
    Cues.cancel();
    persist();
    renderRun();
  }

  function resume() {
    if (!R || R.finished || R.pausedAt == null) return;
    Cues.unlock(state.settings);
    const now = Date.now();
    const pausedFor = now - R.pausedAt;
    R.pausedAt = null;
    R.lastTick = now;
    lockScreen();
    if (R.reenter) enterStep(R.index, now, false);
    else { R.stepStart += pausedFor; Cues.cancel(); scheduleCues(); renderRun(); }
  }

  function unpauseForJump() {
    if (R.pausedAt != null) { R.pausedAt = null; R.lastTick = Date.now(); }
    Cues.unlock(state.settings);
  }

  /** Rest/intro: start the next interval now. Work: move on without counting it. */
  function skip() {
    if (!R || R.finished) return;
    unpauseForJump();
    completeStep(false);
  }

  function back() {
    if (!R || R.finished) return;
    const elapsed = (R.pausedAt != null ? R.pausedAt : Date.now()) - R.stepStart;
    const target = E.backTarget(R.steps, R.index, R.reenter ? 0 : elapsed);
    for (const i of [...R.done]) if (i >= target) R.done.delete(i);
    unpauseForJump();
    enterStep(target, Date.now(), false);
  }

  function finish(status) {
    if (!R || R.finished) return;
    accrue(Date.now());
    R.finished = true;
    clearInterval(R.timer);
    const a = state.active;
    const sum = E.summarize(a.snapshot, R.steps, [...R.done], status, R.index);
    const durationSec = Math.round(R.activeMs / 1000);
    state.active = null;
    Cues.cancel();
    if (status === 'completed') Cues.done();
    closeRun();
    if (!sum.results.some((r) => r.done > 0)) {
      save();
      render();
      toast('Workout ended · nothing logged');
      return;
    }
    const rec = record(a, status, sum, durationSec);
    state.sessions.push(rec);
    if (status === 'completed') {
      state.rotationAt = E.advanceRotation(state.rotation, state.rotationAt, a.snapshot.id);
      const next = state.rotation[state.rotationAt];
      if (state.days[next]) state.current = next;
    }
    save();
    render();
    openSheet({ type: 'review', id: rec.id, draft: { ratings: {}, note: '' }, fresh: true });
  }

  function record(a, status, sum, durationSec) {
    return {
      id: a.id, date: a.date, dayId: a.snapshot.id, dayName: a.snapshot.name,
      startedAt: a.startedAt, endedAt: Date.now(), durationSec, status,
      completionPct: sum.completionPct, results: sum.results, note: '', reviewed: false,
    };
  }

  function closeRun() {
    if (R) clearInterval(R.timer);
    R = null;
    runEl.hidden = true;
    runEl.innerHTML = '';
    releaseScreen();
    setTimeout(() => { if (!R) Cues.release(); }, 2500); // after the last chime
    dock.inert = false;
    if (!sheet) {
      app.inert = false;
      document.body.style.overflow = '';
    }
  }

  /** A workout left open on an earlier day is saved as ended. */
  function closeStale() {
    const a = state.active;
    if (!a || a.date === today() || R) return;
    const steps = E.buildPlan(a.snapshot, { repSeconds: a.repSeconds });
    const sum = E.summarize(a.snapshot, steps, a.done, 'ended', a.stepIndex);
    if (sum.results.some((r) => r.done > 0)) state.sessions.push(record(a, 'ended', sum, Math.round(a.activeMs / 1000)));
    state.active = null;
    save();
  }

  // ---------- workout rendering ----------

  function where(step) {
    if (step.section === 'block') {
      const bl = state.active.snapshot.blocks[step.block];
      const title = bl && bl.name ? bl.name : `Block ${step.block + 1}`;
      return step.rounds > 1 ? `${title} · Round ${step.round} of ${step.rounds}` : title;
    }
    const n = R.flat.filter((f) => f.section === step.section);
    const k = n.findIndex((f) => f.item === itemOf(step));
    return `${SEC_NAME[step.section]} · ${k + 1} of ${n.length}`;
  }

  function nextWork(i) {
    for (let j = i + 1; j < R.steps.length; j++) if (R.steps[j].kind === 'work') return R.steps[j];
    return null;
  }

  function renderRun() {
    if (!R) return;
    const step = R.steps[R.index];
    const it = itemOf(step);
    const paused = R.pausedAt != null;
    const overall = Math.round((R.index / R.steps.length) * 100);
    const isWork = step.kind === 'work';
    const blockIntro = step.kind === 'intro' && step.section === 'block';
    const phase = isWork ? step.label : step.kind === 'intro' ? 'Up next' : step.label;

    const head = blockIntro
      ? `<div class="s-head"><div><div class="s-name">${esc(blockTitle(state.active.snapshot.blocks[step.block]))}</div><div class="s-meta">${step.rounds > 1 ? plural(step.rounds, 'round') : E.clock(R.flat.filter((f) => f.section === 'block' && f.block === step.block).reduce((a, f) => a + f.item.seconds, 0))}</div></div></div>
         <ul class="s-list">${R.flat.filter((f) => f.section === 'block' && f.block === step.block)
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
    const nw = isWork ? nextWork(R.index) : null;
    if (isWork && nw && nw.ex !== step.ex) {
      const n = itemOf(nw);
      next = `<p class="s-next">Then: <b>${esc(n.name)}</b>${n.weight ? ` · ${E.lb(n.weight)}` : ''}</p>`;
    } else if (!isWork && step.kind === 'rest' && step.section === 'block') {
      next = `<p class="s-next">${it.weight ? `Grab the <b>${E.lb(it.weight)}</b> dumbbells` : 'Get set'}</p>`;
    }

    const canSkipAhead = !isWork;
    const note = paused ? `<div class="paused-note">${R.reenter ? 'Paused · tap play to continue' : 'Paused'}</div>` : '';

    runEl.innerHTML = `<div class="sheet-inner">
      <div class="s-top">
        <button data-run="end">End</button>
        <span class="count">${esc(where(step))}</span>
        <span class="elapsed" id="elapsed">${E.clock(R.activeMs / 1000)}</span>
      </div>
      <div class="s-bar" aria-hidden="true"><i style="width:${overall}%"></i></div>
      ${head}
      <div class="s-stage">
        <div class="ring ${isWork ? 'work' : 'rest'}" role="timer" aria-live="off">
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="46"/>
            <circle class="arc" id="arc" cx="50" cy="50" r="46" stroke-dasharray="${RING_C} ${RING_C}" stroke-dashoffset="0"/></svg>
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
    </div>`;
    const elapsed = R.reenter ? 0 : (paused ? R.pausedAt : Date.now()) - R.stepStart;
    updateClock(step.duration * 1000 - elapsed, step.duration * 1000);
  }

  function updateClock(remaining, total) {
    const clock = document.getElementById('clock');
    const arc = document.getElementById('arc');
    const s = Math.max(0, Math.ceil(remaining / 1000));
    if (clock) clock.textContent = s >= 60 ? E.clock(s) : String(s);
    if (arc) arc.setAttribute('stroke-dashoffset', String(RING_C * Math.min(1, Math.max(0, 1 - remaining / total))));
  }

  runEl.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-run]');
    if (!el || !R) return;
    switch (el.dataset.run) {
      case 'pause': pause(); break;
      case 'resume': resume(); break;
      case 'back': back(); break;
      case 'skip': skip(); break;
      case 'end': {
        const wasPaused = R.pausedAt != null;
        pause();
        if (confirm('End this workout? What you’ve done so far is saved to your log.')) finish('ended');
        else if (!wasPaused) resume();
        break;
      }
    }
  });

  // ---------- main views ----------

  function render() {
    closeStale();
    const t = today();
    const body = view === 'workout' ? workoutView(t) : view === 'body' ? bodyView(t) : logView(t);
    app.innerHTML = top() + body;
    app.classList.toggle('has-dock', view === 'workout');
    renderDock();
  }

  function top() {
    const tab = (id, label) =>
      `<button class="tab" data-action="view" data-view="${id}" ${view === id ? 'aria-current="page"' : ''}>${label}</button>`;
    return `<header class="top">
      <nav class="tabs" aria-label="Sections">${tab('workout', 'Workout')}${tab('body', 'Body')}${tab('log', 'Log')}</nav>
      <button class="icon-btn" data-action="settings" aria-label="Settings">${ICON.more}</button>
    </header>`;
  }

  function renderDock() {
    if (view !== 'workout') { dock.hidden = true; dock.innerHTML = ''; return; }
    dock.hidden = false;
    const a = state.active && state.active.date === today() ? state.active : null;
    const label = a ? 'Resume workout' : 'Start workout';
    const sub = a ? `${esc(a.snapshot.name)} · in progress` : `≈ ${minutes(E.estimateSeconds(E.buildPlan(day(), { repSeconds: state.settings.repSeconds })))}`;
    dock.innerHTML = `<button class="btn big block" data-action="start">${label}</button><div class="dock-sub">${sub}</div>`;
  }

  function moreBtn(attrs, label) {
    return `<button class="more" ${attrs} aria-label="${esc(label)}">${ICON.more}</button>`;
  }

  /** The 4-week "go heavier" suggestion for an exercise in a block, if any. */
  function suggestionFor(it, sec) {
    return sec === 'block' ? E.weightSuggestion(it, state.sessions, today()) : null;
  }

  /** Which way the arrow points: a rating says so, or 4 weeks at one weight says up. */
  function arrowFor(it, sec) {
    return it.trend || (suggestionFor(it, sec) ? 'up' : null);
  }

  function row(it, sec, b, i, rounds, count) {
    const at = `data-sec="${sec}" data-b="${b}" data-i="${i}"`;
    const dir = arrowFor(it, sec);
    const sg = suggestionFor(it, sec);
    const trend = dir
      ? `<button class="trend" data-action="trend" ${at} aria-label="${dir === 'up' ? 'Go up' : 'Go down'}: ${esc(trendText(it, dir))}">${dir === 'up' ? ICON.up : ICON.down}</button>`
      : '';
    const nudge = sg ? `<em class="nudge">${sg.weeks} wks at ${esc(E.lb(it.weight))} · ready for ${esc(E.lb(sg.to))}</em>` : '';
    return `<div class="ex">
      <button class="ex-body" data-action="item" ${at}><b>${esc(it.name)}</b><span>${esc(E.describe(it, rounds))}</span>${nudge}</button>
      ${trend}
      ${moreBtn(`data-action="item" ${at}`, `Edit ${it.name}`)}
      ${count > 1 ? `<button class="grip" data-grip ${at} aria-label="Reorder ${esc(it.name)}, ${i + 1} of ${count}. Drag, or use the arrow keys.">${ICON.grip}</button>` : ''}
    </div>`;
  }

  function trendText(it, dir = it.trend) {
    const p = E.progress(it, dir);
    return it.weight ? (p.weight ? E.lb(p.weight) : 'bodyweight') : `${E.clock(p.seconds)} intervals`;
  }

  function stretchSection(sec) {
    const d = day();
    const on = sec === 'warmup' ? d.warmupOn : d.cooldownOn;
    const items = d[sec];
    if (!items.length) return '';
    const secs = E.sectionSeconds(d, sec, state.settings.repSeconds);
    if (!on) {
      // Off: one line instead of a greyed-out list.
      return `<section class="sec off collapsed">
        <div class="sec-head"><h3>${SEC_NAME[sec]} · Off</h3>
          ${moreBtn(`data-action="section" data-sec="${sec}"`, `${SEC_NAME[sec]} options`)}</div>
        <p class="off-note">${plural(items.length, 'stretch').replace('stretchs', 'stretches')} kept. ⋯ to turn back on.</p>
      </section>`;
    }
    return `<section class="sec">
      <div class="sec-head"><h2>${SEC_NAME[sec]}</h2><span class="sec-time">+${Math.max(1, Math.round(secs / 60))}m</span>
        ${moreBtn(`data-action="section" data-sec="${sec}"`, `${SEC_NAME[sec]} options`)}</div>
      <div class="reorder">${items.map((it, i) => row(it, sec, -1, i, it.sets, items.length)).join('')}</div>
    </section>`;
  }

  function workoutView(t) {
    const d = day();
    const st = E.dayStats(d);
    const a = state.active && state.active.date === t ? state.active : null;
    const blocks = d.blocks.map((b, bi) => `<div class="block ${b.off ? 'off' : ''}">
        <div class="sec-head"><h3>${esc(blockLabel(b))}${b.off ? ' · Off' : ''}</h3>
          ${moreBtn(`data-action="block" data-b="${bi}"`, `Block ${bi + 1} options`)}</div>
        ${b.off ? `<p class="off-note">${plural(b.items.length, 'exercise')} kept. ⋯ to turn back on.</p>` : `<div class="circuit reorder">${b.items.map((it, i) => row(it, 'block', bi, i, b.rounds, b.items.length)).join('') || '<p class="hint" style="padding-bottom:12px">Empty block. Add an exercise to it.</p>'}</div>`}
      </div>`).join('');
    return `<div class="date">${esc(longDate(t))}</div>
      <div class="day-head"><h1>${esc(d.name)}</h1>
        <button class="pill" data-action="switch">${ICON.swap}${state.order.length > 2 ? 'Routines' : 'Switch'}</button></div>
      <p class="day-sub">${st.exercises ? `${plural(st.exercises, 'exercise')} · ${plural(st.muscles, 'muscle')}` : 'Empty. Tap Add exercise to fill it from the library.'}</p>
      ${(() => {
        const r = state.rotation;
        if (r[state.rotationAt] !== d.id || r.length < 2) return '';
        const then = state.days[r[(state.rotationAt + 1) % r.length]];
        return `<p class="rot-line">Rotation ${state.rotationAt + 1} of ${r.length}${then ? ` · then ${esc(then.name)}` : ''}</p>`;
      })()}
      ${(() => {
        const n = d.blocks.flatMap((b) => b.items).filter((it) => suggestionFor(it, 'block')).length;
        return n ? `<p class="nudge-note">${ICON.up}<span>${n === 1 ? '1 exercise has' : `${n} exercises have`} been at the same weight for 4 weeks. Tap ↑ to go up a dumbbell.</span></p>` : '';
      })()}
      ${a && a.snapshot.id !== d.id ? `<div class="banner"><span><b>${esc(a.snapshot.name)}</b> is in progress</span><button class="btn small" data-action="start">Resume</button></div>` : ''}
      ${stretchSection('warmup')}
      <section class="sec">${blocks}</section>
      ${stretchSection('cooldown')}
      <button class="add-row" data-action="add"><i aria-hidden="true">+</i>Add exercise</button>`;
  }

  function bodyView(t) {
    const rep = E.muscleReport(state.sessions, t);
    const levels = {};
    for (const m of E.MUSCLE_IDS) {
      if (rep[m].week) levels[m] = 'on';
      else if (rep[m].last) levels[m] = 'was';
    }
    const inPlan = (m) => state.order.filter((id) => E.dayStats(state.days[id]).muscleIds.includes(m));
    const ids = E.MUSCLE_IDS.filter((m) => rep[m].last || inPlan(m).length);
    ids.sort((x, y) => rep[y].week - rep[x].week || (rep[y].last || '').localeCompare(rep[x].last || ''));
    const rows = ids.map((m) => {
      const r = rep[m];
      const days = inPlan(m).map((id) => state.days[id].name.replace(/ Day$/, '')).join(', ');
      const sub = r.last ? `Last ${r.last === t ? 'today' : shortDate(r.last)}${days ? ` · ${days}` : ''}` : `Not worked yet${days ? ` · ${days}` : ''}`;
      return `<div class="mrow"><div><b>${esc(r.name)}</b><span>${esc(sub)}</span></div>
        <em class="${r.week ? '' : 'zero'}">${r.week ? `${r.week}×` : '—'}</em></div>`;
    }).join('');
    const worked = E.MUSCLE_IDS.filter((m) => rep[m].week).length;
    return `<div class="date">Last 7 days</div>
      <h1>${worked ? plural(worked, 'muscle') : 'Body'}</h1>
      <p class="day-sub">${worked ? 'worked this week' : 'Finish a workout to see what it hit.'}</p>
      <div class="figures">
        <figure>${figure(levels, 'front')}<figcaption>Front</figcaption></figure>
        <figure>${figure(levels, 'back')}<figcaption>Back</figcaption></figure>
      </div>
      <div class="legend"><span><i style="background:var(--fg)"></i>This week</span><span><i style="background:var(--muted)"></i>Earlier</span><span><i style="background:var(--muscle)"></i>Not yet</span></div>
      <div class="section-label">Muscles · workouts this week</div>
      <div class="rows">${rows}</div>`;
  }

  function calendar(t) {
    const [y, m] = calMonth.split('-').map(Number);
    const first = `${calMonth}-01`;
    const days = new Date(y, m, 0).getDate();
    const full = new Set(state.sessions.filter((s) => s.status === 'completed').map((s) => s.date));
    const part = new Set(state.sessions.map((s) => s.date));
    const lead = E.weekday(first);
    let cells = DAY_LETTERS.map((l) => `<span>${l}</span>`).join('');
    for (let i = 0; i < lead; i++) cells += '<i class="blank"></i>';
    for (let d = 1; d <= days; d++) {
      const k = `${calMonth}-${String(d).padStart(2, '0')}`;
      const cls = full.has(k) ? 'full' : part.has(k) ? 'part' : '';
      cells += `<i class="${cls} ${k === t ? 'today' : ''}">${d}</i>`;
    }
    const label = E.fromKey(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const atNow = calMonth >= t.slice(0, 7);
    return `<div class="month-head"><div class="section-label">${esc(label)}</div>
        <div class="month-nav"><button data-action="month" data-delta="-1" aria-label="Previous month">‹</button>
        <button data-action="month" data-delta="1" aria-label="Next month" ${atNow ? 'disabled' : ''}>›</button></div></div>
      <div class="cal" aria-hidden="true">${cells}</div>
      <div class="cal-legend"><span><i></i>Finished</span><span><i class="p"></i>Ended early</span></div>`;
  }

  function logView(t) {
    const s = state.sessions.slice().sort((a, b) => b.startedAt - a.startedAt);
    const rows = s.slice(0, 60).map((x) => `<button class="srow" data-action="session" data-id="${esc(x.id)}">
        <div class="srow-head"><b>${esc(x.dayName)}</b><span>${x.completionPct}%</span></div>
        <div class="srow-sub">${esc(shortDate(x.date))} · ${minutes(x.durationSec)}${x.status === 'completed' ? '' : ' · ended early'}</div>
        <div class="mini"><i style="width:${x.completionPct}%"></i></div>
      </button>`).join('');
    return `<div class="date">${esc(longDate(t))}</div>
      <h1>Log</h1>
      <div class="stats">
        <div class="stat"><b>${E.weekCount(state.sessions, t)}</b><small>This week</small></div>
        <div class="stat"><b>${E.weekStreak(state.sessions, t)}</b><small>Week streak</small></div>
        <div class="stat"><b>${state.sessions.filter((x) => x.status === 'completed').length}</b><small>Workouts</small></div>
      </div>
      <p class="hint">A week counts toward the streak with 2 or more workouts.</p>
      ${calendar(t)}
      <div class="section-label">History</div>
      <div class="rows">${rows || '<p class="empty-note">No workouts yet.</p>'}</div>`;
  }

  // ---------- drag to reorder ----------
  //
  // Press the ≡ handle and drag. The row follows your finger, the others slide
  // out of the way, and the page scrolls when you get near the top or bottom.
  // Only the handle starts a drag, so scrolling the list still works normally.

  let drag = null;
  const SCROLL_EDGE = 80;

  function moveItem(sec, b, from, to) {
    const arr = list(sec, b);
    if (from === to || !arr[from]) return;
    const next = E.moveTo(arr, from, to);
    arr.splice(0, arr.length, ...next);
    save();
  }

  app.addEventListener('pointerdown', (ev) => {
    const grip = ev.target.closest('[data-grip]');
    if (!grip || drag || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const box = grip.closest('.reorder');
    const rows = [...box.querySelectorAll(':scope > .ex')];
    const el = grip.closest('.ex');
    const from = rows.indexOf(el);
    if (from === -1) return;
    ev.preventDefault();
    try { grip.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
    const rects = rows.map((r) => r.getBoundingClientRect());
    drag = {
      id: ev.pointerId, grip, el, rows, from, to: from,
      sec: grip.dataset.sec, b: Number(grip.dataset.b),
      startY: ev.clientY + window.scrollY, y: ev.clientY,
      mids: rects.map((r) => r.top + window.scrollY + r.height / 2),
      h: rects[from].height,
      raf: 0,
    };
    el.classList.add('dragging');
    box.classList.add('sorting');
    if (navigator.vibrate) navigator.vibrate(10);
    dragFrame();
  });

  /** One animation frame: follow the finger, shuffle the others, scroll near the edges. */
  function dragFrame() {
    if (!drag) return;
    const top = SCROLL_EDGE;
    const bottom = window.innerHeight - SCROLL_EDGE - (dock.hidden ? 0 : dock.offsetHeight - 40);
    let speed = 0;
    if (drag.y < top) speed = -Math.ceil((top - drag.y) / 6);
    else if (drag.y > bottom) speed = Math.ceil((drag.y - bottom) / 6);
    if (speed) window.scrollBy(0, Math.max(-24, Math.min(24, speed)));
    const dy = drag.y + window.scrollY - drag.startY;
    drag.to = E.dropIndex(drag.mids, drag.from, drag.mids[drag.from] + dy);
    drag.el.style.transform = `translateY(${dy}px)`;
    drag.rows.forEach((r, k) => {
      if (k === drag.from) return;
      let shift = 0;
      if (drag.from < drag.to && k > drag.from && k <= drag.to) shift = -drag.h;
      if (drag.from > drag.to && k < drag.from && k >= drag.to) shift = drag.h;
      r.style.transform = shift ? `translateY(${shift}px)` : '';
    });
    drag.raf = requestAnimationFrame(dragFrame);
  }

  app.addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    ev.preventDefault();
    drag.y = ev.clientY;
  });

  function endDrag(ev, cancel) {
    if (!drag || (ev && ev.pointerId !== drag.id)) return;
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    const box = d.el.parentElement;
    if (box) box.classList.remove('sorting');
    if (!cancel && d.to !== d.from) {
      const name = list(d.sec, d.b)[d.from].name;
      moveItem(d.sec, d.b, d.from, d.to);
      render();
      const g = app.querySelector(`[data-grip][data-sec="${d.sec}"][data-b="${d.b}"][data-i="${d.to}"]`);
      if (g) g.focus({ preventScroll: true });
      announce(`${name} moved to ${d.to + 1} of ${d.rows.length}`);
    } else {
      d.rows.forEach((r) => { r.style.transform = ''; });
      d.el.classList.remove('dragging');
    }
  }
  app.addEventListener('pointerup', (ev) => endDrag(ev, false));
  app.addEventListener('pointercancel', (ev) => endDrag(ev, true));
  // iOS: stop the page from scrolling under a drag that started on a handle.
  app.addEventListener('touchmove', (ev) => { if (drag) ev.preventDefault(); }, { passive: false });

  // Keyboard: arrow keys on a focused handle move the exercise.
  app.addEventListener('keydown', (ev) => {
    const grip = ev.target.closest && ev.target.closest('[data-grip]');
    if (!grip || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
    ev.preventDefault();
    const { sec } = grip.dataset;
    const b = Number(grip.dataset.b);
    const i = Number(grip.dataset.i);
    const n = list(sec, b).length;
    const to = i + (ev.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= n) return;
    const name = list(sec, b)[i].name;
    moveItem(sec, b, i, to);
    render();
    const g = app.querySelector(`[data-grip][data-sec="${sec}"][data-b="${b}"][data-i="${to}"]`);
    if (g) g.focus({ preventScroll: true });
    announce(`${name} moved to ${to + 1} of ${n}`);
  });

  // Screen reader announcement without a visible toast.
  const live = document.createElement('div');
  live.className = 'sr-only';
  live.setAttribute('aria-live', 'polite');
  document.body.appendChild(live);
  function announce(msg) { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 30); }

  // ---------- sheets ----------

  function openSheet(s) {
    if (!sheet) opener = document.activeElement;
    sheet = s;
    document.body.style.overflow = 'hidden';
    app.inert = true;
    dock.inert = true;
    runEl.inert = true;
    renderSheet();
    sheetEl.scrollTop = 0;
    const title = sheetEl.querySelector('#sheet-title');
    if (title) title.focus({ preventScroll: true });
  }

  function closeSheet() {
    sheet = null;
    runEl.inert = false;
    renderSheet();
    if (!R) {
      app.inert = false;
      dock.inert = false;
      document.body.style.overflow = '';
    }
    render();
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  }

  function renderSheet() {
    if (!sheet) {
      sheetEl.hidden = true;
      sheetEl.innerHTML = '';
      return;
    }
    sheetEl.hidden = false;
    const html = {
      item: itemSheet,
      block: blockSheet,
      section: sectionSheet,
      review: reviewSheet,
      library: librarySheet,
      session: sessionSheet,
      settings: settingsSheet,
      routines: routinesSheet,
      rotation: rotationSheet,
      routine: routineSheet,
      'new-routine': newRoutineSheet,
    }[sheet.type]();
    sheetEl.innerHTML = `<div class="sheet-inner">${html}</div>`;
  }

  function stepper(field, value, label, min, max, fmt) {
    return `<div class="stepper">
      <button data-action="step" data-field="${field}" data-delta="-1" aria-label="Less ${esc(label)}" ${value <= min ? 'disabled' : ''}>−</button>
      <output>${esc(fmt ? fmt(value) : value)}</output>
      <button data-action="step" data-field="${field}" data-delta="1" aria-label="More ${esc(label)}" ${value >= max ? 'disabled' : ''}>+</button>
    </div>`;
  }

  function seg(field, value, options) {
    return `<div class="seg" role="group">${options.map(([v, label]) =>
      `<button data-action="seg" data-field="${field}" data-value="${esc(v)}" aria-pressed="${String(value) === String(v)}">${esc(label)}</button>`).join('')}</div>`;
  }

  // ----- exercise (edit / add) -----

  function destinations() {
    const d = day();
    const out = [['warmup', 'Warm-up']];
    d.blocks.forEach((b, i) => out.push([`b${i}`, b.name || `Block ${i + 1}`]));
    out.push(['new', 'New block'], ['cooldown', 'Cool-down']);
    return out;
  }

  function destKind(dest) { return dest === 'warmup' || dest === 'cooldown' ? 'stretch' : 'interval'; }

  function itemSheet() {
    const { draft: x, mode } = sheet;
    const isAdd = mode === 'add';
    const interval = x.kind === 'interval';
    const picker = isAdd ? `<div class="field"><span>Add to</span>
        <div class="chips">${destinations().map(([v, l]) => `<button class="chip" data-action="dest" data-value="${v}" aria-pressed="${sheet.dest === v}">${esc(l)}</button>`).join('')}</div></div>` : '';
    const last = !isAdd && interval ? E.lastWeight(state.sessions, x.name) : null;
    const live = !isAdd ? list(sheet.sec, sheet.b)[sheet.i] : null;
    const sg = live ? suggestionFor(live, sheet.sec) : null;
    const nudge = sg ? `<div class="nudge-box">
        <b>${sg.weeks} weeks at ${esc(E.lb(live.weight))}</b>
        <p>${sg.workouts} workouts at this weight since ${esc(shortDate(sg.since))}. Ready for ${esc(E.lb(sg.to))}?</p>
        <div class="nudge-actions"><button class="btn small" data-action="sugg-up">Go up to ${esc(E.lb(sg.to))}</button>
          <button class="btn small ghost" data-action="sugg-hold">Not yet</button></div>
      </div>` : '';
    const weightFmt = (w) => (w ? E.lb(w) : 'Bodyweight');
    const fields = interval
      ? `<div class="field"><span>Interval</span>${stepper('seconds', x.seconds, 'time', 15, 600, (v) => (sheet.sec === 'block' && (day().blocks[sheet.b] || {}).rounds === 1 ? E.clock(v) : `${E.clock(v)} each`))}</div>
         <div class="field"><span>Weight</span>${stepper('weight', x.weight || 0, 'weight', 0, 200, weightFmt)}
         ${last && last.weight !== x.weight ? `<p class="hint" style="text-align:center">Last time: ${esc(last.weight ? E.lb(last.weight) : 'bodyweight')} on ${esc(shortDate(last.date))}</p>` : ''}</div>`
      : `<div class="field"><span>Type</span>${seg('kind', x.kind, [['static', 'Static hold'], ['dynamic', 'Dynamic reps']])}</div>
         <div class="field"><span>Sets</span>${stepper('sets', x.sets, 'sets', 1, 5)}</div>
         ${x.kind === 'dynamic'
          ? `<div class="field"><span>Reps</span>${stepper('reps', x.reps, 'reps', 2, 30)}</div>`
          : `<div class="field"><span>Hold</span>${stepper('seconds', x.seconds, 'hold', 5, 120, E.clock)}</div>`}
         <div class="field"><span>Sides</span>${seg('sides', x.sides, [['none', 'Both together'], ['each', 'Each side']])}</div>`;
    const n = list(sheet.sec, sheet.b).length;
    const actions = isAdd ? '' : `<div class="form-actions"><button class="btn ghost block" data-action="swap">Swap for another exercise</button></div>
      <div class="detail-actions">
        <button class="link" data-action="move" data-delta="-1" ${sheet.i === 0 ? 'disabled' : ''}>Move up</button>
        <button class="link" data-action="move" data-delta="1" ${sheet.i >= n - 1 ? 'disabled' : ''}>Move down</button>
        <button class="link danger" data-action="remove">Remove</button>
      </div>`;
    return `<div class="sheet-top"><button data-action="close">Cancel</button>
        <button class="done" data-action="save-item" ${x.name.trim() ? '' : 'disabled'}>${isAdd ? 'Add' : 'Save'}</button></div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">${isAdd ? 'Your own exercise' : esc(x.name || 'Exercise')}</h1>
      ${nudge}
      ${picker}
      <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(x.name)}" placeholder="e.g. Push Up" maxlength="80" autocomplete="off"></label>
      <div class="field"><span>Muscles</span>
        <div class="chips">${E.MUSCLE_IDS.map((m) => `<button class="chip" data-action="muscle" data-value="${m}" aria-pressed="${x.muscles.includes(m)}">${esc(E.MUSCLES[m].name)}</button>`).join('')}</div></div>
      ${fields}
      <label class="field"><span>Cue</span><textarea data-field="cue" rows="2" placeholder="One line of form cues, shown during the workout">${esc(x.cue)}</textarea></label>
      ${actions}`;
  }

  // ----- library -----

  const LIB = E.library();

  function openLibrary(mode, opts) {
    const s = { type: 'library', mode, eq: '', muscle: '', q: '', ...opts };
    if (mode === 'swap') {
      const it = list(s.sec, s.b)[s.i];
      s.muscle = it.muscles[0] || '';
      s.kind = it.kind === 'interval' ? 'interval' : 'stretch';
    } else {
      s.kind = destKind(s.dest);
    }
    openSheet(s);
    const on = sheetEl.querySelector('.chips.scroll [aria-pressed="true"]');
    if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.offsetLeft - 20;
  }

  function libMatches() {
    const target = sheet.mode === 'swap' ? list(sheet.sec, sheet.b)[sheet.i] : null;
    const prefer = target ? target.muscles : E.dayStats(day()).muscleIds;
    return E.filterLibrary(LIB, { kind: sheet.kind, equipment: sheet.eq, muscle: sheet.muscle, q: sheet.q, prefer });
  }

  function libRows() {
    const found = libMatches();
    const here = sheet.mode === 'add' ? new Set(list(sheet.sec, sheet.b).map((x) => x.name)) : new Set();
    const target = sheet.mode === 'swap' ? list(sheet.sec, sheet.b)[sheet.i] : null;
    const rows = found.map((x) => {
      const added = here.has(x.name) || (target && target.name === x.name);
      const sub = [E.EQUIPMENT[x.equipment], x.muscles.map((m) => E.MUSCLES[m].name).join(', '),
        x.kind === 'interval' ? (x.weight ? E.lb(x.weight) : '') : E.describe(x, x.sets).replace(/^\w+ stretch · /, '')]
        .filter(Boolean).join(' · ');
      return `<button class="lib-row" data-action="lib-pick" data-value="${esc(x.name)}" ${added ? 'disabled' : ''}>
          <span><b>${esc(x.name)}</b><small>${esc(sub)}</small></span>
          <i aria-hidden="true">${added ? (target ? 'Current' : 'Added') : sheet.mode === 'swap' ? 'Swap' : '+'}</i>
        </button>`;
    }).join('');
    return `<p class="lib-count">${plural(found.length, 'exercise')}</p>${rows || '<p class="empty-note">Nothing matches. Try another filter.</p>'}`;
  }

  function librarySheet() {
    const swap = sheet.mode === 'swap';
    const target = swap ? list(sheet.sec, sheet.b)[sheet.i] : null;
    const chip = (action, value, label, on) => `<button class="chip" data-action="${action}" data-value="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
    const eqs = sheet.kind === 'interval' ? [['', 'All'], ['trx', 'TRX'], ['dumbbell', 'Dumbbell'], ['kettlebell', 'Kettlebell'], ['rower', 'Rower'], ['bodyweight', 'Bodyweight']] : [];
    const muscles = E.MUSCLE_IDS.filter((m) => LIB.some((x) => x.muscles.includes(m) && (sheet.kind === 'stretch') === (x.equipment === 'stretch')));
    return `<div class="sheet-top">${swap ? '<button data-action="close">Cancel</button><span></span>' : '<span></span><button class="done" data-action="close">Done</button>'}</div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">${swap ? `Swap ${esc(target.name)}` : 'Exercise library'}</h1>
      <p class="lead">${swap ? 'Pick one to take its place. It keeps the same spot and interval length.' : 'Tap to add. Add as many as you like.'}</p>
      ${swap ? '' : `<div class="field"><span>Add to</span><div class="chips">${destinations().map(([v, l]) => chip('lib-dest', v, l, sheet.dest === v)).join('')}</div></div>`}
      <label class="field lib-search"><span class="sr-only">Search</span>
        <input type="search" data-lib="q" value="${esc(sheet.q)}" placeholder="Search" autocomplete="off" enterkeyhint="search"></label>
      ${eqs.length ? `<div class="chips">${eqs.map(([v, l]) => chip('lib-eq', v, l, sheet.eq === v)).join('')}</div>` : ''}
      <div class="chips scroll">${chip('lib-muscle', '', 'All muscles', !sheet.muscle)}${muscles.map((m) => chip('lib-muscle', m, E.MUSCLES[m].name, sheet.muscle === m)).join('')}</div>
      <div id="lib-list" class="lib-list">${libRows()}</div>
      ${swap ? '' : '<div class="form-actions"><button class="btn ghost block" data-action="make-own">Make your own</button></div>'}`;
  }

  function refreshLibList() {
    const el = document.getElementById('lib-list');
    if (el) el.innerHTML = libRows();
  }

  function libPick(name) {
    const entry = LIB.find((x) => x.name === name);
    if (!entry) return;
    const last = E.lastWeight(state.sessions, name);
    if (sheet.mode === 'swap') {
      const arr = list(sheet.sec, sheet.b);
      const old = arr[sheet.i];
      arr[sheet.i] = E.fromLibrary(entry, { kind: sheet.kind, seconds: old.kind === 'interval' ? old.seconds : 0, last });
      save();
      closeSheet();
      toast(`Swapped in ${entry.name}`);
      return;
    }
    const d = day();
    if (sheet.dest === 'new') {
      d.blocks.push({ id: `b-${uid()}`, rounds: 3, rest: 15, roundRest: 30, items: [] });
      sheet.dest = `b${d.blocks.length - 1}`; // more picks go to the same new block
      const to = destTo(sheet.dest);
      sheet.sec = to.sec;
      sheet.b = to.b;
    }
    const arr = list(sheet.sec, sheet.b);
    const seconds = sheet.kind === 'interval' && arr.length ? arr[0].seconds : 0;
    arr.push(E.fromLibrary(entry, { kind: sheet.kind, seconds, last }));
    save();
    const y = sheetEl.scrollTop;
    renderSheet();
    sheetEl.scrollTop = y;
    const where = sheet.sec === 'block' ? (day().blocks[sheet.b].name || `Block ${sheet.b + 1}`) : SEC_NAME[sheet.sec];
    toast(`Added ${entry.name} to ${where}`);
  }

  function newDraft(dest) {
    const interval = destKind(dest) === 'interval';
    return {
      id: '', name: '', muscles: [], kind: interval ? 'interval' : 'static',
      sets: interval ? 2 : 1, seconds: interval ? 45 : 30, reps: 8, weight: null, sides: 'none', cue: '', trend: null,
    };
  }

  function destTo(dest) {
    if (dest === 'warmup' || dest === 'cooldown') return { sec: dest, b: -1 };
    if (dest === 'new') return { sec: 'block', b: day().blocks.length };
    return { sec: 'block', b: Number(dest.slice(1)) };
  }

  function saveItem() {
    const x = sheet.draft;
    const it = E.cleanItem({ ...x, id: x.id || `x-${uid()}` }, x.kind);
    if (!it) return;
    const d = day();
    if (sheet.mode === 'add') {
      if (sheet.dest === 'new') d.blocks.push({ id: `b-${uid()}`, rounds: 3, rest: 15, roundRest: 30, items: [] });
      const { sec, b } = destTo(sheet.dest);
      if (sec === 'block') it.kind = 'interval';
      else if (it.kind === 'interval') it.kind = 'static';
      list(sec, b).push(it);
      toast(`Added ${it.name}`);
    } else {
      list(sheet.sec, sheet.b)[sheet.i] = it;
    }
    save();
    closeSheet();
  }

  // ----- block -----

  function blockSheet() {
    const x = sheet.draft;
    const n = day().blocks[sheet.b].items.length;
    return `<div class="sheet-top"><button data-action="close">Cancel</button><button class="done" data-action="save-block">Save</button></div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">${esc(x.name.trim() || `Block ${sheet.b + 1}`)}</h1>
      <p class="lead">${n > 1 ? `A circuit: each of the ${n} exercises once per round.` : 'One exercise, repeated each round.'}</p>
      <div class="field"><span>Include in workout</span>${seg('block-on', x.off ? 'off' : 'on', [['on', 'On'], ['off', 'Off']])}
        ${x.off ? '<p class="hint">Kept here but skipped when you start the workout.</p>' : ''}</div>
      <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(x.name)}" placeholder="Timed intervals" maxlength="40" autocomplete="off"></label>
      <div class="field"><span>Rounds</span>${stepper('rounds', x.rounds, 'rounds', 1, 8)}</div>
      ${n > 1 ? `<div class="field"><span>Rest between exercises</span>${stepper('rest', x.rest, 'rest', 0, 60, (v) => (v ? E.clock(v) : 'None'))}</div>` : ''}
      <div class="field"><span>Rest between rounds</span>${stepper('roundRest', x.roundRest, 'round rest', 0, 180, (v) => (v ? E.clock(v) : 'None'))}</div>
      <div class="field"><span>Every interval in this block</span>${stepper('allSeconds', x.allSeconds, 'time', 15, 600, (v) => `${E.clock(v)} each`)}
        <p class="hint" style="text-align:center">${x.allTouched ? 'Will set all of them' : 'Leave as is to keep each exercise’s own time'}</p></div>
      <div class="detail-actions">
        <button class="link" data-action="block-move" data-delta="-1" ${sheet.b === 0 ? 'disabled' : ''}>Move up</button>
        <button class="link" data-action="block-move" data-delta="1" ${sheet.b >= day().blocks.length - 1 ? 'disabled' : ''}>Move down</button>
        <button class="link danger" data-action="block-remove">Delete block</button>
      </div>`;
  }

  // ----- warm-up / cool-down -----

  function sectionSheet() {
    const d = day();
    const on = sheet.sec === 'warmup' ? d.warmupOn : d.cooldownOn;
    return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">${SEC_NAME[sheet.sec]}</h1>
      <p class="lead">${sheet.sec === 'warmup' ? 'Stretches before the intervals.' : 'Stretches after the workout, picked for the muscles this day works.'}</p>
      <div class="field"><span>Include in workout</span>${seg('section-on', on ? 'on' : 'off', [['on', 'On'], ['off', 'Off']])}</div>
      <div class="form-actions"><button class="btn ghost block" data-action="add-to" data-value="${sheet.sec}">Add a stretch</button></div>`;
  }

  // ----- after a workout -----

  function reviewSheet() {
    const s = state.sessions.find((x) => x.id === sheet.id);
    if (!s) return '';
    const x = sheet.draft;
    const rated = s.results.filter((r) => r.section === 'block' && r.done > 0);
    const intervals = s.results.filter((r) => r.section === 'block').reduce((a, r) => a + r.done, 0);
    const rows = rated.map((r, i) => `<div class="rate">
        <div class="rate-head"><div><b>${esc(r.name)}</b><span>${r.weight ? esc(E.lb(r.weight)) : 'Bodyweight'} · ${r.done} of ${r.target}</span></div></div>
        ${seg(`rate-${i}`, x.ratings[r.id] || '', [['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']])}
      </div>`).join('');
    return `<div class="sheet-top"><button data-action="close">Skip</button><button class="done" data-action="save-review">Save</button></div>
      <div class="date" style="margin-top:20px">${esc(s.dayName)}</div>
      <h1 id="sheet-title" tabindex="-1">${s.status === 'completed' ? 'Workout done' : 'Ended early'}</h1>
      <div class="stats">
        <div class="stat"><b>${minutes(s.durationSec).replace(' min', '')}</b><small>Minutes</small></div>
        <div class="stat"><b>${intervals}</b><small>Intervals</small></div>
        <div class="stat"><b>${s.completionPct}%</b><small>Done</small></div>
      </div>
      ${rows ? `<div class="section-label">How did it feel?</div>
      <p class="hint">Too easy shows ↑ next to it next time, too hard shows ↓. Tap the arrow to go up or down a dumbbell (or 5 seconds for bodyweight).</p>
      <div class="rows" style="border-top:0">${rows}</div>` : ''}
      <label class="field"><span>Note</span><textarea data-field="note" rows="3" placeholder="Anything to remember for next time">${esc(x.note)}</textarea></label>`;
  }

  function saveReview() {
    const s = state.sessions.find((x) => x.id === sheet.id);
    if (!s) { closeSheet(); return; }
    const d = state.days[s.dayId];
    const all = d ? d.blocks.flatMap((b) => b.items) : [];
    for (const r of s.results) {
      const rating = sheet.draft.ratings[r.id];
      if (!rating || r.section !== 'block') continue;
      r.rating = rating;
      const it = all.find((y) => y.id === r.id);
      if (it) it.trend = E.trendFor(rating);
    }
    s.note = sheet.draft.note.trim();
    s.reviewed = true;
    save();
    closeSheet();
    const ups = s.results.filter((r) => r.rating === 'easy').length;
    toast(ups ? `${plural(ups, 'exercise')} ready to go up` : 'Saved');
  }

  // ----- past workout -----

  function sessionSheet() {
    const s = state.sessions.find((x) => x.id === sheet.id);
    if (!s) return '';
    const t = new Date(s.startedAt);
    const time = s.startedAt ? t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
    const RATE = { easy: 'too easy', right: 'just right', hard: 'too hard' };
    const group = (sec, label) => {
      const rs = s.results.filter((r) => r.section === sec);
      if (!rs.length) return '';
      return `<div class="section-label">${label}</div><div class="results">${rs.map((r) => `<p>${esc(r.name)}<span>${[
        r.weight ? E.lb(r.weight) : '',
        `${r.done}/${r.target}`,
        r.status === 'done' ? '' : r.status,
        r.rating ? RATE[r.rating] : '',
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

  // ----- routines -----

  function routineSub(d) {
    const st = E.dayStats(d);
    const sec = E.estimateSeconds(E.buildPlan(d, { repSeconds: state.settings.repSeconds }));
    return st.exercises ? `${plural(st.exercises, 'exercise')} · ${plural(st.muscles, 'muscle')} · ≈ ${minutes(sec)}` : 'No exercises yet';
  }

  function routinesSheet() {
    const list = routines();
    const rows = list.map((d, k) => {
      const on = d.id === state.current;
      return `<div class="routine-row ${on ? 'on' : ''}">
        <button class="routine-pick" data-action="pick-routine" data-id="${esc(d.id)}" aria-pressed="${on}">
          <i aria-hidden="true">${k + 1}</i>
          <span><b>${esc(d.name)}</b><small>${esc(routineSub(d))}</small></span>
        </button>
        ${moreBtn(`data-action="routine" data-id="${esc(d.id)}"`, `Edit ${d.name}`)}
      </div>`;
    }).join('');
    const rot = state.rotation.map((id, k) => {
      const nm = state.days[id] ? state.days[id].name : id;
      return `<li class="${k === state.rotationAt ? 'next' : ''}"><i>${k + 1}</i>${esc(nm)}${k === state.rotationAt ? '<em>Up next</em>' : ''}</li>`;
    }).join('');
    return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">Routines</h1>
      <div class="section-label" style="margin-top:20px">Rotation</div>
      <p class="hint">After you finish a workout, the next one in this cycle comes up, then it repeats.</p>
      <ol class="rotation">${rot}</ol>
      <div class="form-actions" style="margin-top:14px"><button class="btn ghost block" data-action="edit-rotation">Edit rotation</button></div>
      <div class="section-label">All routines</div>
      <p class="hint">Tap one to do it now. The rotation picks up from there.</p>
      <div class="rows routines">${rows}</div>
      <div class="form-actions"><button class="btn block" data-action="new-routine">New routine</button></div>`;
  }

  function routineSheet() {
    const d = state.days[sheet.id];
    if (!d) return '';
    const k = state.order.indexOf(d.id);
    const n = state.order.length;
    return `<div class="sheet-top"><button data-action="close">Cancel</button>
        <button class="done" data-action="save-routine" data-needs-name ${sheet.draft.name.trim() ? '' : 'disabled'}>Save</button></div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">${esc(d.name)}</h1>
      <p class="lead">${esc(routineSub(d))}</p>
      <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(sheet.draft.name)}" maxlength="60" autocomplete="off"></label>
      <div class="field"><span>Place in list</span>${stepperLike(k, n)}</div>
      <div class="form-actions"><button class="btn ghost block" data-action="routine-copy">Duplicate</button></div>
      <div class="detail-actions">
        ${E.SEED_DAYS[d.id] ? '<button class="link" data-action="routine-reset">Reset to original</button>' : ''}
        <button class="link danger" data-action="routine-delete" ${n < 2 ? 'disabled' : ''}>Delete routine</button>
      </div>
      ${n < 2 ? '<p class="hint">You need at least one routine.</p>' : ''}`;
  }

  function rotationSheet() {
    const r = state.rotation;
    const rows = r.map((id, k) => {
      const nm = state.days[id] ? state.days[id].name : id;
      const next = k === state.rotationAt;
      return `<div class="rot-row ${next ? 'next' : ''}">
        <button class="rot-pick" data-action="rot-next" data-i="${k}" aria-label="Make ${esc(nm)} up next">
          <i aria-hidden="true">${k + 1}</i><span><b>${esc(nm)}</b>${next ? '<small>Up next</small>' : ''}</span></button>
        <button class="rot-btn" data-action="rot-move" data-i="${k}" data-delta="-1" aria-label="Earlier" ${k === 0 ? 'disabled' : ''}>↑</button>
        <button class="rot-btn" data-action="rot-move" data-i="${k}" data-delta="1" aria-label="Later" ${k === r.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="rot-btn" data-action="rot-remove" data-i="${k}" aria-label="Remove from rotation" ${r.length < 2 ? 'disabled' : ''}>×</button>
      </div>`;
    }).join('');
    return `<div class="sheet-top"><span></span><button class="done" data-action="close">Done</button></div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">Rotation</h1>
      <p class="lead">Finishing a workout moves to the next slot. A routine can be in here more than once. Tap a slot to make it up next.</p>
      <div class="rows">${rows}</div>
      <div class="field"><span>Add to the end</span>
        <div class="chips">${routines().map((d) => `<button class="chip" data-action="rot-add" data-id="${esc(d.id)}">+ ${esc(d.name)}</button>`).join('')}</div></div>
      <div class="detail-actions"><button class="link" data-action="rot-reset">Reset to Upper, Lower, Conditioning, Mobility, alternating A and B</button></div>`;
  }

  function stepperLike(k, n) {
    return `<div class="stepper">
      <button data-action="routine-move" data-delta="-1" aria-label="Earlier" ${k <= 0 ? 'disabled' : ''}>↑</button>
      <output>${k + 1} of ${n}</output>
      <button data-action="routine-move" data-delta="1" aria-label="Later" ${k >= n - 1 ? 'disabled' : ''}>↓</button>
    </div>`;
  }

  function newRoutineSheet() {
    const x = sheet.draft;
    const chip = (v, label) => `<button class="chip" data-action="routine-from" data-value="${esc(v)}" aria-pressed="${x.from === v}">${esc(label)}</button>`;
    return `<div class="sheet-top"><button data-action="close">Cancel</button>
        <button class="done" data-action="create-routine" data-needs-name ${x.name.trim() ? '' : 'disabled'}>Create</button></div>
      <h1 id="sheet-title" class="detail-name" tabindex="-1">New routine</h1>
      <label class="field"><span>Name</span><input type="text" data-field="name" value="${esc(x.name)}" placeholder="e.g. Full Body" maxlength="60" autocomplete="off"></label>
      <div class="field"><span>Start from</span>
        <div class="chips">${chip('', 'Blank')}${routines().map((d) => chip(d.id, `Copy of ${d.name}`)).join('')}</div>
        <p class="hint">${x.from ? 'Starts with the same warm-up, blocks and cool-down. Change anything after.' : 'Starts with one empty block. Add exercises from the library.'}</p></div>`;
  }

  // ----- settings -----

  function voiceFields(s) {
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

  function settingsSheet() {
    const s = state.settings;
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
      <div class="field"><span>Dynamic stretch pace</span>${stepper('repSeconds', s.repSeconds, 'pace', 2, 6, (v) => `${v} s per rep`)}</div>
      <div class="section-label">Data</div>
      <div class="rows">
        <button class="row-btn" data-action="export">Export backup <span>JSON</span></button>
        <button class="row-btn" data-action="import">Import backup <span>Replaces data</span></button>
      </div>
      <div class="section-label">About</div>
      <div class="rows">
        <div class="row-btn" style="cursor:default"><b>Version</b><span id="version">${esc(E.VERSION)} · ${esc(E.fromKey(E.RELEASED).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))}</span></div>
        <button class="row-btn" data-action="check-update">Check for updates <span>${updateReady ? 'Ready to install' : ''}</span></button>
      </div>
      <p class="hint" style="margin-top:20px">Everything stays on this device. No account.</p>`;
  }

  // ---------- actions ----------

  function openItem(sec, b, i) {
    const it = list(sec, b)[i];
    if (!it) return;
    openSheet({ type: 'item', mode: 'edit', sec, b, i, draft: JSON.parse(JSON.stringify(it)) });
  }

  function openAdd(dest) {
    const { sec, b } = destTo(dest);
    openSheet({ type: 'item', mode: 'add', dest, sec, b, i: -1, draft: newDraft(dest) });
  }

  function stepDraft(field, delta) {
    if (sheet.type === 'settings') {
      const s = state.settings;
      if (field === 'repSeconds') s.repSeconds = Math.min(6, Math.max(2, s.repSeconds + delta));
      save();
      renderSheet();
      return;
    }
    const x = sheet.draft;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    switch (field) {
      case 'seconds': x.seconds = x.kind === 'interval' ? E.stepSeconds(x.seconds, delta) : clamp(x.seconds + delta * 5, 5, 120); break;
      case 'weight': {
        const w = x.weight || 0;
        const step = delta > 0 ? E.weightStep(w) : E.weightStep(Math.max(0, w - 0.01));
        x.weight = E.cleanWeight(clamp(w + delta * step, 0, 200));
        break;
      }
      case 'sets': x.sets = clamp(x.sets + delta, 1, 5); break;
      case 'reps': x.reps = clamp(x.reps + delta, 2, 30); break;
      case 'rounds': x.rounds = clamp(x.rounds + delta, 1, 8); break;
      case 'rest': x.rest = clamp(x.rest + delta * 5, 0, 60); break;
      case 'roundRest': x.roundRest = clamp(x.roundRest + delta * 15, 0, 180); break;
      case 'allSeconds': x.allSeconds = E.stepSeconds(x.allSeconds, delta); x.allTouched = true; break;
    }
    renderSheet();
  }

  function setSeg(field, value) {
    if (sheet.type === 'settings') {
      const s = state.settings;
      if (field === 'tones') s.tones = value === 'on';
      if (field === 'audioMode') s.audioMode = value === 'silent' ? 'silent' : 'mix';
      if (field === 'voice') s.voice = value === 'on';
      if (field === 'voiceRate') s.voiceRate = Number(value) || 1;
      if (field === 'voice' || field === 'voiceRate') {
        save();
        renderSheet();
        if (s.voice) { Cues.unlock(s); Cues.say('Next: Dumbbell bench press.'); }
        return;
      }
      save();
      renderSheet();
      if (s.tones && (field === 'tones' || field === 'audioMode')) {
        Cues.unlock(s);
        Cues.go();
        setTimeout(() => { if (!R) Cues.release(); }, 1500);
      }
      return;
    }
    if (sheet.type === 'block' && field === 'block-on') {
      sheet.draft.off = value === 'off';
      renderSheet();
      return;
    }
    if (sheet.type === 'section') {
      const d = day();
      if (sheet.sec === 'warmup') d.warmupOn = value === 'on';
      else d.cooldownOn = value === 'on';
      save();
      renderSheet();
      return;
    }
    if (sheet.type === 'review') {
      const s = state.sessions.find((x) => x.id === sheet.id);
      const rated = s.results.filter((r) => r.section === 'block' && r.done > 0);
      const r = rated[Number(field.slice(5))];
      if (r) sheet.draft.ratings[r.id] = sheet.draft.ratings[r.id] === value ? '' : value;
      const y = sheetEl.scrollTop;
      renderSheet();
      sheetEl.scrollTop = y;
      return;
    }
    const x = sheet.draft;
    if (field === 'kind') {
      x.kind = value;
      if (value === 'static' && x.seconds > 120) x.seconds = 30;
    }
    if (field === 'sides') x.sides = value;
    renderSheet();
  }

  function handle(el) {
    const ds = el.dataset;
    const b = ds.b != null ? Number(ds.b) : -1;
    const i = ds.i != null ? Number(ds.i) : -1;
    switch (ds.action) {
      case 'view':
        view = ds.view;
        render();
        window.scrollTo(0, 0);
        break;
      case 'start':
        beginSession();
        break;
      case 'switch':
        openSheet({ type: 'routines' });
        break;
      case 'pick-routine':
        if (!state.days[ds.id]) break;
        state.current = ds.id;
        save();
        closeSheet();
        window.scrollTo(0, 0);
        break;
      case 'routine': {
        const d = state.days[ds.id];
        if (d) openSheet({ type: 'routine', id: d.id, draft: { name: d.name } });
        break;
      }
      case 'new-routine':
        openSheet({ type: 'new-routine', draft: { name: '', from: '' } });
        break;
      case 'routine-from':
        sheet.draft.from = ds.value;
        renderSheet();
        break;
      case 'edit-rotation':
        openSheet({ type: 'rotation' });
        break;
      case 'rot-next': {
        const k = Number(ds.i);
        const id = state.rotation[k];
        if (!state.days[id]) break;
        state.rotationAt = k;
        state.current = id;
        save();
        renderSheet();
        toast(`Up next: ${state.days[id].name}`);
        break;
      }
      case 'rot-move': {
        const k = Number(ds.i);
        const j = k + Number(ds.delta);
        const r = state.rotation;
        if (j < 0 || j >= r.length) break;
        [r[k], r[j]] = [r[j], r[k]];
        if (state.rotationAt === k) state.rotationAt = j;
        else if (state.rotationAt === j) state.rotationAt = k;
        save();
        renderSheet();
        break;
      }
      case 'rot-remove': {
        const k = Number(ds.i);
        const r = state.rotation;
        if (r.length < 2) break;
        r.splice(k, 1);
        if (k < state.rotationAt) state.rotationAt--;
        state.rotationAt %= r.length;
        save();
        renderSheet();
        break;
      }
      case 'rot-add':
        if (!state.days[ds.id]) break;
        state.rotation.push(ds.id);
        save();
        renderSheet();
        toast(`Added ${state.days[ds.id].name}`);
        break;
      case 'rot-reset': {
        if (!confirm('Reset the rotation to Upper, Lower, Conditioning, Mobility, Upper B, Lower B, Conditioning, Mobility?')) break;
        state.rotation = E.defaultRotation(state.days);
        state.rotationAt = Math.max(0, state.rotation.indexOf(state.current));
        save();
        renderSheet();
        break;
      }
      case 'create-routine': {
        const from = sheet.draft.from ? state.days[sheet.draft.from] : null;
        const r = E.newRoutine(sheet.draft.name, from, state.days);
        state.days[r.id] = r;
        state.order.push(r.id);
        state.current = r.id;
        save();
        closeSheet();
        window.scrollTo(0, 0);
        toast(`${r.name} created · add it to your rotation under Routines`);
        break;
      }
      case 'save-routine': {
        const d = state.days[sheet.id];
        const name = sheet.draft.name.trim().slice(0, 60);
        if (d && name) d.name = name;
        save();
        openSheet({ type: 'routines' });
        break;
      }
      case 'routine-copy': {
        const d = state.days[sheet.id];
        const r = E.newRoutine(`${d.name} copy`, d, state.days);
        state.days[r.id] = r;
        state.order.splice(state.order.indexOf(d.id) + 1, 0, r.id);
        save();
        openSheet({ type: 'routine', id: r.id, draft: { name: r.name } });
        toast('Copied · rename it here');
        break;
      }
      case 'routine-move': {
        const k = state.order.indexOf(sheet.id);
        const j = k + Number(ds.delta);
        if (k === -1 || j < 0 || j >= state.order.length) break;
        [state.order[k], state.order[j]] = [state.order[j], state.order[k]];
        save();
        renderSheet();
        break;
      }
      case 'routine-reset': {
        const d = state.days[sheet.id];
        if (!E.SEED_DAYS[d.id] || !confirm(`Reset ${d.name} to the original exercises? Your log is kept.`)) break;
        state.days[d.id] = JSON.parse(JSON.stringify(E.SEED_DAYS[d.id]));
        save();
        openSheet({ type: 'routines' });
        toast(`${state.days[d.id].name} reset`);
        break;
      }
      case 'routine-delete': {
        const d = state.days[sheet.id];
        if (state.order.length < 2) break;
        if (!confirm(`Delete ${d.name}? Past workouts stay in your log.`)) break;
        delete state.days[d.id];
        state.order = state.order.filter((id) => id !== d.id);
        Object.assign(state, E.removeFromRotation(state.rotation, state.rotationAt, d.id));
        if (!state.rotation.length) { state.rotation = state.order.slice(); state.rotationAt = 0; }
        if (state.current === d.id) state.current = state.rotation[state.rotationAt] || state.order[0];
        save();
        openSheet({ type: 'routines' });
        toast(`${d.name} deleted`);
        break;
      }
      case 'settings':
        openSheet({ type: 'settings' });
        break;
      case 'close':
        if (sheet && sheet.type === 'review' && !sheet.fresh) openSheet({ type: 'session', id: sheet.id });
        else if (sheet && (sheet.type === 'routine' || sheet.type === 'new-routine' || sheet.type === 'rotation')) openSheet({ type: 'routines' });
        else closeSheet();
        break;

      // workout list
      case 'item':
        openItem(ds.sec, b, i);
        break;
      case 'trend': {
        const it = list(ds.sec, b)[i];
        const dir = it && arrowFor(it, ds.sec);
        if (!dir) break;
        const p = E.progress(it, dir);
        it.weight = p.weight;
        it.seconds = p.seconds;
        it.trend = null;
        it.holdUntil = null;
        save();
        render();
        toast(`${it.name}: ${it.weight ? E.lb(it.weight) : E.clock(it.seconds)}`);
        break;
      }
      case 'add': {
        // Default to the first block that's on and isn't the Mobility Flow.
        const k = day().blocks.findIndex((bl) => !bl.off && !/^flow-/.test(bl.id));
        const dest = k >= 0 ? `b${k}` : 'new';
        openLibrary('add', { ...destTo(dest), dest });
        break;
      }
      case 'add-to':
        openLibrary('add', { ...destTo(ds.value), dest: ds.value });
        break;
      case 'make-own':
        openAdd(sheet.dest);
        break;
      case 'swap':
        openLibrary('swap', { sec: sheet.sec, b: sheet.b, i: sheet.i });
        break;
      case 'lib-dest': {
        const to = destTo(ds.value);
        const kind = destKind(ds.value);
        Object.assign(sheet, { dest: ds.value, sec: to.sec, b: to.b });
        if (kind !== sheet.kind) Object.assign(sheet, { kind, eq: '', muscle: '' });
        const y = sheetEl.scrollTop;
        renderSheet();
        sheetEl.scrollTop = y;
        break;
      }
      case 'lib-eq':
      case 'lib-muscle': {
        sheet[ds.action === 'lib-eq' ? 'eq' : 'muscle'] = ds.value;
        const y = sheetEl.scrollTop;
        const sx = (sheetEl.querySelector('.chips.scroll') || {}).scrollLeft || 0;
        renderSheet();
        sheetEl.scrollTop = y;
        const sc = sheetEl.querySelector('.chips.scroll');
        if (sc) sc.scrollLeft = sx;
        break;
      }
      case 'lib-pick':
        libPick(ds.value);
        break;
      case 'block': {
        const bl = day().blocks[b];
        const secs = bl.items.map((x) => x.seconds);
        openSheet({ type: 'block', b, draft: { name: bl.name || '', off: !!bl.off, rounds: bl.rounds, rest: bl.rest, roundRest: bl.roundRest, allSeconds: secs[0] || 45, allTouched: false } });
        break;
      }
      case 'section':
        openSheet({ type: 'section', sec: ds.sec });
        break;

      // item sheet
      case 'step':
        stepDraft(ds.field, Number(ds.delta));
        break;
      case 'seg':
        setSeg(ds.field, ds.value);
        break;
      case 'muscle': {
        const m = sheet.draft.muscles;
        const k = m.indexOf(ds.value);
        if (k === -1) m.push(ds.value); else m.splice(k, 1);
        renderSheet();
        break;
      }
      case 'dest': {
        const was = destKind(sheet.dest);
        sheet.dest = ds.value;
        const to = destTo(ds.value);
        sheet.sec = to.sec;
        sheet.b = to.b;
        if (destKind(ds.value) !== was) sheet.draft = newDraft(ds.value);
        renderSheet();
        break;
      }
      case 'sugg-up': {
        const it = list(sheet.sec, sheet.b)[sheet.i];
        const sg = it && suggestionFor(it, sheet.sec);
        if (!sg) break;
        it.weight = sg.to;
        it.trend = null;
        it.holdUntil = null;
        save();
        closeSheet();
        toast(`${it.name}: ${E.lb(it.weight)}`);
        break;
      }
      case 'sugg-hold': {
        const it = list(sheet.sec, sheet.b)[sheet.i];
        if (!it) break;
        it.holdUntil = E.addDays(today(), E.PROGRESS_DAYS);
        save();
        closeSheet();
        toast(`OK · asking again ${shortDate(it.holdUntil)}`);
        break;
      }
      case 'save-item':
        saveItem();
        break;
      case 'move': {
        const arr = list(sheet.sec, sheet.b);
        const j = sheet.i + Number(ds.delta);
        if (j < 0 || j >= arr.length) break;
        [arr[sheet.i], arr[j]] = [arr[j], arr[sheet.i]];
        save();
        closeSheet();
        break;
      }
      case 'remove': {
        const arr = list(sheet.sec, sheet.b);
        const it = arr[sheet.i];
        if (!confirm(`Remove ${it.name} from ${day().name}?`)) break;
        arr.splice(sheet.i, 1);
        save();
        closeSheet();
        toast(`Removed ${it.name}`);
        break;
      }

      // block sheet
      case 'save-block': {
        const bl = day().blocks[sheet.b];
        const x = sheet.draft;
        bl.name = x.name.trim().slice(0, 40);
        bl.off = !!x.off;
        bl.rounds = x.rounds;
        bl.rest = x.rest;
        bl.roundRest = x.roundRest;
        if (x.allTouched) bl.items.forEach((it) => { it.seconds = x.allSeconds; });
        save();
        closeSheet();
        break;
      }
      case 'block-move': {
        const arr = day().blocks;
        const j = sheet.b + Number(ds.delta);
        if (j < 0 || j >= arr.length) break;
        [arr[sheet.b], arr[j]] = [arr[j], arr[sheet.b]];
        save();
        closeSheet();
        break;
      }
      case 'block-remove': {
        const bl = day().blocks[sheet.b];
        const msg = bl.items.length ? `Delete block ${sheet.b + 1} and its ${plural(bl.items.length, 'exercise')}?` : `Delete block ${sheet.b + 1}?`;
        if (!confirm(msg)) break;
        day().blocks.splice(sheet.b, 1);
        save();
        closeSheet();
        break;
      }

      // review & history
      case 'save-review':
        saveReview();
        break;
      case 'review': {
        const s = state.sessions.find((x) => x.id === sheet.id);
        const ratings = {};
        s.results.forEach((r) => { if (r.rating) ratings[r.id] = r.rating; });
        openSheet({ type: 'review', id: s.id, draft: { ratings, note: s.note }, fresh: false });
        break;
      }
      case 'session':
        openSheet({ type: 'session', id: ds.id });
        break;
      case 'delete-session':
        if (!confirm('Delete this workout from your log?')) break;
        state.sessions = state.sessions.filter((x) => x.id !== sheet.id);
        save();
        closeSheet();
        break;
      case 'month': {
        const [y, m] = calMonth.split('-').map(Number);
        const d = new Date(y, m - 1 + Number(ds.delta), 1);
        calMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        render();
        break;
      }

      // settings
      case 'pick-voice':
        state.settings.voiceName = ds.value;
        save();
        renderSheet();
        Cues.unlock(state.settings);
        Cues.say('Next: Mobility flow. First up: body waves.');
        break;
      case 'test-voice':
        Cues.unlock(state.settings);
        Cues.say('Next: Dumbbell bench press.');
        break;
      case 'test-sound':
        Cues.unlock(state.settings);
        if (!state.settings.tones) { toast('Sounds are off'); break; }
        Cues.test();
        setTimeout(() => { if (!R) Cues.release(); }, 3000);
        break;
      case 'export':
        shareFile(JSON.stringify(state, null, 1), `work-it-${today()}.json`, 'application/json', 'Work it backup');
        break;
      case 'check-update':
        checkForUpdate();
        break;
      case 'apply-update':
        applyUpdate();
        break;
      case 'import':
        importData();
        break;
    }
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-action]');
    if (!el || el.disabled) return;
    handle(el);
  });

  sheetEl.addEventListener('input', (ev) => {
    const el = ev.target;
    if (sheet && sheet.type === 'library' && el.dataset.lib === 'q') {
      sheet.q = el.value;
      refreshLibList();
      return;
    }
    if (!sheet || !sheet.draft || !el.dataset.field) return;
    sheet.draft[el.dataset.field] = el.value;
    const done = sheetEl.querySelector('[data-action="save-item"], [data-needs-name]');
    if (done && el.dataset.field === 'name') done.disabled = !el.value.trim();
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (sheet) {
      if (sheet.type === 'review' && !sheet.fresh) openSheet({ type: 'session', id: sheet.id });
      else closeSheet();
    } else if (R) {
      if (R.pausedAt == null) pause(); else resume();
    }
  });

  // Pause when the app goes to the background: timers don't run there.
  function checkDay() {
    const t = today();
    if (t !== lastToday) {
      lastToday = t;
      if (!R && !sheet) render();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (R) pause(); }
    else { checkDay(); if (R) lockScreen(); }
  });
  window.addEventListener('pagehide', () => { if (R) pause(); });
  setInterval(checkDay, 60000);

  // Voices load asynchronously in most browsers.
  if (hasSpeech()) {
    speechSynthesis.addEventListener('voiceschanged', () => { if (sheet && sheet.type === 'settings') renderSheet(); });
  }

  // ---------- updates ----------
  //
  // The service worker serves the cached app, then fetches the new files in the
  // background. When a new version takes over, show a banner to reload into it
  // (never on the very first install, and never by itself mid-workout).

  let swReg = null;
  let updateReady = false;
  const banner = document.createElement('div');
  banner.className = 'update';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  document.body.appendChild(banner);

  function showUpdate() {
    updateReady = true;
    banner.innerHTML = `<span>A new version of Work it is ready</span><button data-action="apply-update">Reload</button>`;
    banner.hidden = false;
    if (sheet && sheet.type === 'settings') renderSheet();
  }

  function applyUpdate() {
    if (R && !confirm('Reload now? Your workout pauses and picks up where you left off.')) return;
    if (R) pause();
    location.reload();
  }

  function checkForUpdate() {
    if (updateReady) { applyUpdate(); return; }
    if (!swReg) { toast(`You have ${E.VERSION}`); return; }
    swReg.update().then(() => {
      if (swReg.installing || swReg.waiting) toast('Downloading the update…');
      else toast(`Up to date · ${E.VERSION}`);
    }).catch(() => toast('Can’t check while offline'));
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) showUpdate(); });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      swReg = reg;
      // Look for a new version whenever the app comes back to the front.
      document.addEventListener('visibilitychange', () => { if (!document.hidden && !R) reg.update().catch(() => {}); });
    }).catch(() => {});
  }

  render();
  if (state.active && state.active.date === today()) toast('Workout in progress · tap Resume');
})();
