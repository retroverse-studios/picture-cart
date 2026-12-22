// A lighthouse at dusk, drawn by this program, 240 x 320: a hard picture, for the tests. The page
// opens with a photo, page/earthrise.jpg, and falls back on this.
export function example() {
  const width = 240, height = 320, data = new Uint8ClampedArray(width * height * 4);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let c = y < 130 ? mix([30, 30, 100], [196, 76, 124], y / 130) : mix([196, 76, 124], [255, 186, 84], (y - 130) / 90);
    const sun = Math.hypot(x - 62, y - 196); c = sun < 30 ? [255, 240, 176] : mix([255, 214, 130], c, 0.4 + (sun - 30) / 70);
    if (y > 226) { c = mix([176, 96, 110], [16, 34, 88], (y - 226) / 60); if (Math.abs(x - 62) < 34 - (y - 226) / 4 && (y >> 3) & 1) c = [255, 206, 120]; }
    const hill = 316 - 74 * Math.exp(-(((x - 160) / 74) ** 2)); if (y > hill) c = mix([60, 116, 70], [14, 44, 40], (y - hill) / 60);
    const dx = x - 160, half = 19 + (y - 84) / 11;
    if (x < 144 && Math.abs(y - 66) < (150 - x) / 5) c = mix(c, [255, 246, 190], 0.6);                  // its beam
    if (y >= 84 && y < 252 && Math.abs(dx) < half) c = mix((Math.floor((y - 84) / 34) & 1) ? [214, 50, 42] : [250, 242, 228], [40, 20, 50], (dx + half) / (half * 3));
    if (y >= 78 && y < 84 && Math.abs(dx) < 27) c = [36, 22, 44];
    if (y >= 52 && y < 78 && Math.abs(dx) < 15) c = [255, 246, 160];
    if (y >= 30 && y < 52 && Math.abs(dx) < (y - 26) * 0.8) c = [170, 36, 40];
    data.set([...c, 255], (y * width + x) * 4);
  }
  return { width, height, data };
}
