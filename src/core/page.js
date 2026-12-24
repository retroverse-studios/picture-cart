// A page of the album: a photo, or several laid out together, with a mount around it and a
// caption under it. Photos are laid out first and converted as one picture. The mount and the
// words are then drawn on the converted picture, so they stay sharp.
import { KINDS, LINES } from './cart.js';
import { convert, DEFAULTS, frame, settled } from './convert.js';
import { colourOn } from './palette.js';
import { STYLES } from './styles.js';
import { lettering, wrongLetter } from './title.js';

export const PAGE = { ...DEFAULTS, high: LINES, layout: 'one', mount: 'none', mountColour: 'White', caption: '' };
// high: the lines there are, in the middle of the 192. paired: each two lines share their colours. A cartridge with music needs both
const pairs = (o) => !!o.paired || !!STYLES[o.style]?.cells;
export const MOUNTS = { White: 14, Cream: 254, Silver: 8, Gold: 42, Red: 66, Pink: 76, Purple: 100, Blue: 130, 'Sky blue': 170, Green: 196, Black: 0 };
const BARS = { none: 0, thin: 6, wide: 16 };                // lines of mount above the picture and under it

// Where the photos go, as rows of cells: [left, right, first row, last row] in halves of the width
const LAYOUTS = {
  one: { rows: 1, cells: [[0, 2, 0, 0]] },
  stack2: { rows: 2, cells: [[0, 2, 0, 0], [0, 2, 1, 1]] },
  stack3: { rows: 3, cells: [[0, 2, 0, 0], [0, 2, 1, 1], [0, 2, 2, 2]] },
  comic: { rows: 2, cells: [[0, 1, 0, 0], [1, 2, 0, 0], [0, 2, 1, 1]] },
  comic2: { rows: 2, cells: [[0, 2, 0, 0], [0, 1, 1, 1], [1, 2, 1, 1]] },
  side: { rows: 2, cells: [[0, 1, 0, 1], [1, 2, 0, 0], [1, 2, 1, 1]] },
  pair: { rows: 1, cells: [[0, 1, 0, 0], [1, 2, 0, 0]] },
  grid: { rows: 2, cells: [[0, 1, 0, 0], [1, 2, 0, 0], [0, 1, 1, 1], [1, 2, 1, 1]] },
};
export const LAYOUT_NAMES = Object.keys(LAYOUTS);
export const photosIn = (layout) => LAYOUTS[layout].cells.length;
const GAP = 4;                                              // lines between two photos, one above the other

// The cells of a layout in a picture `wide` pixels by `lines`, as { x, y, w, h }. Those side by
// side touch: the thin line between them is drawn later.
export function cells(layout, wide, lines, paired = false) {
  const { rows, cells: list } = LAYOUTS[layout], step = paired ? 2 : 1, edge = (r) => Math.round((r * (lines + GAP)) / rows / step) * step;
  return list.map(([a, b, from, to]) => ({ x: (a * wide) / 2, y: edge(from), w: ((b - a) * wide) / 2, h: edge(to + 1) - GAP - edge(from) }));
}

// The caption in rows that fit, at most three, and how many lines of the screen they take
const SPACE = 4, between = (o) => (pairs(o) ? 4 : 3);   // lines above the caption, and between its rows
function words(o) {
  const text = o.caption.toUpperCase().trim(), { wide } = KINDS[o.kind]; if (!text || wrongLetter(text)) return { rows: [], tall: 0 };
  const most = Math.floor((wide + 1) / 4), rows = [''];
  for (let word of text.split(/\s+/)) {
    while (word) {
      const now = rows.at(-1), next = now ? now + ' ' + word : word;
      if (next.length <= most) { rows[rows.length - 1] = next; break; }
      if (now) rows.push(''); else { rows[rows.length - 1] = word.slice(0, most); word = word.slice(most); if (word) rows.push(''); }
    }
  }
  const scale = o.kind === 'full' ? 4 : 2, kept = rows.slice(0, 3).filter(Boolean);
  return { rows: kept, scale, between: between(o), tall: SPACE + kept.length * (5 * scale + between(o)) - between(o) };
}

// Where everything goes: the most lines the photos may take, and where they start
function plan(o) {
  const bar = BARS[o.mount], { tall, rows, scale, between } = words(o), under = tall + (tall ? Math.max(bar, SPACE) : bar);
  return { bar, under, rows, scale, between, tall, even: pairs(o), over: (LINES - o.high) >> 1, room: (bar || tall ? o.high - bar - under : o.high) & ~1 };
}
const start = ({ bar, room, under, even, over }, lines, mounted) => (mounted ? over + bar + ((room - lines) >> 1) : (LINES - lines - under) >> 1) & (even ? ~1 : ~0);

// How the photos of a page lie: like convert.js's `frame`, with `top`, the first line. A page with
// several fills the room there is.
export function pageFrame(width, height, options) {
  const o = settled({ ...PAGE, ...options }), p = plan(o), alone = o.layout === 'one';
  const f = frame(width, height, { ...o, tall: Math.min(o.tall, p.room), ...(!alone && { shape: 'stretch', zoom: 1 }) });
  return { ...f, top: start(p, f.lines, p.bar) };
}

// img: the photo, or the sheet of photos if the layout has more than one.
// mono: a black and white version of the page, mount and all.
export function makePage(img, options, mono = false) {
  const o = settled({ ...PAGE, ...options }), alone = o.layout === 'one', p = plan(o), grey = (c) => (mono ? c & 14 : c);
  const made = convert(img, { ...o, tall: Math.min(o.tall, p.room), ...(mono && { colours: 0 }), ...(!alone && { shape: 'stretch', zoom: 1, x: 0.5, y: 0.5 }) });
  if (alone && !p.bar && !p.rows.length) return made;
  const one = dress(made, o, p, grey); if (!made.twin) return one;
  const { ink, bits } = dress({ ...made, ...made.twin }, o, p, grey); return { ...one, twin: { ink, bits } };
}
// Puts the mount, the lines between photos and the caption on a picture, or on one of two that take turns
function dress(made, o, p, grey) {
  const alone = o.layout === 'one', { wide, lines } = made, mount = p.bar ? grey(colourOn(o.tv, MOUNTS[o.mountColour] ?? 14)) : 0, top = start(p, lines, p.bar);
  const pic = { ...made, top, ink: new Uint8Array(LINES).fill(mount), paper: new Uint8Array(LINES).fill(mount), bits: new Uint8Array(LINES * wide), ...(p.bar && o.kind !== 'full' && { mount }) };
  pic.ink.set(made.ink.subarray(made.top, made.top + lines), top); pic.paper.set(made.paper.subarray(made.top, made.top + lines), top);
  pic.bits.set(made.bits.subarray(made.top * wide, (made.top + lines) * wide), top * wide);
  if (made.cells) { pic.cells = new Uint8Array(LINES * 2); pic.cells.set(made.cells.subarray(made.top * 2, (made.top + lines) * 2), top * 2); }
  if (!alone) {
    const at = cells(o.layout, wide, lines, pairs(o)), used = (x, y) => at.some((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h), split = wide / 2;
    for (let y = 0; y < lines; y++) {
      const row = top + y, inside = Array.from({ length: wide }, (_, x) => used(x, y));
      if (!inside.includes(true)) { pic.ink[row] = pic.paper[row] = mount; pic.bits.fill(0, row * wide, (row + 1) * wide); continue; }   // between two photos: the mount shows
      const dark = !made.cells && (pic.ink[row] & 14) < (pic.paper[row] & 14) ? 1 : 0;   // side by side there is no third colour to spare, so the line between is the darker of the two
      const divided = at.some((c) => c.x === split && y >= c.y && y < c.y + c.h) || at.some((c) => c.x + c.w === split && y >= c.y && y < c.y + c.h);
      for (let x = 0; x < wide; x++) if (!inside[x] || (divided && (x === split || (x === split - 1 && wide > 48)))) pic.bits[row * wide + x] = dark;
    }
  }
  let y = top + lines + SPACE;
  // Letters in a Detailed picture are lit half the time, and too faint on a light mount. They get a black plate
  const plate = KINDS[o.kind].duty < 1 && mount & 8 && p.rows.length, light = mount & 8 && !plate ? 0 : 14;
  if (plate) pic.paper.fill(0, y - 2, y + p.tall - SPACE + 2), pic.ink.fill(0, y - 2, y + p.tall - SPACE + 2);
  for (const text of p.rows) {
    const letters = lettering(text), left = (wide - letters[0].length) >> 1;
    for (let k = 0; k < 5 * p.scale; k++, y++) { pic.ink[y] = light; if (pic.cells) pic.cells.fill(light, (y >> 1) * 4, (y >> 1) * 4 + 4); [...letters[Math.floor(k / p.scale)]].forEach((c, x) => { if (c === '#') pic.bits[y * wide + left + x] = 1; }); }
    y += p.between;
  }
  return pic;
}
// The same picture in black and white, for one that was drawn and not converted
export const greyed = (pic) => ({ ...pic, ink: pic.ink.map((c) => c & 14), paper: pic.paper.map((c) => c & 14) });
