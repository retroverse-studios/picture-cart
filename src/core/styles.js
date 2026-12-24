// Looks other than a photo's own dots: how the light in a photo becomes ink and paper. The ways
// of doing it come from Film to Atari (https://github.com/retroverse-studios/film-to-atari).
// There each was made for moving pictures. Here a still one can have 192 lines, on any type of picture.
//
// Every two lines share their colours, which keeps the colours calm from one line to the next.
import { colourOn, hueOn, PALETTES } from './palette.js';

// 'photo' and 'flat' are convert.js's own work. drawn: made here. inked: in two colours, chosen from INKS.
// two: two pictures that take turns, for four tones. cells: four colours for each two lines, only as a Detailed picture.
// calm: what stands in for it where nothing may flicker
export const STYLES = {
  photo: { label: 'Photo', about: 'Dots for the shades between' },
  flat: { label: 'Flat', about: 'No dots. On Full screen, big blocks' },
  twotone: { label: 'Two-tone', about: 'A light and a dark colour from the photo', drawn: true },
  bold: { label: 'Bold', about: 'Big shapes in two colours', drawn: true, inked: true },
  edges: { label: 'Edges', about: 'Outlines, like a line drawing', drawn: true, inked: true },
  shaded: { label: 'Shaded', about: 'Two colours, with dots like an old newspaper', drawn: true, inked: true },
  fourtone: { label: 'Four-tone', about: 'Two colours and two shades between. Flickers', drawn: true, inked: true, two: true, calm: 'shaded' },
  fourown: { label: 'Four-tone colour', about: 'Four tones in colours from the photo. Flickers', drawn: true, two: true, calm: 'twotone' },
  fourcolours: { label: 'Four colours', about: 'Four for the whole picture, like a poster. Flickers', drawn: true, two: true, calm: 'flat' },
  cells: { label: 'Colour cells', about: 'Four colours of dots on every two lines, on black. Always Detailed', drawn: true, cells: true, calm: 'photo' },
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

// The colours there are to choose from, by their place in the list. PAL has grey four times
const choices = (tv, colours) => (colours === 'all' ? PALETTES[tv].map((_, i) => i).filter((i) => tv !== 'pal' || (i > 15 && i < 112) || i < 8) : [...new Set([0, ...Array.from({ length: 8 }, (_, i) => hueOn(tv, colours) * 8 + i)])]);
// The console's colour closest to this one, from all of them or from one hue. A grey stays grey, as it would often turn olive
function picker(tv, colours) {
  const list = PALETTES[tv], hue = colours === 'all' ? null : hueOn(tv, colours), grey = list.map((c) => lum(...c)), closest = (from, v) => from.reduce((a, i) => (Math.abs(grey[i] - v) < Math.abs(grey[a] - v) ? i : a)), row = (k) => Array.from({ length: 8 }, (_, i) => k * 8 + i);
  const plain = row(0), all = choices(tv, colours), one = hue === null ? null : all;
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


// --- four tones ---
// Two pictures with the same paper take turns, so a dot is lit in both, in one, in the other or in neither, and the eye
// adds them up. An old trick of the scene, often called flicker blending:
//   0  the paper    1  the dimmer ink    2  the brighter ink    3  both
// On every other two lines the two change places, so that the screen as a whole stays equally bright.
const LIN = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const glows = Object.fromEntries(Object.entries(PALETTES).map(([tv, list]) => [tv, list.map((c) => c.map(LIN))]));
// rows: { paper, a, b }, a colour for each two lines
function halves(tone, { paper, a, b }, w) {
  const R = paper.length, two = [0, 1].map(() => ({ ink: [], bits: new Uint8Array(tone.length) }));
  for (let r = 0; r < R; r++) { const x = r & 1; two[x].ink[r] = a[r]; two[1 - x].ink[r] = b[r]; for (let i = r * 2 * w; i < (r + 1) * 2 * w; i++) { two[x].bits[i] = tone[i] >> 1; two[1 - x].bits[i] = tone[i] & 1; } }
  return { paper, ...two[0], twin: two[1] };
}
// Each dot's tone. The line between dark and light is Two-tone's, by what is around the dot, and each side is parted once more
function tones(grey, w, h, detail) {
  const order = Float32Array.from(grey).sort(), lo = at(order, 0.02), hi = at(order, 0.98), g = grey.map((v) => cap(((v - lo) / Math.max(30, hi - lo)) * 255)), far = blur(blur(g, w, h, 8), w, h, 8);
  return Uint8Array.from(g, (v, i) => { const t = Math.max(8, 0.72 * far[i] + 33 - detail * 10); return v <= t ? (v <= t * 0.5 ? 0 : 1) : v > t + (255 - t) * 0.42 ? 3 : 2; });
}
// From `paper` to `ink`. If the ink is the darker, light and dark keep their places
function fourTone(grey, w, h, detail, [paper, ink], tv) {
  const G = glows[tv], P = G[paper >> 1], I = G[ink >> 1], want = P.map((v, c) => Math.sqrt(v + (I[c] - v) * 0.45)), off = (i) => G[i].reduce((s, v, c) => s + (Math.sqrt(v) - want[c]) ** 2, 0);
  const grey2 = (i) => i >> 3 === 0, same = choices(tv, 'all').filter((i) => !(grey2(paper >> 1) && grey2(ink >> 1)) || grey2(i)), middle = 2 * same.reduce((a, i) => (off(i) < off(a) ? i : a)), R = h / 2, light = (c) => lum(...PALETTES[tv][c >> 1]);
  const t = tones(grey, w, h, detail); return halves(light(ink) < light(paper) ? t.map((v) => 3 - v) : t, { paper: Array(R).fill(paper), a: Array(R).fill(ink), b: Array(R).fill(middle) }, w);
}
// In the photo's own colours, for each two lines
function fourOwn(s, grey, w, h, detail, pick) {
  const R = h / 2, t = tones(grey, w, h, detail), sum = new Float64Array(R * 16), rows = { paper: [], a: [], b: [] };
  for (let i = 0; i < w * h; i++) { const o = (Math.floor(i / w) >> 1) * 16 + t[i] * 4; sum[o]++; for (let c = 0; c < 3; c++) sum[o + 1 + c] += s[c][i]; }
  for (let r = 0; r < R; r++) {
    const c = [0, 1, 2, 3].map((k) => { let n = 1e-3; const m = [0, 0, 0]; for (let v = Math.max(0, r - 4); v <= Math.min(R - 1, r + 4); v++) { const much = 5 - Math.abs(v - r), o = v * 16 + k * 4; n += sum[o] * much; for (let q = 0; q < 3; q++) m[q] += sum[o + 1 + q] * much; } return n < 1 ? null : m.map((v) => v / n); });
    const light = c[3] ?? c[2] ?? c[1] ?? c[0], top = Math.min(240, lum(...light) * 1.25), strong = (q, to) => { const m = lum(...q), k = Math.min(3, to / Math.max(8, m)); return pick(...q.map((v) => (m + (v - m) * 1.35) * k)); };
    const deep = c[0] ?? c[1] ?? light, a = c[2] && c[3] ? c[2].map((v, i) => (v + c[3][i]) / 2) : light;
    rows.paper.push(strong(deep, lum(...deep) * 0.5)); rows.a.push(strong(a, top)); rows.b.push(strong(c[1] ?? c[2] ?? light, top * 0.72));
  }
  return halves(t, rows, w);
}
const WAYS = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];              // which of the three lighter colours is a alone, b alone, and both
// Four colours for the whole picture, found by k-means (Stuart Lloyd, 1957). The console has to make
// them from a paper and two inks, so what is shown is the nearest set that adds up. duty: how much of the time a dot is drawn
function fourColours(s, w, h, detail, { tv, colours, duty }) {
  const n = w * h, R = h / 2, soft = s.map((c) => blur(c, w, h, 1)), G = glows[tv], from = choices(tv, colours), px = []; for (let i = 0; i < n; i += 5) px.push(soft.map((c) => c[i]));
  const far = (a, b) => (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11, closest = (p, m) => { let b = 0, d = Infinity; for (let j = 0; j < 4; j++) { const e = far(p, m[j]); if (e < d) { d = e; b = j; } } return b; };
  let m = [px[0]], much; while (m.length < 4) { let most = -1, to = px[0]; for (const p of px) { const d = Math.min(...m.map((q) => far(p, q))); if (d > most) { most = d; to = p; } } m.push(to); }
  for (let k = 0; k < 12; k++) { const all = m.map(() => [0, 0, 0, 0]); for (const p of px) { const q = all[closest(p, m)]; q[3]++; for (let c = 0; c < 3; c++) q[c] += p[c]; } m = m.map((q, j) => (all[j][3] ? all[j].slice(0, 3).map((v) => v / all[j][3]) : q)); much = all.map((q) => q[3] / px.length); }
  // Which paper and inks, and which colour each tone stands for. Dots that are lit part of the time are dimmer, so the photo is taken as dimmer too
  const dim = duty < 1 ? 0.5 : 0.7, order = [0, 1, 2, 3].sort((a, b) => lum(...m[a]) - lum(...m[b])), want = m.map((q) => { const a = lum(...q); return q.map((v) => Math.sqrt(LIN(cap(a + (v - a) * 1.4)) * dim)); }), rest = order.slice(1), WEIGHT = [0.3, 0.59, 0.11];
  const cost = (g, j) => (0.15 + much[j]) * g.reduce((e, v, c) => e + (Math.sqrt(v) - want[j][c]) ** 2 * WEIGHT[c], 0), base = from.reduce((a, i) => (cost(G[i], order[0]) < cost(G[a], order[0]) ? i : a)), P = G[base], seen = (A, B) => P.map((p, c) => p * (1 - duty) + ((A[c] + B[c]) / 2) * duty);
  const one = G.map((g) => rest.map((j) => cost(seen(P, g), j))), shine = G.map((g) => lum(...g)); let best = { off: Infinity, a: base, b: base, x: 0, y: 1, z: 2 };
  for (const a of from) for (const b of from) for (const [x, y, z] of WAYS) { const off = one[a][x] + one[b][y]; if (off >= best.off) continue;
    // What is lighter in the photo has to be lighter here
    const of = []; of[x] = shine[base] + shine[a]; of[y] = shine[base] + shine[b]; of[z] = shine[a] + shine[b]; if (of[0] > of[1] || of[1] > of[2]) continue;
    const all = off + cost(seen(G[a], G[b]), rest[z]); if (all < best.off) best = { off: all, a, b, x, y, z }; }
  const stands = []; stands[order[0]] = 0; stands[rest[best.x]] = 2; stands[rest[best.y]] = 1; stands[rest[best.z]] = 3;
  const t = new Uint8Array(n), sharp = 1.1 + detail * 0.25; for (let i = 0; i < n; i++) t[i] = stands[closest(s.map((c, k) => soft[k][i] + (c[i] - soft[k][i]) * sharp), m)];
  return halves(t, { paper: Array(R).fill(base * 2), a: Array(R).fill(best.a * 2), b: Array(R).fill(best.b * 2) }, w);
}

// --- colour cells ---
// A colour for each 8 dots, the way MovieCart shares them out, with columns k, k + 4 and k + 8 sharing one: see cells.asm. The dots
// carry the light and dark, and the cells the colour. Returns { cells: four colours for each two lines, bits }
function colourCells(s, grey, w, h, detail, pick, tv) {
  const R = h / 2, C = w / 8, list = PALETTES[tv], soft = blur(grey, w, h, 1), order = Float32Array.from(grey).sort(), lo = at(order, 0.005), hi = at(order, 0.995), gain = Math.min(2.2, 245 / Math.max(30, hi - lo)), glow = list.map((c) => LIN(lum(...c)));
  const inks = new Uint8Array(R * 4), bits = new Uint8Array(w * h), light = grey.map((v, i) => cap((v + (v - soft[i]) * (1.1 + detail * 0.5) - lo * 0.9) * gain));
  // Each cell of two lines: its colour, how much light it has, and its brightest dot
  const cell = Array.from({ length: R * C }, (_, i) => { const r = Math.floor(i / C), c = [0, 0, 0]; let sum = 0, top = 0; for (const y of [r * 2, r * 2 + 1]) for (let x = (i % C) * 8, e = x + 8; x < e; x++) { const q = y * w + x; for (let k = 0; k < 3; k++) c[k] += s[k][q] / 16; sum += light[q] / 16; top = Math.max(top, light[q]); } return { c, sum, top, grey: Math.max(8, lum(...c)) }; });
  for (let r = 0; r < R; r++) for (let k = 0; k < 4; k++) {
    // The rows above and below have a say, so that the colour does not jump from line to line
    const near = []; let top = 40; for (let v = Math.max(0, r - 1); v <= Math.min(R - 1, r + 1); v++) for (let c = k; c < C; c += 4) { const one = cell[v * C + c]; near.push([one, (one.sum + 2) * (v === r ? 1 : 0.4)]); if (v === r) top = Math.max(top, one.top); }
    // As bright as the brightest cell needs. The error is not squared: two grey cells then outvote a bright
    // yellow one, where an average would turn all three a little yellow
    const to = Math.min(240, top), want = near.map(([o, n]) => [...o.c.map((v) => cap((v * to) / o.grey)), n]); let best = Infinity;
    for (const i of new Set(want.map((o) => pick(o[0], o[1], o[2])))) { const [x, y, z] = list[i >> 1]; let d = 0; for (const [a, b, c, n] of want) d += n * Math.sqrt((x - a) ** 2 * 0.3 + (y - b) ** 2 * 0.59 + (z - c) ** 2 * 0.11); if (d < best) { best = d; inks[r * 4 + k] = i; } }
  }
  // What a dot gets wrong is shared among its neighbours, as in Shaded
  let err = new Float32Array(w + 2), next = new Float32Array(w + 2);
  for (let y = 0; y < h; y++) {
    const way = y & 1 ? -1 : 1; let carry = 0; next.fill(0);
    for (let i = 0, x = way > 0 ? 0 : w - 1; i < w; i++, x += way) {
      const up = glow[inks[(y >> 1) * 4 + ((x >> 3) & 3)] >> 1], v = LIN(light[y * w + x]) + err[x + 1] + carry, lit = v > up / 2, e = Math.max(-0.35, Math.min(0.35, v - (lit ? up : 0))) * 0.9;
      bits[y * w + x] = lit ? 1 : 0; carry = (e * 7) / 16; next[x + 1 - way] += (e * 3) / 16; next[x + 1] += (e * 5) / 16; next[x + 1 + way] += e / 16;
    }
    [err, next] = [next, err];
  }
  return { cells: inks, bits, paper: Array(R).fill(0), ink: Array(R).fill(0) };
}

// sides: the red, green and blue of the photo at twice the size, 0 to 255. Returns { bits: w x h, paper, ink: one for each two lines }, with
// `twin` or `cells` for the looks that have them. duty: how much of the time a dot is drawn
export function drawn(sides, w, h, { style, ink, sharpen, colours, tv, duty }) {
  const detail = Math.max(-0.67, (sharpen - 0.5) / 0.75), s = () => sides.map((a) => half(a, w, h)), greyOf = (s) => s[0].map((_, i) => lum(s[0][i], s[1][i], s[2][i]));
  if (style === 'fourown') { const a = s(); return fourOwn(a, greyOf(a), w, h, detail, picker(tv, colours)); }
  if (style === 'fourcolours') return fourColours(s(), w, h, detail, { tv, colours, duty });
  if (style === 'cells') { const a = s(); return colourCells(a, greyOf(a), w, h, detail, picker(tv, colours), tv); }
  if (style === 'twotone') return twoTone(sides, w, h, detail, picker(tv, colours));
  // On a light background the ink is the dark, except in Edges, where it is always the line
  const pair = INKS[ink] ?? INKS['White on black'], [paper, dot] = pair.map((c) => colourOn(tv, c)), light = (c) => lum(...PALETTES[tv][c >> 1]), flip = style !== 'edges' && light(dot) < light(paper);
  if (style === 'fourtone') return fourTone(greyOf(s()), w, h, detail, String(colours) === '0' ? [paper & 14, dot & 14] : [paper, dot], tv);
  const bits = DRAW[style](sides[0].map((_, i) => lum(sides[0][i], sides[1][i], sides[2][i])), w, h, detail), grey = (c) => (String(colours) === '0' ? c & 14 : c);   // black and white is hue 0
  return { bits: flip ? bits.map((v) => 1 - v) : bits, paper: Array(h / 2).fill(grey(paper)), ink: Array(h / 2).fill(grey(dot)) };
}
