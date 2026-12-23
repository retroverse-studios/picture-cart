// A cartridge in the making, as a file: the photos, at the size the page uses, and every setting.
const FORM = 'picture-cart';

const pngOf = (canvas) => canvas.toDataURL('image/png').split(',')[1];
// pages: [{ card, last } or { look, photos: [{ name, canvas, zoom, x, y } or nothing] }]. cart: the
// settings of the whole cartridge
export const packProject = (pages, cart) => new Blob([JSON.stringify({ form: FORM, version: 2, cart, pages: pages.map(({ card, last, look, photos }) => (card ? { card, ...(last && { last }) } : { look, photos: Array.from(photos, (p) => (p ? { name: p.name, zoom: p.zoom, x: p.x, y: p.y, png: pngOf(p.canvas) } : null)) })) })], { type: 'application/json' });

// Gives back { cart, pages }, with each photo's picture as `blob`. The settings are as they were
// in the file, which anyone could have changed: the page checks them.
export async function readProject(file) {
  const p = JSON.parse(await file.text());
  if (p?.form !== FORM) throw new Error('not a project');
  // The first projects had one photo to a page
  const pages = p.version === 1 ? p.pictures.map(({ name, look, png }) => ({ look, photos: [{ name, png, zoom: look?.zoom, x: look?.x, y: look?.y }] })) : p.version === 2 ? p.pages : null;
  if (!Array.isArray(pages)) throw new Error('a newer version');
  const photo = (f) => f && { name: String(f.name ?? 'picture').slice(0, 200), zoom: f.zoom, x: f.x, y: f.y, blob: new Blob([Uint8Array.from(atob(f.png), (c) => c.charCodeAt(0))], { type: 'image/png' }) };
  return { cart: p.cart ?? {}, pages: pages.map(({ card, last, look, photos }) => (card ? { card, last: !!last } : { look: look ?? {}, photos: photos.slice(0, 4).map(photo) })) };
}
