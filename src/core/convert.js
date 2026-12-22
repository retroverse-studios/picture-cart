// Turns a photo into a picture the cartridge can show: 48 pixels by up to 192 lines, with two
// of the console's 128 colours on each line. No page code, so the tests use it too.
import { PALETTE } from './palette.js';
import { LINES, WIDE } from './cart.js';

// One 2600 pixel is about 12/7 as wide as a TV line is tall.
export const PIXEL_SHAPE = 12 / 7;

export const DEFAULTS = {
  shape: 'photo',          // 'photo' keeps the photo's own shape; or 'square', 'portrait', 'tall'
  zoom: 1, x: 0.5, y: 0.5, // how far in, and where
  colours: 'all',          // 'all', or one hue, 0 (grey) to 15
  dither: 'spread',        // 'spread' (error diffusion), 'pattern' (ordered) or 'none'
  brightness: 0, contrast: 0, colour: 1, sharpen: 0.5, levels: true,
};
const SHAPES = { square: 1, portrait: 3 / 4, tall: (WIDE * PIXEL_SHAPE) / LINES };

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

const LIGHT = PALETTE.map((c) => c.map((v) => LINEAR[v]));
const LAB = PALETTE.map((c, i) => { const o = [0, 0, 0]; lab(...LIGHT[i], o, 0); return o; });

// How many lines tall, and which part of the photo.
export function frame(width, height, o) {
  const tall = SHAPES.tall, shape = Math.max(tall, SHAPES[o.shape] ?? width / height);
  const lines = Math.max(8, Math.min(LINES, Math.round((WIDE * PIXEL_SHAPE) / shape / 2) * 2));
  let w = width, h = width / shape;
  if (h > height) { h = height; w = height * shape; }
  w /= o.zoom; h /= o.zoom;
  return { lines, x: (width - w) * o.x, y: (height - h) * o.y, w, h };
}

// Averages the light falling on each 2600 pixel. Returns linear RGB, 48 x lines.
function shrink(img, f) {
  const out = new Float32Array(WIDE * f.lines * 3), { data, width, height } = img;
  for (let y = 0; y < f.lines; y++) for (let x = 0; x < WIDE; x++) {
    const x0 = f.x + (x * f.w) / WIDE, x1 = f.x + ((x + 1) * f.w) / WIDE, y0 = f.y + (y * f.h) / f.lines, y1 = f.y + ((y + 1) * f.h) / f.lines;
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
function adjust(light, lines, o) {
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
      light[i * 3 + c] = LINEAR[Math.round(clamp((s - 0.5) * slope + 0.5 + o.brightness * 0.5) * 255)];
    }
  }
}

// The two colours whose mixes come closest to a line's pixels. A mix made of far-apart dots
// looks rough, so roughness counts against a pair a little.
const ROUGH = { spread: 0.12, pattern: 0.12, none: 1 };
function bestPair(line, choices, dither, tints) {
  const rough = ROUGH[dither]; let best = Infinity, pick = [choices[0], choices[0]];
  for (let i = 0; i < choices.length; i++) for (let j = i; j < choices.length; j++) {
    const a = tints[choices[i]], b = tints[choices[j]], d0 = b[0] - a[0], d1 = b[1] - a[1], d2 = b[2] - a[2], len = d0 * d0 + d1 * d1 + d2 * d2;
    let sum = 0;
    for (let x = 0; x < line.length && sum < best; x += 3) {
      const e0 = line[x] - a[0], e1 = line[x + 1] - a[1], e2 = line[x + 2] - a[2];
      const t = len ? clamp((e0 * d0 + e1 * d1 + e2 * d2) / len) : 0, f0 = e0 - t * d0, f1 = e1 - t * d1, f2 = e2 - t * d2;
      sum += f0 * f0 + f1 * f1 + f2 * f2 + rough * t * (1 - t) * len;
    }
    if (sum < best) { best = sum; pick = [choices[i], choices[j]]; }
  }
  return pick;
}

const CARRY = 0.25;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export function convert(img, options = {}) {
  const o = { ...DEFAULTS, ...options }, f = frame(img.width, img.height, o), light = shrink(img, f);
  adjust(light, f.lines, o);
  const pic = { ink: new Uint8Array(LINES), paper: new Uint8Array(LINES), bits: new Uint8Array(LINES * WIDE), lines: f.lines, top: (LINES - f.lines) >> 1 };
  const one = o.colours !== 'all', choices = one ? Array.from({ length: 8 }, (_, i) => Number(o.colours) * 8 + i) : PALETTE.map((_, i) => i);
  if (one && !choices.includes(0)) choices.unshift(0);     // black goes with any colour
  // With one hue only brightness is matched, so the hue's own tint does not count as an error.
  const tints = one ? LAB.map((c) => [c[0], 0, 0]) : LAB, lights = one ? LIGHT.map((c) => Array(3).fill(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])) : LIGHT;
  const line = new Float32Array(WIDE * 3), plain = light.slice();
  for (let y = 0; y < f.lines; y++) {
    const row = y * WIDE * 3;
    for (let x = 0; x < WIDE; x++) {
      const i = row + x * 3;
      // The colours are chosen from the photo, with only a little of the error passed down from
      // the line above. With all of it, each line overcorrects the last and the picture streaks.
      const v = [0, 1, 2].map((c) => clamp(plain[i + c] + CARRY * (light[i + c] - plain[i + c])));
      lab(...v, line, x * 3);
      if (one) line[x * 3 + 1] = line[x * 3 + 2] = 0;
    }
    const [p, q] = bestPair(line, choices, o.dither, tints), P = lights[p], Q = lights[q], at = pic.top + y;
    pic.paper[at] = p * 2; pic.ink[at] = q * 2;
    const d = Q.map((v, c) => v - P[c]), len = d.reduce((s, v) => s + v * v, 0), back = y & 1;
    for (let k = 0; k < WIDE; k++) {
      const x = back ? WIDE - 1 - k : k, i = row + x * 3, on = pic.bits, to = at * WIDE + x;
      if (o.dither === 'none') {
        const near = (c) => (line[x * 3] - c[0]) ** 2 + (line[x * 3 + 1] - c[1]) ** 2 + (line[x * 3 + 2] - c[2]) ** 2;
        on[to] = near(tints[q]) < near(tints[p]) ? 1 : 0; continue;
      }
      const t = len ? ((light[i] - P[0]) * d[0] + (light[i + 1] - P[1]) * d[1] + (light[i + 2] - P[2]) * d[2]) / len : 0;
      on[to] = t > (o.dither === 'pattern' ? BAYER[(y & 3) * 4 + (x & 3)] : 0.5) ? 1 : 0;
      if (o.dither !== 'spread') continue;
      // Pass on what this pixel got wrong (Floyd and Steinberg), without letting it pile up.
      const got = on[to] ? Q : P, step = back ? -1 : 1;
      for (let c = 0; c < 3; c++) {
        const e = Math.max(-0.5, Math.min(0.5, light[i + c] - got[c]));
        for (const [dx, dy, w] of [[step, 0, 7], [-step, 1, 3], [0, 1, 5], [step, 1, 1]]) if (x + dx >= 0 && x + dx < WIDE && y + dy < f.lines) light[i + c + (dy * WIDE + dx) * 3] += (e * w) / 16;
      }
    }
  }
  return pic;
}
