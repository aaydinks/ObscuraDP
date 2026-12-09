// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Builds public/downloads/obscuradp-technical-overview.pdf from template.html with Playwright
// (page.pdf), and records its page count and size in src/data/technical-overview.json for the
// Open source section.
//
// The text is written from the repository's docs (each statement names its source). The example
// code is read from ../README.md, and the two listings of terminal output come from
// src/assets/screens/*.txt, written by `npm run screens`. The figures are a downloaded,
// openly licensed diagram (scripts/pdf-figures/web/, see SOURCES.md there) and plots of the
// repository's stored results (scripts/pdf-figures/plots.py). Shared steps are in paper.mjs.
//
// Usage (from website/): npm run pdf
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TEXT_WIDTH_PX, checkPage, countPages, esc, katexCssHref, listing, paperCss, pdfOptions, prepare, repo, site } from './paper.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const outFile = resolve(site, 'public/downloads/obscuradp-technical-overview.pdf');
const metaFile = resolve(site, 'src/data/technical-overview.json');
mkdirSync(dirname(outFile), { recursive: true });

// The README's first example, exactly as published there.
const readme = readFileSync(join(repo, 'README.md'), 'utf8');
const example = readme.split('## A first example')[1]?.match(/```python\n([\s\S]*?)```/)?.[1];
if (!example) throw new Error('could not find the first example in README.md');

const capture = (name) => listing(readFileSync(join(site, 'src/assets/screens', `${name}.txt`), 'utf8'));

const fills = {
  KATEX_CSS: katexCssHref(),
  PAPER_CSS: paperCss(),
  DATE: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  SUMMARY: capture('privacy-report-summary'),
  VERIFY: capture('privacy-report-verify'),
  EXAMPLE: esc(example.trimEnd()),
};

let source = readFileSync(join(here, 'template.html'), 'utf8');
for (const [k, v] of Object.entries(fills)) source = source.replaceAll(`{{${k}}}`, v);
const left = source.match(/\{\{[A-Z_0-9]+\}\}/);
if (left) throw new Error(`unfilled placeholder ${left[0]}`);
const { html } = await prepare(source);

const work = mkdtempSync(join(tmpdir(), 'obscuradp-pdf-'));
const tmp = join(work, 'overview.html');
writeFileSync(tmp, html);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: TEXT_WIDTH_PX, height: 900 } });
  await page.emulateMedia({ media: 'print' });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const problems = await checkPage(page);
  if (problems.length) throw new Error(`layout or wording problems:\n${problems.join('\n')}`);
  writeFileSync(outFile, await page.pdf(pdfOptions));
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}

const pages = countPages(readFileSync(outFile));
const bytes = statSync(outFile).size;
if (!pages) throw new Error('could not count the pages of the PDF');
mkdirSync(dirname(metaFile), { recursive: true });
writeFileSync(metaFile, `${JSON.stringify({ file: '/downloads/obscuradp-technical-overview.pdf', pages, bytes }, null, 2)}\n`);
console.log(`wrote public/downloads/obscuradp-technical-overview.pdf: ${pages} pages, ${(bytes / 1024).toFixed(0)} KB`);
