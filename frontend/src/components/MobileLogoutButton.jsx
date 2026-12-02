import { useNavigate } from "react-router-dom";

/**
 * Botão SAIR flutuante — visível só em mobile.
 * O header FIFA é um iframe sandboxed que esconde o menu no mobile,
 * então oferecemos esta alternativa discreta para logout.
 */
export default function MobileLogoutButton() {
  const navigate = useNavigate();
  const onClick = (e) => {
    e.preventDefault();
    try { localStorage.removeItem("fifa_user"); } catch (_) { /* ignore */ }
    navigate("/login");
  };
  return (
    <button
      type="button"
      className="mobile-logout-fab"
      onClick={onClick}
      aria-label="Sair"
      data-testid="mobile-logout-fab"
    >
      ↩ Sair
    </button>
  );
}
