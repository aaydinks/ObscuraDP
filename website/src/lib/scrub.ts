// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Scroll-linked progress. An element registered here gets a number from 0 to 1 that follows
// the page scroll, as the CSS variable `--p` and through an optional callback. One scroll
// listener and one frame per scroll serve every element, and only elements near the screen
// are measured.
//
// Two kinds:
//   view  0 when the element's top edge reaches the bottom of the screen, 1 when its bottom
//         edge leaves the top. For moves that follow an element across the screen.
//   pin   for a tall wrapper with a sticky stage inside it. 0 when the wrapper's top reaches
//         the sticky line under the header, 1 when the stage lets go at the wrapper's end.
export type ScrubKind = 'view' | 'pin';

interface Item {
  el: HTMLElement;
  kind: ScrubKind;
  on?: (p: number) => void;
  near: boolean;
  last: number;
}

const items: Item[] = [];
let queued = false;
let started = false;
let io: IntersectionObserver | null = null;

export const headerHeight = (): number => document.getElementById('site-header')?.offsetHeight ?? 0;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

function progress(item: Item): number {
  const r = item.el.getBoundingClientRect();
  const vh = window.innerHeight;
  if (item.kind === 'view') return clamp01((vh - r.top) / (vh + r.height || 1));
  const line = headerHeight();
  const stage = item.el.firstElementChild as HTMLElement | null;
  const travel = r.height - (stage?.offsetHeight ?? vh - line);
  return travel > 0 ? clamp01((line - r.top) / travel) : 0;
}

function draw(): void {
  queued = false;
  for (const item of items) {
    if (!item.near) continue;
    const p = progress(item);
    if (Math.abs(p - item.last) < 0.0002) continue;
    item.last = p;
    item.el.style.setProperty('--p', p.toFixed(4));
    item.on?.(p);
  }
}

function request(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(draw);
}

function start(): void {
  if (started) return;
  started = true;
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request, { passive: true });
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const item = items.find((i) => i.el === e.target);
          if (item) item.near = e.isIntersecting;
        }
        request();
      },
      { rootMargin: '25% 0px 25% 0px' },
    );
  }
}

// Start following an element. Returns a function that measures it again right away, for
// callers that change the element's size.
export function scrub(el: HTMLElement, kind: ScrubKind, on?: (p: number) => void): () => void {
  start();
  const item: Item = { el, kind, on, near: !io, last: -1 };
  items.push(item);
  io?.observe(el);
  request();
  return () => {
    item.last = -1;
    request();
  };
}

// Stop following an element and clear its variable.
export function unscrub(el: HTMLElement): void {
  const i = items.findIndex((item) => item.el === el);
  if (i < 0) return;
  items.splice(i, 1);
  io?.unobserve(el);
  el.style.removeProperty('--p');
}

// Where the page has to be scrolled so a pinned wrapper sits at progress `p`.
export function pinScrollTop(el: HTMLElement, p: number): number {
  const r = el.getBoundingClientRect();
  const stage = el.firstElementChild as HTMLElement | null;
  const travel = r.height - (stage?.offsetHeight ?? 0);
  return window.scrollY + r.top - headerHeight() + clamp01(p) * Math.max(0, travel);
}

// The height of the screen with the browser's own bars showing (CSS `100svh`), in pixels.
// Unlike `innerHeight` it does not change when a phone's address bar slides away, so sizes
// worked out from it stay put while the page is scrolled.
let probe: HTMLElement | null = null;
export function stableHeight(): number {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
    document.body.append(probe);
  }
  return probe.offsetHeight || window.innerHeight;
}

// Keep whatever sits just under the header where it is while the page above it changes
// height. Call it before the change; the function it returns puts the page back after.
export function keepSpot(): () => void {
  const line = headerHeight();
  const el = window.scrollY > 1 ? document.elementFromPoint(Math.round(window.innerWidth / 2), line + 4) : null;
  if (!el) return () => {};
  const before = el.getBoundingClientRect().top;
  return () => {
    if (!el.isConnected || !el.getClientRects().length) return;
    const moved = el.getBoundingClientRect().top - before;
    if (Math.abs(moved) > 1) window.scrollBy({ top: moved, behavior: 'instant' });
  };
}

// Pinned sections are as tall as the distance they travel, and that distance depends on the
// window. They register here so one pass measures them all when the window changes, and the
// reader ends up where they were: at the same point of a pinned section, or at the same spot
// anywhere else.
interface Sizer {
  root: HTMLElement;
  measure: () => void;
  // Called while the reader is inside `root`. Returns the way back to that place.
  keep: () => () => void;
}

const sizers: Sizer[] = [];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const windowKey = () => [window.innerWidth, stableHeight(), reducedMotion.matches].join(':');
let sizedFor = '';
// The way back to where the reader is now. It is noted whenever the page comes to rest,
// because by the time a resize is heard of the browser has already laid the page out again
// and the place is lost.
let back: () => void = () => {};
let noting = 0;

function note(): void {
  const line = headerHeight() + 1;
  const inside = sizers.find((s) => {
    const r = s.root.getBoundingClientRect();
    return r.top <= line && r.bottom > line;
  });
  back = inside ? inside.keep() : keepSpot();
}

function noteSoon(): void {
  window.clearTimeout(noting);
  noting = window.setTimeout(note, 120);
}

export function remeasure(): void {
  // A phone's address bar sliding away is a resize too, but one that changes nothing here.
  const key = windowKey();
  if (key === sizedFor) return;
  sizedFor = key;
  for (const s of sizers) s.measure();
  back();
  request();
  settle(back);
}

// Other parts of the page answer the same change a moment later (the opening screen, text
// that wraps differently), and move the page again. For a short while after a measure, every
// time the page's height changes the reader is put back once more. Any sign that they are
// scrolling by themselves ends it.
let settling = 0;
function settle(put: () => void): void {
  const run = ++settling;
  const until = performance.now() + 400;
  const stop = () => {
    if (run === settling) settling++;
  };
  const signs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  signs.forEach((type) => window.addEventListener(type, stop, { once: true, passive: true }));
  let height = document.documentElement.scrollHeight;
  const tick = () => {
    if (run === settling && performance.now() < until) {
      const now = document.documentElement.scrollHeight;
      if (now !== height) {
        height = now;
        put();
        request();
      }
      requestAnimationFrame(tick);
      return;
    }
    signs.forEach((type) => window.removeEventListener(type, stop));
    noteSoon();
  };
  requestAnimationFrame(tick);
}

export function sizer(s: Sizer): void {
  sizers.push(s);
  noteSoon();
  if (sizedFor) return;
  sizedFor = windowKey();
  window.addEventListener('resize', remeasure, { passive: true });
  reducedMotion.addEventListener('change', remeasure);
  for (const type of ['scroll', 'click', 'keyup', 'touchend', 'load']) {
    window.addEventListener(type, noteSoon, { passive: true });
  }
}
