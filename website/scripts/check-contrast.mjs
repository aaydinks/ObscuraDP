// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// WCAG AA contrast check for every text/background pair the site uses.
// Colors are read from the stylesheets, so this cannot drift from what the pages show:
// the page palette from tokens.css, and from base.css the dark stretch
// (`.tone-dark`, names prefixed "dark.") and the backgrounds of the two pale bands
// (`.tone-sky` and `.tone-mint`, prefixed "sky." and "mint.").
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
// The declarations of the first rule whose selector list starts with `selector`.
const block = (css, selector) => {
  const start = css.search(new RegExp(`^${selector.replace(/[.:]/g, '\\$&')}[ ,]`, 'm'));
  if (start < 0) throw new Error(`no ${selector} block`);
  return css.slice(start, css.indexOf('}', start));
};
const hexes = (text, prefix = '') => {
  const out = {};
  for (const m of text.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) out[prefix + m[1]] ??= m[2];
  return out;
};

const base = read('../src/styles/base.css');
// tokens.css holds one palette, so every color in the file is the page's.
const page = hexes(read('../src/styles/tokens.css'));
const tokens = {
  ...page,
  ...hexes(block(base, '.tone-dark'), 'dark.'),
  // A pale band changes the backgrounds and the rules; every other color is the page's.
  ...Object.fromEntries(Object.entries(page).map(([k, v]) => [`sky.${k}`, v])),
  ...hexes(block(base, '.tone-sky'), 'sky.'),
  ...Object.fromEntries(Object.entries(page).map(([k, v]) => [`mint.${k}`, v])),
  ...hexes(block(base, '.tone-mint'), 'mint.'),
  white: '#ffffff',
};

const lum = (hex) => {
  const c = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

// [foreground, background, minimum, description]
const pairs = [];
const add = (fg, bg, min, what) => pairs.push([fg, bg, min, what]);
const surfaces = ['bg', 'surface', 'paper', 'paper-raised'];

// The white page, the two pale bands and the dark stretch, each with its four surfaces.
for (const [prefix, name] of [
  ['', 'the white page'],
  ['sky.', 'the blue band'],
  ['mint.', 'the green band'],
  ['dark.', 'the dark stretch'],
]) {
  const t = (k) => prefix + k;
  for (const s of surfaces) {
    const on = `${s} of ${name}`;
    add(t('ink'), t(s), 4.5, `headings on ${on}`);
    add(t('text'), t(s), 4.5, `body on ${on}`);
    add(t('muted'), t(s), 4.5, `captions and labels on ${on}`);
    add(t('dim'), t(s), 4.5, `faint labels on ${on}`);
    add(t('brand'), t(s), 4.5, `accent text, links and numbers on ${on}`);
    add(t('brand-deep'), t(s), 4.5, `accent hover text on ${on}`);
    add(t('green'), t(s), 4.5, `green text on ${on}`);
    add(t('error'), t(s), 4.5, `form errors on ${on}`);
    add(t('line-strong'), t(s), 3, `control borders on ${on} (non-text)`);
    add(t('chart-gray'), t(s), 3, `gray chart marks on ${on} (non-text)`);
    add(t('brand-soft'), t(s), 3, `second chart series on ${on} (non-text)`);
    add(t('green-soft'), t(s), 3, `green marks on ${on} (non-text)`);
    add(t('status-done'), t(s), 4.5, `Done mark and text on ${on}`);
    add(t('status-progress'), t(s), 4.5, `In progress mark and text on ${on}`);
    add(t('status-planned'), t(s), 4.5, `Planned mark and text on ${on}`);
  }
}

for (const [prefix, where] of [
  ['', 'on the page'],
  ['mint.', 'in the green band'],
  ['dark.', 'in the dark stretch'],
]) {
  const t = (k) => prefix + k;
  add(t('brand'), t('bg'), 3, `focus ring ${where} (non-text)`);
  add(t('ink'), t('brand-tint'), 4.5, `text on the accent tint ${where}`);
  add(t('brand'), t('brand-tint'), 4.5, `accent text on its tint ${where}`);
  add(t('green'), t('green-tint'), 4.5, `green text on its tint ${where}`);
  // Colored blocks: the main button, the moving band, the colored plates.
  add(t('on-brand'), t('brand'), 4.5, `text on the accent ${where}`);
  add(t('on-brand'), t('brand-deep'), 4.5, `text on the accent, hover ${where}`);
  add(t('on-green'), t('green'), 4.5, `text on the green plate ${where}`);
  add(t('on-green'), t('green-deep'), 4.5, `text on the green plate, hover ${where}`);
  // Status pills: colored text on its own tint.
  add(t('status-done'), t('status-done-tint'), 4.5, `Done pill ${where}`);
  add(t('status-progress'), t('status-progress-tint'), 4.5, `In progress pill ${where}`);
  add(t('status-planned'), t('status-planned-tint'), 4.5, `Planned pill ${where}`);
}

// Global Goals chips: white numbers on each official color.
for (const n of [3, 4, 9, 16, 17]) add('white', `sdg-${n}`, 4.5, `white on goal ${n}`);

let failed = 0;
for (const [fg, bg, min, what] of pairs) {
  if (!tokens[fg] || !tokens[bg]) {
    failed++;
    console.log(`FAIL  missing color: ${!tokens[fg] ? fg : bg}  (${what})`);
    continue;
  }
  const r = ratio(tokens[fg], tokens[bg]);
  const ok = r >= min;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2)}:1  ${fg} on ${bg}  (${what}, min ${min})`);
}
console.log(`${pairs.length} pairs checked`);
if (failed) {
  console.error(`${failed} pair(s) below the minimum`);
  process.exit(1);
}
