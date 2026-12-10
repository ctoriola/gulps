// Shared GLSL for procedural surface detail. Everything is computed from the
// object-space position (not UVs), so the detail never stretches or seams.

/** Value noise + fbm in 3D, and bump-mapping from a procedural height. */
export const NOISE = /* glsl */ `
float gHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float gNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i + vec3(0,0,0)), gHash(i + vec3(1,0,0)), f.x),
                 mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), f.x),
                 mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float gFbm(vec3 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= oct) break;
    s += a * gNoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s;
}
/** Bends the shading normal by the screen-space slope of a height value. */
vec3 gBump(vec3 surfPos, vec3 n, float h, float faceDir) {
  vec3 sx = dFdx(surfPos);
  vec3 sy = dFdy(surfPos);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - grad);
}
`;

/** Vertex: pass the object-space position on (offset per instance so clones differ). */
export const OBJ_POS_VERTEX = {
  decl: "varying vec3 vObj;",
  main: /* glsl */ `vObj = position;
  #ifdef USE_INSTANCING
    vObj += instanceMatrix[3].xyz * 7.31;
  #endif`,
};
