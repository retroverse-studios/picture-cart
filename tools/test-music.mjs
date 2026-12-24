// Music all the way through, on the page: a recording is added, heard, played, saved, opened again and taken off.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { wav } from '../src/core/recording.js';
import { chrome } from './chrome.mjs';
import { play } from './emulator.mjs';
import { png } from './png.mjs';

fs.mkdirSync('build/music', { recursive: true });
fs.writeFileSync('build/music/one.png', png(300, 240, (x, y) => [x * 0.8, y, 255 - x * 0.8])); fs.writeFileSync('build/music/two.png', png(300, 240, (x, y) => ((x - 150) ** 2 + (y - 120) ** 2 < 6000 ? [240, 200, 60] : [20, 40, 120])));
fs.writeFileSync('build/music/song.wav', wav(Float32Array.from({ length: 22050 * 40 }, (_, i) => 0.4 * Math.sin(i * (0.05 + 0.02 * Math.floor(i / 11025 % 4)))), 22050));   // 40 seconds of four notes
const open = () => chrome(pathToFileURL(path.resolve('site/index.html')).href), c = await open(); let other;
const text = (id) => c.js(`document.getElementById('${id}').textContent`), click = (id) => c.js(`document.getElementById('${id}').click()`), off = (id) => c.js(`document.getElementById('${id}').disabled`);
const set = async (id, value) => { await c.js(`(()=>{const e=document.getElementById('${id}'),v=${JSON.stringify(value)};if(typeof v==='boolean')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await c.idle(); };
// Puts a file from build/music in one of the page's file boxes
const give = (page, id, name, type) => page.js(`(()=>{const b=Uint8Array.from(atob(${JSON.stringify(fs.readFileSync('build/music/' + name).toString('base64'))}),(x)=>x.charCodeAt(0)),d=new DataTransfer();d.items.add(new File([b],${JSON.stringify(name)},{type:'${type}'}));const e=document.getElementById('${id}');e.files=d.files;e.dispatchEvent(new Event('change'))})()`);
const saved = async (page, name, id) => { const f = path.join(page.saved, name); fs.rmSync(f, { force: true }); await page.js(`document.getElementById('${id}').click()`); for (let i = 0; i < 200 && !fs.existsSync(f); i++) await page.wait(100); await page.wait(150); assert.ok(fs.existsSync(f), name + ' is saved: ' + await page.js('document.getElementById("msg").textContent')); return new Uint8Array(fs.readFileSync(f)); };
try {
  await c.idle(); await c.choose('build/music/one.png'); await c.wait(300); await c.idle(); await c.choose('build/music/two.png'); await c.wait(300); await c.idle();
  await set('system', 'pal'); await set('mono', true); const before = await saved(c, 'pictures (PAL).bin', 'save');
  await give(c, 'musicfile', 'one.png', 'audio/mpeg'); assert.ok(await c.until('document.getElementById("musicnote").textContent.includes("could not read")', 8000), 'a file that is not sound gets a message');
  await give(c, 'musicfile', 'song.wav', 'audio/wav'); assert.ok(await c.until('!document.getElementById("musicbox").hidden', 15000), await text('musicnote')); await c.idle();
  assert.match(await text('musicnote'), /^song: 40 seconds of it plays and begins again/); assert.match(await text('size'), /2 pages and 40 seconds of music, a 256K/); for (const id of ['system', 'between', 'menu', 'mono', 'other', 'tune', 'kind']) assert.equal(await off(id), true, id + ' is off'); assert.equal(await off('seconds'), false);
  await set('msize', '128'); assert.match(await text('musicnote'), /31 seconds of it plays, then fades/); await set('mstart', '25'); assert.match(await text('musicnote'), /1[45] seconds/); await set('mstart', '0'); await c.shot('build/music/page.png', true);
  // The preview shows the picture the cartridge does, one line lower
  await c.js('document.querySelector(\'[data-style="fourown"]\').click()'); await c.idle(); await set('titled', true); await set('t1', 'our'); await c.js('document.getElementById("strip").children[0].click()'); await c.wait(100);
  const want = (await c.js('Array.from(document.getElementById("tv").getContext("2d").getImageData(0,0,160,192).data).join()')).split(',').map(Number), rom = await saved(c, 'pictures.bin', 'save'); assert.equal(rom.length, 131072);
  // Two frames, each with half the columns, blended as the page blends them
  const two = []; let volumes = new Set(); const r = await play(rom, 40, (b, n, f) => { if (n >= 38) two.push(f.pixels); if (n === 5) b.getBus().event.write.addHandler(() => { if ((b.getBus().getLastAddresBusValue() & 0x10bf) === 0x19) volumes.add(b.getBus().getLastDataBusValue() & 15); }); }, null, 'ntsc', 'bankswitch_3E');
  assert.deepEqual([...new Set(r.syncs.slice(3))], [262]); assert.ok(volumes.size > 6, 'there is sound');
  const lin = (v) => (v <= 0.04045 * 255 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4); let bad = 0; for (let y = 20; y < 172; y++) for (let x = 0; x < 160; x++) for (let k = 0; k < 3; k++) { const g = two.map((p) => lin((p[(y + 1) * 160 + x] >> (8 * k)) & 255)); if (Math.abs((g[0] + g[1]) / 2 - lin(want[(y * 160 + x) * 4 + k])) > 0.012) bad++; } assert.ok(bad < 30, 'the title is what the page showed: ' + bad);
  // Hearing it, and playing it, which always asks as every page flickers
  await click('hear'); assert.ok(await c.until('!document.getElementById("heard").hidden&&document.getElementById("heard").src.startsWith("blob:")', 20000), await text('musicnote')); assert.ok(await c.until('document.getElementById("heard").duration>25', 5000)); await c.js('document.getElementById("heard").pause()');
  await click('play'); assert.deepEqual(await c.js('[document.getElementById("flash").open,document.getElementById("calm").hidden]'), [true, true]); await click('flashing'); assert.ok(await c.until('document.getElementById("msg").textContent==="Playing."', 20000), await text('msg')); await c.wait(800); await c.shot('build/music/playing.png'); await click('koff'); await c.wait(200);
  // For a game of one's own nothing changes
  await c.js('document.getElementById("strip").children[1].click()'); await c.wait(100); assert.match(Buffer.from(await saved(c, 'one.bas', 'kit')).toString(), /show_one/);
  // Saved, and opened on a fresh page, it makes the same cartridge
  fs.writeFileSync('build/music/pictures.picturecart', await saved(c, 'pictures.picturecart', 'project')); other = await open(); await other.idle(); await other.choose('build/music/pictures.picturecart'); assert.ok(await other.until('!document.getElementById("musicbox").hidden', 20000), 'the music comes back'); await other.idle();
  assert.deepEqual(await saved(other, 'pictures.bin', 'save'), rom);
  await click('nomusic'); await c.idle(); await set('titled', false); await c.js('document.querySelector(\'[data-style="photo"]\').click()'); await c.idle(); await c.js('document.getElementById("strip").children[1].click()'); await c.wait(100); await c.js('document.querySelector(\'[data-style="photo"]\').click()'); await c.idle();
  assert.equal(await off('system'), false); assert.deepEqual(await saved(c, 'pictures (PAL).bin', 'save'), before, 'and without it, the cartridge from before');
  assert.deepEqual([...c.errors ?? []], []); console.log('The music passes.');
} finally { await c.close(); await other?.close(); }
