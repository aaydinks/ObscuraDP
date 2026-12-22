// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// WCAG AA contrast check for every text/background pair the site uses.
// Colors are read from tokens.css, which holds the one palette of the site, so this cannot
// drift from what the pages show.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const hexes = (text) => {
  const out = {};
  for (const m of text.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) out[m[1]] ??= m[2];
  return out;
};

const tokens = { ...hexes(read('../src/styles/tokens.css')), white: '#ffffff' };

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

// The page, with its four surfaces.
for (const s of surfaces) {
  const on = `the ${s} surface`;
  add('ink', s, 4.5, `headings on ${on}`);
  add('text', s, 4.5, `body on ${on}`);
  add('muted', s, 4.5, `captions and labels on ${on}`);
  add('dim', s, 4.5, `faint labels on ${on}`);
  add('brand', s, 4.5, `accent text, links and numbers on ${on}`);
  add('brand-deep', s, 4.5, `accent hover text on ${on}`);
  add('error', s, 4.5, `form errors on ${on}`);
  add('line-strong', s, 3, `control borders on ${on} (non-text)`);
  add('chart-gray', s, 3, `gray chart marks on ${on} (non-text)`);
  add('brand-soft', s, 3, `second chart series on ${on} (non-text)`);
  add('status-done', s, 4.5, `Done mark and text on ${on}`);
  add('status-progress', s, 4.5, `In progress mark and text on ${on}`);
  add('status-planned', s, 4.5, `Planned mark and text on ${on}`);
}

add('brand', 'bg', 3, 'focus ring (non-text)');
add('ink', 'brand-tint', 4.5, 'text on the accent tint');
add('brand', 'brand-tint', 4.5, 'accent text on its tint');
// Colored blocks: the main button, the moving band, the colored plate.
add('on-brand', 'brand', 4.5, 'text on the accent');
add('on-brand', 'brand-deep', 4.5, 'text on the accent, hover');
// Status pills: the status color on its own tint.
add('status-done', 'status-done-tint', 4.5, 'Done pill');
add('status-progress', 'status-progress-tint', 4.5, 'In progress pill');
add('status-planned', 'status-planned-tint', 4.5, 'Planned pill');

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
