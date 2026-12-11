// Decides once, on the client, how much rendering work the device can take.
//
//   desktop  full quality (shadows, post-processing, procedural surface detail)
//   mobile   phones and tablets: no shadows/post, lighter detail
//   + low    budget phones (little memory, few cores, entry-level GPU):
//            plain materials, fewer objects, lower resolution
//   gl=false no WebGL2 at all: the site shows still renders instead of 3D
//
// Testing: add ?quality=high | phone | low | stills to the URL to force a mode.
export type Tier = "mobile" | "desktop";

type Quality = {
  tier: Tier;
  /** Budget device: cheapest materials and counts. */
  low: boolean;
  /** Can run the 3D scene at all (WebGL2). */
  gl: boolean;
  grounds: number;
  beanDetail: number;
  pile: number;
  envRes: number;
  hdri: string;
  maxDpr: number;
  minDpr: number;
};
let cached: Quality | null = null;

/** Keep in sync with the HDRI preload links in app/layout.tsx. */
export const MOBILE_MEDIA = "(pointer: coarse), (max-width: 819px)";

/** Remembered between visits when a phone turned out too slow for the normal phone mode. */
export const LOW_KEY = "gulpsee-gfx";

// Entry-level mobile GPUs common in budget Android phones (Tecno, Infinix, itel,
// older Samsung A/M series, Redmi): Mali 4xx/T-series/G31-G57, PowerVR, older Adreno.
const WEAK_GPU = /Mali-(4\d\d|T\d+|G3\d|G5[0-7])|PowerVR|Adreno \(TM\) ([1-5]\d\d|6[01]\d)\b/i;

function probeGL(): { gl: boolean; renderer: string } {
  try {
    const c = document.createElement("canvas");
    const ctx = c.getContext("webgl2");
    if (!ctx) return { gl: false, renderer: "" };
    const ext = ctx.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER));
    ctx.getExtension("WEBGL_lose_context")?.loseContext();
    return { gl: true, renderer };
  } catch {
    return { gl: false, renderer: "" };
  }
}

export function getQuality() {
  if (cached) return cached;
  let tier: Tier = "desktop";
  let low = false;
  let gl = true;
  if (typeof window !== "undefined") {
    // Touch devices and narrow windows. (Width only: many laptops have
    // viewports under 820px tall and must still get the desktop renderer.)
    if (window.matchMedia(MOBILE_MEDIA).matches) tier = "mobile";
    const probe = probeGL();
    gl = probe.gl;
    if (tier === "mobile") {
      const nav = navigator as Navigator & { deviceMemory?: number };
      const memory = nav.deviceMemory ?? 8; // only Chrome reports it
      const cores = nav.hardwareConcurrency ?? 8;
      let remembered = null;
      try {
        remembered = localStorage.getItem(LOW_KEY);
      } catch {}
      low = memory <= 3 || cores <= 4 || WEAK_GPU.test(probe.renderer) || remembered === "low";
    }
    const force = new URLSearchParams(window.location.search).get("quality");
    if (force === "high") [tier, low] = ["desktop", false];
    if (force === "phone") [tier, low] = ["mobile", false];
    if (force === "low") [tier, low] = ["mobile", true];
    if (force === "stills") gl = false;
  }
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  cached =
    tier === "desktop"
      ? { tier, low, gl, grounds: 3800, beanDetail: 144, pile: 85, envRes: 512, hdri: "/hdri/studio_small_09_1k.hdr", maxDpr: Math.min(dpr, 1.75), minDpr: 1 }
      : low
        ? { tier, low, gl, grounds: 1200, beanDetail: 64, pile: 28, envRes: 128, hdri: "/hdri/studio_small_09_512.hdr", maxDpr: Math.min(dpr, 1.5), minDpr: 0.75 }
        : { tier, low, gl, grounds: 2200, beanDetail: 96, pile: 45, envRes: 256, hdri: "/hdri/studio_small_09_512.hdr", maxDpr: Math.min(dpr, 2), minDpr: 1 };
  return cached;
}
