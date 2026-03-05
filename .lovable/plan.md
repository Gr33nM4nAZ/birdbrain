

## Add Magic Link + Apple Sign-In

### Current State
- Google OAuth is already working via `lovable.auth.signInWithOAuth('google')`
- Email/password sign-in and sign-up are implemented
- PWA is configured but `navigateFallbackDenylist` for `/~oauth` is missing (needed for OAuth)

### Plan

**1. Add Magic Link sign-in**

Update `src/hooks/useAuth.tsx`:
- Add `signInWithMagicLink` method that calls `supabase.auth.signInWithOtp({ email })` with `emailRedirectTo: window.location.origin`

Update `src/pages/Auth.tsx`:
- Add a "Magic Link" tab or a "Send me a magic link" button below the password field in the Sign In tab
- When clicked, show an email input, call `signInWithMagicLink`, and display a "Check your email" confirmation message
- Reuse the existing email state and validation

**2. Add Apple Sign-In**

Update `src/hooks/useAuth.tsx`:
- Add `signInWithApple` method using `lovable.auth.signInWithOAuth('apple', { redirect_uri: window.location.origin })`

Update `src/pages/Auth.tsx`:
- Add an "Continue with Apple" button alongside the Google button in both Sign In and Sign Up tabs
- Use the standard Apple logo SVG icon

**3. Fix PWA OAuth compatibility**

Update `vite.config.ts`:
- Add `navigateFallbackDenylist: [/^\/~oauth/]` to the workbox config so OAuth redirects always hit the network

### Files to change
- `src/hooks/useAuth.tsx` — Add `signInWithMagicLink` and `signInWithApple` methods
- `src/pages/Auth.tsx` — Add magic link UI flow and Apple sign-in button
- `vite.config.ts` — Add `navigateFallbackDenylist` for OAuth

No database changes needed.

