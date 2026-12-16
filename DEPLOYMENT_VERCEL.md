# Vercel + Supabase deployment checklist

1. Back up the current Supabase database.
2. Apply `supabase/migrations_20261216_security_workflow_hardening.sql` to an existing V4 database (or run the full schema on a new project), then apply `supabase/migrations_20261216_v43_first_admin_and_staff.sql`.
3. In Vercel, configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SESSION_SIGNING_SECRET` for the required environments.
4. Generate `SESSION_SIGNING_SECRET` with `openssl rand -base64 48`; do not reuse a public/default value.
5. Confirm `SUPABASE_SERVICE_ROLE_KEY` is not prefixed with `NEXT_PUBLIC_` and is never exposed to client components.
6. Redeploy the application.
7. Test: valid login, invalid login, suspended account, logout, session expiry, non-admin call to admin routes, staff ID tampering, lead lock race, failed deal correction, approved deal idempotency and invoice lookup.
8. Do not invite the full team until the remaining prototype data/UI paths have been connected to Supabase and tested.

## Dedicated Admin URL

To publish the separate admin portal at `https://www.hub.brandirasck.site/20262027/admin`, set these Vercel Environment Variables to the same value in Production (and Preview if needed):

- `ADMIN_PORTAL_SLUG=20262027`

Keep `.env` out of GitHub. Update the values in Vercel Project → Settings → Environment Variables, then redeploy. The first segment is a route identifier, not an authentication secret. Actual access is controlled by the signed session and the active `staff_users.role = 'admin'` check. Non-admin users are rejected by the admin login flow and cannot access admin APIs; there is no automatic redirect from the staff homepage.

After deployment, test both `/20262027/admin` and a deliberately incorrect slug. The incorrect slug should return 404. Test an active admin account and an active non-admin account separately.

**Important:** V4.3 adds one-time bootstrap, persistent staff-account management, and basic session/presence monitoring. It does not complete every Admin data operation. Catalogue-price persistence, invoice stamp/signature persistence, complete activity event logging, and live internal-message feeds still need dedicated Supabase-backed reads/writes and server-side authorization.
