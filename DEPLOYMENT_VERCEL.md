# Vercel + Supabase deployment checklist

1. Back up the current Supabase database.
2. Apply `supabase/migrations_20261216_security_workflow_hardening.sql` to an existing V4 database (or run the full schema on a new project).
3. In Vercel, configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SESSION_SIGNING_SECRET` for the required environments.
4. Generate `SESSION_SIGNING_SECRET` with `openssl rand -base64 48`; do not reuse a public/default value.
5. Confirm `SUPABASE_SERVICE_ROLE_KEY` is not prefixed with `NEXT_PUBLIC_` and is never exposed to client components.
6. Redeploy the application.
7. Test: valid login, invalid login, suspended account, logout, session expiry, non-admin call to admin routes, staff ID tampering, lead lock race, failed deal correction, approved deal idempotency and invoice lookup.
8. Do not invite the full team until the remaining prototype data/UI paths have been connected to Supabase and tested.
