# FIFA Feminino — Deploy VPS

Site Copa do Mundo Feminina FIFA 2027™ (React + FastAPI + MongoDB).

## Estrutura
- `backend/` — FastAPI (porta 8001, binda em 0.0.0.0)
- `frontend/` — React (CRA + CRACO)
- MongoDB local (mesmo host)

## Variáveis de ambiente obrigatórias

### `backend/.env`
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=fifa_feminino
CORS_ORIGINS=https://seudominio.com
ADMIN_USER=Donas
ADMIN_PASS="Seinao10@@"

RESEND_API_KEY=re_xxxxxxxxxxxxxxxx         # chave real do Resend
RESEND_FROM_EMAIL=cadastro@brazil2027tickets.online
RESEND_FROM_NAME=Copa do Mundo Feminina FIFA 2027
RESEND_REPLY_TO=cadastro@brazil2027tickets.online
RESEND_FROM_ORDER=ingresso@brazil2027tickets.online
RESEND_FROM_ORDER_NAME=Copa do Mundo Feminina FIFA 2027 · Ingressos
RESEND_FROM_REMINDER=lembrete@brazil2027tickets.online
RESEND_FROM_REMINDER_NAME=Copa do Mundo Feminina FIFA 2027 · Lembretes

PUBLIC_APP_URL=https://seudominio.com
```

### `frontend/.env`
```
REACT_APP_BACKEND_URL=https://seudominio.com
WDS_SOCKET_PORT=443
```

> Ambos os `.env` NÃO vão para o GitHub (estão no `.gitignore`). Crie-os manualmente no servidor.

## Passos no servidor

```bash
# 1. Clonar
git clone https://github.com/yenlinmost-ui/fifa-feminino.git
cd fifa-feminino

# 2. Instalar MongoDB (se não houver)
#    (ver docs oficiais Mongo para sua distro)

# 3. Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env    # criar e preencher os valores acima

# 4. Frontend
cd ../frontend
yarn install
# criar frontend/.env com REACT_APP_BACKEND_URL
yarn build              # gera frontend/build/

# 5. Nginx / Reverse proxy
# - Servir frontend/build/ em /
# - Proxy /api/* -> http://localhost:8001

# 6. Subir backend (systemd ou pm2)
#    Comando: uvicorn server:app --host 0.0.0.0 --port 8001
```

## Painel admin
- URL: `/donaspainel`
- Credenciais: ADMIN_USER / ADMIN_PASS do `.env`

## E-mails (Resend)
Três templates:
1. **Boas-vindas** — pós cadastro (passo 2). From `RESEND_FROM_EMAIL`.
2. **Compra realizada** — ao clicar Finalizar compra. From `RESEND_FROM_ORDER`. Botão "Pagar" leva a `/checkout?session={id}`.
3. **Lembrete** — disparado em lote pelo admin (botão "✉ Enviar lembretes"). From `RESEND_FROM_REMINDER`.

O domínio `brazil2027tickets.online` precisa estar verificado no Resend (SPF, DKIM, DMARC).

## Notificações Telegram
Configurar no painel admin (aba Configurações):
- Token do bot (BotFather)
- Chat ID do grupo
- Toggles: nova venda, PIX gerado, PIX copiado, novo acesso
- Mesma mensagem é editada quando status muda

## Checklist de produção
- [ ] `.env`s preenchidos com valores reais (NUNCA commitar)
- [ ] Domínio apontando para VPS, certificado SSL válido
- [ ] CORS_ORIGINS restrito ao domínio real (não `*`)
- [ ] MongoDB protegido (auth, porta 27017 não exposta)
- [ ] Backup diário do MongoDB
- [ ] Firewall: só 80/443 público, 22 restrito
