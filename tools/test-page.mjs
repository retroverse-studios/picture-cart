// Opens the finished page in Chrome with no window, gives it a photo, and runs what it saves.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
import { chrome } from './chrome.mjs';
import { differences, play } from './emulator.mjs';


function png(width, height, at) {
  const raw = Buffer.alloc((width * 3 + 1) * height); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw.set(at(x, y), y * (width * 3 + 1) + 1 + x * 3);
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head.set([8, 2], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/test photo.png', png(300, 200, (x, y) => [x * 0.8, y, 255 - x * 0.8]));
fs.writeFileSync('build/second.png', png(1200, 900, (x, y) => [y / 4, 255 - y / 4, x / 5]));
fs.writeFileSync('build/4k.png', png(3840, 2160, (x, y) => [x >> 4, y >> 4, 90]));
fs.writeFileSync('build/not-a-photo.png', 'hello');

const c = await chrome(pathToFileURL(path.resolve('site/index.html')).href), shown = 'Array.from(document.getElementById("tv").getContext("2d").getImageData(0,0,160,192).data).join()';
try {
  await c.wait(200);
  const first = await c.js(shown);
  await c.choose('build/test photo.png');
  assert.ok(await c.until('document.getElementById("note").textContent.startsWith("test photo")', 5000), 'the photo opens');
  const set = async (id, value) => { await c.js(`(()=>{const e=document.getElementById('${id}');e.value='${value}';e.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`); };
  let last = await c.js(shown); assert.notEqual(last, first);
  for (const [id, value] of [['kind', 'steady'], ['kind', 'full'], ['kind', 'wide'], ['shape', 'stretch'], ['shape', 'photo'], ['shape', 'square'], ['zoom', '2'], ['x', '0.9'], ['y', '0.1'], ['colours', '0'], ['colours', 'all'], ['dither', 'pattern'], ['dither', 'none'], ['dither', 'spread'], ['shrink', 'crisp'], ['brightness', '0.3'], ['contrast', '0.4'], ['colour', '0.3'], ['sharpen', '2']]) {
    await set(id, value);
    const now = await c.js(shown); assert.notEqual(now, last, `${id} changes the picture`); last = now;
  }
  const click = (id) => c.js(`document.getElementById('${id}').click()`), saved = (f) => path.join(c.saved, f);
  const arrives = async (f) => { for (let i = 0; i < 60 && !fs.existsSync(saved(f)); i++) await c.wait(100); await c.wait(100); assert.ok(fs.existsSync(saved(f)), f + ' is saved'); return fs.readFileSync(saved(f)); };
  await click('png'); await arrives('test photo-atari.png');
  // A steady picture, so that one frame of the saved cartridge is the whole preview
  await set('kind', 'steady'); const want = (await c.js(shown)).split(',').map(Number);
  await click('save'); const rom = new Uint8Array(await arrives('test photo.bin'));
  assert.equal(rom.length, 4096); assert.equal(differences(await play(rom, 30), want).wrong, 0, 'the saved cartridge shows the preview');
  // More pictures
  for (const [f, n] of [['build/second.png', 2], ['build/4k.png', 3]]) { await c.choose(f); assert.ok(await c.until(`document.getElementById('strip').children.length===${n}&&document.getElementById('size').textContent.startsWith('${n} ')`, 8000), f + ' is added'); }
  assert.ok((await c.js('document.getElementById("size").textContent')).includes('16K'));
  await set('kind', 'full'); await click('earlier'); await click('earlier'); await c.wait(300);
  const first3 = (await c.js(shown)).split(',').map(Number); await c.shot('build/page.png', true);
  await click('save'); const many = new Uint8Array(await arrives('pictures.bin'));
  assert.equal(many.length, 16384); assert.equal(differences(await play(many, 30), first3).wrong, 0, 'the picture moved to the front shows first');
  await click('all'); assert.ok(await c.until('document.getElementById("msg").textContent.startsWith("Every picture")', 5000));
  await click('remove'); await click('remove'); assert.equal(await c.js('document.getElementById("strip").children.length'), 1);
  // The flicker, on and off
  await set('kind', 'wide'); assert.equal(await c.js('document.getElementById("flickbox").hidden'), false);
  await click('flick'); const looks = new Set(); for (let i = 0; i < 40 && looks.size < 2; i++) { looks.add(await c.js(shown)); await c.wait(17); } assert.equal(looks.size, 2, 'two frames take turns');
  await click('flick'); await c.wait(150); const still = await c.js(shown); await c.wait(150); assert.equal(await c.js(shown), still);
  await c.choose('build/not-a-photo.png');
  assert.ok(await c.until('document.getElementById("msg").textContent.includes("could not read")', 5000), 'a file that is not a photo gets a message');
  await c.js('document.getElementById("reset").click()'); await c.wait(200); assert.equal(await c.js('document.getElementById("shape").value'), 'fill');
  assert.deepEqual(await c.js(`[...document.querySelectorAll('input,select')].filter((e) => ![...e.labels].some((l) => l.textContent.trim())).map((e) => e.id)`), [], 'every control has a name');
  assert.deepEqual(c.asked.filter((u) => /^(https?|wss?):/.test(u)), [], 'nothing is asked of the network');
  assert.deepEqual(c.errors, [], 'no errors');
  assert.ok(await c.js('fetch("https://example.com/").then(()=>false,()=>true)'), 'the page may not send anything');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 800, deviceScaleFactor: 1, mobile: true }); await c.wait(300); await c.shot('build/phone.png', true);
  assert.ok(await c.js('document.documentElement.scrollWidth <= 375'), 'fits a phone'); 
  console.log('The page passes.');
} finally { await c.close(); }
