// Screenshots of the running app (npm run dev) at mobile and desktop sizes, and any console errors.
// Usage:  node tools/app-shots.mjs [outDir] [path ...]
//   e.g.  node tools/app-shots.mjs ../.shots home notices schemes/pmay-g   (page paths without the leading slash)
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const base = process.env.APP_URL ?? 'http://127.0.0.1:5180';
const [outArg, ...only] = process.argv.slice(2);
const out = path.resolve(outArg ?? 'screenshots/app');
mkdirSync(out, { recursive: true });

const all = ['/', '/notices', '/notices/gram-sabha', '/schemes', '/schemes/pmay-g', '/complaint', '/contacts', '/team',
  '/works', '/gallery', '/about', '/polls', '/services', '/more', '/staff/login', '/missing-page'];
// Without a leading slash, so Git Bash doesn't turn "/notices" into a Windows path.
const pages = only.length ? only.map((p) => (p === 'home' ? '/' : `/${p.replace(/^\/+/, '')}`)) : all;

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find((p) => existsSync(p));
if (!executablePath) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');

const sizes = {
  mobile: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
};

const browser = await puppeteer.launch({ executablePath, headless: true });
try {
  for (const [size, viewport] of Object.entries(sizes)) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    let errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    for (const p of pages) {
      errors = [];
      await page.goto(base + p, { waitUntil: 'domcontentloaded' });
      // Firestore keeps a connection open, so wait for the skeletons to go instead of network idle.
      await page.waitForFunction(() => document.querySelector('main') && !document.querySelector('.skel'), { timeout: 15000 }).catch(() => errors.push('timeout: skeletons still showing'));
      await new Promise((r) => setTimeout(r, 1200));
      const name = `${size}-${p === '/' ? 'home' : p.slice(1).replace(/\//g, '_')}.png`;
      await page.screenshot({ path: path.join(out, name), fullPage: true });
      console.log(`${name}${errors.length ? `\n  ${[...new Set(errors)].join('\n  ')}` : ''}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
