// Small local fixes that don't need a new image. Run once after fetching the originals.
import sharp from 'sharp';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const src = fileURLToPath(new URL('../art-src/', import.meta.url));
const find = async (group, id) => join(src, group, (await readdir(join(src, group))).find((f) => f.startsWith(`${id}.`)));
async function edit(file, out, fn) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const n = i / 4;
    fn(data, i, (n % info.width) / info.width, Math.floor(n / info.width) / info.height);
  }
  return sharp(data, { raw: info }).png().toFile(out);
}

// Blue side plane: turn the red paint blue, keep the face, stripes and propeller.
await edit(await find('cut', 'plane-side-red'), join(src, 'cut/plane-side-blue.png'), (d, i) => {
  const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
  const low = Math.min(g, b), red = r - Math.max(g, b);
  const paint = Math.min(1, Math.max(0, (red - 12) / 40)) * (g - b > 45 ? 0 : 1);
  const to = [low, low + (r - low) * 0.58, Math.min(255, low + (r - low) * 1.08)];
  for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * (1 - paint) + to[k] * paint);
});

// Blue top plane: the recolour dulled the whites of its eyes.
const eyes = [[0.4545, 0.281], [0.5527, 0.281]];
await edit(await find('plane', 'plane-top-blue'), join(src, 'plane/plane-top-blue.fixed.png'), (d, i, x, y) => {
  const inEye = eyes.some(([ex, ey]) => ((x - ex) / 0.0375) ** 2 + ((y - ey) / 0.062) ** 2 < 1);
  if (inEye && Math.min(d[i], d[i + 1], d[i + 2]) > 110) for (let k = 0; k < 3; k++) d[i + k] = 252;
});

// Home Screen icons: fill the drawn rounded corners so iOS can round them itself.
const icon = sharp(await find('appicon', 'app-icon')).resize(1024, 1024);
const { data } = await icon.clone().extract({ left: 512, top: 20, width: 1, height: 1 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const blue = `rgb(${data[0]},${data[1]},${data[2]})`;
const corners = Buffer.from(`<svg width="1024" height="1024"><path fill="${blue}" fill-rule="evenodd" d="M0 0H1024V1024H0Z M76 4H948Q1020 4 1020 76V948Q1020 1020 948 1020H76Q4 1020 4 948V76Q4 4 76 4Z"/></svg>`);
const square = await icon.composite([{ input: corners }]).png().toBuffer();
for (const s of [180, 192, 512]) await sharp(square).resize(s, s).png({ palette: true, quality: 90 }).toFile(fileURLToPath(new URL(`../icons/icon-${s}.png`, import.meta.url)));
