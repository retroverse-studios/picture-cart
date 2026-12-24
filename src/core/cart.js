// A converted picture is { kind, tv, wide, ink, paper, bits }: which type, 'pal' or 'ntsc' (if it
// does not say, ntsc), for each of the 192 lines two colour
// numbers, and for each of its pixels whether it is ink (1) or paper (0).
import { menuBank, TIMES } from './menu.js';
import { PALETTES, TVS } from './palette.js';
import { KERNELS } from './kernels.js';
import { PACK } from './pack.js';
import { settle } from './settle.js';
import { tuneBytes } from './tune.js';

//
// Two looks need more. `twin`: { ink, bits }, a second picture on the same paper. The two take turns, and
// the eye adds them up to four tones. It takes a second bank. `cells`: four colours for each two lines, for a
// Detailed picture whose columns have colours of their own (see cells.asm). `ink` is not used, and `paper` is black or the mount.
//
// A picture may also have a mount: the number of the colour at its sides. A Full screen one has no
// sides, but it can have a tune: the name of one in tunes.js, played while it shows.

export const LINES = 192;
// wide: pixels across. dot: how many of the screen's 160 positions one covers. left: where the
// picture starts. duty: how much of the time the ink is lit; the rest of the time it is paper.
export const KINDS = {
  wide: { wide: 96, dot: 1, left: 32, duty: 0.5 },
  steady: { wide: 48, dot: 1, left: 56, duty: 1 },
  full: { wide: 40, dot: 4, left: 0, duty: 1 },
};
// From one picture to the next: at once, a moment of black, curtains, doors, a slide, a blind, static, or any of the four that move
export const BETWEEN = ['cut', 'black', 'curtains', 'doors', 'slide', 'blind', 'static', 'any'];
export const MOST = 16;                                    // banks on one cartridge, each with one picture

// The sizes of cartridge: how many 4K banks, and the first bank-switch address.
const SIZES = [{ banks: 1, hot: 0xfff8 }, { banks: 2, hot: 0xfff8 }, { banks: 4, hot: 0xfff6 }, { banks: 8, hot: 0xfff4 }, { banks: 16, hot: 0xffe0 }];
export const sizeFor = (count) => SIZES.find((s) => s.banks >= count);

function bankOf(pic) {
  if (pic.tune && pic.kind !== 'full') throw new Error('only a full screen picture can have a tune');
  const form = pic.cells ? 'cells' : pic.kind, { at, code } = KERNELS[pic.tune ? 'sung' : form], rom = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
  PACK[form](rom, at, pic);
  if (pic.tune) { const { parts, notes } = tuneBytes(pic.tune, pic.tv); rom.set(parts, at.Parts); rom.set(notes, at.Notes); }
  settle(rom, at, pic.kind === 'steady' ? 96 : 192, !!pic.cells);
  return { rom, at, mount: pic.mount ?? 0 };
}

// How many banks a show needs, or more than MOST if it does not fit. twins: how many of the pictures, versions included, have one
export const banksFor = (count, { title, menu, mono, other, twins = 0 }) => twins + (title ? 1 : 0) + (menu ? 1 : 0) + count * (mono ? 2 : 1) * (other ? 2 : 1);

// pics: the pictures, one to a bank. In options:
//   title     a picture to start on
//   mono      black and white versions of the pictures, in the same order
//   other     second versions (steady, or with scanlines); otherMono, those in black and white
//   seconds   how long each picture stays, 0 for joystick only
//   between   what happens from one picture to the next, one of BETWEEN
//   shuffled  shows them in a new order each time round
//   menu      adds the options screen, where the player can change those three settings
//   tv        'ntsc' or 'pal'. The pictures have to have been made for it
export function buildCart(pics, { title, mono, other, otherMono, seconds = 0, between = 'cut', shuffled = false, menu = false, tv = 'ntsc' } = {}) {
  const all = [...(title ? [title] : []), ...pics.flatMap((p, i) => [p, ...(mono ? [mono[i]] : []), ...(other ? [other[i]] : []), ...(other && mono ? [otherMono[i]] : [])])];
  const front = (title ? 1 : 0) + (menu ? 1 : 0), twins = all.filter((p) => p.twin).length, count = all.length + (menu ? 1 : 0) + twins;
  if (!pics.length || count > MOST) throw new Error(`1 to ${MOST} banks, not ${count}`);
  if (!BETWEEN.includes(between)) throw new Error('no such change: ' + between);
  if (all.some((p) => (p.tv ?? 'ntsc') !== tv)) throw new Error('a picture was made for the other kind of TV');
  const { banks, hot } = sizeFor(count), out = new Uint8Array(banks * 4096), time = pics.length > 1 ? Math.round(seconds * TVS[tv].frames) : 0, made = all.map(bankOf);
  if (menu) made.splice(title ? 1 : 0, 0, menuBank(tv));
  // Which two banks take turns: for most pictures the same one twice. The second halves are after everything else
  made.forEach((m, b) => { m.turns = [b, b]; });
  all.forEach((p, i) => { if (!p.twin) return; const first = made[i + (menu && i >= (title ? 1 : 0) ? 1 : 0)]; first.turns = [first.turns[0], made.length]; made.push({ ...bankOf({ ...p, ...p.twin }), turns: first.turns }); });
  for (let b = 0; b < banks; b++) {
    const { rom, at, turns } = made[b % made.length];              // spare banks repeat a picture and are never shown
    out.set(rom, b * 4096);
    const put = (a, ...v) => out.set(v, b * 4096 + a);
    put(at.Switch + 1, hot & 255, hot >> 8);
    put(at.TopWait + 1, TVS[tv].show[0]); put(at.EndWait + 1, TVS[tv].show[1]); put(at.Press + 1, 2 * TVS[tv].frames);
    put(at.Mount, made[b % made.length].mount);
    put(at.Style, front || pics.length > 1 ? BETWEEN.indexOf(between) : 0);
    put(at.Begin, title ? 1 : 0); put(at.Home, front ? 1 : 0); put(at.Options, menu ? front : 0); put(at.Order, shuffled ? 1 : 0); put(at.Tick, Math.max(0, TIMES.indexOf(seconds)));
    if (at.Twin) put(at.Twin, ...turns);
    put(at.Count, pics.length);
    put(at.Time, time & 255, time >> 8);
    put(at.First, front); put(at.Monos, mono ? 1 : 0); put(at.Others, other ? 1 : 0);
    put(at.Sign, b);                                        // so that no two banks are the same: emulators take a repeat for a smaller cartridge
    // What tells emulators that a 64K cartridge is type EF: its name, or an instruction that switches banks
    if (banks === 16) { put(0xff8, 0x45, 0x46, 0x45, 0x46); put(at.Sign, 0xad, 0xe0, 0xff); }
  }
  return out;
}

// The same picture with every second line dark
export function scanlines(pic) {
  const dark = (list) => list.map((c, y) => (y & 1 ? 0 : c));
  // The two lines of a pair share the colours of colour cells, so there it is the dots that go
  if (pic.cells) return { ...pic, bits: pic.bits.map((v, i) => (Math.floor(i / pic.wide) & 1 ? 0 : v)) };
  return { ...pic, ink: dark(pic.ink), paper: dark(pic.paper), ...(pic.twin && { twin: { ...pic.twin, ink: dark(pic.twin.ink) } }) };
}

const LINEAR = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), ENCODE = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
// What the eye makes of ink that is lit for only part of the time
export const blend = (paper, ink, duty) => paper.map((p, c) => 255 * ENCODE(LINEAR(p / 255) * (1 - duty) + LINEAR(ink[c] / 255) * duty));

// How many TV frames a picture takes to show all of itself: 1, or 2 or 4 if it flickers
export const turns = (pic) => (KINDS[pic.kind].duty < 1 ? 2 : 1) * (pic.twin ? 2 : 1);

// The 160 x 192 screen the cartridge draws, as RGBA. `half` is null for the picture as the eye
// blends it, or the number of one of its frames, from 0. In a Detailed picture frame 0 shows the ink of the even 8-pixel
// columns and frame 1 the odd ones. If it has a twin, the next one or two frames show that.
export function screen(pic, half = null) {
  const colours = PALETTES[pic.tv ?? 'ntsc'], side = colours[(pic.mount ?? 0) >> 1];
  const { left, dot, duty } = KINDS[pic.kind], out = new Uint8ClampedArray(160 * LINES * 4), sees = (paper, ink) => (duty < 1 && half === null ? blend(paper, ink, duty) : ink);
  const other = pic.twin && half !== null && half >> (duty < 1 ? 1 : 0) & 1, { ink: inks, bits } = other ? { ...pic, ...pic.twin } : pic, both = pic.twin && half === null;
  for (let y = 0; y < LINES; y++) {
    const paper = colours[pic.paper[y] >> 1], ink = pic.cells ? [0, 1, 2, 3].map((k) => sees(paper, colours[pic.cells[(y >> 1) * 4 + k] >> 1])) : sees(paper, colours[inks[y] >> 1]);
    const second = both && sees(paper, colours[pic.twin.ink[y] >> 1]), tones = both && [paper, blend(paper, second, 0.5), blend(paper, ink, 0.5), blend(ink, second, 0.5)];
    for (let x = 0; x < 160; x++) {
      const px = Math.floor((x - left) / dot), on = x >= left && px < pic.wide, i = y * pic.wide + px;
      const lit = on && bits[i] && (duty === 1 || half === null || ((px >> 3) & 1) === (half & 1));
      out.set([...(!on ? side : both ? tones[pic.bits[i] * 2 + pic.twin.bits[i]] : lit ? (pic.cells ? ink[(px >> 3) & 3] : ink) : paper), 255], (y * 160 + x) * 4);
    }
  }
  return out;
}
