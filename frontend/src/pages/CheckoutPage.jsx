import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCart, getCartTotal, clearCart, removeFromCart, subscribe as subscribeCart } from "./cartStore";
import { formatBRL } from "./flexGames";
import "./flexDynamic.css";

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState(getCart());

  useEffect(() => {
    const unsub = subscribeCart(setItems);
    return () => unsub();
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const total = getCartTotal();
  const count = items.reduce((acc, it) => acc + (it.qtyFull || 0) + (it.qtyHalf || 0), 0);

  return (
    <div
      data-testid="checkout-page"
      style={{
        minHeight: "100vh",
        background: "#f3f4f6",
        fontFamily: '"Inter", Arial, sans-serif',
        color: "#0a1033",
        padding: "32px 16px",
      }}
    >
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <button
          type="button"
          onClick={() => navigate(-1)}
          style={{
            background: "transparent",
            border: "none",
            color: "#0a1033",
            fontWeight: 700,
            cursor: "pointer",
            padding: 0,
            marginBottom: 16,
          }}
          data-testid="checkout-back"
        >
          ← Voltar
        </button>

        <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>Finalizar compra</h1>
        <p style={{ color: "#6b7280", marginBottom: 24 }}>
          Revise o seu pedido antes de prosseguir para o pagamento.
        </p>

        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            padding: 20,
            border: "1px solid #e5e7eb",
            marginBottom: 20,
          }}
        >
          {items.length === 0 ? (
            <div style={{ textAlign: "center", padding: 40, color: "#6b7280" }}>
              <p style={{ fontWeight: 700, marginBottom: 8 }}>Seu carrinho está vazio.</p>
              <button
                type="button"
                onClick={() => navigate("/pacotes/passaporte-flex")}
                style={{
                  background: "#39d57e",
                  color: "#0a1033",
                  border: "none",
                  padding: "10px 22px",
                  borderRadius: 999,
                  fontWeight: 800,
                  cursor: "pointer",
                  marginTop: 10,
                }}
              >
                Montar um Passaporte Flex
              </button>
            </div>
          ) : (
            items.map((it) => (
              <div
                key={it.id}
                style={{
                  padding: "14px 0",
                  borderBottom: "1px solid #ebebf0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <strong style={{ textTransform: "uppercase", letterSpacing: "0.05em", fontSize: 13 }}>
                    Passaporte Flex
                  </strong>
                  <button
                    type="button"
                    onClick={() => removeFromCart(it.id)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#ef4444",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    Remover
                  </button>
                </div>
                {it.games.map((g) => (
                  <div key={g.id} style={{ fontSize: 13.5, color: "#374151", padding: "3px 0" }}>
                    <b>Jogo {g.id}</b> — {g.teams} — {g.shortDate} — {g.venue}
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 13 }}>
                  <span style={{ fontWeight: 700 }}>{it.category.name}</span>
                  <span>
                    {it.qtyFull > 0 && `${it.qtyFull} inteira${it.qtyFull === 1 ? "" : "s"}`}
                    {it.qtyFull > 0 && it.qtyHalf > 0 && " · "}
                    {it.qtyHalf > 0 && `${it.qtyHalf} meia${it.qtyHalf === 1 ? "" : "s"}`}
                  </span>
                  <span style={{ fontWeight: 800 }}>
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

        {items.length > 0 && (
          <div
            style={{
              background: "#0a1033",
              color: "#fff",
              borderRadius: 10,
              padding: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.85 }}>
                Total · {count} ingresso{count === 1 ? "" : "s"}
              </div>
              <div style={{ fontSize: 28, fontWeight: 800 }} data-testid="checkout-total">
                {formatBRL(total)}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Esvaziar o carrinho?")) clearCart();
                }}
                style={{
                  background: "transparent",
                  border: "2px solid #6b7280",
                  color: "#cbd5e1",
                  padding: "12px 20px",
                  borderRadius: 999,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Esvaziar
              </button>
              <button
                type="button"
                onClick={() => alert("Em breve: integração de pagamento.")}
                style={{
                  background: "#39d57e",
                  color: "#0a1033",
                  border: "none",
                  padding: "12px 28px",
                  borderRadius: 999,
                  fontWeight: 800,
                  cursor: "pointer",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
                data-testid="checkout-pay"
              >
                Ir para o pagamento
              </button>
            </div>
          </div>
        )}

        <p style={{ marginTop: 18, fontSize: 12, color: "#6b7280", textAlign: "center" }}>
          A página de pagamento será implementada em breve.
        </p>
      </div>
    </div>
  );
}
