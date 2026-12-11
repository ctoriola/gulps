"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createCupGeometry, createCupHandleGeometry, createSoftTexture, cupInner } from "./geometry";
import { patchMaterial, useMaterials } from "./materials";
import { live } from "./director";
import { getQuality } from "@/lib/quality";
import { NOISE } from "./glsl";

const LOW = getQuality().low;
const WISPS = LOW ? 2 : 3;

/** Thin, curling wisps of steam: scrolling 3D noise inside a soft, swaying column. */
function makeSteamMaterial(seed: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uSeed: { value: seed } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity, uSeed;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        float y = vUv.y;
        // the column drifts and curls more the higher it rises
        float x = vUv.x - 0.5 + sin(y * 4.0 + uTime * 0.7 + uSeed * 3.0) * 0.09 * y
                  + sin(y * 9.0 - uTime * 1.3 + uSeed) * 0.025 * y;
        float width = 0.05 + 0.2 * y;
        float column = exp(-pow(x / width, 2.0));
        float n = gFbm(vec3(x * 5.0, y * 2.6 - uTime * 0.45, uSeed * 7.0 + uTime * 0.05), ${LOW ? 2 : 4});
        float wisps = smoothstep(0.45, 0.95, n);
        float fade = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.45, 1.0, y));
        float a = column * wisps * fade * uOpacity;
        gl_FragColor = vec4(vec3(1.0, 0.985, 0.965), a);
      }`,
  });
}

/** Freshly brewed black coffee: dark and glossy, a lighter meniscus and fine bubbles
 *  at the rim, and rings rippling out while the kettle pours. */
function makeCoffeeMaterial(uniforms: { uTime: THREE.IUniform; uPour: THREE.IUniform }) {
  return patchMaterial(
    new THREE.MeshPhysicalMaterial({
      color: "#1b0b04",
      roughness: 0.06,
      metalness: 0,
      ior: 1.34,
      specularIntensity: 1,
      envMapIntensity: 1.25,
    }),
    {
      key: "coffee",
      uniforms,
      color: /* glsl */ `
        float r = length(vObj.xy);
        // depth: the coffee looks lighter and redder where it is shallow at the edge
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.14, 0.06), smoothstep(0.9, 1.0, r) * 0.35);
        // a thin line of fine bubbles where the coffee meets the cup
        float bub = smoothstep(0.66, 0.8, gNoise(vec3(vObj.xy * 190.0, 1.0)));
        float ring = smoothstep(0.955, 0.985, r);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.36, 0.21), bub * ring * 0.8);`,
      roughness: /* glsl */ `
        roughnessFactor = mix(0.05, 0.3, smoothstep(0.955, 0.985, length(vObj.xy)));`,
      normal: /* glsl */ `
        float rr = length(vObj.xy);
        float ripple = sin(rr * 55.0 - uTime * 9.0) * exp(-rr * 2.5) * uPour;
        float drift = gNoise(vec3(vObj.xy * 5.0, uTime * 0.35));
        float lh = (ripple * 0.5 + drift * 0.3) * 0.006 * vScale;
        normal = gBump(-vViewPosition, normal, lh, faceDirection);`,
    },
  );
}

export function Cup() {
  const m = useMaterials();
  const group = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const mound = useRef<THREE.Mesh>(null);
  const liquid = useRef<THREE.Mesh>(null);
  const steam = useRef<THREE.Group>(null);

  const cupGeo = useMemo(() => createCupGeometry(), []);
  const handleGeo = useMemo(() => createCupHandleGeometry(), []);
  const soft = useMemo(() => createSoftTexture(), []);

  // A loose, uneven bed of grounds (not a smooth dome).
  const moundGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 64, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const n =
        1 +
        0.1 * Math.sin(x * 13.1 + 1.7) * Math.cos(z * 11.3) +
        0.06 * Math.sin(x * 29.7 - z * 23.1) +
        0.04 * Math.cos(x * 51.3 + z * 47.9);
      p.setY(i, p.getY(i) * n);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const coffeeUniforms = useMemo(() => ({ uTime: { value: 0 }, uPour: { value: 0 } }), []);
  const liquidMat = useMemo(() => makeCoffeeMaterial(coffeeUniforms), [coffeeUniforms]);
  const steamMats = useMemo(() => Array.from({ length: WISPS }, (_, i) => makeSteamMaterial(i * 1.37 + 0.4)), []);

  const shadowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: soft,
        transparent: true,
        depthWrite: false,
        color: "#3a2410",
        opacity: 0.35,
      }),
    [soft],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const g = group.current;
    if (!g) return;
    g.position.set(live.cupX, live.cupY, 0);
    g.scale.setScalar(live.cupScale);
    g.visible = live.s > 1.6;
    if (spin.current) spin.current.rotation.y = live.cupRotY;

    const gl = live.groundsLevel;
    if (mound.current) {
      const r = cupInner(gl) * 0.98;
      mound.current.visible = live.s > 2.1 && live.liquid < 1;
      mound.current.position.y = gl - 0.04;
      mound.current.scale.set(r, 0.07 + 0.05 * (gl - 0.1) * 4, r);
    }
    coffeeUniforms.uTime.value = t;
    coffeeUniforms.uPour.value = live.water;
    if (liquid.current) {
      const r = cupInner(live.liquidLevel) * 0.995;
      liquid.current.visible = live.liquid > 0;
      liquid.current.position.y = live.liquidLevel;
      liquid.current.scale.set(r, r, r);
    }
    if (steam.current) {
      steam.current.children.forEach((c, i) => {
        c.quaternion.copy(state.camera.quaternion);
        c.position.set((i - 1) * 0.14, 1.95 + i * 0.08, (i - 1) * 0.05);
        const mat = steamMats[i];
        mat.uniforms.uTime.value = t;
        mat.uniforms.uOpacity.value = live.steam * (0.15 - i * 0.025);
      });
    }
  });

  return (
    <group ref={group}>
      {/* soft contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.036, 0]} material={shadowMat}>
        <planeGeometry args={[1.6, 1.6]} />
      </mesh>
      {/* invisible floor that only shows the cast shadow (desktop: phones have no shadow maps,
          so this full-size transparent plane would cost fill-rate for nothing) */}
      {getQuality().tier === "desktop" && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.035, 0]} receiveShadow>
          <planeGeometry args={[6, 6]} />
          <shadowMaterial transparent opacity={0.18} color="#3a2410" />
        </mesh>
      )}
      <group ref={spin}>
        <mesh geometry={cupGeo} material={m.ceramic} castShadow receiveShadow />
        <mesh geometry={handleGeo} material={m.handleGlaze} castShadow receiveShadow />
        <mesh ref={mound} geometry={moundGeo} material={m.groundsBed} receiveShadow />
        <mesh ref={liquid} rotation={[-Math.PI / 2, 0, 0]} material={liquidMat}>
          <circleGeometry args={[1, 96]} />
        </mesh>
      </group>
      <group ref={steam}>
        {steamMats.map((mat, i) => (
          <mesh key={i} material={mat}>
            <planeGeometry args={[1.3, 2.4]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
