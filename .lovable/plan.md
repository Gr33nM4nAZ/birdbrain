

## Plan: Fix Cron-Triggered Email Notifications

### Root Cause
`send-notification-email` validates the caller with `auth.getClaims(token)` expecting a user JWT. The `generate-daily-duties` cron function calls it with `SUPABASE_SERVICE_ROLE_KEY` as the Bearer token, which is not a user JWT — `getClaims` returns an error, the function returns 401, and the email is never sent.

### Fix (`supabase/functions/send-notification-email/index.ts`)

Add an alternative auth path: if the Bearer token matches the service role key, skip the user JWT validation and farm-membership check (the cron function is trusted infrastructure). Otherwise, keep the existing user JWT flow for client-side calls.

**Specifically:**
1. After extracting the token from the Authorization header, check if `token === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")`
2. If yes: skip `getClaims`, skip the farm-membership check, proceed directly to email sending
3. If no: run the existing user JWT validation + farm membership check (no change)

This is safe because the service role key is a server-side secret that only the cron function has access to.

### Files Changed
- **`supabase/functions/send-notification-email/index.ts`** — add service-role bypass for auth validation

