# Houston Electron Microscopy

Angular marketing website with a customer portal and a Node.js / SQLite API.
Requires Node.js 24+ and installed frontend dependencies (`npm install`).

## Development

One command starts both the Angular dev server and the API:

```sh
npm run dev
```

Open http://localhost:3000. One Node server on that port serves both the site and `/api`, the same way `npm start` does; there is no separate API port. Angular rebuilds the site into `.dev-dist` whenever a file changes: reload the browser to see the change. Set `PORT` to use another port. The portal is at `/portal`.

## Production

```sh
npm run build
npm start
```

`npm start` runs one Node process that serves the built site from `dist/houston-em` and the `/api` endpoints on the same port. It listens on `PORT` (default 3000) and `HOST` (default `0.0.0.0`), runs with `NODE_ENV=production` (no test account, secure cookies), and stores SQLite in `DATA_DIR`, else `POCKETBAY_DATA_DIR`, else `server/data`.

SQLite is initialized automatically at `server/data/portal.sqlite`. Set `DATA_DIR` to change its directory. Private reports are stored as BLOBs in SQLite and are never served from the public folder. Back up the database using SQLite's backup tools (including WAL handling); do not copy a live database file alone.

### PostgreSQL or MySQL

Set `DATABASE_URL` to use a database server instead of SQLite: `postgres://user:pass@host:5432/db` (schema `DATABASE_SCHEMA`, default `houstonem_demo`) or `mysql://user:pass@host:3306/db` (tested on MySQL 8; MySQL 5.7 and MariaDB should also work). Without `DATABASE_URL`, the variables `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD` (or `DB_PASS`) select MySQL. Tables are created on startup; `npm run db:init` does the same on its own. `npm run db:export-mysql` copies PostgreSQL data to MySQL. For cPanel hosting such as GoDaddy, see [DEPLOY-GODADDY.md](DEPLOY-GODADDY.md).

## Customer and report management

Accounts are provisioned by the laboratory; there is no public self-registration. In local development, API startup automatically creates the test customer `test` / `test` if missing. It is not auto-created when `NODE_ENV=production`; remove the test account before using a development database in production. Supply a unique password with at least 12 characters via the environment. To avoid writing a password into shell history, read it interactively first (zsh):

```sh
read -s 'CUSTOMER_PASSWORD?New client password: '
export CUSTOMER_PASSWORD
npm run portal:manage -- customer client@example.com "Client Name" "Client Company"
unset CUSTOMER_PASSWORD
npm run portal:manage -- subscribe client@example.com "SEM / EDS Analysis" "Monthly laboratory service" 2027-01-01
npm run portal:manage -- report client@example.com "Material characterization" "SAMPLE-001" "SEM / EDS" /absolute/path/report.pdf
```

Reports must be PDFs up to 25 MB. Subscriptions describe laboratory service agreements; billing and automatic payment collection are not implemented. Customers can search their own reports and download published PDF files. Empty accounts show an empty state, never sample data.

## Security and deployment

Passwords use salted scrypt hashes. Session tokens are random, stored hashed in SQLite, expire after eight hours, and use HttpOnly / SameSite cookies. API queries enforce ownership for all customer data and downloads. Login attempts are limited per connection IP in memory. Use an edge rate limiter for deployments with multiple instances or a reverse proxy.

For deployment, build Angular, serve its output with SPA fallback, and reverse proxy `/api` to this API on the same origin. Set `NODE_ENV=production`, `APP_ORIGIN=https://your-domain`, and use HTTPS so Secure cookies work. The API binds to loopback by default. The Angular dev server is for local development. No CORS wildcard is enabled.

Account provisioning, subscription changes and PDF publishing use the management CLI for this version. An administrator web interface, password reset email workflow, billing and report notifications are not implemented.

## Verification

```sh
npm run test:api
npm run build
```

To run the database tests against MySQL and PostgreSQL too, point them at disposable test databases (they drop their tables first):

```sh
MYSQL_TEST_URL=mysql://user:pass@127.0.0.1:3306/hem_test \
POSTGRES_TEST_URL=postgres://user:pass@localhost:5432/db npm run test:api:all
```

API integration tests cover login, private downloads, cross-customer isolation, logout, expired sessions, invalid origins and login throttling.

## Local AI customer assistant (Ollama)

The floating assistant calls the backend `POST /api/chat`, which uses the local Ollama `/api/chat` endpoint. No hosted API key or API credit is needed. The default model is `llama3.2:latest`. Only a loopback Ollama address is accepted; cloud-tagged models are rejected.

```sh
ollama serve
# In another terminal, if the model is not already installed:
ollama pull llama3.2
npm run dev
```

If the Ollama desktop app already serves port 11434, do not start another `ollama serve` process. Model download requires network access; inference uses the installed model on the backend computer.

Optional `.env.local` settings (the API startup reads this ignored file):

```env
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2:latest
```

To switch models, first install the model using `ollama pull`, then change `OLLAMA_MODEL` and restart the API. The frontend waits up to 125 seconds, allowing for the backend's 120-second generation/load timeout. Generation is limited to 700 tokens and an 8192-token context. Local inference speed and answer quality depend on the installed model and hardware. No chat history is persisted in SQLite; the browser retains the current conversation in memory.

Public mode uses laboratory knowledge. Account mode is explicit opt-in and checks the current login before passing only the customer's own subscription and report metadata to the local model. Report files, passwords and other customers' records are excluded. Each account-mode question uses fresh context; changing modes clears the visible conversation. The assistant cannot place orders, collect payment or send emails. Confirm quotes, findings and sample handling with the lab.

Hosted-provider keys are unused and have been removed from the local configuration. In deployment, Ollama must run on the same host as the backend (localhost means the backend computer, not each visitor's computer). Keep Ollama bound to loopback; only the application backend should expose chat to customers.

Tests use mocked Ollama responses and need no installed model. They cover request format, conversation history, account isolation, validation, timeouts, missing models and rate limits.

## Laboratory services and quotes

`/services` organizes the laboratory's catalog by testing category and supports keyword search. Each service detail includes sample guidance and expected deliverables. **Prices are not shown to customers**: the lab negotiates pricing by email, so every service shows a "Quote by email" call to action instead. Internal reference rates are still kept in `src/app/data/service-pricing.ts` (the `startingUsd` value also marks which services can be requested on their own; gold sputtering is included with eligible SEM work).

The **Email us for a quote** button on a service detail opens an email draft to the lab with the service and quantity filled in. The contact form link carries the same details into the contact page.

### Online quote requests

Open a service detail, set the sample quantity if applicable, and select **Send a quote request online**. This reuses an active client session or automatically creates a randomly named guest account. The customer supplies a real contact email and sample/testing notes. Guests can view their requests from the same browser for up to 30 days while their session cookie is present. The server records the request in SQLite with an internal reference estimate from the catalog rates, for the lab's use only. The customer API and Client Portal never return prices. The request starts as **Awaiting lab confirmation** and appears under **My orders** in the Client Portal. The lab emails the quote, then confirms the scope and payment offline. No online payment or automatic email is sent.

The `/shop` URL redirects to `/services`. Existing accessory orders remain visible for their owners and can still be managed; new accessory orders are no longer accepted. After updating the code, restart the server (`npm run dev` or `npm start`) so the service-order table is created in the existing database.

```sh
npm run portal:manage -- orders
npm run portal:manage -- order-status HEM-order-id "Confirmed - awaiting payment"
npm run portal:manage -- order-status HEM-order-id "Fulfilled"
# Or cancel a pending or confirmed order:
npm run portal:manage -- order-status HEM-order-id "Cancelled"
```

Only mark an order fulfilled after manual payment and fulfillment checks. Cancelling a historical accessory order still releases its reserved stock.

### Administration dashboard

Create a dedicated administrator on the server using the same SQLite data directory as the running application. For example, on PocketBay use `DATA_DIR=/data`. Provide `CUSTOMER_PASSWORD` securely in the process environment (12–256 characters), then run:

```sh
npm run portal:manage -- admin-create admin@example.com "Lab Administrator"
```

Sign in through the Client Portal with an administrator account; it opens `/admin` directly. With `npm run dev` the local-only administrator is `admin` with the administrator password (see DEPLOY-GODADDY.md, "Built-in administrator"), and `test / test` remains a regular customer. Production does not create the default development administrator. Select a customer name to see their subscriptions, report files and orders. The dashboard provides searchable customer and order lists. In a customer record, administrators can add an active subscription, upload a PDF report (up to 25 MB, published immediately), or update an order status. The same order controls are available in the Orders list. Updates use the existing order lifecycle and do not charge a card or send email. Customers and guests cannot call the admin API. There is no default administrator, and password hashes and session tokens are excluded from dashboard responses.

### Isolated PocketBay test deployment

Include the marker file `deploy/pocketbay-demo.enabled` **only** in the isolated test project's deployment archive. This starts a separate SQLite database at `/data/demo/portal.sqlite` on PocketBay (or `server/data/demo/portal.sqlite` locally) and seeds `admin` (administrator password) and `test/test`. It never uses `DATA_DIR` or the normal database path in this mode. Do not upload production databases or use real customer information in the test project. Standard deployments do not include the marker.
