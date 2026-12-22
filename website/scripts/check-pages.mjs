// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Two rules that keep the pages short and the type calm, checked on the built site.
//
// 1. A page stays short. The words a reader sees on arriving at the page are counted in its
//    <main> and compared with the page's limit in BUDGET below. Not counted: tables, drawings
//    (their labels), code blocks, text that is only there for screen readers, what waits
//    behind a button until it is asked for (a closed tab, a pop-up box), and an element marked
//    `data-not-prose`. That mark is for data set out as text, such as a list of country names
//    or the labels of a diagram built from boxes. It is not for sentences.
// 2. The stylesheet forces nothing into capitals: no `text-transform: uppercase` in src/.
//
// Usage: node scripts/check-pages.mjs            every page in BUDGET
//        node scripts/check-pages.mjs /roadmap   one page (several may be named)
// Run `npm run build` first.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// The most words each page may show. Raise a limit only on purpose: a page that outgrows it
// is usually two pages.
const BUDGET = {
  '/': 800,
  '/how-it-works': 750,
  '/research': 1100,
  '/roadmap': 450,
  '/impact': 800,
  '/about': 450,
  '/code': 500,
  '/credits': 450,
};

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SKIP_TAGS = new Set(['script', 'style', 'svg', 'table', 'pre', 'noscript', 'template', 'select']);
const skips = (tag, attrs) =>
  SKIP_TAGS.has(tag) ||
  /\shidden(\s|=|$)/.test(` ${attrs}`) ||
  /\sdata-not-prose(\s|=|$)/.test(` ${attrs}`) ||
  /\spopover(\s|=|$)/.test(` ${attrs}`) ||
  /class="[^"]*\bvisually-hidden\b/.test(attrs) ||
  /aria-hidden="true"/.test(attrs);

// The visible words of the <main> element of an HTML file.
function words(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*)<\/main>/);
  if (!main) throw new Error('no <main>');
  const src = main[1].replace(/<!--[\s\S]*?-->/g, '');
  const tag = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let text = '';
  let at = 0;
  // Names of the open elements inside a skipped one, outermost first. Empty when text counts.
  const skipped = [];
  for (let m; (m = tag.exec(src)); ) {
    if (!skipped.length) text += src.slice(at, m.index) + ' ';
    at = tag.lastIndex;
    const [, closing, rawName, attrs] = m;
    const name = rawName.toLowerCase();
    if (VOID.has(name) || attrs.endsWith('/')) continue;
    if (closing) {
      if (skipped.length && skipped[skipped.length - 1] === name) skipped.pop();
    } else if (skipped.length || skips(name, attrs)) {
      skipped.push(name);
      // The inside of a script or a style is not markup: jump to its end.
      if (name === 'script' || name === 'style') {
        const end = src.indexOf(`</${name}`, at);
        if (end < 0) break;
        tag.lastIndex = end;
      }
    }
  }
  if (!skipped.length) text += src.slice(at);
  const plain = text.replace(/&[a-z]+;|&#x?[0-9a-f]+;/gi, ' ').replace(/\s+/g, ' ').trim();
  return plain ? plain.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
}

let failed = 0;
const asked = process.argv.slice(2);
const pages = asked.length ? asked : Object.keys(BUDGET);
for (const page of pages) {
  const limit = BUDGET[page];
  if (!limit) {
    failed++;
    console.log(`FAIL  ${page}: no limit set in BUDGET`);
    continue;
  }
  const file = join(root, 'dist', 'client', page === '/' ? 'index.html' : `${page.slice(1)}.html`);
  if (!existsSync(file)) {
    failed++;
    console.log(`FAIL  ${page}: not built (${file})`);
    continue;
  }
  const n = words(readFileSync(file, 'utf8'));
  const ok = n <= limit;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${page}: ${n} words (limit ${limit})`);
}

// No forced capitals anywhere in the source.
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (['.astro', '.css', '.ts'].includes(extname(name))) out.push(p);
  }
  return out;
}
if (!asked.length) {
  const forced = [];
  for (const f of walk(join(root, 'src'))) {
    readFileSync(f, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (/text-transform:\s*uppercase/.test(line)) forced.push(`${f.replace(`${root}/`, '')}:${i + 1}`);
      });
  }
  if (forced.length) failed++;
  console.log(`${forced.length ? 'FAIL' : 'PASS'}  no text is forced into capitals${forced.length ? `: ${forced.join(', ')}` : ''}`);
}

if (failed) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
