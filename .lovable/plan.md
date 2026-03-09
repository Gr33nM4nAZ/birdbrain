

## Plan: True Offline Mode — App Shell + Offline Fallback UI

### Problem
The PWA service worker precaches the app shell (JS/CSS/HTML), but the app shows a blank screen offline because:
1. **Auth blocks rendering**: `AuthProvider` calls `supabase.auth.getSession()` on mount — this hangs/fails offline, leaving `loading: true` forever. `ProtectedRoute` shows a spinner indefinitely.
2. **FarmProvider blocks rendering**: Fetches farms from the database on mount — fails silently offline, no data = blank page.
3. **No offline fallback UI**: Even if the shell loads, every page makes Supabase queries with no error/offline handling — users see empty states or crashes.

### Solution

#### 1. Make AuthProvider offline-resilient
- Cache the last known session in `localStorage` on every auth state change
- On mount, **immediately** hydrate from the cached session before calling `getSession()`
- If `getSession()` fails (offline), keep using the cached session instead of setting user to null
- This lets `ProtectedRoute` pass through even offline

#### 2. Make FarmProvider offline-resilient
- Cache the farms list and selected farm in `localStorage` on every successful fetch
- On mount, hydrate from cache first, then attempt network fetch
- If network fetch fails, keep the cached data and skip the error

#### 3. Add an Offline Landing Page / Fallback
- Create an `OfflineFallback` component shown when offline AND no cached session exists
- Shows: "You're offline. Please connect to the internet to sign in."
- If cached session exists, show a banner: "Offline mode — some features unavailable" but let the user navigate

#### 4. Add offline guards to key duty pages
- In `DutyDetail.tsx`, `Duties.tsx`, egg collection, and candling pages: detect offline via `useNetworkStatus` and show a simplified offline-capable UI
- Disable actions that require network (e.g., creating new duties) but allow viewing cached data and collecting eggs/candling offline (already supported via IndexedDB)

#### 5. Configure QueryClient for offline
- Set `queryClient` defaults: `retry: false` and `networkMode: 'offlineFirst'` so react-query uses cached data when offline instead of throwing

### Files Changed
- **`src/hooks/useAuth.tsx`** — cache session in localStorage, hydrate on mount, handle getSession failure
- **`src/hooks/useFarm.tsx`** — cache farms in localStorage, hydrate on mount, handle fetch failure
- **`src/App.tsx`** — configure QueryClient with offline-friendly defaults
- **`src/components/ProtectedRoute.tsx`** — handle offline+cached-session case, show offline fallback when no session
- **`src/components/OfflineFallback.tsx`** — new component for "you're offline, sign in required" screen

