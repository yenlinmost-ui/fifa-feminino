# Plataforma de Ingressos e Hospitalidade — Copa do Mundo Feminina FIFA 2027

Este é um site multi-páginas sobre ingressos e hospitalidade para a Copa do Mundo Feminina da FIFA 2027™, construído página por página a partir de arquivos HTML fornecidos. A primeira entrega é a página home (Ingressos e Hospitalidade), integrada ao projeto React com visual completo e links externos removidos.

## Para quem é

Torcedores e compradores interessados em ingressos e pacotes de hospitalidade para a Copa do Mundo Feminina FIFA 2027. O projeto é gerenciado por quem está construindo o site, que enviará as páginas HTML uma a uma.

---

## Funcionalidades e experiência — Fase 1 (homepage)

- **Conversão fiel do HTML**: toda a estrutura de seções, textos, cores, tipografia e layout do arquivo HTML entregue é preservada no React.
- **Links externos removidos**: todos os `href` que apontam para domínios externos (fifa.com, redes sociais, CDNs de terceiros) são substituídos por `#` ou rotas internas — a página não abre abas externas.
- **Imagens que quebram substituídas**: imagens que dependem de CDN externo são trocadas por imagens equivalentes (Unsplash/Pexels via seletor de imagem) para que nada apareça quebrado.
- **Fontes auto-hospedadas**: fontes carregadas via Google Fonts ou CDN externo são importadas diretamente no projeto para funcionar offline e sem dependência externa.
- **Scripts externos eliminados**: tags `<script src="...">` de rastreamento (Analytics, Tag Manager, pixels, chat widgets) são removidas; apenas o código funcional da página é mantido.
- **Roteamento preparado**: React Router é configurado para que futuras páginas se encaixem como rotas (ex.: `/ingressos`, `/hospitalidade`) sem precisar refazer estrutura.
- **Performance**: CSS inline excessivo é organizado; imagens base64 grandes são substituídas se necessário para manter o carregamento rápido.

---

## Fluxo do usuário

1. Usuário acessa a URL raiz `/` → vê a página home fiel ao design do HTML entregue.
2. Clica nos itens de navegação → por enquanto levam a `#` (páginas ainda não criadas); a barra de nav fica ativa e visível.
3. Rola pela página e vê todas as seções de conteúdo sem erros de imagem ou fonte faltando.
4. Nenhum link abre site externo.

---

## Visual e sensação

Mantém exatamente o design do HTML entregue — cores, tipografia, layout de seções, espaçamentos e hierarquia visual. Nenhum estilo é inventado ou substituído; o objetivo é fidelidade ao arquivo, não redesign.

---

## Fases de implementação

### Fase 1 — Homepage (construída agora)
- Configurar React Router no projeto.
- Converter o HTML entregue em componente React (`HomePage.jsx`), preservando todo o HTML/CSS interno.
- Remover todos os links externos, scripts de terceiros e dependências de CDN.
- Substituir imagens quebradas por imagens funcionais equivalentes.
- Auto-hospedar fontes necessárias.
- Página disponível na rota `/`.

### Fase 2 — Páginas subsequentes
- Cada novo arquivo HTML entregue vira um componente e uma rota nova.
- Navegação interna começa a funcionar à medida que as páginas são adicionadas.
- Componentes compartilhados (Header, Footer, Nav) são extraídos quando se repetirem.

### Fase 3 — Backend e banco de dados
- API FastAPI + MongoDB conectada ao frontend.
- Funcionalidades dinâmicas (formulários, lista de ingressos, pedidos) implementadas conforme o escopo das páginas crescer.
- Autenticação, se necessário.

---

## Premissas

- O HTML entregue é uma página salva do site oficial; o design será reproduzido fielmente, sem alterações criativas.
- Imagens que dependem de CDN externo serão trocadas por imagens de mesmo tema (Copa do Mundo, estádios, futebol feminino) do banco Unsplash/Pexels — não serão criadas imagens artificiais.
- Fontes serão importadas via `@import` local ou `npm` para eliminar dependência do Google Fonts externo.
- O projeto não terá backend funcional na Fase 1; rotas de API e banco de dados entram nas fases seguintes.
- Nenhum dado real de ingressos ou preços será inventado — textos e valores do HTML original são mantidos como estão.
- O arquivo HTML pode conter CSS e JavaScript embutidos volumosos; eles serão incluídos como estão sem refatoração completa na Fase 1.
