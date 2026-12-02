import requests, json, time, subprocess
BASE = [l.split('=', 1)[1].strip() for l in open('/app/frontend/.env') if l.startswith('REACT_APP_BACKEND_URL')][0] + '/api'
res = []
def rec(name, ok, info=''):
    res.append((name, ok)); print(('PASS' if ok else 'FAIL'), name, info)

r = requests.post(BASE + '/admin/login', json={"username": "donas", "password": "Seinao10@@"})
rec('7 login', r.status_code == 200, r.status_code)
H = {"Authorization": "Bearer " + r.json()['token']}

orig = requests.get(BASE + '/admin/settings', headers=H).json()
print('ORIGINAL SETTINGS (token masked):', {k: ('***' if 'token' in k and v else v) for k, v in orig.items()})
rec('1 GET settings has telegram_on_sale_created', 'telegram_on_sale_created' in orig, orig.get('telegram_on_sale_created'))

s2 = {"telegram_enabled": False, "telegram_bot_token": "", "telegram_chat_id": "", "telegram_on_sale_created": False,
      "telegram_on_pix_generated": True, "telegram_on_pix_copied": False, "telegram_on_new_access": False}
r = requests.post(BASE + '/admin/settings', json=s2, headers=H)
rec('2 POST settings', r.status_code == 200 and r.json() == {"ok": True}, f"{r.status_code} {r.text}")
g = requests.get(BASE + '/admin/settings', headers=H).json()
rec('2 GET reflects false', g.get('telegram_on_sale_created') is False, g.get('telegram_on_sale_created'))

def body(email):
    return {"email": email, "firstname": "Marina", "lastname": "Teste", "items": [{"id": "it1", "type": "flex", "category": {"name": "Categoria 1", "priceFull": 500, "priceHalf": 250}, "qtyFull": 1, "qtyHalf": 0, "games": []}]}

def find(sid):
    items = requests.get(BASE + '/admin/invoices', headers=H, params={"limit": 500}).json()['items']
    return next((i for i in items if i['id'] == sid), None)

ts = int(time.time())
r = requests.post(BASE + '/public/start-checkout', json=body(f"tg-ok-{ts}@resend.dev"))
rec('3 start-checkout tg off', r.status_code == 200 and 'session_id' in r.json(), f"{r.status_code} {r.text[:200]}")
sid3 = r.json().get('session_id')
inv = find(sid3)
rec('3 invoice exists, no message_id', inv is not None and not inv.get('telegram_message_id'), json.dumps(inv, ensure_ascii=False)[:300])

# 4: enabled + invalid token + sale_created true
s4 = {"telegram_enabled": True, "telegram_bot_token": "123:invalid", "telegram_chat_id": "-100000000", "telegram_on_sale_created": True}
r = requests.post(BASE + '/admin/settings', json=s4, headers=H)
rec('4 POST settings invalid token', r.status_code == 200, r.text)
r = requests.post(BASE + '/public/start-checkout', json=body(f"tg-bad-{ts}@resend.dev"))
rec('4 start-checkout w/ invalid token', r.status_code == 200 and 'session_id' in r.json(), f"{r.status_code} {r.text[:200]}")
sid4 = r.json().get('session_id')
inv4 = find(sid4)
rec('4 invoice no message_id', inv4 is not None and not inv4.get('telegram_message_id'), '')
# status patch with telegram enabled+invalid (message_id absent -> no edit)
time.sleep(1)
print(subprocess.run("grep -h 'Telegram' /var/log/supervisor/backend.*.log | tail -n 5", shell=True, capture_output=True, text=True).stdout)

# 5 PATCH admin status (using sid4, tg enabled w/ invalid token)
def ap(sid, st, auth=True):
    return requests.patch(BASE + f'/admin/invoices/{sid}/status', json={"status": st}, headers=H if auth else {})
for st in ("gerado", "copiado", "pago"):
    r = ap(sid4, st); rec(f'5 PATCH {st}', r.status_code == 200 and r.json() == {"ok": True, "status": st}, f"{r.status_code} {r.text}")
r = ap(sid4, "invalido"); rec('5 PATCH invalido', r.status_code == 400, f"{r.status_code} {r.text}")
r = ap("nonexistent-id-xyz", "pago"); rec('5 PATCH 404', r.status_code == 404, f"{r.status_code} {r.text}")
r = ap(sid4, "pago", auth=False); rec('5 PATCH no auth', r.status_code == 401, f"{r.status_code} {r.text}")
rec('5 status pago reflected', find(sid4)['status'] == 'pago', find(sid4)['status'])

# 6 public patch
r = requests.patch(BASE + f'/public/invoice/{sid3}', json={"status": "gerado"})
rec('6 public PATCH gerado', r.status_code == 200, f"{r.status_code} {r.text}")
rec('6 reflected', find(sid3)['status'] == 'gerado', find(sid3)['status'])
r = requests.patch(BASE + f'/public/invoice/{sid4}', json={"status": "aguardando"})
rec('6 public PATCH on tg-enabled invoice', r.status_code == 200, f"{r.status_code} {r.text}")
for t in ("pix_copied", "order_confirmed"):
    r = requests.post(BASE + '/public/event', json={"type": t, "invoice_id": sid4, "amount": 500})
    rec(f'6b event {t}', r.status_code == 200, f"{r.status_code} {r.text}")
print('status after events:', find(sid4)['status'])

# restore
r = requests.post(BASE + '/admin/settings', json={"telegram_enabled": False, "telegram_bot_token": "", "telegram_chat_id": "", "telegram_on_sale_created": True}, headers=H)
rec('4 restore settings', r.status_code == 200, r.text)

# 7 regressions
r = requests.get(BASE + '/admin/stats', headers=H); rec('7 stats', r.status_code == 200, r.status_code)
r = requests.post(BASE + '/public/send-welcome-email', json={"email": "delivered@resend.dev", "firstname": "S"}); rec('7 welcome', r.status_code == 200, f"{r.status_code} {r.text}")
r = requests.post(BASE + '/admin/send-reminders', headers=H)
j = r.json() if r.status_code == 200 else {}
rec('7 reminders', r.status_code == 200 and all(k in j for k in ('ok', 'found', 'sent', 'deduped', 'failed')), f"{r.status_code} {r.text}")
print('sid3', sid3, 'sid4', sid4)
print('FAILS:', [n for n, o in res if not o])
