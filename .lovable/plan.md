

## Fix Magic Link Redirect URL

The magic link in `src/hooks/useAuth.tsx` line 109 uses `window.location.origin` which resolves to the Lovable preview domain. It needs to point to `https://birdbrain.site` instead.

### Change

**`src/hooks/useAuth.tsx`** (line 109):
- Replace `window.location.origin` with `'https://birdbrain.site'` in the `signInWithMagicLink` function's `emailRedirectTo` option.

Single line change, no other files affected.

