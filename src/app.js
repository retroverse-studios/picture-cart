// The web page: a list of the album's pages, each a layout of photos or a message card, the
// preview, and the files it saves.
import { banksFor, buildCart, scanlines, screen, sizeFor, turns, KINDS, LINES, MOST } from './core/cart.js';
import { cells, greyed, MOUNTS, PAGE, pageFrame, photosIn } from './core/page.js';
import { example } from './core/example.js';
import { PALETTE, TVS } from './core/palette.js';
import { buildKit, KIT_KINDS, kitName, kitSize } from './core/kit.js';
import { buildMusicCart, FRAME, framesFor, HIGH, narrow, secondsFor } from './core/music.js';
import { levelSound, wav, WAV_RATE } from './core/recording.js';
import { occasion, OCCASIONS } from './core/occasion.js';
import { INKS, STYLES, TINTS } from './core/styles.js';
import { LOOKS, titlePicture, wrongLetter } from './core/title.js';
import { TUNES } from './core/tunes.js';
import { mount } from './player.js';
import { pool } from './pool.js';
import { packProject, readProject } from './project.js';

const $ = (id) => document.getElementById(id), KEYS = Object.keys(PAGE).filter((k) => !['tv', 'high', 'paired'].includes(k)), PLACE = ['zoom', 'x', 'y'];
const CART = ['system', 'seconds', 'between', 'order', 'menu', 'titled', 't1', 't2', 't3', 'tlook', 'tbehind', 'thints', 'tune', 'mono', 'other', 'msize', 'mstart', 'mkind', 'occasion', 'onumber', 'oname'];   // the settings of the whole cartridge
const CARD = ['c1', 'c2', 'c3', 'c4', 'clook', 'cbehind'];   // those of a message card
const convert = pool($('converter').textContent);
const canvasOf = (photo) => { const c = document.createElement('canvas'); c.width = photo.width; c.height = photo.height; c.getContext('2d').putImageData(new ImageData(photo.data, photo.width), 0, 0); return c; };
const place = ({ zoom, x, y } = { zoom: 1, x: 0.5, y: 0.5 }) => ({ zoom, x, y });
const newPhoto = (name, canvas, at) => ({ name, canvas, ...place(at) });
// photos: one for each cell of the layout, or more, if it had more before. chosen: the one being placed.
const newPage = (photos, look) => ({ photos, look: { ...look }, chosen: 0, made: {}, pic: null, busy: null, get name() { return this.photos[0]?.name ?? 'page'; } });
// last: the card an occasion put at the end. Photos added later go before it.
const newCard = (card) => ({ photos: [], card, look: { ...PAGE }, chosen: 0, made: {}, pic: null, busy: null, get name() { return [this.card.c1, this.card.c2].filter(Boolean).join(' ') || 'message card'; } });
// The dots of a photo, kept for the few used last: they take as much room as the photo itself
const recent = new Map();
function dots(photo) {
  const { canvas } = photo, d = recent.get(canvas) ?? canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  recent.delete(canvas); recent.set(canvas, d); if (recent.size > 4) recent.delete(recent.keys().next().value); return d;
}
// pic: the picture as last converted, which is behind `look` for a moment after a change.
// made: a promise for each version of it, for the settings as they are now.
const EXAMPLE = { ...PAGE, style: 'flat', colour: 1.5 };   // what suits the example photo
let onTitle = false;                                       // the title is being shown, not list[now]
let list = [Object.assign(newPage([newPhoto('example', canvasOf(example()))], PAGE), { example: true })], now = 0;
const sample = () => list.find((p) => p.example);          // the example photo's page, until there is something else
let unsaved = false, undo = null; const touched = () => { unsaved = !sample(); undo = null; $('undress').hidden = true; };

const HUES = ['Grey only', 'Yellow only', 'Amber only', 'Orange only', 'Red only', 'Magenta only', 'Purple only', 'Violet only', 'Blue only', 'Sky blue only', 'Teal only', 'Sea green only', 'Green only', 'Lime only', 'Olive only', 'Tan only'];
{ const group = (label, all) => { const g = document.createElement('optgroup'); g.label = label; for (const [text, value, colour] of all) { const o = new Option(text, value); if (colour) o.style.background = `rgb(${colour})`; g.append(o); } $('colours').append(g); };
  $('colours').add(new Option('The photo\u2019s own', 'all'));
  group('Dyed, like an old photo', Object.entries(TINTS).map(([id, c]) => [id[0].toUpperCase() + id.slice(1), id, c])); group('One of the console\u2019s', HUES.map((h, i) => [h, i, PALETTE[i * 8 + 5]])); }
for (const n of Object.keys(INKS)) $('ink').add(new Option(n, n));
for (const [id, s] of Object.entries(STYLES)) {
  $('style').add(new Option(s.label, id)); const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 1; b.type = 'button'; b.title = s.about; b.dataset.style = id; b.append(c, s.label);
  b.onclick = () => { $('style').value = id; changed(); }; $('styles').append(b);
}
for (const l of Object.keys(LOOKS)) { $('tlook').add(new Option(l, l)); $('clook').add(new Option(l, l)); }
for (const [id, t] of Object.entries(TUNES)) $('tune').add(new Option(t.label, id));
for (const [id, o] of Object.entries(OCCASIONS)) $('occasion').add(new Option(o.label, id));
for (const m of Object.keys(MOUNTS)) $('mountColour').add(new Option(m, m));

const say = (text, bad) => { $('msg').textContent = text; $('msg').classList.toggle('bad', !!bad); };
const valueOf = (e) => (e.type === 'checkbox' ? e.checked : e.type === 'range' ? Number(e.value) : e.value), put = (e, v) => { if (e.type === 'checkbox') e.checked = v; else e.value = v; };
const read = (keys = KEYS) => Object.fromEntries(keys.map((k) => [k, valueOf($(k))])), write = (from, keys = KEYS) => { for (const k of keys) if (k in from) put($(k), from[k]); };
// Settings from a file, with anything the page's own controls would not allow put back
function allowed(from, keys, plain) { const was = read(keys); write({ ...plain, ...from }, keys); const got = read(keys); for (const k of keys) if ($(k).tagName === 'SELECT' && got[k] === '') got[k] = plain[k]; write(was, keys); return got; }
const paint = (canvas, pic, half) => { const g = canvas.getContext('2d'); if (pic) g.putImageData(new ImageData(screen(pic, half), 160, LINES), 0, 0); else { g.fillStyle = '#000'; g.fillRect(0, 0, 160, LINES); } };
// The recording that plays all the way through: { name, bytes: the file, wave: its sound, 44,100 numbers a second }
let music = null; const WAVE = 44100;
const tv = () => (music ? 'ntsc' : $('system').value), shape = () => (160 * TVS[tv()].pixel) / LINES;

// --- laying out photos ---
const several = (p) => photosIn(p.look.layout) > 1, lookOf = (p) => ({ ...p.look, tv: tv(), ...(music && { paired: true, high: HIGH, kind: 'wide' }) }), kindOf = (p) => (music || STYLES[p.look.style].cells ? 'wide' : p.look.kind), flickers = (p) => !!music || !p.card && (KINDS[p.look.kind].duty < 1 || !!STYLES[p.look.style].two);
// What stands in for a look where nothing may flicker
const calmed = ({ look: { kind, style } }) => ({ kind: kind === 'wide' ? 'steady' : kind, style: STYLES[style].calm ?? style });
// The part of a photo that shows in a space `shape` times as wide as it is tall
function crop({ canvas: { width, height }, zoom, x, y }, shape, stretch) {
  let w = width, h = height; if (!stretch) { h = width / shape; if (h > height) { h = height; w = height * shape; } } w /= zoom; h /= zoom;
  return { x: (width - w) * x, y: (height - h) * y, w, h };
}
// How the page lies on the screen: { wide, lines, top }, and at: its cells, each with the part of its photo that shows
function lie(p, o = lookOf(p)) {
  const { kind } = o, { dot } = KINDS[kind], { pixel } = TVS[o.tv];
  if (!several(p)) { const { canvas, ...at } = p.photos[0], f = pageFrame(canvas.width, canvas.height, { ...o, ...place(at) }); return { ...f, at: [{ x: 0, y: 0, w: f.wide, h: f.lines, part: { x: f.x, y: f.y, w: f.w, h: f.h } }] }; }
  const f = pageFrame(1, 1, o); return { ...f, at: cells(o.layout, f.wide, f.lines, o.paired).map((c, i) => ({ ...c, part: p.photos[i] && crop(p.photos[i], (c.w * dot * pixel) / c.h, o.shape === 'stretch') })) };
}
// All the photos of a page on one canvas, as wide and tall as they will be
function sheet(p, o) {
  const { wide, lines, at } = lie(p, o), c = document.createElement('canvas'), sx = Math.round(576 / wide), sy = 3; c.width = wide * sx; c.height = lines * sy;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#444'; g.fillRect(0, 0, c.width, c.height);
  at.forEach(({ x, y, w, h, part }, i) => {
    if (!part) return;
    g.drawImage(p.photos[i].canvas, part.x, part.y, part.w, part.h, x * sx, y * sy, w * sx, h * sy);
    const gap = Math.min(4, lines - y - h); if (gap > 0) g.drawImage(c, x * sx, (y + h) * sy - 1, w * sx, 1, x * sx, (y + h) * sy, w * sx, gap * sy);   // the gap below gets the photo's last row, so that it does not count as a dark place in the picture
  });
  return c;
}

// --- converting, in the background ---
const fitted = (pic, own) => (music && !own ? narrow(pic) : pic);   // own: for a game of one's own, as it always was
const cardPicture = ({ c1, c2, c3, c4, clook, cbehind }, own) => fitted(titlePicture({ tv: tv(), lines: [c1, c2], small: [c3, c4], look: clook, behind: cbehind }), own);
function drawing(p, extra, mono) { const o = { ...lookOf(p), ...extra }; if (!several(p)) return convert(dots(p.photos[0]), { ...o, ...place(p.photos[0]) }, mono); const c = sheet(p, o); return convert(c.getContext('2d').getImageData(0, 0, c.width, c.height), o, mono); }
// A version of a page for the cartridge: plain, mono, steady (without the flicker) or lines. Or
// kit, for somebody's own game: with no mount, which would need the cartridge's own program.
function version(p, name = 'plain') {
  if (name.startsWith('look-')) return (p.made[name] ??= drawing(p, { style: name.slice(5), ...(STYLES[name.slice(5)].cells && { kind: 'wide' }) }));
  const dark = (of) => version(p, of).then(scanlines), lively = flickers(p);
  if (p.card) return (p.made[name] ??= /Lines$|^lines/.test(name) ? dark(/Mono/.test(name) ? 'mono' : 'plain') : Promise.resolve(/ono$/.test(name) ? greyed(cardPicture(p.card)) : cardPicture(p.card)));
  const turn = (extra, mono) => drawing(p, extra, mono);
  return (p.made[name] ??= { plain: () => turn({}), mono: () => turn({}, true), steady: () => (lively ? turn(calmed(p)) : version(p)), steadyMono: () => (lively ? turn(calmed(p), true) : version(p, 'mono')), kit: () => turn({ mount: 'none', paired: false, high: LINES, ...(lively && calmed(p)) }),
    lines: () => dark('plain'), linesMono: () => dark('mono'), steadyLines: () => dark('steady'), steadyLinesMono: () => dark('steadyMono') }[name]());
}
// Brings p.pic up to date. While it works, more changes only mean one more go at the end.
function refresh(p) {
  p.busy ??= (async () => {
    try { for (let made; made !== p.made;) { made = p.made; p.pic = await version(p); if (list.includes(p)) shown(p); } }
    catch (e) { say('That picture could not be converted: ' + e.message, true); }
    p.busy = null; working();
  })();
  working(); return p.busy;
}
const working = () => $('tv').setAttribute('aria-busy', list.some((p) => p.busy));
const redo = (p) => { p.made = {}; refresh(p); };
// The page in every look, small. They wait for a pause, so that a slider being moved is not held up by them
let pause = 0, drawnFor = null;
function samples() {
  const p = list[now]; clearTimeout(pause); if (onTitle || p.card || drawnFor === p.made) return;
  pause = setTimeout(async () => {
    const { made } = p, here = () => !onTitle && list[now] === p && p.made === made; if (p.busy) await p.busy; if (!here()) return; drawnFor = made;
    await Promise.all([...$('styles').children].map(async (b) => {
      const { style } = b.dataset, { left, dot, wide } = KINDS[music || STYLES[style].cells ? 'wide' : p.look.kind]; let pic; try { pic = await (style === p.look.style ? version(p) : version(p, 'look-' + style)); } catch { return; } if (!here()) return;
      const whole = document.createElement('canvas'), c = b.firstChild, g = c.getContext('2d'), W = wide * dot; whole.width = 160; whole.height = LINES; paint(whole, pic); c.height = 168; c.width = Math.round((168 * W * TVS[tv()].pixel) / LINES); g.imageSmoothingEnabled = false; g.drawImage(whole, left, 0, W, LINES, 0, 0, c.width, c.height);
    }));
  }, 250);
}
function shown(p) { const n = list.indexOf(p) + ($('titled').checked ? 1 : 0); paint($('strip').children[n].firstChild, p.pic); if (!onTitle && list[now] === p) show(); }

// --- the title and the options ---
const options = () => (music ? { menu: false, title: $('titled').checked, mono: false, other: '' } : { menu: $('menu').checked && (list.length > 1 || $('titled').checked), title: $('titled').checked, mono: $('mono').checked, other: $('other').value });
const theTitle = (own) => { const { menu, mono, other } = options(); return fitted(titlePicture({ tv: tv(), lines: [$('t1').value, $('t2').value], look: $('tlook').value, behind: $('tbehind').checked,
  small: music && !own ? [] : [$('t3').value, ...($('thints').checked ? [menu && 'LEFT MENU', mono && 'UP B-W', other && 'DOWN ' + { lines: 'LINES', steady: 'STILL' }[other]].filter(Boolean).slice(0, 2) : [])] }), own); };
// How many pictures, versions included, have a second one to take turns with. The still versions have none
const twins = (list) => { if (music) return 0; const { mono, other } = options(); return list.filter((p) => !p.card && STYLES[p.look.style].two).length * (mono ? 2 : 1) * (other === 'lines' ? 2 : 1); };
const banks = (over = {}, pages = list) => banksFor(pages.length, { ...options(), twins: twins(pages), ...over });
// calm: with a Steady picture in place of each one that flickers
async function cartridge(calm) {
  if (music) { const pics = await Promise.all(list.map((p) => version(p))); return buildMusicCart([...($('titled').checked ? [theTitle()] : []), ...pics], await levels(), { seconds: Number($('seconds').value), size: Number($('msize').value) }); }
  const { title, menu, mono, other } = options(), calmer = { plain: 'steady', mono: 'steadyMono', lines: 'steadyLines', linesMono: 'steadyLinesMono' }, of = (name) => Promise.all(list.map((p) => version(p, (calm && calmer[name]) || name)));
  const tune = $('tune').value, sings = tune && list.at(-1).card, sung = (pics) => pics.map((p, i) => (sings && i === pics.length - 1 ? { ...p, tune } : p));
  const o = { tv: tv(), seconds: Number($('seconds').value), between: $('between').value, shuffled: $('order').value === 'shuffled', menu, ...(title && { title: { ...theTitle(), ...(tune && { tune }) } }) }, none = Promise.resolve(null);
  const [pics, m, x, xm] = await Promise.all([of('plain'), mono ? of('mono') : none, other ? of(other) : none, mono && other ? of(other + 'Mono') : none]);
  return buildCart(sung(pics), { ...o, ...(m && { mono: sung(m) }), ...(x && { other: sung(x) }), ...(xm && { otherMono: sung(xm) }) });
}

// --- music all the way through ---
const slices = () => ($('titled').checked ? 1 : 0) + list.reduce((n, p) => n + (!p.card && STYLES[p.look.style].two ? 2 : 1), 0);
// Which part of the recording there is room for: where it begins and how long it is, in seconds
function part() { const whole = music.wave.length / WAVE, from = Math.max(0, Math.min(whole - 1, Number($('mstart').value) || 0)); return { from, long: Math.min(whole - from, secondsFor(slices(), Number($('msize').value))) }; }
let kept = null;                                           // the levels made last, and what for
function levels() {
  const { from, long } = part(), most = framesFor(slices(), Number($('msize').value)) * FRAME, version = $('mkind').value, key = [from, long, most, version].join(); if (kept?.music === music && kept.key === key) return kept.levels;
  const wave = music.wave.slice(Math.round(from * WAVE), Math.round((from + long) * WAVE)); if (from + long < music.wave.length / WAVE - 0.1) { const n = Math.min(wave.length, WAVE * 1.5); for (let i = 0; i < n; i++) wave[wave.length - 1 - i] *= i / n; }   // it is cut short, so it fades
  const made = new Promise((yes, no) => {
    const url = URL.createObjectURL(new Blob([$('converter').textContent], { type: 'text/javascript' })), w = new Worker(url), end = () => { w.terminate(); URL.revokeObjectURL(url); };
    w.onmessage = ({ data }) => { end(); yes(data.levels); }; w.onerror = (e) => { end(); no(new Error(e.message || 'the sound could not be made')); }; w.postMessage({ wave, rate: WAVE, version }, [wave.buffer]);
  }).then((v) => { const n = Math.min(most, Math.ceil(v.length / FRAME) * FRAME), out = new Uint8Array(n).fill(6); out.set(v.subarray(0, n)); return out; });
  kept = { music, key, levels: made }; made.catch(() => { kept = null; }); return made;
}
const clock = (s) => (s < 60 ? `${Math.floor(s)} seconds` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
function musicBox() {
  for (const id of ['system', 'tune']) $(id).disabled = !!music; for (const id of ['mono', 'other', 'thints', 't3']) $(id).disabled = !!music; if (music) for (const id of ['between', 'order', 'menu']) $(id).disabled = true;
  $('musicbox').hidden = $('nomusic').hidden = !music; $('addmusic').textContent = music ? 'Choose another' : 'Choose a recording'; $('heard').hidden = !$('heard').src || !music;
  if (music) { const { from, long } = part(), rest = music.wave.length / WAVE - from - long; $('musicnote').textContent = `${music.name}: ${clock(long)} of it plays${rest > 1 ? ', then fades' : ''} and begins again. Every page is Detailed, and the settings that music has no room for are off.`; $('musicnote').classList.remove('bad'); $('musicfold').open = true; }
}
const silent = () => { $('heard').pause(); $('heard').removeAttribute('src'); $('heard').hidden = true; };
async function decoded(name, bytes) {
  const sound = await new OfflineAudioContext(1, 1, WAVE).decodeAudioData(bytes.slice().buffer), wave = new Float32Array(sound.length);
  for (let c = 0; c < sound.numberOfChannels; c++) { const d = sound.getChannelData(c); for (let i = 0; i < d.length; i++) wave[i] += d[i] / sound.numberOfChannels; }
  if (wave.length < WAVE / 2) throw new Error('too short'); return { name, bytes, wave };
}
// Every page is drawn again, as with music they are a little shorter
function setMusic(to) { music = to; kept = null; silent(); for (const p of list) redo(p); touched(); arrange(); }
async function addMusic(file) {
  $('musicnote').textContent = 'Reading\u2026'; $('musicnote').classList.remove('bad'); $('musicfold').open = true;
  try { const got = await decoded(plainName(file), new Uint8Array(await file.arrayBuffer())); $('mstart').value = 0; setMusic(got); }
  catch { $('musicnote').textContent = `This browser could not read ${file.name} as sound. An MP3, M4A or WAV file should work.`; $('musicnote').classList.add('bad'); }
}
$('addmusic').onclick = () => $('musicfile').click();
$('musicfile').addEventListener('change', (e) => { const [f] = e.target.files; e.target.value = ''; if (f) addMusic(f); });
$('nomusic').onclick = () => { setMusic(null); $('musicnote').textContent = ''; $('addmusic').focus(); };
for (const id of ['msize', 'mstart', 'mkind']) $(id).addEventListener('input', () => { touched(); silent(); sizes(); musicBox(); });
$('hear').onclick = async () => {
  $('hear').disabled = true; $('hear').textContent = 'Making it\u2026';
  try { const made = music, v = await levels(); if (music === made) { const a = $('heard'); a.src = URL.createObjectURL(new Blob([wav(levelSound(v), WAV_RATE)], { type: 'audio/wav' })); a.hidden = false; a.play().catch(() => {}); } }
  catch (e) { $('musicnote').textContent = e.message; $('musicnote').classList.add('bad'); }
  $('hear').disabled = false; $('hear').textContent = 'Hear it as the Atari plays it';
};

// --- the preview ---
let halves = null;                                         // a flickering picture's two frames, while they are being shown
function show() {
  const p = list[now], seen = onTitle ? theTitle() : p.pic, own = !onTitle && !p.example;
  if (seen) $('kitsize').textContent = `This one takes up to ${kitSize(seen, $('language').value === 'basic', KIT_KINDS.includes(seen.kind) ? seen.kind : 'steady').toLocaleString('en')} bytes of the cartridge. A shorter picture takes less.`;
  $('look').hidden = $('area').hidden = onTitle || !!p.card; $('cardlook').hidden = onTitle || !p.card; $('remove').disabled = onTitle;
  document.documentElement.style.setProperty('--shape', shape());
  paint($('tv'), seen); paint($('small'), seen); $('flicks').textContent = `Show the flicker (flashing, ${Math.round(TVS[tv()].frames / (seen ? Math.max(2, turns(seen)) : 2))} times a second)`;
  if (onTitle || p.card) { halves = null; $('flickbox').hidden = true; if (onTitle) paint($('strip').children[0].firstChild, seen); $('note').textContent = $('smallnote').textContent = onTitle ? 'The title.' : 'A message card.'; $('tv').style.cursor = $('tv').style.touchAction = ''; return; }
  const f = lie(p), one = f.at[p.chosen], photo = p.photos[p.chosen];
  $('flickbox').hidden = !flickers(p);
  halves = seen && flickers(p) && $('flick').checked ? Array.from({ length: turns(seen) }, (_, h) => new ImageData(screen(seen, h), 160, LINES)) : null;
  if (halves) requestAnimationFrame(flicker);
  for (const e of document.querySelectorAll('input[type=range]')) { const o = e.parentElement.querySelector('output'), v = e.id === 'zoom' ? Number(e.value).toFixed(1) + '×' : Math.round(e.value * 100) + '%'; if (o) o.value = v; e.setAttribute('aria-valuetext', v); }
  // The part of the photo in use, lying over what the console makes of it
  const { left, dot } = KINDS[kindOf(p)], area = $('area').style;
  area.left = `${left / 1.6}%`; area.width = `${(f.wide * dot) / 1.6}%`; area.top = `${(f.top / LINES) * 100}%`; area.height = `${(f.lines / LINES) * 100}%`;
  const c = $('photo'), g = c.getContext('2d');
  if (several(p)) { const all = sheet(p, lookOf(p)); c.width = all.width; c.height = all.height; g.drawImage(all, 0, 0); }
  else { const { part } = one, k = Math.min(1, 800 / part.h, 1100 / part.w); c.width = Math.max(1, Math.round(part.w * k)); c.height = Math.max(1, Math.round(part.h * k)); g.imageSmoothingQuality = 'high'; g.drawImage(photo.canvas, part.x, part.y, part.w, part.h, 0, 0, c.width, c.height); }
  const free = one.part ? [photo.canvas.width - one.part.w > 1, photo.canvas.height - one.part.h > 1] : [false, false];
  $('tv').style.cursor = free[0] || free[1] ? 'grab' : ''; $('tv').style.touchAction = free[1] ? 'none' : free[0] ? 'pan-y' : '';
  $('zoom').disabled = !photo; $('x').disabled = !free[0]; $('y').disabled = !free[1];
  const bad = wrongLetter(p.look.caption); $('capnote').textContent = bad ? `The caption can't draw ${bad}, so it is left out.` : '';
  $('mountColour').disabled = p.look.mount === 'none';
  const style = STYLES[p.look.style]; $('colours').parentElement.hidden = !!style.inked; $('ink').parentElement.hidden = !style.inked; $('dither').disabled = p.look.style !== 'photo'; $('kind').disabled = !!style.cells || !!music;
  $('stylenote').textContent = style.two ? `This look is two pictures shown in turn, so it takes two places on the cartridge. ${kindOf(p) === 'wide' ? 'On Detailed it flickers twice as slowly as other looks, which is easier to see. ' + (music ? '' : 'Steady or Full screen is calmer.') : 'It flickers, as Detailed does.'}` : style.cells && music ? 'With music there is no room for Colour cells, so this page is a Photo.' : style.cells ? 'Colour cells is always a Detailed picture. It suits one bright thing on a dark background.' : '';
  for (const b of $('styles').children) b.setAttribute('aria-pressed', b.dataset.style === p.look.style); samples();
  $('note').textContent = `${own ? (several(p) ? 'A page of ' + photosIn(p.look.layout) + '.' : p.name + '.') : 'An example: Earthrise, by NASA. Slide the handle to compare it with the photo.'} ${f.wide} × ${f.lines} pixels.${own && (free[0] || free[1]) ? ' Drag a photo to move it.' : ''}`;
  $('smallnote').textContent = own ? p.name : 'An example';
  slots(p);
}
let ticking = false;
function flicker(t) {
  if (!halves || ticking) return;
  ticking = true;
  let half = 0, turned = t;                                // takes turns even when the browser draws fewer frames than the console
  const g = $('tv').getContext('2d'), step = (t) => {
    if (!halves) { ticking = false; return; }
    if (t - turned > 750 / TVS[tv()].frames) { half++; turned = t; }
    g.putImageData(halves[half % halves.length], 0, 0); requestAnimationFrame(step);
  };
  step(t);
}
// The handle uncovers the photo, from the left. 0: none of it, 1: all
let split = 0;
function compare(to) { split = Math.max(0, Math.min(1, to)); const n = Math.round(split * 100); $('area').style.setProperty('--at', split * 100 + '%'); $('split').setAttribute('aria-valuenow', n); $('split').setAttribute('aria-valuetext', n ? `${n}% photo` : 'All Atari picture'); }
{ let grip = null; const s = $('split'), across = () => $('area').getBoundingClientRect();
  s.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.button) return; const r = across(); grip = e.clientX - (r.left + split * r.width); s.setPointerCapture(e.pointerId); });
  s.addEventListener('pointermove', (e) => { if (grip === null) return; const r = across(); compare((e.clientX - grip - r.left) / r.width); });
  for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => { grip = null; });
  s.addEventListener('keydown', (e) => { const to = { ArrowLeft: split - 0.05, ArrowDown: split - 0.05, ArrowRight: split + 0.05, ArrowUp: split + 0.05, Home: 0, End: 1 }[e.key]; if (to === undefined) return; e.preventDefault(); compare(to); }); }
// The spaces of a layout, to choose one and fill it
function slots(p) {
  const n = photosIn(p.look.layout), box = $('slots'); box.parentElement.hidden = n < 2; if (n < 2) return;
  while (box.children.length > n) box.lastChild.remove();
  while (box.children.length < n) { const i = box.children.length, b = document.createElement('button'), c = document.createElement('canvas'); b.type = 'button'; c.width = c.height = 96; b.append(c); b.onclick = () => choose(i); box.append(b); }
  [...box.children].forEach((b, i) => {
    const photo = p.photos[i], g = b.firstChild.getContext('2d'); g.fillStyle = '#d5e4e1'; g.fillRect(0, 0, 96, 96); b.setAttribute('aria-pressed', i === p.chosen); b.setAttribute('aria-label', `Space ${i + 1}: ${photo?.name ?? 'empty'}`);
    if (photo) { const q = crop({ ...photo, zoom: 1, x: 0.5, y: 0.5 }, 1); g.drawImage(photo.canvas, q.x, q.y, q.w, q.h, 0, 0, 96, 96); } else { g.fillStyle = '#466065'; g.fillRect(44, 30, 8, 36); g.fillRect(30, 44, 36, 8); }
  });
  $('fill').textContent = p.photos[p.chosen] ? 'Change this photo' : 'Add a photo here';
  const next = list[now + 1]; $('borrow').disabled = !next || !!next.card || several(next);
}
function choose(i) { const p = list[now]; p.chosen = i; write({ ...PAGE, ...p.look, ...place(p.photos[i]) }); show(); }
// Dragging the preview moves the photo under it
let drag = null;
// Where on the page the pointer is, in the picture's own pixels and lines
const spot = (e, f, p) => { const box = $('tv').getBoundingClientRect(), { left, dot } = KINDS[kindOf(p)]; return [(((e.clientX - box.left) / box.width) * 160 - left) / dot, ((e.clientY - box.top) / box.height) * LINES - f.top]; };
$('tv').addEventListener('pointerdown', (e) => {
  const p = list[now]; if (onTitle || p.card || !e.isPrimary || e.button) return;
  const f = lie(p), [px, py] = spot(e, f, p), i = f.at.findIndex((c) => px >= c.x && px < c.x + c.w && py >= c.y && py < c.y + c.h);
  if (i >= 0 && i !== p.chosen) choose(i);
  const photo = p.photos[p.chosen]; if (!photo) return;
  drag = { ...place(photo), px, py }; $('tv').setPointerCapture(e.pointerId);
});
$('tv').addEventListener('pointermove', (e) => {
  if (!drag) return;
  const p = list[now], f = lie(p), { part, w, h } = f.at[p.chosen], { canvas } = p.photos[p.chosen], [px, py] = spot(e, f, p);
  const to = (from, by, across, part, whole) => (whole - part > 1 ? Math.max(0, Math.min(1, from - (by * part) / across / (whole - part))) : from);
  $('x').value = to(drag.x, px - drag.px, w, part.w, canvas.width); $('y').value = to(drag.y, py - drag.py, h, part.h, canvas.height);
  changed();
});
for (const t of ['pointerup', 'pointercancel']) $('tv').addEventListener(t, () => { drag = null; });
// On a phone the preview scrolls away, so a small one stays at the top
const views = { tv: true, panel: false }, seeing = new IntersectionObserver((all) => { for (const e of all) views[e.target.id] = e.isIntersecting; small(); });
const small = () => { $('mini').hidden = on || views.tv || !views.panel; };
$('mini').onclick = () => $('tv').scrollIntoView({ block: 'center' });

// --- the list ---
function arrange() {
  const titled = $('titled').checked; if (!titled) onTitle = false;
  const all = [...(titled ? [{ name: 'the title', pic: theTitle(), title: true }] : []), ...list];
  $('strip').replaceChildren(...all.map((p, n) => {
    const i = n - (titled ? 1 : 0), b = document.createElement('button'), c = document.createElement('canvas'); c.width = 160; c.height = LINES;
    b.type = 'button'; b.append(c); b.setAttribute('aria-label', p.title ? 'The title' : `${i + 1}: ${p.name}`); b.setAttribute('aria-pressed', p.title ? onTitle : !onTitle && i === now);
    b.onclick = () => { onTitle = !!p.title; if (!onTitle) now = i; arrange(); $('strip').children[n].focus(); }; paint(c, p.pic); return b;
  }));
  for (const p of list) if (!p.pic) refresh(p);
  $('strip').hidden = all.length < 2; $('earlier').parentElement.hidden = $('all').hidden = list.length < 2;
  $('seconds').disabled = list.length < 2; $('order').disabled = list.length < 2; $('between').disabled = $('menu').disabled = list.length < 2 && !titled;
  $('earlier').disabled = onTitle || now === 0; $('later').disabled = onTitle || now === list.length - 1;
  $('titlebox').hidden = !titled; tunes();
  $('seconds').disabled = music ? list.length + (titled ? 1 : 0) < 2 : list.length < 2; musicBox();
  sizes(); { const p = list[now]; if (p.card) write(p.card, CARD); else write({ ...PAGE, ...p.look, ...place(p.photos[p.chosen]) }); } show();
}
// The tune plays on the title, and on the last page if that is a message card
function tunes() { const last = list.at(-1).card, titled = $('titled').checked; $('tunenote').textContent = !$('tune').value ? '' : titled && last ? 'Plays on the title, over and over, and once on the last card.' : titled ? 'Plays on the title. For the end too, put a message card last.' : last ? 'Plays once, on the last card.' : 'It needs a title, or a message card as the last page, to play on.'; $('tunenote').classList.toggle('bad', !!$('tune').value && !titled && !last); }
let making = false;                                        // a cartridge is being put together
function sizes() {
  $('kitname').placeholder = kitName(onTitle ? 'title' : list[now].name);
  const n = music ? list.length + ($('titled').checked ? 1 : 0) : banks(), fits = n <= MOST, bad = [...($('titled').checked ? ['t1', 't2', 't3'].map((id) => $(id).value) : []), ...list.flatMap((p) => (p.card ? [p.card.c1, p.card.c2, p.card.c3, p.card.c4] : []))].map(wrongLetter).find(Boolean);
  $('size').textContent = bad ? `A title or message card can't draw ${bad}. They have letters, numbers and - . ! ' / + & ? :` : music && fits ? `${list.length === 1 ? 'One page' : list.length + ' pages'} and ${clock(part().long)} of music, a ${$('msize').value}K cartridge.` : fits ? `${list.length === 1 ? 'One page' : list.length + ' pages'}, a ${sizeFor(n).banks * 4}K cartridge.` : `That needs ${n} banks and a cartridge has ${MOST}. Take out ${list.length > 1 ? 'some pages or ' : ''}an option${twins(list) ? ', or use fewer four-tone and four-colour looks, which take two each' : ''}.`;
  $('size').classList.toggle('bad', !fits || !!bad); $('save').disabled = $('play').disabled = making || !fits || !!bad; $('project').disabled = !!sample();
}
function changed() {
  const p = list[now]; if (onTitle || p.card) return;
  const { zoom, x, y, ...look } = read(), photo = p.photos[p.chosen], before = STYLES[p.look.style].two, were = STYLES[p.look.style].cells, are = STYLES[look.style].cells;
  if (are) { if (!were) p.before = look.kind; look.kind = 'wide'; } else if (were && p.before) look.kind = p.before;   // cells are always Detailed. Another look goes back to the type from before
  if ($('kind').value !== look.kind) $('kind').value = look.kind;
  p.look = look; if (photo) Object.assign(photo, { zoom, x, y });
  if (!several(p) && !p.photos[0]) { const i = p.photos.findIndex(Boolean); p.photos[0] = p.photos[i]; p.photos[i] = undefined; }   // a page of one shows the first photo there is
  p.chosen = Math.min(p.chosen, photosIn(look.layout) - 1); p.changed = true; touched(); if (!p.photos[p.chosen] || p.photos[p.chosen] !== photo) write(place(p.photos[p.chosen]), PLACE); if (STYLES[look.style].two !== before) sizes(); show(); redo(p);
}
for (const id of CARD) $(id).addEventListener('input', () => { const p = list[now]; if (!p.card) return; p.card = read(CARD); touched(); sizes(); if (![p.card.c1, p.card.c2, p.card.c3, p.card.c4].some(wrongLetter)) redo(p); });

const LARGEST = 1024;                                      // the photo is kept at this size at most: plenty for 96 dots, zoomed in
async function photoFrom(file) {
  const bitmap = await createImageBitmap(file), k = Math.min(1, LARGEST / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, c.width, c.height); bitmap.close();
  return c;
}
const plainName = (file) => file.name.replace(/\.[^.]*$/, '') || 'picture';
async function open(files) {
  const bad = [], notes = []; let left = 0; say('Reading…');
  const room = () => list.filter((p) => !p.example).length < MOST;
  const add = (page) => { if (sample()) { list = list.filter((p) => !p.example); compare(0); } now = list.at(-1)?.last && !page.last ? list.length - 1 : list.length; list.splice(now, 0, page); onTitle = false; };
  for (const file of files) {
    if (/\.picturecart$/i.test(file.name)) {
      try {
        const { cart, pages, music: sound } = await readProject(file), fresh = !!sample(); if (fresh) { list = list.filter((p) => p.example); now = 0; }
        for (const p of pages) {
          if (!room()) { left++; continue; }
          if (p.card) { const c = allowed(p.card, CARD, { c1: '', c2: '', c3: '', c4: '', clook: 'Sunset', cbehind: false }); for (const k of CARD.slice(0, 4)) c[k] = c[k].slice(0, 10); add(Object.assign(newCard(c), { last: p.last && !list.some((q) => q.last) })); continue; }
          const photos = []; for (const f of p.photos) photos.push(f ? newPhoto(f.name, await photoFrom(f.blob), allowed(place(f), PLACE, place())) : undefined);
          const { zoom, x, y, ...look } = allowed(p.look, KEYS, PAGE); look.caption = look.caption.slice(0, 40); if (STYLES[look.style].cells) look.kind = 'wide'; if (photosIn(look.layout) === 1 && !photos[0]) throw new Error('no photo'); add(newPage(photos, look));
        }
        if (fresh) { write(allowed(cart, CART, read(CART)), CART); boxes(); now = 0; if (sound) try { music = await decoded(sound.name, sound.bytes); kept = null; silent(); for (const p of list) redo(p); } catch { bad.push('The music in it could not be read.'); } } else notes.push(`The pages in ${file.name} were added to yours.`);
      } catch { bad.push(`This page could not open ${file.name} as a saved project.`); }
      continue;
    }
    if (/^audio\//.test(file.type)) { await addMusic(file); continue; }
    if (!room()) { left++; continue; }
    try { const got = newPhoto(plainName(file), await photoFrom(file)), from = list[now].card ? list.findLast((p) => !p.card)?.look ?? PAGE : list[now].look, { mount, mountColour } = from; add(newPage([got], { ...(sample() && !sample().changed ? { ...PAGE, mount, mountColour } : from), layout: 'one', caption: '' })); }   // a new photo starts with the look you are using
    catch { bad.push(`This browser could not read ${file.name} as a picture. A JPG or PNG should work.`); }
  }
  touched(); arrange();
  if (left) bad.push(`A cartridge holds ${MOST} pages, so ${left} ${left === 1 ? 'was' : 'were'} left out.`);
  say([...bad, ...notes].join(' '), bad.length);
}

// Photos for the spaces of a layout: the chosen one first, then any that are empty
async function fill(files) {
  const p = list[now], bad = []; p.example = false;
  for (const file of files) {
    try { p.photos[p.chosen] = newPhoto(plainName(file), await photoFrom(file)); const n = photosIn(p.look.layout), empty = Array.from({ length: n }, (_, i) => i).find((i) => !p.photos[i]); if (empty === undefined) break; p.chosen = empty; }
    catch { bad.push(`This browser could not read ${file.name} as a picture. A JPG or PNG should work.`); }
  }
  touched(); redo(p); arrange(); say(bad.join(' '), bad.length);
}
$('cellfile').addEventListener('change', (e) => { const f = [...e.target.files]; e.target.value = ''; fill(f); });
$('fill').onclick = () => $('cellfile').click();
$('borrow').onclick = () => { const p = list[now], [next] = list.splice(now + 1, 1); p.photos[p.chosen] = next.photos[0]; const empty = Array.from({ length: photosIn(p.look.layout) }, (_, i) => i).find((i) => !p.photos[i]); if (empty !== undefined) p.chosen = empty; touched(); redo(p); arrange(); say('The next page is now part of this one.'); };
$('addcard').onclick = () => {
  if (list.filter((p) => !p.example).length >= MOST) { say(`A cartridge holds ${MOST} pages.`, true); return; }
  if (sample()) { list = list.filter((p) => !p.example); now = 0; } else now = list[now].last ? now : now + 1;
  list.splice(now, 0, newCard({ c1: 'HAPPY', c2: 'BIRTHDAY', c3: '', c4: '', clook: 'Sunset', cbehind: false })); onTitle = false; touched(); arrange(); $('c1').focus(); $('c1').select();
};

// --- an occasion ---
function boxes(begin) { const o = OCCASIONS[$('occasion').value]; for (const [id, key] of [['onumber', 'number'], ['oname', 'name']]) { $(id).parentElement.hidden = !o[key]; $(id).previousElementSibling.textContent = o[key] ?? ''; } if (begin) $('onumber').value = o.start ?? ''; $('onumber').inputMode = o.free ? 'text' : 'numeric'; }
$('occasion').addEventListener('input', () => { boxes(true); $('omsg').textContent = ''; });
const tell = (text, bad) => { $('omsg').textContent = text; $('omsg').classList.toggle('bad', !!bad); };
$('dress').onclick = () => {
  const id = $('occasion').value, got = occasion(id, $('onumber').value, $('oname').value); if (got.problem) { tell(got.problem, true); return; }
  const before = { list: [...list], now, onTitle, looks: list.map((p) => p.look), cart: read(CART) }, max = (more, title) => banks({ title }, more ? [...list, { card: true }] : list) <= MOST;
  list = list.filter((p) => !p.last);                      // the card of the occasion before
  if (!list.length) { list = before.list; tell('Add some photos first.', true); return; }
  const title = max(false, true), card = max(true, title);
  for (const p of list) if (!p.card) { p.look = { ...p.look, ...got.frame }; redo(p); }
  if (card) list.push(Object.assign(newCard(got.card), { last: true }));
  write({ ...got.title, ...got.cart, titled: title }, [...Object.keys(got.title), ...Object.keys(got.cart), 'titled']);
  touched(); undo = before; $('undress').hidden = false; now = Math.min(now, list.length - 1); onTitle = title; arrange();
  tell(title && card ? 'Added a title and a last card, and changed the frames and what happens between pages.' + (got.cart.tune ? ` The tune is ${TUNES[got.cart.tune].label}.` : '') + ' Change any of it below.' : title ? 'Added a title and changed the frames. The cartridge had no room for a last card.' : card ? 'Added a last card and changed the frames. The cartridge had no room for a title.' : 'Changed the frames. The cartridge had no room for a title or a last card.');
};
$('undress').onclick = () => { const { looks, cart, ...was } = undo; ({ list, now, onTitle } = was); list.forEach((p, i) => { if (!p.card) { p.look = looks[i]; redo(p); } }); write(cart, CART); touched(); boxes(); arrange(); tell('Back as it was.'); $('dress').focus(); };
boxes(true);

function save(blob, as) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = as; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); say(`Saved ${as}`);
}
// Puts the cartridge together, which may have to wait for pictures still being converted
async function build(calm) { making = true; sizes(); say('Making the cartridge…'); try { return await cartridge(calm); } finally { making = false; sizes(); } }
addEventListener('beforeunload', (e) => { if (unsaved) e.preventDefault(); });

for (const id of ['titled', 't1', 't2', 't3', 'tlook', 'tbehind', 'thints']) $(id).addEventListener('input', () => { touched(); onTitle = $('titled').checked; if (id === 'titled') arrange(); else if (wrongLetter($('t1').value + $('t2').value + $('t3').value)) sizes(); else arrange(); });
for (const id of ['mono', 'other']) $(id).addEventListener('input', () => { touched(); arrange(); });
$('menu').addEventListener('input', () => { touched(); arrange(); });
$('tune').addEventListener('input', () => { touched(); tunes(); });
for (const id of ['seconds', 'between', 'order']) $(id).addEventListener('input', touched);
$('system').addEventListener('input', () => { touched(); for (const p of list) redo(p); arrange(); });

// --- playing it ---
let player = null, on = false; const flips = { ktv: false, kleft: false };
function screenOn(yes) { on = yes; $('tv').hidden = $('view').hidden = $('editing').hidden = yes; $('playing').hidden = !yes; small(); $('play').textContent = yes ? 'Play it again' : 'Play it here'; }
const still = matchMedia('(prefers-reduced-motion: reduce)'); let agreed = false;   // agreed: to the flashing, for this visit
$('play').onclick = () => { if (list.some(flickers) && (!agreed || still.matches)) { $('calm').hidden = $('calmnote').hidden = !!music; $('flash').showModal(); } else start(false); };
$('calm').onclick = () => { $('flash').close(); start(true); };
$('flashing').onclick = () => { agreed = true; $('flash').close(); start(false); };
$('flashno').onclick = () => $('flash').close();
async function start(calm) {
  try {
    const system = tv(), rom = await build(calm); screenOn(true); halves = null;
    player ||= mount({ canvas: $('live'), keys: $('tube'), worker: URL.createObjectURL(new Blob([$('worker').textContent], { type: 'text/javascript' })) });
    await player.start(rom, system); flips.ktv = flips.kleft = false; label(); $('tube').focus({ preventScroll: true }); $('tube').scrollIntoView({ block: 'nearest' }); say(calm ? 'Playing, without the flashing.' : 'Playing.');
  } catch (e) { screenOn(false); show(); say('The emulator could not play it here: ' + (e.message ?? e) + '. You can still save it and use Stella.', true); }
}
$('koff').onclick = async () => { await player.stop(); screenOn(false); show(); say(''); };
function label() { player.colour(!flips.ktv); player.left(flips.kleft); $('ktv').textContent = 'TV TYPE: ' + (flips.ktv ? 'B-W' : 'colour'); $('kleft').textContent = 'LEFT DIFFICULTY: ' + (flips.kleft ? 'A' : 'B'); for (const k in flips) $(k).setAttribute('aria-pressed', flips[k]); }
for (const k in flips) $(k).onclick = () => { flips[k] = !flips[k]; label(); $('tube').focus(); };
$('kreset').onclick = () => { player.reset(true); setTimeout(() => player.reset(false), 100); $('tube').focus(); };
$('kselect').onclick = () => { player.select(true); setTimeout(() => player.select(false), 100); $('tube').focus(); };
for (const b of document.querySelectorAll('.pad button')) {
  let down = false; const press = (yes) => { if (yes === down) return; down = yes; b.classList.toggle('down', yes); player.press(Number(b.dataset.key), yes); };
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); press(true); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => press(false));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('click', (e) => { if (e.detail === 0) { press(true); setTimeout(() => press(false), 100); } });   // from the keyboard, or a screen reader
}
addEventListener('resize', () => { if (on) player.resize(); });

for (const k of KEYS) $(k).addEventListener('input', changed);
$('flick').addEventListener('input', show);
$('file').addEventListener('change', (e) => { const f = [...e.target.files]; e.target.value = ''; open(f); });
addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', (e) => { e.preventDefault(); $('drop').classList.remove('over'); if (e.dataTransfer.files.length) open([...e.dataTransfer.files]); });
const move = (by) => { [list[now], list[now + by]] = [list[now + by], list[now]]; now += by; touched(); arrange(); };
$('earlier').onclick = () => move(-1);
$('later').onclick = () => move(1);
$('remove').onclick = () => { list.splice(now, 1); touched(); now = Math.min(now, list.length - 1); arrange(); };
$('all').onclick = () => { const { zoom, x, y, layout, caption, ...look } = read(); touched(); for (const p of list) if (!p.card) { p.look = { ...p.look, ...look }; redo(p); } arrange(); say('Every page of photos now has this look. Each keeps its own layout, caption, zoom and position.'); };
$('reset').onclick = () => { const p = list[now]; p.look = { ...(p.example ? EXAMPLE : PAGE), layout: p.look.layout, caption: p.look.caption }; for (const f of p.photos) if (f) Object.assign(f, place()); touched(); redo(p); arrange(); say(''); };
// --- a picture for somebody's own game ---
const kitCalled = () => kitName($('kitname').value || (onTitle ? 'title' : list[now].name));
$('language').addEventListener('input', () => show());
$('kit').onclick = async () => {
  const p = list[now], drawn = onTitle ? theTitle(true) : p.card && cardPicture(p.card, true), fits = !!drawn || KIT_KINDS.includes(kindOf(p)), basic = $('language').value === 'basic', name = kitCalled();
  save(new Blob([buildKit(drawn || (await version(p, 'kit')), name, basic)], { type: 'text/plain' }), name + (basic ? '.bas' : '.asm'));
  $('kitnote').textContent = (fits ? '' : 'Saved as Steady, 48 wide: a Detailed picture needs 4K to itself. ') + (!drawn && STYLES[p.look.style].two ? `Saved in the ${STYLES[STYLES[p.look.style].calm].label} look, as this one needs two pictures. ` : '') + (basic ? `Paste it at the end of your program, and write  gosub show_${name}  where it should appear.` : `Include it, and write  jsr Show_${name}  just before your VSYNC.`);
};
const fileName = () => (list.length > 1 ? 'pictures' : list[0].name.replace(/[/\\:]/g, '-'));
$('save').onclick = async () => {
  try { const pal = tv() === 'pal' ? ' (PAL)' : '', rom = await build(false); save(new Blob([rom], { type: 'application/octet-stream' }), fileName() + pal + '.bin'); unsaved = false; }
  catch (e) { say('The cartridge could not be made: ' + e.message, true); }
};
$('project').onclick = () => { save(packProject(list, read(CART), music), fileName() + '.picturecart'); unsaved = false; };
$('png').onclick = async () => {
  // 160 x 192 stretched to the shape a television gives it
  const name = (onTitle ? 'title' : list[now].name) + '-atari.png', pic = onTitle ? theTitle() : await version(list[now]);
  const from = document.createElement('canvas'), c = document.createElement('canvas'); from.width = 160; from.height = LINES; paint(from, pic); c.width = Math.round(768 * shape()); c.height = 768;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(from, 0, 0, c.width, c.height);
  c.toBlob((b) => save(b, name));
};
// The example is a photo carried in the page. If the browser cannot read it, the drawn one stays
(async () => {
  try { const got = await photoFrom(new Blob([Uint8Array.from(atob($('example').textContent), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })); if (list[0].example) list = [Object.assign(newPage([newPhoto('example', got)], EXAMPLE), { example: true })]; } catch {}
  compare(0.5); arrange();
})();
seeing.observe($('tv')); seeing.observe($('panel'));
