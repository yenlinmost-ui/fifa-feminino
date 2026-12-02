# PRD — Plataforma de Ingressos e Hospitalidade (Copa do Mundo Feminina FIFA 2027)

## Problema
Site multi-páginas sobre ingressos e hospitalidade da Copa do Mundo Feminina FIFA 2027, construído página a página a partir de HTMLs fornecidos pelo usuário. Fase 1: homepage fiel ao HTML original, sem links externos, fontes/imagens auto-hospedadas, React Router pronto para novas páginas.

## Personas
- Torcedores e compradores de ingressos/hospitalidade da Copa do Mundo Feminina 2027
- Administrador do site (envia HTMLs página a página para conversão)

## Arquitetura
- Frontend: React (CRA + craco) + React Router v7; página home renderiza o HTML fiel via `dangerouslySetInnerHTML` (`src/pages/HomePage.jsx` + `src/pages/homeHtml.js` + `src/pages/home.css`)
- Assets: imagens base64 extraídas para `frontend/public/home-assets/`; fontes auto-hospedadas no CSS (data URIs)
- Backend: FastAPI (Fase 3, ainda não utilizado)

## Implementado
- 2026-12-02: Homepage convertida fielmente do HTML (header com countdown, hero com 2 cards, grade de cards de informação, acordeão Passaporte, timeline Flourish inline, mapa Flourish, footer com parceiros). Links externos → `#`, iframes de tracking removidos, imagens extraídas para arquivos locais.
- 2026-12-02: Card "Hospitalidade" removido (hero com apenas "Pacotes de Ingressos" centralizado); countdown dinâmico regressivo para 24/06/2027 via `useEffect` em HomePage.jsx.
- 2026-12-02: Página `/ingressos` reconstruída fielmente a partir do HTML enviado pelo usuário (Online ticket sales). Scripts removidos, links externos neutralizados (`href="#"`), `<style>` original preservado, wrapper mobile responsivo (Android/iOS) em `tickets.css` com stacks de coluna única, fontes escaláveis, tap targets ≥ 44px e correção de zoom em inputs iOS. Arquivos: `src/pages/TicketsPage.jsx` (usa `dangerouslySetInnerHTML`), `src/pages/ticketsHtml.js` (~6.8MB com fontes/imagens base64 inline), `src/pages/tickets.css`.

## Backlog
- P0: Próximas páginas HTML enviadas pelo usuário (cada uma vira componente + rota)
- P1: Extrair Header/Footer como componentes compartilhados quando páginas se repetirem
- P2: Backend FastAPI + MongoDB para funcionalidades dinâmicas (formulários, pedidos, auth)
- P2: Login funcional real (autenticação) — hoje a página /login é estática convertida do HTML

## Histórico (continuação)
- 2026-12-02: Página FIFA Login convertida para rota `/login` (arquivos `loginHtml.js`, `login.css`, `LoginPage.jsx`); botão "Compre agora" na home mostra spinner por 2s e navega para `/login`; links externos removidos da página de login.
