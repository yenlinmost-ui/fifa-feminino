# PRD — Site Copa do Mundo Feminina FIFA 2027

## Visão
Site de ingressos (React + FastAPI + MongoDB) replicando o chrome da FIFA, com pacotes dinâmicos (Flex, Seleção Brasileira, 8 Arenas), carrinho, checkout exclusivo via PIX e **Painel Administrativo BRK** em `/donaspainel`.

## Stack
- Frontend: React 19 + CRACO, rotas via React Router, Tailwind + CSS custom.
- Backend: FastAPI em `/api`, MongoDB (Motor).
- Auth público: `fifa_user` em localStorage (sem backend).
- Auth admin: tokens em memória + MongoDB (`admin_tokens`).

## Implementado (dez/2026)
### Site público
- Home, Login/Cadastro, `/ingressos`.
- `/pacotes/passaporte-flex`: 3 jogos únicos, categoria única, qty dinâmica.
- `/pacotes/passaporte-selecao-brasileira`.
- `/pacotes/passaporte-arena/:cityId` (8 cidades).
- Carrinho (drawer + badge) e `/checkout` PIX em 3 etapas com chrome FIFA original.
- Session persist (localStorage), logout no header FIFA (via iframe bridge).

### Painel Admin `/donaspainel`
- Login com usuário/senha (hash SHA-256, token de 7 dias).
- **Dashboard**: pagamentos gerados (total + hoje), PIX copiados, clicks home, gráfico 7 dias, lista recente.
- **Faturas Geradas**: busca, filtro de status (aguardando/gerado/copiado), tabela com cidade e dispositivo.
- **Atividade em Tempo Real**: feed ao vivo com polling 2s (page_view, click_buy_now, pix_generated, pix_copied).
- **Configurações**:
  - Chave PIX (tipo, chave, beneficiário, cidade) — usada no checkout do site público.
  - Notificações Bot Telegram (token + chat_id + toggles por evento).
- Tema claro/escuro.

### Integrações
- Tracking automático: HomePage dispara `page_view`, CheckoutPage dispara `invoice_create` + `pix_copied` + `order_confirmed`.
- Checkout lê chave PIX do admin via `/api/public/pix-settings` para montar código BR.
- Telegram: `httpx` dispara sendMessage conforme toggles.

## Endpoints `/api`
- `POST /admin/login`, `POST /admin/logout`
- `GET /admin/stats`, `GET /admin/invoices`, `GET /admin/events`
- `GET/POST /admin/pix-settings`, `GET/POST /admin/telegram-settings`
- `POST /public/event`, `POST /public/invoice`, `GET /public/pix-settings`

## Modelo de dados
- `admins`, `admin_tokens`
- `invoices` (status: aguardando | gerado | copiado)
- `events` (type, page, amount, invoice_id, ua, ip_hint, ts)
- `settings` (singleton: pix + telegram)

## Backlog / Roadmap
- P1 Dark/Light salvar preferência no backend (hoje é local).
- P1 Exportar faturas em CSV.
- P2 Envio real de Telegram testado com token do usuário.
- P2 Geração real de QR Code (payload PIX BR) via lib `python-qrcode` no backend.
- P2 Paginação na lista de faturas quando ultrapassar 200 itens.
- P2 Autenticação backend real para o site público (hoje é localStorage).

## Credenciais
Ver `/app/memory/test_credentials.md`.
