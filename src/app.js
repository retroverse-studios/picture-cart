// The page: a list of pictures, each with its own settings, the preview, and the files it saves.
import { banksFor, buildCart, scanlines, screen, sizeFor, KINDS, LINES, MOST } from './core/cart.js';
import { DEFAULTS, frame } from './core/convert.js';
import { example } from './core/example.js';
import { PALETTE, TVS } from './core/palette.js';
import { buildKit, KIT_KINDS, kitName, kitSize } from './core/kit.js';
import { LOOKS, titlePicture, wrongLetter } from './core/title.js';
import { mount } from './player.js';
import { pool } from './pool.js';
import { packProject, readProject } from './project.js';

const $ = (id) => document.getElementById(id), KEYS = Object.keys(DEFAULTS).filter((k) => k !== 'tv');
const CART = ['system', 'seconds', 'titled', 't1', 't2', 't3', 'tlook', 'tbehind', 'thints', 'mono', 'other'];   // the settings of the whole cartridge
const convert = pool($('converter').textContent);
const canvasOf = (photo) => { const c = document.createElement('canvas'); c.width = photo.width; c.height = photo.height; c.getContext('2d').putImageData(new ImageData(photo.data, photo.width), 0, 0); return c; };
const picture = (name, photo, look, canvas = canvasOf(photo)) => ({ name, photo, look, canvas, made: {}, pic: null, busy: null });
// pic: the picture as last converted, which is behind `look` for a moment after a change.
// made: a promise for each version of it, for the settings as they are now.
const EXAMPLE = { ...DEFAULTS, kind: 'steady', dither: 'pattern', colour: 1.5 };   // what suits the example photo
let onTitle = false;                                       // the title is being shown, not list[now]
let list = [{ ...picture('example', example(), { ...DEFAULTS }), example: true }], now = 0;
let unsaved = false; const touched = () => { unsaved = !list[0].example; };

const HUES = ['Grey only', 'Yellow only', 'Amber only', 'Orange only', 'Red only', 'Magenta only', 'Purple only', 'Violet only', 'Blue only', 'Sky blue only', 'Teal only', 'Sea green only', 'Green only', 'Lime only', 'Olive only', 'Tan only'];
$('colours').add(new Option('All of them', 'all'));
HUES.forEach((h, i) => { const o = new Option(h, i); o.style.background = `rgb(${PALETTE[i * 8 + 5]})`; $('colours').add(o); });
for (const l of Object.keys(LOOKS)) $('tlook').add(new Option(l, l));

const say = (text, bad) => { $('msg').textContent = text; $('msg').classList.toggle('bad', !!bad); };
const valueOf = (e) => (e.type === 'checkbox' ? e.checked : e.type === 'range' ? Number(e.value) : e.value), put = (e, v) => { if (e.type === 'checkbox') e.checked = v; else e.value = v; };
const read = (keys = KEYS) => Object.fromEntries(keys.map((k) => [k, valueOf($(k))])), write = (from, keys = KEYS) => { for (const k of keys) if (k in from) put($(k), from[k]); };
// Settings from a file, with anything the page's own controls would not allow put back
function allowed(from, keys, plain) { const was = read(keys); write({ ...plain, ...from }, keys); const got = read(keys); for (const k of keys) if ($(k).tagName === 'SELECT' && got[k] === '') got[k] = plain[k]; write(was, keys); return got; }
const paint = (canvas, pic, half) => { const g = canvas.getContext('2d'); if (pic) g.putImageData(new ImageData(screen(pic, half), 160, LINES), 0, 0); else { g.fillStyle = '#000'; g.fillRect(0, 0, 160, LINES); } };
const tv = () => $('system').value, shape = () => (160 * TVS[tv()].pixel) / LINES;

// --- converting, in the background ---
// A version of a picture for the cartridge: plain, mono, steady (without the flicker) or lines
function version(p, name = 'plain') {
  const turn = (extra) => convert(p.photo, { ...p.look, tv: tv(), ...extra }), wide = p.look.kind === 'wide', dark = (of) => version(p, of).then(scanlines);
  return (p.made[name] ??= { plain: () => turn({}), mono: () => turn({ colours: 0 }), steady: () => (wide ? turn({ kind: 'steady' }) : version(p)), steadyMono: () => (wide ? turn({ kind: 'steady', colours: 0 }) : version(p, 'mono')),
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
function shown(p) { const n = list.indexOf(p) + ($('titled').checked ? 1 : 0); paint($('strip').children[n].firstChild, p.pic); if (!onTitle && list[now] === p) show(); }

// --- the title and the options ---
const options = () => ({ title: $('titled').checked, mono: $('mono').checked, other: $('other').value });
const theTitle = () => { const { mono, other } = options(); return titlePicture({ tv: tv(), lines: [$('t1').value, $('t2').value], look: $('tlook').value, behind: $('tbehind').checked,
  small: [$('t3').value, ...($('thints').checked ? [mono ? 'UP B-W' : '', other ? 'DOWN ' + { lines: 'LINES', steady: 'STILL' }[other] : ''] : [])] }); };
const banks = () => banksFor(list.length, options());
// calm: with a Steady picture in place of each one that flickers
async function cartridge(calm) {
  const { title, mono, other } = options(), calmer = { plain: 'steady', mono: 'steadyMono', lines: 'steadyLines', linesMono: 'steadyLinesMono' }, of = (name) => Promise.all(list.map((p) => version(p, (calm && calmer[name]) || name)));
  const o = { tv: tv(), seconds: Number($('seconds').value), ...(title && { title: theTitle() }) }, none = Promise.resolve(null);
  const [pics, m, x, xm] = await Promise.all([of('plain'), mono ? of('mono') : none, other ? of(other) : none, mono && other ? of(other + 'Mono') : none]);
  return buildCart(pics, { ...o, ...(m && { mono: m }), ...(x && { other: x }), ...(xm && { otherMono: xm }) });
}

// --- the preview ---
let halves = null;                                         // a flickering picture's two frames, while they are being shown
function show() {
  const p = list[now], seen = onTitle ? theTitle() : p.pic, own = !onTitle && !p.example;
  if (seen) $('kitsize').textContent = `This one takes up to ${kitSize(seen, $('language').value === 'basic', KIT_KINDS.includes(seen.kind) ? seen.kind : 'steady').toLocaleString('en')} bytes of the cartridge. A shorter picture takes less.`;
  $('look').hidden = $('area').hidden = onTitle; $('remove').disabled = onTitle;
  document.documentElement.style.setProperty('--shape', shape());
  paint($('tv'), seen); paint($('small'), seen); $('flicks').textContent = `Show the flicker (flashing, ${TVS[tv()].frames / 2} times a second)`;
  if (onTitle) { halves = null; $('flickbox').hidden = true; paint($('strip').children[0].firstChild, seen); $('note').textContent = $('smallnote').textContent = 'The title.'; $('tv').style.cursor = $('tv').style.touchAction = ''; return; }
  const flickers = KINDS[p.look.kind].duty < 1, f = frame(p.photo.width, p.photo.height, { ...p.look, tv: tv() });
  $('flickbox').hidden = !flickers;
  halves = seen && flickers && $('flick').checked ? [0, 1].map((h) => new ImageData(screen(seen, h), 160, LINES)) : null;
  if (halves) requestAnimationFrame(flicker);
  for (const e of document.querySelectorAll('input[type=range]')) { const o = e.parentElement.querySelector('output'), v = e.id === 'zoom' ? Number(e.value).toFixed(1) + '×' : Math.round(e.value * 100) + '%'; if (o) o.value = v; e.setAttribute('aria-valuetext', v); }
  // The part of the photo in use, lying over what the console makes of it
  const { left, dot } = KINDS[p.look.kind], area = $('area').style, top = (LINES - f.lines) / 2;
  area.left = `${left / 1.6}%`; area.width = `${(f.wide * dot) / 1.6}%`; area.top = `${(top / LINES) * 100}%`; area.height = `${(f.lines / LINES) * 100}%`;
  const c = $('photo'), k = Math.min(1, 800 / f.h, 1100 / f.w); c.width = Math.max(1, Math.round(f.w * k)); c.height = Math.max(1, Math.round(f.h * k));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p.canvas, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
  const free = [p.photo.width - f.w > 1, p.photo.height - f.h > 1];
  $('tv').style.cursor = free[0] || free[1] ? 'grab' : ''; $('tv').style.touchAction = free[1] ? 'none' : free[0] ? 'pan-y' : '';
  $('x').disabled = !free[0]; $('y').disabled = !free[1];
  $('note').textContent = `${own ? p.name + '.' : 'An example: Earthrise, by NASA. Slide the handle to compare it with the photo.'} ${f.wide} × ${f.lines} pixels.${own && (free[0] || free[1]) ? ' Drag the picture to move the photo.' : ''}`;
  $('smallnote').textContent = own ? p.name : 'An example';
}
let ticking = false;
function flicker(t) {
  if (!halves || ticking) return;
  ticking = true;
  let half = 0, turned = t;                                // takes turns even when the browser draws fewer frames than the console
  const g = $('tv').getContext('2d'), step = (t) => {
    if (!halves) { ticking = false; return; }
    if (t - turned > 750 / TVS[tv()].frames) { half ^= 1; turned = t; }
    g.putImageData(halves[half], 0, 0); requestAnimationFrame(step);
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
// Dragging the preview moves the photo under it
let drag = null;
$('tv').addEventListener('pointerdown', (e) => { if (onTitle || !e.isPrimary || e.button) return; const { x, y } = list[now].look; drag = { x, y, px: e.clientX, py: e.clientY }; $('tv').setPointerCapture(e.pointerId); });
$('tv').addEventListener('pointermove', (e) => {
  if (!drag) return;
  const p = list[now], f = frame(p.photo.width, p.photo.height, { ...p.look, tv: tv() }), box = $('tv').getBoundingClientRect(), { dot } = KINDS[p.look.kind];
  const to = (from, by, across, part, whole) => (whole - part > 1 ? Math.max(0, Math.min(1, from - (by * part) / across / (whole - part))) : from);
  $('x').value = to(drag.x, ((e.clientX - drag.px) / box.width) * 160, f.wide * dot, f.w, p.photo.width);
  $('y').value = to(drag.y, ((e.clientY - drag.py) / box.height) * LINES, f.lines, f.h, p.photo.height);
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
  $('seconds').disabled = list.length < 2;
  $('earlier').disabled = onTitle || now === 0; $('later').disabled = onTitle || now === list.length - 1;
  $('titlebox').hidden = !titled;
  sizes(); write(list[now].look); show();
}
let making = false;                                        // a cartridge is being put together
function sizes() {
  $('kitname').placeholder = kitName(onTitle ? 'title' : list[now].name);
  const n = banks(), fits = n <= MOST, bad = $('titled').checked && ['t1', 't2', 't3'].map((id) => wrongLetter($(id).value)).find(Boolean);
  $('size').textContent = bad ? `The title can't draw ${bad}. It has letters, numbers and - . ! ' / + & ? :` : fits ? `${list.length === 1 ? 'One picture' : list.length + ' pictures'}, a ${sizeFor(n).banks * 4}K cartridge.` : `That needs ${n} banks and a cartridge has ${MOST}. Take out ${list.length > 1 ? 'some pictures or ' : ''}an option.`;
  $('size').classList.toggle('bad', !fits || !!bad); $('save').disabled = $('play').disabled = making || !fits || !!bad; $('project').disabled = !!list[0].example;
}
function changed() { if (onTitle) return; const p = list[now]; p.look = read(); p.changed = true; touched(); show(); redo(p); }

const LARGEST = 1024;                                      // the photo is kept at this size at most: plenty for 96 dots, zoomed in
async function photoFrom(file) {
  const bitmap = await createImageBitmap(file), k = Math.min(1, LARGEST / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, c.width, c.height); bitmap.close();
  return { photo: g.getImageData(0, 0, c.width, c.height), canvas: c };
}
async function open(files) {
  const bad = [], notes = []; let left = 0; say('Reading…');
  const room = () => list.filter((p) => !p.example).length < MOST;
  const add = (name, { photo, canvas }, look) => { if (list[0].example) { list = []; compare(0); } list.push(picture(name, photo, look, canvas)); now = list.length - 1; onTitle = false; };
  for (const file of files) {
    if (/\.picturecart$/i.test(file.name)) {
      try {
        const { cart, pictures } = await readProject(file), fresh = !!list[0].example;
        for (const p of pictures) if (room()) add(p.name, await photoFrom(p.blob), allowed(p.look, KEYS, DEFAULTS)); else left++;
        if (fresh) { write(allowed(cart, CART, read(CART)), CART); now = 0; } else notes.push(`The pictures in ${file.name} were added to yours.`);
      } catch { bad.push(`This page could not open ${file.name} as a saved project.`); }
      continue;
    }
    if (!room()) { left++; continue; }
    try { const got = await photoFrom(file); add(file.name.replace(/\.[^.]*$/, '') || 'picture', got, { ...(list[0].example && !list[0].changed ? DEFAULTS : read()), zoom: 1, x: 0.5, y: 0.5 }); }   // a new photo starts with the look you are using
    catch { bad.push(`This browser could not read ${file.name} as a picture. A JPG or PNG should work.`); }
  }
  touched(); arrange();
  if (left) bad.push(`A cartridge holds ${MOST} pictures, so ${left} ${left === 1 ? 'was' : 'were'} left out.`);
  say([...bad, ...notes].join(' '), bad.length);
}

function save(blob, as) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = as; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); say(`Saved ${as}`);
}
// Puts the cartridge together, which may have to wait for pictures still being converted
async function build(calm) { making = true; sizes(); say('Making the cartridge…'); try { return await cartridge(calm); } finally { making = false; sizes(); } }
addEventListener('beforeunload', (e) => { if (unsaved) e.preventDefault(); });

for (const id of ['titled', 't1', 't2', 't3', 'tlook', 'tbehind', 'thints']) $(id).addEventListener('input', () => { touched(); onTitle = $('titled').checked; if (id === 'titled') arrange(); else if (wrongLetter($('t1').value + $('t2').value + $('t3').value)) sizes(); else arrange(); });
for (const id of ['mono', 'other']) $(id).addEventListener('input', () => { touched(); arrange(); });
$('seconds').addEventListener('input', touched);
$('system').addEventListener('input', () => { touched(); for (const p of list) redo(p); arrange(); });

// --- playing it ---
let player = null, on = false; const flips = { ktv: false, kleft: false };
function screenOn(yes) { on = yes; $('tv').hidden = $('view').hidden = $('editing').hidden = yes; $('playing').hidden = !yes; small(); $('play').textContent = yes ? 'Play it again' : 'Play it here'; }
const still = matchMedia('(prefers-reduced-motion: reduce)'); let agreed = false;   // agreed: to the flashing, for this visit
$('play').onclick = () => { if (list.some((p) => KINDS[p.look.kind].duty < 1) && (!agreed || still.matches)) $('flash').showModal(); else start(false); };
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
$('all').onclick = () => { const { zoom, x, y, ...look } = read(); touched(); for (const p of list) { p.look = { ...p.look, ...look }; redo(p); } arrange(); say('Every picture now has this look. Each keeps its own zoom and position.'); };
$('reset').onclick = () => { list[now].look = { ...(list[now].example ? EXAMPLE : DEFAULTS) }; touched(); redo(list[now]); arrange(); say(''); };
// --- a picture for somebody's own game ---
const kitCalled = () => kitName($('kitname').value || (onTitle ? 'title' : list[now].name));
$('language').addEventListener('input', () => show());
$('kit').onclick = async () => {
  const p = list[now], plain = onTitle ? theTitle() : await version(p), fits = KIT_KINDS.includes(plain.kind), basic = $('language').value === 'basic', name = kitCalled();
  save(new Blob([buildKit(fits ? plain : await version(p, 'steady'), name, basic)], { type: 'text/plain' }), name + (basic ? '.bas' : '.asm'));
  $('kitnote').textContent = (fits ? '' : 'Saved as Steady, 48 wide: a Detailed picture needs 4K to itself. ') + (basic ? `Paste it at the end of your program, and write  gosub show_${name}  where it should appear.` : `Include it, and write  jsr Show_${name}  just before your VSYNC.`);
};
const fileName = () => (list.length > 1 ? 'pictures' : list[0].name);
$('save').onclick = async () => {
  try { const pal = tv() === 'pal' ? ' (PAL)' : '', rom = await build(false); save(new Blob([rom], { type: 'application/octet-stream' }), fileName() + pal + '.bin'); unsaved = false; }
  catch (e) { say('The cartridge could not be made: ' + e.message, true); }
};
$('project').onclick = () => { save(packProject(list, read(CART)), fileName() + '.picturecart'); unsaved = false; };
$('png').onclick = async () => {
  // 160 x 192 stretched to the shape a television gives it
  const name = (onTitle ? 'title' : list[now].name) + '-atari.png', pic = onTitle ? theTitle() : await version(list[now]);
  const from = document.createElement('canvas'), c = document.createElement('canvas'); from.width = 160; from.height = LINES; paint(from, pic); c.width = Math.round(768 * shape()); c.height = 768;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(from, 0, 0, c.width, c.height);
  c.toBlob((b) => save(b, name));
};
// The example is a photo carried in the page. If the browser cannot read it, the drawn one stays
(async () => {
  try { const got = await photoFrom(new Blob([Uint8Array.from(atob($('example').textContent), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })); if (list[0].example) list = [{ ...picture('example', got.photo, { ...EXAMPLE }, got.canvas), example: true }]; } catch {}
  compare(0.5); arrange();
})();
seeing.observe($('tv')); seeing.observe($('panel'));
