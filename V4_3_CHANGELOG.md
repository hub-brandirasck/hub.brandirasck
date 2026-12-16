# BRANDIRASCK V4.3 — implementation notes

## Implemented in this source package
- One-time first-admin bootstrap UI at `/{ADMIN_PORTAL_SLUG}/admin` when no admin exists.
- Supabase RPC bootstrap guarded by a transaction-scoped advisory lock; only the server service role can execute it.
- First-admin credentials are validated and the password is scrypt-hashed before insertion. A persistent bootstrap-state row prevents setup from reopening even if the first admin is later deleted.
- Strict portal role matching in the login API: admins are denied on staff login; non-admins are denied on admin login.
- No automatic redirect from the staff homepage to the admin portal.
- Optional 30-day HTTP-only signed remember-me cookie; normal sessions remain 8 hours.
- Admin-only staff list/create/update API backed by `staff_users`; creation includes password hashing, unique staff code, phone, city and role.
- Role and account-status changes persist to Supabase without changing the staff UUID.
- Session history and activity tables plus login/logout recording and heartbeat-based online/idle/offline monitoring.
- Admin monitoring endpoint and a basic live status panel in the accounts/security area.

## Required deployment steps
1. Back up the Supabase database.
2. Apply `supabase/migrations_20261216_v43_first_admin_and_staff.sql` in Supabase SQL Editor.
3. Configure `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SIGNING_SECRET` (32+ random characters), and `ADMIN_PORTAL_SLUG` in Vercel. Keep service role and signing secret server-only; do not prefix with `NEXT_PUBLIC_`.
4. Deploy this source package to a staging project first and test first-admin bootstrap, login, employee creation, role/status changes, heartbeat and logout.
5. Only then promote the tested build to production.

## Not represented as complete
The broader prospect/deal workflow, all payment approval paths, commission calculations, invoice asset persistence, message TTL enforcement, complete employee activity event coverage, and full UI/data migration remain subject to additional integration and testing. The current migration adds monitoring foundations, not a complete audit trail for every business action.

This package has not been connected to or migrated against the user's live Supabase project, and has not been deployed to Vercel.
