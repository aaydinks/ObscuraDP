// WCAG AA contrast check for every text/background pair the site uses.
const tokens = {
  bg: '#ffffff',
  surface: '#f6f8fb',
  ink: '#101828',
  text: '#344054',
  muted: '#344054',
  blue: '#1a5cf4',
  blueDeep: '#0b3fd6',
  blueSoft: '#8fc0f8',
  blueTint: '#eef4ff',
  error: '#b42318',
  inkText: '#f6f8fb',
  inkMuted: '#f6f8fb',
  white: '#ffffff',
  statusDone: '#067647',
  statusDoneTint: '#dcfae6',
  statusDoneAccent: '#17b26a',
  statusProgress: '#93370d',
  statusProgressTint: '#fef0c7',
  statusProgressAccent: '#fdb022',
  statusPlanned: '#a11043',
  statusPlannedTint: '#fde7ef',
  statusPlannedAccent: '#f49ac1',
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
const pairs = [
  ['ink', 'bg', 4.5, 'headings on white'],
  ['ink', 'surface', 4.5, 'headings on surface'],
  ['text', 'bg', 4.5, 'body on white'],
  ['text', 'surface', 4.5, 'body on surface'],
  ['muted', 'bg', 4.5, 'captions on white'],
  ['muted', 'surface', 4.5, 'captions on surface'],
  ['blue', 'bg', 4.5, 'links and stats on white'],
  ['blue', 'surface', 4.5, 'links on surface'],
  ['blue', 'blueTint', 4.5, 'blue text on tint'],
  ['white', 'blue', 4.5, 'primary button text'],
  ['white', 'blueDeep', 4.5, 'primary button hover text'],
  ['error', 'bg', 4.5, 'form errors on white'],
  ['white', 'ink', 4.5, 'headings on dark section'],
  ['inkText', 'ink', 4.5, 'body on dark section'],
  ['inkMuted', 'ink', 4.5, 'captions on dark section'],
  ['blueSoft', 'ink', 4.5, 'numbers on dark section'],
  ['blue', 'bg', 3, 'focus ring (non-text)'],
  // Status pills: text and mark in the dark shade on the tint (green done, yellow in progress, pink planned).
  ['statusDone', 'statusDoneTint', 4.5, 'Done pill text and check mark'],
  ['statusProgress', 'statusProgressTint', 4.5, 'In progress pill text and half-circle mark'],
  ['statusPlanned', 'statusPlannedTint', 4.5, 'Planned pill text and open-circle mark'],
  // Status marks drawn straight on the page (roadmap item marks, timeline node outlines).
  ['statusDone', 'bg', 4.5, 'Done mark on white'],
  ['statusDone', 'surface', 4.5, 'Done mark on surface'],
  ['statusProgress', 'bg', 4.5, 'In progress mark on white'],
  ['statusProgress', 'surface', 4.5, 'In progress mark on surface'],
  ['statusPlanned', 'bg', 4.5, 'Planned mark on white'],
  ['statusPlanned', 'surface', 4.5, 'Planned mark on surface'],
  // Pills on the dark section: the pill's own tint against the dark background (non-text edge).
  ['statusDoneTint', 'ink', 3, 'Done pill shape on dark section (non-text)'],
  ['statusProgressTint', 'ink', 3, 'In progress pill shape on dark section (non-text)'],
  ['statusPlannedTint', 'ink', 3, 'Planned pill shape on dark section (non-text)'],
  // Icon tiles: blue icon on its tint, and the soft-blue icon on the dark section.
  ['blue', 'blueTint', 3, 'icon on icon tile (non-text)'],
  ['blueSoft', 'ink', 3, 'icon on dark section (non-text)'],
  // Caveat marks (warning triangle, half circle) on the blue-tint "Where it stands" box, and the
  // "More detail" disclosure label, which is blue text on white and surface (covered above).
  ['statusProgress', 'blueTint', 3, 'caveat mark on the open-source status box (non-text)'],
  // Uppercase blue kickers above blocks: blue text on white and surface is covered above; the
  // soft-blue kicker on the dark section is covered by 'numbers on dark section'.
];

let failed = 0;
for (const [fg, bg, min, what] of pairs) {
  const r = ratio(tokens[fg], tokens[bg]);
  const ok = r >= min;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2)}:1  ${fg} on ${bg}  (${what}, min ${min})`);
}
if (failed) {
  console.error(`${failed} pair(s) below the minimum`);
  process.exit(1);
}
console.log('all pairs pass');
