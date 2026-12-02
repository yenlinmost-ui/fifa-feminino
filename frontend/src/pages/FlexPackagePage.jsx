import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { flexHtml } from "./flexHtml";
import "./tickets.css";
import MobileLogoutButton from "../components/MobileLogoutButton";
import "./flex.css";
import "./flexDynamic.css";
import { FLEX_GAMES, CATEGORIES, formatBRL } from "./flexGames";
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

/* ---------- Game selector dropdown ---------- */
function GameSelect({ slotIndex, value, options, disabled, onPick, placeholderTitle, placeholderSub }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const label = value ? `${value.label} · ${value.shortDate} · ${value.venue}` : "Selecione um jogo";

  return (
    <div className={`pf-select-wrap${open ? " pf-open" : ""}`} ref={ref} style={{ position: "relative" }}>
      {placeholderTitle && !value && (
        <div className="pf-select-sub-title">{placeholderTitle}</div>
      )}
      <div
        className="pf-select"
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled ? "true" : "false"}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
        data-testid={`pf-game-select-${slotIndex}`}
      >
        <div>
          <div>{disabled && !value ? `${slotIndex}º dos 3 jogos` : label}</div>
          {disabled && !value && placeholderSub && (
            <div className="pf-select-sub">{placeholderSub}</div>
          )}
        </div>
        <div className="pf-select-chevron">▾</div>
      </div>
      {open && !disabled && (
        <div className="pf-options" role="listbox">
          {options.length === 0 && (
            <div className="pf-option" style={{ color: "#9ca3af" }}>
              Nenhum jogo disponível
            </div>
          )}
          {options.map((g) => (
            <div
              key={g.id}
              className="pf-option"
              role="option"
              aria-selected={value?.id === g.id}
              onClick={() => {
                onPick(g);
                setOpen(false);
              }}
              data-testid={`pf-game-option-${slotIndex}-${g.id}`}
            >
              {g.label} · {g.shortDate} · {g.venue}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Game card (selected) ---------- */
function GameCard({ game, onChange }) {
  return (
    <div className="pf-game-card" data-testid={`pf-game-card-${game.id}`}>
      <div className="pf-game-badge">
        <div className="pf-game-badge-label">JOGO</div>
        <div className="pf-game-badge-num">{game.id}</div>
      </div>
      <div className="pf-game-info">
        <div className="pf-game-teams">
          {game.teams.split(/vs/i).map((t, i, arr) => (
            <span key={i}>
              <span>{t.trim()}</span>
              {i < arr.length - 1 && <span className="vs">vs</span>}
            </span>
          ))}
        </div>
        <div className="pf-game-date">{game.dateText}</div>
        <div className="pf-game-venue">{game.venue}</div>
      </div>
      <button type="button" className="pf-btn-change" onClick={onChange} data-testid={`pf-game-change-${game.id}`}>
        Alterar
      </button>
    </div>
  );
}

/* ---------- Main dynamic section ---------- */
function FlexDynamicSection({ onAddedToCart, onCheckout }) {
  // Picks: array of 3 slots, each null or a game
  const [picks, setPicks] = useState([null, null, null]);
  // Which slot is currently being edited (open to pick/change). null means none open.
  const [editingSlot, setEditingSlot] = useState(0); // start on first slot

  const [categoryId, setCategoryId] = useState(null);
  // Quantity of packages per tariff. Tariff key: 'full' (inteira) and 'half' (meia).
  const [qty, setQty] = useState({ full: 0, half: 0 });

  const selectedCategory = useMemo(
    () => CATEGORIES.find((c) => c.id === categoryId) || null,
    [categoryId]
  );

  // Available games for a slot: exclude those already selected in other slots
  const availableFor = (slotIdx) => {
    const selectedIds = new Set(picks.filter(Boolean).map((p) => p.id));
    // Also remove the current slot's selection (so it doesn't appear duplicated)
    if (picks[slotIdx]) selectedIds.delete(picks[slotIdx].id);
    return FLEX_GAMES.filter((g) => {
      if (selectedIds.has(g.id)) return false;
      // Brasil / semifinal games can ONLY be in the first slot
      if (g.brasilOnly && slotIdx !== 0) return false;
      return true;
    });
  };

  const pickedCount = picks.filter(Boolean).length;

  const handlePick = (slotIdx, game) => {
    setPicks((prev) => {
      const next = [...prev];
      next[slotIdx] = game;
      return next;
    });
    // Move to the next empty slot automatically
    const next = [...picks];
    next[slotIdx] = game;
    const nextEmpty = next.findIndex((p) => p === null);
    setEditingSlot(nextEmpty === -1 ? null : nextEmpty);
  };

  const handleChange = (slotIdx) => {
    setPicks((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
    setEditingSlot(slotIdx);
  };

  // Quantity controls
  const totalTickets = (qty.full + qty.half) * 3;
  const maxPackages = 10;
  const totalPackages = qty.full + qty.half;

  const incQty = (key) => {
    setQty((q) => {
      if (totalPackages >= maxPackages) return q;
      return { ...q, [key]: q[key] + 1 };
    });
  };
  const decQty = (key) => {
    setQty((q) => ({ ...q, [key]: Math.max(0, q[key] - 1) }));
  };

  // Totals
  const unitFull = selectedCategory?.priceFull ?? 0;
  const unitHalf = selectedCategory?.priceHalf ?? null;
  const subtotalFull = unitFull * qty.full;
  const subtotalHalf = (unitHalf ?? 0) * qty.half;
  const grandTotal = subtotalFull + subtotalHalf;

  const hasHalf = unitHalf != null;

  const canCheckout = pickedCount === 3 && selectedCategory && totalPackages > 0;

  return (
    <div className="pf-dynamic" id="pf-dynamic-section" data-testid="pf-dynamic-section">
      {/* ===== STEP 1: Game selection ===== */}
      <section className="pf-step" data-testid="pf-step-1">
        <div className="pf-step-head">
          <span className="pf-step-num">1</span>
          <div>
            <div className="pf-step-title">
              CRIE O SEU PASSAPORTE FLEX (
              <a href="#" onClick={(e) => e.preventDefault()}>veja o calendário de jogos</a>
              )
            </div>
            <div className="pf-step-sub">
              (Observação: a final e a decisão do bronze não fazem parte deste pacote de ingressos
              e não podem ser selecionadas).
            </div>
          </div>
        </div>

        <div className="pf-step-count">
          {pickedCount < 3
            ? `SEUS JOGOS: ${pickedCount} selecionado${pickedCount === 1 ? "" : "s"} do total de 3`
            : `SEUS JOGOS: 3 selecionados do total de 3`}
        </div>

        <div className="pf-step-body">
          {/* Render each slot: show card if selected (and not editing), or dropdown if editing/empty */}
          {[0, 1, 2].map((slotIdx) => {
            const game = picks[slotIdx];
            const prevFilled = slotIdx === 0 ? true : picks[slotIdx - 1] != null;
            const isEditing = editingSlot === slotIdx || !game;

            // If previous slot not filled yet, show disabled placeholder
            if (!prevFilled && !game) {
              return (
                <div key={slotIdx} style={{ marginTop: slotIdx === 0 ? 0 : 14 }}>
                  <GameSelect
                    slotIndex={slotIdx + 1}
                    value={null}
                    options={[]}
                    disabled
                    onPick={() => {}}
                    placeholderTitle={`${slotIdx + 1}º DOS 3 JOGOS`}
                    placeholderSub="Disponível assim que o jogo anterior for selecionado"
                  />
                </div>
              );
            }

            if (isEditing) {
              return (
                <div key={slotIdx} style={{ marginTop: slotIdx === 0 ? 10 : 14 }}>
                  {slotIdx === 0 && !game && (
                    <>
                      <div className="pf-pick-title">SELECIONE O {slotIdx + 1}º dos 3 jogos</div>
                      <div className="pf-pick-sub">
                        (Lembre-se de que os jogos do Brasil e as semifinais só podem ser
                        selecionados como o seu primeiro jogo).
                      </div>
                    </>
                  )}
                  {slotIdx > 0 && !game && (
                    <div className="pf-pick-title">SELECIONE O {slotIdx + 1}º dos 3 jogos</div>
                  )}
                  <GameSelect
                    slotIndex={slotIdx + 1}
                    value={game}
                    options={availableFor(slotIdx)}
                    disabled={false}
                    onPick={(g) => handlePick(slotIdx, g)}
                  />
                </div>
              );
            }

            return <GameCard key={slotIdx} game={game} onChange={() => handleChange(slotIdx)} />;
          })}
        </div>

        <div className="pf-total-bar">
          <div className="pf-total-bar-label">TOTAL POR PACOTE DE INGRESSOS</div>
          <div className="pf-total-bar-value">3 jogos</div>
        </div>
      </section>

      {/* ===== STEP 2: Category ===== */}
      <section className="pf-step" data-testid="pf-step-2">
        <div className="pf-step-head">
          <span className="pf-step-num">2</span>
          <div>
            <div className="pf-step-title">Selecione a categoria do ingresso</div>
            <div style={{ fontSize: 13, color: "#374151", marginTop: 6, lineHeight: 1.5 }}>
              Selecione uma categoria do ingresso na lista abaixo. Sua escolha será válida para
              todos os jogos incluídos no seu pacote de ingressos. O preço indicado ao lado de
              cada categoria é o preço total de um pacote de ingressos e já inclui todos os
              impostos aplicáveis.
            </div>
          </div>
        </div>

        <div className="pf-step-body">
          <div className="pf-cats-head">
            <span>Categoria do ingresso</span>
            <span>Preço unitário</span>
          </div>
          <div className="pf-cats" role="radiogroup" aria-label="Selecione a categoria do ingresso">
            {CATEGORIES.map((c) => {
              const selected = categoryId === c.id;
              const priceText = c.priceHalf != null
                ? `${formatBRL(c.priceHalf)} | ${formatBRL(c.priceFull)}`
                : formatBRL(c.priceFull);
              return (
                <div
                  key={c.id}
                  className={`pf-cat ${selected ? "pf-cat-selected" : ""} ${c.disabled ? "pf-cat-disabled" : ""}`}
                  style={{ ["--bar"]: c.barColor }}
                  role="radio"
                  tabIndex={c.disabled ? -1 : 0}
                  aria-checked={selected}
                  aria-disabled={c.disabled || undefined}
                  onClick={() => {
                    if (c.disabled) return;
                    setCategoryId(c.id);
                    // Reset qty when category changes (if the new category has no half, zero half)
                    if (c.priceHalf == null) setQty((q) => ({ ...q, half: 0 }));
                  }}
                  onKeyDown={(e) => {
                    if (c.disabled) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setCategoryId(c.id);
                      if (c.priceHalf == null) setQty((q) => ({ ...q, half: 0 }));
                    }
                  }}
                  data-testid={`pf-cat-${c.id}`}
                >
                  <span className="pf-radio" aria-hidden="true"></span>
                  <div className="pf-cat-body">
                    <div className="pf-cat-name">{c.name}</div>
                    {c.description && (
                      <div className="pf-cat-desc">
                        <em>É necessário apresentar um comprovante de cumprimento dos requisitos.</em>{" "}
                        {c.description.replace(/^É necessário apresentar um comprovante de cumprimento dos requisitos\.\s*/, "")}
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

      {/* ===== STEP 3: Quantity ===== */}
      <section className="pf-step" data-testid="pf-step-3">
        <div className="pf-step-head">
          <span className="pf-step-num">3</span>
          <div>
            <div className="pf-step-title">Selecione a sua tarifa e o número de pacotes de ingressos</div>
            <div style={{ fontSize: 13, color: "#374151", marginTop: 6, lineHeight: 1.5 }}>
              {selectedCategory ? (
                <>
                  Estas são as tarifas disponíveis para <strong>{selectedCategory.name}</strong>. Selecione
                  o número de pacotes de ingressos que você deseja comprar.
                </>
              ) : (
                "Selecione uma categoria no passo 2 para ver as tarifas disponíveis."
              )}
              <br />
              Você pode comprar até 10 pacotes de ingressos no total, com 3 jogos cada.
            </div>
          </div>
        </div>

        <div className="pf-step-body">
          {!selectedCategory && (
            <div className="pf-note">Escolha uma categoria do ingresso no passo 2 para habilitar as tarifas.</div>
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
                  <span className="pf-tariff-sub">Pacote com 3 jogos — {selectedCategory.name}</span>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div className="pf-qty">
                    <button type="button"
                      onClick={() => decQty("full")}
                      disabled={qty.full === 0}
                      aria-label="Diminuir inteiras"
                      data-testid="pf-qty-full-minus"
                    >−</button>
                    <span data-testid="pf-qty-full-value">{qty.full}</span>
                    <button type="button"
                      onClick={() => incQty("full")}
                      disabled={totalPackages >= maxPackages}
                      aria-label="Aumentar inteiras"
                      data-testid="pf-qty-full-plus"
                    >+</button>
                  </div>
                </div>
                <div className="pf-price-unit">{formatBRL(unitFull)}</div>
                <div className="pf-price-sub" data-testid="pf-subtotal-full">{formatBRL(subtotalFull)}</div>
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
                      <button type="button"
                        onClick={() => decQty("half")}
                        disabled={qty.half === 0}
                        aria-label="Diminuir meias"
                        data-testid="pf-qty-half-minus"
                      >−</button>
                      <span data-testid="pf-qty-half-value">{qty.half}</span>
                      <button type="button"
                        onClick={() => incQty("half")}
                        disabled={totalPackages >= maxPackages}
                        aria-label="Aumentar meias"
                        data-testid="pf-qty-half-plus"
                      >+</button>
                    </div>
                  </div>
                  <div className="pf-price-unit">{formatBRL(unitHalf)}</div>
                  <div className="pf-price-sub" data-testid="pf-subtotal-half">{formatBRL(subtotalHalf)}</div>
                </div>
              )}

              <div className="pf-summary" data-testid="pf-summary">
                <div className="pf-summary-top">
                  <div>
                    <div className="pf-summary-label">Total</div>
                    <div className="pf-summary-value" data-testid="pf-grand-total">{formatBRL(grandTotal)}</div>
                    <div className="pf-summary-detail">
                      {totalPackages} pacote{totalPackages === 1 ? "" : "s"} × 3 jogos = {totalTickets} ingressos
                    </div>
                  </div>
                </div>
                <div className="pf-summary-actions">
                  <button
                    type="button"
                    className="pf-btn-secondary"
                    disabled={!canCheckout}
                    data-testid="pf-add-to-cart-btn"
                    onClick={() => {
                      if (!canCheckout) return;
                      addFlexToCart({
                        games: picks,
                        category: selectedCategory,
                        qtyFull: qty.full,
                        qtyHalf: qty.half,
                      });
                      // Reset selections after adding to cart
                      setPicks([null, null, null]);
                      setEditingSlot(0);
                      setCategoryId(null);
                      setQty({ full: 0, half: 0 });
                      if (onAddedToCart) onAddedToCart();
                    }}
                  >
                    Adicionar ao carrinho
                  </button>
                  <button
                    type="button"
                    className="pf-summary-cta"
                    disabled={!canCheckout}
                    data-testid="pf-checkout-btn"
                    onClick={() => {
                      if (!canCheckout) return;
                      // Add current selection to cart and go straight to checkout
                      addFlexToCart({
                        games: picks,
                        category: selectedCategory,
                        qtyFull: qty.full,
                        qtyHalf: qty.half,
                      });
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

export default function FlexPackagePage() {
  const navigate = useNavigate();

  const html = useMemo(() => {
    const userName = escapeForHtmlAttribute(readUserName());
    let out = flexHtml.split("HIGOR DA SILVA").join(userName);
    // Inject an onclick on the SAIR anchor inside the sandboxed iframe's srcdoc so that
    // clicking it posts a 'fifa-logout' message to the parent page (which handles logout).
    out = out.replace(
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase>SAIR</a>',
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase onclick=&quot;window.parent.postMessage({type:\'fifa-logout\'},\'*\');return false;&quot;>SAIR</a>'
    );
    return out;
  }, []);

  // Memoize the dangerouslySetInnerHTML prop so React doesn't re-apply innerHTML on
  // every re-render (which would wipe out #pf-dynamic-mount, the badge, and listeners).
  const innerHtml = useMemo(() => ({ __html: html }), [html]);

  const [cartItems, setCartItems] = useState(getCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    const unsub = subscribeCart(setCartItems);
    return () => unsub();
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

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Wire the floating cart icon in the static HTML to open our drawer, and render a badge.
  useEffect(() => {
    const cartEl = document.querySelector(".wwf-cart");
    if (!cartEl) return;

    const open = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setCartOpen(true);
    };
    cartEl.addEventListener("click", open);

    // Mount a badge node
    const badge = document.createElement("span");
    badge.className = "pf-cart-badge";
    badge.setAttribute("data-testid", "pf-cart-badge");
    badge.textContent = "";
    badge.style.display = "none";
    cartEl.appendChild(badge);

    return () => {
      cartEl.removeEventListener("click", open);
      if (badge && badge.parentNode === cartEl) cartEl.removeChild(badge);
    };
  }, [html]);

  // Keep badge content in sync with cart
  useEffect(() => {
    const badge = document.querySelector(".wwf-cart .pf-cart-badge");
    if (!badge) return;
    const n = getCartCount();
    if (n > 0) {
      badge.textContent = String(n);
      badge.style.display = "inline-flex";
    } else {
      badge.textContent = "";
      badge.style.display = "none";
    }
  }, [cartItems]);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const handleClick = (e) => {
    const a = e.target.closest("a");
    if (!a) return;

    const href = a.getAttribute("href") || "";
    const text = (a.textContent || "").trim().toLowerCase();

    // Back link in the hero: "Todos os pacotes de ingressos" → back to /ingressos
    if (a.classList.contains("wwc-back") || text.includes("todos os pacotes de ingressos")) {
      e.preventDefault();
      navigate("/ingressos");
      return;
    }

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
    }
  };

  // Create a mount point in the DOM that sits just before the hidden static Step 1,
  // and portal the dynamic React section into it. This avoids moving React-controlled nodes.
  const [mountNode, setMountNode] = useState(null);

  useEffect(() => {
    const anchor =
      document.getElementById("main_content_package_lines") ||
      document.getElementById("wwc_step_category");
    if (!anchor || !anchor.parentNode) return;

    let node = document.getElementById("pf-dynamic-mount");
    const created = !node;
    if (!node) {
      node = document.createElement("div");
      node.id = "pf-dynamic-mount";
    }
    if (node !== anchor.previousSibling) {
      anchor.parentNode.insertBefore(node, anchor);
    }
    setMountNode(node);

    return () => {
      if (created && node && node.parentNode) {
        node.parentNode.removeChild(node);
      }
    };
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

  return (
    <div data-testid="flex-page" onClick={handleClick} onSubmit={(e) => e.preventDefault()}>
      <div dangerouslySetInnerHTML={innerHtml} />
      {mountNode &&
        createPortal(
          <FlexDynamicSection
            onAddedToCart={() => showToast("Adicionado ao carrinho")}
            onCheckout={goToCheckout}
          />,
          mountNode
        )}

      {cartOpen && createPortal(
        <CartDrawer
          items={cartItems}
          onClose={() => setCartOpen(false)}
          onCheckout={goToCheckout}
        />,
        document.body
      )}

      {toast && (
        <div className="pf-toast" data-testid="pf-toast">
          <span className="pf-toast-check">✓</span>
          {toast}
        </div>
      )}
      <MobileLogoutButton />
    </div>
  );
}

/* ---------- Cart Drawer ---------- */
function CartDrawer({ items, onClose, onCheckout }) {
  const total = getCartTotal();
  const count = items.reduce((acc, it) => acc + (it.qtyFull || 0) + (it.qtyHalf || 0), 0);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onEsc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onEsc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <>
      <div className="pf-cart-backdrop" onClick={onClose} data-testid="pf-cart-backdrop" />
      <aside className="pf-cart-drawer" role="dialog" aria-label="Carrinho" data-testid="pf-cart-drawer">
        <div className="pf-cart-head">
          <div className="pf-cart-head-title">Carrinho ({count})</div>
          <button type="button" className="pf-cart-close" aria-label="Fechar" onClick={onClose} data-testid="pf-cart-close">
            ✕
          </button>
        </div>

        <div className="pf-cart-body">
          {items.length === 0 ? (
            <div className="pf-cart-empty" data-testid="pf-cart-empty">
              <div className="pf-cart-empty-icon">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true">
                  <path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM1 2v2h2l3.6 7.6-1.4 2.4A2 2 0 0 0 7 17h12v-2H7.4l1.1-2h7.5a2 2 0 0 0 1.7-1l3.6-6.5A1 1 0 0 0 20.4 4H5.2l-.9-2H1z" />
                </svg>
              </div>
              <div className="pf-cart-empty-title">Seu carrinho está vazio</div>
              <div className="pf-cart-empty-sub">
                Monte o seu Passaporte Flex e clique em &quot;Adicionar ao carrinho&quot; para começar.
              </div>
            </div>
          ) : (
            items.map((it) => (
              <div className="pf-cart-item" key={it.id} data-testid={`pf-cart-item-${it.id}`}>
                <div className="pf-cart-item-head">
                  <div className="pf-cart-item-title">Passaporte Flex</div>
                  <button
                    type="button"
                    className="pf-cart-item-remove"
                    aria-label="Remover do carrinho"
                    onClick={() => removeFromCart(it.id)}
                    data-testid={`pf-cart-remove-${it.id}`}
                  >
                    ✕
                  </button>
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
                  <span
                    className="pf-cart-item-meta-cat"
                    style={{ ["--bar"]: it.category.barColor }}
                  >
                    {it.category.name}
                  </span>
                  <span>
                    {it.qtyFull > 0 && `${it.qtyFull} inteira${it.qtyFull === 1 ? "" : "s"}`}
                    {it.qtyFull > 0 && it.qtyHalf > 0 && " · "}
                    {it.qtyHalf > 0 && `${it.qtyHalf} meia${it.qtyHalf === 1 ? "" : "s"}`}
                  </span>
                  <span data-testid={`pf-cart-item-subtotal-${it.id}`}>
                    {formatBRL(
                      (it.category.priceFull || 0) * (it.qtyFull || 0) +
                      (it.category.priceHalf || 0) * (it.qtyHalf || 0)
                    )}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pf-cart-foot">
          <div className="pf-cart-foot-row">
            <span className="pf-cart-foot-label">Total</span>
            <span className="pf-cart-foot-total" data-testid="pf-cart-total">{formatBRL(total)}</span>
          </div>
          <div className="pf-cart-foot-actions">
            <button
              type="button"
              className="pf-cart-foot-clear"
              onClick={() => clearCart()}
              disabled={items.length === 0}
              data-testid="pf-cart-clear"
            >
              Esvaziar
            </button>
            <button
              type="button"
              className="pf-cart-foot-checkout"
              onClick={onCheckout}
              disabled={items.length === 0}
              data-testid="pf-cart-checkout"
            >
              Finalizar compra
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
