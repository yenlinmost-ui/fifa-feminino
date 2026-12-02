// Simple cart store backed by localStorage with a tiny pub/sub.
// Shape of each item:
// {
//   id: string (uuid)
//   type: 'flex' (passaporte flex)
//   games: [{ id, label, teams, dateText, shortDate, venue }, ...]  // 3 games
//   category: { id, name, barColor, priceHalf, priceFull }
//   qtyFull: number
//   qtyHalf: number
//   createdAt: ISO string
// }

const STORAGE_KEY = "fifa_cart_v1";

function readCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (_) {
    return [];
  }
}

function writeCart(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (_) {
    /* ignore quota or privacy errors */
  }
}

const listeners = new Set();

function notify() {
  const items = readCart();
  listeners.forEach((fn) => {
    try {
      fn(items);
    } catch (_) {
      /* ignore */
    }
  });
}

export function getCart() {
  return readCart();
}

export function getCartCount() {
  return readCart().reduce((acc, it) => acc + (it.qtyFull || 0) + (it.qtyHalf || 0), 0);
}

export function getCartTotal() {
  return readCart().reduce((acc, it) => {
    const unitFull = it?.category?.priceFull ?? 0;
    const unitHalf = it?.category?.priceHalf ?? 0;
    return acc + unitFull * (it.qtyFull || 0) + unitHalf * (it.qtyHalf || 0);
  }, 0);
}

export function addFlexToCart({ games, category, qtyFull, qtyHalf }) {
  const items = readCart();
  const id =
    (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function")
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  items.push({
    id,
    type: "flex",
    games: games.map((g) => ({
      id: g.id,
      label: g.label,
      teams: g.teams,
      dateText: g.dateText,
      shortDate: g.shortDate,
      venue: g.venue,
    })),
    category: {
      id: category.id,
      name: category.name,
      barColor: category.barColor,
      priceHalf: category.priceHalf,
      priceFull: category.priceFull,
    },
    qtyFull: qtyFull || 0,
    qtyHalf: qtyHalf || 0,
    createdAt: new Date().toISOString(),
  });
  writeCart(items);
  notify();
  return id;
}

export function removeFromCart(id) {
  const items = readCart().filter((it) => it.id !== id);
  writeCart(items);
  notify();
}

export function clearCart() {
  writeCart([]);
  notify();
}

export function subscribe(fn) {
  listeners.add(fn);
  // initial push so the subscriber gets the current value immediately
  try {
    fn(readCart());
  } catch (_) {
    /* ignore */
  }
  return () => listeners.delete(fn);
}

// Keep tabs in sync with localStorage changes from other tabs/windows
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) notify();
  });
}
