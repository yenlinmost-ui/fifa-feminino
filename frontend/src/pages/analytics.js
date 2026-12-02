// Public event tracking + invoice creation (talks to backend admin events)
const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export async function trackEvent(payload) {
  try {
    await fetch(`${API}/public/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {}),
    });
  } catch (_) { /* ignore */ }
}

export async function createInvoice(payload) {
  try {
    const res = await fetch(`${API}/public/invoice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {}),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

export async function updateInvoiceStatus(invoiceId, status) {
  if (!invoiceId || !status) return null;
  try {
    const res = await fetch(`${API}/public/invoice/${invoiceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

export async function fetchPixSettings() {
  try {
    const res = await fetch(`${API}/public/pix-settings`);
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}
