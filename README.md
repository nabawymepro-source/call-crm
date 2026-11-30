# Call CRM

A web CRM for a sales team that logs calls to companies. Managers see per-person activity, interested companies and reports. Works in desktop and mobile browsers, in Arabic (RTL) and English.

Stack: Next.js 16 (App Router, server actions), TypeScript, Tailwind, PostgreSQL with Prisma 7, Vitest.

## Run locally

```bash
npm install
cp .env.example .env
npm run db:local
```

`npm run db:local` starts Prisma's local Postgres and prints its TCP URL. Put it in `.env` as `DATABASE_URL`, and the shadow URL (next port) as `SHADOW_DATABASE_URL`. With Docker you can use `docker compose up -d` and the URLs in `.env.example` instead.

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

The seed creates the tenant and the first manager from the `SEED_*` values in `.env`. Sign in at http://localhost:3000 with them.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

CI (`.github/workflows/ci.yml`) runs all three against a Postgres service on every push and pull request.

## Tenancy

The app runs for one company today but is built to serve many:

- Every table except `Tenant` has a `tenantId`, and emails and other names are unique per tenant.
- Application code reaches the database only through `tenantDb(ctx)` (`src/server/tenant-db.ts`). It adds the tenant to every filter, stamps `tenantId`, `createdById` and `updatedById` on writes, ignores attempts to change `tenantId`, and refuses to touch the `Tenant` table. New models are scoped automatically.
- The plain `prisma` client is used only to sign in, to read the signed-in user's tenant and in the seed.
- The tenant comes from the signed session cookie, never from the request.
- `tests/tenant-isolation.test.ts` creates two tenants and checks that one can't read, change, delete or plant rows in the other.

Steps to go multi-tenant:

1. Pick the tenant at sign-in (subdomain or company code) instead of `DEFAULT_TENANT_SLUG`.
2. Turn on Postgres row-level security on every tenant table as a second line of defence, with the app connecting as a role that can't bypass it.
3. Add a super-admin screen to create tenants and their first manager.

## Roles

- **Manager:** sees everything, manages staff.
- **Sales staff:** sees and edits only their own calls.

Role checks live in `requireUser()` and `requireManager()` (`src/server/session.ts`) and run in every page and server action. Hiding things in the UI is never the only check.

## Deploying and backups

Needs Node 24 and PostgreSQL 15+. Set `DATABASE_URL`, a random `SESSION_SECRET` of at least 32 characters and `DEFAULT_TENANT_SLUG`, then run `npm run db:deploy`, `npm run build` and `npm start` behind HTTPS. Use a managed Postgres with daily automated backups and point-in-time recovery, and test a restore before go-live.
