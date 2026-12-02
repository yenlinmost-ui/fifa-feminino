import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ticketsHtml } from "./ticketsHtml";
import "./tickets.css";

export default function TicketsPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Ensure the page starts at the top when navigating in
    window.scrollTo(0, 0);
  }, []);

  const handleClick = (e) => {
    // Intercept all anchor clicks inside the ingested HTML to avoid
    // navigating away or triggering a hard reload on empty "#" hrefs.
    const a = e.target.closest("a");
    if (!a) return;

    const href = a.getAttribute("href") || "";

    // Logout-like shortcut (header has a "sair" / logout button)
    const text = (a.textContent || "").trim().toLowerCase();
    if (text === "sair" || text.includes("sair")) {
      e.preventDefault();
      try {
        sessionStorage.removeItem("fifa_user");
      } catch (_) {}
      navigate("/login");
      return;
    }

    // Any external-ish or empty hash link: swallow click, no page reload
    if (!href || href === "#" || href.startsWith("http") || href.startsWith("//")) {
      e.preventDefault();
    }
  };

  return (
    <div
      className="tickets-page-wrap"
      data-testid="tickets-page"
      onClick={handleClick}
    >
      <div
        className="tickets-page-inner"
        dangerouslySetInnerHTML={{ __html: ticketsHtml }}
      />
    </div>
  );
}
