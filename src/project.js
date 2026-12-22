// A cartridge in the making, as a file: the photos, at the size the page uses, and every setting.
const FORM = 'picture-cart';

const pngOf = (canvas) => canvas.toDataURL('image/png').split(',')[1];
// pictures: [{ name, look, canvas }]. cart: the settings of the whole cartridge
export const packProject = (pictures, cart) => new Blob([JSON.stringify({ form: FORM, version: 1, cart, pictures: pictures.map(({ name, look, canvas }) => ({ name, look, png: pngOf(canvas) })) })], { type: 'application/json' });

// Gives back { cart, pictures: [{ name, look, blob }] }. The settings are as they were in the
// file, which anyone could have changed: the page checks them.
export async function readProject(file) {
  const p = JSON.parse(await file.text());
  if (p?.form !== FORM || !Array.isArray(p.pictures)) throw new Error('not a project');
  if (p.version !== 1) throw new Error('a newer version');
  return { cart: p.cart ?? {}, pictures: p.pictures.map(({ name, look, png }) => ({ name: String(name ?? 'picture').slice(0, 200), look: look ?? {}, blob: new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }) })) };
}
