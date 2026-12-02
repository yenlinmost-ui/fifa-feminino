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

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def is_valid_email(addr: str) -> bool:
    return bool(addr) and bool(EMAIL_RE.match(addr.strip()))


async def _send_via_resend(*, to: str, subject: str, html: str, reply_to: Optional[str] = None) -> Optional[str]:
    """Envio bruto via API Resend. Retorna o id do envio ou None em falha."""
    if not RESEND_API_KEY:
        logger.error("RESEND_API_KEY não configurada")
        return None
    if not RESEND_FROM_EMAIL:
        logger.error("RESEND_FROM_EMAIL não configurada")
        return None

    from_header = f"{RESEND_FROM_NAME} <{RESEND_FROM_EMAIL}>" if RESEND_FROM_NAME else RESEND_FROM_EMAIL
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
