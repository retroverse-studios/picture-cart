// Runs a cartridge in 6502.ts for some frames. `each(board, n, picture)` is called after frame n,
// and can press buttons or keep what it shows; `before(board)`, before the console is on. `tv` is 'ntsc' or 'pal'. type: the sort of cartridge, if it is not to be guessed. Returns { frames: lines in each frame, width,
// height, pixels: the last frame, one number a pixel, syncs: the lines from each VSYNC to the next }.
// `frames` counts from the top of one picture to the top of the next, as the emulator does. A TV
// goes by `syncs`. They differ for one frame when a game has its picture higher on the screen.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), unwrap = (m) => m.default ?? m;
const Board = unwrap(require('6502.ts/lib/machine/stella/Board'));
const Config = unwrap(require('6502.ts/lib/machine/stella/Config'));
const Factory = unwrap(require('6502.ts/lib/machine/stella/cartridge/CartridgeFactory'));

export async function play(rom, count, each, before, tv = 'ntsc', type) {
  const board = new Board(Config.create({ tvMode: tv === 'pal' ? 1 : 0 }), await new Factory().createCartridge(rom, type)), video = board.getVideoOutput();
  const width = video.getWidth(), height = video.getHeight(), frames = [], syncs = []; let line = 0, last = null, sync = 0, start = 0, pixels = null;
  video.setSurfaceFactory(() => {
    const buffer = new Uint32Array(width * height), s = { getWidth: () => width, getHeight: () => height, getBuffer: () => buffer, getByteOrder: () => 0, fill: (v) => { buffer.fill(v); return s; } };
    return s;
  });
  video.newFrame.addHandler((s) => { frames.push(line - start); start = line; pixels = new Uint32Array(s.getBuffer()); each?.(board, frames.length, { width, height, pixels, tv }); });
  const bus = board.getBus(), write = bus.write;
  bus.write = function (address, value) {
    if ((address & 0x10bf) === 0) { if ((value & 2) && !sync) { if (last !== null) syncs.push(line - last); last = line; } sync = value & 2; }
    return write.call(this, address, value);
  };
  before?.(board);
  board.boot();
  while (frames.length < count && line < (count + 4) * 1000) { board.tick(228); line++; }
  if (frames.length < count) throw new Error(`only ${frames.length} of ${count} frames appeared`);
  return { frames, syncs, width, height, pixels, tv };
}

// How many of the screen's 160 x 192 pixels differ from the ones wanted. The picture has to
// start on the first line the beam is on. On a PAL screen the emulator begins 11 to 15 lines
// higher, and two more once it has seen 50 frames; the VSYNCs stay 312 lines apart throughout.
export function differences(seen, want) {
  const count = (from) => { let wrong = 0; for (let i = 0; i < 160 * 192; i++) { const p = seen.pixels[from + i]; if ((p & 255) !== want[i * 4] || ((p >> 8) & 255) !== want[i * 4 + 1] || ((p >> 16) & 255) !== want[i * 4 + 2]) wrong++; } return wrong; };
  return { wrong: seen.tv === 'pal' ? Math.min(...[11, 12, 13, 14, 15, 16, 17].map((n) => count(160 * n))) : count(0) };
}
