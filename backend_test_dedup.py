import requests, sys
B = "http://localhost:8001/api"
fails = []
def chk(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name, extra)
    if not cond: fails.append(name)

r = requests.post(f"{B}/admin/login", json={"username": "donas", "password": "Seinao10@@"})
chk("login", r.status_code == 200, r.text[:100])
H = {"Authorization": f"Bearer {r.json()['token']}"}

def inv(q):
    r = requests.get(f"{B}/admin/invoices", params={"q": q}, headers=H)
    assert r.status_code == 200, r.text
    return r.json()["items"]

payload = {"email": "duptest+a@resend.dev", "firstname": "Teste", "lastname": "Dedup",
           "items": [{"type": "flex", "category": {"name": "Cat 1", "priceFull": 1000, "priceHalf": 500},
                      "qtyFull": 1, "qtyHalf": 0, "games": []}], "total": 1000}
before = len(inv("duptest+a"))
r = requests.post(f"{B}/public/start-checkout", json=payload)
chk("start-checkout 200", r.status_code == 200, r.text[:200])
sid = r.json().get("session_id")
items = inv("duptest+a")
mine = [i for i in items if i["id"] == sid]
print("before", before, "after", len(items))
chk("invoice id == session_id", len(mine) == 1)
chk("exactly 1 new invoice created by checkout", len(items) - before == 1)
chk("initial status aguardando", mine and mine[0]["status"] == "aguardando", str(mine[0].get("status")))

r = requests.patch(f"{B}/public/invoice/{sid}", json={"status": "gerado"})
chk("public patch gerado 200", r.status_code == 200)
items = inv("duptest+a")
chk("count unchanged after patch", len(items) - before == 1)
chk("status gerado", [i for i in items if i["id"] == sid][0]["status"] == "gerado")

r = requests.post(f"{B}/public/event", json={"type": "pix_copied", "invoice_id": sid, "amount": 1000})
chk("event pix_copied 200", r.status_code == 200, r.text[:150])
items = inv("duptest+a")
chk("count unchanged after event", len(items) - before == 1)
chk("status copiado", [i for i in items if i["id"] == sid][0]["status"] == "copiado")

r = requests.patch(f"{B}/admin/invoices/{sid}/status", json={"status": "aguardando"}, headers=H)
chk("admin patch status 200", r.status_code == 200, r.text)
items = inv("duptest+a")
chk("status aguardando", [i for i in items if i["id"] == sid][0]["status"] == "aguardando")
chk("count still unchanged", len(items) - before == 1)

# legacy
lb = len(inv("TEST_Legacy"))
r = requests.post(f"{B}/public/invoice", json={"buyer_name": "TEST_Legacy", "amount": 500, "status": "aguardando", "city": "Rio", "items_summary": "teste"})
chk("legacy invoice 200", r.status_code == 200, r.text[:150])
lid = r.json().get("id")
items = inv("TEST_Legacy")
chk("legacy found", len(items) - lb == 1 and any(i["id"] == lid for i in items))
r2 = requests.post(f"{B}/public/invoice", json={"buyer_name": "TEST_Legacy", "amount": 500, "status": "gerado", "city": "Rio", "items_summary": "teste"})
chk("legacy gerado 200", r2.status_code == 200)
print("session", sid, "legacy", lid, r2.json().get("id"))
print("FAILS:", fails)
sys.exit(1 if fails else 0)
