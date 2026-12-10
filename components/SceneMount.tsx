"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { getQuality, LOW_KEY } from "@/lib/quality";
import SceneStills from "./SceneStills";

const loadScene = () => import("./scene/Scene");
const Scene = dynamic(loadScene, { ssr: false });

/** If the 3D scene throws (driver bug, context failure), show the stills instead of nothing. */
class Fallback extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function SceneMount() {
  // "pending" until we know the device; "3d" or "stills" after.
  const [mode, setMode] = useState<"pending" | "3d" | "stills">("pending");
  const [mount, setMount] = useState(false);

  const toStills = useCallback(() => {
    const q = getQuality();
    // Too slow even in the normal phone mode: start in budget mode next visit.
    if (q.tier === "mobile" && !q.low) {
      try {
        localStorage.setItem(LOW_KEY, "low");
      } catch {}
    }
    setMode("stills");
  }, []);

  useEffect(() => {
    if (!getQuality().gl) {
      setMode("stills");
      return;
    }
    setMode("3d");
    // Start downloading the 3D code immediately...
    loadScene();
    // ...but only build the scene (geometry, textures, shaders) once the browser
    // is idle, so it never competes with the first paint or the first touch.
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setMount(true), { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setMount(true), 250);
    return () => window.clearTimeout(t);
  }, []);

  if (mode === "stills") return <SceneStills />;

  return (
    <>
      <div className="scene-layer" aria-hidden="true">
        {mode === "3d" && mount && (
          <Fallback onError={toStills}>
            <Scene onGiveUp={toStills} />
          </Fallback>
        )}
      </div>
      {/* Photographic finish over the 3D: soft vignette + fine film grain (desktop) */}
      <div className="lens" aria-hidden="true" />
    </>
  );
}
