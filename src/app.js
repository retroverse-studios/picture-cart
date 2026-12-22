// The page: a list of pictures, each with its own settings, the preview, and the files it saves.
import { banksFor, buildCart, scanlines, screen, sizeFor, KINDS, LINES, MOST } from './core/cart.js';
import { convert, DEFAULTS } from './core/convert.js';
import { example } from './core/example.js';
import { PALETTE } from './core/palette.js';
import { buildKit, KIT_KINDS, kitName, kitSize } from './core/kit.js';
import { LOOKS, titlePicture, wrongLetter } from './core/title.js';
import { mount } from './player.js';

const $ = (id) => document.getElementById(id), KEYS = Object.keys(DEFAULTS);
// { name, photo, look, pic }. The example gives way to the first photo added.
let onTitle = false;                                       // the title is being shown, not list[now]
let list = [{ name: 'example', photo: example(), look: { ...DEFAULTS }, example: true }], now = 0, due = 0;

const HUES = ['Grey only', 'Yellow only', 'Amber only', 'Orange only', 'Red only', 'Magenta only', 'Purple only', 'Violet only', 'Blue only', 'Sky blue only', 'Teal only', 'Sea green only', 'Green only', 'Lime only', 'Olive only', 'Tan only'];
$('colours').add(new Option('All 128', 'all'));
HUES.forEach((h, i) => { const o = new Option(h, i); o.style.background = `rgb(${PALETTE[i * 8 + 5]})`; $('colours').add(o); });

const say = (text, bad) => { $('msg').textContent = text; $('msg').classList.toggle('bad', !!bad); };
const read = () => Object.fromEntries(KEYS.map((k) => { const e = $(k); return [k, e.type === 'checkbox' ? e.checked : e.type === 'range' ? Number(e.value) : e.value]; }));
const write = (look) => { for (const k of KEYS) { const e = $(k); if (e.type === 'checkbox') e.checked = look[k]; else e.value = look[k]; } };
const paint = (canvas, pic, half) => canvas.getContext('2d').putImageData(new ImageData(screen(pic, half), 160, LINES), 0, 0);
for (const l of Object.keys(LOOKS)) $('tlook').add(new Option(l, l));
const make = (p) => { if (!p.pic) { p.pic = convert(p.photo, p.look); p.extra = {}; } return p.pic; };

// --- the title and the options ---
const options = () => ({ title: $('titled').checked, mono: $('mono').checked, other: $('other').value });
const version = (p, name) => { const pic = make(p); return (p.extra[name] ??= { mono: () => convert(p.photo, { ...p.look, colours: 0 }), lines: () => scanlines(pic), linesMono: () => scanlines(version(p, 'mono')), steady: () => (p.look.kind === 'wide' ? convert(p.photo, { ...p.look, kind: 'steady' }) : pic), steadyMono: () => (p.look.kind === 'wide' ? convert(p.photo, { ...p.look, kind: 'steady', colours: 0 }) : version(p, 'mono')), steadyLines: () => scanlines(version(p, 'steady')), steadyLinesMono: () => scanlines(version(p, 'steadyMono')) }[name]()); };
const theTitle = () => { const { mono, other } = options(); return titlePicture({ lines: [$('t1').value, $('t2').value], look: $('tlook').value, behind: $('tbehind').checked,
  small: [$('t3').value, ...($('thints').checked ? [mono ? 'UP B-W' : '', other ? 'DOWN ' + { lines: 'LINES', steady: 'STILL' }[other] : ''] : [])] }); };
const banks = () => banksFor(list.length, options());
// calm: with a Steady picture in place of each one that flickers
function cartridge(calm) {
  const { title, mono, other } = options(), calmer = { mono: 'steadyMono', lines: 'steadyLines', linesMono: 'steadyLinesMono' }, of = (name) => list.map((p) => version(p, (calm && calmer[name]) || name));
  return buildCart(calm ? of('steady') : list.map(make), { seconds: Number($('seconds').value), ...(title && { title: theTitle() }), ...(mono && { mono: of('mono') }), ...(other && { other: of(other) }), ...(mono && other && { otherMono: of(other + 'Mono') }) });
}

// --- the preview ---
let halves = null;                                         // a flickering picture's two frames, while they are being shown
function show() {
  const seen = onTitle ? theTitle() : make(list[now]);
  $('kitsize').textContent = `This one takes up to ${kitSize(seen, $('language').value === 'basic', KIT_KINDS.includes(seen.kind) ? seen.kind : 'steady').toLocaleString('en')} bytes of the cartridge. A shorter picture takes less.`;
  $('look').hidden = onTitle; $('remove').disabled = onTitle;
  if (onTitle) { halves = null; $('flickbox').hidden = true; const t = theTitle(); paint($('tv'), t); paint($('strip').children[0].firstChild, t); $('note').textContent = 'The title.'; return; }
  const p = list[now], flickers = KINDS[p.look.kind].duty < 1;
  make(p); paint($('tv'), p.pic); paint($('strip').children[now + ($('titled').checked ? 1 : 0)].firstChild, p.pic);
  $('flickbox').hidden = !flickers;
  halves = flickers && $('flick').checked ? [0, 1].map((h) => new ImageData(screen(p.pic, h), 160, LINES)) : null;
  if (halves) requestAnimationFrame(flicker);
  for (const e of document.querySelectorAll('input[type=range]')) { const o = e.parentElement.querySelector('output'); const v = e.id === 'zoom' ? Number(e.value).toFixed(1) + '×' : Math.round(e.value * 100) + '%'; if (o) o.value = v; e.setAttribute('aria-valuetext', v); }
  $('note').textContent = `${p.example ? 'An example. Add a photo to see yours.' : p.name + '.'} ${p.pic.wide} × ${p.pic.lines} pixels.`;
}
let ticking = false;
function flicker(t) {
  if (!halves || ticking) return;
  ticking = true;
  const g = $('tv').getContext('2d'), step = (t) => {
    if (!halves) { ticking = false; return; }
    g.putImageData(halves[Math.floor((t * 60) / 1000) & 1], 0, 0); requestAnimationFrame(step);
  };
  step(t);
}

// --- the list ---
function arrange() {
  const titled = $('titled').checked; if (!titled) onTitle = false;
  const all = [...(titled ? [{ name: 'the title', pic: theTitle(), title: true }] : []), ...list];
  $('strip').replaceChildren(...all.map((p, n) => {
    const i = n - (titled ? 1 : 0), b = document.createElement('button'), c = document.createElement('canvas'); c.width = 160; c.height = LINES;
    b.type = 'button'; b.append(c); b.setAttribute('aria-label', p.title ? 'The title' : `${i + 1}: ${p.name}`); b.setAttribute('aria-pressed', p.title ? onTitle : !onTitle && i === now);
    b.onclick = () => { onTitle = !!p.title; if (!onTitle) now = i; arrange(); $('strip').children[n].focus(); }; paint(c, p.title ? p.pic : make(p)); return b;
  }));
  $('strip').hidden = all.length < 2; $('earlier').parentElement.hidden = list.length < 2;
  $('all').disabled = $('seconds').disabled = list.length < 2;
  $('earlier').disabled = onTitle || now === 0; $('later').disabled = onTitle || now === list.length - 1;
  $('titlebox').hidden = !titled;
  sizes(); write(list[now].look); show();
}
function sizes() {
  $('kitname').placeholder = kitName(onTitle ? 'title' : list[now].name);
  const n = banks(), fits = n <= MOST, bad = $('titled').checked && ['t1', 't2', 't3'].map((id) => wrongLetter($(id).value)).find(Boolean);
  $('size').textContent = bad ? `The title can't draw ${bad}. It has letters, numbers and - . ! ' / + & ? :` : fits ? `${list.length === 1 ? 'One picture' : list.length + ' pictures'}, a ${sizeFor(n).banks * 4}K cartridge.` : `That needs ${n} banks and a cartridge has ${MOST}. Take out ${list.length > 1 ? 'some pictures or ' : ''}an option.`;
  $('size').classList.toggle('bad', !fits || !!bad); $('save').disabled = $('play').disabled = !fits || !!bad;
}
function redraw() { due ||= requestAnimationFrame(() => { due = 0; if (list[now].pic && !onTitle) return; show(); }); }
function changed() { if (onTitle) return; const p = list[now]; p.look = read(); p.pic = null; redraw(); }

async function open(files) {
  const bad = []; let left = 0; say(files.length > 1 ? 'Reading the photos…' : '');
  for (const file of files) {
    if (list.filter((p) => !p.example).length >= MOST) { left++; continue; }
    try {
      const bitmap = await createImageBitmap(file), k = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, c.width, c.height); bitmap.close();
      const look = { ...read(), zoom: 1, x: 0.5, y: 0.5 };   // a new photo starts with the look you are using
      if (list[0].example) list = [];
      list.push({ name: file.name.replace(/\.[^.]*$/, '') || 'picture', photo: g.getImageData(0, 0, c.width, c.height), look });
      now = list.length - 1; onTitle = false;
    } catch { bad.push(file.name); }
  }
  arrange();
  say([bad.length ? `This browser could not read ${bad.join(', ')} as a picture. A JPG or PNG should work.` : '', left ? `A cartridge holds ${MOST} pictures, so ${left} ${left === 1 ? 'was' : 'were'} left out.` : ''].join(' ').trim(), true);
}

function save(blob, as) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = as; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); say(`Saved ${as}`);
}
const flush = () => { if (!onTitle && !list[now].pic) show(); };

for (const id of ['titled', 't1', 't2', 't3', 'tlook', 'tbehind', 'thints']) $(id).addEventListener('input', () => { onTitle = $('titled').checked; if (id === 'titled') arrange(); else if (wrongLetter($('t1').value + $('t2').value + $('t3').value)) sizes(); else arrange(); });
for (const id of ['mono', 'other']) $(id).addEventListener('input', arrange);

// --- playing it ---
let player = null, on = false; const flips = { ktv: false, kleft: false };
function screenOn(yes) { on = yes; $('tv').hidden = $('editing').hidden = yes; $('playing').hidden = !yes; $('play').textContent = yes ? 'Play it again' : 'Play it here'; }
const still = matchMedia('(prefers-reduced-motion: reduce)'); let agreed = false;   // agreed: to the flashing, for this visit
$('play').onclick = () => { if (list.some((p) => KINDS[p.look.kind].duty < 1) && (!agreed || still.matches)) $('flash').showModal(); else start(false); };
$('calm').onclick = () => { $('flash').close(); start(true); };
$('flashing').onclick = () => { agreed = true; $('flash').close(); start(false); };
$('flashno').onclick = () => $('flash').close();
async function start(calm) {
  try {
    flush(); const rom = cartridge(calm); screenOn(true); halves = null;
    player ||= mount({ canvas: $('live'), keys: $('tube'), worker: URL.createObjectURL(new Blob([$('worker').textContent], { type: 'text/javascript' })) });
    await player.start(rom); flips.ktv = flips.kleft = false; label(); $('tube').focus({ preventScroll: true }); $('tube').scrollIntoView({ block: 'nearest' }); say(calm ? 'Playing, without the flashing.' : 'Playing.');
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
const move = (by) => { [list[now], list[now + by]] = [list[now + by], list[now]]; now += by; arrange(); };
$('earlier').onclick = () => move(-1);
$('later').onclick = () => move(1);
$('remove').onclick = () => { list.splice(now, 1); now = Math.min(now, list.length - 1); arrange(); };
$('all').onclick = () => { const { zoom, x, y, ...look } = read(); for (const p of list) { p.look = { ...p.look, ...look }; p.pic = null; } arrange(); say('Every picture now has this look. Each keeps its own zoom and position.'); };
$('reset').onclick = () => { list[now].look = { ...DEFAULTS }; list[now].pic = null; arrange(); say(''); };
// --- a picture for somebody's own game ---
const kitCalled = () => kitName($('kitname').value || (onTitle ? 'title' : list[now].name));
$('language').addEventListener('input', () => show());
$('kit').onclick = () => {
  flush(); const p = list[now], plain = onTitle ? theTitle() : make(p), fits = KIT_KINDS.includes(plain.kind), basic = $('language').value === 'basic', name = kitCalled();
  save(new Blob([buildKit(fits ? plain : version(p, 'steady'), name, basic)], { type: 'text/plain' }), name + (basic ? '.bas' : '.asm'));
  $('kitnote').textContent = (fits ? '' : 'Saved as Steady, 48 wide: a Detailed picture needs 4K to itself. ') + (basic ? `Paste it at the end of your program, and write  gosub show_${name}  where it should appear.` : `Include it, and write  jsr Show_${name}  just before your VSYNC.`);
};
$('save').onclick = () => { flush(); save(new Blob([cartridge()], { type: 'application/octet-stream' }), (list.length > 1 ? 'pictures' : list[0].name) + '.bin'); };
$('png').onclick = () => {
  flush();
  // 160 x 192 stretched to the shape a television gives it
  const from = document.createElement('canvas'), c = document.createElement('canvas'); from.width = 160; from.height = LINES; paint(from, onTitle ? theTitle() : list[now].pic); c.width = 1097; c.height = 768;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(from, 0, 0, c.width, c.height);
  c.toBlob((b) => save(b, (onTitle ? 'title' : list[now].name) + '-atari.png'));
};
arrange();
