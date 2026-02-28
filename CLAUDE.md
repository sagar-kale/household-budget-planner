# Budget Planner — Claude Context

Full-stack UK household budget planner. Starling Bank CSV/PDF import, multi-account support, AI-powered categorisation and chat.

---

## Quick Start

```bash
# First-time setup (run once)
cd /Users/ocean-macbook/workspace/flow-test
pnpm install
cd apps/server && npx prisma migrate dev --name init && npx prisma generate && cd ../..

# Every session — two terminals
# Terminal 1: Backend
cd apps/server && node_modules/.bin/tsx src/index.ts    # → http://localhost:3001

# Terminal 2: Frontend
cd apps/client && pnpm vite                              # → http://127.0.0.1:5173
```

> Always use `http://127.0.0.1:5173` — macOS routes `localhost` to IPv6 which can fail in browser.

---

## Architecture Overview

```
flow-test/                    ← monorepo root (pnpm workspaces + Turborepo)
├── apps/
│   ├── client/               ← React 19 + Vite 6 + TanStack Router + Redux
│   └── server/               ← Express 5 + Prisma 5.22 + SQLite
└── packages/
    └── shared/               ← TypeScript types shared across apps
```

**Frontend** `apps/client/` runs on port 5173. Proxies `/api/*` → `localhost:3001`.
**Backend** `apps/server/` runs on port 3001. JWT auth. All data isolated by `householdId`.
**Database** `apps/server/prisma/dev.db` — SQLite file.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 6, TanStack Router v1, TanStack Query v5, Redux Toolkit, Tailwind CSS, shadcn/ui, Recharts, react-markdown, sonner |
| Backend | Express 5, TypeScript, Prisma 5.22, SQLite |
| AI | Anthropic Claude `claude-sonnet-4-6` (`@anthropic-ai/sdk`) — streaming only |
| Tooling | pnpm workspaces, Turborepo 2.8 |

---

## Database Schema (Prisma)

**Models:**
- **User** — `id, email (unique), name, passwordHash, createdAt`
- **Household** — `id, name, userId` — the financial unit; all data is scoped here
- **Account** — `id, name, type (PERSONAL|JOINT), color, householdId` — bank accounts
- **Category** — `id, name, icon, color, type (INCOME|EXPENSE), isSavings (Boolean, default false), householdId`
- **Transaction** — `id, amount, description, date, type, tags (JSON string), categoryId, accountId?, householdId`
- **Budget** — `id, amount, month, year, categoryId, householdId` — unique per (categoryId, month, year, householdId)
- **AISummary** — `id, month, year, content, insights (JSON), householdId`
- **ImportLog** — `id, filename, transactionCount, status, accountId?, householdId, createdAt`

**Key constraints:**
- Account names unique per household
- Budget limits unique per (category, month, year, household)
- `tags` on Transaction is stored as a JSON string, parsed on every response

---

## Backend — Server (`apps/server/src/`)

### Entry Point
`src/index.ts` — Express app, CORS, routes mounted:

| Mount | File |
|-------|------|
| `/api/auth` | `routes/auth.ts` |
| `/api/accounts` | `routes/accounts.ts` |
| `/api/transactions` | `routes/transactions.ts` |
| `/api/budgets` | `routes/budgets.ts` |
| `/api/categories` | `routes/categories.ts` |
| `/api/analytics` | `routes/analytics.ts` |
| `/api/ai` | `routes/ai.ts` |
| `/api/import` | `routes/import.ts` |

### Auth Flow (JWT)
- `POST /api/auth/register` — validates email/name/password, bcrypt hash (cost 12), creates User + Household + 16 default categories + 3 default accounts, returns `{token, user}`
- `POST /api/auth/login` — bcrypt compare, returns `{token, user}`
- JWT payload: `{userId, householdId}`, secret from `env.JWT_SECRET`, expires `env.JWT_EXPIRES_IN` (7d)
- `middleware/auth.ts` — verifies Bearer token, sets `req.userId` + `req.householdId`

### API Endpoints

**Accounts** (`routes/accounts.ts`)
- `GET /api/accounts` — list all for household
- `POST /api/accounts` — create `{name, type, color?}` — validates unique name per household
- `PUT /api/accounts/:id` — update `{name?, color?}`
- `DELETE /api/accounts/:id` — blocks deletion if transactions exist

**Categories** (`routes/categories.ts`)
- `GET /api/categories` — list all (sorted by type, then name)

**Transactions** (`routes/transactions.ts`)
- `GET /api/transactions` — paginated; query: `month, year, accountId, page, pageSize` → `{data[], total, page, pageSize}`
- `POST /api/transactions` — create `{amount, description, date, type, categoryId, tags?, accountId?}`
- `PUT /api/transactions/:id` — update any field
- `DELETE /api/transactions/:id` — delete single
- `DELETE /api/transactions/all` — wipe all for household

**Budgets** (`routes/budgets.ts`)
- `GET /api/budgets` — query: `month, year` → budgets with `spent` calculated
- `POST /api/budgets` — upsert `{amount, categoryId, month, year}`
- `PUT /api/budgets/:id` — update `{amount}`
- `DELETE /api/budgets/:id`

**Analytics** (`routes/analytics.ts`)
- `GET /api/analytics/summary` — query: `month, year, accountId?` → `{totalIncome, totalExpenses, savingsTransfers, netSavings, savingsRate, byCategory[]}`
- `GET /api/analytics/trends` — query: `months (1-24, default 6), accountId?` → `[{month, year, income, expenses, savings}]`
- `GET /api/analytics/annual` — query: `year, accountId?` → full year aggregate `{year, totalIncome, totalExpenses, netSavings, savingsRate, byCategory[], monthly[]}`

**AI** (`routes/ai.ts`)
- `POST /api/ai/summary` — body: `{month?, year?}` → 3-paragraph financial summary
- `POST /api/ai/insights` — → `AIInsight[]` (warning|info|success per category)
- `POST /api/ai/recommendations` — → `{summary, recommendations[]}` using 50/30/20 rule
- `POST /api/ai/chat` — body: `{message, history[], accountId?}` → strict budget-only chatbot reply; context filtered to the specified account (or all accounts if omitted)

**Import** (`routes/import.ts`)
- `POST /api/import/statement` — multipart, field `file`, optional `accountId`
  - CSV → `parseStarlingCSV()` + `categoriseTransactions()`
  - PDF → `extractTransactionsFromPDF()` (Claude vision) + `categoriseTransactions()`
  - Stores extracted transactions in server-side staging store (in-memory `Map<sessionId, StagedImport>`, 30-min TTL)
  - Returns `{sessionId, transactions[], filename, count}`
- `POST /api/import/confirm` — body: `{sessionId, accountId?}`
  - Retrieves staged transactions by sessionId, bulk-inserts via `prisma.transaction.createMany()`, deletes session
  - Returns `{count}` — client sends only a UUID, payload is tiny regardless of transaction count

### Services

**`services/pdf-import.service.ts`** — Core import logic:
- `extractTransactionsFromPDF(buffer, householdId, accountId?)` — streams PDF to Claude as base64 document; extracts date/description/amount/type/rawType
- `parseStarlingCSV(csvText)` — parses Starling Bank CSV; columns: Date (DD/MM/YYYY), Counter Party, Reference, Type, Amount (GBP negative=expense), Balance
- `categoriseTransactions(transactions, categories)` — batches 50 at a time to Claude; returns with `suggestedCategoryId` + `suggestedCategoryName`
- **CRITICAL**: All Claude calls use `.stream().finalText()` — blocking `.create()` causes socket timeout on large PDFs

**`services/analytics.service.ts`** — `getMonthlySummary()`, `getTrends(months)`, `getAnnualSummary(year)`
- `CategorySummary` includes `categoryIcon` field
- `getMonthlySummary` excludes `isSavings=true` transactions from `totalExpenses`; returns them separately as `savingsTransfers`
- `netSavings = totalIncome - totalExpenses` (savings transfers are NOT in totalExpenses)
- `getAnnualSummary` returns `monthly[]` with `{month, year, income, expenses, savings}` field names (not `totalIncome` etc.)

**`services/ai.service.ts`** — All AI features using Claude Sonnet 4.6 streaming
- `chat(householdId, message, history, accountId?)` — optional `accountId` filters all DB queries to that account
- Builds rich DB context before each call:
  - Finds most recent transaction date (filtered by accountId if set) → anchors 6-month lookback from there
  - Fetches: accounts, 6 monthly summaries, budget limits for most recent month, last 50 transactions
  - Strict system prompt: ONLY answer about personal finances; decline off-topic; always use £; cite actual numbers/dates; states the data scope (account name or "all accounts")
  - Slices `history` to last 10 messages to keep context window manageable

### Middleware
- `middleware/auth.ts` — JWT verify, sets `req.userId` / `req.householdId`
- `middleware/validate.ts` — Zod schema validation, returns 400 with field errors
- `middleware/upload.ts` — Multer memory storage (no disk), 10MB limit, accepts PDF + CSV. Uses `upload.any()` (not `upload.single()`) to avoid "Unexpected field" errors

### Configuration
- `config/env.ts` — Zod-validated env: `NODE_ENV, PORT (3001), JWT_SECRET, JWT_EXPIRES_IN (7d), DATABASE_URL, ANTHROPIC_API_KEY`
- `db/prisma.ts` — Singleton Prisma client with global caching

---

## Frontend — Client (`apps/client/src/`)

### Routing (TanStack Router)
`routeTree.gen.ts` is **auto-generated** by `@tanstack/router-vite-plugin` — **never edit manually**.

Route protection in `routes/__root.tsx`:
```ts
const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
if (!isAuthenticated && !isAuthPage) throw redirect({ to: '/login' });
if (isAuthenticated && isAuthPage) throw redirect({ to: '/' });
```

**Public routes:** `/login`, `/register`

**Protected routes:**

| Path | Component | Description |
|------|-----------|-------------|
| `/` | `index.tsx` | Dashboard: KPI cards, spending pie, budget alerts, recent transactions, spending trend (3M/6M/12M toggle) |
| `/transactions` | `transactions.tsx` | Paginated list, filter by month/year/account |
| `/analytics` | `analytics.tsx` | Month/Year toggle; KPI strip; spending pie; trend chart (3M/6M/12M); Year mode shows full-year aggregate + monthly breakdown chart with own year picker |
| `/import` | `import.tsx` | Step 1: pick account → Step 2: upload CSV/PDF → Step 3: review → confirm |
| `/settings` | `settings.tsx` | Set/edit/delete budget limits per category; copy from prev month |
| `/accounts` | `accounts.tsx` | Add/rename/recolour/delete accounts |
| `/ai-chat` | `ai-chat.tsx` | Chat with Claude; respects active account filter; AI responses rendered with `react-markdown`; header pill shows active account scope |

### Redux Store (`app/store.ts`)

Five slices:

| Slice | State | Key Actions |
|-------|-------|-------------|
| `authSlice` | `{user, token, isAuthenticated}` | `setCredentials`, `logout` — persists to localStorage |
| `uiSlice` | `{sidebarOpen, activeMonth, activeYear, theme}` | `setActiveMonth`, `toggleSidebar` |
| `chatSlice` | `{history[], isLoading, currentMessage}` | `addMessage`, `clearHistory` |
| `accountSlice` | `{accounts[], activeAccountId}` | `setAccounts`, `setActiveAccount` |
| `importSlice` | `{step, transactions[], filename, sessionId, error, selectedAccountId}` | `setUploading`, `setReviewing`, `setDone`, `reset`, `setError`, `setSelectedAccount` |

Import step values: `'idle' | 'uploading' | 'reviewing' | 'done'`

**Import flow:** upload → server stores in staging store → returns `sessionId` → Redux stores `sessionId` → user reviews → confirm sends only `{sessionId}` to server → server bulk-inserts. This avoids 413 errors regardless of transaction count.

### API Client (`lib/api.ts`)
- Axios instance, `baseURL` from `VITE_API_URL` (default: localhost:3001)
- Request interceptor: adds `Authorization: Bearer <token>` from Redux store
- Response interceptor: dispatches `logout()` on 401

### Utilities (`lib/utils.ts`)
- `cn()` — Tailwind class merging (clsx + tailwind-merge)
- `formatCurrency(n)` — GBP formatting (£)
- `formatDate(d)` — date formatting
- `getMonthName(m)` — month number → name

### Layout Components
- `components/layout/AppShell.tsx` — sidebar + header + `<Outlet />` + `<Toaster />` (sonner, bottom-right)
- `components/layout/Sidebar.tsx` — fixed nav, 7 items; Import link shows spinner + "Processing…" when `importStep === 'uploading'`
- `components/layout/Header.tsx` — month navigator, account selector, user/logout
- `components/layout/AccountSelector.tsx` — "All / My Personal / Wife's Personal / Joint" pills; fetches accounts on mount, syncs to `accountSlice`

### Feature Components
- `components/import/DropZone.tsx` — react-dropzone, accepts `.pdf` + `.csv`, 10MB max
- `components/import/ReviewTable.tsx` — paginated 25/page, shows extracted transactions
- `components/charts/SpendingPieChart.tsx` — Recharts donut chart; no inline labels; center shows total or hovered category; scrollable legend; slices <2% grouped into "Other"
- `components/charts/TrendLineChart.tsx` — Recharts line, 3 lines: income/expenses/savings; £ Y-axis; smart date labels (Sep 25 for >12 months, Sep 2025 for ≤12)

### UI Components (`components/ui/`)
shadcn/ui components: `button`, `card`, `input`, `badge`

---

## Shared Types (`packages/shared/src/index.ts`)

Key interfaces:
- `Account` — `{id, name, type: 'PERSONAL'|'JOINT', color, householdId}`
- `Category` — `{id, name, icon, color, type: 'INCOME'|'EXPENSE', isSavings?: boolean, householdId}`
- `Transaction` — `{id, amount, description, date, type, tags, categoryId, accountId?, householdId}`
- `Budget` — `{id, amount, spent, month, year, categoryId, householdId}`
- `ExtractedTransaction` — `{date, description, amount, type, suggestedCategoryId?, suggestedCategoryName?, accountId?}`
- `PaginatedResponse<T>` — `{data: T[], total, page, pageSize}`
- `MonthlySummary` — `{totalIncome, totalExpenses, savingsTransfers, netSavings, savingsRate, byCategory[]}`
- `AIInsight` — `{type: 'warning'|'info'|'success', title, description, categoryId?}`
- `ImportStatementResponse` — `{sessionId: string, transactions: ExtractedTransaction[], filename, count}`

---

## Critical Implementation Notes

### Claude API — Always Stream
```ts
// CORRECT — keeps connection alive on large PDFs
const text = await client.messages.stream({ ... }).finalText();

// WRONG — times out after ~45s on large files
const msg = await client.messages.create({ ... });
```

### Multer — Use upload.any()
```ts
// CORRECT — accepts any field name
router.post('/statement', upload.any(), ...)
// Retrieve: const file = (req.files as Express.Multer.File[])?.[0];

// WRONG — throws "Unexpected field" if field name doesn't match exactly
router.post('/statement', upload.single('pdf'), ...)
```

### Stale Server Processes
If server changes don't take effect, check for stale process:
```bash
lsof -i :3001          # Check what's on port 3001
pkill -9 -f "src/index.ts"   # Force kill tsx process
```

### Vite on macOS — Use IPv4
`vite.config.ts` must have `host: '127.0.0.1'` — without it Vite binds to `::1` (IPv6) and browser gets "site can't be reached".

### TanStack Router
Routes are auto-generated. When adding a new route file in `src/routes/`, the plugin rebuilds `routeTree.gen.ts` on next Vite hot reload. Never edit `routeTree.gen.ts`.

### Pagination
All paginated endpoints return `{data[], total, page, pageSize}`. Default: page 1, pageSize 25, max 100.

### Multi-tenancy
Every DB query must filter by `householdId` from the JWT token. Never query across households.

### Tags
Transaction `tags` field is stored as a JSON string in SQLite. Always `JSON.parse(t.tags || '[]')` when reading, `JSON.stringify(tags)` when writing.

### AI Chat — Context Anchoring
The `chat()` function in `ai.service.ts` finds the most recent transaction date first, then builds a 6-month lookback from that date (not from `new Date()`). This is critical: if imported data is from 2025 but today is Feb 2026, a `new Date()` anchor would return empty summaries.

### Bulk Transactions — Avoid Promise.all on SQLite
Never use `Promise.all` for concurrent SQLite writes — it causes "database is locked" errors. Use `prisma.transaction.createMany()` for any bulk insert.

### Dashboard Empty States
Dashboard has two distinct empty states checked via `allTimeTotal` query (no month/year filter):
- No data ever → shows "Import Bank Statement" button
- No data this month → shows "navigate to another month" hint

### Savings Transfer — isSavings Flag
`Savings Transfer` category has `isSavings = true` in the DB. Analytics excludes these from `totalExpenses` and returns them in `savingsTransfers` so the Saved KPI and savings rate reflect real budget discipline, not account-to-account transfers.
- After a schema migration, run: `UPDATE Category SET isSavings=1 WHERE name='Savings Transfer';` to fix existing rows
- The dashboard Saved card shows a sub-line "🏦 £X to savings" when savingsTransfers > 0

---

## Environment Variables

**`apps/server/.env`:**
```env
NODE_ENV=development
PORT=3001
JWT_SECRET=budget-planner-dev-secret-2026
JWT_EXPIRES_IN=7d
DATABASE_URL="file:./dev.db"
ANTHROPIC_API_KEY=your-key-here
```

---

## Default Data (Created on Registration)

**Default categories (16 total):**
- Income (4): Salary, Freelance, Benefits, Other Income
- Expense (12): Rent/Mortgage, Groceries, Eating Out, Transport, Utilities, Subscriptions, Shopping, Health, Entertainment, Holidays, Personal Care, Savings Transfer *(isSavings=true)*

**Default accounts (3):**
- My Personal (PERSONAL)
- Wife's Personal (PERSONAL)
- Joint (JOINT)

---

## Database Operations

```bash
# View DB in browser
cd apps/server && npx prisma studio

# Wipe all transactions (keep users/accounts)
cd apps/server && npx prisma db execute --stdin <<< "DELETE FROM Transaction;"

# Full reset (deletes everything)
cd apps/server && rm prisma/dev.db && npx prisma migrate dev --name init

# After schema changes
cd apps/server && npx prisma migrate dev --name <description> && npx prisma generate
```

---

## Project Conventions

- **Currency**: GBP (£) — UK-based user with Starling Bank
- **Dates**: ISO 8601 (`YYYY-MM-DD`) in DB and API; Starling CSV uses DD/MM/YYYY (parsed on import)
- **Amounts**: Always positive numbers; `type` field determines INCOME vs EXPENSE
- **Package manager**: `pnpm` (not npm, not yarn)
- **Prisma version**: Pinned at `5.22` — Prisma 7 requires breaking adapter migration for SQLite
- **All AI calls**: `claude-sonnet-4-6` model, streaming via `.stream().finalText()`
- **Auth**: JWT in Authorization header; stored in Redux + localStorage; 7-day expiry
- **Error format**: `{message: string, errors?: {field: string[]}}` — 400 for validation, 401 for auth, 404 for not found, 500 for server errors
