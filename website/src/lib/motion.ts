// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Page-wide motion: blocks that rise into place once, numbers that count up once, and the
// reading-progress line in the header. All of it is skipped when the visitor asks for reduced
// motion, and none of it hides anything if this script does not run (see Base.astro).
export function initMotion(): void {
  (window as unknown as { __motion?: boolean }).__motion = true;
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
          window.setTimeout(() => el.removeAttribute('data-reveal'), 1500);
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

  // Reading progress: a line under the header that fills from left to right.
  const bar = document.querySelector<HTMLElement>('[data-scroll-progress]');
  if (bar) {
    let queued = false;
    const draw = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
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
