// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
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
