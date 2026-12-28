import { gallery, pairings, shop } from "@/lib/content";
import OpenNow from "./OpenNow";

/** Our story, the gallery next door, and how to find us (content strategy, section 09). */
export default function Story() {
  const art = gallery.featured;
  return (
    <>
      <section id="story" className="info info-story">
        <div className="info-inner info-split">
          <div className="reveal">
            <span className="eyebrow">Our story</span>
            <h2 className="display">Gulp. See.</h2>
            <div className="info-stack">
              <p>
                Our name is two verbs, and two ways of finding something out: by tasting and by looking. Gulpsee is a
                coffee shop built for both.
              </p>
              <p>Taste what is in the cup, then see what is on the wall next door. Each is better for the other.</p>
              <p>We don&rsquo;t tell you what to think of a coffee. We show you what goes into it, and leave the judgement to you.</p>
            </div>
          </div>
          <figure className="story-visual reveal" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="story-bean" src="/stills/bean-hero.webp" alt="" width={450} height={680} loading="lazy" decoding="async" />
            <span className="story-floor" />
            <div className="verb verb-gulp">
              <strong>gulp</strong> <em>verb</em>
              <span>To drink deeply.</span>
            </div>
            <div className="verb verb-see">
              <strong>see</strong> <em>verb</em>
              <span>To look, and understand.</span>
            </div>
          </figure>
        </div>
      </section>

      <section id="gallery" className="info info-gallery">
        <div className="info-inner info-split">
          <div className="reveal">
            <span className="eyebrow">The gallery</span>
            <h2 className="display">Our neighbour in art.</h2>
            <p className="info-lead">
              {gallery.name} is a contemporary art gallery showing mostly Nigerian artists. Each of our coffees is
              paired with a work on its walls.
              {gallery.directions ? ` ${gallery.directions}` : ""}
              {gallery.receiptTerms ? ` Bring your Gulpsee receipt: ${gallery.receiptTerms}.` : ""}
            </p>
            {gallery.url && (
              <a className="pill pill-dark" href={gallery.url} target="_blank" rel="noopener noreferrer">
                Visit {gallery.name}
              </a>
            )}
          </div>
          <figure className="wall reveal">
            <span className="wall-spot" aria-hidden="true" />
            {art ? (
              <a
                className="frame"
                href={art.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ aspectRatio: `${art.width} / ${art.height}` }}
              >
                <div className="frame-mat">
                  <div className="frame-canvas">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={art.image} alt={`${art.title} by ${art.artist}`} width={art.width} height={art.height} loading="lazy" decoding="async" />
                  </div>
                </div>
              </a>
            ) : (
              <div className="frame" aria-hidden="true">
                <div className="frame-mat">
                  <div className="frame-canvas">
                    <span className="fc-blob fc-a" />
                    <span className="fc-blob fc-b" />
                    <span className="fc-blob fc-c" />
                  </div>
                </div>
              </div>
            )}
            {art ? (
              <figcaption className="wall-label">
                <strong>{art.artist}</strong>
                <em>{art.title}</em>
                <span>{art.medium}</span>
                <span>On view at {gallery.name}</span>
              </figcaption>
            ) : (
              <figcaption className="wall-label">
                <strong>Pairing no. 1</strong>
                <span>Artist and work to be revealed{pairings.revealWhen ? ` ${pairings.revealWhen}` : ""}.</span>
                <span>On view at {gallery.name}.</span>
              </figcaption>
            )}
          </figure>
        </div>
      </section>

      <section id="visit" className="info info-visit">
        <div className="info-inner info-split">
          <div className="reveal">
            <span className="eyebrow">Visit</span>
            <h2 className="display">Smell it at the door.</h2>
            <p className="info-lead">
              Start with the bowl of beans at the counter. Taste what is in your cup. Then step next door and see what
              is on the wall.
            </p>
            <address className="visit-address">
              {shop.address.map((l) => (
                <span key={l}>
                  {l}
                  <br />
                </span>
              ))}
            </address>
            <a className="pill pill-outline" href={shop.mapsUrl} target="_blank" rel="noopener noreferrer">
              Get directions
            </a>
          </div>
          <figure className="visit-visual reveal">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="visit-cup" src="/stills/cup-hero.webp" alt="" aria-hidden="true" width={1100} height={1396} loading="lazy" decoding="async" />
            <OpenNow />
          </figure>
        </div>
      </section>
    </>
  );
}
