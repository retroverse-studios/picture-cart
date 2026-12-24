// Opens the finished page in Chrome with no window, gives it a photo, and runs what it saves.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chrome } from './chrome.mjs';
import { differences, play } from './emulator.mjs';
import { png } from './png.mjs';

fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/test photo.png', png(300, 200, (x, y) => [x * 0.8, y, 255 - x * 0.8]));
fs.writeFileSync('build/second.png', png(1200, 900, (x, y) => [y / 4, 255 - y / 4, x / 5]));
fs.writeFileSync('build/4k.png', png(3840, 2160, (x, y) => [x >> 4, y >> 4, 90]));
fs.writeFileSync('build/not-a-photo.png', 'hello');

const c = await chrome(pathToFileURL(path.resolve('site/index.html')).href), shown = 'Array.from(document.getElementById("tv").getContext("2d").getImageData(0,0,160,192).data).join()';
try {
  await c.idle();
  assert.equal(await c.js('document.getElementById("split").getAttribute("aria-valuenow")'), '50', 'the example starts half uncovered');
  const first = await c.js(shown);
  await c.choose('build/test photo.png');
  assert.ok(await c.until('document.getElementById("note").textContent.startsWith("test photo")', 5000), 'the photo opens'); await c.idle(); assert.equal(await c.js('document.getElementById("kind").value'), 'wide', 'as Detailed, whatever the example is');
  const set = async (id, value) => { await c.js(`(()=>{const e=document.getElementById('${id}');e.value='${value}';e.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`); await c.idle(); };
  let last = await c.js(shown); assert.notEqual(last, first);
  for (const [id, value] of [['kind', 'steady'], ['kind', 'full'], ['kind', 'wide'], ['shape', 'stretch'], ['shape', 'photo'], ['shape', 'square'], ['zoom', '2'], ['x', '0.9'], ['y', '0.1'], ['colours', '0'], ['colours', 'all'], ['dither', 'pattern'], ['dither', 'none'], ['dither', 'spread'], ['shrink', 'crisp'], ['brightness', '0.3'], ['contrast', '0.4'], ['colour', '0.3'], ['sharpen', '2']]) {
    await set(id, value);
    const now = await c.js(shown); assert.notEqual(now, last, `${id} changes the picture`); last = now;
  }
  // The looks: a small picture of each, and a press uses it
  const styled = (id) => c.js(`document.querySelector('[data-style="${id}"]').click()`), hidden = (id) => c.js(`document.getElementById('${id}').parentElement.hidden`), small = () => c.js('[...document.querySelectorAll("#styles canvas")].map((e) => e.width < 2 ? "" : e.toDataURL())');
  let all; for (let i = 0; i < 60 && !(all = await small()).every(Boolean); i++) await c.wait(100); assert.equal(new Set(all).size, 10, 'ten small pictures, all different');
  for (const id of ['flat', 'twotone', 'bold', 'edges', 'shaded', 'fourtone', 'fourown', 'fourcolours', 'cells']) {
    await styled(id); await c.idle(); const now = await c.js(shown); assert.notEqual(now, last, id + ' changes the picture'); last = now;
    const own = ['flat', 'twotone', 'fourown', 'fourcolours', 'cells'].includes(id); assert.equal(await hidden('ink'), own); assert.equal(await hidden('colours'), !own); assert.equal(await c.js('document.getElementById("stylenote").textContent.includes("two places")'), /^four/.test(id));
  }
  // Four tones take a second place, and turn round four frames on Detailed and two on Steady. Cells are always Detailed
  const text = (id) => c.js(`document.getElementById('${id}').textContent`), frames = async () => { const seen = new Set(); await c.js('document.getElementById("flick").click()'); await c.wait(150); for (let i = 0; i < 80; i++) { seen.add(await c.js(shown)); await c.wait(9); } await c.js('document.getElementById("flick").click()'); return seen.size; };
  assert.match(await text('size'), / 4K/); await styled('fourown'); await c.idle(); assert.match(await text('size'), / 8K/); assert.equal(await frames(), 4); assert.match(await text('flicks'), /15 times/);
  await set('kind', 'steady'); assert.equal(await frames(), 2); assert.match(await text('flicks'), /30 times/);
  await styled('cells'); await c.idle(); assert.deepEqual(await c.js('[document.getElementById("kind").value, document.getElementById("kind").disabled]'), ['wide', true]); assert.match(await text('size'), / 4K/); await styled('bold'); await c.idle(); assert.deepEqual(await c.js('[document.getElementById("kind").value, document.getElementById("kind").disabled]'), ['steady', false], 'and back to the type it was'); await set('kind', 'wide'); last = await c.js(shown);
  for (const [id, value] of [['ink', 'Yellow on blue'], ['ink', 'White on black']]) { await set(id, value); const now = await c.js(shown); assert.notEqual(now, last); last = now; }
  await styled('photo'); await c.idle(); await set('colours', 'amber'); last = await c.js(shown); await set('colours', 'all'); assert.notEqual(await c.js(shown), last, 'a dyed photo');
  await c.js('document.getElementById("negative").click()'); await c.idle(); last = await c.js(shown); await c.js('document.getElementById("negative").click()'); await c.idle(); assert.notEqual(await c.js(shown), last, 'a negative');
  const click = (id) => c.js(`document.getElementById('${id}').click()`), saved = (f) => path.join(c.saved, f);
  const arrives = async (f) => { for (let i = 0; i < 60 && !fs.existsSync(saved(f)); i++) await c.wait(100); await c.wait(100); assert.ok(fs.existsSync(saved(f)), f + ' is saved'); return fs.readFileSync(saved(f)); };
  await click('png'); await arrives('test photo-atari.png');
  // A steady picture, so that one frame of the saved cartridge is the whole preview
  await set('kind', 'steady'); const want = (await c.js(shown)).split(',').map(Number);
  await click('save'); const rom = new Uint8Array(await arrives('test photo.bin'));
  assert.equal(rom.length, 4096); assert.equal(differences(await play(rom, 30), want).wrong, 0, 'the saved cartridge shows the preview');
  // More pictures
  for (const [f, n] of [['build/second.png', 2], ['build/4k.png', 3]]) { await c.choose(f); assert.ok(await c.until(`document.getElementById('strip').children.length===${n}&&document.getElementById('size').textContent.startsWith('${n} ')`, 8000), f + ' is added'); await c.idle(); }
  assert.ok((await c.js('document.getElementById("size").textContent')).includes('16K'));
  await set('kind', 'full'); await click('earlier'); await click('earlier'); await c.idle();
  const first3 = (await c.js(shown)).split(',').map(Number); await c.shot('build/page.png', true);
  await click('save'); const many = new Uint8Array(await arrives('pictures.bin'));
  assert.equal(many.length, 16384); assert.equal(differences(await play(many, 50), first3).wrong, 0, 'the picture moved to the front shows first');
  await click('all'); assert.ok(await c.until('document.getElementById("msg").textContent.startsWith("Every page")', 5000)); await c.idle();
  await click('remove'); await click('remove'); assert.equal(await c.js('document.getElementById("strip").children.length'), 1);
  // The flicker, on and off
  await set('kind', 'wide'); assert.equal(await c.js('document.getElementById("flickbox").hidden'), false);
  await click('flick'); const looks = new Set(); for (let i = 0; i < 40 && looks.size < 2; i++) { looks.add(await c.js(shown)); await c.wait(17); } assert.equal(looks.size, 2, 'two frames take turns');
  await click('flick'); await c.wait(150); const still = await c.js(shown); await c.wait(150); assert.equal(await c.js(shown), still);
  await c.choose('build/not-a-photo.png');
  assert.ok(await c.until('document.getElementById("msg").textContent.includes("could not read")', 5000), 'a file that is not a photo gets a message');
  await c.js('document.getElementById("reset").click()'); await c.idle(); assert.equal(await c.js('document.getElementById("shape").value'), 'fill');
  // Moving a slider quickly: the page answers at once, and ends on the picture for the last place
  await c.choose('build/4k.png'); assert.ok(await c.until('document.getElementById("note").textContent.startsWith("4k")', 5000)); await c.idle();
  const slow = await c.js(`(async()=>{const e=document.getElementById('brightness');let most=0;for(let i=1;i<=20;i++){const t=performance.now();e.value=i/50;e.dispatchEvent(new Event('input',{bubbles:true}));most=Math.max(most,performance.now()-t);await new Promise(r=>setTimeout(r,16))}return most})()`);
  await c.idle(); const moved = await c.js(shown); await set('brightness', '0.2'); await set('brightness', '0.4'); assert.equal(await c.js(shown), moved, 'the last place of the slider wins'); console.log(`A slider step holds the page for ${slow.toFixed(0)} ms at most.`); await set('brightness', '0');
  // Dragging the preview moves the photo
  const mouse = (type, x, y) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const [mx, my] = await c.js(`(()=>{const t=document.getElementById('tv');t.scrollIntoView({block:'center'});const r=t.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`), before = await c.js(shown);
  await mouse('mousePressed', mx, my); await mouse('mouseMoved', mx + 20, my); await mouse('mouseMoved', mx + 40, my); await mouse('mouseReleased', mx + 40, my); await c.idle();
  assert.ok(await c.js('Number(document.getElementById("x").value)') < 0.5, 'to the right shows more of the left'); assert.notEqual(await c.js(shown), before);
  // The handle that uncovers the photo: by hand and by key, and without moving the photo
  const at = () => c.js('Number(document.getElementById("split").getAttribute("aria-valuenow"))'); assert.equal(await at(), 0, 'your own photo starts covered');
  const [sx, sy, wide] = await c.js(`(()=>{const r=document.getElementById('split').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,document.getElementById('area').getBoundingClientRect().width]})()`), place = await c.js('document.getElementById("x").value');
  await mouse('mousePressed', sx + 5, sy); await mouse('mouseMoved', sx + 5 + wide * 0.3, sy); await mouse('mouseMoved', sx + 5 + wide * 0.6, sy); await mouse('mouseReleased', sx + 5 + wide * 0.6, sy);
  assert.equal(await at(), 60); assert.equal(await c.js('document.getElementById("x").value'), place); await c.shot('build/compare.png');
  await c.js('document.getElementById("split").focus()'); await c.key('ArrowRight', 'ArrowRight', 39, 20); assert.equal(await at(), 65); await c.key('Home', 'Home', 36, 20); assert.equal(await at(), 0);
  await styled('edges'); await c.idle(); await set('ink', 'Orange on black');   // a look of its own, which has to come through the cartridge and the project
  // PAL: a file that says so, 312 lines, and the colours of the preview
  await click('all'); await set('kind', 'steady'); await click('earlier'); await set('system', 'pal'); const pal = (await c.js(shown)).split(',').map(Number);
  await click('save'); const palRom = new Uint8Array(await arrives('pictures (PAL).bin')), seenPal = await play(palRom, 50, null, null, 'pal');
  assert.equal(differences(seenPal, pal).wrong, 0, 'the PAL cartridge shows the preview'); assert.deepEqual([...new Set(seenPal.syncs.slice(3))], [312]);
  // A project saved, and opened on a fresh page, gives the same cartridge
  await click('project'); await arrives('pictures.picturecart'); fs.copyFileSync(saved('pictures.picturecart'), 'build/pictures.picturecart');
  const leaving = () => c.js(`(()=>{const e=new Event('beforeunload',{cancelable:true});return !dispatchEvent(e)})()`);
  assert.equal(await leaving(), false, 'saved, so no warning'); await set('contrast', '0.1'); assert.equal(await leaving(), true, 'a change since: a warning'); await set('contrast', '0');
  const other = await chrome(pathToFileURL(path.resolve('site/index.html')).href);
  try {
    assert.equal(await other.js(`(()=>{const e=new Event('beforeunload',{cancelable:true});return !dispatchEvent(e)})()`), false, 'nothing to lose yet');
    await other.choose('build/pictures.picturecart'); assert.ok(await other.until('document.getElementById("strip").children.length===2', 8000), 'the project opens'); await other.idle();
    assert.equal(await other.js('document.getElementById("system").value'), 'pal');
    await other.js('document.getElementById("save").click()'); const again = path.join(other.saved, 'pictures (PAL).bin'); for (let i = 0; i < 60 && !fs.existsSync(again); i++) await c.wait(100); await c.wait(100);
    assert.deepEqual(new Uint8Array(fs.readFileSync(again)), palRom, 'and makes the same cartridge');
    fs.writeFileSync('build/bad.picturecart', JSON.stringify({ form: 'picture-cart', version: 1, cart: { system: 'x' }, pictures: [{ name: '<b>odd</b>', look: { kind: 'nonsense', zoom: 1e9, colours: '99' }, png: fs.readFileSync('build/second.png').toString('base64') }] }));
    await other.choose('build/bad.picturecart'); assert.ok(await other.until('document.getElementById("strip").children.length===3', 5000)); await other.idle();
    assert.deepEqual(await other.js('["kind","zoom","colours","system"].map((i)=>document.getElementById(i).value)'), ['wide', '6', 'all', 'pal'], 'settings that make no sense are put right');
    fs.writeFileSync('build/broken.picturecart', 'hello'); await other.choose('build/broken.picturecart'); assert.ok(await other.until('document.getElementById("msg").textContent.includes("could not open")', 5000));
    assert.deepEqual(other.errors, []);
  } finally { await other.close(); }
  // An album: a layout of three, a frame and a caption, a message card, and all of it on a cartridge
  const book = await chrome(pathToFileURL(path.resolve('site/index.html')).href), put = async (id, value) => { await book.js(`(()=>{const e=document.getElementById('${id}');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await book.idle(); }, press = (id) => book.js(`document.getElementById('${id}').click()`), one = (id) => book.js(`document.getElementById('${id}').textContent`);
  try {
    await book.idle(); await book.choose('build/test photo.png'); assert.ok(await book.until('document.getElementById("note").textContent.startsWith("test photo")')); await put('kind', 'steady');
    await put('layout', 'comic'); assert.equal(await book.js('document.getElementById("slots").children.length'), 3); await book.shot('build/empty.png');
    await book.js('document.getElementById("slots").children[1].click()'); await book.choose('build/second.png', '#cellfile'); assert.ok(await book.until('document.getElementById("slots").children[1].getAttribute("aria-label").includes("second")')); await book.idle();
    assert.equal(await book.js('document.getElementById("slots").children[2].getAttribute("aria-pressed")'), 'true', 'goes on to the next empty space');
    await book.choose('build/4k.png'); assert.ok(await book.until('document.getElementById("strip").children.length===2')); await book.js('document.getElementById("strip").children[0].click()'); await press('borrow'); await book.idle();
    assert.equal(await book.js('document.getElementById("strip").children.length'), 1); assert.ok((await book.js('document.getElementById("slots").children[2].getAttribute("aria-label")')).includes('4k'));
    const plain = await book.js(shown); await put('mount', 'wide'); await put('mountColour', 'Red'); await put('caption', 'three of us'); const framed = await book.js(shown); assert.notEqual(framed, plain);
    await put('caption', 'caf\u00e9'); assert.ok((await one('capnote')).includes("can't draw")); await put('caption', 'three of us'); assert.equal(await book.js(shown), framed); await book.shot('build/album.png', true);
    // Zooming moves only the photo that is chosen, and choosing one is a press on the picture
    const spotOf = await book.js(`(()=>{const t=document.getElementById('tv');t.scrollIntoView({block:'center'});const r=t.getBoundingClientRect();return [r.x+r.width*0.42,r.y+r.height*0.25]})()`);
    for (const type of ['mousePressed', 'mouseReleased']) await book.send('Input.dispatchMouseEvent', { type, x: spotOf[0], y: spotOf[1], button: 'left', clickCount: 1 });
    assert.equal(await book.js('document.getElementById("slots").children[0].getAttribute("aria-pressed")'), 'true'); await put('zoom', '3'); assert.notEqual(await book.js(shown), framed); await put('zoom', '1'); assert.equal(await book.js(shown), framed);
    await press('addcard'); await book.idle(); assert.equal(await one('note'), 'A message card.'); await put('c2', '21st'); await put('c3', 'love, mum'); assert.ok((await one('size')).includes("can't draw ,")); await put('c3', 'love mum'); const card = (await book.js(shown)).split(',').map(Number); await book.shot('build/card.png', true);
    // Shuffling and an options screen, which takes a bank
    await put('order', 'shuffled'); await book.js('document.getElementById("menu").click()'); assert.ok((await one('size')).includes('16K')); await put('between', 'static');
    await press('save'); const menuFile = path.join(book.saved, 'pictures.bin'); for (let i = 0; i < 60 && !fs.existsSync(menuFile); i++) await c.wait(100); await c.wait(100);
    const withMenu = new Uint8Array(fs.readFileSync(menuFile)), read = []; fs.unlinkSync(menuFile); await play(withMenu, 80, (b, n) => { b.getControlPanel().getSelectSwitch().toggle(n > 40 && n < 45); if (n === 75) for (const a of [0x87, 0xe9, 0xea, 0xeb]) read.push(b.getBus().read(a)); }); assert.deepEqual(read, [1, 1, 6, 1], 'on the options, with what the page chose');
    await put('order', 'in'); await book.js('document.getElementById("menu").click()');
    await put('between', 'doors'); await press('earlier'); await press('save'); const albumFile = path.join(book.saved, 'pictures.bin'); for (let i = 0; i < 60 && !fs.existsSync(albumFile); i++) await c.wait(100); await c.wait(100);
    const album = new Uint8Array(fs.readFileSync(albumFile)); assert.equal(album.length, 8192); assert.equal(differences(await play(album, 50), card).wrong, 0, 'the card shows first');
    let page2; await play(album, 150, (b, n, f) => { b.getJoystick0().getRight().toggle(n > 50 && n < 56); if (n === 145) page2 = f; }); assert.ok(differences(page2, framed.split(',').map(Number)).wrong <= 1, 'then the framed page');
    await press('project'); const file2 = path.join(book.saved, 'pictures.picturecart'); for (let i = 0; i < 60 && !fs.existsSync(file2); i++) await c.wait(100); await c.wait(100); fs.copyFileSync(file2, 'build/album.picturecart');
    await book.js('window.onbeforeunload=null'); const third = await chrome(pathToFileURL(path.resolve('site/index.html')).href);
    try { await third.idle(); await third.choose('build/album.picturecart'); assert.ok(await third.until('document.getElementById("strip").children.length===2', 8000)); await third.idle(); await third.js('document.getElementById("save").click()'); const f = path.join(third.saved, 'pictures.bin'); for (let i = 0; i < 60 && !fs.existsSync(f); i++) await c.wait(100); await c.wait(100); assert.deepEqual(new Uint8Array(fs.readFileSync(f)), album, 'the saved album makes the same cartridge'); assert.deepEqual(third.errors, []); } finally { await third.close(); }
    await press('later'); await book.js('document.getElementById("strip").children[0].click()'); await put('layout', 'one'); assert.ok((await one('note')).startsWith('test photo.')); await put('layout', 'comic'); assert.ok((await book.js('document.getElementById("slots").children[2].getAttribute("aria-label")')).includes('4k'), 'changing the layout loses no photo');
    assert.deepEqual(book.errors, []);
  } finally { await book.close(); }
  assert.deepEqual(await c.js(`[...document.querySelectorAll('input,select')].filter((e) => !e.ariaLabel && ![...e.labels].some((l) => l.textContent.trim())).map((e) => e.id)`), [], 'every control has a name');
  assert.deepEqual(c.asked.filter((u) => /^(https?|wss?):/.test(u)), [], 'nothing is asked of the network');
  assert.deepEqual(c.errors, [], 'no errors');
  assert.ok(await c.js('fetch("https://example.com/").then(()=>false,()=>true)'), 'the page may not send anything');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 800, deviceScaleFactor: 1, mobile: true }); await c.wait(300); await c.shot('build/phone.png', true);
  await c.js('document.getElementById("kind").scrollIntoView({block:"center"})'); assert.ok(await c.until('!document.getElementById("mini").hidden&&document.getElementById("mini").offsetHeight>0', 3000), 'a small preview stays in view'); await c.shot('build/phone-look.png');
  await c.js('scrollTo(0,0)'); assert.ok(await c.until('document.getElementById("mini").hidden', 3000), 'and goes when the preview is back');
  assert.ok(await c.js('document.documentElement.scrollWidth <= 375'), 'fits a phone'); 
  console.log('The page passes.');
} finally { await c.close(); }
