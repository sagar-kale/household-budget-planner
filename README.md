# Budget Planner

A full-stack UK household budget planner with Starling Bank statement import, multi-account support, and AI-powered categorisation.

---

## First-time setup

```bash
# 1. Install dependencies (run once from the root)
cd /Users/ocean-macbook/workspace/flow-test
pnpm install

# 2. Set up the database (run once from apps/server)
cd apps/server
npx prisma migrate dev --name init
npx prisma generate
cd ../..
```

---

## Starting the app (every session)

You need **two terminals** — one for the backend, one for the frontend.

### Terminal 1 — Backend (API server)

```bash
cd /Users/ocean-macbook/workspace/flow-test/apps/server
node_modules/.bin/tsx src/index.ts
```

Runs on **http://localhost:3001**

### Terminal 2 — Frontend (React app)

```bash
cd /Users/ocean-macbook/workspace/flow-test/apps/client
pnpm vite
```

Opens on **http://127.0.0.1:5173**

> Use `http://127.0.0.1:5173` (not `localhost:5173`) — macOS routes `localhost` to IPv6 which the browser can't always reach.

---

## Alternatively — run both with one command

```bash
cd /Users/ocean-macbook/workspace/flow-test
pnpm dev
```

This uses Turborepo to start both apps at once. If port 5173 shows "site can't be reached", use the two-terminal approach above instead.

---

## First login

1. Go to **http://127.0.0.1:5173**
2. Click **"Create one"** to register
3. Fill in your name, email, and a password (8+ characters)
4. You'll be logged in automatically with three accounts pre-created:
   - **My Personal** (your personal Starling account)
   - **Wife's Personal** (wife's personal Starling account)
   - **Joint** (joint Starling account)

---

## Importing a Starling Bank statement

1. In the Starling app: **Account → Statements → Export as CSV** (recommended) or Download PDF
2. You can export **1 month or up to 1 year** at once
3. In the app, go to **Import Statement**
4. **Step 1**: Pick which account the statement belongs to
5. **Step 2**: Drag & drop the CSV or PDF file
6. Claude AI extracts and categorises all transactions automatically
7. Review the list, then click **Import**

> **CSV is faster** (~10 seconds). PDF takes longer (~60–90 seconds for a large statement) because Claude reads the whole document.

---

## Pages

| URL | Page |
|-----|------|
| `/` | Dashboard — monthly summary, budget alerts, spending chart |
| `/transactions` | All transactions with pagination (25 per page) |
| `/budgets` | Budget progress per category |
| `/analytics` | Spending trends and charts |
| `/import` | Import Starling Bank statement (CSV or PDF) |
| `/settings` | Set/edit/delete budget limits per category |
| `/accounts` | Manage accounts (add, rename, recolour, delete) |
| `/ai-chat` | Chat with Claude AI about your finances |

---

## Account filter

The header shows **All / My Personal / Wife's Personal / Joint** pills. Clicking one filters the dashboard, transactions, and analytics to that account only. Budgets always show household-wide totals across all accounts.

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 6, TanStack Router v1, TanStack Query v5, Redux Toolkit, Tailwind CSS |
| Backend | Express 5, TypeScript, Prisma 5.22, SQLite |
| AI | Anthropic Claude claude-sonnet-4-6 (`@anthropic-ai/sdk`) |
| Tooling | pnpm workspaces, Turborepo |

---

## Database

- File location: `apps/server/prisma/dev.db`
- To wipe all transactions and start fresh:
  ```bash
  cd apps/server
  npx prisma db execute --stdin <<< "DELETE FROM Transaction;"
  ```
- To fully reset the database (deletes all users too):
  ```bash
  cd apps/server
  rm prisma/dev.db
  npx prisma migrate dev --name init
  ```

---

## Environment variables

File: `apps/server/.env`

```env
NODE_ENV=development
PORT=3001
JWT_SECRET=budget-planner-dev-secret-2026
JWT_EXPIRES_IN=7d
DATABASE_URL="file:./dev.db"
ANTHROPIC_API_KEY=your-key-here
```
