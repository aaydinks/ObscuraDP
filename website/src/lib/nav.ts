// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Header behaviour: the scrolled shadow and the mobile menu with a focus trap. Which link is
// current is decided at build time from the page's path (Header.astro).
export function initNav(): void {
  const header = document.getElementById('site-header');
  if (!header) return;

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 4);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mobile menu
  const btn = header.querySelector<HTMLButtonElement>('.menu-btn');
  const menu = header.querySelector<HTMLElement>('#mobile-menu');
  if (btn && menu) {
    const focusables = () =>
      Array.from(
        menu.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      );
    const open = () => {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      btn.setAttribute('aria-label', 'Close menu');
      // The page is not locked while the menu is open: the menu covers it and keeps scrolling
      // to itself (see its styles). A lock on <body> turns the body into its own scrolling box,
      // and everything that sticks, this header included, would let go.
      focusables()[0]?.focus({ preventScroll: true });
    };
    const close = (refocus = true) => {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', 'Open menu');
      if (refocus) btn.focus({ preventScroll: true });
    };
    btn.addEventListener('click', () => (menu.hidden ? open() : close()));
    menu.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('a')) close(false);
    });
    document.addEventListener('keydown', (e) => {
      if (menu.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === 'Tab') {
        const items = [btn, ...focusables()];
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
    window.matchMedia('(min-width: 860px)').addEventListener('change', (ev) => {
      if (ev.matches && !menu.hidden) close(false);
    });
  }
}
