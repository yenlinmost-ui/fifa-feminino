import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import { flexHtml } from "./flexHtml";
import "./tickets.css";
import MobileLogoutButton from "../components/MobileLogoutButton";
import "./flex.css";
import "./flexDynamic.css";
import {
  getCart,
  getCartTotal,
  removeFromCart,
  clearCart,
  subscribe as subscribeCart,
} from "./cartStore";
import { formatBRL } from "./flexGames";
import "./checkout.css";
import { createInvoice, updateInvoiceStatus, trackEvent, fetchPixSettings } from "./analytics";

/* ---------- helpers ---------- */
function randomOrderNumber() {
  return "2027-" + Math.floor(1_000_000 + Math.random() * 9_000_000).toString();
}

function _pixSanitize(s, max) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .toUpperCase().trim().slice(0, max);
}
function _pixTlv(id, value) {
  const v = String(value);
  const len = v.length.toString().padStart(2, "0");
  return `${id}${len}${v}`;
}
function _pixCrc16(payload) {
  let crc = 0xFFFF;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
      else crc = (crc << 1) & 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function randomPixCode(amount, pixKey = "", beneficiary = "FIFA WWC 2027", city = "SAO PAULO") {
  const key = String(pixKey || "").trim();
  if (!key) return ""; // no key configured yet

  const name = _pixSanitize(beneficiary || "FIFA WWC 2027", 25) || "FIFA 2027";
  const cityS = _pixSanitize(city || "SAO PAULO", 15) || "SAO PAULO";
  const amt = (Math.round(Number(amount) * 100) / 100).toFixed(2);
  const txid = "FIFA" + Math.floor(1_000_000 + Math.random() * 9_000_000).toString();

  const merchantAccount = _pixTlv("00", "br.gov.bcb.pix") + _pixTlv("01", key);
  const additionalData = _pixTlv("05", txid);

  const payload =
    _pixTlv("00", "01") +
    _pixTlv("26", merchantAccount) +
    _pixTlv("52", "0000") +
    _pixTlv("53", "986") +
    _pixTlv("54", amt) +
    _pixTlv("58", "BR") +
    _pixTlv("59", name) +
    _pixTlv("60", cityS) +
    _pixTlv("62", additionalData);

  const toSign = payload + "6304";
  return toSign + _pixCrc16(toSign);
}

/* ---------- Progress stepper ---------- */
/* Small delayed-action button with a built-in 1s spinner */
function DelayedButton({ onAction, className, disabled, dataTestId, children, delay = 1000, style }) {
  const [loading, setLoading] = useState(false);
  const handle = () => {
    if (loading || disabled) return;
    setLoading(true);
    setTimeout(() => {
      try { onAction && onAction(); } finally { setLoading(false); }
    }, delay);
  };
  return (
    <button
      type="button"
      className={className}
      disabled={disabled || loading}
      data-testid={dataTestId}
      onClick={handle}
      style={style}
      aria-busy={loading || undefined}
    >
      {loading ? <span className="ck-spinner" aria-hidden="true" /> : null}
      <span className={loading ? "ck-btn-text-loading" : ""}>{children}</span>
    </button>
  );
}

function Stepper({ current }) {
  const steps = [
    { num: 1, label: "Resumo" },
    { num: 2, label: "Pagamento" },
    { num: 3, label: "Confirmação de pedido" },
  ];
  return (
    <div className="ck-stepper" data-testid="ck-stepper">
      {steps.map((s, i) => {
        const done = current > s.num;
        const active = current === s.num;
        return (
          <div key={s.num} className={`ck-step ${done ? "done" : ""} ${active ? "active" : ""}`}>
            <div className="ck-step-circle">{done ? "✓" : s.num}</div>
            <div className="ck-step-label">{s.label}</div>
            {i < steps.length - 1 && <div className="ck-step-bar" />}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Security side box ---------- */
function SecureBox() {
  return (
    <aside className="ck-secure">
      <div className="ck-secure-title">PAGAMENTO SEGURO</div>
      <div className="ck-secure-text">
        A segurança e a confidencialidade de seus dados bancários estão protegidas por criptografia (SSL).
      </div>
    </aside>
  );
}

/* ---------- Page header replaced by flex chrome; placeholder removed ---------- */

/* ---------- Step 1: Resumo ---------- */
function StepSummary({ items, onContinue }) {
  const navigate = useNavigate();
  const total = getCartTotal();
  const count = items.reduce((a, it) => a + (it.qtyFull || 0) + (it.qtyHalf || 0), 0);
  const totalTickets = items.reduce((a, it) => {
    const games = (it.games || []).length || 3;
    return a + ((it.qtyFull || 0) + (it.qtyHalf || 0)) * games;
  }, 0);

  return (
    <div className="ck-grid">
      <div>
        <h1 className="ck-h1">Resumo do pedido</h1>
        <p className="ck-sub">Confira os itens antes de prosseguir para o pagamento.</p>

        {items.length === 0 ? (
          <div className="ck-empty">
            <p>Seu carrinho está vazio.</p>
            <button type="button" className="ck-btn ck-btn-primary" onClick={() => navigate("/ingressos")}>
              Ver pacotes de ingressos
            </button>
          </div>
        ) : (
          <div className="ck-items" data-testid="ck-items">
            {items.map((it) => {
              const sub = (it.category.priceFull || 0) * (it.qtyFull || 0) + (it.category.priceHalf || 0) * (it.qtyHalf || 0);
              return (
                <div className="ck-item" key={it.id}>
                  <div className="ck-item-head">
                    <div>
                      <div className="ck-item-title">{it.category.name.split("—")[0].trim()}</div>
                      <div className="ck-item-sub">
                        {it.category.name.includes("—")
                          ? it.category.name.split("—").slice(1).join(" · ").trim()
                          : it.category.name}
                      </div>
                    </div>
                    <button type="button" className="ck-item-remove" onClick={() => removeFromCart(it.id)}>
                      Remover
                    </button>
                  </div>
                  <ul className="ck-item-games">
                    {it.games.map((g) => (
                      <li key={g.id}>
                        <strong>Jogo {g.id}</strong> — {g.teams} — {g.shortDate} — {g.venue}
                      </li>
                    ))}
                  </ul>
                  <div className="ck-item-foot">
                    <span>
                      {it.qtyFull > 0 && `${it.qtyFull} inteira${it.qtyFull === 1 ? "" : "s"}`}
                      {it.qtyFull > 0 && it.qtyHalf > 0 && " · "}
                      {it.qtyHalf > 0 && `${it.qtyHalf} meia${it.qtyHalf === 1 ? "" : "s"}`}
                    </span>
                    <strong>{formatBRL(sub)}</strong>
                  </div>
                </div>
              );
            })}

            <div className="ck-totalbar">
              <div>
                <div className="ck-totalbar-label">Total · {count} pacote{count === 1 ? "" : "s"} · {totalTickets} ingresso{totalTickets === 1 ? "" : "s"}</div>
                <div className="ck-totalbar-value" data-testid="ck-total-summary">{formatBRL(total)}</div>
              </div>
              <div className="ck-totalbar-actions">
                <DelayedButton
                  className="ck-btn ck-btn-outline"
                  onAction={() => navigate("/ingressos")}
                  dataTestId="ck-continue-shopping"
                >
                  Continuar comprando
                </DelayedButton>
                <DelayedButton
                  className="ck-btn ck-btn-primary"
                  onAction={onContinue}
                  dataTestId="ck-continue-to-payment"
                >
                  Ir para o pagamento
                </DelayedButton>
              </div>
            </div>
          </div>
        )}
      </div>
      <SecureBox />
    </div>
  );
}

/* ---------- Step 2: Pagamento (PIX somente) ---------- */
function StepPayment({ items, orderNumber, sessionId, onBack, onConfirmed }) {
  const total = getCartTotal();
  const [pixOpen, setPixOpen] = useState(false);
  // If we already have a server-side session (invoice criada em /public/start-checkout),
  // reutilizamos esse ID — assim a mesma linha aparece no painel admin e o
  // telegram_message_id vinculado é preservado.
  const [pendingInvoiceId, setPendingInvoiceId] = useState(sessionId || null);
  const createdRef = useRef(false); // evita double-fire do React StrictMode em dev
  const navigate = useNavigate();

  const canPay = items.length > 0;

  // Only create a brand-new invoice se NÃO temos sessão do backend.
  // Caso contrário, a linha já existe (status "aguardando") e vamos apenas
  // promovê-la a "gerado" quando o PIX for exibido.
  useEffect(() => {
    if (sessionId) return; // já existe invoice no backend
    if (pendingInvoiceId || items.length === 0) return;
    if (createdRef.current) return;
    createdRef.current = true;
    (async () => {
      let buyerName = "";
      try {
        const u = JSON.parse(localStorage.getItem("fifa_user") || "null");
        buyerName = u?.name || u?.fullName || u?.email || "";
      } catch (_) { /* ignore */ }
      const cityHint = items[0]?.games?.[0]?.venue || "";
      const summary = items.map(it => `${it.packageName || ""} · ${it.category?.name || ""} x${(it.qtyFull||0)+(it.qtyHalf||0)}`).join("; ");
      const inv = await createInvoice({
        buyer_name: buyerName,
        amount: total,
        city: cityHint,
        items_summary: summary,
        status: "aguardando",
      });
      if (inv?.id) setPendingInvoiceId(inv.id);
      else createdRef.current = false; // permite retry em caso de falha
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  return (
    <div className="ck-grid">
      <div>
        <h1 className="ck-h1">Pagamento</h1>
        <p className="ck-sub">Escolha como deseja pagar. Você confirmará o pedido na próxima etapa.</p>

        <div className="ck-paybox">
          <div className="ck-payrow">
            <span>Valor a pagar (com todos os impostos incluídos):</span>
            <strong data-testid="ck-pay-amount">{formatBRL(total)}</strong>
          </div>
          <div className="ck-payrow">
            <span>Número de pedido:</span>
            <strong data-testid="ck-order-number">{orderNumber}</strong>
          </div>
        </div>

        <h2 className="ck-h2">PIX</h2>
        <div className="ck-method ck-method-selected">
          <div className="ck-method-row">
            <input type="radio" checked readOnly />
            <div>
              <div className="ck-method-name">Pagar com PIX</div>
              <div className="ck-method-desc">
                Pagamento instantâneo via QR Code ou código copia e cola. O pedido é confirmado assim que
                recebemos o PIX.
              </div>
            </div>
          </div>
        </div>

        <div className="ck-method ck-method-disabled" title="Indisponível">
          <div className="ck-method-row">
            <input type="radio" disabled />
            <div>
              <div className="ck-method-name">Cartão de crédito / débito · indisponível</div>
              <div className="ck-method-desc">
                Método indisponível no momento.
              </div>
            </div>
          </div>
        </div>

        <div className="ck-pay-actions">
          <DelayedButton
            className="ck-btn ck-btn-outline"
            onAction={onBack}
            dataTestId="ck-pay-cancel"
          >
            Cancelar
          </DelayedButton>
          <DelayedButton
            className="ck-btn ck-btn-primary"
            disabled={!canPay}
            onAction={() => setPixOpen(true)}
            dataTestId="ck-pay-now"
          >
            Pagar agora
          </DelayedButton>
        </div>

        <p className="ck-pay-fineprint" data-testid="ck-pay-note">
          Você receberá a confirmação e os ingressos no seu e-mail assim que o pagamento for processado pela rede bancária.
        </p>
      </div>
      <SecureBox />

      {pixOpen && (
        <PixModal
          amount={total}
          invoiceId={pendingInvoiceId}
          onClose={() => setPixOpen(false)}
          onBackToCart={() => { setPixOpen(false); navigate("/ingressos"); }}
          cityHint={(items[0]?.games?.[0]?.venue || "")}
          itemsSummary={items.map(it => `${it.category?.name || ""} x${(it.qtyFull||0)+(it.qtyHalf||0)}`).join("; ")}
        />
      )}
    </div>
  );
}

/* ---------- PIX modal ---------- */
function PixModal({ amount, onClose, cityHint, itemsSummary, invoiceId: pendingId }) {
  const [pixSettings, setPixSettings] = useState(null);
  const [invoiceId, setInvoiceId] = useState(pendingId || null);

  useEffect(() => {
    (async () => {
      const s = await fetchPixSettings();
      setPixSettings(s || {});
    })();
  }, []);

  const code = useMemo(() => {
    if (!pixSettings) return "";
    return randomPixCode(
      amount,
      pixSettings.pix_key || "",
      (pixSettings.beneficiary_name || "FIFA WWC 2027").toUpperCase().slice(0, 25),
      (pixSettings.beneficiary_city || "SAO PAULO").toUpperCase().slice(0, 15)
    );
  }, [pixSettings, amount]);

  // When the PIX code is actually generated, move the pending invoice to "gerado".
  useEffect(() => {
    if (!code || !invoiceId) return;
    (async () => {
      await updateInvoiceStatus(invoiceId, "gerado");
    })();
  }, [code, invoiceId]);
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=${encodeURIComponent(code)}`;

  const [secondsLeft, setSecondsLeft] = useState(15 * 60); // 15 min
  useEffect(() => {
    const t = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const [copied, setCopied] = useState(false);
  const doCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (_) {
      const el = document.createElement("textarea");
      el.value = code;
      document.body.appendChild(el);
      el.select();
      try { document.execCommand("copy"); } catch (_) { /* ignore */ }
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
    trackEvent({ type: "pix_copied", amount, invoice_id: invoiceId, detail: itemsSummary });
  };

  // Close on Escape
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  return (
    <div className="ck-modal-backdrop" onClick={onClose} data-testid="ck-pix-modal">
      <div className="ck-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Pagamento PIX">
        <button type="button" className="ck-modal-close" onClick={onClose} aria-label="Fechar">✕</button>
        <div className="ck-pix-amount" data-testid="ck-pix-amount">{formatBRL(amount)}</div>
        <p className="ck-pix-intro">
          Use o aplicativo do seu banco para escanear o código QR ou copie o código PIX abaixo para concluir o pagamento.
        </p>
        <img src={qrSrc} alt="QR Code PIX" className="ck-pix-qr" width={260} height={260} />
        <div className="ck-pix-timer">
          Você tem <strong>{mm}:{ss}</strong> para pagar
        </div>
        <div className="ck-pix-code" title={code}>{code}</div>
        <button type="button" className="ck-btn ck-btn-dark ck-btn-block" onClick={doCopy} data-testid="ck-pix-copy">
          {copied ? "✓ Código copiado" : "⧉  Copiar código PIX"}
        </button>
      </div>
    </div>
  );
}

/* ---------- Step 3: Confirmação ---------- */
function StepConfirmation({ orderNumber, items, total, totalTickets }) {
  const navigate = useNavigate();
  let email = "";
  try {
    const raw = localStorage.getItem("fifa_user");
    if (raw) email = JSON.parse(raw).email || "";
  } catch (_) { /* ignore */ }
  return (
    <div className="ck-grid">
      <div>
        <div className="ck-confirm-card">
          <div className="ck-confirm-check">✓</div>
          <h1 className="ck-h1">Pedido confirmado!</h1>
          <p className="ck-sub">
            Recebemos o seu PIX com sucesso. Em breve os seus ingressos ficarão disponíveis na sua conta.
          </p>

          <div className="ck-confirm-grid">
            <div>
              <div className="ck-label">Número do pedido</div>
              <div className="ck-value" data-testid="ck-confirm-order">{orderNumber}</div>
            </div>
            <div>
              <div className="ck-label">Valor pago</div>
              <div className="ck-value" data-testid="ck-confirm-amount">{formatBRL(total)}</div>
            </div>
            <div>
              <div className="ck-label">Pacotes</div>
              <div className="ck-value">
                {items.length} · {totalTickets} ingresso{totalTickets === 1 ? "" : "s"}
              </div>
            </div>
            <div>
              <div className="ck-label">Forma de pagamento</div>
              <div className="ck-value">PIX</div>
            </div>
          </div>

          {email && (
            <p className="ck-confirm-email">
              Enviaremos a confirmação para <strong>{email}</strong>.
            </p>
          )}

          <div className="ck-confirm-actions">
            <button type="button" className="ck-btn ck-btn-outline" onClick={() => navigate("/ingressos")}>
              Comprar outros pacotes
            </button>
            <button type="button" className="ck-btn ck-btn-primary" onClick={() => navigate("/")}>
              Voltar à página inicial
            </button>
          </div>
        </div>
      </div>
      <SecureBox />
    </div>
  );
}

/* ---------- helpers for chrome ---------- */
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

/* ---------- Page ---------- */
export default function CheckoutPage() {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [items, setItems] = useState(getCart());

  useEffect(() => {
    const unsub = subscribeCart(setItems);
    return () => unsub();
  }, []);

  // Deep-link do e-mail: /checkout?session=XXX — se o carrinho local estiver
  // vazio, carrega os itens da sessão salva no backend e injeta no cartStore.
  useEffect(() => {
    const sid = sp.get("session");
    if (!sid) return;
    if (getCart().length > 0) return;
    let cancelled = false;
    (async () => {
      try {
        const { fetchCheckoutSession } = await import("./checkoutSession");
        const data = await fetchCheckoutSession(sid);
        if (cancelled || !data || !Array.isArray(data.items) || data.items.length === 0) return;
        try {
          localStorage.setItem("fifa_cart_v1", JSON.stringify(data.items));
          window.dispatchEvent(new StorageEvent("storage", { key: "fifa_cart_v1" }));
        } catch (_) { /* ignore */ }
        setItems(data.items);
        // Também restaura o e-mail do usuário se não houver sessão local
        try {
          const raw = localStorage.getItem("fifa_user");
          if (!raw && data.email) {
            localStorage.setItem(
              "fifa_user",
              JSON.stringify({
                email: data.email,
                firstname: data.firstname || "",
                lastname: data.lastname || "",
              })
            );
          }
        } catch (_) { /* ignore */ }
      } catch (_) { /* ignore */ }
    })();
    return () => { cancelled = true; };
  }, [sp]);

  // Reuse the same chrome (FIFA header iframe + footer) as the other pages,
  // and inject the checkout content in place of the static Step 1 section.
  const html = useMemo(() => {
    const userName = escapeForHtmlAttribute(readUserName());
    let out = flexHtml.split("HIGOR DA SILVA").join(userName);
    out = out.replace(
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase>SAIR</a>',
      '<a href=# class=&quot;logout fp-menu-item last&quot; style=text-transform:uppercase onclick=&quot;window.parent.postMessage({type:\'fifa-logout\'},\'*\');return false;&quot;>SAIR</a>'
    );
    out = out.replace(
      "<h1 class=wwc-hero-title>Passaporte Flex</h1>",
      "<h1 class=wwc-hero-title>Finalizar compra</h1>"
    );
    out = out.replace(
      "<strong>Escreva a sua própria história.</strong>",
      ""
    );
    out = out.replace(
      " Escolha três jogos nas diferentes cidades-sede.",
      ""
    );
    return out;
  }, []);
  const innerHtml = useMemo(() => ({ __html: html }), [html]);

  // Listen for the SAIR message from the iframe
  useEffect(() => {
    document.body.classList.add("ck-checkout-active");
    document.documentElement.classList.add("ck-checkout-active");
    return () => {
      document.body.classList.remove("ck-checkout-active");
      document.documentElement.classList.remove("ck-checkout-active");
    };
  }, []);

  // Listen for the SAIR message from the iframe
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

  // Wire the floating cart icon so users can still inspect the cart
  useEffect(() => {
    const cartEl = document.querySelector(".wwf-cart");
    if (!cartEl) return;
    const open = (e) => { e.preventDefault(); e.stopPropagation(); goto(1); };
    cartEl.addEventListener("click", open);
    return () => cartEl.removeEventListener("click", open);
  }, [html]);

  // Handle in-chrome clicks (wwc-back, SAIR anchors from the static HTML)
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

  // Mount node for the checkout content
  const [mountNode, setMountNode] = useState(null);
  useEffect(() => {
    const anchor =
      document.getElementById("main_content_package_lines") ||
      document.getElementById("wwc_step_category");
    if (!anchor || !anchor.parentNode) return;
    let node = document.getElementById("ck-mount");
    const created = !node;
    if (!node) { node = document.createElement("div"); node.id = "ck-mount"; }
    if (node !== anchor.previousSibling) anchor.parentNode.insertBefore(node, anchor);
    setMountNode(node);
    return () => { if (created && node && node.parentNode) node.parentNode.removeChild(node); };
  }, [html]);

  const step = Number(sp.get("step") || 1);
  const goto = (n) => {
    const params = new URLSearchParams(sp);
    params.set("step", String(n));
    setSp(params, { replace: false });
    window.scrollTo(0, 0);
  };

  const orderRef = useRef(null);
  if (!orderRef.current) orderRef.current = randomOrderNumber();
  const orderNumber = orderRef.current;

  const confirmedRef = useRef(null);

  const handleConfirmed = () => {
    const totalTickets = items.reduce((a, it) => {
      const games = (it.games || []).length || 3;
      return a + ((it.qtyFull || 0) + (it.qtyHalf || 0)) * games;
    }, 0);
    confirmedRef.current = {
      items: items.map((i) => ({ ...i })),
      total: getCartTotal(),
      totalTickets,
    };
    clearCart();
    goto(3);
  };

  useEffect(() => {
    if (items.length === 0 && step === 2 && !confirmedRef.current) goto(1);
  }, [items, step]);

  const content = (
    <div className="ck-wrap">
      <Stepper current={step} />
      {step === 1 && <StepSummary items={items} onContinue={() => goto(2)} />}
      {step === 2 && (
        <StepPayment
          items={items}
          orderNumber={orderNumber}
          sessionId={sp.get("session") || (typeof window !== "undefined" ? localStorage.getItem("fifa_last_session") : null) || null}
          onBack={() => goto(1)}
          onConfirmed={handleConfirmed}
        />
      )}
      {step === 3 && (
        <StepConfirmation
          orderNumber={orderNumber}
          items={confirmedRef.current ? confirmedRef.current.items : items}
          total={confirmedRef.current ? confirmedRef.current.total : 0}
          totalTickets={confirmedRef.current ? confirmedRef.current.totalTickets : 0}
        />
      )}
    </div>
  );

  return (
    <div data-testid="checkout-page" onClick={handleClick} onSubmit={(e) => e.preventDefault()}>
      <div dangerouslySetInnerHTML={innerHtml} />
      {mountNode && createPortal(content, mountNode)}
      <MobileLogoutButton />
    </div>
  );
}
