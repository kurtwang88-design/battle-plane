// Joins the screenshots in art-review/shots/ into one picture per phone: node tools/contact-sheet.mjs
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
const dir = 'art-review/shots/', W = 300, COLS = 6, GAP = 14;
for (const phone of ['12-mini', '13-pro']) {
  const files = readdirSync(dir).filter((f) => f.startsWith(phone)).sort();
  const tiles = await Promise.all(files.map((f) => sharp(dir + f).resize({ width: W }).png().toBuffer({ resolveWithObject: true })));
  const H = Math.max(...tiles.map((t) => t.info.height));
  await sharp({ create: { width: COLS * (W + GAP) + GAP, height: Math.ceil(tiles.length / COLS) * (H + GAP) + GAP, channels: 3, background: '#26323c' } })
    .composite(tiles.map((t, i) => ({ input: t.data, left: GAP + (i % COLS) * (W + GAP), top: GAP + Math.floor(i / COLS) * (H + GAP) })))
    .png().toFile(`art-review/screens-${phone}.png`);
}

// Every picture in art/ plus the icon.
const art = [...readdirSync('art').filter((f) => f.endsWith('.webp')).map((f) => `art/${f}`), 'icons/icon-512.png'];
const T = 300, C = 6;
const pics = await Promise.all(art.map((f) => sharp(f).resize(T, T, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()));
await sharp({ create: { width: C * T, height: Math.ceil(art.length / C) * T, channels: 3, background: '#8fd0f0' } })
  .composite(pics.map((input, i) => ({ input, left: (i % C) * T, top: Math.floor(i / C) * T }))).png().toFile('art-review/all-art.png');
