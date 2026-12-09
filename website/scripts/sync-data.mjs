// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Copies the experiment result JSON files this site renders into src/data/.
// Run from website/: `npm run sync-data`. The copies are committed so a
// build never depends on the parent folders being present. `npm run check:data`
// fails if a copy has fallen behind its source.
import { copyFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..');
const outDir = resolve(here, '..', 'src', 'data');

const files = [
  ['Experiment 1/results/results_multiseed.json', 'exp1-results_multiseed.json'],
  ['Experiment 1/results/results.json', 'exp1-results.json'],
  ['Experiment 2/results/results_multiseed.json', 'exp2-results_multiseed.json'],
  ['Experiment 2/results/results.json', 'exp2-results.json'],
  ['Experiment 3/results/overhead.json', 'exp3-overhead.json'],
  ['Experiment 3/results/spe.json', 'exp3-spe.json'],
  ['Experiment 3/results/accuracy.json', 'exp3-accuracy.json'],
  // Built by `python -m benchmarks.analysis.build` from the benchmark's stored summary.
  ['benchmarks/results/site/benchmark.json', 'benchmark.json'],
];

// `npm run check:data`: change nothing, and fail if a committed copy differs from its source.
const checkOnly = process.argv.includes('--check');

mkdirSync(outDir, { recursive: true });
let copied = 0;
let stale = 0;
for (const [from, to] of files) {
  const src = resolve(repoRoot, from);
  const dest = resolve(outDir, to);
  if (!existsSync(src)) {
    console.error(`missing: ${src}`);
    process.exitCode = 1;
    continue;
  }
  if (checkOnly) {
    const same = existsSync(dest) && readFileSync(src).equals(readFileSync(dest));
    if (!same) {
      console.error(`out of date: src/data/${to} differs from ${from}. Run npm run sync-data.`);
      process.exitCode = 1;
      stale += 1;
    }
    continue;
  }
  copyFileSync(src, dest);
  copied += 1;
  console.log(`${from}  ->  src/data/${to}`);
}
console.log(
  checkOnly
    ? `${files.length} data files checked, ${stale} out of date`
    : `${copied}/${files.length} files copied`,
);
