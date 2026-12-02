// Renders public/downloads/obscuradp-math-and-models.pdf from content.html and template.html.
//
// 1. LaTeX between $...$ (inline) and $$...$$ (display) in content.html is typeset with KaTeX
//    here in Node, so the page needs no script to show its math.
// 2. The contents page is built from the h1 and h2 headings of the chapters.
// 3. Page numbers for the contents are measured: for every heading the document is cut off
//    just after it and printed, and the page count of that print is the heading's page.
//    Nothing before a heading changes when the document is cut, and the cut keeps room for
//    what follows the heading, so the count matches the final print.
// 4. The final PDF is printed with Playwright: A4, with a footer and page numbers from the
//    CSS page margin boxes of template.html (none on the title page).
//
// The script fails on broken math, on an em dash anywhere in the text, and on any element
// that is wider than the page.
//
// Run: npm run pdf:math   (needs node_modules: npm ci)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, rmSync, mkdtempSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import katex from 'katex';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const modules = resolve(root, 'node_modules');
const out = resolve(root, 'public/downloads/obscuradp-math-and-models.pdf');

// ---------------------------------------------------------------- math

function typeset(source) {
  const render = (tex, displayMode) => {
    try {
      return katex.renderToString(tex, {
        displayMode,
        throwOnError: true,
        output: 'html',
        strict: 'error',
        trust: false,
      });
    } catch (error) {
      throw new Error(`KaTeX could not typeset: ${tex.trim().slice(0, 120)}\n${error.message}`);
    }
  };
  // Display math first, so its delimiters are not read as two inline ones.
  let html = source.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => `<div class="eq">${render(tex, true)}</div>`);
  html = html.replace(/\$([^$]+?)\$/g, (_, tex) => render(tex, false));
  return html;
}

// ---------------------------------------------------------------- contents

function headings(body) {
  const found = [];
  const re = /<h([12]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g;
  let m;
  while ((m = re.exec(body))) {
    const inner = m[3];
    const num = (inner.match(/<span class="num">([\s\S]*?)<\/span>/) || [])[1] || '';
    const title = inner.replace(/<span class="num">[\s\S]*?<\/span>/, '').trim();
    found.push({ level: Number(m[1]), id: m[2], num, title });
  }
  return found;
}

function tocHtml(entries, pages) {
  const items = entries
    .map((e) => {
      const page = pages[e.id] ?? '00';
      return `<li class="t${e.level}"><span class="n">${e.num}</span><a href="#${e.id}">${e.title}</a><span class="dots"></span><span class="pg">${page}</span></li>`;
    })
    .join('\n');
  return `<section class="toc-page chapter" id="contents"><h1>Contents</h1><ul class="toc">${items}</ul></section>`;
}

const readingGuide = `
<div class="box plain reading"><span class="label">How to read this document</span>
<p>Each section defines its terms before it uses them. A grey line marked <em>Source</em> under a
formula names the files of the repository where it can be checked; paths are relative to the
repository root. Where the repository argues a step without a proof that its tests can run,
an amber box says so. Numbers in the results chapter are copied from the measurement memos
in <code>docs/</code> with the conditions under which they were measured.</p></div>`;

// ---------------------------------------------------------------- page

function countPages(buffer) {
  const text = buffer.toString('latin1');
  const pages = text.match(/\/Type\s*\/Page(?![a-zA-Z])/g);
  return pages ? pages.length : 0;
}

const pdfOptions = {
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
  outline: true,
  tagged: true,
};

async function main() {
  const template = readFileSync(resolve(here, 'template.html'), 'utf8');
  const content = readFileSync(resolve(here, 'content.html'), 'utf8');

  const [titlePart, bodyPart] = content.split('<!-- BODY -->');
  if (!bodyPart) throw new Error('content.html must contain a <!-- BODY --> marker after the title page');
  const title = typeset(titlePart);
  const body = typeset(bodyPart);
  const entries = headings(body);

  const build = (pages) =>
    template
      .replace('{{KATEX_CSS}}', pathToFileURL(join(modules, 'katex/dist/katex.min.css')).href)
      .replaceAll('{{FONTS}}', pathToFileURL(modules).href)
      .replace('{{TITLE}}', title)
      .replace('{{TOC}}', tocHtml(entries, pages))
      .replace('{{BODY}}', body.replace('<!-- READING GUIDE -->', readingGuide));

  const work = mkdtempSync(join(tmpdir(), 'obscuradp-math-pdf-'));
  const file = join(work, 'document.html');
  const browser = await chromium.launch();
  try {
    // A4 is 210 mm wide; 20 mm margins leave 170 mm, which is 642.5 CSS pixels.
    const page = await browser.newPage({ viewport: { width: 643, height: 900 } });
    await page.emulateMedia({ media: 'print' });
    const load = async () => {
      await page.goto(pathToFileURL(file).href);
      await page.evaluate(() => document.fonts.ready);
    };

    // First pass: placeholder page numbers of the same width as the real ones.
    writeFileSync(file, build({}));
    await load();

    const problems = await page.evaluate(() => {
      const found = [];
      const text = document.body.innerText;
      if (text.includes(String.fromCharCode(0x2014))) found.push('the text contains an em dash');
      const limit = document.body.getBoundingClientRect().right + 0.5;
      for (const el of document.querySelectorAll('.katex-display, table, figure, pre, .eq, p, li')) {
        const box = el.getBoundingClientRect();
        // A few pixels of scroll width are KaTeX struts at the end of a justified line.
        const over = Math.max(box.right - limit, el.scrollWidth - el.clientWidth);
        if (over > 4) found.push(`${Math.round(over)} px too wide: ${el.textContent.trim().slice(0, 70)}`);
      }
      return found;
    });
    if (problems.length) throw new Error('layout problems:\n' + problems.join('\n'));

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
    writeFileSync(
      fileURLToPath(new URL('../../src/data/math-and-models.json', import.meta.url)),
      `${JSON.stringify({ file: '/downloads/obscuradp-math-and-models.pdf', pages: total, bytes: size }, null, 2)}\n`,
    );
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
