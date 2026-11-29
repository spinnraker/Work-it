// Rowing instead of running: converts Run / Jog in saved routines.

import { ROW_EASY, ROW_STEADY } from './seeds.js';

// ---------- no running: rowing instead ----------

/**
 * Data saved before the switch to rowing: turn any "Run" / "Jog" interval in
 * any routine into Row / Easy Row (keeping its time), and a block named
 * "Run" into "Row". Returns how many were changed.
 */
export function runningToRowing(days) {
  let n = 0;
  for (const d of Object.values(days)) {
    for (const b of d.blocks) {
      if (/^run$/i.test(b.name || '')) b.name = 'Row';
      b.items = b.items.map((it) => {
        const easy = /^jog$/i.test(it.name);
        if (!easy && !/^run$/i.test(it.name)) return it;
        n++;
        const row = JSON.parse(JSON.stringify(easy ? ROW_EASY : ROW_STEADY));
        delete row.equipment;
        return { ...row, id: it.id, seconds: it.seconds };
      });
    }
  }
  return n;
}
