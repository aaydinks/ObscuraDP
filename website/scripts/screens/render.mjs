// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Real terminal screenshots for the Open source section.
//
// Runs the README's first example with the library from this repository, then
// checks the privacy report it wrote (as written, and once more with its stated
// total changed by hand), and renders what each command printed as a
// terminal-style PNG (deviceScaleFactor 2) in src/assets/screens/.
// Nothing in the images is typed by hand except the commands and one comment
// line: every output line is what the programs printed.
//
// Usage (from website/):
//   npm run screens                 # example output and report check
//   npm run screens -- --tests      # also run the fast test suite and capture its summary (slow)
//   npm run screens -- --tests-log=FILE   # the same from the saved output of that pytest command
//
// Python: $OBSCURADP_PYTHON, else ../.venv/bin/python, else python3. The
// library is taken from ../src through PYTHONPATH, so no install is needed.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, '..', '..');
const repo = resolve(site, '..');
const outDir = resolve(site, 'src/assets/screens');
mkdirSync(outDir, { recursive: true });

const python =
  process.env.OBSCURADP_PYTHON ?? (existsSync(join(repo, '.venv/bin/python')) ? join(repo, '.venv/bin/python') : 'python3');
const env = {
  ...process.env,
  PYTHONPATH: [join(repo, 'src'), process.env.PYTHONPATH].filter(Boolean).join(':'),
  PYTHONHASHSEED: '0',
  NO_COLOR: '1',
};
const trim = (s) => s.replace(/\s+$/, '');
// Runs Python and returns what it printed, also when it exits with an error code.
const run = (args, cwd) => {
  try {
    return trim(execFileSync(python, args, { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  } catch (e) {
    if (typeof e.stdout === 'string' && e.stdout.trim()) return trim(e.stdout);
    throw e;
  }
};

const work = mkdtempSync(join(tmpdir(), 'obscuradp-screens-'));
// Each shot is a terminal window with one or more steps: a command, then what it printed.
const shots = [];
try {
  // 1. The README's first example. Its last printed line is the test scores; the report is everything before it.
  console.log(`running the first example with ${python}`);
  const printed = run([join(here, 'first_example.py')], work);
  const lines = printed.split('\n');
  const scores = lines.pop();
  if (!lines[0]?.startsWith('PRIVACY REPORT')) throw new Error(`unexpected output:\n${printed}`);
  console.log(`test scores of that run: ${scores}`);
  shots.push({
    file: 'privacy-report-summary.png',
    title: 'python',
    width: 1000,
    steps: [{ command: '>>> print(result.report.summary())', output: trim(lines.join('\n')) }],
  });

  // 2. Anyone can recompute the total from the stored releases, and an edited total is caught.
  const ok = run(['-m', 'obscuradp', 'report', 'verify', 'privacy_report.json'], work);
  const report = JSON.parse(readFileSync(join(work, 'privacy_report.json'), 'utf8'));
  report.epsilon = 0.5;
  writeFileSync(join(work, 'edited_report.json'), JSON.stringify(report, null, 2));
  const caught = run(['-m', 'obscuradp', 'report', 'verify', 'edited_report.json'], work);
  if (!/NOT CONSISTENT/.test(caught)) throw new Error(`the edited report was not caught:\n${caught}`);
  shots.push({
    file: 'privacy-report-verify.png',
    title: 'bash',
    width: 760,
    steps: [
      { command: '$ obscuradp report verify privacy_report.json', output: ok },
      { comment: '# The same report, with its stated total changed to 0.5 by hand:' },
      { command: '$ obscuradp report verify edited_report.json', output: caught },
    ],
  });

  // 3. Optional: the fast test suite (slow and integration tests are left to the nightly job).
  //    --tests runs it here; --tests-log=FILE uses the saved output of the same command instead.
  const logArg = process.argv.find((a) => a.startsWith('--tests-log='));
  if (process.argv.includes('--tests') || logArg) {
    const args = ['-m', 'pytest', '-q', '-p', 'no:cacheprovider', '-m', 'not slow and not integration'];
    let log;
    if (logArg) {
      log = trim(readFileSync(logArg.slice('--tests-log='.length), 'utf8'));
    } else {
      console.log('running the fast test suite (this takes a while)');
      try {
        log = trim(execFileSync(python, args, { cwd: repo, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
      } catch (e) {
        throw new Error(`the test suite failed; no screenshot written\n${e.stdout ?? ''}`);
      }
    }
    const all = log.split('\n').filter((l) => !/^EXIT \d+$/.test(l));
    const last = all[all.length - 1] ?? '';
    if (!/ passed/.test(last) || / failed| error/.test(last)) throw new Error(`the test suite did not pass:\n${last}`);
    const progress = all.filter((l) => /^[.sxX]+\s+\[\s*\d+%\]$/.test(l));
    const start = all.findIndex((l) => /short test summary info/.test(l));
    const tail = start >= 0 ? all.slice(start) : [last];
    const shown = [
      ...(progress.length > 3 ? [progress[0], progress[1], '...', progress[progress.length - 1]] : progress),
      '',
      ...tail,
    ];
    shots.push({
      file: 'test-suite-summary.png',
      title: 'bash',
      width: 840,
      steps: [{ command: '$ pytest -q -p no:cacheprovider -m "not slow and not integration"', output: shown.join('\n') }],
    });
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

// Render each capture with the site's mono font.
const font = (name) =>
  pathToFileURL(join(site, 'node_modules/@fontsource/ibm-plex-mono/files', `ibm-plex-mono-latin-${name}-normal.woff2`)).href;
const template = readFileSync(join(here, 'template.html'), 'utf8')
  .replace('{{MONO_400}}', font('400'))
  .replace('{{MONO_600}}', font('600'));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// One div per line. Wrapped lines keep a hanging indent so lists stay readable.
const toHtml = (text) =>
  text
    .split('\n')
    .map((line, i) => {
      if (!line.trim()) return '<div class="ln blank"></div>';
      const lead = line.length - line.trimStart().length;
      const body = line.trimStart();
      const hang = body.startsWith('- ') ? 2 : 4;
      const strong = (i === 0 && body === 'PRIVACY REPORT') || (!lead && body.endsWith(':'));
      const alert = /NOT CONSISTENT/.test(body);
      const cls = ['ln', strong && 'strong', alert && 'alert'].filter(Boolean).join(' ');
      return `<div class="${cls}" style="padding-left:${lead + hang}ch;text-indent:-${hang}ch">${esc(body)}</div>`;
    })
    .join('\n');
const stepHtml = (st) =>
  st.comment
    ? `<div class="comment">${esc(st.comment)}</div>`
    : `<div class="step"><div class="cmd">${esc(st.command)}</div><div class="out">${toHtml(st.output)}</div></div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 600 }, deviceScaleFactor: 2 });
const renderDir = mkdtempSync(join(tmpdir(), 'obscuradp-screens-html-'));
const tmp = join(renderDir, 'capture.html');
try {
  for (const s of shots) {
    const html = template
      .replaceAll('{{WIDTH}}', String(s.width))
      .replace('{{TITLE}}', esc(s.title))
      .replace('{{BODY}}', s.steps.map(stepHtml).join('\n'));
    writeFileSync(tmp, html);
    await page.goto(pathToFileURL(tmp).href);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.window').screenshot({ path: join(outDir, s.file), omitBackground: true });
    // The same capture as plain text, for the technical overview PDF (scripts/pdf/render.mjs).
    const text = s.steps
      .map((st) => (st.comment ? `${st.comment}\n` : `${st.command}\n${st.output}\n\n`))
      .join('')
      .trimEnd();
    writeFileSync(join(outDir, s.file.replace(/\.png$/, '.txt')), `${text}\n`);
    console.log(`wrote src/assets/screens/${s.file} and its text`);
  }
} finally {
  rmSync(renderDir, { recursive: true, force: true });
  await browser.close();
}
