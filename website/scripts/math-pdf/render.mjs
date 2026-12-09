// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Renders public/downloads/obscuradp-math-and-models.pdf from content.html and template.html.
//
// 1. content.html is prepared by ../pdf/paper.mjs, shared with the technical overview: LaTeX
//    between $...$ and $$...$$ is typeset with KaTeX in Node, sections, equations, figures,
//    tables and theorem-like environments are numbered, cross references and citations are
//    resolved, and the figures from scripts/pdf-figures/ are inlined (downloaded ones in
//    grayscale).
// 2. The contents are built from the numbered sections and subsections.
// 3. Page numbers for the contents are measured: for every heading the document is cut off
//    just after it and printed, and the page count of that print is the heading's page.
//    Nothing before a heading changes when the document is cut, and the cut keeps room for
//    what follows the heading, so the count matches the final print.
// 4. The final PDF is printed with Playwright on US Letter, page numbers centred at the bottom
//    (CSS page margin boxes in ../pdf/paper.css).
//
// The script fails on broken math, an em dash, an unresolved reference or citation, colour in
// the page, and any element that is wider than the text block (see checkPage in paper.mjs).
//
// Run: npm run pdf:math   (needs node_modules: npm ci)
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TEXT_WIDTH_PX, checkPage, countPages, katexCssHref, paperCss, pdfOptions, prepare, site } from '../pdf/paper.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(site, 'public/downloads/obscuradp-math-and-models.pdf');
const metaFile = resolve(site, 'src/data/math-and-models.json');

function contentsHtml(entries, pages) {
  const items = entries
    .filter((e) => e.num)
    .map((e) => {
      const page = pages[e.id] ?? '00';
      return `<li class="l${e.level}"><span class="n">${e.num}</span><a href="#${e.id}">${e.title}</a><span class="dots"></span><span class="pg">${page}</span></li>`;
    })
    .join('\n');
  return `<nav class="contents"><h2 class="nonum">Contents</h2><ul>${items}</ul></nav>`;
}

async function main() {
  const template = readFileSync(resolve(here, 'template.html'), 'utf8');
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const content = readFileSync(resolve(here, 'content.html'), 'utf8').replace('{{DATE}}', date);
  if (!content.includes('<!-- CONTENTS -->')) throw new Error('content.html must contain a <!-- CONTENTS --> marker');

  const document = template
    .replace('{{KATEX_CSS}}', katexCssHref())
    .replace('{{PAPER_CSS}}', () => paperCss())
    .replace('{{BODY}}', () => content);
  const { html, headings } = await prepare(document, { equationsBySection: true });
  const entries = headings.filter((h) => h.num);
  const build = (pages) => html.replace('<!-- CONTENTS -->', () => contentsHtml(entries, pages));

  const work = mkdtempSync(join(tmpdir(), 'obscuradp-math-pdf-'));
  const file = join(work, 'document.html');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: TEXT_WIDTH_PX, height: 900 } });
    await page.emulateMedia({ media: 'print' });
    const load = async () => {
      await page.goto(pathToFileURL(file).href);
      await page.evaluate(() => document.fonts.ready);
    };

    // First pass: placeholder page numbers of the same width as the real ones.
    writeFileSync(file, build({}));
    await load();
    const problems = await checkPage(page);
    if (problems.length) throw new Error(`layout or wording problems:\n${problems.join('\n')}`);

    // Measure the page of every heading.
    const pages = {};
    for (const entry of entries) {
      await load();
      await page.evaluate((id) => {
        const heading = document.getElementById(id);
        // Keep the heading with what follows it, as the full document does: reserve the
        // height of the next block if that block may not be split, else about three lines.
        const next = heading.nextElementSibling;
        let reserve = 4.5 * parseFloat(getComputedStyle(heading).fontSize);
        if (next) {
          const style = getComputedStyle(next);
          const whole = style.breakInside === 'avoid' || style.display === 'inline-block';
          reserve = whole ? next.getBoundingClientRect().height : Math.min(next.getBoundingClientRect().height, 4.5 * 14);
        }
        let node = heading;
        while (node && node !== document.body) {
          while (node.nextSibling) node.nextSibling.remove();
          node = node.parentNode;
        }
        const spacer = document.createElement('div');
        spacer.style.height = `${Math.max(1, reserve)}px`;
        heading.after(spacer);
      }, entry.id);
      pages[entry.id] = countPages(await page.pdf(pdfOptions));
    }

    // Final pass with the measured numbers.
    writeFileSync(file, build(pages));
    await load();
    mkdirSync(dirname(out), { recursive: true });
    const pdf = await page.pdf(pdfOptions);
    writeFileSync(out, pdf);
    const total = countPages(pdf);
    const size = statSync(out).size;
    // Page count and size for the Open source section, the research page and the footer.
    writeFileSync(metaFile, `${JSON.stringify({ file: '/downloads/obscuradp-math-and-models.pdf', pages: total, bytes: size }, null, 2)}\n`);
    console.log(`wrote ${out}: ${total} pages, ${(size / 1024).toFixed(0)} kB`);
    for (const e of entries.filter((x) => x.level === 1)) console.log(`  p. ${pages[e.id]}  ${e.num} ${e.title}`);
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
