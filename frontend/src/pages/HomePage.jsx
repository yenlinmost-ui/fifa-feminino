import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { homeHtml } from "./homeHtml";
import "./home.css";
import { trackEvent } from "./analytics";

export default function HomePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  useEffect(() => { trackEvent({ type: "page_view", page: "home" }); }, []);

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

  const handleClick = (e) => {
    const btn = e.target.closest('[class*="card_cardButton"]');
    if (btn) {
      e.preventDefault();
      setLoading(true);
      // If the user already has an active session, skip login/registration
      let hasSession = false;
      try {
        hasSession = !!localStorage.getItem("fifa_user");
      } catch (_) {
        hasSession = false;
      }
      const destination = hasSession ? "/ingressos" : "/login";
      setTimeout(() => navigate(destination), hasSession ? 600 : 2000);
    }
  };

  return (
    <div data-testid="home-page" onClick={handleClick}>
      <div dangerouslySetInnerHTML={{ __html: homeHtml }} />
      {loading && (
        <div data-testid="page-loader" className="home-loader-overlay">
          <div className="home-loader-spinner" />
        </div>
      )}
    </div>
  );
}
