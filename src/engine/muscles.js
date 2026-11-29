// The muscle groups the app tracks.

// ---------- muscles ----------

// `view`: which side of the body diagram shows it.
export const MUSCLES = {
  chest: { name: 'Chest', view: 'front' },
  shoulders: { name: 'Shoulders', view: 'front' },
  biceps: { name: 'Biceps', view: 'front' },
  abs: { name: 'Abs', view: 'front' },
  quads: { name: 'Quads', view: 'front' },
  abductors: { name: 'Abductors', view: 'front' },
  lats: { name: 'Lats', view: 'back' },
  triceps: { name: 'Triceps', view: 'back' },
  'lower-back': { name: 'Lower back', view: 'back' },
  glutes: { name: 'Glutes', view: 'back' },
  hamstrings: { name: 'Hamstrings', view: 'back' },
  calves: { name: 'Calves', view: 'back' },
};
export const MUSCLE_IDS = Object.keys(MUSCLES);
