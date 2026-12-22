// Runs a cartridge in 6502.ts for some frames. Returns { frames: lines in each frame,
// width, height, pixels: the last frame, one number a pixel }.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), unwrap = (m) => m.default ?? m;
const Board = unwrap(require('6502.ts/lib/machine/stella/Board'));
const Config = unwrap(require('6502.ts/lib/machine/stella/Config'));
const Factory = unwrap(require('6502.ts/lib/machine/stella/cartridge/CartridgeFactory'));

export async function play(rom, count) {
  const board = new Board(Config.create({ tvMode: 0 }), await new Factory().createCartridge(rom)), video = board.getVideoOutput();
  const width = video.getWidth(), height = video.getHeight(), frames = []; let line = 0, start = 0, pixels = null;
  video.setSurfaceFactory(() => {
    const buffer = new Uint32Array(width * height), s = { getWidth: () => width, getHeight: () => height, getBuffer: () => buffer, getByteOrder: () => 0, fill: (v) => { buffer.fill(v); return s; } };
    return s;
  });
  video.newFrame.addHandler((s) => { frames.push(line - start); start = line; pixels = new Uint32Array(s.getBuffer()); });
  board.boot();
  while (frames.length < count && line < (count + 4) * 1000) { board.tick(228); line++; }
  if (frames.length < count) throw new Error(`only ${frames.length} of ${count} frames appeared`);
  return { frames, width, height, pixels };
}

// Where the 192-line picture is in the frame, and how many pixels differ from the one wanted.
export function differences(seen, want) {
  let best = { wrong: Infinity };
  for (let top = 0; top + 192 <= seen.height; top++) {
    let wrong = 0; const cols = new Map();
    for (let i = 0; i < 160 * 192; i++) {
      const p = seen.pixels[top * 160 + i];
      if ((p & 255) !== want[i * 4] || ((p >> 8) & 255) !== want[i * 4 + 1] || ((p >> 16) & 255) !== want[i * 4 + 2]) { wrong++; cols.set(i % 160, (cols.get(i % 160) ?? 0) + 1); }
    }
    if (wrong < best.wrong) best = { wrong, top, cols };
  }
  return best;
}
