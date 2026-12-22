// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Behaviour checks against a running preview: nav links and hash updates, the mobile menu,
// keyboard focus rings, the slider's arrow keys, chart keyboard tooltips, the privacy map,
// the plain layout (no tabs, card rows, pop-up boxes, label lines or moving band, and
// nothing that holds the page while it scrolls), the fade-in with and without motion, and
// the contact form's validation, success and error states (with the network call mocked).
// Usage: node scripts/e2e.mjs [baseUrl]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] ?? 'http://localhost:4321';
let failures = 0;
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures++;
};

// Waits until the page has stopped scrolling.
const settle = (page) =>
  page.evaluate(async () => {
    let last = -1;
    for (let same = 0; same < 5; ) {
      await new Promise((r) => setTimeout(r, 100));
      same = window.scrollY === last ? same + 1 : 0;
      last = window.scrollY;
    }
  });

const browser = await chromium.launch();

// ---------- Desktop ----------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + '/', { waitUntil: 'networkidle' });

  // Nav links land with the heading visible below the header and the hash updates.
  const ids = ['results', 'problem', 'framework', 'research', 'roadmap', 'impact', 'community', 'about', 'open-source'];
  for (const id of ids) {
    await page.click(`.primary-nav a[data-nav="${id}"]`);
    await settle(page);
    const r = await page.evaluate((id) => {
      const h = document.querySelector(`#${id} h2`);
      const header = document.getElementById('site-header').getBoundingClientRect();
      const b = h.getBoundingClientRect();
      return { top: b.top, headerBottom: header.bottom, hash: location.hash };
    }, id);
    check(r.top >= r.headerBottom - 1 && r.top < 400, `nav "${id}": heading at ${Math.round(r.top)}px, below header (${Math.round(r.headerBottom)}px)`);
    check(r.hash === `#${id}`, `nav "${id}": hash is ${r.hash}`);
  }

  // Current-section marking.
  await page.click('.primary-nav a[data-nav="roadmap"]');
  await page.waitForTimeout(900);
  check((await page.getAttribute('.primary-nav a[data-nav="roadmap"]', 'aria-current')) === 'true', 'current section marked in nav');

  // Framework: the five steps are all on the page at once, one under the other.
  const steps = await page.evaluate(() => {
    const panels = Array.from(document.querySelectorAll('#framework .fw-panel'));
    const tops = panels.map((el) => el.getBoundingClientRect().top);
    return { count: panels.length, shown: panels.filter((el) => el.offsetParent !== null).length, inOrder: tops.every((t, i) => i === 0 || t > tops[i - 1]) };
  });
  check(steps.count === 5 && steps.shown === 5 && steps.inOrder, `the framework shows its five steps one under the other (${steps.shown} of ${steps.count} shown)`);

  // Slider arrow keys.
  await page.locator('#eps-range').scrollIntoViewIfNeeded();
  await settle(page);
  await page.focus('#eps-range');
  const before = await page.inputValue('#eps-range');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const after = await page.inputValue('#eps-range');
  const vt = await page.getAttribute('#eps-range', 'aria-valuetext');
  check(Number(after) > Number(before), `slider arrow keys move the value (${before} -> ${after})`);
  check(/^epsilon [\d.]+, /.test(vt ?? ''), `slider aria-valuetext updates: "${vt}"`);
  const errText = await page.textContent('[data-readout="error"]');
  check(errText?.startsWith('±'), `slider readout updates: ${errText?.trim()}`);
  await page.click('[data-redraw]');

  // Hero demo toggle.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(200);
  await page.click('.toggle-btn[data-mode="without"]');
  check((await page.getAttribute('.toggle-btn[data-mode="without"]', 'aria-pressed')) === 'true', 'hero demo toggle sets aria-pressed');
  check(await page.locator('[data-hero-demo].is-without').count() === 1, 'hero demo fades the You dot');

  // Nothing is behind a tab, a card row, a pop-up box or a filter, and there is no label line
  // and no moving band.
  const hidden = await page.evaluate(() => ({
    widgets: document.querySelectorAll('[role="tab"], [role="tablist"], [role="tabpanel"], [popover], [data-rail], [data-filter], [data-marquee-toggle], .chapter-bar, .frame-bar').length,
    studies: Array.from(document.querySelectorAll('#research .study')).filter((el) => el.offsetParent !== null).length,
    charts: Array.from(document.querySelectorAll('#research .study .chart-wide, #research .study .chart:not(.chart-compact)')).filter((el) => el.getBoundingClientRect().width > 0).length,
    blockers: document.querySelector('#stakes .blockers')?.offsetParent !== null && document.querySelector('#stakes .cost')?.offsetParent !== null,
  }));
  check(hidden.widgets === 0, `no tabs, card rows, pop-up boxes, filters, label lines or band (${hidden.widgets} found)`);
  check(hidden.studies === 3 && hidden.charts >= 3, `the three studies are all shown with their charts (${hidden.studies} studies, ${hidden.charts} charts)`);
  check(hidden.blockers, 'the cost and the three blockers are both shown');

  // Privacy map: it starts with the three groups that have no law in force listed, and the
  // key's toggles add or remove a group from the map and the list.
  const mapNames = () =>
    page.evaluate(() => Array.from(document.querySelectorAll('[data-wm-names] button[data-c]')).filter((b) => b.offsetParent).length);
  check((await mapNames()) === 40, `privacy map lists the 40 countries with no law in force (${await mapNames()})`);
  await page.click('[data-wm] button.wm-k[data-g="law"]');
  check((await page.getAttribute('[data-wm] button.wm-k[data-g="law"]', 'aria-pressed')) === 'true', 'privacy map key entry is a pressed toggle');
  check((await mapNames()) === 195, `pressing "Law in force" adds its countries to the list (${await mapNames()})`);
  await page.click('[data-wm] button.wm-k[data-g="law"]');
  check((await mapNames()) === 40, 'pressing it again takes them away');
  // Pointing at a country on the map names it in the label by the pointer.
  await page.locator('[data-wm-box]').scrollIntoViewIfNeeded();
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
  // The figure's headline comes from the same data as the map.
  const headline = await page.evaluate(() => document.querySelector('#problem [data-wm]')?.textContent.replace(/\s+/g, ' ') ?? '');
  check(/19%/.test(headline) && /38 of 195/.test(headline), 'privacy map headline reads 19%, 38 of 195');
  // The arrow keys move between the names, which are one stop for the Tab key.
  await page.keyboard.press('End');
  const lastName = await page.evaluate(() => ({
    focused: document.activeElement?.textContent,
    stops: document.querySelectorAll('[data-wm-names] button[data-c][tabindex="0"]').length,
  }));
  check(lastName.focused === 'Holy See' && lastName.stops === 1, `End moves to the last listed name, one Tab stop in the list ("${lastName.focused}", ${lastName.stops})`);
  // A heading shows its own words from the first frame: nothing stands in for its letters.
  const steady = await page.evaluate(async () => {
    const h = document.querySelector('#impact h2');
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

  // The goals, the roadmap and the documents are plain lists: every item is shown, and
  // nothing scrolls sideways inside the page.
  const lists = await page.evaluate(() => {
    const shown = (sel) => Array.from(document.querySelectorAll(sel)).filter((el) => el.offsetParent !== null).length;
    const wide = Array.from(document.querySelectorAll('#community .goals, #roadmap .phases, #roadmap .streams, #results .numbers, #open-source .doc-list')).filter(
      (el) => el.scrollWidth > el.clientWidth + 1,
    ).length;
    return {
      goals: shown('#community .goal'),
      lines: shown('#roadmap .phase-items li'),
      streams: shown('#roadmap .ws'),
      numbers: shown('#results .number'),
      docs: shown('#open-source .doc'),
      wide,
    };
  });
  check(lists.goals === 5, `all five goals are shown (${lists.goals})`);
  check(lists.lines === 17 && lists.streams === 4, `every roadmap line and workstream is shown (${lists.lines} lines, ${lists.streams} workstreams)`);
  check(lists.numbers === 4, `the four measured numbers are shown in one row (${lists.numbers})`);
  check(lists.docs === 7, `the seven documents are listed (${lists.docs})`);
  check(lists.wide === 0, `no list scrolls sideways (${lists.wide})`);
  // Each measured number links to its conditions on the research page.
  const condLinks = await page.evaluate(() => Array.from(document.querySelectorAll('#results .number-links a')).filter((a) => a.getAttribute('href') === '/research#headline-numbers').length);
  check(condLinks === 4, `each number links to its conditions (${condLinks})`);

  // Colors: one page color. Every section has the body's own background, which is an
  // off-white and not pure white.
  const grounds = await page.evaluate(() => {
    const bg = (el) => getComputedStyle(el).backgroundColor;
    const sections = Array.from(document.querySelectorAll('main section[id][data-chapter-name]'));
    return { body: bg(document.body), other: sections.filter((s) => bg(s) !== bg(document.body)).map((s) => s.id), count: sections.length };
  });
  check(
    grounds.other.length === 0 && grounds.count === 13 && grounds.body === 'rgb(249, 248, 246)',
    `all ${grounds.count} sections share the page's off-white (${grounds.body}; others: ${grounds.other.join(', ') || 'none'})`,
  );
  // Type: headings in the serif, running text in the sans, code in the monospace, and no
  // text forced into capitals.
  const type = await page.evaluate(() => {
    const family = (sel) => getComputedStyle(document.querySelector(sel)).fontFamily.split(',')[0].replace(/["']/g, '');
    const forced = Array.from(document.querySelectorAll('body *')).filter((el) => getComputedStyle(el).textTransform === 'uppercase').length;
    return { h1: family('h1'), h2: family('main h2'), body: family('body'), code: family('main code'), forced };
  });
  check(
    type.h1 === 'Newsreader Variable' && type.h2 === 'Newsreader Variable' && type.body === 'Public Sans Variable' && type.code === 'IBM Plex Mono' && type.forced === 0,
    `serif headings, sans text, monospaced code, no forced capitals (${type.h1}; ${type.body}; ${type.code}; ${type.forced})`,
  );
  // The left-edge reading is gone.
  const hud = await page.evaluate(() => document.querySelectorAll('[data-hud], .hud').length);
  check(hud === 0, `no reading on the left edge (${hud})`);

  // Reading progress line fills as the page scrolls.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
  await page.waitForTimeout(300);
  const progress = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('[data-scroll-progress]')).transform).a);
  check(progress > 0.3 && progress < 0.7, `reading progress is about half way (${progress.toFixed(2)})`);

  // Chart keyboard tooltips.
  await page.focus('#fig-exp1-recall .chart');
  await page.keyboard.press('ArrowRight');
  const tipVisible = await page.evaluate(() => document.getElementById('chart-tip')?.classList.contains('is-visible'));
  check(Boolean(tipVisible), 'chart tooltip shows on keyboard focus');

  // View data toggle.
  await page.click('#fig-exp1-recall .view-data');
  check(await page.isVisible('#fig-exp1-recall-table'), '"View data" reveals the table');

  // Intro video: nothing is requested from YouTube until play is pressed,
  // then the facade is replaced by the no-cookie player.
  {
    const vpage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const ytRequests = [];
    vpage.on('request', (r) => {
      if (/youtube|ytimg|googlevideo/.test(r.url())) ytRequests.push(r.url());
    });
    await vpage.route(/youtube-nocookie\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>player</p>' }));
    await vpage.goto(base + '/', { waitUntil: 'networkidle' });
    check(ytRequests.length === 0, `no YouTube requests before play (${ytRequests.length})`);
    await vpage.click('#video .video-facade');
    const src = await vpage.getAttribute('#video iframe', 'src');
    check(src?.startsWith('https://www.youtube-nocookie.com/embed/ez8MoY2MsYU') ?? false, `play inserts the no-cookie player: ${src}`);
    check((await vpage.locator('#video .video-facade').count()) === 0, 'video poster is replaced by the player');
    await vpage.close();
  }

  // Fade-in: every block that starts hidden is shown once it has been scrolled to.
  {
    const rpage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await rpage.goto(base + '/', { waitUntil: 'networkidle' });
    const total = await rpage.evaluate(() => document.querySelectorAll('[data-reveal]').length);
    const left = await rpage.evaluate(async () => {
      const shown = (el) => el.offsetParent !== null;
      for (const el of Array.from(document.querySelectorAll('[data-reveal]')).filter(shown)) {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 120));
      }
      return Array.from(document.querySelectorAll('[data-reveal]:not(.is-in)')).filter(shown).length;
    });
    check(total > 5 && left === 0, `fade-in: ${total} blocks, ${left} still hidden after scrolling`);
    await rpage.close();

    // With reduced motion nothing starts hidden.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const still = await ctx.newPage();
    await still.goto(base + '/', { waitUntil: 'networkidle' });
    const dim = await still.evaluate(() => Array.from(document.querySelectorAll('[data-reveal]')).filter((el) => getComputedStyle(el).opacity !== '1').length);
    check(dim === 0, `reduced motion: no block starts hidden (${dim})`);
    await ctx.close();
  }

  // Keyboard pass: every focusable element gets a visible focus ring.
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const focusables = await page.evaluate(() => {
    const sel = 'a[href], button:not([disabled]), input:not([type="hidden"]), select, textarea, [tabindex="0"]';
    return Array.from(document.querySelectorAll(sel)).filter((el) => el.offsetParent !== null && !el.closest('.hp')).length;
  });
  let ringed = 0;
  let visited = 0;
  const seen = new Set();
  for (let i = 0; i < focusables + 20; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const key = `${el.tagName}#${el.id}.${el.className}|${el.getAttribute('href') ?? ''}|${(el.textContent ?? '').trim().slice(0, 40)}`;
      const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
      const shadow = cs.boxShadow && cs.boxShadow !== 'none';
      return { key, ring: ring || shadow || el.tagName === 'INPUT' && el.type === 'range' };
    });
    if (!info || seen.has(info.key)) {
      if (!info) break;
      continue;
    }
    seen.add(info.key);
    visited++;
    if (info.ring) ringed++;
    else console.log(`   no focus ring: ${info.key}`);
  }
  check(ringed === visited && visited > 20, `keyboard pass: ${ringed}/${visited} focused elements show a ring`);

  // Contact form: validation.
  await page.goto(base + '/#contact', { waitUntil: 'networkidle' });
  await page.click('[data-submit]');
  check(await page.isVisible('#cf-name-err'), 'form shows inline validation errors');
  check((await page.getAttribute('#cf-name', 'aria-invalid')) === 'true', 'invalid field has aria-invalid');

  // Contact form: success (mocked network).
  await page.route('**/api/contact', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) }));
  await page.fill('#cf-name', 'Test Person');
  await page.fill('#cf-email', 'test@example.org');
  await page.selectOption('#cf-interest', 'Contributing');
  await page.fill('#cf-message', 'Hello, I would like to help benchmark the framework.');
  await page.click('[data-submit]');
  await page.waitForFunction(() => document.querySelector('[data-status]')?.textContent?.includes('Thanks'));
  check(true, 'form success state shows the thank-you message');

  // Contact form: failure.
  await page.unroute('**/api/contact');
  await page.route('**/api/contact', (route) => route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'The message could not be sent right now.' }) }));
  await page.fill('#cf-name', 'Test Person');
  await page.fill('#cf-email', 'test@example.org');
  await page.selectOption('#cf-interest', 'Contributing');
  await page.fill('#cf-message', 'Hello again, this one should fail on purpose.');
  await page.click('[data-submit]');
  await page.waitForFunction(() => document.querySelector('[data-status]')?.classList.contains('is-error'));
  const errState = await page.textContent('[data-status]');
  check(errState?.includes('could not be sent'), `form error state shows: "${errState?.trim().slice(0, 80)}"`);

  // The real endpoint rejects bad input.
  await page.unroute('**/api/contact');
  const res = await page.evaluate(async () => {
    const fd = new FormData();
    fd.set('name', 'x');
    const r = await fetch('/api/contact', { method: 'POST', body: fd });
    return { status: r.status, body: await r.json() };
  });
  check(res.status === 422 && res.body.fields?.email, `server validation returns 422 with field errors`);
  await page.close();
}

// ---------- Nothing holds the page ----------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  // Scrolling moves every section by the same distance as the page: no section is held in
  // place, and the opening screen scrolls away like any other.
  const held = await page.evaluate(async () => {
    const sections = Array.from(document.querySelectorAll('main > section'));
    const sticky = Array.from(document.querySelectorAll('main *')).filter((el) => getComputedStyle(el).position === 'sticky' && !el.closest('table, .table-wrap, .toc')).length;
    const before = sections.map((el) => el.getBoundingClientRect().top + window.scrollY);
    window.scrollTo({ top: 1200, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 300));
    const after = sections.map((el) => el.getBoundingClientRect().top + window.scrollY);
    return {
      sticky,
      moved: before.filter((t, i) => Math.abs(t - after[i]) > 1).length,
      heroBottom: document.querySelector('[data-hero]').getBoundingClientRect().bottom,
      height: document.documentElement.scrollHeight,
    };
  });
  check(held.sticky === 0 && held.moved === 0, `no section holds the page while it scrolls (${held.sticky} sticky, ${held.moved} shifted)`);
  check(held.heroBottom < 100, `the opening screen scrolls away (bottom at ${Math.round(held.heroBottom)}px after 1200px)`);

  // A measured number is written out from the first frame: it does not count up.
  const steadyNumber = await page.evaluate(async () => {
    const el = document.querySelector('#impact .target-value span');
    const text = el.textContent;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    let changes = 0;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      if (el.textContent !== text) changes++;
    }
    return changes;
  });
  check(steadyNumber === 0, `numbers do not count up (${steadyNumber} changed frames)`);

  // No nav link is marked inside a section that has none of its own.
  await page.evaluate(() => document.getElementById('video').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(500);
  const marked = await page.locator('.primary-nav a[aria-current]').count();
  check(marked === 0, `no nav link is marked inside the video section (${marked} marked)`);
  await page.close();

  // The research page lists the conditions for the four numbers on the home page.
  const rpage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await rpage.goto(base + '/research#headline-numbers', { waitUntil: 'networkidle' });
  const conditions = await rpage.evaluate(() => ({
    rows: document.querySelectorAll('#headline-numbers .conditions-list > div').length,
    popovers: document.querySelectorAll('[popover]').length,
    text: document.querySelector('#headline-numbers')?.textContent ?? '',
  }));
  check(conditions.rows === 4 && /4 of 4 setups/.test(conditions.text), `the research page lists the conditions for the four numbers (${conditions.rows} rows)`);
  check(conditions.popovers === 0, `no pop-up boxes on the research page (${conditions.popovers})`);
  await rpage.close();
}

// ---------- Without scripts ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  const plain = await page.evaluate(() => ({
    names: Array.from(document.querySelectorAll('[data-wm-names] li[data-c]')).filter((li) => li.offsetParent).length,
    buttons: document.querySelectorAll('[data-wm] .wm-keys button, [data-wm-names] button').length,
  }));
  check(plain.names === 40 && plain.buttons === 0, `without scripts the privacy map key is plain and its 40 names are text (${plain.names} names, ${plain.buttons} buttons)`);
  await ctx.close();
}

// ---------- Mobile ----------
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  check(sw <= 390, `no horizontal scroll at 390px (scrollWidth ${sw})`);
  await page.setViewportSize({ width: 360, height: 780 });
  const sw360 = await page.evaluate(() => document.documentElement.scrollWidth);
  check(sw360 <= 360, `no horizontal scroll at 360px (scrollWidth ${sw360})`);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.click('.menu-btn');
  check(await page.isVisible('#mobile-menu'), 'mobile menu opens');
  check((await page.getAttribute('.menu-btn', 'aria-expanded')) === 'true', 'menu button aria-expanded true');
  // Focus trap: tabbing from the last item wraps to the menu button.
  const items = await page.locator('#mobile-menu a, #mobile-menu button').count();
  for (let i = 0; i < items; i++) await page.keyboard.press('Tab');
  const active = await page.evaluate(() => document.activeElement?.className);
  check(active?.includes('menu-btn'), `focus wraps inside the menu (active: ${active})`);
  await page.keyboard.press('Escape');
  check(await page.isHidden('#mobile-menu'), 'Escape closes the menu');
  await page.click('.menu-btn');
  await page.click('#mobile-menu a[data-nav="research"]');
  await page.waitForTimeout(800);
  check(await page.isHidden('#mobile-menu'), 'tapping a link closes the menu');
  check((await page.evaluate(() => location.hash)) === '#research', 'mobile link updates the hash');

  // Opening the menu far down the page leaves the page where it was. The press goes to the
  // button's place on screen, because `click` would first scroll the button into view.
  await page.evaluate(() => window.scrollTo({ top: 9000, behavior: 'instant' }));
  await settle(page);
  const restedAt = await page.evaluate(() => Math.round(window.scrollY));
  const menuBtn = await page.locator('.menu-btn').boundingBox();
  await page.mouse.click(menuBtn.x + menuBtn.width / 2, menuBtn.y + menuBtn.height / 2);
  await page.waitForTimeout(500);
  const opened = await page.evaluate(() => ({
    y: Math.round(window.scrollY),
    open: !document.getElementById('mobile-menu').hidden,
    header: Math.round(document.getElementById('site-header').getBoundingClientRect().top),
  }));
  await page.mouse.move(195, 500);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  const behind = await page.evaluate(() => Math.round(window.scrollY));
  check(
    opened.open && Math.abs(opened.y - restedAt) <= 2 && opened.header === 0 && Math.abs(behind - restedAt) <= 2,
    `the menu opens over the page without moving it (scroll ${restedAt} -> ${opened.y}, ${behind} after a wheel turn over the menu)`,
  );
  await page.keyboard.press('Escape');

  const rw = await page.goto(base + '/research', { waitUntil: 'networkidle' });
  check(rw?.status() === 200, '/research loads');
  check(
    (await page.getAttribute('#mobile-menu a[data-nav="research"]', 'aria-current')) === 'true',
    'the Research link is marked on /research',
  );
  const sw2 = await page.evaluate(() => document.documentElement.scrollWidth);
  check(sw2 <= 390, `/research has no horizontal scroll at 390px (scrollWidth ${sw2})`);
  const nf = await page.goto(base + '/nope', { waitUntil: 'networkidle' });
  check(nf?.status() === 404, `missing page returns 404 (${nf?.status()})`);
  await page.close();
}

await browser.close();
if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nall checks passed');
