// Renders every prototype screen to PNG at mobile and desktop sizes.
// Usage:  node tools/render.mjs            (all screens)
//         node tools/render.mjs index works (only these files, without .html)
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { screens } from './screens.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const proto = path.join(root, 'prototype');
const out = path.join(root, 'screenshots');

const browserPaths = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = browserPaths.find((p) => existsSync(p));
if (!executablePath) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');

const sizes = {
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
};

const only = process.argv.slice(2);
const list = only.length ? screens.filter((s) => only.includes(s.file)) : screens;

const browser = await puppeteer.launch({ executablePath, headless: true });
try {
  for (const [kind, viewport] of Object.entries(sizes)) {
    mkdirSync(path.join(out, kind), { recursive: true });
    const page = await browser.newPage();
    await page.setViewport(viewport);
    for (const s of list) {
      const url = pathToFileURL(path.join(proto, `${s.file}.html`)).href;
      await page.goto(url, { waitUntil: 'networkidle0' });
      await page.evaluate(() => document.fonts.ready);
      // In a full-page capture a fixed bottom bar would float mid-image: pin it to the end.
      await page.addStyleTag({ content: `
        .bottomnav { position: static !important; }
        .site-footer { padding-bottom: 28px !important; }
        .admin-main { padding-bottom: 28px !important; }` });
      const file = path.join(out, kind, `${s.id}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log(`${kind.padEnd(7)} ${s.id}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
