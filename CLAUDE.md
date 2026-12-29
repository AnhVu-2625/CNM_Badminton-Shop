# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Badminton shop: Laravel 13 API (`backend/`), React 19 + TypeScript + Vite SPA (`frontend/`), PostgreSQL. A 5-person course project split into 14 modules with one owner each. User-facing text, docs and commit subjects are in Vietnamese; code and code comments are in English.

Not all 14 modules are implemented. Several have only an empty `routes.tsx` / `Routes/api.php`, which is scaffolding and not a finished feature. `TODO.md` is the only place progress is tracked; module specs are in `docs/features/<nn-module>/README.md`, with API contracts and test evidence in that folder's `docs/`.

## Commands

Run from the repo root unless noted.

### Database and API (Docker)

`backend/vendor` needs PHP >= 8.4.1. If the host PHP is older, run every `php`/`composer` command through the `php` container.

```powershell
# First time: creates .env and backend/.env, installs Composer deps, migrates, seeds
powershell -NoProfile -File scripts/Start-Database.ps1 -Seed
# After pulling dependency or migration changes (-Seed can reset sample stock, so omit it)
powershell -NoProfile -File scripts/Start-Database.ps1

docker compose --profile app up -d --build api                              # API on :8000
docker compose --profile tools run --rm php php artisan migrate --force     # any artisan command
```

PostgreSQL is on `127.0.0.1:5433`, Adminer on `:8081`. `docker compose down -v` deletes the data.

### Backend tests

**The `php` service injects the development PostgreSQL connection, which overrides `phpunit.xml`. Module tests use `RefreshDatabase`, so running them there without overriding the environment wipes the dev database.** Always pass the SQLite settings:

```powershell
docker compose --profile tools run --rm --no-deps -e APP_ENV=testing -e DB_CONNECTION=sqlite -e DB_DATABASE=:memory: php php artisan test
# One module: append  app/Modules/Orders
# One test:   append  --filter=test_method_name
```

With a suitable host PHP, `cd backend; php artisan test app/Modules/Orders` uses in-memory SQLite. In both cases run `php artisan config:clear` first if `backend/bootstrap/cache/config.php` exists, because cached config also bypasses the test settings.

Code must work on both SQLite (tests) and PostgreSQL (real); see `ReportPeriod::shopDay()` for driver-specific SQL. Format PHP with `vendor/bin/pint`.

`tests/Feature/ModuleArchitectureTest.php` hard-codes the number of API routes (39). It is known to fail on branches that add routes; as a shared file, it gets updated in an integration PR.

### Frontend (in `frontend/`)

```powershell
npm ci
npm run dev        # real API; needs .env copied from .env.example. Open http://localhost:5173 (the CORS origin), not 127.0.0.1
npm run dev:demo   # no backend, browser-stored sample data, http://127.0.0.1:5173
npm run build      # tsc -b + vite build; this is the type check
npm run lint       # oxlint
node --test "src/modules/*/tests/*.test.mjs"                  # all tests
node --test src/modules/orders/tests/orderLogic.test.mjs     # one file
```

Tests use Node's built-in runner and import `.ts` files directly, so keep testable logic in plain `services/*Logic.ts` files without JSX or Vite-only APIs.

Sample accounts (seeded DB and demo): `admin`, `staff`, `customer`, password `Password@123`.

### Module checks

```powershell
python scripts/check-module-structure.py
python scripts/check-module-ownership.py --member TV3 --worktree           # uncommitted files
python scripts/check-module-ownership.py --member TV3 --base origin/main   # commits on the branch
```

Pass `--base`: the default, `origin/Demo_Badminton_Shop`, is an old branch and reports hundreds of unrelated files.

## Module ownership

`config/module-ownership.json` maps each module to its member (TV1–TV5) and folders. Work inside the owner's three folders: `backend/app/Modules/<Module>/`, `frontend/src/modules/<module>/`, `docs/features/<nn-module>/`. Everything else (`frontend/src/shared`, `frontend/src/app`, root config, dependencies and lockfiles, `backend/database`) is shared and changes only in a coordinated integration PR. Details: `docs/TEAM-WORKFLOW.md`.

Historical migrations in `backend/database/migrations/` are frozen. Add new ones to the module's `Database/Migrations/`, with timestamps that respect foreign-key order.

## Architecture

### Auto-discovery

Adding a file at the expected path is enough; do not register modules by hand.

- Backend: `routes/api.php` loads every `Modules/*/Routes/api.php` under `/api/v1`. `ModuleServiceProvider` loads module migrations and Blade views (namespace is the lowercase module name, e.g. `email::`). `DatabaseSeeder` runs the shared fixtures, then each `ModuleSeeder`.
- Frontend, through `import.meta.glob`: `routes.tsx` (exports `routes`), `management.tsx` (exports `management`), `demo/handler.ts` (exports `handler`), `demo/management-seed.ts` (exports `seed`). The exception is `services/managementActions.ts`, which is imported explicitly in `shared/management/context.tsx`.

### Two frontend modes

`demoMode` is `import.meta.env.MODE === "demo"`. The two modes have separate admin UIs:

- **Real mode**: pages call `services/api.ts` (axios, Bearer token plus `X-Cart-Token`). Staff pages are ordinary routes such as `/admin/orders`, wrapped in `Guard` + `AdminLayout`, and are registered only when `!demoMode`.
- **Demo mode**: the same axios client uses `demoAdapter`, which tries each module's `handler` until one returns a response (`undefined` means not handled). `/admin/*` and `/employee/*` render the `ManagementWorkspace`, built from each module's `management.tsx` and `*Panel.tsx` pages over localStorage state.

A change to an endpoint used by the storefront usually needs a matching change in the module's `demo/handler.ts`. Demo results do not count as evidence that a feature works.

### Auth and permissions

Sanctum bearer tokens. The `role:` middleware checks `ADMIN`, `EMPLOYEE` or `CUSTOMER`; every `admin/*` route must carry `auth:sanctum` and `role:ADMIN,EMPLOYEE` (enforced by the architecture test). Finer rules, such as admin-only actions, locked accounts and employee permissions like `manage_orders`, are checked inside the module (e.g. `OrderAccess`, `ReportRequest`). `User` keeps the morph name `App\Models\User` through a morph map so existing tokens stay valid.

### Order flow (CartCheckout → Orders → Inventory / Promotions / Reports)

- `PricingService` is the only place totals are computed, in whole VND. The client's `expected_total` is only compared, to detect price changes, and never charged.
- `CheckoutService::place()` runs in one transaction: lock the cart, check the idempotency key, lock inventory rows in id order, then create the order, stock transactions and coupon use. `release()` returns stock based on the `StockTransaction` ledger, so repeating it does not return stock twice.
- `OrderWorkflow` is the only place that changes an order after checkout. It re-reads the order under a row lock and writes an `OrderHistory` entry. Do not set `status` elsewhere.
- `OrderPlaced` and `OrderStatusChanged` are dispatched after commit inside `rescue()`, so a failing listener cannot break an order. They are the integration points for email (M11) and refunds (M05); there are no listeners yet.
- `PaymentOptions` offers Stripe only once a route named `payments.stripe.session` exists and the Stripe secret is configured.
- Expected business failures throw `CartException` / `OrderException`, which render as `{code, message}`. The frontend branches on `code` and displays `message`.

### Time

Timestamps are stored in UTC (`config/app.php` is fixed to UTC; `APP_TIMEZONE` in `.env` has no effect). Date filters and reports use Vietnam days; use `ReportPeriod` instead of comparing raw dates.

## Deployment

- `compose.neon.yaml` runs the API against the shared Neon database. It is standalone; do not combine it with `compose.yaml`. Never run seeds, `migrate:fresh` or tests against Neon.
- `render.yaml` + `docker/web/` build one image serving both the SPA and the API, deployed from branch `my`. It uses `QUEUE_CONNECTION=sync`, with no worker or scheduler.

## Note on `backend/CLAUDE.md`

`backend/CLAUDE.md` and `backend/AGENTS.md` are the stock Laravel Boost bootstrap text asking to install PHP and Boost. `laravel/boost` is already in `composer.json`, and this project runs PHP through Docker, so do not run those installers unless the user asks.
