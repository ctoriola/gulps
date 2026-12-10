import { gallery, shop } from "@/lib/content";

/** Our story, the gallery next door, and how to find us (content strategy, section 09). */
export default function Story() {
  return (
    <>
      <section id="story" className="info info-story">
        <div className="info-inner reveal">
          <span className="eyebrow">Our story</span>
          <h2 className="display">Gulp. See.</h2>
          <div className="info-cols">
            <p>
              Our name is two verbs, and two ways of finding something out: by tasting and by looking. Gulpsee is a
              coffee shop built for both.
            </p>
            <p>Taste what is in the cup, then see what is on the wall next door. Each is better for the other.</p>
            <p>We don&rsquo;t tell you what to think of a coffee. We show you what goes into it, and leave the judgement to you.</p>
          </div>
        </div>
      </section>

      <section id="gallery" className="info info-gallery">
        <div className="info-inner reveal">
          <span className="eyebrow">The gallery</span>
          <h2 className="display">Our neighbour in art.</h2>
          <p className="info-lead">
            {gallery.name} is a contemporary art gallery showing mostly Nigerian artists. Each of our coffees is paired
            with a work on its walls.
            {gallery.directions ? ` ${gallery.directions}` : ""}
            {gallery.receiptTerms ? ` Bring your Gulpsee receipt: ${gallery.receiptTerms}.` : ""}
          </p>
          {gallery.url && (
            <a className="pill pill-dark" href={gallery.url} target="_blank" rel="noopener noreferrer">
              Visit {gallery.name}
            </a>
          )}
        </div>
      </section>

      <section id="visit" className="info info-visit">
        <div className="info-inner reveal">
          <span className="eyebrow">Visit</span>
          <h2 className="display">Smell it at the door.</h2>
          <p className="info-lead">
            Start with the bowl of beans at the counter. Taste what is in your cup. Then step next door and see what
            is on the wall.
          </p>
          <div className="visit-details">
            <p>{shop.hours}</p>
            <address>
              {shop.address.map((l) => (
                <span key={l}>
                  {l}
                  <br />
                </span>
              ))}
            </address>
          </div>
          <a className="pill pill-outline" href={shop.mapsUrl} target="_blank" rel="noopener noreferrer">
            Get directions
          </a>
        </div>
      </section>
    </>
  );
}
