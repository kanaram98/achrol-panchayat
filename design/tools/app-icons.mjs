// Generates the PWA icons for app/public from one SVG design (the "अ" logo).
// Usage:  node tools/app-icons.mjs
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'app', 'public');
mkdirSync(path.join(out, 'icons'), { recursive: true });

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find((p) => existsSync(p));
if (!executablePath) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');

const font = "'Noto Sans Devanagari','Nirmala UI','Mangal','Kohinoor Devanagari',sans-serif";

/**
 * @param {object} o
 * @param {number} o.radius  corner radius as a share of the size (0 = square, full bleed)
 * @param {number} o.glyph   glyph size as a share of the size (smaller for maskable safe zone)
 */
function svg({ radius, glyph }) {
  const r = Math.round(512 * radius);
  const fs = Math.round(512 * glyph);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#177a50"/><stop offset="1" stop-color="#0b3d2c"/>
  </linearGradient></defs>
  <rect width="512" height="512" rx="${r}" fill="url(#g)"/>
  <rect x="${256 - fs * 0.42}" y="${256 + fs * 0.5}" width="${fs * 0.84}" height="${Math.max(10, fs * 0.06)}" rx="${fs * 0.03}" fill="#e9a23b"/>
  <text x="256" y="${256 + fs * 0.08}" text-anchor="middle" dominant-baseline="middle" font-family="${font}" font-weight="800" font-size="${fs}" fill="#fff">अ</text>
</svg>`;
}

const favicon = svg({ radius: 0.22, glyph: 0.62 });
writeFileSync(path.join(out, 'favicon.svg'), favicon);

const targets = [
  { file: 'icons/icon-192.png', size: 192, design: { radius: 0.22, glyph: 0.62 } },
  { file: 'icons/icon-512.png', size: 512, design: { radius: 0.22, glyph: 0.62 } },
  // Maskable: full bleed, glyph inside the 80% safe zone.
  { file: 'icons/icon-maskable-512.png', size: 512, design: { radius: 0, glyph: 0.48 } },
  // iOS adds its own rounded corners and dislikes transparency.
  { file: 'icons/apple-touch-icon.png', size: 180, design: { radius: 0, glyph: 0.58 } },
];

const browser = await puppeteer.launch({ executablePath, headless: true });
try {
  const page = await browser.newPage();
  for (const t of targets) {
    await page.setViewport({ width: t.size, height: t.size, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">
      <div style="width:${t.size}px;height:${t.size}px">${svg(t.design).replace('<svg ', `<svg width="${t.size}" height="${t.size}" `)}</div></body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, t.file), omitBackground: true, clip: { x: 0, y: 0, width: t.size, height: t.size } });
    console.log('wrote', t.file);
  }
} finally {
  await browser.close();
}
