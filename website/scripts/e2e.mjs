// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Behaviour checks against a running preview: nav links and hash updates, the
// mobile menu, keyboard focus rings, the slider's arrow keys, chart keyboard
// tooltips, the tabs and steppers, the sideways rows, the roadmap filter, the
// moving band, scroll reveals with and without motion, the rows and the walkthrough
// that hold still while the page scrolls, the detail bubbles, and the contact form's
// validation, success and error states (with the network call mocked).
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

  // Framework stepper: Next and Back walk through the five steps. While the walkthrough
  // holds the page, the step shown follows the scroll position and each press moves the
  // page, so start from step 1 and let the page come to rest after every press.
  await page.click('.primary-nav a[data-nav="framework"]');
  await settle(page);
  await page.click('#framework-tabs-tab-0');
  await settle(page);
  await page.click('#framework-tabs [data-tabs-next]');
  await settle(page);
  check(await page.isVisible('#framework-tabs-panel-1'), 'framework Next shows step 2');
  check((await page.textContent('#framework-tabs [data-tabs-count]')) === '2', 'framework step counter reads 2');
  await page.click('#framework-tabs [data-tabs-prev]');
  await settle(page);
  check(await page.isVisible('#framework-tabs-panel-0'), 'framework Back returns to step 1');
  // Next hides itself on the last step, so focus moves to Back instead of being lost.
  await page.focus('#framework-tabs [data-tabs-next]');
  const stepCount = await page.locator('#framework-tabs [role="tab"]').count();
  for (let i = 1; i < stepCount; i++) {
    await page.keyboard.press('Enter');
    await settle(page);
  }
  const handedTo = await page.evaluate(() => document.activeElement?.matches('#framework-tabs [data-tabs-prev]'));
  check(handedTo === true, 'framework Next hands focus to Back on the last step');
  // Next pressed from the row of step buttons leaves the newly shown step on screen, below
  // the header, whether the walkthrough is holding the page or laid out as plain tabs.
  await page.click('#framework-tabs-tab-1');
  await settle(page);
  await page.click('#framework-tabs [data-tabs-next]');
  await settle(page);
  const stepAt = await page.evaluate(() => {
    const panel = document.querySelector('#framework-tabs-panel-2').getBoundingClientRect();
    return {
      shown: !document.querySelector('#framework-tabs-panel-2').hidden,
      top: panel.top,
      header: document.getElementById('site-header').getBoundingClientRect().bottom,
      screen: window.innerHeight,
    };
  });
  check(
    stepAt.shown && stepAt.top >= stepAt.header - 1 && stepAt.top < stepAt.screen * 0.6,
    `framework Next leaves step 3 on screen below the header (${Math.round(stepAt.top)}px, header ${Math.round(stepAt.header)}px)`,
  );

  // Slider arrow keys. The dial is the second step of the framework.
  await page.click('#framework-tabs-tab-1');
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

  // Hero demo toggle. The opening screen stays behind the page once scrolled past, so go
  // back to the top first.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(200);
  await page.click('.toggle-btn[data-mode="without"]');
  check((await page.getAttribute('.toggle-btn[data-mode="without"]', 'aria-pressed')) === 'true', 'hero demo toggle sets aria-pressed');
  check(await page.locator('[data-hero-demo].is-without').count() === 1, 'hero demo fades the You dot');

  // Tabs.
  await page.click('#research-tabs-tab-1');
  check(await page.isVisible('#research-tabs-panel-1'), 'tab 2 panel shows on click');
  check(await page.isHidden('#research-tabs-panel-0'), 'tab 1 panel hides');
  await page.focus('#research-tabs-tab-1');
  await page.keyboard.press('ArrowRight');
  check(await page.isVisible('#research-tabs-panel-2'), 'tabs move with arrow keys');

  // Why it matters: the two buttons switch the card.
  await page.click('#stakes-tabs-tab-1');
  check((await page.isVisible('#stakes-tabs-panel-1')) && (await page.isHidden('#stakes-tabs-panel-0')), 'stakes buttons switch to the blockers');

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
  // Headings below the first screen come in word by word: their words are wrapped, and they
  // are let in once the heading has been scrolled to. The opening headline plays on load.
  const entrance = await page.evaluate(async () => {
    const h = document.querySelector('#impact h2');
    await new Promise((r) => setTimeout(r, 900));
    return {
      words: h.querySelectorAll('.hw').length,
      arrived: h.classList.contains('is-in') && Array.from(h.querySelectorAll('.hw')).every((w) => getComputedStyle(w).opacity === '1'),
      opening: document.querySelectorAll('h1.hw-load .hw').length,
    };
  });
  check(entrance.words > 2 && entrance.arrived, `a heading comes in word by word and ends fully shown (${entrance.words} words)`);
  check(entrance.opening > 2, `the opening headline has its words wrapped for its entrance (${entrance.opening})`);

  // Sideways rows: the arrow button moves the goals, and a goal button jumps to its card.
  await page.click('#goals-rail [data-rail-next]');
  await page.waitForTimeout(700);
  const railLeft = await page.locator('#goals-rail [data-rail-track]').evaluate((el) => el.scrollLeft);
  check(railLeft > 50, `rail arrow scrolls the goals sideways (${Math.round(railLeft)}px)`);
  const lastGoal = '[data-rail-go="4"][data-rail-target="goals-rail"]';
  await page.click(lastGoal);
  await page.waitForTimeout(900);
  check((await page.getAttribute(lastGoal, 'aria-current')) === 'true', 'goal button jumps to its card and is marked');
  const lastInRow = await page.evaluate(() => {
    const row = document.querySelector('#goals-rail [data-rail-track]').getBoundingClientRect();
    const card = Array.from(document.querySelectorAll('#goals-rail .goal')).pop().getBoundingClientRect();
    return card.left >= row.left - 4 && card.right <= row.right + 4;
  });
  check(lastInRow, 'the last goal card lies inside the row after the jump');

  // Roadmap filter: pressing a status hides the lines of the others and says how many are left,
  // pressing it again or pressing All shows everything.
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
  check(rs.shownOther === 0 && rs.shownDone === rs.done, `roadmap filter hides the other lines (${rs.shownDone} shown, ${rs.shownOther} others left)`);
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

  // Open source: the last tab holds the documents row.
  await page.click('#open-source-tabs [role="tab"]:last-child');
  check(await page.locator('#open-source .doc').first().isVisible(), 'documents tab shows the document cards');

  // The moving band stops and starts from its button, with the pointer moved away and the
  // button no longer focused, so neither hover nor focus can be what holds it. The band is
  // part of the opening screen, so start from the top of the page.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(200);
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
  // One rule for the two families, by size: text at 21 px or larger is in the serif, smaller
  // text is in the sans. So two titles of the same size never differ. Closed tab panels are
  // opened first, so their text is measured too.
  const families = await page.evaluate(() => {
    const closed = Array.from(document.querySelectorAll('[role="tabpanel"][hidden]'));
    closed.forEach((el) => el.removeAttribute('hidden'));
    const wrong = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('svg, .katex, code, pre, kbd, script, style, [popover]')) continue;
      if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      const serif = cs.fontFamily.includes('Newsreader');
      if ((size >= 21 && !serif) || (size < 19 && serif)) wrong.push(`${el.tagName.toLowerCase()}.${el.className} ${size}px "${el.textContent.trim().slice(0, 24)}"`);
    }
    closed.forEach((el) => el.setAttribute('hidden', ''));
    return wrong;
  });
  check(families.length === 0, `large text is in the serif and small text in the sans, everywhere (${families.length} exceptions${families.length ? ': ' + families.slice(0, 4).join('; ') : ''})`);
  // The left-edge reading and the section numbers are gone.
  const numbering = await page.evaluate(() => ({
    hud: document.querySelectorAll('[data-hud], .hud').length,
    bars: Array.from(document.querySelectorAll('.chapter-bar')).filter((b) => /\d{3}\s*\//.test(b.textContent)).length,
  }));
  check(numbering.hud === 0 && numbering.bars === 0, `no reading on the left edge and no section numbers (${numbering.hud}, ${numbering.bars})`);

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

  // Scroll reveals: every block that starts hidden is shown once it has been scrolled to.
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
    check(total > 5 && left === 0, `scroll reveals: ${total} blocks, ${left} still hidden after scrolling`);
    await rpage.close();

    // With reduced motion nothing starts hidden and the band does not move.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const still = await ctx.newPage();
    await still.goto(base + '/', { waitUntil: 'networkidle' });
    const dim = await still.evaluate(() => Array.from(document.querySelectorAll('[data-reveal]')).filter((el) => getComputedStyle(el).opacity !== '1').length);
    check(dim === 0, `reduced motion: no block starts hidden (${dim})`);
    const anim = await still.evaluate(() => getComputedStyle(document.querySelector('.marquee-track')).animationName);
    check(anim === 'none', `reduced motion: the band does not move (${anim})`);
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

// ---------- Rows that hold still, bubbles, the opening screen ----------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  // The opening screen stays behind while the results slide over it.
  check(await page.evaluate(() => document.querySelector('[data-hero]').classList.contains('is-curtain')), 'opening screen holds in place on a wide window');
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const covered = await page.evaluate(() => parseFloat(document.querySelector('[data-hero]').style.getPropertyValue('--p') || '0'));
  check(covered > 0.1 && covered < 1, `opening screen darkens as it is covered (${covered.toFixed(2)})`);

  // The results row: the page scrolls, the row stays under the header and its cards travel sideways.
  const rail = '.results-rail';
  check(await page.evaluate((sel) => document.querySelector(sel).classList.contains('is-pinned'), rail), 'results row holds the page at 1440px');
  const at = (frac) =>
    page.evaluate(
      async ({ sel, frac }) => {
        const root = document.querySelector(sel);
        const stage = root.querySelector('[data-rail-stage]');
        const track = root.querySelector('[data-rail-track]');
        const header = document.getElementById('site-header').getBoundingClientRect().bottom;
        const travel = root.offsetHeight - stage.offsetHeight;
        const start = window.scrollY + root.getBoundingClientRect().top - header;
        window.scrollTo({ top: start + travel * frac, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 350));
        return {
          stageTop: Math.round(stage.getBoundingClientRect().top - header),
          left: Math.round(track.scrollLeft),
          max: Math.round(track.scrollWidth - track.clientWidth),
          now: root.querySelector('[data-rail-now]')?.textContent?.trim(),
          total: root.querySelector('[data-rail-total]')?.textContent?.trim(),
        };
      },
      { sel: rail, frac },
    );
  const start = await at(0);
  const mid = await at(0.5);
  const end = await at(1);
  check(Math.abs(start.stageTop) <= 2 && start.left <= 2, `results row starts at its first card (offset ${start.stageTop}px, moved ${start.left}px)`);
  check(Math.abs(mid.stageTop) <= 2 && mid.left > 50 && mid.left < mid.max, `scrolling the page moves the results sideways while the row stays put (${mid.left} of ${mid.max}px)`);
  check(Math.abs(end.stageTop) <= 2 && end.left >= end.max - 2 && end.now === end.total, `the results row ends on its last card (${end.left} of ${end.max}px, card ${end.now} of ${end.total})`);
  await page.evaluate(() => window.scrollBy({ top: window.innerHeight, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const released = await page.evaluate((sel) => document.querySelector(sel).getBoundingClientRect().bottom < window.innerHeight, rail);
  check(released, 'past the last card the page scrolls down again');
  // The arrow buttons move the page, and the row follows.
  await at(0);
  await page.click(`${rail} [data-rail-next]`);
  await settle(page);
  const stepped = await page.evaluate((sel) => document.querySelector(`${sel} [data-rail-track]`).scrollLeft, rail);
  check(stepped > 50, `the results arrow moves to the next card (${Math.round(stepped)}px)`);

  // A detail bubble opens over the page beside its button, and Escape closes it and returns focus.
  await at(0);
  const bubbleBtn = '[popovertarget="result-more-1"]';
  await page.click(bubbleBtn);
  await page.waitForTimeout(250);
  const bubble = await page.evaluate(() => {
    const el = document.getElementById('result-more-1');
    const r = el.getBoundingClientRect();
    return { open: el.matches(':popover-open'), inView: r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth, text: el.textContent.trim().length };
  });
  check(bubble.open && bubble.inView && bubble.text > 20, 'a detail bubble opens on screen with its text');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const closed = await page.evaluate((sel) => !document.getElementById('result-more-1').matches(':popover-open') && document.activeElement === document.querySelector(sel), bubbleBtn);
  check(closed, 'Escape closes the bubble and returns focus to its button');

  // The framework walkthrough: the page scrolls, the section stays put and the steps advance.
  const walk = await page.evaluate(async () => {
    const outer = document.querySelector('#framework [data-tabs-pin]');
    if (!outer || !outer.classList.contains('is-pinned')) return { pinned: false };
    const root = document.getElementById('framework-tabs');
    const header = document.getElementById('site-header').getBoundingClientRect().bottom;
    const travel = outer.offsetHeight - root.offsetHeight;
    const start = window.scrollY + outer.getBoundingClientRect().top - header;
    const seen = [];
    for (const frac of [0, 0.3, 0.5, 0.7, 1]) {
      window.scrollTo({ top: start + travel * frac, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 350));
      const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
      seen.push(tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true') + 1);
    }
    return { pinned: true, seen, steps: root.querySelectorAll('[role="tab"]').length, top: Math.round(root.getBoundingClientRect().top - header) };
  });
  check(walk.pinned, 'framework walkthrough holds the page at 1440px');
  if (walk.pinned) {
    const rising = walk.seen.every((n, i) => i === 0 || n >= walk.seen[i - 1]);
    check(walk.seen[0] === 1 && walk.seen.at(-1) === walk.steps && rising && Math.abs(walk.top) <= 2, `scrolling walks the steps in order (${walk.seen.join(', ')} of ${walk.steps})`);
  }
  await page.close();

  // With reduced motion nothing holds the page: the rows are plain swipe rows and the walkthrough plain tabs.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const still = await ctx.newPage();
  await still.goto(base + '/', { waitUntil: 'networkidle' });
  await still.waitForTimeout(400);
  const calm = await still.evaluate(() => ({
    held: document.querySelectorAll('.is-pinned, .is-curtain').length,
    swipe: Array.from(document.querySelectorAll('[data-rail-track]')).every((t) => getComputedStyle(t).overflowX !== 'hidden' && getComputedStyle(t).overflowX !== 'visible'),
  }));
  check(calm.held === 0 && calm.swipe, `reduced motion: nothing holds the page (${calm.held}) and the rows can be swiped`);
  // The roadmap's cards differ in width. The arrow keys still move one card at a time and
  // reach the end of the row.
  const roadTrack = still.locator('.roadmap-rail [data-rail-track]');
  await roadTrack.focus();
  const roadLefts = [];
  for (let i = 0; i < 6; i++) {
    await still.keyboard.press('ArrowRight');
    await still.waitForTimeout(250);
    roadLefts.push(await roadTrack.evaluate((t) => Math.round(t.scrollLeft)));
  }
  const roadEnd = await roadTrack.evaluate((t) => Math.round(t.scrollWidth - t.clientWidth));
  check(
    roadLefts.at(-1) >= roadEnd - 2 && new Set(roadLefts).size >= 3,
    `arrow keys walk the roadmap card by card to its end (${[...new Set(roadLefts)].join(', ')} of ${roadEnd}px)`,
  );
  await ctx.close();

  // A short laptop window still gets the held results row.
  const small = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await small.goto(base + '/', { waitUntil: 'networkidle' });
  await small.waitForTimeout(600);
  check(await small.evaluate(() => document.querySelector('.results-rail').classList.contains('is-pinned')), 'results row holds the page at 1366x768');
  // Focus that lands on the last control of the opening screen is not left under the section
  // that slides over it.
  await small.locator('[data-hero] [data-marquee-toggle]').focus();
  await small.waitForTimeout(1300);
  const uncovered = await small.evaluate(() => {
    const el = document.activeElement;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return Boolean(hit && el.contains(hit));
  });
  check(uncovered, 'a focused link at the foot of the opening screen is not covered at 1366x768');
  await small.close();

  // Keeping the reader's place. A window that changes size changes how tall the held
  // sections are; the card or the step on screen has to stay the same one.
  const keep = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await keep.goto(base + '/', { waitUntil: 'networkidle' });
  await keep.waitForTimeout(600);
  const holdAt = async (sel, frac) => {
    await keep.evaluate(
      ({ sel, frac }) => {
        const root = document.querySelector(sel);
        const travel = root.offsetHeight - root.firstElementChild.offsetHeight;
        const header = document.getElementById('site-header').offsetHeight;
        window.scrollTo({ top: window.scrollY + root.getBoundingClientRect().top - header + travel * frac, behavior: 'instant' });
      },
      { sel, frac },
    );
    await keep.waitForTimeout(450);
  };
  const where = () =>
    keep.evaluate(() => {
      const mid = window.innerHeight / 2;
      const section = Array.from(document.querySelectorAll('main section[id]'))
        .filter((x) => x.getBoundingClientRect().top <= mid && x.getBoundingClientRect().bottom >= mid)
        .pop();
      return {
        section: section?.id,
        card: document.querySelector('.roadmap-rail [data-rail-now]')?.textContent,
        step: document.querySelector('#framework-tabs [role="tab"][aria-selected="true"]')?.id,
      };
    });
  await holdAt('.roadmap-rail', 0.5);
  const placed = await where();
  await keep.setViewportSize({ width: 1280, height: 900 });
  await keep.waitForTimeout(700);
  const narrower = await where();
  check(
    narrower.section === 'roadmap' && narrower.card === placed.card,
    `a narrower window keeps the roadmap card on screen (card ${placed.card} -> ${narrower.card}, in #${narrower.section})`,
  );
  await keep.setViewportSize({ width: 1440, height: 500 });
  await keep.waitForTimeout(700);
  const shorter = await where();
  check(shorter.section === 'roadmap', `a window too short to hold the row leaves the reader in the roadmap (#${shorter.section})`);
  await keep.setViewportSize({ width: 1440, height: 900 });
  await keep.waitForTimeout(700);

  // A bubble closes once its button has travelled out of the row.
  await holdAt('.results-rail', 0.03);
  await keep.click('[popovertarget="result-more-1"]');
  await keep.waitForTimeout(300);
  const bubbleOpened = await keep.evaluate(() => document.getElementById('result-more-1').matches(':popover-open'));
  await keep.mouse.wheel(0, 700);
  await keep.waitForTimeout(600);
  const bubbleLeft = await keep.evaluate(() => document.getElementById('result-more-1').matches(':popover-open'));
  check(bubbleOpened && !bubbleLeft, 'a bubble closes when its button travels out of the row');

  // No nav link is marked inside a section that has none of its own.
  await keep.evaluate(() => document.getElementById('video').scrollIntoView({ behavior: 'instant' }));
  await keep.waitForTimeout(500);
  const marked = await keep.locator('.primary-nav a[aria-current]').count();
  check(marked === 0, `no nav link is marked inside the video section (${marked} marked)`);

  // The statement at the foot of the page lights up all the way.
  await keep.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await keep.waitForTimeout(600);
  const lit = await keep.evaluate(() => {
    const el = document.querySelector('#contact [data-lit]');
    return [el.querySelectorAll('.lit-w.is-lit').length, el.querySelectorAll('.lit-w').length];
  });
  check(lit[1] > 0 && lit[0] === lit[1], `the closing line is fully lit at the foot of the page (${lit[0]} of ${lit[1]} words)`);

  // In the walkthrough, focus follows the open step while the page scrolls.
  await keep.click('.primary-nav a[data-nav="framework"]');
  await settle(keep);
  await keep.click('#framework-tabs-tab-0');
  await settle(keep);
  await keep.focus('#framework-tabs-tab-0');
  await keep.keyboard.press('PageDown');
  await settle(keep);
  await keep.keyboard.press('PageDown');
  await settle(keep);
  const followed = await keep.evaluate(() => ({
    focused: document.activeElement?.id,
    selected: document.querySelector('#framework-tabs [role="tab"][aria-selected="true"]')?.id,
  }));
  check(
    followed.focused === followed.selected && followed.selected !== 'framework-tabs-tab-0',
    `focus follows the open step while the page scrolls (focus on ${followed.focused}, open ${followed.selected})`,
  );

  // Switching on reduced motion lets go of the page without losing the step.
  await keep.click('#framework-tabs-tab-2');
  await settle(keep);
  await keep.waitForTimeout(300);
  await keep.emulateMedia({ reducedMotion: 'reduce' });
  await keep.waitForTimeout(800);
  const calmed = await where();
  check(
    calmed.section === 'framework' && calmed.step === 'framework-tabs-tab-2',
    `switching on reduced motion keeps the framework step (#${calmed.section}, ${calmed.step})`,
  );
  await keep.close();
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
