// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Behaviour checks against a running preview, page by page:
//   - navigation: header links, the current page's mark, old addresses, internal links, the 404;
//   - the opening screen: headline, demo, moving band, and how the next section covers it;
//   - the privacy map, its key and its list of names;
//   - the rows that hold the page while their cards travel sideways (results, roadmap, UN goals)
//     and the five-step walkthrough, at two window sizes, resized, and with reduced motion;
//   - tabs, detail bubbles, the roadmap filter, the privacy dial, numbers that count up,
//     statements that light up, headings and blocks that come in on scroll;
//   - the video, the charts and the contact form (with the network call mocked);
//   - the look of every page on a wide screen and a phone: one page color, no forced capitals,
//     and the serif for large text only;
//   - the UN goal icons, phones and their menu, a keyboard pass, and the site without scripts.
// Usage: node scripts/e2e.mjs [baseUrl]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] ?? 'http://localhost:4321';
let failures = 0;
let total = 0;
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  total++;
  if (!ok) failures++;
};

const PAGES = ['/', '/how-it-works', '/roadmap', '/impact', '/about', '/code', '/research', '/credits'];
const NAV = [
  ['How it works', '/how-it-works'],
  ['Research', '/research'],
  ['Roadmap', '/roadmap'],
  ['About', '/about'],
];
const WIDE = { width: 1440, height: 900 };
const LAPTOP = { width: 1366, height: 768 };
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 360, height: 780 };

const browser = await chromium.launch();

// Waits until the page is at rest: its scroll position, its height and every sideways row have
// stayed the same for half a second.
const settle = (page) =>
  page.evaluate(async () => {
    const now = () =>
      [
        window.scrollY,
        document.documentElement.scrollHeight,
        ...Array.from(document.querySelectorAll('[data-rail-track]')).map((t) => t.scrollLeft),
      ].join();
    let last = '';
    for (let same = 0; same < 5; ) {
      await new Promise((r) => setTimeout(r, 100));
      same = now() === last ? same + 1 : 0;
      last = now();
    }
  });

// Waits for a condition in the page. Says whether it came true.
const until = (page, fn, arg, timeout = 5000) => page.waitForFunction(fn, arg, { timeout }).then(
  () => true,
  () => false,
);

// Opens a page of the site, with its fonts in and its held rows measured.
const go = async (page, path) => {
  const res = await page.goto(base + path, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await settle(page);
  return res;
};

const scrollTo = async (page, top) => {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), top);
  await settle(page);
};

// One group of checks in a window of its own. An error in it counts as a failure and the
// other groups still run.
const part = async (name, options, run) => {
  console.log(`\n${name}`);
  const ctx = await browser.newContext(options);
  ctx.setDefaultTimeout(15000);
  try {
    await run(await ctx.newPage(), ctx);
  } catch (e) {
    check(false, `${name}: stopped by an error: ${String(e?.message ?? e).split('\n')[0]}`);
  }
  await ctx.close();
};

// ---------- Navigation ----------
await part('Navigation', { viewport: WIDE }, async (page) => {
  await go(page, '/');
  const links = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.primary-nav a')).map((a) => [a.textContent.trim(), a.getAttribute('href')]),
  );
  check(JSON.stringify(links) === JSON.stringify(NAV), `the header has four links: ${links.map((l) => l.join(' ')).join(', ')}`);
  const github = await page.getAttribute('.header-actions .gh-link', 'href');
  check(/^https:\/\/github\.com\//.test(github ?? '') && (await page.isVisible('.header-actions .gh-link')), `the header has a GitHub button (${github})`);

  const marks = () => page.evaluate(() => Array.from(document.querySelectorAll('.primary-nav [aria-current]')).map((a) => `${a.getAttribute('href')} ${a.getAttribute('aria-current')}`));
  const homeMarks = await marks();
  check(homeMarks.length === 0, `no header link is marked on the home page (${homeMarks.length})`);

  for (const [label, href] of NAV) {
    const [res] = await Promise.all([page.waitForNavigation(), page.click(`.primary-nav a[href="${href}"]`)]);
    const at = new URL(page.url()).pathname;
    const h1 = await page.locator('h1').count();
    check(res?.status() === 200 && at === href && h1 === 1, `"${label}" goes to ${at}, which answers ${res?.status()} and has ${h1} h1`);
    const marked = await marks();
    check(marked.length === 1 && marked[0] === `${href} page`, `on ${href} only its own link is marked (${marked.join(', ') || 'none'})`);
  }
  for (const path of PAGES.filter((p) => !NAV.some(([, href]) => href === p))) {
    const res = await page.goto(base + path);
    const h1 = await page.locator('h1').count();
    const marked = await marks();
    check(res?.status() === 200 && h1 === 1 && marked.length === 0, `${path} answers ${res?.status()}, has ${h1} h1 and marks no header link (${marked.length})`);
  }

  await page.goto(base + '/');
  const sections = await page.evaluate(() => Array.from(document.querySelectorAll('main section')).map((s) => (s.matches('.hero[data-hero]') ? 'hero' : s.id || s.className)));
  check(sections.join() === 'hero,problem,framework,results,roadmap,about', `the home page has its six sections in order (${sections.join(', ')})`);
  check((await page.locator('#about #contact form').count()) === 1, 'the contact form is inside the about section');

  // Addresses of sections that used to be on the home page.
  const moved = {
    '#impact': '/impact',
    '#community': '/impact#goals',
    '#open-source': '/code',
    '#mission': '/about#mission',
    '#research': '/research',
    '#stakes': '/#problem',
    '#video': '/#framework',
  };
  for (const [from, to] of Object.entries(moved)) {
    // From an empty page each time, so that a new hash is a new visit.
    await page.goto('about:blank');
    await page.goto(base + '/' + from);
    const arrived = await until(page, (url) => location.href === url && document.readyState === 'complete', base + to);
    const url = new URL(page.url());
    check(arrived, `/${from} goes on to ${url.pathname}${url.hash}`);
    if (!url.hash) continue;
    await settle(page);
    const spot = await page.evaluate(() => {
      const el = document.querySelector(location.hash);
      return el && { top: Math.round(el.getBoundingClientRect().top), header: Math.round(document.getElementById('site-header').getBoundingClientRect().bottom) };
    });
    check(Boolean(spot) && spot.top >= -2 && spot.top <= spot.header + 40, `and ${url.hash} is at the top of the screen (${spot?.top}px, header ${spot?.header}px)`);
  }

  const missing = await page.goto(base + '/nope');
  check(missing?.status() === 404 && (await page.locator('h1').count()) === 1, `a missing page answers 404 (${missing?.status()})`);

  // Every link inside the site leads to a page that exists and, with a hash, to an element on it.
  const targets = new Map();
  const idsOf = new Map();
  for (const path of PAGES) {
    await page.goto(base + path);
    const found = await page.evaluate(() => ({
      ids: Array.from(document.querySelectorAll('[id]')).map((el) => el.id),
      links: Array.from(document.querySelectorAll('a[href]'))
        .map((a) => new URL(a.href))
        .filter((u) => u.origin === location.origin)
        .map((u) => [u.pathname, decodeURIComponent(u.hash.slice(1))]),
    }));
    idsOf.set(path, found.ids);
    for (const [to, id] of found.links) targets.set(`${to}#${id}`, { to, id, from: path });
  }
  const broken = [];
  const answers = new Map();
  for (const { to, id, from } of targets.values()) {
    if (!answers.has(to)) answers.set(to, (await page.request.get(base + to)).status());
    if (answers.get(to) !== 200) broken.push(`${to} (${answers.get(to)}, on ${from})`);
    else if (id && !idsOf.get(to)?.includes(id)) broken.push(`${to}#${id} (nothing there, on ${from})`);
  }
  check(targets.size > 10 && broken.length === 0, `all ${targets.size} links inside the site lead somewhere${broken.length ? `: not ${broken.slice(0, 5).join('; ')}` : ''}`);
});

// ---------- The opening screen ----------
await part('Opening screen', { viewport: WIDE }, async (page) => {
  await go(page, '/');
  const opening = await page.locator('h1.hw-load .hw').count();
  check(opening > 2, `the opening headline has its words wrapped for its entrance (${opening})`);
  check(await until(page, () => Array.from(document.querySelectorAll('h1.hw-load .hw')).every((w) => getComputedStyle(w).opacity === '1')), 'the opening headline ends fully shown');

  await page.click('.toggle-btn[data-mode="without"]');
  check((await page.getAttribute('.toggle-btn[data-mode="without"]', 'aria-pressed')) === 'true', 'hero demo toggle sets aria-pressed');
  check((await page.locator('[data-hero-demo].is-without').count()) === 1, 'hero demo fades the You dot');
  await page.click('.toggle-btn[data-mode="with"]');
  check((await page.locator('[data-hero-demo].is-without').count()) === 0, 'hero demo brings the You dot back');

  // The moving band stops and starts from its button, with the pointer moved away and the
  // button no longer focused, so neither hover nor focus can be what holds it.
  const bandState = () => page.evaluate(() => getComputedStyle(document.querySelector('.marquee-track')).animationPlayState);
  const leaveBand = async () => {
    await page.mouse.move(2, 2);
    await page.evaluate(() => document.activeElement?.blur());
  };
  await page.click('[data-marquee-toggle]');
  await leaveBand();
  check((await page.getAttribute('[data-marquee-toggle]', 'aria-pressed')) === 'true', 'moving band pauses from its button');
  const paused = await bandState();
  check(paused === 'paused', `moving band stays paused (${paused})`);
  await page.click('[data-marquee-toggle]');
  await leaveBand();
  check((await page.getAttribute('[data-marquee-toggle]', 'aria-pressed')) === 'false', 'moving band starts again from its button');
  const running = await bandState();
  check(running === 'running', `moving band is running again (${running})`);
  check((await page.getAttribute('[data-marquee-toggle]', 'aria-label')) === 'Pause the moving band', 'moving band button keeps one name');

  // The opening screen stays behind while the next section slides over it. A screen taller
  // than the window scrolls to its end first, so the measuring starts from there.
  check(await page.evaluate(() => document.querySelector('[data-hero]').classList.contains('is-curtain')), 'opening screen holds in place on a wide window');
  const coverAt = async (past) => {
    const over = await page.evaluate(() => {
      const room = window.innerHeight - document.getElementById('site-header').offsetHeight;
      return Math.max(0, document.querySelector('[data-hero]').offsetHeight - room);
    });
    await scrollTo(page, over + past);
    return page.evaluate(() => {
      const hero = document.querySelector('[data-hero]');
      const next = document.getElementById('problem').getBoundingClientRect();
      const hit = document.elementFromPoint(window.innerWidth / 2, next.top + 20);
      return {
        top: Math.round(hero.getBoundingClientRect().top),
        p: parseFloat(hero.style.getPropertyValue('--p') || '0'),
        next: Math.round(next.top),
        onTop: Boolean(hit?.closest('#problem')),
      };
    });
  };
  const early = await coverAt(100);
  const later = await coverAt(500);
  check(Math.abs(early.top - later.top) <= 1 && early.next - later.next === 400, `the opening screen stays (${early.top}, ${later.top}px) while the next section moves up (${early.next}, ${later.next}px)`);
  check(later.onTop, 'the next section lies over the opening screen');
  check(early.p < later.p && later.p > 0.1 && later.p < 1, `opening screen darkens as it is covered (${early.p.toFixed(2)}, ${later.p.toFixed(2)})`);
});

await part('Opening screen, 1366x768', { viewport: LAPTOP }, async (page) => {
  await go(page, '/');
  // Focus that lands on the last control of the opening screen is not left under the section
  // that slides over it.
  const uncovered = () => {
    const el = document.activeElement;
    if (!el?.matches('[data-marquee-toggle]')) return false;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return Boolean(hit && el.contains(hit));
  };
  await page.locator('[data-hero] [data-marquee-toggle]').focus();
  await settle(page);
  check(await until(page, uncovered), 'a focused button at the foot of the opening screen is not covered at 1366x768');
  // Shift+Tab from the first control under a covered opening screen goes back into it.
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo({ top: window.innerHeight + 600, behavior: 'instant' });
  });
  await settle(page);
  await page.focus('#problem button');
  await page.keyboard.press('Shift+Tab');
  check(await until(page, uncovered), 'Shift+Tab into the covered opening screen brings it back');
});

// ---------- The privacy map ----------
await part('Privacy map', { viewport: WIDE }, async (page) => {
  await go(page, '/');
  const mapNames = () => page.evaluate(() => Array.from(document.querySelectorAll('[data-wm-names] button[data-c]')).filter((b) => b.checkVisibility({ contentVisibilityAuto: true })).length);
  const listOpen = () => page.evaluate(() => document.querySelector('#problem details.wm-list').open);
  const arrival = await mapNames();
  check(arrival === 0 && !(await listOpen()), `the country names are closed away on arrival (${arrival} shown)`);
  await page.click('.wm-list > summary');
  // It starts with the three groups that have no law in force listed, and the key's toggles
  // add or remove a group from the map and the list.
  const first = await mapNames();
  check(first === 40, `opened, the list holds the 40 countries with no law in force (${first})`);
  await page.click('[data-wm] button.wm-k[data-g="law"]');
  check((await page.getAttribute('[data-wm] button.wm-k[data-g="law"]', 'aria-pressed')) === 'true', 'privacy map key entry is a pressed toggle');
  const all = await mapNames();
  check(all === 195, `pressing "Law in force" adds its countries to the list (${all})`);
  await page.click('[data-wm] button.wm-k[data-g="law"]');
  const back = await mapNames();
  check(back === 40, `pressing it again takes them away (${back})`);

  // Pointing at a country on the map names it in the label by the pointer.
  await page.locator('[data-wm-box]').scrollIntoViewIfNeeded();
  await until(page, () => !document.querySelector('.law[data-reveal]'));
  await settle(page);
  const sudan = await page.locator('[data-wm-svg] [data-c="729"]').boundingBox();
  await page.mouse.move(sudan.x + sudan.width / 2, sudan.y + sudan.height / 2);
  const hoverTip = await page.textContent('[data-wm-tip]');
  check(/Sudan/.test(hoverTip ?? '') && /No law/.test(hoverTip ?? ''), `privacy map label names the country under the pointer: "${hoverTip?.replace(/\s+/g, ' ').trim()}"`);
  // Focusing a name by keyboard marks a small island on the map with a ring.
  await page.mouse.move(5, 5);
  await page.focus('[data-wm-names] button[data-c="798"]');
  const marked = await page.evaluate(() => ({
    ring: document.querySelector('[data-wm-ring]').classList.contains('is-on'),
    tip: document.querySelector('[data-wm-tip]').textContent.replace(/\s+/g, ' ').trim(),
  }));
  check(marked.ring && marked.tip.startsWith('Tuvalu'), `focusing a name rings its country on the map ("${marked.tip}")`);
  // The arrow keys move between the names, which are one stop for the Tab key.
  await page.keyboard.press('End');
  const lastName = await page.evaluate(() => ({
    focused: document.activeElement?.textContent,
    stops: document.querySelectorAll('[data-wm-names] button[data-c][tabindex="0"]').length,
  }));
  check(lastName.focused === 'Holy See' && lastName.stops === 1, `End moves to the last listed name, one Tab stop in the list ("${lastName.focused}", ${lastName.stops})`);
  // The figure's headline comes from the same data as the map.
  const headline = await page.evaluate(() => document.querySelector('#problem [data-wm]')?.textContent.replace(/\s+/g, ' ') ?? '');
  check(/19%/.test(headline) && /38 of 195/.test(headline), 'privacy map headline reads 19%, 38 of 195');

  // The groups under the map: each card holds under the header while the next slides over it,
  // until the three sit in an even stack that stays put for a moment.
  const deckAt = async (past) => {
    await page.evaluate((past) => {
      const deck = document.querySelector('.deck');
      const last = deck.querySelector('.deck-card:last-of-type');
      const held = parseFloat(getComputedStyle(last).top) + last.offsetHeight;
      // The deck keeps 8% of the screen's height below its last card for this moment.
      const spare = window.innerHeight * 0.08 - past;
      window.scrollTo({ top: window.scrollY + deck.getBoundingClientRect().bottom - held - spare, behavior: 'instant' });
    }, past);
    await settle(page);
    return page.evaluate(() => Array.from(document.querySelectorAll('.deck .deck-card')).map((c) => Math.round(c.getBoundingClientRect().top)));
  };
  const tops = await deckAt(10);
  const still = await deckAt(40);
  const height = await page.evaluate(() => document.querySelector('.deck .deck-card').offsetHeight);
  const gap = tops[1] - tops[0];
  check(
    tops.length === 3 && gap > 0 && gap < height && Math.abs(tops[2] - tops[1] - gap) <= 1 && tops.join() === still.join(),
    `the three "Who's affected" cards slide into an even stack and hold there (${tops.join(', ')}px, then ${still.join(', ')}px)`,
  );
});

// ---------- Rows that hold the page, and the walkthrough ----------

// Puts the page at a point of a held section, from 0 (its first card or step) to 1 (its last),
// and reads the section there.
const holdAt = async (page, sel, frac) => {
  await page.evaluate(
    ({ sel, frac }) => {
      const root = document.querySelector(sel);
      const travel = root.offsetHeight - root.firstElementChild.offsetHeight;
      const header = document.getElementById('site-header').offsetHeight;
      window.scrollTo({ top: window.scrollY + root.getBoundingClientRect().top - header + travel * frac, behavior: 'instant' });
    },
    { sel, frac },
  );
  await settle(page);
  return held(page, sel);
};
const held = (page, sel) =>
  page.evaluate((sel) => {
    const root = document.querySelector(sel);
    const track = root.querySelector('[data-rail-track]');
    const header = document.getElementById('site-header').getBoundingClientRect().bottom;
    const steps = Array.from(root.querySelectorAll('[role="tab"]'));
    return {
      pinned: root.classList.contains('is-pinned'),
      top: Math.round(root.firstElementChild.getBoundingClientRect().top - header),
      y: Math.round(window.scrollY),
      ...(track && {
        left: Math.round(track.scrollLeft),
        max: Math.round(track.scrollWidth - track.clientWidth),
        now: root.querySelector('[data-rail-now]').textContent.trim(),
        total: root.querySelector('[data-rail-total]').textContent.trim(),
      }),
      step: steps.findIndex((t) => t.getAttribute('aria-selected') === 'true') + 1,
      steps: steps.length,
    };
  }, sel);
// Scrolls on from the end of a held section: it has to go up with the page.
const letsGo = async (page, sel, name) => {
  const end = await held(page, sel);
  await scrollTo(page, end.y + Math.round((await page.evaluate(() => window.innerHeight)) / 2));
  const past = await held(page, sel);
  const moved = past.y - end.y;
  check(moved > 100 && Math.abs(end.top - past.top - moved) <= 2, `past its end the ${name} lets go and the page scrolls on (${moved}px down, row ${end.top - past.top}px up)`);
};

const ROWS = [
  { path: '/', sel: '.results-rail', name: 'results row' },
  { path: '/roadmap', sel: '.roadmap-rail', name: 'roadmap row' },
  { path: '/impact', sel: '#goals-rail', name: 'goals row' },
];
const WALK = '#framework [data-tabs-pin]';

for (const viewport of [WIDE, LAPTOP]) {
  const size = `${viewport.width}x${viewport.height}`;
  for (const { path, sel, name } of ROWS) {
    await part(`The ${name} on ${path}, ${size}`, { viewport }, async (page) => {
      await go(page, path);
      check((await held(page, sel)).pinned, `the ${name} holds the page at ${size}`);
      const start = await holdAt(page, sel, 0);
      const mid = await holdAt(page, sel, 0.5);
      const end = await holdAt(page, sel, 1);
      check(Math.abs(start.top) <= 2 && start.left <= 2 && start.now === '1', `the ${name} starts at its first card (offset ${start.top}px, moved ${start.left}px)`);
      check(Math.abs(mid.top) <= 2 && mid.left > 50 && mid.left < mid.max, `scrolling the page moves the ${name} sideways while it stays put (${mid.left} of ${mid.max}px)`);
      check(Math.abs(end.top) <= 2 && end.left >= end.max - 2 && end.now === end.total, `the ${name} ends on its last card (${end.left} of ${end.max}px, card ${end.now} of ${end.total})`);
      await letsGo(page, sel, name);

      // The arrow buttons move the page, and the row follows.
      await holdAt(page, sel, 0);
      await page.click(`${sel} [data-rail-next]`);
      await settle(page);
      const stepped = await held(page, sel);
      check(stepped.left > 50 && stepped.now === '2' && Math.abs(stepped.top) <= 2, `the ${name}'s arrow moves to the next card (${stepped.left}px, card ${stepped.now})`);
      await page.click(`${sel} [data-rail-prev]`);
      await settle(page);
      const returned = await held(page, sel);
      check(returned.left <= 2 && returned.now === '1', `and the other arrow back to the first (${returned.left}px, card ${returned.now})`);
      // So do the keys, while the row has focus.
      await page.focus(`${sel} [data-rail-track]`);
      const seen = [];
      for (const key of ['ArrowRight', 'End', 'ArrowLeft', 'Home']) {
        await page.keyboard.press(key);
        await settle(page);
        const s = await held(page, sel);
        seen.push({ key, ...s });
      }
      const [right, last, left, home] = seen;
      check(
        right.now === '2' && last.now === last.total && left.left < last.left && home.left <= 2 && seen.every((s) => Math.abs(s.top) <= 2),
        `the ${name} answers the keys (${seen.map((s) => `${s.key} ${s.left}px`).join(', ')})`,
      );
    });
  }

  await part(`The walkthrough on /how-it-works, ${size}`, { viewport }, async (page) => {
    await go(page, '/how-it-works');
    check((await held(page, WALK)).pinned, `the walkthrough holds the page at ${size}`);
    const seen = [];
    for (const frac of [0, 0.3, 0.5, 0.7, 1]) seen.push(await holdAt(page, WALK, frac));
    const order = seen.map((s) => s.step);
    check(
      order[0] === 1 && order.at(-1) === 5 && seen[0].steps === 5 && order.every((n, i) => i === 0 || n >= order[i - 1]) && new Set(order).size >= 4,
      `scrolling walks the steps in order (${order.join(', ')} of ${seen[0].steps})`,
    );
    check(seen.every((s) => Math.abs(s.top) <= 2), `the walkthrough stays put meanwhile (offsets ${seen.map((s) => s.top).join(', ')}px)`);
    await letsGo(page, WALK, 'walkthrough');

    // Next and Back walk through the steps. The step shown follows the scroll position and each
    // press moves the page, so start from step 1 and let the page come to rest every time.
    await holdAt(page, WALK, 0);
    await page.click('#framework-tabs-tab-0');
    await settle(page);
    await page.click('#framework-tabs [data-tabs-next]');
    await settle(page);
    check(await page.isVisible('#framework-tabs-panel-1'), 'Next shows step 2');
    check((await page.textContent('#framework-tabs [data-tabs-count]')) === '2', 'the step counter reads 2');
    await page.click('#framework-tabs [data-tabs-prev]');
    await settle(page);
    check(await page.isVisible('#framework-tabs-panel-0'), 'Back returns to step 1');
    // Next hides itself on the last step, so focus moves to Back instead of being lost.
    await page.focus('#framework-tabs [data-tabs-next]');
    const stepCount = await page.locator('#framework-tabs [role="tab"]').count();
    for (let i = 1; i < stepCount; i++) {
      await page.keyboard.press('Enter');
      await settle(page);
    }
    const handedTo = await page.evaluate(() => document.activeElement?.matches('#framework-tabs [data-tabs-prev]'));
    check(handedTo === true, 'Next hands focus to Back on the last step');
    // Next leaves the newly shown step on screen, below the header.
    await page.click('#framework-tabs-tab-1');
    await settle(page);
    await page.click('#framework-tabs [data-tabs-next]');
    await settle(page);
    const stepAt = await page.evaluate(() => {
      const panel = document.querySelector('#framework-tabs-panel-2');
      return {
        shown: !panel.hidden,
        top: panel.getBoundingClientRect().top,
        header: document.getElementById('site-header').getBoundingClientRect().bottom,
        screen: window.innerHeight,
      };
    });
    check(
      stepAt.shown && stepAt.top >= stepAt.header - 1 && stepAt.top < stepAt.screen * 0.6,
      `Next leaves step 3 on screen below the header (${Math.round(stepAt.top)}px, header ${Math.round(stepAt.header)}px)`,
    );
    // The arrow keys move between the steps, and the page moves with them.
    await page.focus('#framework-tabs-tab-2');
    await page.keyboard.press('ArrowDown');
    await settle(page);
    const down = await held(page, WALK);
    await page.keyboard.press('Home');
    await settle(page);
    const home = await held(page, WALK);
    check(down.step === 4 && home.step === 1 && home.y < down.y && Math.abs(home.top) <= 2, `the walkthrough answers the keys (ArrowDown step ${down.step}, Home step ${home.step})`);
  });
}

await part("Keeping the reader's place on /roadmap", { viewport: WIDE }, async (page) => {
  // A window that changes size changes how tall the held sections are; the card on screen has
  // to stay the same one.
  await go(page, '/roadmap');
  const where = () =>
    page.evaluate(() => {
      const mid = window.innerHeight / 2;
      const section = Array.from(document.querySelectorAll('main section[id]')).find((x) => x.getBoundingClientRect().top <= mid && x.getBoundingClientRect().bottom >= mid);
      return { section: section?.id, card: document.querySelector('.roadmap-rail [data-rail-now]')?.textContent };
    });
  await holdAt(page, '.roadmap-rail', 0.5);
  const placed = await where();
  await page.setViewportSize({ width: 1280, height: 900 });
  await settle(page);
  const narrower = await where();
  check(
    narrower.section === 'roadmap' && narrower.card === placed.card && placed.card !== '1',
    `a narrower window keeps the roadmap card on screen (card ${placed.card} -> ${narrower.card}, in #${narrower.section})`,
  );
  await page.setViewportSize({ width: 1440, height: 500 });
  await settle(page);
  const shorter = await where();
  check(shorter.section === 'roadmap', `a window too short to hold the row leaves the reader in the roadmap (#${shorter.section})`);
});

await part("Keeping the reader's place on /how-it-works", { viewport: WIDE }, async (page) => {
  await go(page, '/how-it-works');
  // Focus follows the open step while the page scrolls.
  await holdAt(page, WALK, 0);
  await page.click('#framework-tabs-tab-0');
  await settle(page);
  await page.focus('#framework-tabs-tab-0');
  await page.keyboard.press('PageDown');
  await settle(page);
  await page.keyboard.press('PageDown');
  await settle(page);
  const followed = await page.evaluate(() => ({
    focused: document.activeElement?.id,
    selected: document.querySelector('#framework-tabs [role="tab"][aria-selected="true"]')?.id,
  }));
  check(
    followed.focused === followed.selected && followed.selected !== 'framework-tabs-tab-0',
    `focus follows the open step while the page scrolls (focus on ${followed.focused}, open ${followed.selected})`,
  );
  const where = () =>
    page.evaluate(() => {
      const r = document.getElementById('framework').getBoundingClientRect();
      const mid = window.innerHeight / 2;
      return { here: r.top <= mid && r.bottom >= mid, step: document.querySelector('#framework-tabs [role="tab"][aria-selected="true"]')?.id };
    });
  await page.click('#framework-tabs-tab-2');
  await settle(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await settle(page);
  const narrower = await where();
  check(narrower.here && narrower.step === 'framework-tabs-tab-2', `a narrower window keeps the step (${narrower.step})`);
  // Switching on reduced motion lets go of the page without losing the step.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settle(page);
  const calmed = await where();
  const loose = !(await held(page, WALK)).pinned;
  check(loose && calmed.here && calmed.step === 'framework-tabs-tab-2', `switching on reduced motion lets go of the page and keeps the step (${calmed.step})`);
});

// ---------- Reduced motion ----------
await part('Reduced motion', { viewport: WIDE, reducedMotion: 'reduce' }, async (page) => {
  // Nothing holds the page (the rows are plain swipe rows), and nothing waits to be shown.
  for (const path of PAGES) {
    await go(page, path);
    const calm = await page.evaluate(() => ({
      held: document.querySelectorAll('.is-pinned, .is-curtain').length,
      stuck: Array.from(document.querySelectorAll('[data-rail-track]')).filter((t) => ['hidden', 'visible', 'clip'].includes(getComputedStyle(t).overflowX)).length,
      dim: Array.from(document.querySelectorAll('[data-reveal], [data-lit], .hw, .lit-w')).filter((el) => getComputedStyle(el).opacity !== '1').length,
    }));
    check(calm.held === 0 && calm.stuck === 0 && calm.dim === 0, `reduced motion on ${path}: nothing holds the page (${calm.held}), the rows can be swiped, nothing starts hidden (${calm.dim})`);
  }
  await go(page, '/');
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector('.marquee-track')).animationName);
  check(anim === 'none', `reduced motion: the band does not move (${anim})`);

  // The roadmap's cards differ in width. The arrow keys still move one card at a time and
  // reach the end of the row.
  await go(page, '/roadmap');
  const roadTrack = page.locator('.roadmap-rail [data-rail-track]');
  await roadTrack.focus();
  const roadLefts = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('ArrowRight');
    await settle(page);
    roadLefts.push(await roadTrack.evaluate((t) => Math.round(t.scrollLeft)));
  }
  const roadEnd = await roadTrack.evaluate((t) => Math.round(t.scrollWidth - t.clientWidth));
  check(
    roadLefts.at(-1) >= roadEnd - 2 && new Set(roadLefts).size >= 3,
    `arrow keys walk the roadmap card by card to its end (${[...new Set(roadLefts)].join(', ')} of ${roadEnd}px)`,
  );

  // The walkthrough is a plain set of tabs.
  await go(page, '/how-it-works');
  await page.click('#framework-tabs [data-tabs-next]');
  await settle(page);
  const plain = await held(page, WALK);
  await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }));
  await settle(page);
  const scrolled = await held(page, WALK);
  check(plain.step === 2 && scrolled.step === 2, `reduced motion: Next opens step 2 and scrolling does not change it (${plain.step}, ${scrolled.step})`);
});

// ---------- Tabs, bubbles, filter, dial, goals ----------
await part('Tabs and swipe rows on /code', { viewport: WIDE }, async (page) => {
  await go(page, '/code');
  await page.click('#open-source-tabs-tab-1');
  check(await page.isVisible('#open-source-tabs-panel-1'), 'tab 2 panel shows on click');
  check(await page.isHidden('#open-source-tabs-panel-0'), 'tab 1 panel hides');
  await page.focus('#open-source-tabs-tab-1');
  await page.keyboard.press('ArrowRight');
  check((await page.isVisible('#open-source-tabs-panel-2')) && (await page.locator('#open-source .shot').first().isVisible()), 'tabs move with arrow keys, to the terminal screenshots');
  // The last tab holds the documents, in a row that is swiped.
  await page.click('#open-source-tabs [role="tab"]:last-child');
  check(await page.locator('#open-source .doc').first().isVisible(), 'documents tab shows the document cards');
  await settle(page);
  await page.click('.docs-rail [data-rail-next]');
  await settle(page);
  const docs = await page.locator('.docs-rail [data-rail-track]').evaluate((t) => t.scrollLeft);
  check(docs > 50, `the arrow scrolls the documents sideways (${Math.round(docs)}px)`);
});

await part('Detail bubbles', { viewport: WIDE }, async (page) => {
  const bubbles = [
    ['/', 'result-more-1', () => holdAt(page, '.results-rail', 0)],
    ['/impact', 'impact-more-1'],
    ['/how-it-works', 'fw-symbols'],
    ['/about', 'mission-full'],
  ];
  for (const [path, id, ready] of bubbles) {
    await go(page, path);
    await ready?.();
    const btn = `[popovertarget="${id}"][data-bubble-btn]`;
    await page.click(btn);
    const inView = await until(
      page,
      (id) => {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        return el.matches(':popover-open') && r.width > 100 && r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth && el.textContent.trim().length > 20;
      },
      id,
    );
    check(inView, `a detail bubble opens on screen with its text (${path}, ${id})`);
    await page.keyboard.press('Escape');
    const closed = await until(page, ([id, btn]) => !document.getElementById(id).matches(':popover-open') && document.activeElement === document.querySelector(btn), [id, btn]);
    check(closed, 'Escape closes the bubble and returns focus to its button');
  }
  // A bubble closes once its button has travelled out of the row.
  await go(page, '/');
  await holdAt(page, '.results-rail', 0.03);
  await page.click('[popovertarget="result-more-1"]');
  const isOpen = () => document.getElementById('result-more-1').matches(':popover-open');
  const opened = await until(page, isOpen);
  await page.mouse.wheel(0, 700);
  const left = await until(page, () => !document.getElementById('result-more-1').matches(':popover-open'));
  check(opened && left, 'a bubble closes when its button travels out of the row');
});

await part('Roadmap filter', { viewport: WIDE }, async (page) => {
  // Pressing a status hides the lines of the others and says how many are left; pressing it
  // again or pressing All shows everything.
  await go(page, '/roadmap');
  const roadmapState = () =>
    page.evaluate(() => {
      const lines = Array.from(document.querySelectorAll('#roadmap [data-state]'));
      const shown = (el) => getComputedStyle(el).display !== 'none';
      return {
        total: lines.length,
        done: lines.filter((el) => el.dataset.state === 'done').length,
        shownDone: lines.filter((el) => el.dataset.state === 'done' && shown(el)).length,
        shownOther: lines.filter((el) => el.dataset.state !== 'done' && shown(el)).length,
        shownAll: lines.filter(shown).length,
        live: document.querySelector('#roadmap [data-roadmap-live]')?.textContent ?? '',
        empties: Array.from(document.querySelectorAll('#roadmap [data-empty]')).filter(shown).length,
      };
    });
  await page.click('#roadmap [data-filter="done"]');
  check((await page.getAttribute('#roadmap [data-filter="done"]', 'aria-pressed')) === 'true', 'roadmap filter button is pressed');
  let rs = await roadmapState();
  check(rs.done > 0 && rs.shownOther === 0 && rs.shownDone === rs.done, `roadmap filter hides the other lines (${rs.shownDone} shown, ${rs.shownOther} others left)`);
  check(rs.live === `Showing ${rs.done} done items`, `roadmap filter says what it shows: "${rs.live}"`);
  await page.click('#roadmap [data-filter="done"]');
  rs = await roadmapState();
  check(rs.shownAll === rs.total, `pressing the status again shows all (${rs.shownAll}/${rs.total})`);
  await page.click('#roadmap [data-filter="planned"]');
  rs = await roadmapState();
  check(rs.empties > 0, `a phase with no planned lines says so (${rs.empties})`);
  await page.click('#roadmap [data-filter="all"]');
  rs = await roadmapState();
  check(rs.shownAll === rs.total && rs.empties === 0 && rs.live === `Showing all ${rs.total} items`, `All shows everything again: "${rs.live}"`);
  check((await page.getAttribute('#roadmap [data-filter="all"]', 'aria-pressed')) === 'true', 'All is pressed again');
});

await part('The privacy dial', { viewport: WIDE }, async (page) => {
  // The dial is the second step of the walkthrough.
  await go(page, '/how-it-works');
  await page.click('#framework-tabs-tab-1');
  await settle(page);
  await page.focus('#eps-range');
  const before = await page.inputValue('#eps-range');
  const errBefore = await page.textContent('[data-readout="error"]');
  // 60 steps of 0.002 decades each: enough for a readout with one decimal to change.
  for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowRight');
  const after = await page.inputValue('#eps-range');
  const vt = await page.getAttribute('#eps-range', 'aria-valuetext');
  check(Number(after) > Number(before), `slider arrow keys move the value (${before} -> ${after})`);
  check(/^epsilon [\d.]+, /.test(vt ?? '') && !vt.startsWith('epsilon 1.0,'), `slider aria-valuetext updates: "${vt}"`);
  const errText = await page.textContent('[data-readout="error"]');
  check(errText?.startsWith('±') && errText !== errBefore, `slider readout updates: ${errBefore?.trim()} -> ${errText?.trim()}`);
  const bars = () => page.evaluate(() => Array.from(document.querySelectorAll('.released-bar')).map((b) => b.getAttribute('height')).join());
  const drawn = await bars();
  await page.click('[data-redraw]');
  check((await bars()) !== drawn, 'the first press of "Draw again" after moving the dial draws new counts');
  const second = await bars();
  await page.click('[data-redraw]');
  check((await bars()) !== second, 'and so does the next press');
});

await part('UN goals', { viewport: WIDE }, async (page) => {
  await go(page, '/impact');
  // The buttons and the cards show the UN's own icons.
  await holdAt(page, '#goals-rail', 1);
  const icons = (sel) =>
    page.evaluate(async (sel) => {
      const imgs = Array.from(document.querySelectorAll(sel));
      await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
      return imgs.map((img) => ({ alt: img.alt, w: img.naturalWidth, h: img.naturalHeight, box: [img.offsetWidth, img.offsetHeight] }));
    }, sel);
  const goals = ['Goal 3: Good Health and Well-being', 'Goal 4: Quality Education', 'Goal 9: Industry, Innovation and Infrastructure', 'Goal 16: Peace, Justice and Strong Institutions', 'Goal 17: Partnerships for the Goals'];
  for (const [what, sel, count] of [
    ['jump buttons', '#goals .goal-chip img', await page.locator('#goals .goal-chip').count()],
    ['goal cards', '#goals .goal .goal-icon img', await page.locator('#goals .goal').count()],
  ]) {
    const seen = await icons(sel);
    check(count === 5 && seen.map((i) => i.alt).join('|') === goals.join('|'), `the five ${what} show the goals' icons (${count}: ${seen.map((i) => i.alt.split(':')[0]).join(', ')})`);
    check(
      seen.length > 0 && seen.every((i) => i.w > 0 && i.w === i.h && i.box[0] > 0 && i.box[0] === i.box[1]),
      `the icons of the ${what} are square and not squeezed (${[...new Set(seen.map((i) => `${i.w}x${i.h} at ${i.box.join('x')}`))].join(', ')})`,
    );
  }
  // A goal button jumps to its card.
  await holdAt(page, '#goals-rail', 0);
  const lastGoal = '[data-rail-go="4"][data-rail-target="goals-rail"]';
  await page.click(lastGoal);
  await settle(page);
  const current = await page.evaluate(() => Array.from(document.querySelectorAll('.goal-chip[aria-current="true"]')).map((b) => b.dataset.railGo));
  check(current.join() === '4', `goal button jumps to its card and is the one marked (${current.join() || 'none'})`);
  const lastInRow = await page.evaluate(() => {
    const row = document.querySelector('#goals-rail [data-rail-track]').getBoundingClientRect();
    const card = Array.from(document.querySelectorAll('#goals-rail .goal')).pop().getBoundingClientRect();
    return card.left >= row.left - 4 && card.right <= row.right + 4;
  });
  check(lastInRow, 'the last goal card lies inside the row after the jump');
  // What the UN asks of anyone who shows its icons.
  const credit = await page.evaluate(() => {
    const words =
      'The content of this publication has not been approved by the United Nations and does not reflect the views of the United Nations or its officials or Member States.';
    const p = Array.from(document.querySelectorAll('main p')).find((el) => el.textContent.replace(/\s+/g, ' ').includes(words));
    const link = document.querySelector('main a[href="https://www.un.org/sustainabledevelopment/"]');
    return { words: Boolean(p?.checkVisibility()), link: Boolean(link?.checkVisibility()) };
  });
  check(credit.words, "the UN's required sentence is on the page");
  check(credit.link, 'the page links to un.org/sustainabledevelopment');
});

// ---------- Motion ----------
await part('Numbers that count up', { viewport: WIDE }, async (page) => {
  // Notes every text a counting number shows, from the first frame.
  await page.addInitScript(() => {
    const seen = new Map();
    window.__counted = seen;
    new MutationObserver((records) => {
      for (const r of records) {
        const el = (r.target.nodeType === 1 ? r.target : r.target.parentElement)?.closest?.('[data-countup]');
        if (el) seen.set(el, (seen.get(el) ?? new Set()).add(el.textContent.trim()));
      }
    }).observe(document, { childList: true, characterData: true, subtree: true });
  });
  for (const [path, count] of [
    ['/', 5],
    ['/impact', 4],
  ]) {
    await go(page, path);
    // Go past every number: down the page, and along the held row on the home page.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 400) {
      // A few frames for the held row to follow and for the numbers to be noticed.
      await page.evaluate(async (y) => {
        window.scrollTo({ top: y, behavior: 'instant' });
        for (let i = 0; i < 5; i++) await new Promise((r) => requestAnimationFrame(r));
      }, y);
    }
    // The numbers as they were sent, before any script ran.
    const sent = await page.evaluate(async () => {
      const doc = new DOMParser().parseFromString(await (await fetch(location.href)).text(), 'text/html');
      return Array.from(doc.querySelectorAll('[data-countup]')).map((el) => el.textContent.trim());
    });
    const right = await until(page, (sent) => Array.from(document.querySelectorAll('[data-countup]')).every((el, i) => el.textContent.trim() === sent[i]), sent);
    const counted = await page.evaluate(
      (sent) => Array.from(document.querySelectorAll('[data-countup]')).filter((el, i) => Array.from(window.__counted.get(el) ?? []).some((t) => t !== sent[i])).length,
      sent,
    );
    check(sent.length === count && counted === count && right, `${path}: ${counted} of ${sent.length} numbers count up and end on their values (${sent.join(', ')})`);
  }
});

await part('Statements that light up', { viewport: WIDE }, async (page) => {
  for (const [path, sel, name] of [
    ['/about', '#about [data-lit]', 'the founder statement'],
    ['/about', '#mission [data-lit]', 'the mission'],
    ['/', '#about [data-lit]', 'the closing line'],
  ]) {
    await go(page, path);
    const lit = [];
    // The statement low on the screen, then half way up, then well past the middle (or, near
    // the foot of the page, as far as the page goes).
    for (const at of [0.95, 0.6, 0.1]) {
      await page.evaluate(
        ({ sel, at }) => {
          const el = document.querySelector(sel);
          window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - window.innerHeight * at, behavior: 'instant' });
        },
        { sel, at },
      );
      await settle(page);
      lit.push(await page.evaluate((sel) => document.querySelectorAll(`${sel} .lit-w.is-lit`).length, sel));
    }
    const words = await page.locator(`${sel} .lit-w`).count();
    check(words > 3 && lit[0] < words / 2 && lit[1] >= lit[0] && lit[2] === words, `${name} on ${path} lights up word by word (${lit.join(', ')} of ${words} words)`);
  }
});

await part('Headings and blocks that come in', { viewport: WIDE }, async (page) => {
  await go(page, '/');
  // A heading shows its own words from the first frame: nothing stands in for its letters.
  const steady = await page.evaluate(async () => {
    const h = document.querySelector('#framework h2');
    const words = h.textContent;
    h.scrollIntoView({ block: 'center', behavior: 'instant' });
    let changes = 0;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      if (h.textContent !== words) changes++;
    }
    return changes;
  });
  check(steady === 0, `a heading keeps its words while it comes in (${steady} changed frames)`);

  // Headings below the first screen come in word by word: their words are wrapped and hidden,
  // and they are let in once the heading has been scrolled to.
  for (const path of ['/', '/impact', '/about', '/research']) {
    await go(page, path);
    const heads = await page.evaluate(() => {
      window.__heads = Array.from(document.querySelectorAll('.is-words'));
      return { count: window.__heads.length, waiting: window.__heads.filter((h) => !h.classList.contains('is-in') && getComputedStyle(h.querySelector('.hw')).opacity === '0').length };
    });
    const late = [];
    for (let i = 0; i < heads.count; i++) {
      await page.evaluate((i) => window.__heads[i].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
      const arrived = await until(page, (i) => Array.from(window.__heads[i].querySelectorAll('.hw')).every((w) => getComputedStyle(w).opacity === '1'), i);
      if (!arrived) late.push(await page.evaluate((i) => window.__heads[i].textContent.trim(), i));
    }
    check(heads.count > 0 && heads.waiting > 0 && late.length === 0, `${path}: ${heads.count} headings come in word by word and end fully shown${late.length ? ` (not "${late[0]}")` : ''}`);
  }

  // Every block that starts hidden is shown once it has been scrolled to.
  for (const [path, least] of [
    ['/', 6],
    ['/about', 5],
    ['/code', 1],
  ]) {
    await go(page, path);
    const count = await page.evaluate(() => (window.__blocks = Array.from(document.querySelectorAll('[data-reveal]'))).length);
    let left = 0;
    for (let i = 0; i < count; i++) {
      await page.evaluate((i) => window.__blocks[i].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
      if (!(await until(page, (i) => getComputedStyle(window.__blocks[i]).opacity === '1', i))) left++;
    }
    check(count >= least && left === 0, `${path}: ${count} blocks come in on scroll, ${left} still hidden after scrolling`);
  }

  // Reading progress line fills as the page scrolls.
  await go(page, '/research');
  await scrollTo(page, await page.evaluate(() => (document.documentElement.scrollHeight - window.innerHeight) / 2));
  const progress = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('[data-scroll-progress]')).transform).a);
  check(progress > 0.45 && progress < 0.55, `reading progress is about half way (${progress.toFixed(2)})`);
});

// ---------- Video ----------
await part('Intro video', { viewport: WIDE }, async (page) => {
  // Nothing is requested from YouTube until play is pressed, then the poster is replaced by
  // the no-cookie player.
  const ytRequests = [];
  page.on('request', (r) => {
    if (/youtube|ytimg|googlevideo/.test(r.url())) ytRequests.push(r.url());
  });
  await page.route(/youtube-nocookie\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>player</p>' }));
  await go(page, '/');
  await page.locator('#framework .video-facade').scrollIntoViewIfNeeded();
  await settle(page);
  check(ytRequests.length === 0, `no YouTube requests before play (${ytRequests.length})`);
  await page.click('#framework .video-facade');
  const src = await page.getAttribute('#framework [data-video] iframe', 'src');
  check(src?.startsWith('https://www.youtube-nocookie.com/embed/ez8MoY2MsYU') ?? false, `play inserts the no-cookie player: ${src}`);
  check((await page.locator('#framework .video-facade').count()) === 0, 'video poster is replaced by the player');
});

// ---------- Charts ----------
await part('Charts', { viewport: WIDE }, async (page) => {
  for (const [path, count] of [
    ['/', 1],
    ['/research', 8],
  ]) {
    await go(page, path);
    const figures = await page.evaluate(() => Array.from(document.querySelectorAll('figure.figure')).map((f) => f.id));
    const noTip = [];
    const noTable = [];
    for (const id of figures) {
      // A chart has a wide and a phone drawing; the one on screen takes the keys. The label
      // changes from one mark to the next.
      await page.locator(`#${id} .chart[tabindex="0"]:visible`).first().focus();
      const tip = () => page.evaluate(() => (document.getElementById('chart-tip')?.classList.contains('is-visible') ? document.getElementById('chart-tip').textContent : ''));
      const one = await tip();
      await page.keyboard.press('ArrowRight');
      const two = await tip();
      if (!one || !two || one === two) noTip.push(id);
      await page.click(`#${id} .view-data`);
      if (!(await page.isVisible(`#${id}-table`)) || (await page.getAttribute(`#${id} .view-data`, 'aria-expanded')) !== 'true') noTable.push(id);
    }
    check(figures.length === count && noTip.length === 0, `${path}: ${figures.length} chart(s) show a label on keyboard focus and move with the arrow keys${noTip.length ? `, not ${noTip.join(', ')}` : ''}`);
    check(figures.length === count && noTable.length === 0, `${path}: "View data" opens the table of each chart${noTable.length ? `, not ${noTable.join(', ')}` : ''}`);
  }
});

// ---------- Contact form ----------
await part('Contact form', { viewport: WIDE }, async (page) => {
  await go(page, '/#contact');
  const fill = async (message) => {
    await page.fill('#cf-name', 'Test Person');
    await page.fill('#cf-email', 'test@example.org');
    await page.selectOption('#cf-interest', 'Contributing');
    await page.fill('#cf-message', message);
    await page.click('#contact [data-submit]');
  };
  await page.click('#contact [data-submit]');
  check(await page.isVisible('#cf-name-err'), 'form shows inline validation errors');
  check((await page.getAttribute('#cf-name', 'aria-invalid')) === 'true', 'invalid field has aria-invalid');

  // Success (mocked network).
  await page.route('**/api/contact', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) }));
  await fill('Hello, I would like to help benchmark the framework.');
  check(await until(page, () => document.querySelector('#contact [data-status]')?.textContent?.includes('Thanks')), 'form success state shows the thank-you message');

  // Failure.
  await page.unroute('**/api/contact');
  await page.route('**/api/contact', (route) => route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'The message could not be sent right now.' }) }));
  await fill('Hello again, this one should fail on purpose.');
  await until(page, () => document.querySelector('#contact [data-status]')?.classList.contains('is-error'));
  const errState = await page.textContent('#contact [data-status]');
  check(errState?.includes('could not be sent'), `form error state shows: "${errState?.trim().slice(0, 80)}"`);

  // The real endpoint rejects bad input.
  await page.unroute('**/api/contact');
  const res = await page.evaluate(async () => {
    const fd = new FormData();
    fd.set('name', 'x');
    const r = await fetch('/api/contact', { method: 'POST', body: fd });
    return { status: r.status, body: await r.json() };
  });
  check(res.status === 422 && Boolean(res.body.fields?.email), 'server validation returns 422 with field errors');
});

// ---------- The look of every page ----------

// Color, capitals and typefaces, read from the page as it is. Large text (21 px or more) is in
// the serif and small text (under 19 px) in the sans, so two titles of one size never differ.
// Whatever is closed (tab panels, "more" lists, chart tables) is opened first and measured too.
const readLook = (page) =>
  page.evaluate(() => {
    document.querySelectorAll('main [hidden]').forEach((el) => el.removeAttribute('hidden'));
    document.querySelectorAll('main details').forEach((el) => (el.open = true));
    const describe = (el) => {
      const near = el.closest('[id]');
      const name = el.tagName.toLowerCase() + Array.from(el.classList, (c) => `.${c}`).join('');
      return el === near ? `${name}#${el.id}` : `${near ? `#${near.id} ` : ''}${name}`;
    };
    const first = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '');
    const ground = getComputedStyle(document.body).backgroundColor;
    const other = Array.from(document.querySelectorAll('main section'))
      .filter((s) => !['rgba(0, 0, 0, 0)', ground].includes(getComputedStyle(s).backgroundColor))
      .map(describe);
    const capitals = [];
    // Text by text, once each: a heading whose words are wrapped one by one counts as one.
    const wrong = new Map();
    let measured = 0;
    for (const el of document.querySelectorAll('body, body *')) {
      const cs = getComputedStyle(el);
      if (cs.textTransform === 'uppercase') capitals.push(describe(el));
      if (el.closest('svg, .katex, code, pre, kbd, script, style, noscript, [popover]')) continue;
      if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      measured++;
      const size = parseFloat(cs.fontSize);
      const serif = first(el).startsWith('Newsreader');
      if ((size >= 21 && !serif) || (size < 19 && serif)) {
        const whole = el.closest('.hw, .lit-w')?.parentElement ?? el;
        wrong.set(whole, `${describe(whole)} ${size}px ${first(el)} "${whole.textContent.trim().slice(0, 24)}"`);
      }
    }
    const loaded = (name) => Array.from(document.fonts).some((f) => f.family.includes(name) && f.status === 'loaded');
    const code = document.querySelector('main code');
    return {
      ground,
      other,
      capitals,
      wrong: Array.from(wrong.values()),
      measured,
      h1: first(document.querySelector('h1')),
      body: first(document.body),
      code: code && first(code),
      loaded: loaded('Newsreader') && loaded('Public Sans'),
      numbering: document.querySelectorAll('[data-hud], .hud, .chapter-bar').length,
    };
  });
const some = (list) => (list.length ? `: ${list.slice(0, 5).join('; ')}` : '');

for (const viewport of [WIDE, PHONE]) {
  await part(`The look of every page at ${viewport.width}px`, { viewport }, async (page) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`${new URL(page.url()).pathname} ${e.message}`));
    for (const path of PAGES) {
      await go(page, path);
      if (viewport === PHONE) await page.click('.menu-btn');
      const look = await readLook(page);
      const at = `${path} at ${viewport.width}px`;
      check(look.ground === 'rgb(249, 248, 246)' && look.other.length === 0, `${at}: one off-white page color (${look.ground}${some(look.other)})`);
      check(look.capitals.length === 0, `${at}: nothing is forced into capitals (${look.capitals.length}${some(look.capitals)})`);
      check(look.measured > 20 && look.wrong.length === 0, `${at}: large text is in the serif and small text in the sans (${look.wrong.length} of ${look.measured} not${some(look.wrong)})`);
      check(
        look.h1 === 'Newsreader Variable' && look.body === 'Public Sans Variable' && look.loaded && (!look.code || look.code === 'IBM Plex Mono'),
        `${at}: the typefaces are loaded and in use (${[look.h1, look.body, look.code].filter(Boolean).join(', ')})`,
      );
      if (look.numbering) check(false, `${at}: section numbers or a reading on the left edge are back (${look.numbering})`);
    }
    check(errors.length === 0, `no page throws a script error at ${viewport.width}px (${errors.length}${some(errors)})`);
  });
}

// ---------- Keyboard pass ----------
await part('Keyboard pass', { viewport: WIDE }, async (page) => {
  // Every element that takes focus gets a visible focus ring, and the Tab key reaches them all.
  for (const path of PAGES) {
    await go(page, path);
    const expected = await page.evaluate(() => {
      window.__seen = new Set();
      const sel = 'a[href], button:not([disabled]), input:not([type="hidden"]), select, textarea, summary, [tabindex]';
      window.__stops = Array.from(document.querySelectorAll(sel)).filter((el) => el.tabIndex >= 0 && el.checkVisibility({ visibilityProperty: true }) && !el.closest('.hp'));
      return window.__stops.length;
    });
    let ringed = 0;
    let visited = 0;
    for (let i = 0; i < expected * 2 + 20; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        if (window.__seen.has(el)) return { again: true };
        window.__seen.add(el);
        const cs = getComputedStyle(el);
        const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
        const shadow = cs.boxShadow && cs.boxShadow !== 'none';
        return {
          name: `${el.tagName.toLowerCase()}#${el.id}.${el.className?.baseVal ?? el.className} "${(el.textContent ?? '').trim().slice(0, 40)}"`,
          ring: ring || shadow || (el.tagName === 'INPUT' && el.type === 'range'),
        };
      });
      if (!info) break;
      if (info.again) continue;
      visited++;
      if (info.ring) ringed++;
      else console.log(`   no focus ring: ${info.name}`);
    }
    const missed = await page.evaluate(() => window.__stops.filter((el) => !window.__seen.has(el) && el.tabIndex >= 0 && el.checkVisibility()).map((el) => `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}"`));
    check(ringed === visited && visited > 15, `keyboard pass on ${path}: ${ringed}/${visited} focused elements show a ring`);
    check(missed.length === 0, `keyboard pass on ${path}: the Tab key reaches every control (${missed.length} of ${expected} missed${some(missed)})`);
  }
});

// ---------- Without scripts ----------
await part('Without scripts', { viewport: PHONE, javaScriptEnabled: false }, async (page) => {
  await page.goto(base + '/', { waitUntil: 'load' });
  const plain = () =>
    page.evaluate(() => ({
      names: Array.from(document.querySelectorAll('[data-wm-names] li[data-c]')).filter((li) => li.checkVisibility({ contentVisibilityAuto: true })).length,
      buttons: document.querySelectorAll('[data-wm] .wm-keys button, [data-wm-names] button').length,
      hidden: Array.from(document.querySelectorAll('[data-reveal], [data-lit], .hw')).filter((el) => getComputedStyle(el).opacity !== '1').length,
    }));
  const closed = await plain();
  await page.click('.wm-list > summary');
  let open = await plain();
  // The opening headline's entrance is a style of its own and takes about a second.
  for (const end = Date.now() + 3000; open.hidden && Date.now() < end; ) open = await plain();
  check(
    closed.names === 0 && open.names === 40 && open.buttons === 0,
    `without scripts the privacy map key is plain and its closed list opens to 40 names as text (${closed.names} -> ${open.names} names, ${open.buttons} buttons)`,
  );
  check(open.hidden === 0, `without scripts nothing on the home page stays hidden (${open.hidden})`);
  await page.goto(base + '/how-it-works', { waitUntil: 'load' });
  const panels = await page.evaluate(() => Array.from(document.querySelectorAll('#framework-tabs [role="tabpanel"]')).filter((p) => p.checkVisibility() && p.offsetHeight > 50).length);
  check(panels === 5, `without scripts all five steps are shown (${panels})`);
});

// ---------- Phones ----------
for (const viewport of [PHONE, SMALL_PHONE]) {
  const size = `${viewport.width}x${viewport.height}`;
  await part(`Phone, ${size}`, { viewport }, async (page) => {
    for (const path of PAGES) {
      await go(page, path);
      // The page cuts off whatever sticks out at its side, so the width it reports is not
      // enough: look for the elements themselves, unless a box of their own scrolls or clips them.
      const wide = await page.evaluate(() => {
        const screen = document.documentElement.clientWidth;
        const contained = (el) => {
          for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflowX !== 'visible') return true;
          return false;
        };
        const out = Array.from(document.querySelectorAll('body *'))
          .filter((el) => !el.closest('svg svg, svg *, .visually-hidden, .skip-link, .hp, .chart-tip') && el.checkVisibility())
          .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().right > screen + 1 && !contained(el))
          .map((el) => `${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} to ${Math.round(el.getBoundingClientRect().right)}px`);
        window.scrollTo({ left: 200, behavior: 'instant' });
        return { width: document.documentElement.scrollWidth, moved: window.scrollX, out };
      });
      check(wide.width <= viewport.width && wide.moved === 0 && wide.out.length === 0, `${path} has no horizontal scroll at ${viewport.width}px (width ${wide.width}, ${wide.out.length} past the edge${some(wide.out)})`);
    }

    await go(page, '/');
    check((await page.isHidden('.primary-nav')) && (await page.isVisible('.menu-btn')), 'the header links are behind the menu button');
    await page.click('.menu-btn');
    check(await page.isVisible('#mobile-menu'), 'mobile menu opens');
    check((await page.getAttribute('.menu-btn', 'aria-expanded')) === 'true', 'menu button aria-expanded true');
    const entries = await page.evaluate(() => Array.from(document.querySelectorAll('#mobile-menu a')).filter((a) => a.checkVisibility()).map((a) => a.getAttribute('href')));
    check(
      entries.slice(0, 6).join() === [...NAV.map(([, href]) => href), '/impact', '/code'].join() && entries.length === 7 && entries[6].startsWith('https://github.com/'),
      `the menu lists the six pages and GitHub (${entries.join(', ')})`,
    );
    // Focus trap: it starts on the first link, and tabbing from the last item wraps to the
    // menu button, and back.
    const active = () => page.evaluate(() => document.activeElement?.getAttribute('href') ?? document.activeElement?.className ?? '');
    const start = await active();
    const items = await page.locator('#mobile-menu a, #mobile-menu button').count();
    for (let i = 0; i < items; i++) await page.keyboard.press('Tab');
    const wrapped = await active();
    await page.keyboard.press('Shift+Tab');
    const backwards = await active();
    check(start === entries[0] && wrapped.includes('menu-btn') && backwards === entries.at(-1), `focus stays inside the menu (starts on ${start}, wraps to ${wrapped}, back to ${backwards})`);
    await page.keyboard.press('Escape');
    check((await page.isHidden('#mobile-menu')) && (await active()).includes('menu-btn'), 'Escape closes the menu and returns focus to its button');

    // Opening the menu far down the page leaves the page where it was. The press goes to the
    // button's place on screen, because `click` would first scroll the button into view.
    await scrollTo(page, 9000);
    const restedAt = await page.evaluate(() => Math.round(window.scrollY));
    const menuBtn = await page.locator('.menu-btn').boundingBox();
    await page.mouse.click(menuBtn.x + menuBtn.width / 2, menuBtn.y + menuBtn.height / 2);
    await settle(page);
    const opened = await page.evaluate(() => ({
      y: Math.round(window.scrollY),
      open: !document.getElementById('mobile-menu').hidden,
      header: Math.round(document.getElementById('site-header').getBoundingClientRect().top),
    }));
    await page.mouse.move(viewport.width / 2, 500);
    await page.mouse.wheel(0, 600);
    await settle(page);
    const behind = await page.evaluate(() => Math.round(window.scrollY));
    check(
      restedAt > 5000 && opened.open && Math.abs(opened.y - restedAt) <= 2 && opened.header === 0 && Math.abs(behind - restedAt) <= 2,
      `the menu opens over the page without moving it (scroll ${restedAt} -> ${opened.y}, ${behind} after a wheel turn over the menu)`,
    );

    // A tapped link goes to its page, where its entry is marked and the menu is closed.
    for (const href of ['/research', '/impact', '/code']) {
      if (await page.isHidden('#mobile-menu')) await page.click('.menu-btn');
      const [res] = await Promise.all([page.waitForNavigation(), page.click(`#mobile-menu a[href="${href}"]`)]);
      const marked = await page.evaluate(() => Array.from(document.querySelectorAll('#mobile-menu [aria-current="page"]')).map((a) => a.getAttribute('href')).join());
      check(
        res?.status() === 200 && new URL(page.url()).pathname === href && marked === href && (await page.isHidden('#mobile-menu')),
        `a tapped menu link goes to ${new URL(page.url()).pathname}, where only its entry is marked (${marked})`,
      );
    }
  });
}

await browser.close();
if (failures) {
  console.error(`\n${failures} of ${total} check(s) failed`);
  process.exit(1);
}
console.log(`\nall ${total} checks passed`);
