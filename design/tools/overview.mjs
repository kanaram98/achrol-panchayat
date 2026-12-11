// Builds two contact-sheet images (first screen of every page) for the README.
import puppeteer from 'puppeteer-core';
import { existsSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { screens } from './screens.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(root, 'screenshots');
const executablePath = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome'].filter(Boolean).find((p) => existsSync(p));

const sheet = (kind, cols, w, h) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@600;800&display=swap">
<style>body{margin:0;padding:40px;background:#0b3d2c;font-family:'Noto Sans Devanagari',sans-serif;color:#fff}
h1{margin:0 0 4px;font-size:30px}p{margin:0 0 28px;color:#b9d3c4}
.g{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:28px 24px}
figure{margin:0}img{width:${w}px;height:${h}px;object-fit:cover;object-position:top;border-radius:${kind === 'mobile' ? 22 : 10}px;display:block;background:#fff;box-shadow:0 10px 30px rgba(0,0,0,.35)}
figcaption{font-size:15px;font-weight:600;margin-top:10px}figcaption span{color:#e9a23b;margin-right:6px}</style></head><body>
<h1>ई-पंचायत अचरोल — ${kind === 'mobile' ? 'मोबाइल' : 'डेस्कटॉप'} स्क्रीन</h1><p>e-Panchayat Achrol · ${kind} prototype · dummy data</p>
<div class="g">${screens.map((s) => `<figure><img src="${pathToFileURL(path.join(shots, kind, s.id + '.png')).href}">
<figcaption><span>${s.id.slice(0, 2)}</span>${s.name}</figcaption></figure>`).join('')}</div></body></html>`;

const browser = await puppeteer.launch({ executablePath, headless: true });
try {
  for (const [kind, cols, w, h] of [['mobile', 5, 260, 563], ['desktop', 4, 420, 263]]) {
    const page = await browser.newPage();
    await page.setViewport({ width: 80 + cols * w + (cols - 1) * 24, height: 800, deviceScaleFactor: 1 });
    // Local images only load from a file:// page, so write the sheet to disk first.
    const tmp = path.join(shots, `_overview-${kind}.html`);
    writeFileSync(tmp, sheet(kind, cols, w, h));
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle0' });
    rmSync(tmp);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(shots, `overview-${kind}.png`), fullPage: true });
    console.log('overview', kind);
    await page.close();
  }
} finally { await browser.close(); }
