# Dom Style — e-commerce (Next.js 16 + Supabase + Pix)

Loja completa construída a partir dos layouts do Stitch (home, categoria, produto, carrinho e checkout — desktop e mobile), com pagamento **Pix** e painel **/admin** protegido.

## Como rodar no localhost

### 1. Requisitos
- Node.js 20.9+ (recomendado 22 LTS)
- Uma conta gratuita no [Supabase](https://supabase.com)

### 2. Banco de dados (Supabase)
1. Crie um projeto no Supabase.
2. Em **SQL Editor**, execute, nesta ordem:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_permissoes.sql` (só se o seu `0001` é anterior a 30/12/2026; rodar de novo não faz mal)
   3. `supabase/migrations/0003_vitrine.sql` — foto “vestindo” (hover), banners editáveis, sem cupons/frete grátis/desconto Pix
   4. `supabase/migrations/0004_retirada.sql` — opção “Retirar na loja” no checkout (grátis, sem endereço; endereço e horários em /admin › Frete e Pix)
3. Depois execute `supabase/seed.sql` (7 categorias e 28 produtos com as fotos da loja — preços provisórios).
   O catálogo também está em `supabase/catalog.json`; as fotos (versões `-hd`, ampliadas) ficam em `public/images/products/`.
4. **Obrigatório para o /admin:** em **Authentication > Sign In / Providers > Email**, **desative “Allow new users to sign up”**.
   Como qualquer usuário do Supabase Auth pode entrar no painel, o sistema verifica isso automaticamente e **bloqueia o /admin enquanto o cadastro público estiver aberto** (senão qualquer pessoa poderia criar uma conta e virar admin).
5. Crie o(s) administrador(es) em **Authentication > Users > Add user > Create new user** (e-mail + senha forte, marque “Auto Confirm User”).

### 3. Variáveis de ambiente
```bash
cp .env.example .env.local
```
Preencha `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` (Project Settings > API).
Para testar sem Mercado Pago, deixe `PIX_PROVIDER=mock`.

### 4. Iniciar
```bash
npm install
npm run dev
```
- Loja: http://localhost:3000
- Painel: http://localhost:3000/admin

Com `PIX_PROVIDER=mock`, a página do pedido mostra um QR Code de teste e o botão **“Simular pagamento aprovado”** (só existe fora de produção).

### 5. Pix real (Mercado Pago)
1. Em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), crie uma aplicação e copie o **Access Token de teste**.
2. `.env.local`: `PIX_PROVIDER=mercadopago` e `MERCADOPAGO_ACCESS_TOKEN=TEST-...`.
3. No localhost o status do pagamento é atualizado por consulta à API (a página do pedido verifica a cada poucos segundos). Não precisa de webhook para testar.
4. Em produção (HTTPS), configure o webhook em **Webhooks > Configurar notificações**:
   - URL: `https://SEU-DOMINIO/api/webhooks/mercadopago`
   - Evento: **Pagamentos**
   - Copie a **assinatura secreta** para `MERCADOPAGO_WEBHOOK_SECRET` (obrigatória em produção).
5. Troque pelo Access Token de **produção** (`APP_USR-...`) só quando tudo estiver testado.

## Segurança — o que foi feito

| Área | Proteção |
|---|---|
| Preços | O navegador só envia `id da variação + quantidade`. Preço, frete e total são calculados **no banco**, numa única transação que também trava e baixa o estoque (sem venda duplicada da última peça). |
| Pagamento | O webhook valida a assinatura HMAC do Mercado Pago **e** busca o pagamento na API oficial; confere ID, referência do pedido e **valor exato** antes de marcar como pago. Notificações falsas são ignoradas. |
| Banco | RLS em todas as tabelas. A chave pública só lê o catálogo ativo; pedidos, cupons e funções só são acessíveis pela chave `service_role`, que existe **apenas no servidor**. |
| /admin | Exige sessão válida do Supabase Auth, revalidada no servidor (`getUser`) em **toda** página e ação; cadastro público precisa estar desativado; allowlist opcional `ADMIN_EMAILS`; limite de tentativas de login; cookies `httpOnly`/`secure`/`sameSite`. |
| Pedidos | A página do cliente usa um token aleatório de 256 bits (`/pedido/<token>`), nunca o número sequencial. Dados pessoais aparecem mascarados. |
| Navegador | CSP com nonce, `X-Frame-Options: DENY`, HSTS (produção), `nosniff`, `Referrer-Policy`, `Permissions-Policy`. O navegador nunca fala direto com o Supabase. |
| Abuso | Limite por IP/CPF no checkout, login, CEP e consulta de status; honeypot anti-bot; validação com zod em tudo. |
| Uploads | Imagens verificadas pelo conteúdo real (JPG/PNG/WEBP), máx. 5 MB. |
| Expiração | Pix não pago é cancelado e o estoque devolvido automaticamente. Pagamento que chegar depois vira alerta no pedido. |

## Painel /admin
Visual claro e textos simples, pensado para quem não é da área técnica.
- **Início:** atalhos (cadastrar produto, pedidos para enviar, trocar banners), vendido no mês, estoque acabando.
- **Pedidos:** abas (para enviar, aguardando pagamento, enviados…), busca (nº, nome, e-mail, CPF) e, em cada pedido, um quadro **“Próximo passo”** (separar → enviar com rastreio → entregue), WhatsApp do cliente, cancelamento (devolve estoque) e anotações.
- **Produtos:** grade com busca; cadastro em 4 etapas — **foto da peça** (vitrine) + **foto vestindo** (aparece ao passar o mouse) + fotos extras; nome/categoria/preço/etiqueta (Promoção calcula o % sozinha); tamanhos por cor com grades prontas; visibilidade. Fotos grandes de celular são reduzidas para 2400 px antes do envio.
- **Banners:** 3 espaços da página inicial (topo, meio, baixo), com imagem de computador e de celular, textos e destino.
- **Avaliações, E-mails cadastrados (baixa planilha CSV), Frete e Pix** (SEDEX, PAC e prazo do Pix).

## Antes de colocar no ar (checklist)
- [ ] Hospedar com HTTPS (ex.: Vercel) e definir `NEXT_PUBLIC_SITE_URL=https://...`.
- [ ] `PIX_PROVIDER=mercadopago`, token de produção e `MERCADOPAGO_WEBHOOK_SECRET` preenchidos (o app **não inicia** em produção sem eles ou com `mock`).
- [ ] Cadastro público desativado no Supabase (o painel avisa se não estiver).
- [ ] Ativar MFA nas contas admin do Supabase e usar senhas fortes.
- [ ] O limite de tentativas é em memória (vale por instância do servidor). Com várias instâncias/serverless, troque `src/lib/rate-limit.ts` por um armazenamento compartilhado (ex.: Upstash Redis).
- [ ] Revisar textos de Política de Privacidade / Trocas com os dados reais da empresa (CNPJ, endereço).
- [ ] Cartão e boleto aparecem como “em breve” no checkout — só Pix está ativo.

## Comandos
```bash
npm run dev        # desenvolvimento
npm run build      # build de produção
npm run start      # servir o build
npm run lint       # ESLint
npm run typecheck  # TypeScript
```
