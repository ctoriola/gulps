import Nav from "@/components/Nav";
import SceneMount from "@/components/SceneMount";
import StoryTracker from "@/components/StoryTracker";
import Shop from "@/components/Shop";
import Menu from "@/components/Menu";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import Story from "@/components/Story";
import Preloader from "@/components/Preloader";
import { Icon, type IconName } from "@/components/Icons";

type Callout = { icon: IconName; title: string; body: string };
type Step = {
  id: string;
  stage: number;
  /** Small label above the headline. */
  label: string;
  title: React.ReactNode;
  body: string;
  left?: Callout;
  right?: Callout;
  hero?: boolean;
};

// Copy from the Gulpsee content strategy (section 09, Website).
const steps: Step[] = [
  {
    id: "bean",
    stage: 0,
    hero: true,
    label: "Specialty coffee \u00b7 Abuja",
    title: (
      <>
        Closer than you&rsquo;ve
        <br />
        ever looked at coffee.
      </>
    ),
    body: "Scroll to see how a single bean becomes the cup in your hands.",
    left: {
      icon: "leaf",
      title: "Somebody grew this.",
      body: "On the Mambilla Plateau in Taraba and in the highlands of Yirgacheffe, we buy from farms that are paid fairly for what they grow.",
    },
    right: {
      icon: "flame",
      title: "Roasted weekly.",
      body: "Roasted in small batches and served within days of roasting.",
    },
  },
  {
    id: "grind",
    stage: 1,
    label: "01 \u00b7 The grind",
    title: "Crushed, not chopped.",
    body: "Steel burrs crush each bean evenly rather than chopping it, so no part of the coffee is scorched before it reaches your cup.",
    left: { icon: "burr", title: "Set for every drink.", body: "Espresso and pour-over each have their own grind setting." },
  },
  {
    id: "ground",
    stage: 2,
    label: "02 \u00b7 The grounds",
    title: "Every grain the same size.",
    body: "Uniform grounds release their flavour at the same rate. The result is a balanced cup, with nothing over- or under-extracted.",
  },
  {
    id: "cup",
    stage: 3,
    label: "03 \u00b7 The cup",
    title: "Into the cup.",
    body: "Served in hand-thrown ceramic, heavy enough to hold the heat. Every drink is made to order, and nothing waits on a warmer.",
  },
  {
    id: "pour",
    stage: 4,
    label: "04 \u00b7 The pour",
    title: "Poured by hand, in slow circles.",
    body: "Water at 93\u00b0C from a gooseneck kettle wets every ground evenly, bringing the sweetness forward and leaving the bitterness behind.",
  },
];

function CalloutBlock({ c, side }: { c: Callout; side: "left" | "right" }) {
  return (
    <div className={`callout callout-${side}`}>
      <span className="callout-icon">
        <Icon name={c.icon} />
      </span>
      <h3>{c.title}</h3>
      <span className="callout-line" aria-hidden="true" />
      <p>{c.body}</p>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Preloader />
      <Nav />
      <SceneMount />
      <StoryTracker />
      <CartDrawer />

      <main>
        {steps.map((s) => (
          <section key={s.id} id={s.id} className={`stage ${s.hero ? "stage-hero" : ""}`} data-stage={s.stage}>
            <div className="pin">
              <div className="intro">
                <span className="eyebrow">{s.label}</span>
                {s.hero ? <h1 className="display">{s.title}</h1> : <h2 className="display">{s.title}</h2>}
                <p>{s.body}</p>
                {s.hero && (
                  <div className="cta-row">
                    <a href="#menu" className="pill pill-dark">Order now</a>
                    <a href="#pairings" className="pill pill-outline">See the Pairings</a>
                  </div>
                )}
              </div>
              {s.left && <CalloutBlock c={s.left} side="left" />}
              {s.right && <CalloutBlock c={s.right} side="right" />}
            </div>
          </section>
        ))}

        <Shop />
        <Menu />
        <Story />
        <Footer />
      </main>
    </>
  );
}
