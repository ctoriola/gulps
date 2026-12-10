"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { patchMaterial, useMaterials } from "./materials";
import { createShapedTube } from "./geometry";
import { live } from "./director";

// Spout tip in kettle body coordinates; the kettle pivots around it.
const TIP = new THREE.Vector3(-1.9, 1.1, 0);

const lathe = (pts: number[][], seg = 96) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );

/** Gooseneck pour-over kettle (satin stainless steel, matte black handle) plus the water stream. */
export function Kettle() {
  const m = useMaterials();
  const outer = useRef<THREE.Group>(null);
  const water = useRef<THREE.Mesh>(null);

  // Round-bellied body with a soft shoulder and a rolled rim around the lid opening.
  const bodyGeo = useMemo(
    () =>
      lathe([
        [0.0001, 0],
        [0.52, 0],
        [0.62, 0.015],
        [0.69, 0.06],
        [0.735, 0.16],
        [0.75, 0.3],
        [0.74, 0.44],
        [0.705, 0.56],
        [0.64, 0.67],
        [0.55, 0.75],
        [0.44, 0.8],
        [0.36, 0.825],
        [0.345, 0.84],
        [0.35, 0.855],
      ]),
    [],
  );

  // Lid: a shallow dome that sits just inside the rim.
  const lidGeo = useMemo(
    () =>
      lathe([
        [0.345, 0.85],
        [0.33, 0.87],
        [0.26, 0.905],
        [0.15, 0.925],
        [0.0001, 0.93],
      ]),
    [],
  );

  // Gooseneck: leaves the lower belly wide, tapers as it climbs, then bends over to a fine tip.
  const spoutGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [
        [-0.5, 0.16, 0],
        [-0.82, 0.18, 0],
        [-1.08, 0.36, 0],
        [-1.24, 0.72, 0],
        [-1.38, 1.08, 0],
        [-1.55, 1.27, 0],
        [-1.74, 1.24, 0],
        [TIP.x, TIP.y, 0],
      ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      "centripetal",
    );
    return createShapedTube(curve, 120, 18, (t) => 0.115 * Math.pow(1 - t, 1.6) + 0.03 + 0.006 * Math.max(0, (t - 0.94) / 0.06));
  }, []);

  // Handle: a tapered loop, thicker where the hand grips it.
  const handleGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [
        [0.6, 0.68, 0],
        [0.9, 0.78, 0],
        [1.1, 0.6, 0],
        [1.08, 0.32, 0],
        [0.92, 0.17, 0],
        [0.68, 0.14, 0],
      ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    return createShapedTube(curve, 64, 16, (t) => 0.045 + 0.022 * Math.sin(Math.PI * Math.min(1, t * 1.25)), 0.8);
  }, []);

  // Laminar stream: narrows slightly as it falls and speeds up.
  const waterGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.03, 0.021, 1, 20, 8, true);
    g.translate(0, -0.5, 0); // top at 0, extends down to -1
    return g;
  }, []);
  const waterMat = useMemo(
    () =>
      patchMaterial(
        new THREE.MeshPhysicalMaterial({
          color: "#f6fafc",
          roughness: 0.02,
          transparent: true,
          opacity: 0.22,
          ior: 1.33,
          specularIntensity: 1,
          envMapIntensity: 2.6,
          depthWrite: false,
        }),
        {
          key: "water",
          physical: /* glsl */ `
            float wf = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
            diffuseColor.a = clamp(diffuseColor.a + wf * 0.6, 0.0, 0.85);`,
        },
      ),
    [],
  );

  useFrame((state) => {
    const o = outer.current;
    if (o) {
      o.visible = live.kettleVisible;
      o.position.set(live.kettleX, live.kettleY, 0);
      o.rotation.z = live.kettleTilt;
    }
    const w = water.current;
    if (w) {
      const len = live.waterTop - live.waterBottom;
      w.visible = live.water > 0 && len > 0.01;
      w.position.set(live.kettleX - 0.02, live.waterTop, 0);
      const wob = 1 + Math.sin(state.clock.elapsedTime * 23) * 0.025;
      w.scale.set(wob, Math.max(len, 0.001), wob);
    }
  });

  return (
    <group>
      <group ref={outer}>
        <group rotation={[0, -0.35, 0]}>
          <group position={[-TIP.x * 0.9, -TIP.y * 0.9, 0]} scale={0.9}>
            <mesh geometry={bodyGeo} material={m.kettleSteel} castShadow receiveShadow />
            <mesh geometry={lidGeo} material={m.kettleSteel} castShadow />
            {/* lid knob */}
            <mesh position={[0, 0.975, 0]} scale={[1, 0.75, 1]} material={m.handleWood} castShadow>
              <sphereGeometry args={[0.075, 24, 16]} />
            </mesh>
            <mesh position={[0, 0.935, 0]} material={m.handleWood}>
              <cylinderGeometry args={[0.035, 0.05, 0.03, 20]} />
            </mesh>
            <mesh geometry={spoutGeo} material={m.kettleSteel} castShadow />
            <mesh geometry={handleGeo} material={m.handleWood} castShadow />
          </group>
        </group>
      </group>
      <mesh ref={water} geometry={waterGeo} material={waterMat} />
    </group>
  );
}
