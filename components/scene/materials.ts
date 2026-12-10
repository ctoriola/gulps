import * as THREE from "three";
import { useTextures } from "./textures";
import { getQuality } from "@/lib/quality";
import { NOISE, OBJ_POS_VERTEX } from "./glsl";

let cache: ReturnType<typeof make> | null = null;

type Patch = {
  /** Unique per shader variant (three caches programs by this). */
  key: string;
  /** Extra fragment declarations. */
  frag?: string;
  /** Runs after the vertex/instance colour is applied: edit diffuseColor.rgb. */
  color?: string;
  /** Runs after roughness is read: edit roughnessFactor. */
  roughness?: string;
  /** Runs after normal maps: edit the view-space normal (use gBump). */
  normal?: string;
  /** Runs once the physical material is set up: edit material.clearcoat etc. */
  physical?: string;
  /** Extra vertex attribute -> varying passthroughs, e.g. ["glaze"]. */
  attrs?: string[];
  uniforms?: Record<string, THREE.IUniform>;
};

/**
 * Adds procedural detail to a standard three.js material. Detail is computed
 * from the object-space position (vObj), scaled by the object's world size
 * (vScale) so bump strength is the same for a big hero bean and a small one.
 */
export function patchMaterial<T extends THREE.MeshStandardMaterial>(mat: T, p: Patch): T {
  // Budget phones keep the plain material: same colours and shapes, no per-pixel noise.
  if (getQuality().low) return mat;
  const attrs = p.attrs ?? [];
  mat.customProgramCacheKey = () => p.key;
  mat.onBeforeCompile = (shader) => {
    if (p.uniforms) Object.assign(shader.uniforms, p.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        ${OBJ_POS_VERTEX.decl}
        varying float vScale;
        ${attrs.map((a) => `attribute float ${a}; varying float v_${a};`).join("\n")}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${OBJ_POS_VERTEX.main}
        vScale = length(modelMatrix[0].xyz);
        #ifdef USE_INSTANCING
          vScale *= length(instanceMatrix[0].xyz);
        #endif
        ${attrs.map((a) => `v_${a} = ${a};`).join("\n")}`,
      );
    let f = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vObj;
      varying float vScale;
      ${attrs.map((a) => `varying float v_${a};`).join("\n")}
      ${Object.keys(p.uniforms ?? {}).map((u) => `uniform float ${u};`).join("\n")}
      ${NOISE}
      ${p.frag ?? ""}`,
    );
    if (p.color) f = f.replace("#include <color_fragment>", `#include <color_fragment>\n${p.color}`);
    if (p.roughness) f = f.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${p.roughness}`);
    if (p.normal) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${p.normal}`);
    if (p.physical) f = f.replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${p.physical}`);
    shader.fragmentShader = f;
  };
  return mat;
}

function make() {
  const t = useTextures();
  // Phones skip the extra BRDF lobes (sheen, anisotropy, most clearcoat) that
  // each add a full lighting evaluation per pixel, and use fewer noise octaves.
  const m = getQuality().tier === "mobile";
  const OCT = m ? 2 : 4;

  return {
    // Roasted bean: wrinkled, slightly pitted surface; uneven roast colour; oily
    // and dry patches. All procedural in 3D, so nothing stretches across the sides.
    bean: patchMaterial(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.5,
        clearcoat: m ? 0 : 0.45,
        clearcoatRoughness: 0.32,
        sheen: m ? 0 : 0.35,
        sheenRoughness: 0.6,
        sheenColor: new THREE.Color("#6e4a30"),
        envMapIntensity: 1.0,
      }),
      {
        key: `bean-${OCT}`,
        color: /* glsl */ `
          float mott = gFbm(vObj * 3.4 + 2.0, 3);
          diffuseColor.rgb *= 0.78 + 0.44 * mott;
          // a few darker roast spots
          diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.62, 0.8, gNoise(vObj * 11.0));`,
        roughness: /* glsl */ `
          roughnessFactor = clamp(0.3 + 0.4 * gFbm(vObj * 5.0 + 7.0, 2), 0.12, 1.0);`,
        normal: /* glsl */ `
          // fine wrinkles running lengthwise, plus tiny pores
          float wr = 1.0 - abs(2.0 * gFbm(vObj * vec3(9.0, 3.2, 9.0), ${OCT}) - 1.0);
          float pit = gNoise(vObj * 70.0);
          float bh = (wr * wr * wr * 0.75 + pit * 0.25) * 0.0065 * vScale;
          normal = gBump(-vViewPosition, normal, bh, faceDirection);`,
      },
    ),
    // Ground coffee in the cup: a granular, matte surface.
    groundsBed: patchMaterial(
      new THREE.MeshStandardMaterial({ color: "#3c2110", roughness: 0.95 }),
      {
        key: "grounds-bed",
        color: /* glsl */ `
          float g = gNoise(vObj * 120.0);
          diffuseColor.rgb *= 0.55 + 0.8 * g * (0.7 + 0.6 * gNoise(vObj * 9.0));`,
        normal: /* glsl */ `
          float gh = (gNoise(vObj * 120.0) * 0.6 + gNoise(vObj * 260.0) * 0.4) * 0.006 * vScale;
          normal = gBump(-vViewPosition, normal, gh, faceDirection);`,
      },
    ),
    // Powder-coated grinder body.
    matteBlack: new THREE.MeshPhysicalMaterial({
      color: "#1b1918",
      roughness: 0.48,
      metalness: 0.1,
      normalMap: t.powderNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      clearcoat: m ? 0 : 0.25,
      clearcoatRoughness: 0.45,
    }),
    gloss: new THREE.MeshPhysicalMaterial({ color: "#0b0a0a", roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }),
    inner: new THREE.MeshStandardMaterial({ color: "#2a2725", roughness: 0.85, metalness: 0.1 }),
    // Brushed stainless steel with anisotropic highlights.
    steel: new THREE.MeshPhysicalMaterial({
      color: "#f2f1ee",
      metalness: 1,
      roughness: 0.3,
      roughnessMap: t.brushedRough,
      normalMap: t.brushedNormal,
      normalScale: new THREE.Vector2(0.12, 0.12),
      anisotropy: m ? 0 : 0.6,
      envMapIntensity: 1.9,
    }),
    // Satin-polished kettle steel: smoother than the grinder trim, with soft, wide reflections.
    kettleSteel: patchMaterial(
      new THREE.MeshPhysicalMaterial({
        color: "#dedcd7",
        metalness: 1,
        roughness: 0.34,
        anisotropy: m ? 0 : 0.55,
        anisotropyRotation: Math.PI / 2,
        envMapIntensity: 1.35,
      }),
      {
        key: "kettle-steel",
        roughness: /* glsl */ `roughnessFactor = 0.3 + 0.1 * gFbm(vObj * vec3(3.0, 90.0, 3.0), 2);`,
      },
    ),
    // Hardened steel burrs: machined, a little darker than the trim.
    burrSteel: new THREE.MeshPhysicalMaterial({
      color: "#b9b6b0",
      metalness: 1,
      roughness: 0.32,
      anisotropy: m ? 0 : 0.4,
      envMapIntensity: 1.4,
    }),
    darkSteel: new THREE.MeshPhysicalMaterial({
      color: "#9a9792",
      roughness: 0.38,
      metalness: 1,
      flatShading: true,
      anisotropy: m ? 0 : 0.5,
      envMapIntensity: 1.2,
    }),
    white: new THREE.MeshBasicMaterial({ color: "#f2ede4" }),
    // Glass: almost invisible face-on, brighter at the edges like real glass (Fresnel).
    glass: patchMaterial(
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        roughness: 0.03,
        metalness: 0,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        specularIntensity: 1,
        envMapIntensity: 2.4,
      }),
      {
        key: "glass",
        physical: /* glsl */ `
          float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
          diffuseColor.a = clamp(diffuseColor.a + fres * 0.55, 0.0, 0.7);`,
      },
    ),
    // Hand-thrown speckled stoneware: raw toasted clay at the foot, glossy cream
    // glaze above (thinner and warmer where it breaks), iron speckles through both.
    ceramic: patchMaterial(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.35,
        normalMap: t.ceramicNormal,
        normalScale: new THREE.Vector2(0.06, 0.06),
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        sheen: m ? 0 : 0.12,
        envMapIntensity: 1.05,
      }),
      {
        key: "ceramic",
        attrs: ["glaze"],
        color: /* glsl */ `
          float sp = gNoise(vObj * 420.0) * gNoise(vObj * 61.0 + 4.0);
          float speck = smoothstep(0.5, 0.62, sp);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.09, 0.05), speck * mix(0.9, 0.7, v_glaze));
          // the raw clay is never one flat colour
          diffuseColor.rgb *= mix(0.86 + 0.24 * gFbm(vObj * 14.0, 3), 1.0, v_glaze);
          // glaze pools and thins a little: soft tonal variation
          diffuseColor.rgb *= 0.95 + 0.08 * gFbm(vObj * 6.0, 2);`,
        roughness: /* glsl */ `
          roughnessFactor = mix(0.86, 0.32, v_glaze);`,
        normal: /* glsl */ `
          float ch = (gNoise(vObj * 90.0) * 0.7 + gNoise(vObj * 300.0) * 0.3) * 0.0022 * vScale * (1.0 - v_glaze);
          normal = gBump(-vViewPosition, normal, ch, faceDirection);`,
        physical: /* glsl */ `
          material.clearcoat *= smoothstep(0.2, 0.9, v_glaze);`,
      },
    ),
    handleGlaze: patchMaterial(
      new THREE.MeshPhysicalMaterial({
        color: "#ece3d2",
        roughness: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      }),
      {
        key: "handle-glaze",
        color: /* glsl */ `
          float sp2 = gNoise(vObj * 420.0) * gNoise(vObj * 61.0 + 4.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.09, 0.05), smoothstep(0.5, 0.62, sp2) * 0.7);`,
      },
    ),
    grounds: new THREE.MeshStandardMaterial({ color: "#4a2a12", roughness: 0.95, flatShading: true }),
    // Matte black handle (heat-resistant resin), like a real pour-over kettle.
    handleWood: new THREE.MeshPhysicalMaterial({
      color: "#1c1916",
      roughness: 0.62,
      clearcoat: m ? 0 : 0.2,
      clearcoatRoughness: 0.5,
    }),
  };
}

export function useMaterials() {
  if (!cache) cache = make();
  return cache;
}
