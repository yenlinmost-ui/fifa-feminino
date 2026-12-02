import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./tickets.css";

const HERO_IMG =
  "https://images.unsplash.com/photo-1671037876930-265bbf35e6a9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200";

const BRAZIL_IMG =
  "https://images.unsplash.com/photo-1671037876930-265bbf35e6a9?crop=entropy&cs=srgb&fm=jpg&q=85&w=800";
const FLEX_IMG =
  "https://images.unsplash.com/photo-1705593973313-75de7bf95b56?crop=entropy&cs=srgb&fm=jpg&q=85&w=800";
const ARENA_IMG =
  "https://images.unsplash.com/photo-1678281967101-d350b502d17b?crop=entropy&cs=srgb&fm=jpg&q=85&w=800";

const ARENAS = [
  {
    city: "Rio de Janeiro",
    tagline: "Faça do Rio de Janeiro a sua casa.",
    desc: "Todos os jogos disputados no Rio de Janeiro até as quartas de final em um só pacote.",
  },
  {
    city: "Belo Horizonte",
    tagline: "Faça de Belo Horizonte a sua casa.",
    desc: "Todos os jogos disputados em Belo Horizonte até as quartas de final em um só pacote.",
  },
  {
    city: "Brasília",
    tagline: "Faça de Brasília a sua casa.",
    desc: "Todos os jogos disputados em Brasília até as oitavas de final em um só pacote.",
  },
  {
    city: "Fortaleza",
    tagline: "Faça de Fortaleza a sua casa.",
    desc: "Todos os jogos disputados em Fortaleza até as quartas de final em um só pacote.",
  },
  {
    city: "Porto Alegre",
    tagline: "Faça de Porto Alegre a sua casa.",
    desc: "Todos os jogos disputados em Porto Alegre até as oitavas de final em um só pacote.",
  },
  {
    city: "Recife",
    tagline: "Faça de Recife a sua casa.",
    desc: "Todos os jogos disputados em Recife até as oitavas de final em um só pacote.",
  },
  {
    city: "Salvador",
    tagline: "Faça de Salvador a sua casa.",
    desc: "Todos os jogos disputados em Salvador até as oitavas de final em um só pacote.",
  },
  {
    city: "São Paulo",
    tagline: "Faça de São Paulo a sua casa.",
    desc: "Todos os jogos disputados em São Paulo até as quartas de final em um só pacote.",
  },
];

function BuyBadge() {
  return <span className="wwl-buy">Comprar agora</span>;
}

export default function TicketsPage() {
  const navigate = useNavigate();
  const [userName, setUserName] = useState("");

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("fifa_user");
      if (raw) {
        const u = JSON.parse(raw);
        const full = `${u.firstname || ""} ${u.lastname || ""}`.trim();
        setUserName(full || "Convidado");
      } else {
        setUserName("Convidado");
      }
    } catch (_) {
      setUserName("Convidado");
    }
  }, []);

  const handleLogout = () => {
    try {
      sessionStorage.removeItem("fifa_user");
    } catch (_) {}
    navigate("/login");
  };

  return (
    <div className="wwl-page" data-testid="tickets-page">
      {/* ========== HEADER ========== */}
      <header className="wwl-header">
        <div className="wwl-header-inner">
          <a href="/" className="wwl-header-brand">
            <span className="wwl-header-brand-fifa">FIFA</span>
            <span className="wwl-header-brand-sep">|</span>
            <span className="wwl-header-brand-sub">
              Copa do Mundo Feminina 2027™
            </span>
          </a>

          <nav className="wwl-header-nav">
            <span className="wwl-header-lang">
              <b>PT</b>
            </span>
            <span className="wwl-header-sep" aria-hidden />
            <a href="#packages" className="wwl-header-link">
              Comprar pacotes de ingressos
            </a>
            <span className="wwl-header-sep" aria-hidden />
            <a
              href="#account"
              className="wwl-header-link wwl-header-user"
              data-testid="header-user-name"
            >
              {userName.toUpperCase()}
            </a>
            <span className="wwl-header-sep" aria-hidden />
            <button
              type="button"
              className="wwl-header-link wwl-header-logout"
              onClick={handleLogout}
            >
              Sair
            </button>
          </nav>
        </div>
      </header>

      {/* ========== HERO ========== */}
      <section
        className="wwl-wrap wwl-hero-wrap"
        aria-label="Copa do Mundo Feminina da FIFA 2027™"
        style={{ backgroundImage: `url(${HERO_IMG})` }}
      >
        <div className="wwl-hero-overlay" />
        <div className="wwl-hero">
          <div className="wwl-hero-text">
            <h1 className="wwl-hero-title">
              Copa do Mundo Feminina da FIFA 2027™
            </h1>
            <div className="wwl-hero-blurb">
              <p>
                <strong>Um torneio. Três formas de viver essa experiência.</strong>
              </p>
              <p>
                Passaporte Seleção Brasileira, Passaporte Arena ou Passaporte
                Flex: escolha o pacote de ingressos ideal para você. Os pacotes
                de ingressos estarão disponíveis apenas durante a primeira fase
                de vendas, por ordem de compra, sujeitos à disponibilidade e aos
                limites de ingressos por compra.
              </p>
              <p>
                Também haverá opções para pessoas com deficiência ou mobilidade
                reduzida.{" "}
                <em>
                  As seleções de cada jogo da fase de grupos serão definidas
                  após o sorteio final. Nos jogos de mata-mata, as seleções
                  serão confirmadas à medida que avançarem para cada fase da
                  competição. Os horários de início de todos os jogos serão
                  anunciados posteriormente.
                </em>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========== CARD GRID ========== */}
      <div id="packages" className="wwl-wrap wwl-row">
        {/* Passaporte Seleção Brasileira */}
        <section
          className="wwl-group wwl-group-wide"
          aria-label="Passaporte Seleção Brasileira"
        >
          <h2 className="wwl-group-title">Passaporte Seleção Brasileira</h2>
          <div className="wwl-group-rule" aria-hidden />
          <div className="wwl-grid">
            <div className="wwl-card wwl-kind-brazil wwl-wide is-off">
              <div className="wwl-card-media">
                <img src={BRAZIL_IMG} alt="Passaporte Seleção Brasileira" />
              </div>
              <div className="wwl-card-body">
                <h3 className="wwl-card-title">Passaporte Seleção Brasileira</h3>
                <div className="wwl-card-desc">
                  <div className="wwl-fact">
                    <span>Três jogos. Uma seleção. A paixão de um país todo.</span>
                  </div>
                  <div className="wwl-fact">
                    <span>
                      Todos os jogos da fase de grupos do Brasil, em um pacote.
                    </span>
                  </div>
                </div>
                <div className="wwl-card-foot">
                  <span className="wwl-off-badge">Esgotado</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Passaporte Flex */}
        <section className="wwl-group wwl-group-wide" aria-label="Passaporte Flex">
          <h2 className="wwl-group-title">Passaporte Flex</h2>
          <div className="wwl-group-rule" aria-hidden />
          <div className="wwl-grid">
            <a className="wwl-card wwl-kind-other wwl-wide" href="#flex">
              <div className="wwl-card-media">
                <img src={FLEX_IMG} alt="Passaporte Flex" />
              </div>
              <div className="wwl-card-body">
                <h3 className="wwl-card-title">Passaporte Flex</h3>
                <div className="wwl-card-desc">
                  <div className="wwl-fact">
                    <span>
                      <strong>Escreva a sua própria história.</strong>
                    </span>
                  </div>
                  <div className="wwl-fact">
                    <span>Escolha três jogos nas diferentes cidades-sede.</span>
                  </div>
                </div>
                <div className="wwl-card-foot">
                  <BuyBadge />
                </div>
              </div>
            </a>
          </div>
        </section>
      </div>

      {/* Passaporte Arena */}
      <section className="wwl-group wwl-wrap" aria-label="Passaporte Arena">
        <h2 className="wwl-group-title">Passaporte Arena</h2>
        <div className="wwl-group-rule" aria-hidden />
        <div className="wwl-grid">
          {ARENAS.map((a) => (
            <a
              key={a.city}
              className="wwl-card wwl-kind-other"
              href={`#arena-${a.city}`}
            >
              <div className="wwl-card-media">
                <img src={ARENA_IMG} alt={`Passaporte Arena - ${a.city}`} />
              </div>
              <div className="wwl-card-body">
                <h3 className="wwl-card-title">Passaporte Arena - {a.city}</h3>
                <div className="wwl-card-desc">
                  <div className="wwl-fact">
                    <span>
                      <strong>{a.tagline}</strong>
                    </span>
                  </div>
                  <div className="wwl-fact">
                    <span>{a.desc}</span>
                  </div>
                </div>
                <div className="wwl-card-foot">
                  <BuyBadge />
                </div>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="wwl-footer">
        <div className="wwl-footer-inner">
          <span>© FIFA 2027™ · Copa do Mundo Feminina</span>
          <div className="wwl-footer-links">
            <a href="#terms">Termos</a>
            <a href="#privacy">Privacidade</a>
            <a href="#help">Ajuda</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
