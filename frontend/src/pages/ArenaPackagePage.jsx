import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { flexHtml } from "./flexHtml";
import "./tickets.css";
import MobileLogoutButton from "../components/MobileLogoutButton";
import "./flex.css";
import "./flexDynamic.css";
import { formatBRL } from "./flexGames";
import { ARENA_CITIES } from "./arenaData";
import {
  addFlexToCart,
  getCart,
  getCartCount,
  getCartTotal,
  removeFromCart,
  clearCart,
  subscribe as subscribeCart,
} from "./cartStore";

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
    const raw = localStorage.getItem("fifa_user");
    if (!raw) return "CONVIDADO";
    const u = JSON.parse(raw);
    const full = `${u.firstname || ""} ${u.lastname || ""}`.trim();
    return (full || "CONVIDADO").toUpperCase();
  } catch (_) {
    return "CONVIDADO";
  }
}

/* ---------- Fixed game card (read-only) ---------- */
function FixedGameCard({ game, accentColor }) {
  return (
    <div className="pf-game-card" data-testid={`ar-game-${game.id}`}>
      <div className="pf-game-badge" style={{ background: accentColor || "#0a1033" }}>
        <div className="pf-game-badge-label">JOGO</div>
        <div className="pf-game-badge-num">{game.id}</div>
      </div>
      <div className="pf-game-info">
        <div className="pf-game-teams">
          {game.teams.split(/vs/i).map((t, i, arr) => (
            <span key={i}>
              <span style={{ fontWeight: /brasil/i.test(t) ? 800 : 500 }}>{t.trim()}</span>
              {i < arr.length - 1 && <span className="vs">vs</span>}
            </span>
          ))}
        </div>
        <div className="pf-game-date">{game.dateText}</div>
        <div className="pf-game-venue">{game.stage}</div>
      </div>
    </div>
  );
}

/* ---------- Dynamic section ---------- */
function ArenaDynamicSection({ city, onAddedToCart, onCheckout }) {
  const [categoryId, setCategoryId] = useState(null);
  const [qty, setQty] = useState({ full: 0, half: 0 });

  const selectedCategory = useMemo(
    () => city.categories.find((c) => c.id === categoryId) || null,
    [categoryId, city]
  );

  const totalPackages = qty.full + qty.half;
  const totalTickets = totalPackages * city.games.length;
  const maxPackages = 10;

  const unitFull = selectedCategory?.priceFull ?? 0;
  const unitHalf = selectedCategory?.priceHalf ?? null;
  const subtotalFull = unitFull * qty.full;
  const subtotalHalf = (unitHalf ?? 0) * qty.half;
  const grandTotal = subtotalFull + subtotalHalf;
  const hasHalf = unitHalf != null;

  const incQty = (key) =>
    setQty((q) => (totalPackages >= maxPackages ? q : { ...q, [key]: q[key] + 1 }));
  const decQty = (key) => setQty((q) => ({ ...q, [key]: Math.max(0, q[key] - 1) }));

  const canCheckout = selectedCategory && totalPackages > 0;

  const addToCart = () => {
    if (!canCheckout) return;
    addFlexToCart({
      games: city.games.map((g) => ({
        id: g.id,
        label: `Jogo ${g.id}`,
        teams: g.teams,
        dateText: g.dateText,
        shortDate: g.shortDate,
        venue: city.venue,
      })),
      category: {
        ...selectedCategory,
        name: `Passaporte Arena — ${city.cityName} — ${selectedCategory.name}`,
      },
      qtyFull: qty.full,
      qtyHalf: qty.half,
    });
    setCategoryId(null);
    setQty({ full: 0, half: 0 });
    if (onAddedToCart) onAddedToCart();
  };

  return (
    <div
      className="pf-dynamic arena-themed"
      style={{ ["--arena-accent"]: city.heroAccent }}
      data-testid="ar-dynamic-section"
    >
      {/* HERO */}
      <div className="arena-hero">
        <div className="arena-hero-card" style={{ ["--arena-gradient"]: city.heroGradient }}>
          <div className="arena-hero-eyebrow">Passaporte Arena</div>
          <div className="arena-hero-title">{city.cityName}</div>
          <div className="arena-hero-tag">{city.tagline}</div>
          <div className="arena-hero-intro">{city.intro}</div>
          <div className="arena-hero-pills">
            <span className="arena-hero-pill">📍 {city.venue}</span>
            <span className="arena-hero-pill">🏟️ {city.games.length} jogos</span>
            <span className="arena-hero-pill">⏱️ {city.phaseText}</span>
          </div>
          <div className="arena-hero-icon" aria-hidden="true">⚽</div>
        </div>
      </div>

      {/* STEP 1: Fixed games */}
      <section className="pf-step" data-testid="ar-step-1">
        <div className="pf-step-head">
          <span className="pf-step-num">1</span>
          <div>
            <div className="pf-step-title">
              Jogos do pacote em {city.cityName}
            </div>
            <div style={{ fontSize: 13, color: "#374151", marginTop: 6, lineHeight: 1.5 }}>
              Este passaporte dá direito a <strong>todos os {city.games.length} jogos</strong>{" "}
              disputados em <strong>{city.venue}</strong>, {city.phaseText}. Os jogos já estão
              incluídos e não precisam ser selecionados.
            </div>
          </div>
        </div>
        <div className="pf-step-count">
          SEUS JOGOS: {city.games.length} jogos em {city.cityName}
        </div>
        <div className="pf-step-body">
          {city.games.map((g) => (
            <FixedGameCard key={g.id} game={g} accentColor={city.heroAccent} />
          ))}
        </div>
        <div className="pf-total-bar">
          <div className="pf-total-bar-label">TOTAL POR PACOTE DE INGRESSOS</div>
          <div className="pf-total-bar-value">{city.games.length} jogos</div>
        </div>
      </section>

      {/* STEP 2: Category */}
      <section className="pf-step" data-testid="ar-step-2">
        <div className="pf-step-head">
          <span className="pf-step-num">2</span>
          <div>
            <div className="pf-step-title">Selecione a categoria do ingresso</div>
            <div style={{ fontSize: 13, color: "#374151", marginTop: 6, lineHeight: 1.5 }}>
              O preço ao lado é o total do pacote ({city.games.length} jogos) e já inclui todos os
              impostos aplicáveis. Meia-entrada: 50% de desconto (lei brasileira).
            </div>
          </div>
        </div>
        <div className="pf-step-body">
          <div className="pf-cats-head">
            <span>Categoria do ingresso</span>
            <span>Preço (meia | inteira)</span>
          </div>
          <div className="pf-cats" role="radiogroup">
            {city.categories.map((c) => {
              const selected = categoryId === c.id;
              const priceText =
                c.priceHalf != null
                  ? `${formatBRL(c.priceHalf)} | ${formatBRL(c.priceFull)}`
                  : formatBRL(c.priceFull);
              return (
                <div
                  key={c.id}
                  className={`pf-cat ${selected ? "pf-cat-selected" : ""}`}
                  style={{ ["--bar"]: c.barColor }}
                  role="radio"
                  tabIndex={0}
                  aria-checked={selected}
                  onClick={() => {
                    setCategoryId(c.id);
                    if (c.priceHalf == null) setQty((q) => ({ ...q, half: 0 }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setCategoryId(c.id);
                      if (c.priceHalf == null) setQty((q) => ({ ...q, half: 0 }));
                    }
                  }}
                  data-testid={`ar-cat-${c.id}`}
                >
                  <span className="pf-radio" aria-hidden="true"></span>
                  <div className="pf-cat-body">
                    <div className="pf-cat-name">{c.name}</div>
                    {c.description && (
                      <div className="pf-cat-desc">
                        <em>É necessário apresentar um comprovante de cumprimento dos requisitos.</em>{" "}
                        {c.description.replace(
                          /^É necessário apresentar um comprovante de cumprimento dos requisitos\.\s*/,
                          ""
                        )}
                      </div>
                    )}
                  </div>
                  <div className="pf-cat-price">{priceText}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* STEP 3: Quantity */}
      <section className="pf-step" data-testid="ar-step-3">
        <div className="pf-step-head">
          <span className="pf-step-num">3</span>
          <div>
            <div className="pf-step-title">Selecione a sua tarifa e o número de pacotes</div>
            <div style={{ fontSize: 13, color: "#374151", marginTop: 6, lineHeight: 1.5 }}>
              {selectedCategory ? (
                <>
                  Tarifas disponíveis para <strong>{selectedCategory.name}</strong>. Cada pacote
                  inclui {city.games.length} jogos em {city.cityName}.
                </>
              ) : (
                "Selecione uma categoria no passo 2 para ver as tarifas disponíveis."
              )}
              <br />
              Você pode comprar até 10 pacotes no total.
            </div>
          </div>
        </div>
        <div className="pf-step-body">
          {!selectedCategory && (
            <div className="pf-note">
              Escolha uma categoria do ingresso no passo 2 para habilitar as tarifas.
            </div>
          )}
          {selectedCategory && (
            <>
              <div className="pf-tariff-row pf-tariff-head">
                <div>Tarifa</div>
                <div style={{ textAlign: "center" }}>Qtd. pacotes</div>
                <div className="pf-price-unit">Preço unitário (pacote)</div>
                <div className="pf-price-sub">Subtotal</div>
              </div>

              <div className="pf-tariff-row">
                <div>
                  <div className="pf-tariff-name">Inteira</div>
                  <span className="pf-tariff-sub">
                    Pacote com {city.games.length} jogos — {selectedCategory.name}
                  </span>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div className="pf-qty">
                    <button type="button" onClick={() => decQty("full")} disabled={qty.full === 0} data-testid="ar-qty-full-minus">−</button>
                    <span data-testid="ar-qty-full-value">{qty.full}</span>
                    <button type="button" onClick={() => incQty("full")} disabled={totalPackages >= maxPackages} data-testid="ar-qty-full-plus">+</button>
                  </div>
                </div>
                <div className="pf-price-unit">{formatBRL(unitFull)}</div>
                <div className="pf-price-sub">{formatBRL(subtotalFull)}</div>
              </div>

              {hasHalf && (
                <div className="pf-tariff-row">
                  <div>
                    <div className="pf-tariff-name">Meia-entrada</div>
                    <span className="pf-tariff-sub">
                      50% de desconto — estudantes, idosos, PCD elegível, jovens 15-29 baixa renda
                    </span>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <div className="pf-qty">
                      <button type="button" onClick={() => decQty("half")} disabled={qty.half === 0} data-testid="ar-qty-half-minus">−</button>
                      <span data-testid="ar-qty-half-value">{qty.half}</span>
                      <button type="button" onClick={() => incQty("half")} disabled={totalPackages >= maxPackages} data-testid="ar-qty-half-plus">+</button>
                    </div>
                  </div>
                  <div className="pf-price-unit">{formatBRL(unitHalf)}</div>
                  <div className="pf-price-sub">{formatBRL(subtotalHalf)}</div>
                </div>
              )}

              <div className="pf-summary">
                <div className="pf-summary-top">
                  <div>
                    <div className="pf-summary-label">Total</div>
                    <div className="pf-summary-value" data-testid="ar-grand-total">{formatBRL(grandTotal)}</div>
                    <div className="pf-summary-detail">
                      {totalPackages} pacote{totalPackages === 1 ? "" : "s"} × {city.games.length} jogos = {totalTickets} ingressos
                    </div>
                  </div>
                </div>
                <div className="pf-summary-actions">
                  <button type="button" className="pf-btn-secondary" disabled={!canCheckout} data-testid="ar-add-to-cart-btn" onClick={addToCart}>
                    Adicionar ao carrinho
                  </button>
                  <button
                    type="button"
                    className="pf-summary-cta"
                    disabled={!canCheckout}
                    data-testid="ar-checkout-btn"
                    style={canCheckout ? { background: city.heroAccent, color: "#0a1033" } : undefined}
                    onClick={() => {
                      if (!canCheckout) return;
                      addToCart();
                      if (onCheckout) onCheckout();
                    }}
                  >
                    Finalizar compra
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

/* ---------- Cart Drawer (same visuals as Flex) ---------- */
function CartDrawer({ items, onClose, onCheckout }) {
  const total = getCartTotal();
  const count = items.reduce((acc, it) => acc + (it.qtyFull || 0) + (it.qtyHalf || 0), 0);
  useEffect(() => {
    const onEsc = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onEsc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onEsc); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <>
      <div className="pf-cart-backdrop" onClick={onClose} />
      <aside className="pf-cart-drawer" role="dialog" aria-label="Carrinho">
        <div className="pf-cart-head">
          <div className="pf-cart-head-title">Carrinho ({count})</div>
          <button type="button" className="pf-cart-close" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        <div className="pf-cart-body">
          {items.length === 0 ? (
            <div className="pf-cart-empty">
              <div className="pf-cart-empty-icon">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM1 2v2h2l3.6 7.6-1.4 2.4A2 2 0 0 0 7 17h12v-2H7.4l1.1-2h7.5a2 2 0 0 0 1.7-1l3.6-6.5A1 1 0 0 0 20.4 4H5.2l-.9-2H1z" /></svg>
              </div>
              <div className="pf-cart-empty-title">Seu carrinho está vazio</div>
              <div className="pf-cart-empty-sub">Adicione um passaporte para começar.</div>
            </div>
          ) : (
            items.map((it) => (
              <div className="pf-cart-item" key={it.id}>
                <div className="pf-cart-item-head">
                  <div className="pf-cart-item-title">
                    {it.category.name.startsWith("Passaporte") ? it.category.name.split("—")[0].trim() + (it.category.name.split("—")[1] ? " — " + it.category.name.split("—")[1].trim() : "") : "Passaporte Flex"}
                  </div>
                  <button type="button" className="pf-cart-item-remove" onClick={() => removeFromCart(it.id)}>✕</button>
                </div>
                {it.games.map((g) => (
                  <div className="pf-cart-game" key={g.id}>
                    <span className="pf-cart-game-num">{g.id}</span>
                    <div className="pf-cart-game-line">
                      <b>{g.teams}</b>
                      <span>{g.shortDate} · {g.venue}</span>
                    </div>
                  </div>
                ))}
                <div className="pf-cart-item-meta">
                  <span className="pf-cart-item-meta-cat" style={{ ["--bar"]: it.category.barColor }}>
                    {it.category.name.split("—").slice(-1)[0].trim()}
                  </span>
                  <span>
                    {it.qtyFull > 0 && `${it.qtyFull} inteira${it.qtyFull === 1 ? "" : "s"}`}
                    {it.qtyFull > 0 && it.qtyHalf > 0 && " · "}
                    {it.qtyHalf > 0 && `${it.qtyHalf} meia${it.qtyHalf === 1 ? "" : "s"}`}
                  </span>
                  <span>
                    {formatBRL((it.category.priceFull || 0) * (it.qtyFull || 0) + (it.category.priceHalf || 0) * (it.qtyHalf || 0))}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="pf-cart-foot">
          <div className="pf-cart-foot-row">
            <span className="pf-cart-foot-label">Total</span>
            <span className="pf-cart-foot-total">{formatBRL(total)}</span>
          </div>
          <div className="pf-cart-foot-actions">
            <button type="button" className="pf-cart-foot-clear" onClick={() => clearCart()} disabled={items.length === 0} data-testid="pf-cart-clear">Esvaziar</button>
            <button type="button" className="pf-cart-foot-checkout" onClick={onCheckout} disabled={items.length === 0} data-testid="pf-cart-checkout">Finalizar compra</button>
          </div>
        </div>
      </aside>
    </>
  );
}

export default function ArenaPackagePage() {
  const navigate = useNavigate();
  const { cityId } = useParams();
  const city = ARENA_CITIES[cityId];

  // Redirect if invalid cityId
  useEffect(() => {
    if (!city) navigate("/ingressos", { replace: true });
  }, [city, navigate]);

  const html = useMemo(() => {
    if (!city) return "";
    const userName = escapeForHtmlAttribute(readUserName());
    let out = flexHtml.split("HIGOR DA SILVA").join(userName);
    out = out.replace(
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase>SAIR</a>',
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase onclick=&quot;window.parent.postMessage({type:\'fifa-logout\'},\'*\');return false;&quot;>SAIR</a>'
    );
    // Replace the Flex hero title with Arena title so the chrome reads properly if visible
    out = out.replace(
      "<h1 class=wwc-hero-title>Passaporte Flex</h1>",
      `<h1 class=wwc-hero-title>Passaporte Arena · ${city.cityName}</h1>`
    );
    out = out.replace(
      "<strong>Escreva a sua própria história.</strong>",
      `<strong>${city.tagline}</strong>`
    );
    out = out.replace(
      " Escolha três jogos nas diferentes cidades-sede.",
      ` ${city.intro}`
    );
    return out;
  }, [city]);

  const innerHtml = useMemo(() => ({ __html: html }), [html]);

  const [cartItems, setCartItems] = useState(getCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    const unsub = subscribeCart(setCartItems);
    return () => unsub();
  }, []);

  useEffect(() => {
    const onMessage = (ev) => {
      if (ev && ev.data && ev.data.type === "fifa-logout") {
        try { localStorage.removeItem("fifa_user"); } catch (_) { /* ignore */ }
        navigate("/login");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  useEffect(() => { window.scrollTo(0, 0); }, [cityId]);

  useEffect(() => {
    const cartEl = document.querySelector(".wwf-cart");
    if (!cartEl) return;
    const open = (e) => { e.preventDefault(); e.stopPropagation(); setCartOpen(true); };
    cartEl.addEventListener("click", open);
    const badge = document.createElement("span");
    badge.className = "pf-cart-badge";
    badge.style.display = "none";
    cartEl.appendChild(badge);
    return () => {
      cartEl.removeEventListener("click", open);
      if (badge && badge.parentNode === cartEl) cartEl.removeChild(badge);
    };
  }, [html]);

  useEffect(() => {
    const badge = document.querySelector(".wwf-cart .pf-cart-badge");
    if (!badge) return;
    const n = getCartCount();
    if (n > 0) { badge.textContent = String(n); badge.style.display = "inline-flex"; }
    else { badge.textContent = ""; badge.style.display = "none"; }
  }, [cartItems]);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const handleClick = (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    const text = (a.textContent || "").trim().toLowerCase();

    if (a.classList.contains("wwc-back") || text.includes("todos os pacotes de ingressos")) {
      e.preventDefault();
      navigate("/ingressos");
      return;
    }
    if (text === "sair" || text.includes("sair")) {
      e.preventDefault();
      try { localStorage.removeItem("fifa_user"); } catch (_) { /* ignore */ }
      navigate("/login");
      return;
    }
    if (!href || href === "#" || href.startsWith("http") || href.startsWith("//")) {
      e.preventDefault();
    }
  };

  const [mountNode, setMountNode] = useState(null);
  useEffect(() => {
    const anchor = document.getElementById("main_content_package_lines") || document.getElementById("wwc_step_category");
    if (!anchor || !anchor.parentNode) return;
    let node = document.getElementById("ar-dynamic-mount");
    const created = !node;
    if (!node) { node = document.createElement("div"); node.id = "ar-dynamic-mount"; }
    if (node !== anchor.previousSibling) anchor.parentNode.insertBefore(node, anchor);
    setMountNode(node);
    return () => { if (created && node && node.parentNode) node.parentNode.removeChild(node); };
  }, [html]);

  const goToCheckout = async () => {
    setCartOpen(false);
    // Cria a sessão no backend (também dispara o e-mail "Compra realizada")
    // e já leva o session_id para o CheckoutPage para EVITAR DUPLICAÇÃO da invoice.
    let sessionId = null;
    try {
      const { startCheckoutSession } = await import("./checkoutSession");
      const res = await startCheckoutSession();
      if (res && res.ok && res.session_id) sessionId = res.session_id;
    } catch (_) { /* ignore */ }
    navigate(sessionId ? `/checkout?session=${encodeURIComponent(sessionId)}` : "/checkout");
  };

  if (!city) {
    return null;
  }

  return (
    <div data-testid="arena-page" data-city={cityId} onClick={handleClick} onSubmit={(e) => e.preventDefault()}>
      <div dangerouslySetInnerHTML={innerHtml} />
      {mountNode && createPortal(
        <ArenaDynamicSection
          city={city}
          onAddedToCart={() => showToast("Adicionado ao carrinho")}
          onCheckout={goToCheckout}
        />,
        mountNode
      )}
      {cartOpen && createPortal(<CartDrawer items={cartItems} onClose={() => setCartOpen(false)} onCheckout={goToCheckout} />, document.body)}
      {toast && (
        <div className="pf-toast">
          <span className="pf-toast-check">✓</span>
          {toast}
        </div>
      )}
      <MobileLogoutButton />
    </div>
  );
}
