// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Page-wide motion: blocks that come into place once, numbers that count up once, headings
// that settle out of a run of digits, a statement that lights up word by word, moves that
// follow the scroll, the reading-progress line in the header and the reading on the left
// edge. All of it is skipped when the visitor asks for reduced motion, and none of it hides
// anything if this script does not run (see Base.astro).
import { scrub } from './scrub';

// Stand-in glyphs for the heading effect. All of them are letters or digits as far as line
// breaking goes, and the typeface is monospaced, so a heading keeps its exact shape while
// it settles.
const GLYPHS = '0123456789×·#&';

function decode(el: HTMLElement): void {
  if (el.dataset.decoding) return;
  const original = el.innerHTML;
  const text = el.textContent ?? '';
  if (!text.trim()) return;
  el.dataset.decoding = 'true';
  // Screen readers get the finished words. The moving copy is hidden from them.
  const spoken = document.createElement('span');
  spoken.className = 'visually-hidden';
  spoken.textContent = text;
  const live = document.createElement('span');
  live.setAttribute('aria-hidden', 'true');
  live.innerHTML = original;
  el.replaceChildren(spoken, live);

  const nodes: { node: Text; text: string; from: number }[] = [];
  const walker = document.createTreeWalker(live, NodeFilter.SHOW_TEXT);
  let count = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    nodes.push({ node, text: node.data, from: count });
    count += node.data.length;
  }
  const dur = Math.min(900, 380 + count * 14);
  const start = performance.now();
  const frame = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    if (t === 1) {
      el.innerHTML = original;
      delete el.dataset.decoding;
      return;
    }
    // Letters settle from left to right. The ones still to come flicker through the stand-ins.
    const settled = t * count * 1.15 - 2;
    for (const n of nodes) {
      let out = '';
      for (let i = 0; i < n.text.length; i++) {
        const ch = n.text[i];
        out += n.from + i < settled || /\s/.test(ch) ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      n.node.data = out;
    }
    window.setTimeout(() => requestAnimationFrame(frame), 34);
  };
  requestAnimationFrame(frame);
}

export function initMotion(): void {
  (window as unknown as { __motion?: boolean }).__motion = true;
  // The page takes the `js` class away if this has not started within three seconds (a slow
  // connection). It is running now, so the class goes back on.
  document.documentElement.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canObserve = 'IntersectionObserver' in window;

  // Reveal on scroll.
  const reveals = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (reduce || !canObserve) {
    reveals.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target;
          el.classList.add('is-in');
          io.unobserve(el);
          // Once the move is over, drop the attribute so its slow transition no longer applies.
          window.setTimeout(() => el.removeAttribute('data-reveal'), 1700);
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
    );
    reveals.forEach((el) => io.observe(el));
  }

  // Count up: every whole number in the element's text runs from 0 to its value, once. Text
  // with a decimal point or a thousands comma in a number is left as written.
  const counters = Array.from(document.querySelectorAll<HTMLElement>('[data-countup]')).filter(
    (el) => !/\d[.,]\d/.test(el.textContent ?? ''),
  );
  if (!reduce && canObserve) {
    const run = (el: HTMLElement) => {
      const final = el.textContent ?? '';
      const start = performance.now();
      const dur = 900;
      const frame = (now: number) => {
        const t = Math.min(1, (now - start) / dur);
        const k = 1 - Math.pow(1 - t, 3);
        el.textContent = t === 1 ? final : final.replace(/\d+/g, (n) => String(Math.round(Number(n) * k)));
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          run(e.target as HTMLElement);
        }
      },
      { threshold: 0.6 },
    );
    counters.forEach((el) => io.observe(el));
  }

  // Headings settle out of a run of digits, once, when they first come on screen. Every
  // section heading does it. Mark one `data-no-decode` to leave it alone, or mark any other
  // short line `data-decode` to give it the same entrance.
  if (!reduce && canObserve) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          decode(e.target as HTMLElement);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.5 },
    );
    document
      .querySelectorAll<HTMLElement>('main h1, main h2, [data-decode]')
      .forEach((el) => {
        if (el.hasAttribute('data-no-decode') || el.classList.contains('visually-hidden')) return;
        io.observe(el);
      });
  }

  // A statement that lights up word by word while it crosses the screen.
  if (!reduce) {
    document.querySelectorAll<HTMLElement>('[data-lit]').forEach((el) => {
      const words: HTMLElement[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const texts: Text[] = [];
      while (walker.nextNode()) texts.push(walker.currentNode as Text);
      for (const node of texts) {
        const frag = document.createDocumentFragment();
        for (const part of node.data.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.append(part);
            continue;
          }
          const w = document.createElement('span');
          w.className = 'lit-w';
          w.textContent = part;
          words.push(w);
          frag.append(w);
        }
        node.replaceWith(frag);
      }
      if (!words.length) return;
      el.classList.add('is-split');
      let shown = -1;
      scrub(el, 'view', () => {
        // Lit from the moment the statement's top is a fifth of the way up the screen until
        // its bottom reaches the middle.
        const r = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const span = vh * 0.34 + r.height;
        let k = (vh * 0.82 - r.top) / span;
        // A statement near the foot of the page never gets that far up the screen. It is
        // paced so that its last word lights as the page reaches its end instead.
        const left = Math.max(0, document.documentElement.scrollHeight - vh - window.scrollY);
        const most = (vh * 0.82 - (r.top - left)) / span;
        if (most > 0 && most < 1) k /= most;
        const n = Math.max(0, Math.min(words.length, Math.round(k * words.length)));
        if (n === shown) return;
        shown = n;
        words.forEach((w, i) => w.classList.toggle('is-lit', i < n));
      });
    });
  }

  // Anything marked data-scrub gets `--p`, a number from 0 to 1 that follows it across the
  // screen, for its own styles to use.
  if (!reduce) {
    document.querySelectorAll<HTMLElement>('[data-scrub]').forEach((el) => scrub(el, 'view'));
  }

  // Reading progress: a line under the header that fills from left to right, and the same
  // number on the left edge of wide screens.
  const bar = document.querySelector<HTMLElement>('[data-scroll-progress]');
  const hud = document.querySelector<HTMLElement>('[data-hud]');
  const hudBar = hud?.querySelector<HTMLElement>('[data-hud-bar]');
  const hudPct = hud?.querySelector<HTMLElement>('[data-hud-pct]');
  if (bar || hud) {
    let queued = false;
    const draw = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (bar) bar.style.transform = `scaleX(${p})`;
      if (hudBar) hudBar.style.transform = `scaleX(${p})`;
      if (hudPct) hudPct.textContent = String(Math.round(p * 100)).padStart(2, '0');
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(draw);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    draw();
  }

  // The left-edge reading names the section that crosses a line two fifths of the way down.
  const chapters = Array.from(document.querySelectorAll<HTMLElement>('[data-chapter-name]'));
  const hudNo = hud?.querySelector<HTMLElement>('[data-hud-no]');
  const hudName = hud?.querySelector<HTMLElement>('[data-hud-name]');
  if (hud && hudNo && hudName && chapters.length && canObserve) {
    const first = { no: hudNo.textContent ?? '', name: hudName.textContent ?? '' };
    const on = new Set<HTMLElement>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) on.add(e.target as HTMLElement);
          else on.delete(e.target as HTMLElement);
        }
        const cur = chapters.filter((c) => on.has(c)).pop();
        hudNo.textContent = cur?.dataset.chapter ?? first.no;
        hudName.textContent = cur?.dataset.chapterName ?? first.name;
      },
      { rootMargin: '-40% 0px -60% 0px' },
    );
    chapters.forEach((c) => io.observe(c));
  }
}
