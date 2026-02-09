

# Plan: Adaptive Navigation Based on User Behavior and Subscription

## What This Does

The app will learn which features each user actually uses and automatically:
- Reorder the dashboard Quick Actions based on frequency
- Reorder the "More" sheet items to put most-used at the top
- Hide features the user's plan doesn't include (instead of showing lock icons everywhere)
- Surface contextual nudges (e.g., "You have 12 eggs uncartoned" on the dashboard)
- Learn common daily duties and ask user, upon logging in or 'waking' the web/app, if their standard duties have been done. It can ask a list with check marks for quick complete of all tasks.

This feels like machine learning to the user, but it's actually simple frequency tracking -- lightweight, instant, no external APIs needed.

## How It Works

```text
User taps "Collect Eggs"
        |
        v
useNavigationStats hook increments counter
        |
        v
{ "/cartons": 47, "/duties": 31, "/birds": 12, "/housing": 3 }
        |
        v
Quick Actions + More Sheet reorder by frequency
        |
        v
"Collect Eggs" moves to position 1
"Housing" drops lower
```

## Implementation Details

### 1. New Hook: useNavigationStats

**New file:** `src/hooks/useNavigationStats.tsx`

Tracks page visit frequency using localStorage (instant, no network calls):

```typescript
interface PageStats {
  [path: string]: {
    visits: number;
    lastVisit: string; // ISO date
  };
}
```

- Increments on every route change via `useLocation()`
- Provides `getTopPages(n)` to return the most-visited pages
- Uses a decay factor: visits older than 30 days count for less (so if they stop using a feature, it drops)
- Falls back to sensible defaults for new users

### 2. Update Dashboard Quick Actions

**File:** `src/pages/Dashboard.tsx`

Replace the current static priority system with usage-based ordering:

Current logic:
```
priority = static number based on stats
```

New logic:
```
priority = (visitFrequency * 10) + contextualBonus + planBonus
```

Where:
- `visitFrequency` = how often they visit that page (from useNavigationStats)
- `contextualBonus` = +50 if there's pending work (uncompleted duties, eggs to collect)
- `planBonus` = 0 if feature is locked on their plan (hides it entirely)

### 3. Update More Sheet with Smart Ordering

**File:** `src/components/MoreSheet.tsx`

- Add a "Frequently Used" section at the top showing the user's 3 most-visited pages from the More sheet
- Keep the grouped categories below, but within each group, sort by frequency
- For Free tier users: hide locked feature groups entirely (no "Hatchery Hub" section if they can't use it)

### 4. Plan-Aware Feature Visibility

**File:** `src/components/MoreSheet.tsx` and `src/pages/Dashboard.tsx`

Instead of showing every feature with a lock icon:

- Free tier: Show only features they can actually use (Flock Management, Farm Infrastructure, basic Duties)
- Show a single "Unlock More Features" card at the bottom of the More sheet
- This reduces clutter significantly -- Free users see 10 items instead of 25

### 5. Track Navigation Events

**File:** `src/components/AppLayout.tsx`

Add a `useEffect` that calls the tracking hook on route changes:

```typescript
const location = useLocation();
const { trackVisit } = useNavigationStats();

useEffect(() => {
  trackVisit(location.pathname);
}, [location.pathname]);
```

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `src/hooks/useNavigationStats.tsx` | Create | Track page visit frequency in localStorage |
| `src/pages/Dashboard.tsx` | Modify | Use frequency data to order Quick Actions |
| `src/components/MoreSheet.tsx` | Modify | Add "Frequently Used" section, hide locked features |
| `src/components/AppLayout.tsx` | Modify | Track route changes |
| `src/components/BottomNav.tsx` | Modify | Minor -- badge for pending items on Duties/Eggs tabs |

## What Users Experience

### New User (Day 1)
- Sees default Quick Actions: Add Breeds, Add Housing, Add Bird, Collect Eggs
- More sheet shows all available features for their plan
- Getting Started wizard guides them

### Active User (Day 30)
- Quick Actions auto-reordered: Collect Eggs first (they do it daily), then Duties, then Add Bird
- More sheet shows "Frequently Used: Cartons, Duty Calendar, Nesting Boxes" at the top
- Features they never use drop to the bottom of each group

### Free Tier User
- Only sees features available to them
- More sheet is clean -- no locked items cluttering the view
- Single "Unlock More Features" card at the bottom invites upgrade
- Quick Actions only show actions they can perform

## What This Does NOT Do

- No server-side ML model or external API calls
- No database table for tracking (localStorage keeps it simple and fast)
- No changes to desktop sidebar (desktop has room for everything)
- No changes to the actual feature pages themselves

## Technical Notes

- localStorage key: `birdbrain_nav_stats_{userId}`
- Data structure is tiny (under 2KB even with 50+ pages tracked)
- Decay calculation: `effectiveVisits = visits * Math.pow(0.95, daysSinceLastVisit)`
- Default order preserved as fallback if no stats exist yet
