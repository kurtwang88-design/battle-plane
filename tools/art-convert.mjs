// Convert originals in art-src/<group>/ into shipped WebP files in art/.
// Usage: node tools/art-convert.mjs [id ...]   (no ids = everything)
import sharp from 'sharp';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, parse } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const RULES = {
  bg: { w: 1080, h: 1920, q: 78, max: 250_000 },
  cut: { w: 512, h: 512, q: 82, max: 70_000 },
  icon: { w: 256, h: 256, q: 82, max: 25_000 },
  plane: { w: 640, h: 512, q: 82, max: 70_000 }, // stretched to fill its 5x4 squares exactly
  fx: { w: 256, h: 256, q: 82, max: 25_000 }, // made on black: brightness becomes alpha
};

async function lumaToAlpha(input, { w, h }) {
  const { data, info } = await sharp(input).trim({ background: '#000', threshold: 30 })
    .resize(w, h, { fit: 'contain', background: '#000' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const l = Math.max(data[i], data[i + 1], data[i + 2]);
    const a = l < 10 ? 0 : Math.min(255, Math.round(l * 1.6)); // art is solid, so reach full alpha early
    for (let k = 0; k < 3; k++) out[j + k] = a ? Math.min(255, Math.round((data[i + k] * 255) / a)) : 0;
    out[j + 3] = a;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
}

// Small colour fixes that don't need a new image.
const TUNE = { 'bg-board': { brightness: 1.1, saturation: 1.7 }, 'fx-miss': { brightness: 1.25 } };

// Crop to the solid part, ignoring faint leftovers from background removal.
async function solidBox(input) {
  const { data, info: { width: w, height: h } } = await sharp(input).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const rows = new Uint32Array(h), cols = new Uint32Array(w);
  data.forEach((a, i) => { if (a > 128) { rows[Math.floor(i / w)]++; cols[i % w]++; } });
  const span = (n) => [n.findIndex((v) => v > 3), n.findLastIndex((v) => v > 3)];
  const [top, bottom] = span(rows), [left, right] = span(cols);
  return sharp(input).extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).toBuffer();
}

async function prepare(group, input, name) {
  const rule = RULES[group];
  if (name === 'cover-title') { // less sky on top and more cloud below, so the buttons don't cover the planes
    const m = await sharp(input).metadata(), cut = Math.round(m.height * 0.09);
    const moved = await sharp(input).extract({ left: 0, top: cut, width: m.width, height: m.height - cut }).extend({ bottom: cut, extendWith: 'mirror' }).toBuffer();
    return sharp(moved).resize(rule.w, rule.h, { fit: 'cover' });
  }
  if (group === 'bg') return sharp(input).resize(rule.w, rule.h, { fit: 'cover' }).modulate(TUNE[name] || {});
  if (group === 'fx') return (await lumaToAlpha(input, rule)).modulate(TUNE[name] || {});
  const trimmed = await sharp(input).ensureAlpha().trim({ threshold: 2 }).toBuffer();
  if (group === 'plane') return sharp(await solidBox(input)).resize(rule.w, rule.h, { fit: 'fill' });
  return sharp(trimmed).resize(rule.w, rule.h, { fit: 'contain', background: clear });
}

const want = new Set(process.argv.slice(2));
for (const [group, rule] of Object.entries(RULES)) {
  const files = await readdir(join(root, 'art-src', group)).catch(() => []);
  for (const f of files) {
    const { name } = parse(f);
    if (f.startsWith('.') || (want.size && !want.has(name))) continue;
    const img = await prepare(group, join(root, 'art-src', group, f), name);
    let q = rule.q, buf;
    do { buf = await img.clone().webp({ quality: q, alphaQuality: 90, effort: 6 }).toBuffer(); q -= 6; } while (buf.length > rule.max && q > 34);
    await sharp(buf).toFile(join(root, 'art', `${name}.webp`));
    const ok = buf.length <= rule.max;
    if (!ok) process.exitCode = 1;
    console.log(`${ok ? '✓' : '✗ OVER BUDGET'} ${name}.webp ${(buf.length / 1024).toFixed(0)} KB`);
  }
}
