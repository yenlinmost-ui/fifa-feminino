// Helper central para iniciar o checkout: cria sessão no backend,
// dispara o e-mail "Compra realizada" e devolve o id da sessão.
// Usado pelos botões "Finalizar compra" (páginas de pacote + carrinho drawer).

import { getCart, getCartTotal } from "./cartStore";

const API_BASE = process.env.REACT_APP_BACKEND_URL || "";

function readUser() {
  try {
    const raw = localStorage.getItem("fifa_user");
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

/**
 * Cria a sessão de checkout no backend e dispara o e-mail.
 * - Retorna sempre uma Promise que não rejeita (falhas não travam a navegação).
 * - Em caso de sucesso devolve { session_id, order_number, pay_link, email_sent }.
 * - Em caso de erro devolve { ok: false, error }.
 */
export async function startCheckoutSession({ items, user } = {}) {
  const cart = items || getCart();
  if (!Array.isArray(cart) || cart.length === 0) {
    return { ok: false, error: "empty_cart" };
  }
  const u = user || readUser() || {};
  const email = (u.email || "").trim();
  if (!email) {
    return { ok: false, error: "no_email" };
  }

  const payload = {
    email,
    firstname: (u.firstname || "").trim(),
    lastname: (u.lastname || "").trim(),
    items: cart,
    total: getCartTotal(),
  };

  try {
    const resp = await fetch(`${API_BASE}/api/public/start-checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      return { ok: false, error: `http_${resp.status}` };
    }
    const data = await resp.json();
    if (data && data.session_id) {
      try {
        localStorage.setItem("fifa_last_session", data.session_id);
      } catch (_) {
        /* ignore */
      }
    }
    return { ok: true, ...data };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

/** Busca uma sessão por id (usada pelo CheckoutPage ao abrir via deep-link do e-mail). */
export async function fetchCheckoutSession(sessionId) {
  if (!sessionId) return null;
  try {
    const resp = await fetch(
      `${API_BASE}/api/public/checkout-session/${encodeURIComponent(sessionId)}`
    );
    if (!resp.ok) return null;
    return await resp.json();
  } catch (_) {
    return null;
  }
}
