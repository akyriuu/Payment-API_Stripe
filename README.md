# Payment-API_Stripe

Small payment API built with NestJS, Prisma, SQLite, and Stripe Checkout.

You create a payment, get a Stripe-hosted checkout URL, and your local record is updated when Stripe sends a webhook.

---

## English

### What it is

A minimal backend for one-off payments in BRL. Clients do not handle card data. Stripe Checkout owns the payment page; this API owns the payment record and status.

Typical flow:

1. `POST /payments` creates a row with status `pending` and a Checkout Session.
2. The client opens `checkoutUrl` and pays on Stripe.
3. Stripe calls `POST /webhooks/stripe`.
4. On `checkout.session.completed` the row becomes `paid`. On `checkout.session.expired` it becomes `canceled`.
5. `GET /payments/:id` returns the current status from the database.

### What it covers

| Area          | Details                                         |
| ------------- | ----------------------------------------------- |
| Framework     | NestJS (modules for Prisma, payments, webhooks) |
| Persistence   | Prisma 7 + SQLite (`better-sqlite3` adapter)    |
| Payments      | Stripe Checkout Session (`mode: payment`)       |
| Currency      | BRL, amounts in cents                           |
| Validation    | `class-validator` on create payload             |
| Webhooks      | Signature verification with raw body            |
| Local testing | Stripe CLI forwarding to the webhook route      |

Endpoints:

| Method | Path               | Purpose                                 |
| ------ | ------------------ | --------------------------------------- |
| `POST` | `/payments`        | Create payment + Checkout Session       |
| `GET`  | `/payments/:id`    | Read payment by id                      |
| `POST` | `/webhooks/stripe` | Stripe events (`completed` / `expired`) |

Create body:

```json
{
  "amountCents": 1000,
  "customerEmail": "user@example.com",
  "description": "Order #1"
}
```

`amountCents` is required (minimum 50). Email and description are optional.

Create response:

```json
{
  "id": "clxxxxxxxx",
  "status": "pending",
  "checkoutUrl": "https://checkout.stripe.com/..."
}
```

### Decisions

**Stripe Checkout instead of Payment Intents UI**  
Less code and no PCI surface. Stripe hosts the form; we only store session ids and status.

**SQLite for local/dev**  
Zero ops for a demo API. Schema is portable; swapping to Postgres later is mostly a datasource and adapter change.

**Prisma 7 with `prisma.config.ts`**  
Connection URL lives in config, not in `schema.prisma`. Client uses `@prisma/adapter-better-sqlite3`.

**Status updated only via webhook**  
Trust Stripe events, not the browser hitting a success URL. Success/cancel URLs are redirect targets only.

**Raw body for webhooks**  
Nest is started with `rawBody: true` so `constructEvent` can verify the signature.

**Amounts in cents**  
Matches Stripe’s `unit_amount` and avoids floating-point money bugs.

**Out of scope (on purpose)**  
Auth, refunds, subscriptions, multi-currency, Mercado Pago/PIX, admin UI, retries beyond what Stripe sends.

### Requirements

- Node.js 20+
- npm
- Stripe account (Test mode)
- [Stripe CLI](https://stripe.com/docs/stripe-cli) for local webhooks

### Setup

```bash
npm install
cp .env.example .env
```

Fill `.env`:

```env
DATABASE_URL="file:./dev.db"
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
PORT=3000
SUCCESS_URL=http://localhost:3000/success
CANCEL_URL=http://localhost:3000/cancel
```

Use real Test keys from the [Stripe Dashboard](https://dashboard.stripe.com/test/apikeys). Placeholders like `sk_test_xxx` will be rejected by Stripe.

```bash
npx prisma migrate dev
npx prisma generate
npm run start:dev
```

### Run and test

Keep the API running, then in another terminal forward webhooks:

```bash
stripe login
stripe listen --forward-to localhost:3000/webhooks/stripe
```

Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` and restart Nest if it changed.

Create a payment (PowerShell):

```powershell
$r = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/payments" `
  -ContentType "application/json" `
  -Body '{"amountCents":1000,"customerEmail":"teste@email.com","description":"Pedido teste"}'
$r.checkoutUrl
Start-Process $r.checkoutUrl
```

Or curl:

```bash
curl -X POST http://localhost:3000/payments \
  -H "Content-Type: application/json" \
  -d '{"amountCents":1000,"customerEmail":"teste@email.com","description":"Pedido teste"}'
```

Open the full `checkoutUrl` (do not copy a truncated terminal preview). Pay with test card `4242 4242 4242 4242`, any future expiry, any CVC.

Check status:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/payments/<payment-id>"
```

Expect `"status": "paid"` after `checkout.session.completed` appears in `stripe listen`.

### Project layout

```text
src/
  main.ts
  app.module.ts
  prisma/          # PrismaService + global module
  payments/        # create + get by id
  webhooks/        # Stripe signature + status updates
prisma/
  schema.prisma
  migrations/
prisma.config.ts
```

### Notes

- Without `stripe listen` (or a public webhook endpoint), payments can succeed on Stripe while the local row stays `pending`.
- `SUCCESS_URL` / `CANCEL_URL` do not need real pages for the payment itself to work; they are where the buyer lands after Checkout.

---

## Português - API de PAGAMENTO com STRIPE

### O que é

API de pagamento único em BRL. O cliente não lida com dados de cartão. O Stripe Checkout hospeda a página de pagamento; esta API guarda o registro e o status.

Fluxo:

1. `POST /payments` cria um registro `pending` e uma Checkout Session.
2. O cliente abre o `checkoutUrl` e paga no Stripe.
3. O Stripe chama `POST /webhooks/stripe`.
4. Em `checkout.session.completed` o status vira `paid`. Em `checkout.session.expired`, `canceled`.
5. `GET /payments/:id` devolve o status no banco.

### O que cobre

| Área         | Detalhe                                      |
| ------------ | -------------------------------------------- |
| Framework    | NestJS (Prisma, payments, webhooks)          |
| Persistência | Prisma 7 + SQLite (adapter `better-sqlite3`) |
| Pagamentos   | Stripe Checkout Session                      |
| Moeda        | BRL, valor em centavos                       |
| Validação    | DTO com `class-validator`                    |
| Webhooks     | Assinatura verificada com raw body           |
| Teste local  | Stripe CLI encaminhando eventos              |

Endpoints: criar pagamento, consultar por id, receber webhook do Stripe.

### Decisões

**Checkout em vez de UI própria com Payment Intents**  
Menos código e sem superfície PCI. O formulário fica com o Stripe.

**SQLite no desenvolvimento**  
Sem setup de banco para uma API de demonstração. Trocar por Postgres depois é viável.

**Prisma 7 + `prisma.config.ts`**  
A URL de conexão fica no config. O client usa adapter SQLite.

**Status só via webhook**  
Não confiar no redirect do browser. Success/cancel são só páginas de retorno.

**Valor em centavos**  
Alinha com o Stripe e evita ponto flutuante em dinheiro.

**De propósito fora do escopo**  
Auth, reembolso, assinaturas, multi-moeda, PIX/Mercado Pago, painel admin.

### Como rodar

```bash
npm install
cp .env.example .env
# preencher STRIPE_SECRET_KEY (chave real de teste)
npx prisma migrate dev
npx prisma generate
npm run start:dev
```

Webhook local (outro terminal):

```bash
stripe listen --forward-to localhost:3000/webhooks/stripe
```

Coloque o `whsec_...` em `STRIPE_WEBHOOK_SECRET` e reinicie o Nest. Crie um pagamento, abra a URL completa do Checkout, pague com `4242 4242 4242 4242`, depois consulte `GET /payments/:id` — deve retornar `paid` quando o CLI mostrar `checkout.session.completed`.

### Avisos

- Não versionar `.env`.
- Sem CLI (ou endpoint público), o Stripe pode confirmar o pagamento e o banco local continuar `pending`.
- Não cole a URL truncada do PowerShell; use a propriedade `checkoutUrl` completa.
