import requests, os, sys
B="http://localhost:8001/api"
r=requests.delete(f"{B}/admin/invoices/clear-all"); print("1 no auth",r.status_code)
r=requests.delete(f"{B}/admin/invoices/clear-all",headers={"Authorization":"Bearer invalid-token-xyz"}); print("2 bad token",r.status_code)
r=requests.post(f"{B}/admin/login",json={"username":"donas","password":"Seinao10@@"}); print("3 login",r.status_code)
tok=r.json()["token"]; H={"Authorization":f"Bearer {tok}"}
before=requests.get(f"{B}/admin/invoices?limit=200",headers=H).json()["count"]; print("existing invoices before:",before)
ids=[]
for e in ["cleartest-a@resend.dev","cleartest-b@resend.dev"]:
    item={"type":"arena","city":"Belo Horizonte","category":{"name":"Categoria 2","priceFull":386,"priceHalf":193},"qtyFull":1,"qtyHalf":0,"games":[1]}
    r=requests.post(f"{B}/public/start-checkout",json={"email":e,"firstname":"TEST_Clear","lastname":"Teste","items":[item]})
    print("4 start-checkout",e,r.status_code,r.text[:150])
    if r.status_code==200: ids.append(r.json()["session_id"])
r=requests.get(f"{B}/admin/invoices?limit=200",headers=H).json()
found=[i for i in r["items"] if i["id"] in ids]
print("5 invoices total",r["count"],"ours found",len(found))
open("/tmp/clear_ids.txt","w").write(",".join(ids)+"\n"+tok)
