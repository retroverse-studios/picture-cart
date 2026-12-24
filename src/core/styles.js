// Looks other than a photo's own dots: how the light in a photo becomes ink and paper. The ways
// of doing it come from Film to Atari (https://github.com/retroverse-studios/film-to-atari).
// There each was made for moving pictures. Here a still one can have 192 lines, on any type of picture.
//
// Every two lines share their colours, which keeps the colours calm from one line to the next.
import { colourOn, hueOn, PALETTES } from './palette.js';

// 'photo' and 'flat' are convert.js's own work. drawn: made here. inked: in two colours, chosen from INKS
export const STYLES = {
  photo: { label: 'Photo', about: 'Dots for the shades between' },
  flat: { label: 'Flat', about: 'No dots. On Full screen, big blocks' },
  twotone: { label: 'Two-tone', about: 'A light and a dark colour from the photo', drawn: true },
  bold: { label: 'Bold', about: 'Big shapes in two colours', drawn: true, inked: true },
  edges: { label: 'Edges', about: 'Outlines, like a line drawing', drawn: true, inked: true },
  shaded: { label: 'Shaded', about: 'Two colours, with dots like an old newspaper', drawn: true, inked: true },
};
// [behind, ink], the console's own numbers
export const INKS = { 'White on black': [0, 14], 'Green on black': [0, 204], 'Yellow on black': [0, 30], 'Orange on black': [0, 42], 'Blue on black': [0, 156], 'Yellow on blue': [130, 30], 'Black on gold': [254, 0], 'Black on white': [14, 0] };
// A photo in one colour from dark to light, as old prints and films were dyed. What white becomes
export const TINTS = { amber: [255, 190, 90], blue: [125, 170, 255], green: [130, 230, 140], rose: [255, 150, 170] };

const lum = (r, g, b) => r * 0.299 + g * 0.587 + b * 0.114, cap = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const at = (sorted, part) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))];

// The average of the square around each pixel, the edges repeated
function blur(from, w, h, r) {
  const go = (a, n, m, step, jump) => { const to = new Float32Array(a.length); for (let l = 0; l < m; l++) { const o = l * jump, v = (i) => a[o + Math.max(0, Math.min(n - 1, i)) * step]; let s = 0; for (let i = -r; i <= r; i++) s += v(i); for (let i = 0; i < n; i++) { to[o + i * step] = s / (2 * r + 1); s += v(i + r + 1) - v(i - r); } } return to; };
  return go(go(from, w, h, 1, w), h, w, w, 1);
}
// Half as wide and half as tall
const half = (a, w, h) => Float32Array.from({ length: w * h }, (_, i) => { const x = i % w, y = (i - x) / w, k = (y * w * 2 + x) * 2; return (a[k] + a[k + 1] + a[k + w * 2] + a[k + w * 2 + 1]) / 4; });
// The cut between dark and light that best makes two groups (Nobuyuki Otsu's method, 1979)
function parting(g) {
  const h = new Float64Array(256); let sum = 0; for (const v of g) { const k = Math.round(cap(v)); h[k]++; sum += k; }
  let w = 0, s = 0, best = -1, from = 0, to = 0; for (let k = 0; k < 256; k++) { w += h[k]; s += k * h[k]; if (!w || w === g.length) continue; const d = (s / w - (sum - s) / (g.length - w)) ** 2 * w * (g.length - w); if (d > best * 1.000001) { best = d; from = to = k; } else if (d >= best * 0.999999) to = k; }
  return (from + to) / 2;
}

// Each takes the grey of the photo at twice the size, W x H, and gives a 1 for every pixel of ink, w x h.
// detail: 0 as it is, up to 2 for more
const DRAW = {
  // Light that changes slowly across the photo is taken away first, so that a shape is not cut in two by it
  bold(grey, w, h, detail) {
    const W = w * 2, H = h * 2; let far = grey; for (let k = 0; k < 3; k++) far = blur(far, W, H, Math.round(W / 5)); const mean = far.reduce((s, v) => s + v, 0) / far.length;
    const near = blur(grey, W, H, 1), g = half(near.map((v, i) => 128 + (v - far[i] * 0.6 - mean * 0.4) * 1.6), w, h), soft = blur(g, w, h, 1), cut = parting(soft);
    return Uint8Array.from(g, (v, i) => (soft[i] + (v - soft[i]) * (0.6 + detail) > cut ? 1 : 0));
  },
  // John Canny's method (1986): where the light changes fastest, joined up from the strong places through the
  // weak ones. The change is measured with the operator of Irwin Sobel and Gary Feldman (1968)
  edges(grey, w, h, detail) {
    const W = w * 2, H = h * 2, g = blur(blur(grey, W, H, 1), W, H, 1), n = W * H, sx = new Float32Array(n), sy = new Float32Array(n), mag = new Float32Array(n), on = new Uint8Array(n), stack = [];
    const inside = (go) => { for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = i + W - 2; i < e; i++) go(i); };
    inside((i) => { const a = g[i - W - 1], c = g[i - W + 1], j = g[i + W - 1], l = g[i + W + 1]; sx[i] = c + 2 * g[i + 1] + l - a - 2 * g[i - 1] - j; sy[i] = j + 2 * g[i + W] + l - a - 2 * g[i - W] - c; mag[i] = Math.abs(sx[i]) + Math.abs(sy[i]); });
    const high = Math.max(36, Math.min(150, at(Float32Array.from(mag).sort(), 0.93))) * (1 - detail * 0.25), low = high * 0.4;
    inside((i) => { const m = mag[i]; if (m < low) return; const ax = Math.abs(sx[i]), ay = Math.abs(sy[i]), o = ay < ax * 0.414 ? 1 : ax < ay * 0.414 ? W : sx[i] * sy[i] > 0 ? W + 1 : W - 1; if (m > mag[i - o] && m >= mag[i + o]) { on[i] = 1; if (m >= high) { on[i] = 2; stack.push(i); } } });
    while (stack.length) { const i = stack.pop(); for (const o of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) if (on[i + o] === 1) { on[i + o] = 2; stack.push(i + o); } }
    return Uint8Array.from({ length: w * h }, (_, i) => { const x = (i % w) * 2, y = Math.floor(i / w) * 2 * W; return on[y + x] === 2 || on[y + x + 1] === 2 || on[y + W + x] === 2 || on[y + W + x + 1] === 2 ? 1 : 0; });
  },
  // Dots spread by Robert Floyd and Louis Steinberg's method (1976), a little brighter than the photo, as half the light is lost to the black between
  shaded(grey, w, h, detail) {
    const g = half(grey, w, h), soft = blur(g, w, h, 1), v = g.map((a, i) => (cap(a + (a - soft[i]) * (0.8 + detail)) / 255) ** 1.3), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let k = 0; k < w; k++) {
      const way = y & 1 ? -1 : 1, x = way > 0 ? k : w - 1 - k, i = y * w + x, e = v[i] - (out[i] = v[i] > 0.5 ? 1 : 0), to = (u, d, m) => { if (u >= 0 && u < w && y + d < h) v[(y + d) * w + u] += e * m; };
      to(x + way, 0, 7 / 16); to(x - way, 1, 3 / 16); to(x, 1, 5 / 16); to(x + way, 1, 1 / 16);
    }
    return out;
  },
};

// The console's colour closest to this one, from all of them or from one hue. A grey stays grey, as it would often turn olive
function picker(tv, colours) {
  const list = PALETTES[tv], hue = colours === 'all' ? null : hueOn(tv, colours), grey = list.map((c) => lum(...c)), closest = (from, v) => from.reduce((a, i) => (Math.abs(grey[i] - v) < Math.abs(grey[a] - v) ? i : a)), row = (k) => Array.from({ length: 8 }, (_, i) => k * 8 + i);
  const plain = row(0), one = hue === null ? null : [...new Set([0, ...row(hue)])], all = list.map((_, i) => i).filter((i) => tv !== 'pal' || (i > 15 && i < 112) || i < 8);   // PAL has grey four times
  return (...rgb) => {
    const [r, g, b] = rgb.map(cap), top = Math.max(r, g, b), v = lum(r, g, b), off = (i) => { const c = list[i]; return (c[0] - r) ** 2 * 0.3 + (c[1] - g) ** 2 * 0.59 + (c[2] - b) ** 2 * 0.11; };
    return 2 * (one ? closest(one, v) : top - Math.min(r, g, b) <= 10 + top * 0.12 ? closest(plain, v) : all.reduce((a, i) => (off(i) < off(a) ? i : a)));
  };
}
// Light or dark by what is around each pixel, known as adaptive thresholding, with the photo's own light and
// dark colour for each two lines
function twoTone(sides, w, h, detail, pick) {
  const s = sides.map((a) => half(a, w, h)), grey = s[0].map((_, i) => lum(s[0][i], s[1][i], s[2][i])), order = Float32Array.from(grey).sort(), lo = at(order, 0.02), hi = at(order, 0.98), R = h / 2;
  const g = grey.map((v) => cap(((v - lo) / Math.max(30, hi - lo)) * 255)), far = blur(blur(g, w, h, 8), w, h, 8), bits = Uint8Array.from(g, (v, i) => (v > 0.72 * far[i] + 33 - detail * 10 ? 1 : 0)), sum = new Float64Array(R * 8), rows = [[], []];
  for (let i = 0; i < w * h; i++) { const o = (Math.floor(i / w) >> 1) * 8 + bits[i] * 4; sum[o]++; for (let c = 0; c < 3; c++) sum[o + 1 + c] += s[c][i]; }
  for (let r = 0; r < R; r++) for (const b of [0, 1]) {
    // The rows around have a say, so that the colours do not jump from line to line
    let n = 1e-3; const c = [0, 0, 0]; for (let v = Math.max(0, r - 4); v <= Math.min(R - 1, r + 4); v++) { const k = 5 - Math.abs(v - r), o = v * 8 + b * 4; n += sum[o] * k; for (let q = 0; q < 3; q++) c[q] += sum[o + 1 + q] * k; }
    const m = (c[0] + c[1] + c[2]) / 3; rows[b].push(pick(...c.map((v) => ((m + (v - m) * 1.35) * (b ? 1.2 : 0.5)) / n)));
  }
  return { bits, paper: rows[0], ink: rows[1] };
}

// sides: the red, green and blue of the photo at twice the size, 0 to 255. Returns { bits: w x h, paper, ink: one for each two lines }
export function drawn(sides, w, h, { style, ink, sharpen, colours, tv }) {
  const detail = Math.max(-0.67, (sharpen - 0.5) / 0.75);
  if (style === 'twotone') return twoTone(sides, w, h, detail, picker(tv, colours));
  // On a light background the ink is the dark, except in Edges, where it is always the line
  const pair = INKS[ink] ?? INKS['White on black'], [paper, dot] = pair.map((c) => colourOn(tv, c)), light = (c) => lum(...PALETTES[tv][c >> 1]), flip = style !== 'edges' && light(dot) < light(paper);
  const bits = DRAW[style](sides[0].map((_, i) => lum(sides[0][i], sides[1][i], sides[2][i])), w, h, detail), grey = (c) => (String(colours) === '0' ? c & 14 : c);   // black and white is hue 0
  return { bits: flip ? bits.map((v) => 1 - v) : bits, paper: Array(h / 2).fill(grey(paper)), ink: Array(h / 2).fill(grey(dot)) };
}
