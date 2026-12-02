import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getCart,
  getCartTotal,
  removeFromCart,
  clearCart,
  subscribe as subscribeCart,
} from "./cartStore";
import { formatBRL } from "./flexGames";
import "./checkout.css";

/* ---------- helpers ---------- */
function randomOrderNumber() {
  return "2027-" + Math.floor(1_000_000 + Math.random() * 9_000_000).toString();
}

function randomPixCode(amount) {
  const amt = Math.round(amount * 100).toString().padStart(4, "0");
  const txid = Math.random().toString(36).slice(2, 12).toUpperCase();
  // Simplified BR Code payload (not valid for real banks, just for display)
  return `00020101021226900014br.gov.bcb.pix2568pix.fifa2027.com/orders/${txid}52040000530398654${amt.length.toString().padStart(2,"0")}${amt}5802BR5913FIFA WWC 20276009SAO PAULO6304${txid.slice(0,4)}`;
}

/* ---------- Progress stepper ---------- */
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

/* ---------- Page header (FIFA + partners bar) ---------- */
function CheckoutHeader({ onBack }) {
  let user = null;
  try {
    const raw = localStorage.getItem("fifa_user");
    if (raw) user = JSON.parse(raw);
  } catch (_) { /* ignore */ }
  const name = (user && `${user.firstname || ""} ${user.lastname || ""}`.trim()) || "CONVIDADO";
  const nav = useNavigate();
  return (
    <header className="ck-topbar">
      <div className="ck-topbar-inner">
        <div className="ck-topbar-left">
          <span className="ck-fifa">FIFA</span>
          <span className="ck-wwc">WOMEN&apos;S WORLD CUP · BRASIL 2027</span>
        </div>
        <div className="ck-topbar-right">
          <button type="button" className="ck-link" onClick={() => nav("/ingressos")}>
            COMPRAR PACOTES DE INGRESSOS
          </button>
          <span className="ck-user">{name.toUpperCase()}</span>
          <button
            type="button"
            className="ck-link ck-logout"
            onClick={() => {
              try { localStorage.removeItem("fifa_user"); } catch (_) { /* ignore */ }
              nav("/login");
            }}
          >
            SAIR
          </button>
        </div>
      </div>
    </header>
  );
}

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
                <button type="button" className="ck-btn ck-btn-outline" onClick={() => navigate("/ingressos")}>
                  Continuar comprando
                </button>
                <button type="button" className="ck-btn ck-btn-primary" data-testid="ck-continue-to-payment" onClick={onContinue}>
                  Ir para o pagamento
                </button>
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
function StepPayment({ items, orderNumber, onBack, onConfirmed }) {
  const total = getCartTotal();
  const [pixOpen, setPixOpen] = useState(false);
  const navigate = useNavigate();

  const canPay = items.length > 0;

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
            <div className="ck-pix-badge" aria-label="PIX">
              <span>pix</span>
            </div>
          </div>
        </div>

        <div className="ck-method ck-method-disabled" title="Indisponível por enquanto">
          <div className="ck-method-row">
            <input type="radio" disabled />
            <div>
              <div className="ck-method-name">Cartão de crédito / débito · em breve</div>
              <div className="ck-method-desc">
                Em breve você poderá pagar com Visa, Mastercard e outros cartões aceitos.
              </div>
            </div>
          </div>
        </div>

        <div className="ck-pay-actions">
          <button type="button" className="ck-btn ck-btn-outline" onClick={onBack}>
            Cancelar
          </button>
          <button
            type="button"
            className="ck-btn ck-btn-primary"
            disabled={!canPay}
            data-testid="ck-pay-now"
            onClick={() => setPixOpen(true)}
          >
            Pagar agora
          </button>
        </div>
      </div>
      <SecureBox />

      {pixOpen && (
        <PixModal
          amount={total}
          onClose={() => setPixOpen(false)}
          onPaid={onConfirmed}
          onBackToCart={() => { setPixOpen(false); navigate("/ingressos"); }}
        />
      )}
    </div>
  );
}

/* ---------- PIX modal ---------- */
function PixModal({ amount, onClose, onPaid }) {
  const code = useMemo(() => randomPixCode(amount), [amount]);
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
      // Fallback
      const el = document.createElement("textarea");
      el.value = code;
      document.body.appendChild(el);
      el.select();
      try { document.execCommand("copy"); } catch (_) { /* ignore */ }
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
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
        <div className="ck-pix-logo">
          <span className="ck-pix-dot"></span>
          <span className="ck-pix-text">pix</span>
        </div>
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
        <button
          type="button"
          className="ck-btn ck-btn-primary ck-btn-block"
          style={{ marginTop: 10 }}
          data-testid="ck-pix-confirm"
          onClick={onPaid}
        >
          Já paguei (simular confirmação)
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

/* ---------- Page ---------- */
export default function CheckoutPage() {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [items, setItems] = useState(getCart());

  useEffect(() => {
    const unsub = subscribeCart(setItems);
    return () => unsub();
  }, []);

  const step = Number(sp.get("step") || 1);
  const goto = (n) => {
    const params = new URLSearchParams(sp);
    params.set("step", String(n));
    setSp(params, { replace: false });
    window.scrollTo(0, 0);
  };

  // Keep the order number stable across steps
  const orderRef = useRef(null);
  if (!orderRef.current) orderRef.current = randomOrderNumber();
  const orderNumber = orderRef.current;

  // Snapshot of the order for step 3 (because cart will be cleared)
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

  // If empty cart and user tries to access step 2 (not after a confirmed payment), send back
  useEffect(() => {
    if (items.length === 0 && step === 2 && !confirmedRef.current) goto(1);
  }, [items, step]);

  return (
    <div className="ck-page" data-testid="checkout-page">
      <CheckoutHeader />
      <div className="ck-container">
        <Stepper current={step} />

        {step === 1 && <StepSummary items={items} onContinue={() => goto(2)} />}
        {step === 2 && (
          <StepPayment
            items={items}
            orderNumber={orderNumber}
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
      <footer className="ck-footer">
        <span>FIFA</span>
        <nav>
          <button type="button" onClick={() => navigate("/ingressos")}>Ingressos</button>
          <button type="button" onClick={() => navigate("/")}>Início</button>
        </nav>
      </footer>
    </div>
  );
}
