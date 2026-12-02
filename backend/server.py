import re
import asyncio
from contextlib import suppress
from fastapi import FastAPI, APIRouter, Query, HTTPException, Header, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Any, Dict
import uuid
import secrets
import httpx
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'fifa_feminino')]

ADMIN_USER = os.environ.get("ADMIN_USER") or ""
ADMIN_PASS = os.environ.get("ADMIN_PASS") or ""
if not ADMIN_USER or not ADMIN_PASS:
    logging.getLogger(__name__).warning(
        "ADMIN_USER/ADMIN_PASS não configurados no .env — endpoint /admin/login ficará inacessível"
    )

INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("timestamp", DESCENDING)], name="timestamp_desc"),
    ],
    "admin_tokens": [
        IndexModel([("token", ASCENDING)], name="token", unique=True),
        IndexModel([("expires", ASCENDING)], name="expires"),
    ],
    "events": [
        IndexModel([("ts", DESCENDING)], name="ts_desc"),
        IndexModel([("type", ASCENDING)], name="type"),
    ],
    "invoices": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("ts", DESCENDING)], name="ts_desc"),
        IndexModel([("status", ASCENDING)], name="status"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api_router = APIRouter(prefix="/api")
logger = logging.getLogger(__name__)


# ====== Models ======
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusCheckCreate(BaseModel):
    client_name: str


class LoginBody(BaseModel):
    username: str
    password: str


class EventBody(BaseModel):
    type: str   # page_view | pix_generated | pix_copied | order_confirmed
    page: Optional[str] = None
    detail: Optional[str] = None
    amount: Optional[float] = None
    invoice_id: Optional[str] = None
    city: Optional[str] = None
    device: Optional[str] = None


class InvoiceBody(BaseModel):
    document: Optional[str] = None
    buyer_name: Optional[str] = None
    amount: float
    city: Optional[str] = None
    device: Optional[str] = None
    items_summary: Optional[str] = None
    pix_code: Optional[str] = None
    status: Optional[str] = None  # aguardando | gerado | copiado


class InvoiceStatusBody(BaseModel):
    status: str  # pendente | gerado | copiado | pago


class SettingsBody(BaseModel):
    pix_type: Optional[str] = "aleatoria"
    pix_key: Optional[str] = ""
    beneficiary_name: Optional[str] = ""
    beneficiary_city: Optional[str] = ""
    telegram_bot_token: Optional[str] = ""
    telegram_chat_id: Optional[str] = ""
    telegram_enabled: Optional[bool] = False
    telegram_on_sale_created: Optional[bool] = True
    telegram_on_pix_generated: Optional[bool] = True
    telegram_on_pix_copied: Optional[bool] = False
    telegram_on_new_access: Optional[bool] = False


# ====== Auth helpers ======
async def check_admin(authorization: Optional[str] = Header(None)) -> bool:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    token = authorization.split(" ", 1)[1]
    doc = await db.admin_tokens.find_one({"token": token}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=401, detail="Invalid token")
    expires = doc.get("expires")
    if isinstance(expires, str):
        expires = datetime.fromisoformat(expires)
    if expires and expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Expired token")
    return True


async def send_telegram(settings: Dict[str, Any], text: str) -> Optional[int]:
    """Envia mensagem no Telegram. Retorna message_id (int) em sucesso, ou None."""
    if not settings.get("telegram_enabled"):
        return None
    token = settings.get("telegram_bot_token", "")
    chat_id = settings.get("telegram_chat_id", "")
    if not token or not chat_id:
        return None
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=6.0) as c:
            r = await c.post(url, json={"chat_id": chat_id, "text": text, "parse_mode": "HTML", "disable_web_page_preview": True})
        data = r.json() if r.content else {}
        if r.status_code >= 400 or not data.get("ok"):
            logger.warning("Telegram send failed status=%s body=%s", r.status_code, (r.text or "")[:400])
            return None
        res = data.get("result") or {}
        mid = res.get("message_id")
        return int(mid) if mid is not None else None
    except Exception as e:
        logger.warning("Telegram send exception: %s", e)
        return None


async def edit_telegram(settings: Dict[str, Any], message_id: int, text: str) -> bool:
    """Edita uma mensagem existente. Retorna True em sucesso."""
    token = settings.get("telegram_bot_token", "")
    chat_id = settings.get("telegram_chat_id", "")
    if not token or not chat_id or not message_id:
        return False
    url = f"https://api.telegram.org/bot{token}/editMessageText"
    try:
        async with httpx.AsyncClient(timeout=6.0) as c:
            r = await c.post(url, json={
                "chat_id": chat_id,
                "message_id": int(message_id),
                "text": text,
                "parse_mode": "HTML",
                "disable_web_page_preview": True,
            })
        if r.status_code >= 400:
            logger.warning("Telegram edit failed %s: %s", r.status_code, (r.text or "")[:400])
            return False
        return True
    except Exception as e:
        logger.warning("Telegram edit exception: %s", e)
        return False


_STATUS_LABEL = {
    "aguardando": "🟡 Aguardando pagamento",
    "gerado": "🟠 PIX gerado",
    "copiado": "🟢 PIX copiado / pago",
    "pago": "🟢 Pago",
}


def _tg_status_tag(status: str) -> str:
    return _STATUS_LABEL.get(status or "", status or "aguardando")


def compose_sale_message(invoice: Dict[str, Any]) -> str:
    """Monta a mensagem padrão para o Telegram a partir de uma invoice.
    Campos: Nome · E-mail · Valor · Dispositivo · Status.
    """
    name = (invoice.get("buyer_name") or invoice.get("firstname") or "Cliente").strip() or "Cliente"
    email = invoice.get("email") or "—"
    amount = invoice.get("amount") or 0
    device = invoice.get("device") or "—"
    status = _tg_status_tag(invoice.get("status"))
    try:
        amount_fmt = f"R$ {float(amount):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    except Exception:
        amount_fmt = f"R$ {amount}"
    ts = invoice.get("ts") or ""
    try:
        when = datetime.fromisoformat(ts.replace("Z", "+00:00")).strftime("%d/%m/%Y %H:%M")
    except Exception:
        when = ""
    order = invoice.get("order_number") or ""
    lines = [
        "🎫 <b>Nova venda de ingresso</b>",
        "",
        f"👤 <b>Nome:</b> {name}",
        f"✉️ <b>E-mail:</b> {email}",
        f"💰 <b>Valor:</b> {amount_fmt}",
        f"📱 <b>Dispositivo:</b> {device}",
        f"📌 <b>Status:</b> {status}",
    ]
    if order:
        lines.append(f"🆔 <b>Pedido:</b> {order}")
    if when:
        lines.append(f"🕒 {when}")
    return "\n".join(lines)


async def notify_invoice_status_change(invoice_id: str):
    """Edita a mensagem do Telegram da invoice (se existir) refletindo o novo status.
    Idempotente: se ainda não tem message_id, não faz nada."""
    inv = await db.invoices.find_one({"id": invoice_id}, {"_id": 0})
    if not inv:
        return
    mid = inv.get("telegram_message_id")
    if not mid:
        return
    settings = await get_settings()
    if not settings.get("telegram_enabled"):
        return
    await edit_telegram(settings, int(mid), compose_sale_message(inv))


async def get_settings() -> Dict[str, Any]:
    doc = await db.admin_settings.find_one({"_id": "singleton"})
    if not doc:
        doc = {"_id": "singleton"}
    doc.pop("_id", None)
    return doc


# ====== Routes ======
@api_router.get("/")
async def root():
    return {"message": "Hello World"}


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(inp: StatusCheckCreate):
    status_obj = StatusCheck(**inp.model_dump())
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.status_checks.insert_one(doc)
    return status_obj


@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks(limit: int = Query(20, ge=1, le=100)):
    rows = await db.status_checks.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    for check in rows:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    return rows


# ---- Admin auth ----
@api_router.post("/admin/login")
async def admin_login(body: LoginBody):
    user = (body.username or "").strip()
    pw = (body.password or "").strip()
    if not ADMIN_USER or not ADMIN_PASS:
        raise HTTPException(status_code=503, detail="Admin não configurado no servidor")
    if user.lower() != ADMIN_USER.lower() or pw != ADMIN_PASS:
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(days=7)
    await db.admin_tokens.insert_one({"token": token, "expires": expires.isoformat()})
    return {"token": token, "username": body.username, "role": "Administrador"}


@api_router.post("/admin/logout")
async def admin_logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        await db.admin_tokens.delete_one({"token": authorization.split(" ", 1)[1]})
    return {"ok": True}


# ---- Admin stats ----
@api_router.get("/admin/stats")
async def admin_stats(authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    now = datetime.now(timezone.utc)
    today0 = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week0 = today0 - timedelta(days=6)

    pipeline_gen_total = [
        {"$match": {"amount": {"$gt": 0}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]
    gen_total_rows = await db.invoices.aggregate(pipeline_gen_total).to_list(1)
    gen_total = (gen_total_rows[0]["total"] if gen_total_rows else 0) or 0

    pipeline_gen_today = [
        {"$match": {"ts": {"$gte": today0.isoformat()}, "amount": {"$gt": 0}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]
    gen_today_rows = await db.invoices.aggregate(pipeline_gen_today).to_list(1)
    gen_today = (gen_today_rows[0]["total"] if gen_today_rows else 0) or 0

    pipeline_cop_total = [
        {"$match": {"status": {"$in": ["copiado", "pago"]}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]
    cop_total_rows = await db.invoices.aggregate(pipeline_cop_total).to_list(1)
    cop_total = (cop_total_rows[0]["total"] if cop_total_rows else 0) or 0

    pipeline_cop_today = [
        {"$match": {"status": {"$in": ["copiado", "pago"]}, "ts": {"$gte": today0.isoformat()}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]
    cop_today_rows = await db.invoices.aggregate(pipeline_cop_today).to_list(1)
    cop_today = (cop_today_rows[0]["total"] if cop_today_rows else 0) or 0

    clicks_total = await db.events.count_documents({"type": "page_view", "page": "home"})
    clicks_today = await db.events.count_documents({"type": "page_view", "page": "home", "ts": {"$gte": today0.isoformat()}})

    # Weekly series
    daily = []
    for i in range(7):
        day_start = (today0 - timedelta(days=6 - i))
        day_end = day_start + timedelta(days=1)
        rows = await db.invoices.aggregate([
            {"$match": {"ts": {"$gte": day_start.isoformat(), "$lt": day_end.isoformat()}, "amount": {"$gt": 0}}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
        ]).to_list(1)
        total = (rows[0]["total"] if rows else 0) or 0
        daily.append({"date": day_start.isoformat(), "total": total})

    recent_invoices = await db.invoices.find({}, {"_id": 0}).sort("ts", -1).limit(8).to_list(8)

    return {
        "generated_total": gen_total, "generated_today": gen_today,
        "copied_total": cop_total, "copied_today": cop_today,
        "clicks_home_total": clicks_total, "clicks_home_today": clicks_today,
        "daily": daily,
        "recent_invoices": recent_invoices,
    }


# ---- Admin invoices ----
@api_router.get("/admin/invoices")
async def admin_invoices(status: Optional[str] = None, q: Optional[str] = None,
                          limit: int = Query(50, ge=1, le=200),
                          authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    query: Dict[str, Any] = {}
    if status and status != "all":
        query["status"] = status
    if q:
        q_safe = re.escape(q)
        query["$or"] = [
            {"buyer_name": {"$regex": q_safe, "$options": "i"}},
            {"document": {"$regex": q_safe, "$options": "i"}},
            {"items_summary": {"$regex": q_safe, "$options": "i"}},
            {"email": {"$regex": q_safe, "$options": "i"}},
        ]
    rows = await db.invoices.find(query, {"_id": 0}).sort("ts", -1).limit(limit).to_list(limit)
    return {"items": rows, "count": len(rows)}


# ---- Admin: atualizar status de uma venda (edita a mensagem do Telegram) ----
@api_router.patch("/admin/invoices/{invoice_id}/status")
async def admin_set_invoice_status(invoice_id: str, body: InvoiceStatusBody,
                                    authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    valid = {"aguardando", "gerado", "copiado", "pago"}
    status = (body.status or "").strip().lower()
    if status not in valid:
        raise HTTPException(status_code=400, detail="invalid status")
    res = await db.invoices.update_one({"id": invoice_id}, {"$set": {"status": status}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="invoice not found")
    await notify_invoice_status_change(invoice_id)
    return {"ok": True, "status": status}


# ---- Admin activity ----
@api_router.get("/admin/activity")
async def admin_activity(limit: int = Query(50, ge=1, le=200), authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    rows = await db.events.find({}, {"_id": 0}).sort("ts", -1).limit(limit).to_list(limit)
    return {"items": rows}


# ---- Admin settings ----
@api_router.get("/admin/settings")
async def get_admin_settings(authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    return await get_settings()


@api_router.post("/admin/settings")
async def save_admin_settings(body: SettingsBody, authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    doc = {"_id": "singleton", **body.model_dump()}
    await db.admin_settings.replace_one({"_id": "singleton"}, doc, upsert=True)
    return {"ok": True}


# ---- Admin telegram test ----
@api_router.post("/admin/telegram/test")
async def telegram_test(authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    settings = await get_settings()
    forced = {**settings, "telegram_enabled": True}
    await send_telegram(forced, "✅ Teste do bot do Telegram · Painel BRK")
    return {"ok": True}


# ---- Public PIX key (safe exposed fields) ----
@api_router.get("/public/pix-settings")
async def public_pix_settings():
    s = await get_settings()
    return {
        "pix_type": s.get("pix_type", "aleatoria"),
        "pix_key": s.get("pix_key", ""),
        "beneficiary_name": s.get("beneficiary_name", ""),
        "beneficiary_city": s.get("beneficiary_city", ""),
    }


# ---- Public events ----
def _device_from_ua(ua: str) -> str:
    ua_low = (ua or "").lower()
    if "mobile" in ua_low or "iphone" in ua_low or "android" in ua_low:
        return "Mobile"
    if "ipad" in ua_low or "tablet" in ua_low:
        return "Tablet"
    return "Desktop"


@api_router.post("/public/event")
async def public_event(body: EventBody, request: Request):
    ua = request.headers.get("user-agent", "")
    now = datetime.now(timezone.utc).isoformat()
    device = body.device or _device_from_ua(ua)
    doc = {
        "id": str(uuid.uuid4()),
        "ts": now,
        "type": body.type,
        "page": body.page,
        "detail": body.detail,
        "amount": body.amount,
        "invoice_id": body.invoice_id,
        "city": body.city,
        "device": device,
    }
    await db.events.insert_one(doc)

    # Side-effect on invoices
    if body.type == "pix_copied" and body.invoice_id:
        await db.invoices.update_one({"id": body.invoice_id}, {"$set": {"status": "copiado"}})
        await notify_invoice_status_change(body.invoice_id)
        settings = await get_settings()
        if settings.get("telegram_on_pix_copied"):
            await send_telegram(settings, f"📋 <b>PIX COPIADO</b>\nValor: R$ {body.amount or 0:.2f}\nInvoice: {body.invoice_id[:8]}")
    elif body.type == "order_confirmed" and body.invoice_id:
        # "order_confirmed" is deprecated; keep as copied (user action)
        await db.invoices.update_one({"id": body.invoice_id}, {"$set": {"status": "copiado"}})
        await notify_invoice_status_change(body.invoice_id)

    if body.type == "page_view":
        settings = await get_settings()
        if settings.get("telegram_on_new_access"):
            await send_telegram(settings, f"👁️ <b>Novo acesso</b>\nPágina: {body.page or '-'}\nDispositivo: {device}")

    doc.pop("_id", None)
    return doc


@api_router.post("/public/invoice")
async def public_invoice(body: InvoiceBody, request: Request):
    ua = request.headers.get("user-agent", "")
    now = datetime.now(timezone.utc).isoformat()
    inv = {
        "id": str(uuid.uuid4()),
        "ts": now,
        "document": body.document or "",
        "buyer_name": body.buyer_name or "",
        "amount": body.amount,
        "city": body.city or "",
        "device": body.device or _device_from_ua(ua),
        "items_summary": body.items_summary or "",
        "pix_code": body.pix_code or "",
        "status": body.status if body.status in ("aguardando", "gerado", "copiado") else "aguardando",
    }
    await db.invoices.insert_one(inv)
    # Only emit "pix_generated" event when the actual code is created (status=gerado)
    if inv["status"] == "gerado":
        await db.events.insert_one({
            "id": str(uuid.uuid4()), "ts": now, "type": "pix_generated",
            "amount": body.amount, "invoice_id": inv["id"], "city": body.city,
            "device": inv["device"], "detail": body.items_summary,
        })
        settings = await get_settings()
        if settings.get("telegram_on_pix_generated"):
            await send_telegram(
                settings,
                f"💸 <b>PIX GERADO</b>\nValor: R$ {body.amount:.2f}\nCidade: {body.city or '-'}\nDispositivo: {inv['device']}"
            )
    inv.pop("_id", None)
    return inv


@api_router.patch("/public/invoice/{invoice_id}")
async def patch_invoice(invoice_id: str, body: InvoiceStatusBody):
    valid = {"aguardando", "gerado", "copiado"}
    if body.status not in valid:
        raise HTTPException(status_code=400, detail="invalid status")
    now = datetime.now(timezone.utc).isoformat()
    await db.invoices.update_one({"id": invoice_id}, {"$set": {"status": body.status}})
    await notify_invoice_status_change(invoice_id)
    # When transitioning to "gerado", emit the pix_generated event (once)
    if body.status == "gerado":
        exists = await db.events.find_one({"invoice_id": invoice_id, "type": "pix_generated"})
        if not exists:
            inv = await db.invoices.find_one({"id": invoice_id}, {"_id": 0})
            if inv:
                await db.events.insert_one({
                    "id": str(uuid.uuid4()), "ts": now, "type": "pix_generated",
                    "amount": inv.get("amount"), "invoice_id": invoice_id,
                    "city": inv.get("city"), "device": inv.get("device"),
                    "detail": inv.get("items_summary"),
                })
                settings = await get_settings()
                if settings.get("telegram_on_pix_generated"):
                    await send_telegram(
                        settings,
                        f"💸 <b>PIX GERADO</b>\nValor: R$ {inv.get('amount', 0):.2f}\nCidade: {inv.get('city') or '-'}"
                    )
    return {"ok": True}


# ---- Admin: simulate demo sales ----
import random as _rnd


_DEMO_NAMES = [
    "Ana Carolina Souza", "Bruno Henrique Lima", "Camila Rocha", "Diego Fernandes",
    "Eduarda Martins", "Felipe Araújo", "Gabriela Costa", "Henrique Oliveira",
    "Isabela Ferreira", "João Pedro Silva", "Karoline Dias", "Lucas Barbosa",
    "Mariana Pires", "Nathalia Gomes", "Otávio Ramos", "Patrícia Mendes",
    "Rafaela Carvalho", "Sofia Ribeiro", "Thiago Monteiro", "Vinícius Nogueira",
    "Yasmin Correia", "Beatriz Almeida", "Carlos Eduardo", "Daniela Freitas",
]
_DEMO_PACKAGES = [
    ("Passaporte Flex", ["Rio de Janeiro", "São Paulo", "Belo Horizonte", "Brasília", "Fortaleza", "Porto Alegre", "Recife", "Salvador"]),
    ("Passaporte Seleção Brasileira", ["Rio de Janeiro"]),
    ("Passaporte Arena · Maracanã", ["Rio de Janeiro"]),
    ("Passaporte Arena · Morumbi", ["São Paulo"]),
    ("Passaporte Arena · Mineirão", ["Belo Horizonte"]),
    ("Passaporte Arena · Mané Garrincha", ["Brasília"]),
    ("Passaporte Arena · Castelão", ["Fortaleza"]),
    ("Passaporte Arena · Beira-Rio", ["Porto Alegre"]),
    ("Passaporte Arena · Arena Pernambuco", ["Recife"]),
    ("Passaporte Arena · Arena Fonte Nova", ["Salvador"]),
]
_DEMO_CATEGORIES = [("Cat 1", 1500), ("Cat 2", 900), ("Cat 3", 450), ("Cadeirante", 300)]
_DEMO_STATUSES = ["aguardando", "gerado", "copiado"]
_DEMO_DEVICES = ["Desktop", "Mobile", "Tablet"]


@api_router.post("/admin/seed-sales")
async def admin_seed_sales(count: int = 20, authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    count = max(1, min(count, 200))
    now = datetime.now(timezone.utc)
    docs = []
    for i in range(count):
        name = _rnd.choice(_DEMO_NAMES)
        pack, cities = _rnd.choice(_DEMO_PACKAGES)
        city = _rnd.choice(cities)
        cat_name, cat_price = _rnd.choice(_DEMO_CATEGORIES)
        qty = _rnd.randint(1, 4)
        amount = round(cat_price * qty * _rnd.choice([1.0, 1.0, 1.0, 1.5]), 2)
        ts = (now - timedelta(minutes=_rnd.randint(1, 60 * 24 * 6))).isoformat()
        docs.append({
            "id": str(uuid.uuid4()),
            "ts": ts,
            "document": "",
            "buyer_name": name,
            "amount": amount,
            "city": city,
            "device": _rnd.choice(_DEMO_DEVICES),
            "items_summary": f"{pack} · {cat_name} x{qty}",
            "pix_code": "",
            "status": _rnd.choice(_DEMO_STATUSES),
            "demo": True,
        })
    if docs:
        await db.invoices.insert_many(docs)
    return {"ok": True, "inserted": len(docs)}


@api_router.post("/admin/clear-demo-sales")
async def admin_clear_demo(authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    res = await db.invoices.delete_many({"demo": True})
    return {"ok": True, "removed": res.deleted_count}


# =====================================================================
# E-mails transacionais (Resend)
# =====================================================================
from email_service import send_welcome_email, send_order_email, send_reminder_email, is_valid_email, PUBLIC_APP_URL


class WelcomeEmailBody(BaseModel):
    email: str
    firstname: Optional[str] = ""
    lastname: Optional[str] = ""


@api_router.post("/public/send-welcome-email")
async def public_send_welcome_email(body: WelcomeEmailBody, request: Request):
    email = (body.email or "").strip().lower()
    firstname = (body.firstname or "").strip()[:60]

    if not is_valid_email(email):
        raise HTTPException(status_code=400, detail="E-mail inválido")

    now = datetime.now(timezone.utc)

    # Rate-limit por e-mail: 1 envio por e-mail a cada 10 minutos
    recent = await db.email_sends.find_one({
        "email": email,
        "kind": "welcome",
        "ts": {"$gte": (now - timedelta(minutes=10)).isoformat()},
    })
    if recent:
        return {"ok": True, "deduped": True}

    # Rate-limit por IP: no máximo 20 envios por hora
    ip = request.client.host if request.client else ""
    if ip:
        count_hour = await db.email_sends.count_documents({
            "ip": ip,
            "ts": {"$gte": (now - timedelta(hours=1)).isoformat()},
        })
        if count_hour >= 20:
            raise HTTPException(status_code=429, detail="Muitas requisições. Tente novamente mais tarde.")

    email_id = await send_welcome_email(to=email, firstname=firstname)

    await db.email_sends.insert_one({
        "id": str(uuid.uuid4()),
        "kind": "welcome",
        "email": email,
        "firstname": firstname,
        "lastname": (body.lastname or "").strip()[:60],
        "ip": ip,
        "ts": now.isoformat(),
        "provider_id": email_id,
        "ok": bool(email_id),
    })

    if not email_id:
        raise HTTPException(status_code=502, detail="Falha ao enviar e-mail")
    return {"ok": True, "id": email_id}


# ---------- Checkout session (cria sessão + dispara 2º e-mail) ----------
class StartCheckoutBody(BaseModel):
    email: str
    firstname: Optional[str] = ""
    lastname: Optional[str] = ""
    items: List[Dict[str, Any]] = []
    total: Optional[float] = 0.0


def _compute_total(items: list) -> float:
    total = 0.0
    for it in items or []:
        cat = (it or {}).get("category") or {}
        try:
            pf = float(cat.get("priceFull") or 0)
            ph = float(cat.get("priceHalf") or 0)
            qf = int(it.get("qtyFull") or 0)
            qh = int(it.get("qtyHalf") or 0)
        except Exception:
            continue
        total += pf * qf + ph * qh
    return round(total, 2)


@api_router.post("/public/start-checkout")
async def public_start_checkout(body: StartCheckoutBody, request: Request):
    email = (body.email or "").strip().lower()
    firstname = (body.firstname or "").strip()[:60]
    items = body.items or []

    if not is_valid_email(email):
        raise HTTPException(status_code=400, detail="E-mail inválido")
    if not items:
        raise HTTPException(status_code=400, detail="Carrinho vazio")

    # Recalcula total no servidor (fonte da verdade) e aceita override pequeno
    server_total = _compute_total(items)
    total = server_total if server_total > 0 else round(float(body.total or 0), 2)

    now = datetime.now(timezone.utc)
    ip = request.client.host if request.client else ""

    # Rate-limit por e-mail: 1 start-checkout por e-mail a cada 2 minutos
    recent = await db.email_sends.find_one({
        "email": email,
        "kind": "order",
        "ts": {"$gte": (now - timedelta(minutes=2)).isoformat()},
    })
    # Rate-limit por IP: 30 por hora
    if ip:
        count_hour = await db.email_sends.count_documents({
            "ip": ip,
            "kind": "order",
            "ts": {"$gte": (now - timedelta(hours=1)).isoformat()},
        })
        if count_hour >= 30:
            raise HTTPException(status_code=429, detail="Muitas requisições. Tente novamente mais tarde.")

    session_id = str(uuid.uuid4())
    order_number = "2027-" + str(secrets.randbelow(9_000_000) + 1_000_000)

    # Pequeno resumo legível dos itens pra aparecer no painel admin.
    def _summarize(items_arr):
        parts = []
        for it in items_arr[:8]:
            it = it or {}
            kind = (it.get("type") or "").lower()
            if kind == "flex":
                base = "Passaporte Flex"
            elif kind == "brazil":
                base = "Passaporte Seleção Brasileira"
            elif kind == "arena":
                base = f"Passaporte Arena — {it.get('city') or '—'}"
            else:
                base = "Pacote"
            cat = ((it.get("category") or {}).get("name") or "").strip()
            qf = int(it.get("qtyFull") or 0)
            qh = int(it.get("qtyHalf") or 0)
            qty_str = []
            if qf > 0: qty_str.append(f"{qf} inteira{'s' if qf != 1 else ''}")
            if qh > 0: qty_str.append(f"{qh} meia{'s' if qh != 1 else ''}")
            parts.append(f"· {base}" + (f" — {cat}" if cat else "") + (f" ({', '.join(qty_str)})" if qty_str else ""))
        return "; ".join(parts) if parts else "Ingressos"

    items_summary = _summarize(items)
    device = _device_from_ua(request.headers.get("user-agent", "")) if hasattr(request, "headers") else "Desktop"
    # Cidade: pegar da 1ª Arena, se houver; senão pegar do passo 1 (country=BRA → São Paulo)
    first_city = ""
    for it in items:
        if (it or {}).get("city"):
            first_city = it["city"]; break
    buyer_name = (firstname + " " + (body.lastname or "").strip()).strip() or "Cliente"

    await db.checkout_sessions.insert_one({
        "id": session_id,
        "order_number": order_number,
        "email": email,
        "firstname": firstname,
        "lastname": (body.lastname or "").strip()[:60],
        "items": items,
        "total": total,
        "status": "pending_payment",
        "ts": now.isoformat(),
        "ip": ip,
    })

    # Cria/espelha em `invoices` para aparecer na listagem admin "Vendas de Ingressos".
    await db.invoices.insert_one({
        "id": session_id,
        "ts": now.isoformat(),
        "document": "",
        "buyer_name": buyer_name,
        "email": email,
        "firstname": firstname,
        "amount": total,
        "city": first_city,
        "device": device,
        "items_summary": items_summary,
        "pix_code": "",
        "status": "aguardando",
        "session_id": session_id,
        "order_number": order_number,
    })

    # Notifica Telegram (se ativado) e grava o message_id para edições futuras.
    settings = await get_settings()
    if settings.get("telegram_on_sale_created", True):
        invoice_doc = await db.invoices.find_one({"id": session_id}, {"_id": 0})
        if invoice_doc:
            mid = await send_telegram(settings, compose_sale_message(invoice_doc))
            if mid:
                await db.invoices.update_one(
                    {"id": session_id},
                    {"$set": {"telegram_message_id": mid}}
                )

    pay_link = f"{PUBLIC_APP_URL}/checkout?session={session_id}" if PUBLIC_APP_URL else f"/checkout?session={session_id}"

    email_id = None
    if not recent:
        email_id = await send_order_email(
            to=email,
            firstname=firstname,
            order_number=order_number,
            items=items,
            total=total,
            pay_link=pay_link,
        )
        await db.email_sends.insert_one({
            "id": str(uuid.uuid4()),
            "kind": "order",
            "email": email,
            "firstname": firstname,
            "ip": ip,
            "ts": now.isoformat(),
            "session_id": session_id,
            "provider_id": email_id,
            "ok": bool(email_id),
        })

    return {
        "ok": True,
        "session_id": session_id,
        "order_number": order_number,
        "total": total,
        "pay_link": pay_link,
        "email_sent": bool(email_id),
        "email_deduped": bool(recent and not email_id),
    }


@api_router.get("/public/checkout-session/{session_id}")
async def public_get_checkout_session(session_id: str):
    doc = await db.checkout_sessions.find_one({"id": session_id}, {"_id": 0, "ip": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Sessão não encontrada")
    return doc


# ---------- Admin: envio em lote de lembretes ----------
@api_router.post("/admin/send-reminders")
async def admin_send_reminders(authorization: Optional[str] = Header(None)):
    await check_admin(authorization)
    now = datetime.now(timezone.utc)
    # Pega invoices não-pagas, com e-mail. Limite de 100 por chamada
    # (evita timeout do ingress quando há muitas vendas pendentes).
    invoices = await db.invoices.find(
        {"email": {"$exists": True, "$ne": ""}, "status": {"$ne": "copiado"}, "demo": {"$ne": True}},
        {"_id": 0}
    ).sort("ts", -1).limit(100).to_list(100)

    if not invoices:
        return {"ok": True, "found": 0, "sent": 0, "deduped": 0, "failed": 0}

    # ---- Batch lookups para evitar N+1 ----
    invoice_ids = [inv.get("id") for inv in invoices if inv.get("id")]
    session_ids = [inv.get("session_id") or inv.get("id") for inv in invoices if (inv.get("session_id") or inv.get("id"))]
    cutoff = (now - timedelta(minutes=60)).isoformat()

    recent_docs = await db.email_sends.find(
        {"kind": "reminder", "invoice_id": {"$in": invoice_ids}, "ts": {"$gte": cutoff}},
        {"_id": 0, "invoice_id": 1},
    ).to_list(length=len(invoice_ids) + 10)
    recent_ids = {d["invoice_id"] for d in recent_docs if d.get("invoice_id")}

    sessions = await db.checkout_sessions.find(
        {"id": {"$in": session_ids}}, {"_id": 0, "ip": 0}
    ).to_list(length=len(session_ids) + 10)
    sessions_by_id = {s["id"]: s for s in sessions if s.get("id")}

    sent, deduped, failed = 0, 0, 0
    bulk_sends = []
    for inv in invoices:
        email = (inv.get("email") or "").strip().lower()
        if not is_valid_email(email):
            continue
        session_id = inv.get("session_id") or inv.get("id")
        if inv.get("id") in recent_ids:
            deduped += 1
            continue
        session_doc = sessions_by_id.get(session_id) if session_id else None
        items = (session_doc or {}).get("items") or []
        order_number = (session_doc or {}).get("order_number") or inv.get("order_number") or inv.get("id", "")[:8]
        pay_link = f"{PUBLIC_APP_URL}/checkout?session={session_id}" if (PUBLIC_APP_URL and session_id) else f"{PUBLIC_APP_URL}/checkout"

        email_id = await send_reminder_email(
            to=email,
            firstname=inv.get("firstname") or (inv.get("buyer_name") or "").split(" ")[0] if inv.get("buyer_name") else "",
            order_number=order_number,
            items=items,
            total=float(inv.get("amount") or 0),
            pay_link=pay_link,
        )
        bulk_sends.append({
            "id": str(uuid.uuid4()),
            "kind": "reminder",
            "email": email,
            "invoice_id": inv.get("id"),
            "session_id": session_id,
            "ts": now.isoformat(),
            "provider_id": email_id,
            "ok": bool(email_id),
        })
        if email_id:
            sent += 1
        else:
            failed += 1
    if bulk_sends:
        await db.email_sends.insert_many(bulk_sends)
    return {
        "ok": True,
        "found": len(invoices),
        "sent": sent,
        "deduped": deduped,
        "failed": failed,
    }


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
