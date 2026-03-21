

## Plan: Add GA4 tracking with cookie consent gating

The user's GA4 Measurement ID is `G-V2KLFMBBE1`.

### Changes

**1. `index.html`** — Add the gtag.js script to `<head>`, but gate it behind cookie consent so tracking only fires after the user accepts cookies.

Instead of the default Google snippet (which tracks immediately), we'll:
- Load the gtag.js library
- Only call `gtag('config', ...)` if `localStorage.birdbrain_cookie_consent === "accepted"`
- This respects the existing `CookieConsent` component logic

**2. `src/components/CookieConsent.tsx`** — After user clicks "Accept", initialize GA4 immediately (so they don't need a page reload for tracking to start).

### Files changed
| File | Change |
|---|---|
| `index.html` | Add GA4 script with consent check in `<head>` |
| `src/components/CookieConsent.tsx` | Trigger GA4 init on accept click |

