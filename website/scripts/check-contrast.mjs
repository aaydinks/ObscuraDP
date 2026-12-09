// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// WCAG AA contrast check for every text/background pair the site uses.
// Colors are read from the stylesheets, so this cannot drift from what the pages show:
// the page palette from the first :root block of tokens.css, and the one off-white band
// from the .tone-light block of base.css (its names are prefixed "light.").
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const block = (css, selector) => {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block`);
  return css.slice(start, css.indexOf('}', start));
};
const hexes = (text, prefix = '') => {
  const out = {};
  for (const m of text.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) out[prefix + m[1]] ??= m[2];
  return out;
};

const tokens = {
  ...hexes(block(read('../src/styles/tokens.css'), ':root')),
  ...hexes(block(read('../src/styles/base.css'), '.tone-light'), 'light.'),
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

// The black page and its three darker-gray surfaces.
for (const s of surfaces) {
  add('ink', s, 4.5, `headings on ${s}`);
  add('text', s, 4.5, `body on ${s}`);
  add('muted', s, 4.5, `captions and labels on ${s}`);
  add('dim', s, 4.5, `faint labels on ${s}`);
  add('brand', s, 4.5, `orange text, links and numbers on ${s}`);
  add('brand-deep', s, 4.5, `orange hover text on ${s}`);
  add('brand-soft', s, 4.5, `soft orange text on ${s}`);
  add('error', s, 4.5, `form errors on ${s}`);
  add('line-strong', s, 3, `control borders on ${s} (non-text)`);
  add('chart-gray', s, 3, `gray chart marks on ${s} (non-text)`);
  add('status-done', s, 4.5, `Done mark and text on ${s}`);
  add('status-progress', s, 4.5, `In progress mark and text on ${s}`);
  add('status-planned', s, 4.5, `Planned mark and text on ${s}`);
}
add('brand', 'bg', 3, 'focus ring (non-text)');
add('ink', 'brand-tint', 4.5, 'text on the dark orange tint');
add('brand', 'brand-tint', 4.5, 'orange text on its tint');

// Orange blocks: the main button, the moving band, the one orange plate per section.
add('on-brand', 'brand', 4.5, 'dark text on orange');
add('on-brand', 'brand-deep', 4.5, 'dark text on orange, hover');
add('on-brand', 'brand', 3, 'focus ring on orange (non-text)');

// Status pills: colored text on its own dark tint.
add('status-done', 'status-done-tint', 4.5, 'Done pill');
add('status-progress', 'status-progress-tint', 4.5, 'In progress pill');
add('status-planned', 'status-planned-tint', 4.5, 'Planned pill');

// Global Goals chips: white numbers on each official color.
for (const n of [3, 4, 9, 16, 17]) add('white', `sdg-${n}`, 4.5, `white on goal ${n}`);

// The off-white band.
for (const s of ['bg', 'surface', 'paper']) {
  add('light.ink', `light.${s}`, 4.5, `headings on light ${s}`);
  add('light.text', `light.${s}`, 4.5, `body on light ${s}`);
  add('light.muted', `light.${s}`, 4.5, `captions on light ${s}`);
  add('light.dim', `light.${s}`, 4.5, `faint labels on light ${s}`);
  add('light.brand', `light.${s}`, 4.5, `orange text on light ${s}`);
  add('light.brand-deep', `light.${s}`, 4.5, `orange hover text on light ${s}`);
  add('light.error', `light.${s}`, 4.5, `form errors on light ${s}`);
  add('light.line-strong', `light.${s}`, 3, `control borders on light ${s} (non-text)`);
  add('light.status-done', `light.${s}`, 4.5, `Done mark on light ${s}`);
  add('light.status-progress', `light.${s}`, 4.5, `In progress mark on light ${s}`);
  add('light.status-planned', `light.${s}`, 4.5, `Planned mark on light ${s}`);
}
add('light.on-brand', 'light.brand', 4.5, 'button text on the light band');
add('light.on-brand', 'light.brand-deep', 4.5, 'button hover text on the light band');
add('light.status-done', 'light.status-done-tint', 4.5, 'Done pill on the light band');
add('light.status-progress', 'light.status-progress-tint', 4.5, 'In progress pill on the light band');
add('light.status-planned', 'light.status-planned-tint', 4.5, 'Planned pill on the light band');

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
