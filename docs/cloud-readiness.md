# Phase 84: cloud readiness (not enabled)

The production GitHub Pages site remains local-first. No hosted project is linked, no personal records have been uploaded and no paid plan has been chosen. The cloud pilot is limited to explicit repertoire actions; full library, workspaces and training sync are not enabled.

## Disposable database checks

The Sync SQL isolation workflow runs the existing migrations on PostgreSQL 15 with a minimal synthetic auth.users/auth.uid fixture and real PostgreSQL roles and RLS. The fixture is **not** Supabase Auth and must never be applied to a hosted project. Test files roll back synthetic users and records. Checks include owner-only reads, forbidden direct writes, idempotency, stale writes/tombstones, invalid inputs, missing caller identity, and account deletion cascade. The CI service contains no real data or cloud credentials. Actual Supabase Auth, REST gateway, API token verification, concurrent clients, service settings and live cross-account access still need separate testing. A green SQL job is not sufficient to enable cloud.

## Hosted staging setup (owner approval and connection required)

1. Connect Supabase in ChatGPT or create a dedicated test project at https://supabase.com/dashboard. Review region, plan, storage limits and billing before creating it. Do not choose a paid plan without approval. Do not reuse a workplace database.
2. Use only synthetic test accounts and records initially. Disable public self-signup and anonymous sign-in, enable email sign-in, configure OTP email template with the token, and verify sender/OTP expiry/rate limits. Keep administrator credentials in the provider's secure settings, never in this public repository or browser bundle.
3. Apply the reviewed files in supabase/migrations (never the synthetic auth fixture). Run isolation checks against the disposable staging project with explicit authorization. Confirm RLS and grants in the provider console. Verify invalid/expired JWTs, real cross-account REST and RPC calls, sign-out, and account deletion on synthetic users.
4. Configure only the project URL and sb_publishable_ key in an isolated test build when requested. Publishable keys are not a security boundary; owner-scoped RLS is. Never place service role, secret API key, database password, refresh/access tokens or personal PGNs in GitHub, CI logs or public artifacts. Production build explicitly disables cloud.
5. Before enabling any personal data transfer, review local backup recovery, stale conflict handling, durable session design, quotas/receipt retention, deletion and privacy implications; obtain approval for actual data classes and upload. Current sync is not end-to-end encrypted.

References: https://supabase.com/docs/guides/local-development/cli/getting-started , https://supabase.com/docs/guides/auth/general-configuration , https://supabase.com/docs/guides/auth/auth-email-passwordless , https://supabase.com/docs/guides/security/production-checklist .

Phase 85 persistent authentication is a separate task. The current in-memory session intentionally expires on navigation/reload; do not persist a bearer token as a shortcut.
