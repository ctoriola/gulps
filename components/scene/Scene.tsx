"use client";

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor, SoftShadows } from "@react-three/drei";
import * as THREE from "three";
import { damp } from "@/lib/anim";
import { story } from "@/lib/story";
import { getQuality } from "@/lib/quality";
import { computeLive, live } from "./director";
import { Beans } from "./Beans";
import { Grinder } from "./Grinder";
import { Grounds } from "./Grounds";
import { Cup } from "./Cup";
import { Kettle } from "./Kettle";

const Effects = lazy(() => import("./Effects"));

/** Smooths the scroll stage and moves the camera. Mounted first so every
 *  other object reads this frame's values. */
function Director() {
  useFrame((state, dt) => {
    // story.stage is smoothed once per frame by the scroll loop (StoryTracker)
    // and shared with the step copy, so the 3D and the text are always in lockstep.
    story.advance?.(performance.now());
    computeLive(story.stage, state.size.width / state.size.height);
    const cam = state.camera;
    cam.position.set(0, live.camY + live.camLift, live.camZ);
    cam.lookAt(0, live.camY, 0);
  });
  return null;
}

function Root({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const d = Math.min(dt, 0.05);
    g.position.x = live.offsetX;
    g.rotation.y = damp(g.rotation.y, story.pointerX * 0.12, 3, d);
    g.rotation.x = damp(g.rotation.x, story.pointerY * 0.04, 3, d);
  });
  return <group ref={ref}>{children}</group>;
}

/** Softbox-style key light that travels with the camera and casts soft shadows. */
function KeyLight({ shadows }: { shadows: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    if (l.target.parent !== scene) scene.add(l.target);
    l.position.set(live.offsetX - 2, live.camY + 8, 4);
    l.target.position.set(live.offsetX, live.camY - 1, 0);
  });
  return (
    <directionalLight
      ref={light}
      intensity={2.2}
      color="#fff0dc"
      castShadow={shadows}
      shadow-mapSize={[1024, 1024]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
      shadow-camera-left={-4.5}
      shadow-camera-right={4.5}
      shadow-camera-top={4.5}
      shadow-camera-bottom={-4.5}
      shadow-camera-near={0.5}
      shadow-camera-far={20}
    />
  );
}

/**
 * Mounts only after every suspended asset (HDRI) has loaded. Compiles every
 * shader up front (including objects that start hidden, like the kettle and
 * grounds) so nothing stutters the first time it appears, then reveals the canvas.
 */
function Ready() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let cancelled = false;
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    const reveal = () => {
      hidden.forEach((o) => (o.visible = false));
      // Let two real frames (incl. the post-processing passes) render before showing.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!cancelled) gl.domElement.parentElement?.closest(".scene-layer")?.classList.add("ready");
        }),
      );
    };
    gl.compileAsync(scene, camera).then(reveal, reveal);
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera]);
  return null;
}

/** Stops rendering entirely while the menu/footer cover the screen (saves battery and heat). */
function Pauser() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  useEffect(() => {
    story.onCover = (covered) => setFrameloop(covered ? "never" : "always");
    if (story.covered) setFrameloop("never");
    return () => {
      story.onCover = null;
    };
  }, [setFrameloop]);
  return null;
}

/** Studio lighting: a real photo-studio HDRI for reflections, plus warm softboxes. */
export function Lighting({ mobile, hdri, envRes }: { mobile: boolean; hdri: string; envRes: number }) {
  return (
    <>
      <ambientLight intensity={mobile ? 0.3 : 0.15} color="#ffe8d2" />
      <KeyLight shadows={!mobile} />
      <directionalLight position={[5, 2, 4]} intensity={0.55} color="#ffd9b3" />
      <directionalLight position={[0, 3, -6]} intensity={0.9} color="#fff4e6" />
      <Environment files={hdri} environmentIntensity={0.85} resolution={envRes}>
        <Lightformer form="rect" intensity={2.5} color="#ffe0bd" position={[-5, 2, 3]} rotation-y={Math.PI / 2.5} scale={[4, 6, 1]} />
        {/* big overhead + front softboxes so polished steel reads bright, not dark */}
        <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[10, 6, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#fff6ec" position={[0, 1, 7]} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#c98a62" position={[5, -1, 2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
      </Environment>
    </>
  );
}

/**
 * Last line of defence for slow phones: if the frame rate stays very low even at
 * the lowest resolution, hand over to the still images (no stutter, no battery
 * drain), and remember to start in budget mode next visit.
 */
function Watchdog({ atFloor, onGiveUp }: { atFloor: boolean; onGiveUp: () => void }) {
  const acc = useRef({ t: 0, frames: 0, strikes: 0, warm: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    // Ignore the first seconds (shader compile, preloader) and hidden-tab gaps.
    if (dt > 0.5) return;
    a.warm += dt;
    if (a.warm < 4 || !atFloor) {
      a.t = a.frames = 0;
      return;
    }
    a.t += dt;
    a.frames++;
    if (a.t >= 2) {
      const fps = a.frames / a.t;
      a.strikes = fps < 20 ? a.strikes + 1 : 0;
      a.t = a.frames = 0;
      if (a.strikes >= 2) onGiveUp();
    }
  });
  return null;
}

export default function Scene({ onGiveUp }: { onGiveUp: () => void }) {
  const q = useMemo(() => getQuality(), []);
  const mobile = q.tier === "mobile";
  // Quality adapts ONLY through resolution. Anything that changes shaders
  // (shadow samples, AO settings) is fixed, because swapping it at runtime
  // recompiles every material and freezes the page for up to a second.
  const { maxDpr, minDpr } = q;
  const [dpr, setDpr] = useState(maxDpr);

  return (
    <Canvas
      className="scene-canvas"
      dpr={dpr}
      shadows={!mobile}
      camera={{ fov: 35, position: [0, 4.2, 10], near: 0.1, far: 100 }}
      gl={{ antialias: mobile && !q.low, alpha: true, powerPreference: "high-performance", stencil: false }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        // Without the post-processing stack, tone-map in the main render instead.
        if (mobile) gl.toneMapping = THREE.NeutralToneMapping;
        // A lost GPU context (phone under memory pressure) falls back to the stills.
        gl.domElement.addEventListener("webglcontextlost", onGiveUp, { once: true });
      }}
    >
      <PerformanceMonitor
        flipflops={3}
        onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
        onDecline={() => setDpr((d) => Math.max(minDpr, d - 0.25))}
      />
      {mobile && <Watchdog atFloor={dpr <= minDpr} onGiveUp={onGiveUp} />}
      {!mobile && <SoftShadows size={28} samples={10} focus={0.6} />}
      <Director />
      <Pauser />

      <Lighting mobile={mobile} hdri={q.hdri} envRes={q.envRes} />

      <Root>
        <Beans />
        <Grinder />
        <Grounds />
        <Cup />
        <Kettle />
      </Root>

      {mobile ? (
        <Ready />
      ) : (
        <Suspense fallback={null}>
          <Effects />
          {/* inside the same boundary: only reveals once the effects are loaded */}
          <Ready />
        </Suspense>
      )}
    </Canvas>
  );
}
