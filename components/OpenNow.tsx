"use client";

import { useEffect, useState } from "react";
import { shop } from "@/lib/content";

const fmt = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

/** Opening hours, with a live "Open now / Closed" line in Abuja time. */
export default function OpenNow() {
  const [now, setNow] = useState<{ day: number; hour: number } | null>(null);

  useEffect(() => {
    const read = () => {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: shop.timeZone,
        weekday: "short",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      }).formatToParts(new Date());
      const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
      const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
      setNow({ day, hour: Number(get("hour")) + Number(get("minute")) / 60 });
    };
    read();
    const t = window.setInterval(read, 60_000);
    return () => window.clearInterval(t);
  }, []);

  const today = now ? shop.week.find((w) => w.days.includes(now.day)) : undefined;
  const open = !!(now && today && now.hour >= today.open && now.hour < today.close);
  let status = "";
  if (now && today) {
    if (open) status = `Open now · until ${fmt(today.close)}`;
    else if (now.hour < today.open) status = `Closed · opens ${fmt(today.open)} today`;
    else {
      const next = shop.week.find((w) => w.days.includes((now.day + 1) % 7));
      status = next ? `Closed · opens ${fmt(next.open)} tomorrow` : "Closed";
    }
  }

  return (
    <div className="hours-card">
      <p className={`hours-status ${now ? (open ? "is-open" : "is-closed") : ""}`} aria-live="polite">
        <span className="hours-dot" aria-hidden="true" />
        {status || "Opening hours"}
      </p>
      <dl>
        {shop.week.map((w) => (
          <div key={w.label} className={now && w.days.includes(now.day) ? "today" : undefined}>
            <dt>{w.label}</dt>
            <dd>
              {fmt(w.open)} to {fmt(w.close)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
