// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Shared build steps of the two PDFs (technical overview and mathematics report).
//
// A source document is plain HTML with a few conventions, resolved here in Node so the
// printed page needs no script:
//
//   $...$ and $$...$$            LaTeX, typeset with KaTeX. Every display is numbered unless
//                                it contains \notag; \label{eq-x} names it for references.
//   <h2 id="sec-x">, <h3 id=..>  numbered sections (1, 1.1); class="nonum" leaves one unnumbered.
//   <figure id="fig-x">          "Figure n." is put in front of its <figcaption> (below the figure).
//   <figure class="listing">     "Listing n." likewise.
//   <div class="table" id="tab-x"><p class="caption">   "Table n." (captions above tables).
//   <div class="env plain|definition|remark" data-kind="Proposition" data-title="...">
//                                numbered within its section: "Proposition 3.2 (title)."
//   <div class="proof">          "Proof." in front (data-sketch: "Proof sketch."); written as
//                                <div class="proof"><p>...</p></div><!--/proof-->, and the box
//                                goes at the end of its last paragraph.
//   <a href="#id"></a>           an empty link to any of the above is filled with its number.
//   <cite>key1, key2</cite>      numbered citations [1, 2] in order of first use; the list
//                                <ol class="refs"> of <li id="ref-key"> is put in that order.
//   <img src="plot:name.svg">    a plot from scripts/pdf-figures/, inlined.
//   <img src="web:name.png">     a downloaded figure from scripts/pdf-figures/web/, converted
//                                to grayscale and inlined.
//
// The build fails on a reference that does not resolve, an uncited reference, an em dash, an
// exclamation mark, words the project's writing rules exclude, colour in the page's CSS, and
// any element wider than the text block.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import katex from 'katex';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
export const site = resolve(here, '..', '..');
export const repo = resolve(site, '..');
export const figures = resolve(site, 'scripts', 'pdf-figures');
const modules = resolve(site, 'node_modules');

// US Letter with 1 inch margins: 6.5 in of text, 624 CSS pixels.
export const TEXT_WIDTH_PX = 629; // 6.5 in of text plus the 0.05 in of overhang room in paper.css
export const pdfOptions = { format: 'Letter', printBackground: true, preferCSSPageSize: true, outline: true, tagged: true };

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function paperCss() {
  const font = (file) => pathToFileURL(join(modules, 'katex', 'dist', 'fonts', file)).href;
  const face = (family, file, style = 'normal', weight = 400) =>
    `@font-face { font-family: '${family}'; font-style: ${style}; font-weight: ${weight}; src: url('${font(file)}') format('woff2'); }`;
  return [
    face('CM Serif', 'KaTeX_Main-Regular.woff2'),
    face('CM Serif', 'KaTeX_Main-Italic.woff2', 'italic'),
    face('CM Serif', 'KaTeX_Main-Bold.woff2', 'normal', 700),
    face('CM Serif', 'KaTeX_Main-BoldItalic.woff2', 'italic', 700),
    face('CM Mono', 'KaTeX_Typewriter-Regular.woff2'),
    readFileSync(join(here, 'paper.css'), 'utf8'),
  ].join('\n');
}

export const katexCssHref = () => pathToFileURL(join(modules, 'katex', 'dist', 'katex.min.css')).href;

// ---------------------------------------------------------------- math

function tex(source, displayMode) {
  try {
    return katex.renderToString(source, { displayMode, throwOnError: true, output: 'html', strict: 'error', trust: false });
  } catch (error) {
    throw new Error(`KaTeX could not typeset: ${source.trim().slice(0, 120)}\n${error.message}`);
  }
}

// KaTeX_Main has no accented letters, so the few names that need one get a TeX accent.
const ACCENTS = { é: "\\'e", è: '\\`e', ü: '\\"u', ö: '\\"o', á: "\\'a", í: "\\'i", ó: "\\'o", ã: '\\~a' };

// ---------------------------------------------------------------- images

async function inlineImages(html) {
  const found = [...html.matchAll(/src="(plot|web):([^"]+)"/g)];
  for (const [whole, kind, name] of found) {
    let uri;
    if (kind === 'plot') {
      uri = `data:image/svg+xml;base64,${readFileSync(join(figures, name)).toString('base64')}`;
    } else {
      // Flatten any transparency onto white, then keep one gray channel.
      const png = await sharp(join(figures, 'web', name)).flatten({ background: '#ffffff' }).grayscale().png().toBuffer();
      uri = `data:image/png;base64,${png.toString('base64')}`;
    }
    html = html.replace(whole, `src="${uri}"`);
  }
  return html;
}

// ---------------------------------------------------------------- numbering

const attr = (attrs, name) => (attrs.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];

export async function prepare(document, { equationsBySection = false } = {}) {
  // Only the body is processed; the head (styles, title) is kept as written.
  const open = document.indexOf('<body>');
  const close = document.lastIndexOf('</body>');
  const head = open >= 0 ? document.slice(0, open + 6) : '';
  const tail = open >= 0 ? document.slice(close) : '';
  const source = open >= 0 ? document.slice(open + 6, close) : document;

  // 1. Keep code and listings out of the math and accent passes.
  const kept = [];
  let html = source.replace(/<(pre|code)\b[\s\S]*?<\/\1>/g, (block) => {
    kept.push(block);
    return `\u0000${kept.length - 1}\u0000`;
  });
  // Text between tags only, so attributes keep their plain letters. Straight double quotes
  // become typographic ones (Computer Modern draws " as a closing quote).
  html = html.replace(/(^|>)([^<]*)/g, (_, open, text) =>
    open +
    text
      .replace(/(^|[\s(\[])"/g, '$1\u201c')
      .replace(/"/g, '\u201d')
      .replace(/https?:\/\/[^\s<\u201c\u201d]*[^\s<\u201c\u201d.,;:)]/g, (url) => `<span class="url">${url}</span>`)
      .replace(/[éèüöáíóã]/g, (c) => `$\\text{${ACCENTS[c]}}$`),
  );

  // 2. One pass in document order: sections, displays, figures, tables, environments, proofs.
  const labels = {}; // id -> text used by references
  const headings = [];
  let h2 = 0;
  let h3 = 0;
  let eqInSection = 0;
  let eqTotal = 0;
  let envInSection = 0;
  let figureCount = 0;
  let listingCount = 0;
  let tableCount = 0;
  const label = (id, text) => {
    if (!id) return;
    if (labels[id]) throw new Error(`duplicate id ${id}`);
    labels[id] = text;
  };
  const token =
    /<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>|\$\$([\s\S]+?)\$\$|<figure((?:\s[^>]*)?)>([\s\S]*?)<\/figure>|<div class="table([^"]*)"((?:\s[^>]*)?)>\s*<p class="caption">|<div class="env ([a-z]+)"((?:\s[^>]*)?)>\s*<p>|<div class="proof"((?:\s[^>]*)?)>\s*<p>/g;
  html = html.replace(token, (whole, hl, hattrs, htext, eq, fattrs, fbody, tclass, tattrs, ekind, eattrs, pattrs) => {
    if (hl) {
      const id = attr(hattrs, 'id');
      if (/class="[^"]*nonum/.test(hattrs)) {
        headings.push({ level: Number(hl) - 1, id, num: '', title: htext.trim() });
        return whole;
      }
      let num;
      if (hl === '2') {
        h2 += 1;
        h3 = 0;
        eqInSection = 0;
        envInSection = 0;
        num = `${h2}`;
      } else {
        h3 += 1;
        num = `${h2}.${h3}`;
      }
      label(id, num);
      headings.push({ level: Number(hl) - 1, id, num, title: htext.trim() });
      return `<h${hl}${hattrs}><span class="secnum">${num}</span>${htext}</h${hl}>`;
    }
    if (eq !== undefined) {
      let body = eq;
      const name = (body.match(/\\label\{([^}]+)\}/) || [])[1];
      body = body.replace(/\\label\{[^}]+\}/, '');
      if (/\\notag/.test(body)) return `<div class="eq">${tex(body.replace(/\\notag/g, ''), true)}</div>`;
      eqTotal += 1;
      eqInSection += 1;
      const n = equationsBySection ? `${h2}.${eqInSection}` : `${eqTotal}`;
      label(name, `(${n})`);
      return `<div class="eq"${name ? ` id="${name}"` : ''}>${tex(`${body}\\tag{${n}}`, true)}</div>`;
    }
    if (fattrs !== undefined) {
      const id = attr(fattrs, 'id');
      const listing = /class="[^"]*listing/.test(fattrs);
      const n = listing ? (listingCount += 1) : (figureCount += 1);
      const word = listing ? 'Listing' : 'Figure';
      label(id, `${n}`);
      if (!/<figcaption>/.test(fbody)) throw new Error(`${word} ${n} has no caption`);
      return `<figure${fattrs}>${fbody.replace('<figcaption>', `<figcaption><span class="caption-label">${word} ${n}.</span> `)}</figure>`;
    }
    if (tattrs !== undefined) {
      tableCount += 1;
      label(attr(tattrs, 'id'), `${tableCount}`);
      return `<div class="table${tclass}"${tattrs}><p class="caption"><span class="caption-label">Table ${tableCount}.</span> `;
    }
    if (ekind) {
      envInSection += 1;
      const n = `${h2}.${envInSection}`;
      const kind = attr(eattrs, 'data-kind');
      const title = attr(eattrs, 'data-title')?.replace(/[éèüöáíóã]/g, (c) => `$\\text{${ACCENTS[c]}}$`);
      if (!kind) throw new Error('an environment needs data-kind');
      label(attr(eattrs, 'id'), n);
      const head = `<span class="env-label">${kind} ${n}</span>${title ? ` <span class="env-title">(${title})</span>` : ''}<span class="env-label">.</span> `;
      // The kind and title are now in the text; drop them so no math is typeset inside an attribute.
      const rest = eattrs.replace(/\sdata-(kind|title)="[^"]*"/g, '');
      return `<div class="env ${ekind}"${rest}><p>${head}`;
    }
    if (pattrs !== undefined) {
      const name = /data-sketch/.test(pattrs) ? 'Proof sketch.' : 'Proof.';
      return `<div class="proof"${pattrs}><p><span class="proof-label">${name}</span> `;
    }
    return whole;
  });

  // A proof ends with "</p></div><!--/proof-->"; the box goes at the end of its last paragraph.
  const proofs = (html.match(/<div class="proof"/g) || []).length;
  let ends = 0;
  html = html.replace(/<\/p>(\s*<\/div>\s*<!--\/proof-->)/g, (_, rest) => {
    ends += 1;
    return `<span class="qed"></span></p>${rest}`;
  });
  if (ends !== proofs) throw new Error(`${proofs} proofs but ${ends} ends marked <!--/proof--> after a paragraph`);

  // 3. Inline math.
  html = html.replace(/\$([^$]+?)\$/g, (_, t) => tex(t, false));

  // 4. Cross references.
  html = html.replace(/<a href="#([^"]+)"><\/a>/g, (_, id) => {
    if (!(id in labels)) throw new Error(`reference to unknown id #${id}`);
    return `<a href="#${id}">${labels[id]}</a>`;
  });

  // 5. Citations, numbered in order of first use, and the reference list in that order.
  const order = [];
  html = html.replace(/<cite>([\s\S]*?)<\/cite>/g, (_, keys) => {
    const nums = keys
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
      .map((k) => {
        if (!order.includes(k)) order.push(k);
        return { k, n: order.indexOf(k) + 1 };
      })
      .sort((a, b) => a.n - b.n);
    return `[${nums.map(({ k, n }) => `<a href="#ref-${k}">${n}</a>`).join(', ')}]`;
  });
  html = html.replace(/<ol class="refs">([\s\S]*?)<\/ol>/, (_, items) => {
    const entries = {};
    // Extra attributes after the id (such as data-copy-exempt on a cited title) are allowed and dropped.
    for (const m of items.matchAll(/<li id="ref-([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)) entries[m[1]] = m[2].trim();
    const uncited = Object.keys(entries).filter((k) => !order.includes(k));
    if (uncited.length) throw new Error(`references never cited: ${uncited.join(', ')}`);
    const missing = order.filter((k) => !(k in entries));
    if (missing.length) throw new Error(`citations without a reference: ${missing.join(', ')}`);
    const list = order
      .map((k, i) => `<li id="ref-${k}"><span class="refnum">[${i + 1}]</span><span>${entries[k]}</span></li>`)
      .join('\n');
    return `<ol class="refs">${list}</ol>`;
  });
  if (order.length && !/<ol class="refs">/.test(html)) throw new Error('citations but no reference list');

  // 6. Code back in, with break points after punctuation in inline code (as the url package
  // of LaTeX allows), and in <span class="url">; then the images inlined.
  const breaks = (text) => text.replace(/([(,/._])(?=[^\s<)])/g, '$1<wbr>');
  html = html.replace(/\u0000(\d+)\u0000/g, (_, i) => {
    const block = kept[Number(i)];
    return block.startsWith('<code') ? block.replace(/^(<code[^>]*>)([\s\S]*)(<\/code>)$/, (__, a, b, c) => a + breaks(b) + c) : block;
  });
  html = html.replace(/(<span class="url">)([^<]*)(<\/span>)/g, (_, a, b, c) => a + breaks(b) + c);
  html = await inlineImages(html);
  // Heading titles as finally typeset (code and math restored), for a contents list.
  for (const h of headings) {
    if (!h.id) continue;
    const m = html.match(new RegExp(`<h[23][^>]*id="${h.id}"[^>]*>([\\s\\S]*?)<\\/h[23]>`));
    if (m) h.title = m[1].replace(/<span class="secnum">[\s\S]*?<\/span>/, '').trim();
  }
  return { html: head + html + tail, headings, labels };
}

// ---------------------------------------------------------------- checks

// Stock phrases a careful preprint avoids. Kept in a JSON file so the site's copy lint,
// which bans several of the same words, does not flag the list itself.
const EXCLUDED = JSON.parse(readFileSync(join(here, 'excluded-phrases.json'), 'utf8'));

export async function checkPage(page) {
  return page.evaluate((excluded) => {
    const found = [];
    const body = document.body.cloneNode(true);
    body.querySelectorAll('ol.refs, pre, code').forEach((el) => el.remove());
    const text = body.innerText;
    if (document.body.innerText.includes(String.fromCharCode(0x2014))) found.push('the text contains an em dash');
    if (/!(?!=)/.test(text)) found.push('the text contains an exclamation mark');
    for (const word of excluded) {
      const re = new RegExp(`\\b${word.replace(/[-']/g, (c) => `\\${c}`)}`, 'i');
      if (re.test(text)) found.push(`excluded word: ${word}`);
    }
    // Colour: every computed colour, border and background must be gray.
    const gray = (value) => {
      for (const m of value.matchAll(/rgba?\(([^)]+)\)/g)) {
        const [r, g, b, a] = m[1].split(',').map((s) => parseFloat(s));
        if (a === 0) continue;
        if (Math.max(r, g, b) - Math.min(r, g, b) > 2) return false;
      }
      return true;
    };
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      for (const prop of ['color', 'backgroundColor', 'borderTopColor', 'borderBottomColor', 'borderLeftColor', 'borderRightColor']) {
        if (!gray(s[prop])) {
          found.push(`coloured ${prop} on <${el.tagName.toLowerCase()}>: ${s[prop]}`);
          break;
        }
      }
    }
    const limit = document.body.getBoundingClientRect().right - parseFloat(getComputedStyle(document.body).paddingRight) + 0.5;
    for (const el of document.querySelectorAll('.katex-display, table, figure, pre, .eq, p, li, img, h2, h3')) {
      const box = el.getBoundingClientRect();
      // A few pixels of scroll width are KaTeX struts at the end of a justified line.
      const over = Math.max(box.right - limit, el.scrollWidth - el.clientWidth);
      if (over > 3) found.push(`${Math.round(over)} px too wide: ${el.textContent.trim().slice(0, 70)}`);
    }
    return found;
  }, EXCLUDED);
}

// Chromium writes one "/Type /Page" object per page.
export function countPages(buffer) {
  const pages = buffer.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g);
  return pages ? pages.length : 0;
}

// Terminal output as a plain listing: one block per line, so wrapped lines keep a hanging indent.
export function listing(text) {
  return text
    .trimEnd()
    .split('\n')
    .map((line) => {
      if (!line.trim()) return '<span class="ln blank"></span>';
      const lead = line.length - line.trimStart().length;
      const body = line.trimStart();
      const hang = body.startsWith('- ') ? 2 : 4;
      return `<span class="ln" style="padding-left:${lead + hang}ch;text-indent:-${hang}ch">${esc(body)}</span>`;
    })
    .join('');
}
