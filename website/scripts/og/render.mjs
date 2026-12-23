// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Renders public/og.png (1200x630) from template.html with Playwright.
// If src/assets/brand/mark.png exists it replaces the drawn stand-in for the mark, so the
// image carries the same mark and typed name as the site's header.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const template = resolve(here, 'template.html');
const mark = resolve(root, 'src/assets/brand/mark.png');
const out = resolve(root, 'public/og.png');

let html = readFileSync(template, 'utf8');
if (existsSync(mark)) {
  const b64 = readFileSync(mark).toString('base64');
  html = html.replace(/<span id="mark">[\s\S]*?<\/span>/, `<span id="mark"><img src="data:image/png;base64,${b64}" alt=""></span>`);
}
const tmp = resolve(here, '.rendered.html');
writeFileSync(tmp, html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(tmp).href);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, type: 'png' });
await browser.close();
console.log(`wrote ${out}`);
