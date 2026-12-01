// Builds public/downloads/obscuradp-technical-overview.pdf from template.html
// with Playwright (page.pdf), and records its page count and size in
// src/data/technical-overview.json for the Open source section.
//
// The text is written from the repository's docs (each section names its
// source). The example code is read from ../README.md, and the two terminal
// captures come from src/assets/screens/*.txt, written by `npm run screens`.
//
// Usage (from website/): npm run pdf
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, '..', '..');
const repo = resolve(site, '..');
const outFile = resolve(site, 'public/downloads/obscuradp-technical-overview.pdf');
const metaFile = resolve(site, 'src/data/technical-overview.json');
mkdirSync(dirname(outFile), { recursive: true });

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The README's first example, exactly as published there.
const readme = readFileSync(join(repo, 'README.md'), 'utf8');
const example = readme.split('## A first example')[1]?.match(/```python\n([\s\S]*?)```/)?.[1];
if (!example) throw new Error('could not find the first example in README.md');

// Terminal captures from `npm run screens`, lightly highlighted. One block per
// line, so wrapped lines keep a hanging indent.
const capture = (name) => {
  const text = readFileSync(join(site, 'src/assets/screens', `${name}.txt`), 'utf8').trimEnd();
  return text
    .split('\n')
    .map((line) => {
      if (!line.trim()) return '<span class="ln blank"></span>';
      const lead = line.length - line.trimStart().length;
      const body = line.trimStart();
      const hang = body.startsWith('- ') ? 2 : 4;
      const cls = /^(\$|>>>) /.test(body)
        ? 'cmd'
        : /NOT CONSISTENT/.test(body)
          ? 'alert'
          : body === 'PRIVACY REPORT' || /^[A-Z][^:]*:$/.test(line)
            ? 'head'
            : '';
      return `<span class="ln ${cls}" style="padding-left:${lead + hang}ch;text-indent:-${hang}ch">${esc(body)}</span>`;
    })
    .join('');
};

const fontFile = (pkg, file) => pathToFileURL(join(site, 'node_modules', pkg, 'files', file)).href;
const sans = (w, sub = 'latin', style = 'normal') => fontFile('@fontsource/ibm-plex-sans', `ibm-plex-sans-${sub}-${w}-${style}.woff2`);
const fills = {
  FONT_SANS_400: sans(400),
  FONT_SANS_400_GREEK: sans(400, 'greek'),
  FONT_SANS_600: sans(600),
  FONT_SANS_600_GREEK: sans(600, 'greek'),
  FONT_SANS_400_ITALIC: sans(400, 'latin', 'italic'),
  FONT_SERIF: fontFile('@fontsource-variable/source-serif-4', 'source-serif-4-latin-wght-normal.woff2'),
  FONT_SERIF_GREEK: fontFile('@fontsource-variable/source-serif-4', 'source-serif-4-greek-wght-normal.woff2'),
  FONT_MONO_400: fontFile('@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-400-normal.woff2'),
  FONT_MONO_600: fontFile('@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-600-normal.woff2'),
  GENERATED: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  SUMMARY: capture('privacy-report-summary'),
  VERIFY: capture('privacy-report-verify'),
  EXAMPLE: esc(example.trimEnd()),
};

let html = readFileSync(join(here, 'template.html'), 'utf8');
for (const [k, v] of Object.entries(fills)) html = html.replaceAll(`{{${k}}}`, v);
const left = html.match(/\{\{[A-Z_0-9]+\}\}/);
if (left) throw new Error(`unfilled placeholder ${left[0]}`);

const work = mkdtempSync(join(tmpdir(), 'obscuradp-pdf-'));
const tmp = join(work, 'overview.html');
writeFileSync(tmp, html);

const footer = `<div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#344054;padding:0 18mm;display:flex;justify-content:space-between">
  <span>Obscura DP technical overview</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: outFile,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: footer,
    tagged: true,
    outline: true,
  });
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}

// Page count: Chromium writes one "/Type /Page" object per page.
const pdf = readFileSync(outFile).toString('latin1');
const pages = (pdf.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
const bytes = statSync(outFile).size;
if (!pages) throw new Error('could not count the pages of the PDF');
mkdirSync(dirname(metaFile), { recursive: true });
writeFileSync(metaFile, `${JSON.stringify({ file: '/downloads/obscuradp-technical-overview.pdf', pages, bytes }, null, 2)}\n`);
console.log(`wrote public/downloads/obscuradp-technical-overview.pdf: ${pages} pages, ${(bytes / 1024).toFixed(0)} KB`);
