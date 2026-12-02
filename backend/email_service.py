"""
E-mail service via Resend API (BYOK).

Templates e disparo transacional para o site Copa do Mundo Feminina FIFA 2027.
Templates ficam server-side; o caller passa só dados estruturados (nome, e-mail),
nunca HTML. Isso evita abuso ("open relay") do nosso domínio.
"""
import os
import re
import logging
from html import escape
from typing import Optional
import httpx

logger = logging.getLogger(__name__)

RESEND_API_URL = "https://api.resend.com/emails"
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
RESEND_FROM_EMAIL = os.environ.get("RESEND_FROM_EMAIL", "")
RESEND_FROM_NAME = os.environ.get("RESEND_FROM_NAME", "Copa do Mundo Feminina FIFA 2027")
RESEND_REPLY_TO = os.environ.get("RESEND_REPLY_TO", "")
RESEND_FROM_ORDER = os.environ.get("RESEND_FROM_ORDER", RESEND_FROM_EMAIL)
RESEND_FROM_ORDER_NAME = os.environ.get("RESEND_FROM_ORDER_NAME", RESEND_FROM_NAME)
PUBLIC_APP_URL = os.environ.get("PUBLIC_APP_URL", "").rstrip("/")

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def is_valid_email(addr: str) -> bool:
    return bool(addr) and bool(EMAIL_RE.match(addr.strip()))


async def _send_via_resend(*, to: str, subject: str, html: str, reply_to: Optional[str] = None, from_email: Optional[str] = None, from_name: Optional[str] = None) -> Optional[str]:
    """Envio bruto via API Resend. Retorna o id do envio ou None em falha."""
    if not RESEND_API_KEY:
        logger.error("RESEND_API_KEY não configurada")
        return None
    sender_email = from_email or RESEND_FROM_EMAIL
    sender_name = from_name or RESEND_FROM_NAME
    if not sender_email:
        logger.error("Remetente não configurado")
        return None

    from_header = f"{sender_name} <{sender_email}>" if sender_name else sender_email
    payload = {
        "from": from_header,
        "to": [to],
        "subject": subject,
        "html": html,
    }
    reply = reply_to or RESEND_REPLY_TO
    if reply:
        payload["reply_to"] = reply

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                RESEND_API_URL,
                headers={
                    "Authorization": f"Bearer {RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
        if resp.status_code >= 400:
            logger.error("Resend send failed %s: %s", resp.status_code, resp.text[:500])
            return None
        data = resp.json()
        return data.get("id")
    except Exception as exc:
        logger.exception("Resend send exception: %s", exc)
        return None


# =====================================================================
# Template #1 — Cadastro realizado (passo 2 concluído)
# =====================================================================
def _welcome_html(firstname: str) -> str:
    """HTML do e-mail de boas-vindas. Template fixo, só injeta o primeiro nome."""
    name = escape((firstname or "").strip() or "torcedor(a)")
    # Palette FIFA WWC 2027: rosa #ff4b8d / laranja #ff6b00 / escuro #0b0b23
    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Bem-vindo(a) à Copa do Mundo Feminina FIFA 2027</title>
</head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#0b0b23;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f5f7;padding:28px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:94%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.08);">

          <!-- Cabeçalho com gradiente -->
          <tr>
            <td style="background:linear-gradient(135deg,#ff4b8d 0%,#a21caf 55%,#ff6b00 100%);padding:40px 32px;text-align:center;color:#ffffff;">
              <div style="font-size:12px;letter-spacing:0.22em;font-weight:700;opacity:0.9;">FIFA WOMEN'S WORLD CUP · BRAZIL 2027™</div>
              <h1 style="margin:14px 0 6px;font-size:28px;line-height:1.2;font-weight:900;letter-spacing:-0.01em;">Cadastro realizado! 🎉</h1>
              <div style="font-size:14px;opacity:0.95;">Seu FIFA ID está pronto.</div>
            </td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="padding:36px 36px 8px;">
              <p style="font-size:17px;margin:0 0 14px;">Olá, <strong>{name}</strong>!</p>
              <p style="font-size:15px;line-height:1.55;margin:0 0 18px;color:#334155;">
                Seja muito bem-vinda(o) à família da Copa do Mundo Feminina da FIFA Brasil 2027™. Seu cadastro foi concluído com sucesso e agora você tem acesso a tudo que o maior torneio de futebol feminino do planeta vai oferecer.
              </p>

              <!-- Caixa de destaque -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fff1f6;border-left:4px solid #ff4b8d;border-radius:8px;margin:18px 0 22px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#a21caf;font-weight:700;margin-bottom:6px;">O que já está liberado</div>
                    <ul style="margin:6px 0 0;padding-left:20px;color:#334155;font-size:14px;line-height:1.7;">
                      <li>Compra de pacotes de ingressos (Passaporte Flex, Seleção Brasileira e Arenas).</li>
                      <li>Acesso ao checkout rápido com pagamento via PIX.</li>
                      <li>Notícias oficiais, calendário dos jogos e novidades do torneio.</li>
                    </ul>
                  </td>
                </tr>
              </table>

              <!-- CTA -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 10px;">
                <tr>
                  <td style="background:linear-gradient(135deg,#ff6b00,#ff4b8d);border-radius:999px;">
                    <a href="https://brazil2027tickets.online/ingressos"
                       style="display:inline-block;padding:14px 28px;color:#ffffff;text-decoration:none;font-weight:800;letter-spacing:0.03em;font-size:14px;">
                      Comprar pacotes de ingressos
                    </a>
                  </td>
                </tr>
              </table>

              <p style="font-size:13px;color:#64748b;margin:16px 0 0;line-height:1.55;">
                Fique de olho no seu e-mail: em breve chegam as próximas comunicações com detalhes dos ingressos e lembretes dos jogos.
              </p>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="padding:24px 36px 32px;border-top:1px solid #eef0f3;color:#64748b;font-size:12px;line-height:1.6;">
              <p style="margin:0 0 4px;font-weight:700;color:#0b0b23;">Copa do Mundo Feminina FIFA 2027™</p>
              <p style="margin:0;">
                Este e-mail foi enviado para você porque seu cadastro foi concluído em
                <span style="color:#334155;">brazil2027tickets.online</span>.
                Nunca pediremos sua senha, código de verificação ou dados do cartão por e-mail.
              </p>
            </td>
          </tr>

        </table>
        <div style="color:#94a3b8;font-size:11px;margin-top:14px;">© 2027 · Todos os direitos reservados</div>
      </td>
    </tr>
  </table>
</body>
</html>"""


async def send_welcome_email(*, to: str, firstname: str) -> Optional[str]:
    """Envia o e-mail de boas-vindas (pós cadastro passo 2)."""
    if not is_valid_email(to):
        return None
    subject = f"🎉 Bem-vindo(a), {(firstname or '').strip() or 'torcedor(a)'}! Seu FIFA ID está pronto"
    html = _welcome_html(firstname or "")
    return await _send_via_resend(to=to, subject=subject, html=html)


# =====================================================================
# Template #2 — Pedido iniciado (compra realizada, aguarda pagamento)
# =====================================================================
def _format_brl(value) -> str:
    try:
        v = float(value or 0)
    except Exception:
        v = 0.0
    s = f"{v:,.2f}"
    # pt-BR: 1,234.56 -> 1.234,56
    return "R$ " + s.replace(",", "X").replace(".", ",").replace("X", ".")


def _order_items_html(items: list) -> str:
    """Renderiza cada item do pedido como uma caixa amigável."""
    if not items:
        return "<tr><td style='padding:14px;color:#64748b;'>Nenhum item</td></tr>"

    rows = []
    for it in items:
        it = it or {}
        kind = (it.get("type") or "").lower()
        if kind == "flex":
            title = "Passaporte Flex"
        elif kind == "brazil":
            title = "Passaporte Seleção Brasileira"
        elif kind == "arena":
            title = "Passaporte Arena"
        else:
            title = "Pacote"

        city = escape((it.get("city") or "").strip())
        venue = escape((it.get("venue") or "").strip())
        header_sub_parts = [p for p in [city, venue] if p]
        header_sub = " · ".join(header_sub_parts)

        category = (it.get("category") or {})
        cat_name = escape((category.get("name") or "").strip())
        cat_bar = category.get("barColor") or "#ff6b00"
        price_full = float(category.get("priceFull") or 0)
        price_half = float(category.get("priceHalf") or 0)
        qty_full = int(it.get("qtyFull") or 0)
        qty_half = int(it.get("qtyHalf") or 0)

        sub_total = price_full * qty_full + price_half * qty_half

        games = it.get("games") or []
        games_html = ""
        if games:
            lines = []
            for g in games[:12]:
                teams = escape((g.get("teams") or "").strip())
                short = escape((g.get("shortDate") or g.get("dateText") or "").strip())
                g_venue = escape((g.get("venue") or "").strip())
                sub_parts = [p for p in [short, g_venue] if p]
                sub_line = " · ".join(sub_parts)
                lines.append(
                    f"<tr><td style='padding:4px 0;font-size:13px;color:#334155;'>"
                    f"<b>⚽ {teams}</b><br/><span style='color:#64748b;font-size:12px;'>{sub_line}</span>"
                    f"</td></tr>"
                )
            games_html = (
                "<table role='presentation' width='100%' cellpadding='0' cellspacing='0' border='0' "
                "style='margin:8px 0 6px;'>" + "".join(lines) + "</table>"
            )

        qty_text_parts = []
        if qty_full > 0:
            qty_text_parts.append(f"{qty_full} inteira{'s' if qty_full != 1 else ''}")
        if qty_half > 0:
            qty_text_parts.append(f"{qty_half} meia{'s' if qty_half != 1 else ''}")
        qty_text = " · ".join(qty_text_parts) if qty_text_parts else ""

        rows.append(
            f"""
            <tr><td style='padding:0 0 14px;'>
              <table role='presentation' width='100%' cellpadding='0' cellspacing='0' border='0' style='background:#ffffff;border:1px solid #eef0f3;border-left:4px solid {escape(cat_bar)};border-radius:10px;'>
                <tr><td style='padding:16px 18px;'>
                  <div style='font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#a21caf;font-weight:800;'>{title}</div>
                  {f"<div style='font-size:14px;font-weight:700;color:#0b0b23;margin-top:2px;'>{header_sub}</div>" if header_sub else ""}
                  {games_html}
                  <table role='presentation' width='100%' cellpadding='0' cellspacing='0' border='0' style='margin-top:8px;'>
                    <tr>
                      <td style='font-size:13px;color:#334155;'>
                        {f"<b>{cat_name}</b>" if cat_name else ""}
                        {f"<br/><span style='color:#64748b;'>{escape(qty_text)}</span>" if qty_text else ""}
                      </td>
                      <td align='right' style='font-size:15px;font-weight:800;color:#0b0b23;white-space:nowrap;'>{_format_brl(sub_total)}</td>
                    </tr>
                  </table>
                </td></tr>
              </table>
            </td></tr>
            """
        )
    return "".join(rows)


def _order_html(firstname: str, order_number: str, items: list, total: float, pay_link: str) -> str:
    name = escape((firstname or "").strip() or "torcedor(a)")
    order_num = escape(order_number or "")
    items_html = _order_items_html(items or [])
    total_fmt = _format_brl(total)
    safe_link = pay_link if pay_link.startswith("https://") else "https://brazil2027tickets.online/checkout"

    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Compra realizada · pedido {order_num}</title>
</head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#0b0b23;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f5f7;padding:28px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px;max-width:94%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.08);">

          <!-- Cabeçalho -->
          <tr>
            <td style="background:linear-gradient(135deg,#ff4b8d 0%,#a21caf 55%,#ff6b00 100%);padding:40px 32px;text-align:center;color:#ffffff;">
              <div style="font-size:12px;letter-spacing:0.22em;font-weight:700;opacity:0.9;">FIFA WOMEN'S WORLD CUP · BRAZIL 2027™</div>
              <h1 style="margin:14px 0 6px;font-size:28px;line-height:1.2;font-weight:900;letter-spacing:-0.01em;">Compra realizada! 🎫</h1>
              <div style="font-size:14px;opacity:0.95;">Falta só pagar para garantir seus ingressos.</div>
            </td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="padding:32px 32px 8px;">
              <p style="font-size:17px;margin:0 0 8px;">Olá, <strong>{name}</strong>!</p>
              <p style="font-size:14px;line-height:1.55;margin:0 0 18px;color:#334155;">
                Recebemos o seu pedido. Para confirmar e garantir seus ingressos da Copa do Mundo Feminina da FIFA Brasil 2027™, é só concluir o pagamento via PIX clicando no botão abaixo.
              </p>

              <!-- Número do pedido -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0b0b23;border-radius:10px;margin:0 0 20px;">
                <tr>
                  <td style="padding:14px 18px;color:#ffffff;">
                    <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#ff6b00;font-weight:800;">Número do pedido</div>
                    <div style="font-size:20px;font-weight:900;margin-top:2px;">{order_num}</div>
                  </td>
                </tr>
              </table>

              <!-- Itens -->
              <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#64748b;font-weight:800;margin:4px 0 10px;">Seu pedido</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                {items_html}
              </table>

              <!-- Total -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px;">
                <tr>
                  <td style="padding:14px 0;border-top:1px dashed #cbd5e1;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="font-size:14px;color:#334155;font-weight:700;">Total a pagar</td>
                        <td align="right" style="font-size:22px;font-weight:900;color:#0b0b23;">{total_fmt}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- CTA Pagar -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;">
                <tr>
                  <td align="center">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="background:linear-gradient(135deg,#ff6b00,#ff4b8d);border-radius:999px;">
                          <a href="{safe_link}"
                             style="display:inline-block;padding:16px 42px;color:#ffffff;text-decoration:none;font-weight:900;letter-spacing:0.06em;font-size:15px;">
                            PAGAR AGORA
                          </a>
                        </td>
                      </tr>
                    </table>
                    <div style="font-size:12px;color:#64748b;margin-top:10px;">
                      Pagamento 100% via PIX · processado em poucos segundos
                    </div>
                  </td>
                </tr>
              </table>

              <p style="font-size:13px;color:#64748b;margin:18px 0 0;line-height:1.55;">
                Seu pedido fica reservado por um curto período até a confirmação do pagamento. Se o botão acima não abrir, copie este endereço no navegador:<br/>
                <span style="color:#334155;word-break:break-all;">{escape(safe_link)}</span>
              </p>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="padding:24px 32px 32px;border-top:1px solid #eef0f3;color:#64748b;font-size:12px;line-height:1.6;">
              <p style="margin:0 0 4px;font-weight:700;color:#0b0b23;">Copa do Mundo Feminina FIFA 2027™</p>
              <p style="margin:0;">
                Você recebeu este e-mail porque iniciou uma compra em
                <span style="color:#334155;">brazil2027tickets.online</span>.
                Nunca pediremos sua senha, código de verificação ou dados de cartão por e-mail.
              </p>
            </td>
          </tr>

        </table>
        <div style="color:#94a3b8;font-size:11px;margin-top:14px;">© 2027 · Todos os direitos reservados</div>
      </td>
    </tr>
  </table>
</body>
</html>"""


async def send_order_email(*, to: str, firstname: str, order_number: str, items: list, total: float, pay_link: str) -> Optional[str]:
    """Envia e-mail de 'compra realizada', com botão Pagar que volta para a sessão."""
    if not is_valid_email(to):
        return None
    name = (firstname or "").strip() or "torcedor(a)"
    subject = f"🎫 Compra realizada — pedido {order_number} · pague para garantir seus ingressos"
    html = _order_html(name, order_number, items or [], total, pay_link)
    return await _send_via_resend(
        to=to,
        subject=subject,
        html=html,
        from_email=RESEND_FROM_ORDER,
        from_name=RESEND_FROM_ORDER_NAME,
    )


# =====================================================================
# Template #3 — Lembrete (compra pendente de pagamento)
# =====================================================================
RESEND_FROM_REMINDER = os.environ.get("RESEND_FROM_REMINDER", RESEND_FROM_ORDER or RESEND_FROM_EMAIL)
RESEND_FROM_REMINDER_NAME = os.environ.get("RESEND_FROM_REMINDER_NAME", "Copa do Mundo Feminina FIFA 2027 · Lembretes")


def _reminder_html(firstname: str, order_number: str, items: list, total: float, pay_link: str) -> str:
    name = escape((firstname or "").strip() or "torcedor(a)")
    order_num = escape(order_number or "")
    items_html = _order_items_html(items or [])
    total_fmt = _format_brl(total)
    safe_link = pay_link if pay_link.startswith("https://") else "https://brazil2027tickets.online/checkout"

    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Lembrete · pagamento pendente · pedido {order_num}</title>
</head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#0b0b23;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f5f7;padding:28px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px;max-width:94%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.08);">

          <!-- Cabeçalho -->
          <tr>
            <td style="background:linear-gradient(135deg,#ff6b00 0%,#a21caf 55%,#ff4b8d 100%);padding:40px 32px;text-align:center;color:#ffffff;">
              <div style="font-size:12px;letter-spacing:0.22em;font-weight:700;opacity:0.9;">FIFA WOMEN'S WORLD CUP · BRAZIL 2027™</div>
              <h1 style="margin:14px 0 6px;font-size:28px;line-height:1.2;font-weight:900;letter-spacing:-0.01em;">Seu pagamento está pendente ⏳</h1>
              <div style="font-size:14px;opacity:0.95;">Garanta seus ingressos antes que esgote.</div>
            </td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="padding:32px 32px 8px;">
              <p style="font-size:17px;margin:0 0 8px;">Olá, <strong>{name}</strong>!</p>
              <p style="font-size:14px;line-height:1.55;margin:0 0 18px;color:#334155;">
                Notamos que você iniciou uma compra na Copa do Mundo Feminina da FIFA Brasil 2027™, mas o pagamento ainda não foi confirmado. Os pacotes do torneio esgotam rápido — para não perder seus ingressos, finalize o pagamento via PIX em alguns segundos.
              </p>

              <!-- Número do pedido -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fff7ed;border-left:4px solid #ff6b00;border-radius:10px;margin:0 0 20px;">
                <tr>
                  <td style="padding:14px 18px;">
                    <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#c2410c;font-weight:800;">Pedido aguardando pagamento</div>
                    <div style="font-size:20px;font-weight:900;margin-top:2px;color:#0b0b23;">{order_num}</div>
                  </td>
                </tr>
              </table>

              <!-- Itens -->
              <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#64748b;font-weight:800;margin:4px 0 10px;">Resumo do pedido</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                {items_html}
              </table>

              <!-- Total -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px;">
                <tr>
                  <td style="padding:14px 0;border-top:1px dashed #cbd5e1;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="font-size:14px;color:#334155;font-weight:700;">Total pendente</td>
                        <td align="right" style="font-size:22px;font-weight:900;color:#0b0b23;">{total_fmt}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- CTA Pagar -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;">
                <tr>
                  <td align="center">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="background:linear-gradient(135deg,#ff6b00,#ff4b8d);border-radius:999px;">
                          <a href="{safe_link}"
                             style="display:inline-block;padding:16px 42px;color:#ffffff;text-decoration:none;font-weight:900;letter-spacing:0.06em;font-size:15px;">
                            PAGAR AGORA
                          </a>
                        </td>
                      </tr>
                    </table>
                    <div style="font-size:12px;color:#64748b;margin-top:10px;">
                      Pagamento 100% via PIX · confirmação instantânea
                    </div>
                  </td>
                </tr>
              </table>

              <p style="font-size:13px;color:#64748b;margin:18px 0 0;line-height:1.55;">
                Se o botão acima não abrir, copie este endereço no navegador:<br/>
                <span style="color:#334155;word-break:break-all;">{escape(safe_link)}</span>
              </p>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="padding:24px 32px 32px;border-top:1px solid #eef0f3;color:#64748b;font-size:12px;line-height:1.6;">
              <p style="margin:0 0 4px;font-weight:700;color:#0b0b23;">Copa do Mundo Feminina FIFA 2027™</p>
              <p style="margin:0;">
                Você recebeu este lembrete porque há uma compra aguardando pagamento em
                <span style="color:#334155;">brazil2027tickets.online</span>.
                Nunca pediremos sua senha, código de verificação ou dados de cartão por e-mail.
              </p>
            </td>
          </tr>

        </table>
        <div style="color:#94a3b8;font-size:11px;margin-top:14px;">© 2027 · Todos os direitos reservados</div>
      </td>
    </tr>
  </table>
</body>
</html>"""


async def send_reminder_email(*, to: str, firstname: str, order_number: str, items: list, total: float, pay_link: str) -> Optional[str]:
    """Envia e-mail de lembrete (3º), disparado pelo painel admin."""
    if not is_valid_email(to):
        return None
    name = (firstname or "").strip() or "torcedor(a)"
    subject = f"⏳ Lembrete — pedido {order_number} pendente de pagamento"
    html = _reminder_html(name, order_number, items or [], total, pay_link)
    return await _send_via_resend(
        to=to,
        subject=subject,
        html=html,
        from_email=RESEND_FROM_REMINDER,
        from_name=RESEND_FROM_REMINDER_NAME,
    )
