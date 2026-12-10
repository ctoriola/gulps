import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Procedural roasted coffee bean: a slightly lopsided, bent ellipsoid with a deep
 * S-shaped crease down its flat face. Vertex colours hold the roast tone, the
 * dark crease and the pale silverskin (chaff) that sits inside it.
 * Fine surface texture is added in the material (see materials.ts).
 */
export function createBeanGeometry(detail = 64) {
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75));
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g);

  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const roast = new THREE.Color("#4a2b13");
  const crease = new THREE.Color("#1c0d05");
  const chaff = new THREE.Color("#b08a5e");
  const tmp = new THREE.Color();
  // Narrow features need enough vertices: the low-poly beans get a wider, softer crease.
  const hi = detail >= 64;
  const width = hi ? 0.0012 : 0.006;
  const depth = hi ? 0.2 : 0.18;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Ellipsoid with slightly pointed ends; one end a touch fuller than the other.
    const taper = 1 - 0.13 * Math.pow(Math.abs(y), 3) - 0.035 * y;
    x *= 0.69 * taper;
    z *= 0.53 * taper;
    // The crease side is flat with a rounded shoulder.
    if (z > 0) z *= 0.7 - 0.08 * x * x;
    // Real beans are never symmetric: a gentle bend and a lopsided cheek.
    x += 0.03 * (y * y - 0.35) + 0.02 * Math.sin(y * 2.1 + 0.6);
    const cheek = 1 + 0.06 * Math.sin(Math.atan2(z, x) * 2 + 0.8) + 0.02 * Math.sin(y * 5.3);
    x *= cheek;
    z *= cheek;

    // S-shaped crease, deepest in the middle, closing up towards the tips.
    const cx = 0.05 * Math.sin(y * 3.1 + 0.15) + 0.03 * (y * y - 0.35);
    const d = x - cx;
    const along = Math.pow(Math.max(0, 1 - y * y), 0.8);
    const gRaw = Math.exp(-(d * d) / width) * along;
    let groove = 0;
    let chaffLine = 0;
    if (z > 0) {
      groove = gRaw;
      // the two halves round down into a narrow slit
      const shoulder = Math.exp(-(d * d) / (width * 14)) * along;
      z -= (groove * depth + shoulder * 0.05) * Math.min(1, z / 0.25);
      // Silverskin: a thin pale ribbon right in the bottom of the crease, broken up along its length.
      const broken = 0.5 + 0.5 * Math.sin(y * 17.0 + 1.3) * Math.sin(y * 7.3);
      chaffLine = Math.exp(-(d * d) / (width * 0.18)) * along * THREE.MathUtils.smoothstep(broken, 0.25, 0.6);
    }
    pos.setXYZ(i, x, y, z);

    tmp.copy(roast);
    // Slightly darker at the tips and on the curved back (roast is never perfectly even).
    tmp.multiplyScalar(1 - 0.12 * Math.pow(Math.abs(y), 4) - (z < 0 ? 0.04 : 0));
    tmp.lerp(crease, Math.min(1, groove * 1.15));
    if (hi) tmp.lerp(chaff, Math.min(0.85, chaffLine));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Reusable tube along a curve with a radius that can taper and an elliptical
 * cross-section (squash < 1 flattens it across the curve's plane).
 */
export function createShapedTube(
  curve: THREE.Curve<THREE.Vector3>,
  segments: number,
  radial: number,
  radius: (t: number) => number,
  squash = 1,
  capEnd = false,
) {
  const frames = curve.computeFrenetFrames(segments, false);
  const verts: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = radius(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      // Same orientation as three's TubeGeometry (note the minus), so faces point outwards.
      const c = -Math.cos(a) * r * squash;
      const s = Math.sin(a) * r;
      verts.push(p.x + N.x * c + B.x * s, p.y + N.y * c + B.y * s, p.z + N.z * c + B.z * s);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = (i + 1) * (radial + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  if (capEnd) {
    // Close the far end with a fan so the opening reads as a lip, not a hole.
    curve.getPointAt(1, p);
    const centre = verts.length / 3;
    verts.push(p.x, p.y, p.z);
    const ring = segments * (radial + 1);
    for (let j = 0; j < radial; j++) idx.push(ring + j, centre, ring + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Outer radius of the cup at normalised height y (0 = foot, 1 = rim). */
export const cupOuter = (y: number) => 0.4 + 0.24 * (1 - (1 - y) * (1 - y));
export const CUP_WALL = 0.045;
export const CUP_FLOOR = 0.07;
export const cupInner = (y: number) => cupOuter(y) - CUP_WALL;

/**
 * Hand-thrown style ceramic cup (lathe). Glossy cream glaze dripping over
 * a speckled terracotta clay base, done with vertex colours.
 */
export function createCupGeometry() {
  const pts: THREE.Vector2[] = [];
  const steps = 70;
  // inside floor -> inner wall up
  pts.push(new THREE.Vector2(0.0001, CUP_FLOOR));
  pts.push(new THREE.Vector2(cupInner(CUP_FLOOR) * 0.8, CUP_FLOOR));
  for (let i = 0; i <= steps; i++) {
    const y = CUP_FLOOR + 0.02 + ((1 - CUP_FLOOR - 0.02) * i) / steps;
    pts.push(new THREE.Vector2(cupInner(y), y));
  }
  // rounded rim
  for (let i = 1; i < 8; i++) {
    const a = Math.PI - (Math.PI * i) / 8;
    pts.push(
      new THREE.Vector2(
        cupOuter(1) - CUP_WALL / 2 + Math.cos(a) * (CUP_WALL / 2),
        1 + Math.sin(a) * (CUP_WALL / 2),
      ),
    );
  }
  // outer wall down
  for (let i = steps; i >= 0; i--) {
    const y = (1 * i) / steps;
    pts.push(new THREE.Vector2(cupOuter(y), y));
  }
  // foot ring
  pts.push(new THREE.Vector2(0.37, -0.03));
  pts.push(new THREE.Vector2(0.33, -0.04));
  pts.push(new THREE.Vector2(0.0001, -0.04));

  // Lathe normals face outward when the profile runs bottom-to-top.
  pts.reverse();
  const g = new THREE.LatheGeometry(pts, 160);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const glazeAttr = new Float32Array(pos.count);
  const glaze = new THREE.Color("#eee5d3");
  const glazeThin = new THREE.Color("#cfae86"); // glaze breaking thin over the clay
  const clay = new THREE.Color("#a5795a"); // toasted stoneware
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const inside = y > 0.02 && r < cupOuter(Math.min(1, y)) - CUP_WALL * 0.5;
    // Dipped glaze: a gently wavy line with a few long, narrow drips.
    const drips =
      0.07 * Math.pow(Math.max(0, Math.sin(a * 2 + 2.1)), 50) +
      0.045 * Math.pow(Math.max(0, Math.sin(a * 3 + 0.7)), 70);
    const line = 0.4 + 0.025 * Math.sin(a * 2 + 1.2) + 0.015 * Math.sin(a * 9 + 0.4) - drips;
    let t = 1;
    if (!inside && y < 0.999) t = THREE.MathUtils.smoothstep(y, line - 0.012, line + 0.03);
    // Glaze is thinner just above the line, so it reads warmer there.
    const thin = !inside ? 1 - THREE.MathUtils.smoothstep(y, line + 0.0, line + 0.09) : 0;
    c.copy(clay).lerp(glaze, t);
    if (t > 0) c.lerp(glazeThin, 0.55 * thin * t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    glazeAttr[i] = t;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("glaze", new THREE.BufferAttribute(glazeAttr, 1));
  g.computeVertexNormals();
  return g;
}

/** C-shaped ear handle: a flattened strap that tapers where it meets the wall. */
export function createCupHandleGeometry() {
  const curve = new THREE.CatmullRomCurve3(
    [
      [0.6, 0.82, 0],
      [0.78, 0.86, 0],
      [0.9, 0.72, 0],
      [0.9, 0.5, 0],
      [0.8, 0.34, 0],
      [0.49, 0.27, 0],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  return createShapedTube(curve, 64, 20, (t) => 0.05 * (1 - 0.18 * Math.sin(Math.PI * t)) * (t < 0.08 || t > 0.92 ? 1.15 : 1), 0.62);
}

/** Soft round sprite for steam. */
export function createSoftTexture() {
  const s = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const ctx = cv.getContext("2d")!;
  const grd = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.5)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

/**
 * Machined burr surface: a surface of revolution whose radius is cut by sharp,
 * spiralling teeth. radius(v) and y(v) describe the profile (v: 0..1).
 */
export function createToothedSurface(
  radius: (v: number) => number,
  y: (v: number) => number,
  teeth: number,
  twist: number,
  depth: number,
  segU = 288,
  segV = 28,
) {
  const verts: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const a = u * Math.PI * 2;
      const ph = (u * teeth + v * twist) % 1;
      // sharp cutting edge on one side, a gentle ramp on the other
      const tooth = ph < 0.8 ? ph / 0.8 : 1 - (ph - 0.8) / 0.2;
      const r = radius(v) * (1 - depth * (1 - tooth));
      verts.push(Math.cos(a) * r, y(v), Math.sin(a) * r);
    }
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + segU + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1); // faces point outwards
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
