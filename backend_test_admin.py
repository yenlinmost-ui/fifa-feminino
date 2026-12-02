import requests, json
BASE=[l.split('=',1)[1].strip() for l in open('/app/frontend/.env') if l.startswith('REACT_APP_BACKEND_URL')][0]+'/api'
def show(n, r, extra=''):
    print(f"[{n}] HTTP {r.status_code} {r.text[:400]} {extra}")
r=requests.post(BASE+'/admin/login',json={"username":"donas","password":"Seinao10@@"}); show('login',r)
H={"Authorization":"Bearer "+r.json()['token']}
body={"email":"delivered@resend.dev","firstname":"Fulano","lastname":"Teste","items":[{"id":"it1","type":"arena","city":"Belo Horizonte","venue":"Mineirão","category":{"name":"Categoria 2","barColor":"#ff4b8d","priceFull":386,"priceHalf":193},"qtyFull":1,"qtyHalf":0,"games":[{"id":"1","teams":"A x B","shortDate":"25/06/2027","venue":"Mineirão"}]}]}
r=requests.post(BASE+'/public/start-checkout',json=body); show('1 start-checkout',r)
sid=r.json().get('session_id')
r=requests.get(BASE+'/admin/invoices',headers=H,params={"limit":500}); 
items=r.json()['items']; inv=[i for i in items if i['id']==sid]
print('[1 invoices] HTTP',r.status_code,'found',bool(inv)); 
if inv:
    i=inv[0]; print(json.dumps(i,ensure_ascii=False))
    chk={'email':i['email']=="delivered@resend.dev",'amount':i['amount']==386,'status':i['status']=='aguardando','summary':'Passaporte Arena' in i['items_summary'],'city':i['city']=='Belo Horizonte','buyer':'Fulano' in i['buyer_name'],'session_id':i['session_id']==sid,'order':i['order_number'].startswith('2027-')}
    print(chk)
r=requests.post(BASE+'/admin/send-reminders',headers=H); show('2a reminders#1',r)
r=requests.post(BASE+'/admin/send-reminders',headers=H); show('2b reminders#2',r)
r=requests.post(BASE+'/admin/send-reminders'); show('2c no auth',r)
r=requests.get(BASE+'/admin/invoices',headers=H,params={"q":"delivered@resend.dev"}); print('[3a] HTTP',r.status_code,'count',r.json()['count'], all('delivered@resend.dev' in (x.get('email') or '') for x in r.json()['items']))
r=requests.get(BASE+'/admin/invoices'); show('3b no auth',r)
r=requests.post(BASE+'/public/send-welcome-email',json={"email":"delivered+smoke@resend.dev","firstname":"S"}); show('4a welcome',r)
r=requests.post(BASE+'/admin/login',json={"username":"donas","password":"Seinao10@@"}); print('[4b] login',r.status_code)
r=requests.get(BASE+'/admin/stats',headers=H); print('[4c] stats',r.status_code,[k for k in ('gen_total','cop_total','recent_invoices') if k in r.json()])
r=requests.get(BASE+'/public/pix-settings'); show('4d pix',r)
r=requests.get(BASE+f'/public/checkout-session/{sid}'); print('[4e] session',r.status_code,'items' in r.json(), len(r.json().get('items',[])))
