/**
 * Generates the app icon, adaptive Android icon layers, splash images, favicon
 * and the in-app logo from the ApexRX mark (assets/brand/logo-mark.svg, the
 * same file as the website's frontend/assets/logos/logo-mark.svg).
 *
 *   node scripts/generate-brand-assets.mjs
 *
 * The mark is a knot of three ribbons (blue, yellow, green) with navy edges
 * (#1B2A5C) that show which ribbon passes over which.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = (...p) => path.join(root, 'assets', ...p);
const NAVY = '#1B2A5C';
const DARK_BG = '#0b1424'; // the app's dark background (src/constants/theme.ts)

const markSvg = await readFile(out('brand', 'logo-mark.svg'), 'utf8');
// viewBox="92 88 616 588": the mark is a little wider than tall.
const [, , VB_W, VB_H] = markSvg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
const ASPECT = VB_H / VB_W;

/** The mark with its navy edges recoloured (for dark backgrounds and the monochrome icon). */
const recolour = (edge, ribbons) => {
  let svg = markSvg.replaceAll(`stroke="${NAVY}"`, `stroke="${edge}"`);
  if (ribbons) svg = svg.replace(/stroke="#(00A1DE|20603D|FAD201)"/g, `stroke="${ribbons}"`);
  return svg;
};

/** Render an SVG string to a PNG buffer of the given width (transparent background). */
const render = (svg, width) =>
  sharp(Buffer.from(svg), { density: Math.ceil((72 * width) / VB_W) + 1 })
    .resize({ width })
    .png()
    .toBuffer();

/** A square canvas with the mark centred at `scale` of the canvas width. */
async function onCanvas(size, scale, { svg = markSvg, background, dy = 0 } = {}) {
  const width = Math.round(size * scale);
  const mark = await render(svg, width);
  const height = Math.round(width * ASPECT);
  const base = background
    ? sharp(Buffer.from(background(size)))
    : sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  return base
    .composite([{ input: mark, left: Math.round((size - width) / 2), top: Math.round((size - height) / 2 + dy * size) }])
    .png()
    .toBuffer();
}

// A very soft white-to-mist gradient: reads as white on a home screen, with a
// little depth.
const iconBackground = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EAF1F9"/>
  </linearGradient></defs>
  <rect width="${s}" height="${s}" fill="url(#g)"/></svg>`;

async function save(file, buffer) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, buffer);
  const { width, height } = await sharp(buffer).metadata();
  console.log(`${path.relative(root, file)}  ${width}×${height}`);
}

// App icon (Android legacy, web, store listings). The optical centre of the
// knot sits a little low, so it is nudged up.
await save(out('images', 'icon.png'), await onCanvas(1024, 0.64, { background: iconBackground, dy: -0.01 }));

// Android adaptive icon: 108dp layers, of which launchers show the centre
// 72dp (and may mask it to a 66dp circle), so the mark stays well inside.
const ADAPTIVE_SCALE = 0.47;
await save(out('images', 'android-icon-foreground.png'), await onCanvas(1024, ADAPTIVE_SCALE, { dy: -0.008 }));
await save(out('images', 'android-icon-background.png'), await sharp(Buffer.from(iconBackground(1024))).png().toBuffer());
// Themed icons (Android 13+) tint one shape. The ribbons are drawn solid and
// the navy edges become gaps, so the over/under crossings stay visible: render
// ribbons black and edges white on white, then use the darkness as alpha.
async function monochrome(size, scale, dy) {
  const flat = await onCanvas(size, scale, {
    svg: recolour('#FFFFFF', '#000000'),
    background: (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect width="${s}" height="${s}" fill="#fff"/></svg>`,
    dy,
  });
  const alpha = await sharp(flat).removeAlpha().greyscale().negate().toColourspace('b-w').raw().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 3, background: '#000000' } })
    .joinChannel(alpha, { raw: { width: size, height: size, channels: 1 } })
    .png()
    .toBuffer();
}
await save(out('images', 'android-icon-monochrome.png'), await monochrome(1024, ADAPTIVE_SCALE, -0.008));

// Android notification icon (status bar): one white shape on transparency,
// tinted by the system; the same silhouette as the themed icon, larger.
async function white(size, scale) {
  const mask = await monochrome(size, scale, 0);
  const alpha = await sharp(mask).extractChannel(3).raw().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 3, background: '#FFFFFF' } })
    .joinChannel(alpha, { raw: { width: size, height: size, channels: 1 } })
    .png()
    .toBuffer();
}
// The mark's drawing has wide margins: trim them so the knot fills the icon.
// (sharp's trim() ignores alpha here, so find the drawn box from the alpha channel.)
const big = await white(1024, 0.9);
const alphaRaw = await sharp(big).extractChannel(3).raw().toBuffer();
let [x0, y0, x1, y1] = [1024, 1024, 0, 0];
for (let i = 0; i < alphaRaw.length; i++) {
  if (alphaRaw[i] < 16) continue;
  const x = i % 1024, y = Math.floor(i / 1024);
  [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
}
const knot = await sharp(big).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).toBuffer();
await save(
  out('images', 'notification-icon.png'),
  await sharp(knot)
    .resize(84, 84, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 6, bottom: 6, left: 6, right: 6, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer(),
);

// Splash: the mark alone; the background colour comes from app.json. On the
// dark splash the navy edges take the background colour, so the ribbons stay
// separated without a navy line that would disappear.
await save(out('images', 'splash-icon.png'), await onCanvas(1024, 0.9));
await save(out('images', 'splash-icon-dark.png'), await onCanvas(1024, 0.9, { svg: recolour(DARK_BG) }));

// Web favicon.
await save(out('images', 'favicon.png'), await onCanvas(48, 0.92));

// In-app logo, shown 44pt wide: @1x, @2x and @3x for each theme.
for (const [suffix, svg] of [
  ['', markSvg],
  ['-dark', recolour(DARK_BG)],
]) {
  for (const density of [1, 2, 3]) {
    const name = `logo-mark${suffix}${density > 1 ? `@${density}x` : ''}.png`;
    await save(out('images', name), await render(svg, 44 * density));
  }
}

// iOS 26 "Liquid Glass" icon (Icon Composer format, used by ios.icon): the
// mark as an SVG layer over a light background.
await save(out('apexrx.icon', 'Assets', 'logo-mark.svg'), Buffer.from(markSvg));
