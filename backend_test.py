import requests, json, sys

BASE = "https://ola-portugues-20--7urm5x6q.preview.emergentagent.com/api"
R = []


def rec(name, ok, info=""):
    R.append((name, ok))
    print(("PASS" if ok else "FAIL"), name, info)


def show(r):
    try:
        return f"{r.status_code} {json.dumps(r.json(), ensure_ascii=False)[:400]}"
    except Exception:
        return f"{r.status_code} {r.text[:200]}"


# 1 welcome
b = {"email": "delivered@resend.dev", "firstname": "TestWelcome1"}
r = requests.post(f"{BASE}/public/send-welcome-email", json=b, timeout=30)
j = r.json() if r.status_code == 200 else {}
print("welcome#1", show(r))
rec("welcome 1st 200 ok", r.status_code == 200 and j.get("ok") is True and (j.get("id") or j.get("deduped")))
r = requests.post(f"{BASE}/public/send-welcome-email", json=b, timeout=30)
print("welcome#2", show(r))
rec("welcome repeat deduped", r.status_code == 200 and r.json().get("deduped") is True)
r = requests.post(f"{BASE}/public/send-welcome-email", json={"email": "nao-eh-email", "firstname": "x"}, timeout=30)
print(show(r))
rec("welcome invalid 400", r.status_code == 400)

# 2 start-checkout
body = {
    "email": "delivered@resend.dev", "firstname": "Higor", "lastname": "Teste",
    "items": [{"id": "abc", "type": "arena", "city": "Belo Horizonte", "venue": "Mineirão",
               "category": {"name": "Categoria 2", "barColor": "#ff4b8d", "priceFull": 386, "priceHalf": 193},
               "qtyFull": 1, "qtyHalf": 1,
               "games": [{"id": "1", "teams": "Brasil x Alemanha", "shortDate": "25/06/2027", "venue": "Mineirão"}]}],
}
r = requests.post(f"{BASE}/public/start-checkout", json=body, timeout=30)
print("start#1", show(r))
j = r.json() if r.status_code == 200 else {}
sid = j.get("session_id")
rec("start 200 fields", r.status_code == 200 and sid and str(j.get("order_number", "")).startswith("2027-")
    and isinstance(j.get("total"), (int, float)) and "/checkout?session=" in j.get("pay_link", ""))
rec("start pay_link https preview", j.get("pay_link", "").startswith("https://") and "preview.emergentagent.com/checkout?session=" in j.get("pay_link", ""), j.get("pay_link"))
rec("start total 579", j.get("total") == 579.0)
rec("start email_sent true", j.get("email_sent") is True, str(j))
r = requests.post(f"{BASE}/public/start-checkout", json=body, timeout=30)
print("start#2", show(r))
j2 = r.json() if r.status_code == 200 else {}
rec("start repeat deduped", r.status_code == 200 and j2.get("email_sent") is False and j2.get("email_deduped") is True)
r = requests.post(f"{BASE}/public/start-checkout", json={**body, "email": "nao-eh-email"}, timeout=30)
print(show(r))
rec("start invalid email 400", r.status_code == 400 and "inválido" in r.text)
r = requests.post(f"{BASE}/public/start-checkout", json={**body, "items": []}, timeout=30)
print(show(r))
rec("start empty items 400", r.status_code == 400 and "Carrinho vazio" in r.text)

# 3 session
r = requests.get(f"{BASE}/public/checkout-session/{sid}", timeout=30)
print("session", show(r))
j = r.json() if r.status_code == 200 else {}
need = {"id", "order_number", "email", "firstname", "lastname", "items", "total", "status", "ts"}
rec("session 200 fields", r.status_code == 200 and need <= set(j) and isinstance(j["items"], list) and j["status"] == "pending_payment" and j["id"] == sid)
rec("session no _id/ip", "_id" not in j and "ip" not in j)
r = requests.get(f"{BASE}/public/checkout-session/nao-existe-xxxxx", timeout=30)
rec("session 404", r.status_code == 404, show(r))

# 4 smoke
r = requests.get(f"{BASE}/", timeout=30)
rec("GET /api/", r.status_code == 200, show(r))
r = requests.post(f"{BASE}/admin/login", json={"username": "donas", "password": "Seinao10@@"}, timeout=30)
print(show(r)[:150])
rec("admin login", r.status_code == 200 and ("token" in r.text))
r = requests.get(f"{BASE}/public/pix-settings", timeout=30)
rec("pix-settings", r.status_code == 200, show(r))

print("\nTOTAL", sum(1 for _, o in R if o), "/", len(R))
sys.exit(0)
