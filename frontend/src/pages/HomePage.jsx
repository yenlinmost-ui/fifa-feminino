import { useEffect } from "react";
import { homeHtml } from "./homeHtml";
import "./home.css";

export default function HomePage() {
  useEffect(() => {
    const target = new Date("2027-06-24T00:00:00-03:00").getTime();
    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      const set = (k, v) => {
        const el = document.querySelector(`[data-countdown-${k}]`);
        if (el) el.textContent = String(v);
      };
      set("dias", d);
      set("horas", String(h).padStart(2, "0"));
      set("min", String(m).padStart(2, "0"));
      set("seg", String(s).padStart(2, "0"));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return <div data-testid="home-page" dangerouslySetInnerHTML={{ __html: homeHtml }} />;
}
