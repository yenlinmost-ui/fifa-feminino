import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./admin.css";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function useAuth() {
  const [token, setToken] = useState(() => localStorage.getItem("admin_token") || null);
  const login = (t) => { localStorage.setItem("admin_token", t); setToken(t); };
  const logout = async () => {
    try { await fetch(`${API}/admin/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }); } catch (_) { /* ignore */ }
    localStorage.removeItem("admin_token"); setToken(null);
  };
  return { token, login, logout };
}

async function apiFetch(path, token, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts.headers || {}) },
  });
  if (res.status === 401) { localStorage.removeItem("admin_token"); window.location.reload(); }
  return res.json();
}

function brl(v) { return (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }

function timeAgo(iso) {
  const d = new Date(iso); const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)} min atrás`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h atrás`;
  return `${Math.floor(diff / 86400)} d atrás`;
}

function LoginForm({ onSuccess }) {
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      const res = await fetch(`${API}/admin/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: (u || "").trim(), password: (p || "").trim() }),
      });
      if (!res.ok) throw new Error("Credenciais inválidas");
      const data = await res.json(); onSuccess(data.token);
    } catch (e) { setErr(e.message); } finally { setLoading(false); }
  };
  return (
    <div className="ap-login-wrap">
      <form className="ap-login-card" onSubmit={submit} autoComplete="off">
        <div className="ap-logo">🎟</div>
        <h1>Painel Ingressos</h1>
        <p className="ap-sub">Acesso restrito aos administradores.</p>
        {err && <div className="ap-alert">{err}</div>}
        <label>Usuário</label>
        <input
          value={u}
          onChange={(e) => setU(e.target.value)}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-testid="ap-login-user"
        />
        <label>Senha</label>
        <div className="ap-pass-wrap">
          <input
            type={showPass ? "text" : "password"}
            value={p}
            onChange={(e) => setP(e.target.value)}
            autoComplete="new-password"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-testid="ap-login-pass"
          />
          <button
            type="button"
            className="ap-pass-eye"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? "Ocultar senha" : "Mostrar senha"}
            tabIndex={-1}
          >
            {showPass ? "🙈" : "👁"}
          </button>
        </div>
        <button type="submit" disabled={loading} data-testid="ap-login-btn">{loading ? "Entrando..." : "Entrar"}</button>
      </form>
    </div>
  );
}

function Topbar({ tab, setTab, onLogout, onToggleTheme, theme }) {
  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: "⚏" },
    { id: "invoices", label: "Vendas de Ingressos", icon: "⌯" },
    { id: "activity", label: "Atividade em Tempo Real", icon: "✦" },
    { id: "settings", label: "Configurações", icon: "⚙" },
  ];
  return (
    <header className="ap-topbar">
      <div className="ap-top-inner">
        <div className="ap-brand">
          <div className="ap-brand-logo">🎟</div>
          <div>
            <div className="ap-brand-title">INGRESSOS</div>
            <div className="ap-brand-sub">PAINEL ADMIN</div>
          </div>
          <div className="ap-live"><span /> AO VIVO</div>
        </div>
        <div className="ap-top-right">
          <button type="button" className="ap-theme" onClick={onToggleTheme} aria-label="Alternar tema">{theme === "dark" ? "☀" : "☾"}</button>
          <div className="ap-user"><div className="ap-user-ic">D</div><div><b>donas</b><span>Administrador</span></div></div>
          <button type="button" className="ap-logout" onClick={onLogout} data-testid="ap-logout">⇥ Sair</button>
        </div>
      </div>
      <nav className="ap-tabs">
        {tabs.map(t => (
          <button key={t.id} type="button" className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)} data-testid={`ap-tab-${t.id}`}>
            <span>{t.icon}</span>{t.label}
          </button>
        ))}
      </nav>
    </header>
  );
}

function Dashboard({ token }) {
  const [data, setData] = useState(null);
  const load = useCallback(async () => setData(await apiFetch("/admin/stats", token)), [token]);
  useEffect(() => { load(); const i = setInterval(load, 5000); return () => clearInterval(i); }, [load]);
  if (!data) return <div className="ap-content">Carregando...</div>;
  const maxDay = Math.max(1, ...data.daily.map(d => d.total));
  const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const now = new Date();
  return (
    <div className="ap-content">
      <div className="ap-page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Visão geral em tempo real do site público.</p>
        </div>
        <div className="ap-clock">{now.toLocaleString("pt-BR")}</div>
      </div>
      <div className="ap-cards">
        <div className="ap-card">
          <div className="ap-card-head"><span>TOTAL PAGAMENTOS GERADOS</span><div className="ap-ic ap-ic-orange">▲</div></div>
          <div className="ap-card-val">{brl(data.generated_total)}</div>
          <div className="ap-card-sub up">+{brl(data.generated_today)} gerados hoje</div>
        </div>
        <div className="ap-card">
          <div className="ap-card-head"><span>TOTAL PIX COPIADOS</span><div className="ap-ic ap-ic-purple">⌘</div></div>
          <div className="ap-card-val">{brl(data.copied_total)}</div>
          <div className="ap-card-sub up">+{brl(data.copied_today)} copiados hoje</div>
        </div>
        <div className="ap-card">
          <div className="ap-card-head"><span>CLICKS PÁGINA HOME</span><div className="ap-ic ap-ic-cyan">✦</div></div>
          <div className="ap-card-val">{data.clicks_home_total}</div>
          <div className="ap-card-sub up">+{data.clicks_home_today} clicks hoje</div>
        </div>
      </div>
      <div className="ap-twocol">
        <div className="ap-card ap-chart">
          <h3>Pagamentos nos últimos 7 dias</h3>
          <p className="ap-mono">↗ Total: {brl(data.daily.reduce((a, b) => a + b.total, 0))}</p>
          <div className="ap-bars">
            {data.daily.map((d, i) => {
              const h = Math.max(3, (d.total / maxDay) * 150);
              return (
                <div key={i} className="ap-bar-wrap">
                  <div className="ap-bar" style={{ height: `${h}px` }} title={brl(d.total)} />
                  <div className="ap-bar-lbl">{days[new Date(d.date).getDay()]}</div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="ap-card">
          <h3>Vendas recentes</h3>
          <p>Últimas vendas de ingressos no site.</p>
          <div className="ap-recent">
            {data.recent_invoices.length === 0 && <div className="ap-empty">Nenhuma venda ainda.</div>}
            {data.recent_invoices.map(inv => (
              <div key={inv.id} className="ap-recent-row">
                <div>
                  <b>{inv.buyer_name || inv.document || "Visitante"}</b>
                  <span>{inv.items_summary || "—"} · {inv.city || "—"}</span>
                </div>
                <div className="ap-recent-val">{brl(inv.amount)}</div>
                <div className={`ap-status ap-s-${inv.status}`}>{inv.status}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Invoices({ token }) {
  const [rows, setRows] = useState([]); const [status, setStatus] = useState("all"); const [q, setQ] = useState("");
  const [seeding, setSeeding] = useState(false);
  const load = useCallback(async () => {
    const params = new URLSearchParams(); if (status !== "all") params.set("status", status); if (q) params.set("q", q);
    const r = await apiFetch(`/admin/invoices?${params}`, token); setRows(r.items || []);
  }, [token, status, q]);
  useEffect(() => { load(); const i = setInterval(load, 4000); return () => clearInterval(i); }, [load]);

  const seed = async (count) => {
    setSeeding(true);
    try {
      await apiFetch(`/admin/seed-sales?count=${count}`, token, { method: "POST" });
      await load();
    } finally { setSeeding(false); }
  };
  const clearDemo = async () => {
    setSeeding(true);
    try {
      await apiFetch(`/admin/clear-demo-sales`, token, { method: "POST" });
      await load();
    } finally { setSeeding(false); }
  };

  const totalValue = rows.reduce((s, r) => s + (r.amount || 0), 0);

  return (
    <div className="ap-content">
      <div className="ap-page-head">
        <div>
          <h1>Vendas de Ingressos</h1>
          <p>{rows.length} venda{rows.length === 1 ? "" : "s"} · {brl(totalValue)} no total.</p>
        </div>
        <div className="ap-head-actions">
          <button type="button" className="ap-btn ap-btn-ghost" onClick={clearDemo} disabled={seeding} data-testid="ap-clear-demo">
            Limpar demo
          </button>
          <button type="button" className="ap-btn ap-btn-primary" onClick={() => seed(20)} disabled={seeding} data-testid="ap-seed-20">
            {seeding ? "Simulando..." : "+ Simular 20 vendas"}
          </button>
        </div>
      </div>
      <div className="ap-filters">
        <div className="ap-search">
          <span>⌕</span>
          <input placeholder="Buscar por nome, ingresso ou documento..." value={q} onChange={e => setQ(e.target.value)} data-testid="ap-search" />
        </div>
        <select value={status} onChange={e => setStatus(e.target.value)} data-testid="ap-status-filter">
          <option value="all">Todos os status</option>
          <option value="aguardando">Aguardando</option>
          <option value="gerado">Gerado</option>
          <option value="copiado">Copiado</option>
        </select>
      </div>
      {rows.length === 0 ? (
        <div className="ap-empty-row">
          Nenhuma venda ainda. Elas aparecerão aqui quando alguém gerar um PIX no site. Use <b>Simular 20 vendas</b> para visualizar.
        </div>
      ) : (
        <div className="ap-sales-grid" data-testid="ap-sales-grid">
          {rows.map(r => {
            const who = r.buyer_name || r.document || "Visitante";
            const initials = who.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "V";
            return (
              <div className="ap-sale-card" key={r.id}>
                <div className="ap-sale-head">
                  <div className="ap-sale-avatar" aria-hidden="true">{initials}</div>
                  <div className="ap-sale-who">
                    <div className="ap-sale-name">{who}</div>
                    <div className="ap-sale-sub">{r.city || "—"} · {r.device || "—"}</div>
                  </div>
                  <span className={`ap-status ap-s-${r.status}`}>{r.status}</span>
                </div>
                <div className="ap-sale-ticket">
                  <span className="ap-sale-tag">🎟</span>
                  <span className="ap-sale-ticket-text">{r.items_summary || "Ingresso"}</span>
                </div>
                <div className="ap-sale-foot">
                  <div className="ap-sale-amount">{brl(r.amount)}</div>
                  <div className="ap-sale-date">{timeAgo(r.ts)}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Activity({ token }) {
  const [rows, setRows] = useState([]);
  const load = useCallback(async () => { const r = await apiFetch("/admin/activity?limit=100", token); setRows(r.items || []); }, [token]);
  useEffect(() => { load(); const i = setInterval(load, 2000); return () => clearInterval(i); }, [load]);
  const typeMeta = {
    page_view: { ic: "👁", lbl: "Novo acesso", tone: "blue" },
    pix_generated: { ic: "💸", lbl: "PIX gerado", tone: "orange" },
    pix_copied: { ic: "⧉", lbl: "PIX copiado", tone: "purple" },
    order_confirmed: { ic: "✓", lbl: "Pedido confirmado", tone: "green" },
  };
  return (
    <div className="ap-content">
      <div className="ap-page-head">
        <div>
          <h1>Atividade em Tempo Real</h1>
          <p>Fluxo ao vivo de acessos, PIX gerados e copiados — atualiza a cada 2s.</p>
        </div>
      </div>
      <div className="ap-card">
        <div className="ap-rt-head">
          <div><h3>Atividade em tempo real</h3><p>Todos os eventos registrados no site público.</p></div>
          <div className="ap-live small"><span /> AO VIVO</div>
        </div>
        <div className="ap-rt">
          {rows.length === 0 && <div className="ap-empty">Aguardando eventos...</div>}
          {rows.map(r => {
            const m = typeMeta[r.type] || { ic: "•", lbl: r.type, tone: "blue" };
            return (
              <div key={r.id} className="ap-rt-row">
                <div className={`ap-rt-ic tone-${m.tone}`}>{m.ic}</div>
                <div className="ap-rt-body">
                  <b>{m.lbl} {r.page ? `· Página ${r.page}` : ""}{r.amount ? ` · ${brl(r.amount)}` : ""}</b>
                  <span>▭ {r.city || "—"} · {r.device || "—"}</span>
                </div>
                <div className="ap-rt-time">{timeAgo(r.ts)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Settings({ token }) {
  const [s, setS] = useState(null); const [msg, setMsg] = useState("");
  useEffect(() => { (async () => setS(await apiFetch("/admin/settings", token)))(); }, [token]);
  if (!s) return <div className="ap-content">Carregando...</div>;
  const save = async () => {
    await apiFetch("/admin/settings", token, { method: "POST", body: JSON.stringify(s) });
    setMsg("Salvo com sucesso!"); setTimeout(() => setMsg(""), 2000);
  };
  const test = async () => { await apiFetch("/admin/telegram/test", token, { method: "POST" }); setMsg("Teste enviado"); setTimeout(() => setMsg(""), 2000); };
  const set = (k, v) => setS(prev => ({ ...prev, [k]: v }));
  return (
    <div className="ap-content">
      <div className="ap-page-head">
        <div>
          <h1>Configurações</h1>
          <p>Chave PIX e notificações do Telegram.</p>
        </div>
      </div>
      {msg && <div className="ap-alert ap-alert-ok">{msg}</div>}

      <div className="ap-card">
        <h3>⌯ Chave PIX</h3>
        <p>Usada para gerar o PIX copia-e-cola e o QR Code no site público.</p>
        <div className="ap-formgrid">
          <label>TIPO DE CHAVE
            <select value={s.pix_type || "aleatoria"} onChange={e => set("pix_type", e.target.value)} data-testid="ap-pix-type">
              <option value="aleatoria">Chave Aleatória</option>
              <option value="cpf">CPF</option>
              <option value="cnpj">CNPJ</option>
              <option value="email">E-mail</option>
              <option value="telefone">Telefone</option>
            </select>
          </label>
          <label>CHAVE PIX
            <input value={s.pix_key || ""} onChange={e => set("pix_key", e.target.value)} data-testid="ap-pix-key" />
          </label>
          <label>NOME DO BENEFICIÁRIO
            <input value={s.beneficiary_name || ""} onChange={e => set("beneficiary_name", e.target.value)} data-testid="ap-pix-name" />
          </label>
          <label>CIDADE DO BENEFICIÁRIO
            <input value={s.beneficiary_city || ""} onChange={e => set("beneficiary_city", e.target.value)} data-testid="ap-pix-city" />
          </label>
        </div>
        <button type="button" className="ap-btn-primary" onClick={save} data-testid="ap-save-pix">💾 Salvar chave PIX</button>
      </div>

      <div className="ap-card">
        <h3>✈ Notificações do Bot Telegram</h3>
        <p>Receba alertas no grupo a cada evento real do site público.</p>
        <div className="ap-formgrid">
          <label>TOKEN DO BOT
            <input value={s.telegram_bot_token || ""} onChange={e => set("telegram_bot_token", e.target.value)} data-testid="ap-tg-token" />
            <small>Obtido com o @BotFather no Telegram.</small>
          </label>
          <label>CHAT ID DO GRUPO
            <input value={s.telegram_chat_id || ""} onChange={e => set("telegram_chat_id", e.target.value)} data-testid="ap-tg-chat" />
            <small>Ex.: -100123456789</small>
          </label>
        </div>
        <div className="ap-toggles">
          {[
            ["telegram_enabled", "Notificações ativas", "Liga ou desliga todos os envios ao Telegram."],
            ["telegram_on_pix_generated", "Notificar PIX gerado", "Avisa quando um novo PIX é gerado."],
            ["telegram_on_pix_copied", "Notificar PIX copiado", "Avisa quando o cliente copia o código."],
            ["telegram_on_new_access", "Notificar novo acesso", "Avisa a cada acesso ao site público."],
          ].map(([k, lbl, desc]) => (
            <label key={k} className="ap-toggle">
              <div><b>⌁ {lbl}</b><span>{desc}</span></div>
              <input type="checkbox" checked={!!s[k]} onChange={e => set(k, e.target.checked)} data-testid={`ap-tg-${k}`} />
            </label>
          ))}
        </div>
        <div className="ap-row-actions">
          <button type="button" className="ap-btn-outline" onClick={test} data-testid="ap-tg-test">✈ Disparar teste</button>
          <button type="button" className="ap-btn-primary" onClick={save} data-testid="ap-save-tg">💾 Salvar Telegram</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminPanelPage() {
  const nav = useNavigate();
  const { token, login, logout } = useAuth();
  const [tab, setTab] = useState("dashboard");
  const [theme, setTheme] = useState(() => localStorage.getItem("ap_theme") || "dark");
  useEffect(() => { document.body.classList.toggle("ap-light", theme === "light"); localStorage.setItem("ap_theme", theme); return () => document.body.classList.remove("ap-light"); }, [theme]);

  if (!token) return <LoginForm onSuccess={login} />;
  const doLogout = async () => { await logout(); nav("/donaspainel"); };
  return (
    <div className={`ap-shell ${theme === "light" ? "light" : ""}`} data-testid="ap-shell">
      <Topbar tab={tab} setTab={setTab} onLogout={doLogout} onToggleTheme={() => setTheme(t => t === "dark" ? "light" : "dark")} theme={theme} />
      {tab === "dashboard" && <Dashboard token={token} />}
      {tab === "invoices" && <Invoices token={token} />}
      {tab === "activity" && <Activity token={token} />}
      {tab === "settings" && <Settings token={token} />}
    </div>
  );
}
