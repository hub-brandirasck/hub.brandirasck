# BRANDIRASCK — Prospect & Deal Hub 4.1

Next.js App Router + TypeScript + Tailwind CSS + Supabase.

## Included improvements in 4.1

- Server-signed, HTTP-only staff session cookie (8-hour lifetime).
- Login no longer falls back to browser-side demo users.
- Removed the unauthenticated admin shortcut.
- Workflow APIs resolve the staff identity from the signed session, not request-supplied `staffId` / `adminId` values.
- Admin-only checks for deal decisions, daily-link rotation, device bans and message cleanup.
- Invoice API reads an existing official invoice; it no longer fabricates invoice records from request fields.
- Hardened SQL RPCs for role checks, lead ownership, pending caps, commissions, invoice creation and audit logging.
- RLS enabled on operational and configuration tables to prevent direct browser reads.

## Supabase setup

### New project

1. Open Supabase SQL Editor.
2. Run `supabase/schema_v4_complete.sql`.
3. Create staff rows in `public.staff_users` with a securely generated `password_hash` (scrypt format `salt:hex`). Never insert a plaintext password.
4. Keep the Supabase service-role key server-side only.

### Existing V4 database

Run `supabase/migrations_20261216_security_workflow_hardening.sql` in SQL Editor. Back up the database first.

## Vercel environment variables

Set these in Vercel Project → Settings → Environment Variables (Production, Preview as appropriate):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (retained for future browser-side Supabase integration; no service role key here)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never prefix with `NEXT_PUBLIC_`)
- `SESSION_SIGNING_SECRET` (random value of at least 32 characters; generate with `openssl rand -base64 48`)

Redeploy after setting variables. Do not commit `.env.local` or real secrets.

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

## Important deployment boundary

This 4.1 pass hardens authentication and selected server-side operations. The existing `page.tsx` still contains prototype/local UI state for leads, staff lists, KPI cards and some actions. Those screens are not yet fully hydrated from Supabase and must not be treated as a production-complete CRM until the data layer, CRUD routes, bulk import, invoice PDF rendering and automated tests are completed. The current invoice endpoint retrieves already-approved invoice snapshots; approval and invoice creation occur in the hardened SQL RPC.
