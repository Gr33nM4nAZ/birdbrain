

## Issues Found and Plan

### 1. Sitemap 404 — Wrong URL in netlify.toml

The `netlify.toml` redirect for `/sitemap.xml` points to the **wrong backend project**:
```
to = "https://lvhgdxqdnkwszphwtrvu.supabase.co/functions/v1/sitemap"
```
It should point to `wkejamocxfgqqtqwgpby` (your actual project). This is why you get a 404.

**Fix**: Update `netlify.toml` line 8 to use the correct URL via the `VITE_SUPABASE_URL` env var pattern, or hardcode the correct project ID.

### 2. Add GA4 to index.html

You need to add the Google Analytics gtag.js snippet to `index.html` `<head>`. You'll need to provide your **GA4 Measurement ID** (format: `G-XXXXXXXXXX`).

The snippet:
```html
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

### 3. Add UTM Parameter Tracking

Capture UTM parameters on landing and store them so they persist through signup:

- **New utility** `src/lib/utmTracker.ts` — on first page load, reads `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` from the URL and stores them in `sessionStorage`.
- **Call it from `App.tsx`** on mount.
- **On signup** in `Auth.tsx`, read stored UTM params and save them to a new `signup_attributions` database table (user_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer, landed_at).
- **Database migration**: Create `signup_attributions` table with RLS policy allowing users to insert their own row.

### Files Changed
| File | Change |
|---|---|
| `netlify.toml` | Fix sitemap URL to correct project |
| `index.html` | Add GA4 script (need your Measurement ID) |
| `src/lib/utmTracker.ts` | New — capture & store UTM params from URL |
| `src/App.tsx` | Call UTM capture on mount |
| `src/pages/Auth.tsx` | Save UTM data on signup |
| **DB migration** | Create `signup_attributions` table |

### What I Need From You
- Your **GA4 Measurement ID** (e.g. `G-ABC123XYZ`) to add the tracking script.

