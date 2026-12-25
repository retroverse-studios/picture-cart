// The example album: Cart of Memories, a made-up family's pictures with our own song playing over them.
//
//   node tools/album.mjs          the cartridge and its video, from art/album/ and the song: site/album/,
//                                 and page/album.png. Needs ffmpeg
//   node tools/album.mjs --look   only build/album/sheet.png, each painting beside what the console shows
//
// Every page stays the same time, and the music is as long as all the pages together, so they come
// round together and most pictures arrive with their line of the song.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { screen, turns } from '../src/core/cart.js';
import { buildMusicCart, FRAME, framesFor, HIGH, narrow } from '../src/core/music.js';
import { makePage } from '../src/core/page.js';
import { LEVEL_RATE, levelSound, record, wav, WAV_RATE } from '../src/core/recording.js';
import { titlePicture } from '../src/core/title.js';
import { play } from './emulator.mjs';
import { png } from './png.mjs';

const STAY = 457, FROM = 3.5, RATE = 44100, SONG = 'site/song/cart-of-memories.mp3', OUT = 'site/album/', FPS = LEVEL_RATE / FRAME;
// The paintings in order, and how each is best drawn. Seconds into the song are FROM + 7.6 a page
const PAGES = JSON.parse(fs.readFileSync('art/album/pages.json', 'utf8'));
const ffmpeg = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1e9 }); if (r.status) throw new Error(String(r.stderr)); return r.stdout; };

const SIDE = 480, photo = (name) => ({ width: SIDE, height: SIDE, data: new Uint8ClampedArray(ffmpeg(['-i', `art/album/${name}.jpg`, '-vf', `scale=${SIDE}:${SIDE}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'])) });
const paintings = PAGES.map((p) => photo(p.name));
const title = narrow(titlePicture({ lines: ['CART OF', 'MEMORIES'], small: ['A MADE UP', 'FAMILY'], look: 'Sunset', behind: false }));
const pics = [title, ...PAGES.map((p, i) => makePage(paintings[i], { high: HIGH, paired: true, kind: 'wide', ...p.look }))];

// Each painting over what the console shows, eight to a row
{
  const W = 240, H = 180, GAP = 6, seen = pics.map((p) => screen(p)), rows = Math.ceil(PAGES.length / 8), cell = H * 2 + GAP * 2;
  const at = (x, y) => {
    const c = Math.floor(x / (W + GAP)), r = Math.floor(y / cell), i = r * 8 + c, u = x % (W + GAP), v = y % cell; if (i >= PAGES.length || u >= W || v >= H * 2) return [24, 24, 24];
    if (v < H) { const m = (W - H) / 2, a = Math.floor(((u - m) / H) * SIDE), b = Math.floor((v / H) * SIDE), k = (b * SIDE + a) * 4, d = paintings[i].data; return u < m || u >= m + H ? [0, 0, 0] : [d[k], d[k + 1], d[k + 2]]; }
    const k = (Math.floor(((v - H) / H) * 192) * 160 + Math.floor((u / W) * 160)) * 4, d = seen[i + 1]; return [d[k], d[k + 1], d[k + 2]];
  };
  fs.mkdirSync('build/album', { recursive: true }); fs.writeFileSync('build/album/sheet.png', png((W + GAP) * 8 - GAP, cell * rows, at)); console.log('build/album/sheet.png');
}
if (process.argv.includes('--look')) process.exit();

// The song, for as long as the pages take, fading in and out
const frames = pics.length * STAY, long = frames / FPS, slices = pics.reduce((n, p) => n + (p.twin ? 2 : 1), 0);
assert.ok(frames <= framesFor(slices, 512), `${long.toFixed(1)} seconds of music do not fit: there is room for ${(framesFor(slices, 512) / FPS).toFixed(1)}`);
const raw = ffmpeg(['-ss', String(FROM), '-t', String(long), '-i', SONG, '-af', `afade=t=in:d=0.3,afade=t=out:st=${long - 2}:d=2`, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
const got = record(new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3))), RATE, 'band'), levels = new Uint8Array(frames * FRAME).fill(6); levels.set(got.subarray(0, levels.length));
const rom = buildMusicCart(pics, levels, { seconds: STAY / 60, size: 512 });
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(OUT + 'cart-of-memories.bin', rom); console.log(`${OUT}cart-of-memories.bin: ${pics.length} pages, ${long.toFixed(1)} seconds of music`);

// All of it in the emulator, and round to the start again. Two frames of each page must be what the page shows, dot for dot
const want = pics.map((p) => Array.from({ length: turns(p) }, (_, h) => screen(p, h))), TOP = (192 - HIGH) / 2;
const same = (f, w) => { for (let y = TOP; y < TOP + HIGH - 1; y += 3) for (let x = 32; x < 128; x++) { const p = f.pixels[(y + 1) * 160 + x], k = (y * 160 + x) * 4; if ((p & 255) !== w[k] || ((p >> 8) & 255) !== w[k + 1] || ((p >> 16) & 255) !== w[k + 2]) return false; } return true; };
const began = []; let shown = -1;
const run = await play(rom, frames + STAY * 2, (_, n, f) => {
  if (shown >= 0 && want[shown].some((w) => same(f, w))) return;
  const next = (shown + 1) % pics.length; if (want[next].some((w) => same(f, w))) { shown = next; began.push(n); } else if (began.length && n - began.at(-1) > 3 && n - began.at(-1) < STAY - 3) throw new Error(`frame ${n} is not page ${shown}`);
}, null, 'ntsc', 'bankswitch_3E');
assert.deepEqual([...new Set(run.syncs.slice(3))], [262], 'every frame is 262 lines');
assert.ok(began.length > pics.length, 'every page comes, and the first again'); console.log('pages begin at frames', began.join(' '));
const turn = began[pics.length] - began[0]; assert.ok(Math.abs(turn - frames) < 6, `the pages come round in ${turn} frames and the music in ${frames}`);

// The video: each page as the eye blends its frames, so it does not flash, with the sound the chip makes
fs.writeFileSync('build/album/sound.wav', wav(levelSound(levels), WAV_RATE));
const size = `${960}x${720}`, list = pics.map((p, i) => { fs.writeFileSync(`build/album/page-${i}.rgba`, screen(p)); ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '160x192', '-i', `build/album/page-${i}.rgba`, '-vf', `scale=${size.replace('x', ':')}:flags=neighbor,setsar=1`, `build/album/page-${i}.png`]); fs.rmSync(`build/album/page-${i}.rgba`); return `file page-${i}.png\nduration ${(STAY / FPS).toFixed(4)}`; });
fs.writeFileSync('build/album/list.txt', list.join('\n') + `\nfile page-${pics.length - 1}.png\n`);
ffmpeg(['-f', 'concat', '-safe', '0', '-i', 'build/album/list.txt', '-i', 'build/album/sound.wav', '-t', String(long), '-r', '10', '-c:v', 'libx264', '-tune', 'stillimage', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-ac', '1', '-ar', '44100', '-movflags', '+faststart', OUT + 'cart-of-memories.mp4']);
// All the pages at once, for the page to show before the video plays
ffmpeg([...pics.flatMap((_, i) => ['-i', `build/album/page-${i}.png`]), '-filter_complex', pics.map((_, i) => `[${i}]scale=160:120:flags=area[v${i}];`).join('') + pics.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${pics.length}:layout=${pics.map((_, i) => `${(i % 4) * 160}_${(i >> 2) * 120}`).join('|')},split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none`, 'page/album.png']);
console.log(OUT + 'cart-of-memories.mp4');
