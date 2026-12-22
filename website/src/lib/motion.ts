// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Page-wide motion: blocks that fade in once, the first time they scroll into view, and the
// reading-progress line in the header. The fade is skipped when the visitor asks for reduced
// motion, and nothing stays hidden if this script does not run (see Base.astro).

export function initMotion(): void {
  (window as unknown as { __motion?: boolean }).__motion = true;
  // The page takes the `js` class away if this has not started within three seconds (a slow
  // connection). It is running now, so the class goes back on.
  document.documentElement.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canObserve = 'IntersectionObserver' in window;

  // Fade in on scroll.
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
          // Once the fade is over, drop the attribute so its transition no longer applies.
          window.setTimeout(() => el.removeAttribute('data-reveal'), 900);
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
    );
    reveals.forEach((el) => io.observe(el));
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
