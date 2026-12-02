import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ticketsHtml } from "./ticketsHtml";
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
    const raw = sessionStorage.getItem("fifa_user");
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
    return ticketsHtml.split("HIGOR DA SILVA").join(userName);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleClick = (e) => {
    const a = e.target.closest("a");
    if (!a) return;

    const href = a.getAttribute("href") || "";
    const text = (a.textContent || "").trim().toLowerCase();

    if (text === "sair" || text.includes("sair")) {
      e.preventDefault();
      try {
        sessionStorage.removeItem("fifa_user");
      } catch (_) {}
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
    </div>
  );
}
