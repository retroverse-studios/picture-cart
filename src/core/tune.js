// A tune, as the bytes the player in src/tune.asm reads.
import { TVS } from './palette.js';
import { TUNES } from './tunes.js';

export const TUNE_NAMES = Object.keys(TUNES);
export const GAP = 90;                                     // frames of silence at the end, before it goes round

// Gives back { parts, notes }: where each part begins, and all the notes. A PAL console has fewer
// frames in a second, so a note gets fewer. Rounding the time a note ends, and not its length,
// keeps the two parts together.
export function tuneBytes(name, tv = 'ntsc') {
  const notes = [], parts = [];
  for (const list of TUNES[name].notes) {
    let at = 0, was = 0; parts.push(notes.length);
    for (const [tone, frames] of [...list, [0, GAP]]) { at += frames; const to = Math.round((at * TVS[tv].frames) / 60); notes.push(tone, to - was); was = to; }
    notes.push(0, 0);
  }
  if (notes.length > 256) throw new Error(name + ' is too long');
  return { parts, notes };
}
