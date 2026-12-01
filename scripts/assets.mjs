// Derives web assets from brand/ and reference/. Run by `npm run build`.
// The transparent logo holds pure-black RGB under alpha 0 (see report in README of the build log),
// so every resize here goes through sharp/libvips, which premultiplies alpha before filtering.
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const LOGO = 'brand/LOGO OCTAPUS PNG...png';
const COVER = 'reference/SAMPUL OCTAPUS JPG.jpg.jpeg';
mkdirSync('public/brand', { recursive: true });
mkdirSync('public/img', { recursive: true });

// 1. Tight crop of the alpha logo (bbox measured: 462,472 -> 1531,1528), padded to a square.
const meta = await sharp(LOGO).metadata();
const box = { left: 462, top: 472, width: 1070, height: 1057 };
const side = 1100;
const base = await sharp(LOGO)
  .extract(box)
  .extend({
    top: Math.floor((side - box.height) / 2), bottom: Math.ceil((side - box.height) / 2),
    left: Math.floor((side - box.width) / 2), right: Math.ceil((side - box.width) / 2),
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png()
  .toBuffer();

for (const s of [512, 192, 96, 48]) {
  await sharp(base).resize(s, s, { kernel: 'lanczos3', fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 }).toFile(`public/brand/logo-${s}.png`);
}
await sharp(base).resize(512, 512).webp({ quality: 92, alphaQuality: 100 }).toFile('public/brand/logo-512.webp');

// 2. Hero art from the reference cover.
await sharp(COVER).resize(1500).webp({ quality: 80 }).toFile('public/img/hero-1500.webp');
await sharp(COVER).resize(750).webp({ quality: 78 }).toFile('public/img/hero-750.webp');

// 3. Favicon traced from the real pixel grid: 32x32 alpha mask of the logo, 1 px = 1 rect run.
const N = 32, M = 3, inner = N - 2 * M;
const { data } = await sharp(base)
  .resize(inner, inner, { kernel: 'lanczos3' })
  .extend({ top: M, bottom: M, left: M, right: M, background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
let d = '';
for (let y = 0; y < N; y++) {
  let x = 0;
  while (x < N) {
    const on = (i) => data[(y * N + i) * 4 + 3] >= 128;
    if (on(x)) { let w = 1; while (x + w < N && on(x + w)) w++; d += `M${x} ${y}h${w}v1h-${w}z`; x += w; } else x++;
  }
}
writeFileSync('public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">` +
  `<rect width="32" height="32" rx="6" fill="#0a0a0a"/><path fill="#f6f6f6" d="${d}"/></svg>\n`);

console.log('assets ok', meta.width + 'x' + meta.height);
