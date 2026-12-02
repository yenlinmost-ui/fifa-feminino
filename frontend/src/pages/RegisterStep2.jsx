import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./login.css";

// Regras de senha
function checkPasswordRules(pwd) {
  return {
    length: pwd.length >= 8,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    number: /\d/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd),
  };
}

function RuleItem({ ok, text }) {
  return (
    <li className={ok ? "fifa-rule ok" : "fifa-rule"} data-ok={ok}>
      <span className="fifa-rule-dot" aria-hidden="true">
        {ok ? "✓" : "•"}
      </span>
      {text}
    </li>
  );
}

export default function RegisterStep2() {
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [touched, setTouched] = useState({ pwd: false, confirm: false });
  const [consents, setConsents] = useState({
    newsletter: false,
    partners: false,
    terms: false,
  });
  const [submitting, setSubmitting] = useState(false);

  const rules = useMemo(() => checkPasswordRules(password), [password]);
  const pwdValid = Object.values(rules).every(Boolean);
  const confirmValid = confirm.length > 0 && confirm === password;
  const showConfirmError = touched.confirm && confirm.length > 0 && !confirmValid;

  const canSubmit = pwdValid && confirmValid && consents.terms;

  const toggleConsent = (key) => () =>
    setConsents((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);

    // Tenta disparar o e-mail de boas-vindas. Em qualquer falha seguimos o fluxo.
    (async () => {
      try {
        const raw = localStorage.getItem("fifa_user");
        const user = raw ? JSON.parse(raw) : {};
        const email = (user?.email || "").trim();
        if (email) {
          const base = process.env.REACT_APP_BACKEND_URL || "";
          await fetch(`${base}/api/public/send-welcome-email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              firstname: (user?.firstname || "").trim(),
              lastname: (user?.lastname || "").trim(),
            }),
          });
        }
      } catch (_) {
        /* silencioso: cadastro não deve travar por falha de e-mail */
      } finally {
        navigate("/ingressos");
      }
    })();
  };

  return (
    <div data-testid="register-step2" className="fifa-login-root">
      <main className="fifa-login-container">
        {/* Lado esquerdo — imagem + texto (idêntico ao Passo 1) */}
        <section
          className="fifa-login-image"
          style={{ backgroundImage: "url(/home-assets/img-1.jpeg)" }}
        >
          <div className="fifa-login-image-overlay" />
          <div className="fifa-login-image-content">
            <div className="fifa-login-brand">FIFA ID</div>
            <div className="fifa-login-headline">
              <h1>O futebol na ponta dos seus dedos.</h1>
              <p>
                Cadastre-se para acessar ingressos, jogar games e ficar atualizado
                sobre a Copa do Mundo Feminina da FIFA Brasil 2027™!
              </p>
            </div>
            <div />
          </div>
        </section>

        {/* Lado direito — formulário */}
        <section className="fifa-login-content">
          <div className="fifa-login-form-wrapper">
            <div className="fifa-login-steps">
              <div className="fifa-login-step active" />
              <div className="fifa-login-step active" />
            </div>

            <div className="fifa-login-title">
              <h1>Cadastre-se</h1>
              <h2 className="fifa-login-subtitle">Passo 2 de 2</h2>
              <h3 className="fifa-login-section-title">
                Crie uma palavra-chave
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="fifa-login-form" noValidate>
              {/* Senha */}
              <div className="fifa-field">
                <label htmlFor="password">Palavra-chave</label>
                <div className="fifa-field-password">
                  <input
                    type={showPwd ? "text" : "password"}
                    id="password"
                    name="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() =>
                      setTouched((t) => ({ ...t, pwd: true }))
                    }
                    autoComplete="new-password"
                    data-testid="input-password"
                  />
                  <button
                    type="button"
                    className="fifa-pwd-toggle"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? "Ocultar senha" : "Mostrar senha"}
                    tabIndex={-1}
                  >
                    {showPwd ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                <ul className="fifa-rules">
                  <RuleItem ok={rules.length} text="Pelo menos 8 caracteres" />
                  <RuleItem ok={rules.upper} text="Uma letra maiúscula" />
                  <RuleItem ok={rules.lower} text="Uma letra minúscula" />
                  <RuleItem ok={rules.number} text="Um número" />
                  <RuleItem ok={rules.special} text="Um caractere especial" />
                </ul>
              </div>

              {/* Confirmar senha */}
              <div className="fifa-field">
                <label htmlFor="confirm-password">Confirmar palavra-chave</label>
                <div className="fifa-field-password">
                  <input
                    type={showConfirm ? "text" : "password"}
                    id="confirm-password"
                    name="confirm-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    onBlur={() =>
                      setTouched((t) => ({ ...t, confirm: true }))
                    }
                    autoComplete="new-password"
                    className={showConfirmError ? "fifa-input-error" : ""}
                    aria-invalid={showConfirmError}
                    data-testid="input-confirm"
                  />
                  <button
                    type="button"
                    className="fifa-pwd-toggle"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={
                      showConfirm ? "Ocultar senha" : "Mostrar senha"
                    }
                    tabIndex={-1}
                  >
                    {showConfirm ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                {showConfirmError && (
                  <p className="fifa-field-error">As palavras-chave não coincidem</p>
                )}
              </div>

              {/* Consentimentos */}
              <div className="fifa-consents">
                <label className="fifa-check">
                  <input
                    type="checkbox"
                    checked={consents.newsletter}
                    onChange={toggleConsent("newsletter")}
                  />
                  <span>
                    Gostaria de receber notícias, publicidade e ofertas
                    especiais da FIFA.
                  </span>
                </label>

                <label className="fifa-check">
                  <input
                    type="checkbox"
                    checked={consents.partners}
                    onChange={toggleConsent("partners")}
                  />
                  <span>
                    Gostaria de receber notícias, publicidade e ofertas
                    especiais da FIFA, em nome de seus{" "}
                    <a href="#" className="fifa-inline-link">
                      parceiros cuidadosamente selecionados
                    </a>
                    .
                  </span>
                </label>

                <label className="fifa-check">
                  <input
                    type="checkbox"
                    checked={consents.terms}
                    onChange={toggleConsent("terms")}
                    data-testid="check-terms"
                  />
                  <span>
                    Li e concordo com os{" "}
                    <a href="#" className="fifa-inline-link">
                      Termos do Serviço
                    </a>
                    .
                  </span>
                </label>
              </div>

              <div className="fifa-submit fifa-submit-row">
                <button
                  type="button"
                  className="fifa-btn-secondary"
                  onClick={() => navigate("/login")}
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  className="fifa-btn-primary"
                  disabled={!canSubmit || submitting}
                  data-testid="btn-finish"
                >
                  {submitting ? "Enviando..." : "Continuar"}
                </button>
              </div>
            </form>

            <div className="fifa-login-footer">
              <a href="#">Termos</a>
              <span>&nbsp;|&nbsp;</span>
              <a href="#">Privacidade</a>
            </div>
          </div>
        </section>
      </main>

      {submitting && (
        <div className="fifa-loader-overlay" data-testid="page-loader">
          <div className="fifa-loader-spinner" />
        </div>
      )}
    </div>
  );
}
