import { useNavigate } from "react-router-dom";
import "./login.css";

export default function RegisterStep2() {
  const navigate = useNavigate();
  return (
    <div data-testid="register-step2" className="fifa-login-root">
      <main className="fifa-login-container" style={{ gridTemplateColumns: "1fr" }}>
        <section className="fifa-login-content">
          <div className="fifa-login-form-wrapper">
            <div className="fifa-login-steps">
              <div className="fifa-login-step active" />
              <div className="fifa-login-step active" />
            </div>
            <div className="fifa-login-title">
              <h1>Passo 2</h1>
              <h2 className="fifa-login-subtitle">Em breve</h2>
              <h3 className="fifa-login-section-title">
                A próxima etapa do cadastro será construída aqui.
              </h3>
            </div>
            <div className="fifa-submit">
              <button
                type="button"
                className="fifa-btn-primary"
                onClick={() => navigate("/login")}
              >
                Voltar
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
