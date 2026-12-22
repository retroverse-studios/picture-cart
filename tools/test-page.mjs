// Opens the finished page in Chrome with no window, gives it a photo, and runs what it saves.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
import { chrome } from './chrome.mjs';
import { play } from './emulator.mjs';

function png(width, height, at) {
  const raw = Buffer.alloc((width * 3 + 1) * height); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw.set(at(x, y), y * (width * 3 + 1) + 1 + x * 3);
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head.set([8, 2], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/test photo.png', png(300, 200, (x, y) => [x * 0.8, y, 255 - x * 0.8]));
fs.writeFileSync('build/not-a-photo.png', 'hello');

const c = await chrome(pathToFileURL(path.resolve('site/index.html')).href), shown = 'Array.from(document.getElementById("tv").getContext("2d").getImageData(0,0,160,192).data).join()';
try {
  await c.wait(300); await c.shot('build/page.png', true);
  const first = await c.js(shown);
  await c.choose('build/test photo.png');
  assert.ok(await c.until('document.getElementById("note").textContent.startsWith("test photo")', 5000), 'the photo opens');
  let last = await c.js(shown); assert.notEqual(last, first);
  for (const [id, value] of [['shape', 'square'], ['zoom', '2'], ['x', '0.9'], ['y', '0.1'], ['colours', '0'], ['colours', 'all'], ['dither', 'pattern'], ['dither', 'none'], ['dither', 'spread'], ['brightness', '0.3'], ['contrast', '0.4'], ['colour', '0.3'], ['sharpen', '2']]) {
    await c.js(`(()=>{const e=document.getElementById('${id}');e.value='${value}';e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await c.wait(250);
    const now = await c.js(shown); assert.notEqual(now, last, `${id} changes the picture`); last = now;
  }
  await c.js('document.getElementById("save").click()'); await c.wait(800);
  await c.js('document.getElementById("png").click()'); await c.wait(1200);
  assert.deepEqual(fs.readdirSync(c.saved).sort(), ['test photo-atari.png', 'test photo.bin']);
  const { differences } = await import('./emulator.mjs'), rom = new Uint8Array(fs.readFileSync(path.join(c.saved, 'test photo.bin')));
  assert.equal(differences(await play(rom, 30), last.split(',').map(Number)).wrong, 0, 'the saved cartridge shows the preview');
  await c.choose('build/not-a-photo.png');
  assert.ok(await c.until('document.getElementById("msg").textContent.includes("could not read")', 5000), 'a file that is not a photo gets a message');
  await c.js('document.getElementById("reset").click()'); await c.wait(200); assert.equal(await c.js('document.getElementById("shape").value'), 'photo');
  assert.deepEqual(c.asked.filter((u) => /^(https?|wss?):/.test(u)), [], 'nothing is asked of the network');
  assert.deepEqual(c.errors, [], 'no errors');
  assert.ok(await c.js('fetch("https://example.com/").then(()=>false,()=>true)'), 'the page may not send anything');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 800, deviceScaleFactor: 1, mobile: true }); await c.wait(300);
  assert.ok(await c.js('document.documentElement.scrollWidth <= 375'), 'fits a phone'); 
  console.log('The page passes.');
} finally { await c.close(); }
