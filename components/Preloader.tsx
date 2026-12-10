"use client";

import { useEffect, useRef, useState } from "react";
import { getLenis } from "@/lib/smooth";

/** Liquid surface: one wave period on top, solid below. Tiled sideways by the mask. */
const WAVE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 1000' preserveAspectRatio='none'%3E%3Cpath d='M0 12 C 20 0, 40 0, 60 12 S 100 24, 120 12 V 1000 H 0 Z' fill='%23000'/%3E%3C/svg%3E\")";

const MIN_FILL_SECONDS = 1.3; // the fill never runs faster than this, so it is always seen
const GIVE_UP_MS = 6500; // never hold the site back longer than this (slow phone, no WebGL)

/**
 * Preloader: the Gulpsee wordmark fills with espresso from the bottom up while the
 * page, fonts and 3D scene load, then the cream screen lifts away.
 * It is in the server HTML, so it covers the page from the very first paint.
 */
export default function Preloader() {
  const [phase, setPhase] = useState<"loading" | "leaving" | "done">("loading");
  const fillRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let fonts = false;
    let loaded = document.readyState === "complete";
    let scene = false;
    let shown = 0;
    let last = start;
    let raf = 0;
    let leaveTimer = 0;
    let doneTimer = 0;

    document.fonts?.ready.then(() => (fonts = true));
    const onLoad = () => (loaded = true);
    window.addEventListener("load", onLoad, { once: true });

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const t = now - start;

      // The 3D canvas fades in once its shaders are compiled (see Scene.tsx).
      if (!scene) scene = !!document.querySelector(".scene-layer.ready");
      getLenis()?.stop();

      const giveUp = t > GIVE_UP_MS;
      const milestones = (fonts ? 0.15 : 0) + (loaded ? 0.3 : 0) + (scene ? 0.55 : 0);
      // A gentle creep keeps the fill moving while a slow milestone is pending.
      const creep = 0.82 * (1 - Math.exp(-t / 2200));
      const goal = giveUp ? 1 : Math.max(milestones, creep);
      const step = Math.min(goal - shown, dt / MIN_FILL_SECONDS, Math.max(0.004, (goal - shown) * dt * 4.5));
      shown = Math.min(1, shown + Math.max(0, step));
      if (goal >= 1 && 1 - shown < 0.004) shown = 1;

      const el = fillRef.current;
      if (el) {
        const h = el.offsetHeight;
        // Wave drifts sideways; the surface sits above the fill line by its own height.
        const x = reduce ? 0 : -((now / 1000) * 34) % 120;
        const y = (1 - shown) * (h + 18) - 14;
        el.style.maskPosition = el.style.webkitMaskPosition = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      }
      if (pctRef.current) pctRef.current.textContent = String(Math.round(shown * 100));

      if (shown >= 1) {
        leaveTimer = window.setTimeout(() => {
          setPhase("leaving");
          getLenis()?.start();
          doneTimer = window.setTimeout(() => setPhase("done"), reduce ? 350 : 1100);
        }, reduce ? 0 : 280);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(leaveTimer);
      clearTimeout(doneTimer);
      window.removeEventListener("load", onLoad);
      getLenis()?.start();
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div className={`preloader ${phase === "leaving" ? "leaving" : ""}`} role="status" aria-label="Loading Gulpsee">
      <div className="preloader-mark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="preloader-ghost" src="/brand/wordmark-espresso.png" alt="" width={1200} height={643} />
        <div className="preloader-fill" ref={fillRef} style={{ maskImage: WAVE, WebkitMaskImage: WAVE }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark-espresso.png" alt="" width={1200} height={643} />
        </div>
      </div>
      <p className="preloader-label" aria-hidden="true">
        Brewing <span ref={pctRef}>0</span>%
      </p>
    </div>
  );
}
