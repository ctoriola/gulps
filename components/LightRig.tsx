"use client";

import { useEffect } from "react";

/**
 * One light for the whole page. The 3D scene's key light sits above and a
 * little to the left of the view, so its shadows fall down and slightly right.
 * This places the same light over the page and, for each lit card or button
 * on screen, works out which way its shadow falls and how long it is (things
 * lower on the screen are further from the light, so their shadows stretch).
 * It also tracks the cursor for the soft hover highlight.
 *
 * CSS reads --lx / --ly (shadow direction and length, see globals.css). Phones
 * keep the fixed defaults set in CSS, so nothing runs while they scroll.
 */
const LIT = ".p-card, .pill, .round-btn, .unnamed, .unnamed-drink, .pairings-copy, .callout-icon, .footer-social a, .bag, .frame, .wall-label, .hours-card, .verb";
// Light position as a fraction of the viewport (x from the left, y from the top).
const LIGHT_X = 0.32;
const LIGHT_Y = -0.9;

export default function LightRig() {
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine) and (min-width: 761px)");
    if (!fine.matches) return;

    let els: HTMLElement[] = [];
    const visible = new Set<HTMLElement>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          if (e.isIntersecting) visible.add(el);
          else visible.delete(el);
        }
        schedule();
      },
      { rootMargin: "100px" },
    );
    const collect = () => {
      io.disconnect();
      visible.clear();
      els = Array.from(document.querySelectorAll<HTMLElement>(LIT));
      els.forEach((el) => io.observe(el));
    };

    let raf = 0;
    const update = () => {
      raf = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const lx = vw * LIGHT_X;
      const ly = vh * LIGHT_Y;
      for (const el of visible) {
        const r = el.getBoundingClientRect();
        const dx = (r.left + r.width / 2 - lx) / vh;
        const dy = (r.top + r.height / 2 - ly) / vh;
        // Direction away from the light, scaled so a card mid-screen gets ~1.
        const sx = Math.max(-0.6, Math.min(0.6, dx / dy)).toFixed(2);
        const sy = Math.max(0.75, Math.min(1.35, dy / 1.4)).toFixed(2);
        if (el.dataset.lx !== sx || el.dataset.ly !== sy) {
          el.dataset.lx = sx;
          el.dataset.ly = sy;
          el.style.setProperty("--lx", sx);
          el.style.setProperty("--ly", sy);
        }
      }
    };
    function schedule() {
      if (!raf) raf = requestAnimationFrame(update);
    }

    // Cursor highlight: position of the pointer inside the lit element.
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(LIT);
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    };

    collect();
    // The menu, drawer and reveal sections render after hydration.
    const mo = new MutationObserver(() => {
      if (document.querySelectorAll(LIT).length !== els.length) collect();
    });
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("pointermove", onMove);
    };
  }, []);

  return null;
}
