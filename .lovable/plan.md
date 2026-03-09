

## Plan: Cache Duties for Offline Viewing

### Problem
The app shell now loads offline (auth + farm data cached), but the Duties page fetches directly from the database via `supabase.from('duty_instances')`. When offline, this query silently fails and returns nothing — hence "0 Completed Today, 0 Pending" and empty states in your screenshots.

### Solution
Cache the last successful duties fetch in `localStorage` and hydrate from it when the network fetch fails.

### Changes

#### 1. `src/pages/Duties.tsx` — Add duty caching
- After a successful `fetchDuties()` response, save the result to `localStorage` (`birdbrain_cached_duties`)
- On mount or when the fetch fails (offline), hydrate duties from the cache
- Same pattern for `fetchUserStats()` — cache profile stats in `birdbrain_cached_duty_stats`
- Show an "Offline — showing cached data" banner when serving from cache

#### 2. `src/pages/DutyDetail.tsx` — Cache individual duty
- After loading a duty detail, cache it in `localStorage` (`birdbrain_cached_duty_${id}`)
- On fetch failure, hydrate from cache so users can still view and interact with a duty offline
- Offline mutations (complete, uncomplete, save notes) should still work via the existing offline-first QueryClient config, or queue gracefully

#### 3. `src/components/OfflineIndicator.tsx` — Optional enhancement
- If not already shown on the Duties page, show a subtle "Viewing cached data" indicator when serving from localStorage

### Files Changed
- **`src/pages/Duties.tsx`** — cache duties list + stats in localStorage, hydrate on failure
- **`src/pages/DutyDetail.tsx`** — cache individual duty detail, hydrate on failure

