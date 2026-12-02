import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { flexHtml } from "./flexHtml";
import "./tickets.css";
import "./flex.css";

function escapeForHtmlAttribute(s) {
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

export default function FlexPackagePage() {
  const navigate = useNavigate();

  const html = useMemo(() => {
    const userName = escapeForHtmlAttribute(readUserName());
    return flexHtml.split("HIGOR DA SILVA").join(userName);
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
    }
  };

  return (
    <div
      className="tickets-page-wrap flex-page-wrap"
      data-testid="flex-package-page"
      onClick={handleClick}
    >
      <div
        className="tickets-page-inner"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
