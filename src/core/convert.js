// Turns a photo into a picture the cartridge can show: 40, 48 or 96 pixels by up to 192 lines,
// with two of the console's 128 colours on each line. No page code, so the tests use it too.
import { hueOn, PALETTES, TVS } from './palette.js';
import { KINDS, LINES } from './cart.js';
import { drawn, STYLES, TINTS } from './styles.js';

// Width over height of a picture that uses all 192 lines
export const fullShape = (kind, tv = 'ntsc') => (KINDS[kind].wide * KINDS[kind].dot * TVS[tv].pixel) / LINES;

export const DEFAULTS = {
  tv: 'ntsc',              // or 'pal'
  kind: 'wide',            // see KINDS in cart.js
  shape: 'fill',           // 'fill' the picture area, cropping; 'stretch' the whole photo to it; 'photo' for its own shape; 'square'
  tall: 192,               // the most lines it may use. The rest of the screen is black
  zoom: 1, x: 0.5, y: 0.5, // how far in, and where
  style: 'photo',          // see STYLES in styles.js
  ink: 'White on black',   // for the styles in two colours: one of INKS
  negative: false,         // true: light and dark change places
  colours: 'all',          // 'all'; or one hue, 0 (grey) to 15, numbered as on an NTSC console; or 'amber' or another of TINTS
  shrink: 'smooth',        // 'smooth' averages the photo behind each pixel; 'crisp' takes the colour at its centre
  dither: 'spread',        // 'spread' (error diffusion), 'pattern' (ordered) or 'none'
  paired: false,           // true: each two lines share their colours, as a cartridge with music needs
  brightness: 0, contrast: 0, colour: 1, sharpen: 0.5, levels: true,
};

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const encode = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

// Oklab (Björn Ottosson), where equal distances look about equally different.
function lab(r, g, b, out, i) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  out[i] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  out[i + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  out[i + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
}

const LIGHTS = Object.fromEntries(Object.entries(PALETTES).map(([tv, list]) => [tv, list.map((c) => c.map((v) => LINEAR[v]))]));

// Colour cells are always a Detailed picture, whatever the setting. With music every picture is, and there is no room for cells
export const settled = (o) => (o.paired ? { ...o, kind: 'wide', style: STYLES[o.style]?.cells ? STYLES[o.style].calm : o.style } : STYLES[o.style]?.cells && o.kind !== 'wide' ? { ...o, kind: 'wide' } : o);
// How many lines tall, and which part of the photo. A picture taller than it may be is cropped.
export function frame(width, height, o) {
  const { wide, dot } = KINDS[o.kind], most = (fullShape(o.kind, o.tv) * LINES) / o.tall, shape = Math.max(most, { photo: width / height, square: 1 }[o.shape] ?? most);
  const lines = Math.max(8, Math.min(LINES, Math.round((wide * dot * TVS[o.tv].pixel) / shape / 2) * 2));
  let w = width, h = height;
  if (o.shape !== 'stretch') { h = width / shape; if (h > height) { h = height; w = height * shape; } }
  w /= o.zoom; h /= o.zoom;
  return { wide, lines, x: (width - w) * o.x, y: (height - h) * o.y, w, h };
}

// Averages the light falling on each 2600 pixel. Returns linear RGB, wide x lines.
function shrink(img, f, crisp) {
  const WIDE = f.wide, out = new Float32Array(WIDE * f.lines * 3), { data, width, height } = img;
  for (let y = 0; y < f.lines; y++) for (let x = 0; x < WIDE; x++) {
    let x0 = f.x + (x * f.w) / WIDE, x1 = f.x + ((x + 1) * f.w) / WIDE, y0 = f.y + (y * f.h) / f.lines, y1 = f.y + ((y + 1) * f.h) / f.lines;
    if (crisp) { x0 = Math.min(width - 1, Math.floor((x0 + x1) / 2)); x1 = x0 + 1; y0 = Math.min(height - 1, Math.floor((y0 + y1) / 2)); y1 = y0 + 1; }
    let r = 0, g = 0, b = 0, all = 0;
    for (let v = Math.floor(y0); v < y1; v++) for (let u = Math.floor(x0); u < x1; u++) {
      const part = (Math.min(u + 1, x1) - Math.max(u, x0)) * (Math.min(v + 1, y1) - Math.max(v, y0));
      if (part <= 0) continue;
      const i = (Math.min(v, height - 1) * width + Math.min(u, width - 1)) * 4, a = (data[i + 3] / 255) * part;   // see-through is black
      r += LINEAR[data[i]] * a; g += LINEAR[data[i + 1]] * a; b += LINEAR[data[i + 2]] * a; all += part;
    }
    out.set([r / all, g / all, b / all], (y * WIDE + x) * 3);
  }
  return out;
}

// Brightness and the rest, done on the values as the eye sees them.
function adjust(light, WIDE, lines, o) {
  const n = WIDE * lines, v = Float32Array.from(light, encode), grey = (i) => 0.299 * v[i * 3] + 0.587 * v[i * 3 + 1] + 0.114 * v[i * 3 + 2];
  if (o.levels) {                                          // most of the way to a full stretch between the darkest and brightest 1%
    const all = Float32Array.from({ length: n }, (_, i) => grey(i)).sort(), dark = all[Math.floor(n * 0.01)], bright = all[Math.floor(n * 0.99)];
    const lo = dark * 0.8, hi = 1 - (1 - bright) * 0.8;
    if (bright - dark > 0.05) for (let i = 0; i < v.length; i++) v[i] = clamp((v[i] - lo) / (hi - lo));   // a flat photo is left alone
  }
  if (o.sharpen) {
    const was = v.slice();
    for (let y = 0; y < lines; y++) for (let x = 0; x < WIDE; x++) for (let c = 0; c < 3; c++) {
      const at = (dx, dy) => was[(Math.max(0, Math.min(lines - 1, y + dy)) * WIDE + Math.max(0, Math.min(WIDE - 1, x + dx))) * 3 + c];
      v[(y * WIDE + x) * 3 + c] += o.sharpen * (at(0, 0) - (at(-1, 0) + at(1, 0) + at(0, -1) + at(0, 1)) / 4);
    }
  }
  const slope = o.contrast >= 0 ? 1 + 2 * o.contrast : 1 + o.contrast, full = o.colours === 'all' ? o.colour : 0;
  for (let i = 0; i < n; i++) {
    const g = grey(i);
    for (let c = 0; c < 3; c++) {
      const s = g + (v[i * 3 + c] - g) * full;
      const w = clamp((s - 0.5) * slope + 0.5 + o.brightness * 0.5);
      light[i * 3 + c] = LINEAR[Math.round((o.negative ? 1 - w : w) * 255)];
    }
  }
}

// Keeps the light and gives it one colour
function dye(light, tint) {
  for (let i = 0; i < light.length; i += 3) { const v = 0.299 * encode(light[i]) + 0.587 * encode(light[i + 1]) + 0.114 * encode(light[i + 2]); for (let c = 0; c < 3; c++) light[i + c] = LINEAR[Math.round(clamp(v) * tint[c])]; }
}

// Every paper and ink a line could have, with the colours their dots look like. In a picture
// that flickers a dot is lit half the time, so it looks like a blend of its ink and the paper,
// and which colour is the paper matters.
const lists = new Map();
function pairsFor(colours, duty, tv) {
  const key = [colours, duty, tv].join(); if (lists.has(key)) return lists.get(key);
  const one = colours !== 'all', choices = one ? [...new Set([0, ...Array.from({ length: 8 }, (_, i) => hueOn(tv, colours) * 8 + i)])] : LIGHTS[tv].map((_, i) => i).filter((i) => tv !== 'pal' || (i > 15 && i < 112) || i < 8), LIGHT = LIGHTS[tv];   // PAL has grey four times
  const list = [];
  for (const p of choices) for (const q of choices) {
    if (duty === 1 && q < p) continue;
    let P = LIGHT[p], Q = LIGHT[q].map((v, c) => P[c] * (1 - duty) + v * duty);
    // With one hue only brightness is matched, so the hue's own tint does not count as an error.
    if (one) [P, Q] = [P, Q].map((c) => Array(3).fill(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]));
    list.push({ p, q, P, Q });
  }
  // a: the paper in Oklab. d: from there to the lit dot. Flat arrays, since this is the slow part.
  const a = new Float32Array(list.length * 3), d = new Float32Array(list.length * 3), len = new Float32Array(list.length), t = [0, 0, 0], u = [0, 0, 0];
  list.forEach(({ P, Q }, i) => { lab(...P, t, 0); lab(...Q, u, 0); for (let c = 0; c < 3; c++) { a[i * 3 + c] = t[c]; d[i * 3 + c] = u[c] - t[c]; len[i] += (u[c] - t[c]) ** 2; } });
  const out = { list, a, d, len, one }; lists.set(key, out); return out;
}

// How badly pair i suits these pixels, or anything over `limit` once it is worse than that. A
// mix made of far-apart dots looks rough, so roughness counts against a pair a little.
const ROUGH = { spread: 0.12, pattern: 0.12, none: 1 };
function cost({ a, d, len }, i, pixels, rough, limit) {
  const a0 = a[i * 3], a1 = a[i * 3 + 1], a2 = a[i * 3 + 2], d0 = d[i * 3], d1 = d[i * 3 + 1], d2 = d[i * 3 + 2], l = len[i]; let sum = 0;
  for (let x = 0; x < pixels.length && sum < limit; x += 3) {
    const e0 = pixels[x] - a0, e1 = pixels[x + 1] - a1, e2 = pixels[x + 2] - a2, t = l ? clamp((e0 * d0 + e1 * d1 + e2 * d2) / l) : 0;
    const f0 = e0 - t * d0, f1 = e1 - t * d1, f2 = e2 - t * d2;
    sum += f0 * f0 + f1 * f1 + f2 * f2 + rough * t * (1 - t) * l;
  }
  return sum;
}
// The best pair for a line: all of them against every fourth pixel or so, then the best few
// against all of the pixels.
const FEW = 64;
function bestPair(pairs, line, rough) {
  const every = 4, some = new Float32Array(Math.floor(line.length / 3 / every) * 3), n = pairs.list.length;
  for (let i = 0; i < some.length; i += 3) for (let c = 0; c < 3; c++) for (let k = 0; k < every; k++) some[i + c] += line[i * every + k * 3 + c] / every;
  const top = []; let limit = Infinity;
  for (let i = 0; i < n; i++) {
    const v = cost(pairs, i, some, rough, limit); if (v >= limit) continue;
    let k = top.length; while (k && top[k - 1][0] > v) k--;
    top.splice(k, 0, [v, i]); if (top.length > FEW) top.pop(); if (top.length === FEW) limit = top[FEW - 1][0];
  }
  let best = Infinity, pick = 0;
  for (const [, i] of top) { const v = cost(pairs, i, line, rough, best); if (v < best) { best = v; pick = i; } }
  return pairs.list[pick];
}

const CARRY = 0.25;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export function convert(img, options = {}) {
  const o = { ...settled({ ...DEFAULTS, ...options }) }, f = frame(img.width, img.height, o), WIDE = f.wide, style = STYLES[o.style] ?? STYLES.photo, tint = TINTS[o.colours];
  if (tint) o.colours = 'all'; if (o.style === 'flat') o.dither = 'none';
  // The drawn styles start from twice the size, and sharpen in their own way
  const twice = style.drawn ? 2 : 1, light = shrink(img, { ...f, wide: WIDE * twice, lines: f.lines * twice }, o.shrink === 'crisp');
  adjust(light, WIDE * twice, f.lines * twice, style.drawn ? { ...o, sharpen: 0 } : o);
  if (tint) dye(light, tint);
  const pic = { kind: o.kind, tv: o.tv, wide: WIDE, ink: new Uint8Array(LINES), paper: new Uint8Array(LINES), bits: new Uint8Array(LINES * WIDE), lines: f.lines, top: ((LINES - f.lines) >> 1) & (style.cells || o.paired ? ~1 : ~0) };   // cells: a pair of lines begins on an even one
  if (style.drawn) {
    const sides = [0, 1, 2].map((c) => Float32Array.from({ length: light.length / 3 }, (_, i) => encode(light[i * 3 + c]) * 255)), made = drawn(sides, WIDE, f.lines, { ...o, duty: KINDS[o.kind].duty });
    const lay = (from, to) => { to.bits.set(from.bits, pic.top * WIDE); for (let y = 0; y < f.lines; y++) to.ink[pic.top + y] = from.ink[y >> 1]; };
    lay(made, pic); for (let y = 0; y < f.lines; y++) pic.paper[pic.top + y] = made.paper[y >> 1];
    if (made.twin) lay(made.twin, pic.twin = { ink: new Uint8Array(LINES), bits: new Uint8Array(LINES * WIDE) });
    if (made.cells) { pic.cells = new Uint8Array(LINES * 2); pic.cells.set(made.cells, pic.top * 2); }
    return pic;
  }
  const pairs = pairsFor(o.colours, KINDS[o.kind].duty, o.tv), line = new Float32Array(WIDE * 3), plain = light.slice(), near = [0, 0, 0], both = o.paired && new Float32Array(WIDE * 6); let shared;
  for (let y = 0; y < f.lines; y++) {
    const row = y * WIDE * 3;
    for (let x = 0; x < WIDE; x++) {
      const i = row + x * 3;
      // The colours are chosen from the photo, with only a little of the error passed down from
      // the line above. With all of it, each line overcorrects the last and the picture streaks.
      for (let c = 0; c < 3; c++) near[c] = clamp(plain[i + c] + CARRY * (light[i + c] - plain[i + c]));
      lab(near[0], near[1], near[2], line, x * 3);
      if (pairs.one) line[x * 3 + 1] = line[x * 3 + 2] = 0;
    }
    if (both && !(y & 1)) {                                // the colours that suit this line and the next together
      both.set(line); both.set(line, WIDE * 3);
      if (y + 1 < f.lines) for (let x = 0; x < WIDE; x++) { const i = row + (WIDE + x) * 3, to = (WIDE + x) * 3; lab(clamp(plain[i]), clamp(plain[i + 1]), clamp(plain[i + 2]), both, to); if (pairs.one) both[to + 1] = both[to + 2] = 0; }
      shared = bestPair(pairs, both, ROUGH[o.dither]);
    }
    const { p, q, P, Q } = both ? shared : bestPair(pairs, line, ROUGH[o.dither]), at = pic.top + y;
    pic.paper[at] = p * 2; pic.ink[at] = q * 2;
    const d = Q.map((v, c) => v - P[c]), len = d.reduce((s, v) => s + v * v, 0), back = y & 1, on = pic.bits;
    const a = [0, 0, 0], b = [0, 0, 0]; lab(...P, a, 0); lab(...Q, b, 0);
    for (let k = 0; k < WIDE; k++) {
      const x = back ? WIDE - 1 - k : k, i = row + x * 3, to = at * WIDE + x;
      if (o.dither === 'none') {
        const off = (c) => (line[x * 3] - c[0]) ** 2 + (line[x * 3 + 1] - c[1]) ** 2 + (line[x * 3 + 2] - c[2]) ** 2;
        on[to] = off(b) < off(a) ? 1 : 0; continue;
      }
      const t = len ? ((light[i] - P[0]) * d[0] + (light[i + 1] - P[1]) * d[1] + (light[i + 2] - P[2]) * d[2]) / len : 0;
      on[to] = t > (o.dither === 'pattern' ? BAYER[(y & 3) * 4 + (x & 3)] : 0.5) ? 1 : 0;
      if (o.dither !== 'spread') continue;
      // Pass on what this pixel got wrong (Floyd and Steinberg), without letting it pile up.
      const got = on[to] ? Q : P, step = back ? -1 : 1;
      for (let c = 0; c < 3; c++) {
        const e = Math.max(-0.5, Math.min(0.5, light[i + c] - got[c]));
        if (x + step >= 0 && x + step < WIDE) light[i + c + step * 3] += (e * 7) / 16;
        if (y + 1 >= f.lines) continue;
        const below = i + c + WIDE * 3; light[below] += (e * 5) / 16;
        if (x - step >= 0 && x - step < WIDE) light[below - step * 3] += (e * 3) / 16;
        if (x + step >= 0 && x + step < WIDE) light[below + step * 3] += e / 16;
      }
    }
  }
  return pic;
}
