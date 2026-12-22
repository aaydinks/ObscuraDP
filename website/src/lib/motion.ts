// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Page-wide motion: blocks that come into place once, numbers that count up once, headings
// that come in word by word, a statement that lights up word by word, moves that follow the
// scroll and the reading-progress line in the header. All of it is skipped when the visitor asks for reduced motion, and none of it hides
// anything if this script does not run (see Base.astro).
import { scrub } from './scrub';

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

  // Headings come in word by word, once, when they first scroll into view: each word rises
  // a little and fades in, one after the other. The words hold their places from the start,
  // so nothing around the heading moves. A heading that is already on screen when the page
  // loads is left as it is (the opening headline brings its own entrance, see Hero.astro).
  // Mark a heading `data-no-entrance` to leave it alone.
  if (!reduce && canObserve) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          e.target.classList.add('is-in');
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.4 },
    );
    document.querySelectorAll<HTMLElement>('main h1, main h2').forEach((el) => {
      if (el.hasAttribute('data-no-entrance') || el.hasAttribute('data-lit')) return;
      if (el.classList.contains('visually-hidden') || el.classList.contains('hw-load') || el.closest('[data-reveal]')) return;
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      const texts: Text[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) texts.push(walker.currentNode as Text);
      let n = 0;
      for (const node of texts) {
        const frag = document.createDocumentFragment();
        for (const part of node.data.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.append(part);
            continue;
          }
          const w = document.createElement('span');
          w.className = 'hw';
          w.style.setProperty('--i', String(n++));
          w.textContent = part;
          frag.append(w);
        }
        node.replaceWith(frag);
      }
      if (!n) return;
      el.classList.add('is-words');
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

  // Reading progress: a line under the header that fills from left to right.
  const bar = document.querySelector<HTMLElement>('[data-scroll-progress]');
  if (bar) {
    let queued = false;
    const draw = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      bar.style.transform = `scaleX(${p})`;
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
}
