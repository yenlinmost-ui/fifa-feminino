// Global 1s loading overlay for every clickable action on the site.
// Attached once when the app mounts (App.js). Intercepts clicks on real
// action targets (buttons, links, inputs type=submit/button) at capture
// phase, briefly shows a tiny spinner overlay and re-dispatches the click
// ~1s later so navigation/action happens after the loader. Avoids
// unintended delay on small UX interactions like typing, scrolling,
// cart badge updates, text/inputs, radios, checkboxes, sliders, etc.

let overlayEl = null;
let styleEl = null;
let active = false;
const BYPASS_ATTR = "data-noloader";

function ensureStyle() {
  if (styleEl) return;
  styleEl = document.createElement("style");
  styleEl.setAttribute("data-global-loader", "true");
  styleEl.textContent = `
    .gl-overlay {
      position: fixed; inset: 0; z-index: 2147483000;
      display: flex; align-items: center; justify-content: center;
      background: rgba(10, 16, 51, 0.18);
      backdrop-filter: blur(1px);
      pointer-events: all;
      animation: gl-fade 0.15s ease-out;
    }
    .gl-spinner {
      width: 48px; height: 48px;
      border: 3px solid rgba(255,255,255,0.35);
      border-top-color: #10b981;
      border-radius: 50%;
      animation: gl-spin 0.7s linear infinite;
      background: rgba(15,18,50,0.6);
    }
    @keyframes gl-spin { to { transform: rotate(360deg); } }
    @keyframes gl-fade { from { opacity: 0 } to { opacity: 1 } }
  `;
  document.head.appendChild(styleEl);
}

function show() {
  if (overlayEl) return;
  ensureStyle();
  overlayEl = document.createElement("div");
  overlayEl.className = "gl-overlay";
  overlayEl.setAttribute("data-global-loader", "true");
  const s = document.createElement("div");
  s.className = "gl-spinner";
  overlayEl.appendChild(s);
  document.body.appendChild(overlayEl);
}

function hide() {
  if (overlayEl && overlayEl.parentNode) overlayEl.parentNode.removeChild(overlayEl);
  overlayEl = null;
}

function isActionable(el) {
  if (!el || !(el instanceof Element)) return false;
  // Walk up a few levels to find the real action target.
  let n = el;
  let depth = 0;
  while (n && depth < 5) {
    if (n.hasAttribute && n.hasAttribute(BYPASS_ATTR)) return false;
    // Skip inputs that are typed into / sliders / selects.
    if (n.tagName === "INPUT") {
      const t = (n.getAttribute("type") || "text").toLowerCase();
      if (t === "submit" || t === "button" || t === "image") return n;
      return false;
    }
    if (n.tagName === "TEXTAREA" || n.tagName === "SELECT") return false;
    if (n.tagName === "BUTTON") return n;
    if (n.tagName === "A") {
      const href = n.getAttribute("href") || "";
      // ignore anchor placeholders and in-page #
      if (!href || href === "#" ) {
        // still treat as action if it has an onclick or is role=button
        if (n.onclick || n.getAttribute("role") === "button") return n;
        return false;
      }
      return n;
    }
    if (n.getAttribute && n.getAttribute("role") === "button") return n;
    n = n.parentElement;
    depth++;
  }
  return false;
}

function handler(ev) {
  if (active) return;                               // ignore the re-dispatched click
  if (ev.defaultPrevented) return;
  if (ev.button !== 0 && ev.button !== undefined) return;  // only left click
  if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; // let user open in new tab
  if (ev.target && (ev.target.closest && ev.target.closest(".gl-overlay"))) return;

  const target = isActionable(ev.target);
  if (!target) return;

  // Suppress the real click now; show spinner; re-fire the click on the same target in 1s.
  ev.preventDefault();
  ev.stopPropagation();
  show();
  active = true;
  setTimeout(() => {
    hide();
    try {
      // Re-dispatch a new click. `active` flag prevents re-entry.
      const evt = new MouseEvent("click", { bubbles: true, cancelable: true, view: window });
      target.dispatchEvent(evt);
    } finally {
      // keep active true briefly to let the dispatched handlers run, then release
      setTimeout(() => { active = false; }, 50);
    }
  }, 1000);
}

export function installGlobalLoader() {
  if (window.__globalLoaderInstalled) return;
  window.__globalLoaderInstalled = true;
  document.addEventListener("click", handler, true); // capture phase to beat other handlers
}
