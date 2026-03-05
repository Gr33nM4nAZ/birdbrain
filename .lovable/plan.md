

## Fix Magic Link Sender + URLs to Use birdbrain.site

### Root Cause
The code change to `emailRedirectTo` only affects the final redirect destination. The email sender address (`no-reply@auth.lovable.cloud`) and the verification link URL in the email body are controlled by the auth system's default email templates. To brand both, we need:

1. A custom email domain configured for `birdbrain.site`
2. Custom auth email templates that construct links using `birdbrain.site`

### Plan

**Step 1: Set up email domain**
Configure `birdbrain.site` as the sender domain so emails come from `no-reply@birdbrain.site`.

**Step 2: Scaffold custom email templates**
Use `scaffold_auth_email_templates` to create branded templates for all auth email types (magic link, signup confirmation, password reset, etc.). These templates will use `birdbrain.site` URLs in the email body.

**Step 3: Brand the templates**
Read the project's theme (CSS variables from `index.css`) and apply BirdBrain's colors, logo, and tone to all templates.

**Step 4: Deploy**
Deploy the `auth-email-hook` edge function so custom templates are active.

### Result
- Emails sent from `no-reply@birdbrain.site`
- All links in emails point to `birdbrain.site`
- Email design matches BirdBrain's branding

### Files created
- `supabase/functions/_shared/email-templates/*.tsx` (6 templates)
- `supabase/functions/auth-email-hook/index.ts`
- `supabase/functions/auth-email-hook/deno.json`

No database changes needed.

