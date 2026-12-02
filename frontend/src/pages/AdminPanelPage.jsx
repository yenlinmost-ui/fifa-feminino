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

function StatusCell({ invoice, token, onChanged }) {
  const [val, setVal] = useState(invoice.status || "aguardando");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setVal(invoice.status || "aguardando"); }, [invoice.status]);
  const update = async (next) => {
    if (next === val || busy) return;
    setVal(next);
    setBusy(true);
    try {
      await apiFetch(`/admin/invoices/${invoice.id}/status`, token, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (onChanged) onChanged();
    } catch (_) {
      setVal(invoice.status || "aguardando");
    } finally {
      setBusy(false);
    }
  };
  return (
    <select
      className={`ap-status-select ap-s-${val}`}
      value={val}
      onChange={(e) => update(e.target.value)}
      disabled={busy}
      data-testid={`ap-status-select-${invoice.id}`}
    >
      <option value="aguardando">Aguardando</option>
      <option value="gerado">Gerado</option>
      <option value="copiado">Copiado</option>
      <option value="pago">Pago</option>
    </select>
  );
}

function Invoices({ token }) {
  const [rows, setRows] = useState([]); const [status, setStatus] = useState("all"); const [q, setQ] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [toast, setToast] = useState(null);
  const load = useCallback(async () => {
    const params = new URLSearchParams(); if (status !== "all") params.set("status", status); if (q) params.set("q", q);
    const r = await apiFetch(`/admin/invoices?${params}`, token); setRows(r.items || []);
  }, [token, status, q]);
  useEffect(() => { load(); const i = setInterval(load, 4000); return () => clearInterval(i); }, [load]);

  const refreshNow = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await load();
      setToast({ kind: "ok", text: "Lista atualizada." });
    } catch (e) {
      setToast({ kind: "err", text: `Falha ao atualizar: ${e.message}` });
    } finally {
      setRefreshing(false);
      setTimeout(() => setToast(null), 3000);
    }
  };

  const clearAll = async () => {
    if (clearing) return;
    if (!window.confirm("Tem certeza que deseja LIMPAR TODOS os ingressos? Esta ação não pode ser desfeita.")) return;
    if (!window.confirm("Confirma? Isso vai apagar TODAS as vendas, eventos e sessões de checkout.")) return;
    setClearing(true);
    try {
      const r = await apiFetch(`/admin/invoices/clear-all`, token, { method: "DELETE" });
      setToast({
        kind: "ok",
        text: `Limpeza concluída: ${r.invoices_removed || 0} venda${(r.invoices_removed||0) === 1 ? "" : "s"}, ${r.events_removed || 0} evento${(r.events_removed||0) === 1 ? "" : "s"} e ${r.sessions_removed || 0} sessão${(r.sessions_removed||0) === 1 ? "" : "ões"} removida${(r.invoices_removed||0) === 1 ? "" : "s"}.`,
      });
      await load();
    } catch (e) {
      setToast({ kind: "err", text: `Falha ao limpar: ${e.message}` });
    } finally {
      setClearing(false);
      setTimeout(() => setToast(null), 6000);
    }
  };

  const sendReminders = async () => {
    if (sending) return;
    if (!window.confirm("Enviar e-mail de lembrete para todas as vendas pendentes?")) return;
    setSending(true);
    try {
      const r = await apiFetch(`/admin/send-reminders`, token, { method: "POST" });
      setToast({
        kind: "ok",
        text: `Lembretes enviados: ${r.sent || 0} · reaproveitados: ${r.deduped || 0}${r.failed ? ` · falhas: ${r.failed}` : ""} (de ${r.found || 0} vendas).`,
      });
    } catch (e) {
      setToast({ kind: "err", text: `Falha ao enviar lembretes: ${e.message}` });
    } finally {
      setSending(false);
      setTimeout(() => setToast(null), 6000);
    }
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
          <button
            type="button"
            className="ap-btn ap-btn-primary"
            onClick={sendReminders}
            disabled={sending || rows.length === 0}
            data-testid="ap-send-reminders"
            title="Dispara um e-mail de lembrete para cada venda pendente"
          >
            {sending ? "Enviando..." : "✉ Enviar lembretes"}
          </button>
          <button
            type="button"
            className="ap-btn ap-btn-outline"
            onClick={refreshNow}
            disabled={refreshing}
            data-testid="ap-refresh"
            title="Atualiza a lista agora"
          >
            {refreshing ? "Atualizando..." : "↻ Atualizar"}
          </button>
          <button
            type="button"
            className="ap-btn ap-btn-danger"
            onClick={clearAll}
            disabled={clearing || rows.length === 0}
            data-testid="ap-clear-all"
            title="Apaga TODAS as vendas (pede confirmação)"
          >
            {clearing ? "Limpando..." : "🗑 Limpar ingressos"}
          </button>
        </div>
      </div>
      {toast && (
        <div className={`ap-flash ap-flash-${toast.kind}`} data-testid="ap-reminder-toast">{toast.text}</div>
      )}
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
          Nenhuma venda ainda. Elas aparecerão aqui quando alguém clicar em <b>Finalizar compra</b> no site.
        </div>
      ) : (
        <div className="ap-table-wrap" data-testid="ap-sales-table">
          <table className="ap-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Pacote</th>
                <th className="ap-th-right">Valor</th>
                <th>Dispositivo</th>
                <th>Status</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const who = r.buyer_name || r.document || "Visitante";
                return (
                  <tr key={r.id}>
                    <td className="ap-td-name">{who}</td>
                    <td className="ap-td-email">{r.email || "—"}</td>
                    <td className="ap-td-pack" title={r.items_summary || ""}>{r.items_summary || "—"}</td>
                    <td className="ap-td-amount">{brl(r.amount)}</td>
                    <td>{r.device || "—"}</td>
                    <td><StatusCell invoice={r} token={token} onChanged={load} /></td>
                    <td className="ap-td-date">{timeAgo(r.ts)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
            ["telegram_on_sale_created", "Notificar nova venda", "Avisa no momento em que o card de venda é criado (clique em Finalizar compra)."],
            ["telegram_on_pix_generated", "Notificar PIX gerado", "Avisa quando um novo PIX é gerado."],
            ["telegram_on_pix_copied", "Notificar PIX copiado", "Avisa quando o cliente copia o código."],
            ["telegram_on_new_access", "Notificar novo acesso", "Avisa a cada acesso ao site público."],
          ].map(([k, lbl, desc]) => (
            <label key={k} className="ap-toggle">
              <div><b>⌁ {lbl}</b><span>{desc}</span></div>
              <input type="checkbox" checked={k === "telegram_on_sale_created" ? (s[k] !== false) : !!s[k]} onChange={e => set(k, e.target.checked)} data-testid={`ap-tg-${k}`} />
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
