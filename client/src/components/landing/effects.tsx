'use client';

import { useEffect } from 'react';

/**
 * Lime spotlight that follows the pointer across any `.glow-card`.
 * One delegated listener writes --spot-x / --spot-y on the hovered card;
 * the gradient itself lives in globals.css.
 */
export function SpotlightEffect() {
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) return; // touch: no hover
    const onMove = (e: PointerEvent) => {
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.glow-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  return null;
}

/**
 * Slides in every element marked `data-reveal` the first time it scrolls into
 * view. Elements start visible in the HTML and are only hidden once this runs,
 * so nothing is lost if JavaScript is off.
 */
export function RevealObserver() {
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!('IntersectionObserver' in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-in');
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    for (const el of targets) {
      el.classList.add('reveal');
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return null;
}
