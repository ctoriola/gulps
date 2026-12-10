"use client";

import { useCart } from "@/lib/cart";
import { drinks, naira } from "@/lib/products";
import { unnamedDrink } from "@/lib/content";

function UnnamedMenu() {
  const { add } = useCart();
  const d = drinks.find((x) => x.id === unnamedDrink.productId);
  const n = unnamedDrink.scanThreshold;
  return (
    <div className="unnamed reveal">
      <div className="unnamed-copy">
        <span className="eyebrow">New on the menu</span>
        <h3 className="display">No name yet.</h3>
        <p>
          New drinks launch with their ingredients and price only. The name is made public once{" "}
          {n ? `${n} guests have` : "enough guests have"} scanned the QR code in the shop, or after seven days, whichever
          comes first.
        </p>
        <p>Scan the code on the menu board or your cup sleeve to learn it early. Online orders will show the name once it is public.</p>
        {unnamedDrink.scans !== null && n && (
          <p className="unnamed-count">
            <strong>
              {unnamedDrink.scans} of {n} scans.
            </strong>
          </p>
        )}
        <p className="unnamed-small">Ingredients are always listed in full, so allergen and dietary information is never withheld. Only the name is.</p>
      </div>
      {d && (
        <div className="unnamed-drink">
          <span className="unnamed-lock" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <p className="unnamed-contents">{unnamedDrink.contents}</p>
          <p className="unnamed-price">{naira(d.price)}</p>
          <button className="pill pill-dark pill-sm" onClick={() => add(d.id)}>
            Add to order
          </button>
        </div>
      )}
    </div>
  );
}

export default function Menu() {
  const { add } = useCart();
  return (
    <section id="menu" className="menu" data-stage-end>
      <div className="menu-inner">
        <div className="menu-head reveal">
          <span className="eyebrow">Menu</span>
          <h2 className="display">Brewed to order</h2>
          <p>Every drink is made with the beans you have just seen, and prepared only when you order it.</p>
        </div>
        <UnnamedMenu />
        <ul className="menu-grid">
          {drinks
            .filter((d) => d.id !== unnamedDrink.productId)
            .map((d) => (
              <li key={d.id} className="menu-item reveal">
                <div>
                  <h3>{d.name}</h3>
                  <p>{d.notes}</p>
                </div>
                <div className="menu-buy">
                  <span>{naira(d.price)}</span>
                  <button className="round-btn" onClick={() => add(d.id)} aria-label={`Add ${d.name} to order`}>+</button>
                </div>
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
}
