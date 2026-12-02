import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ticketsHtml } from "./ticketsHtml";
import MobileLogoutButton from "../components/MobileLogoutButton";
import "./tickets.css";

function escapeForHtmlAttribute(s) {
  // The name is injected inside a double-quoted iframe srcdoc attribute AND
  // becomes text inside an <a>, so we need to escape both HTML-special chars
  // and the quote char that delimits the srcdoc value.
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&#39;");
}

function readUserName() {
  try {
    const raw = localStorage.getItem("fifa_user");
    if (!raw) return "CONVIDADO";
    const u = JSON.parse(raw);
    const full = `${u.firstname || ""} ${u.lastname || ""}`.trim();
    return (full || "CONVIDADO").toUpperCase();
  } catch (_) {
    return "CONVIDADO";
  }
}

export default function TicketsPage() {
  const navigate = useNavigate();

  // Replace the hardcoded "HIGOR DA SILVA" from the ingested HTML with the
  // signed-in user's name (or "CONVIDADO" when none). Done at render time so
  // every visitor sees their own name in the header.
  const html = useMemo(() => {
    const userName = escapeForHtmlAttribute(readUserName());
    let out = ticketsHtml.split("HIGOR DA SILVA").join(userName);
    // Inject an onclick on the SAIR link inside the sandboxed iframe's srcdoc so that
    // clicking it posts a 'fifa-logout' message to the parent page (handled below).
    out = out.replace(
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase>SAIR</a>',
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase onclick=&quot;window.parent.postMessage({type:\'fifa-logout\'},\'*\');return false;&quot;>SAIR</a>'
    );
    return out;
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Listen for 'fifa-logout' messages posted from the sandboxed header iframe.
  useEffect(() => {
    const onMessage = (ev) => {
      const data = ev && ev.data;
      if (data && data.type === "fifa-logout") {
        try {
          localStorage.removeItem("fifa_user");
        } catch (_) {
          /* ignore */
        }
        navigate("/login");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  const handleClick = (e) => {
    const a = e.target.closest("a");
    const brazilCard = e.target.closest(".wwl-kind-brazil");
    const otherCard = e.target.closest(".wwl-kind-other");

    // The Brazil package card is a <div>, not <a>, so handle it specifically.
    if (brazilCard && !a) {
      e.preventDefault();
      navigate("/pacotes/passaporte-selecao-brasileira");
      return;
    }

    // Arena cards are anchors with href="#" (Rio, SP, BH, Brasília, Fortaleza,
    // POA, Recife, Salvador). Flex is also .wwl-kind-other but has a real href
    // like "/pacotes/passaporte-flex". So resolve the arena city by inspecting
    // the card text, but SKIP if the anchor already has a real route to follow.
    if (otherCard) {
      const aHref = a ? a.getAttribute("href") || "" : "";
      const hasRealHref = aHref && aHref !== "#" && !aHref.startsWith("http");
      if (!hasRealHref) {
        const text = (otherCard.textContent || "").toLowerCase();
        const cityMap = {
          "rio de janeiro": "rio-de-janeiro",
          "são paulo": "sao-paulo",
          "sao paulo": "sao-paulo",
          "belo horizonte": "belo-horizonte",
          "brasília": "brasilia",
          "brasilia": "brasilia",
          "fortaleza": "fortaleza",
          "porto alegre": "porto-alegre",
          "recife": "recife",
          "salvador": "salvador",
        };
        for (const [name, slug] of Object.entries(cityMap)) {
          if (text.includes(name)) {
            e.preventDefault();
            navigate(`/pacotes/passaporte-arena/${slug}`);
            return;
          }
        }
      }
    }

    if (!a) return;

    const href = a.getAttribute("href") || "";
    const text = (a.textContent || "").trim().toLowerCase();

    if (text === "sair" || text.includes("sair")) {
      e.preventDefault();
      try {
        localStorage.removeItem("fifa_user");
      } catch (_) {
        /* ignore */
      }
      navigate("/login");
      return;
    }

    if (!href || href === "#" || href.startsWith("http") || href.startsWith("//")) {
      e.preventDefault();
      return;
    }

    // Internal SPA navigation (hrefs we added to the ingested HTML, e.g. the
    // Flex card linking to /pacotes/passaporte-flex). Use react-router to
    // avoid a full page reload.
    if (href.startsWith("/")) {
      e.preventDefault();
      navigate(href);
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
        data-testid="tickets-user-name-wrap"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <MobileLogoutButton />
    </div>
  );
}
