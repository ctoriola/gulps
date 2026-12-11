import { STAGES } from "@/lib/story";

/**
 * For phones that cannot run the 3D scene: photo-quality renders of each story
 * step (captured from the real 3D models), crossfading as the visitor scrolls.
 * The scroll tracker sets <html data-stage="n">; CSS shows the matching image.
 * Portrait screens get tall renders, landscape screens wide ones.
 */
export default function SceneStills() {
  return (
    <>
      <div className="scene-layer scene-stills ready" aria-hidden="true">
        {STAGES.map((name, i) => (
          <picture key={name}>
            <source media="(orientation: landscape)" srcSet={`/stills/wide-${i}.webp`} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/stills/tall-${i}.webp`} data-s={i} alt="" decoding="async" loading={i < 2 ? "eager" : "lazy"} />
          </picture>
        ))}
      </div>
      <div className="lens" aria-hidden="true" />
    </>
  );
}
