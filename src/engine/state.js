// Default settings and a fresh app state.

import { DEFAULT_DUMBBELLS, DEFAULT_KETTLEBELLS } from './progression.js';
import { defaultRotation } from './rotation.js';
import { SEED_DAYS, SEED_VERSION } from './seeds.js';
import './flow.js'; // built-in routines include the Mobility Flow

export function defaultSettings() {
  return {
    tones: true,
    // 'mix': cues play over your music (iPhone: needs the ringer on).
    // 'silent': cues play with the ringer off, but music pauses.
    audioMode: 'mix',
    voice: true, // announce the next exercise
    voiceName: '', // '' = the best voice installed
    voiceRate: 1,
    repSeconds: 3, // pace for dynamic stretches
    bodyweight: false, // Standard with no equipment (bodyweight.js)
    mode: 'standard', // workout length: 'express' (~22–27 min), 'standard' (~30–36) or 'full'
    dumbbells: DEFAULT_DUMBBELLS.slice(), // the weights you own (lb); weights only move between these
    kettlebells: DEFAULT_KETTLEBELLS.slice(),
  };
}

export function freshState() {
  return {
    days: JSON.parse(JSON.stringify(SEED_DAYS)),
    order: Object.keys(SEED_DAYS), // the routine list
    rotation: defaultRotation(SEED_DAYS), // the cycle; a routine can appear more than once
    rotationAt: 0, // the slot that's up next
    current: 'upper',
    seedVersion: SEED_VERSION,
    settings: defaultSettings(),
    sessions: [],
    cardio: [], // cardio done outside the app: { id, date, minutes, kind }
    bodyFat: [], // body fat readings, oldest first: { date, value }
    backup: { at: null, snoozeUntil: null }, // last export (ms), and when to ask again after Later
    program: null, // training level, if started (program.js)
    active: null,
  };
}
