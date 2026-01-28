

## Plan: Fix Farm Selection Persistence on Page Refresh

### Problem Identified
When you refresh the page, it keeps selecting the most recently created farm instead of the farm you were actually using. This happens because of two issues:

1. **Race Condition**: The authentication system sets the user state twice on page load (once from the auth listener, once from checking the existing session), causing the farm fetching to run twice
2. **Stale Function Reference**: The farm fetching effect doesn't properly track its dependencies, causing it to use outdated functions

### Solution
Fix the `useFarm.tsx` hook to:
1. Add proper dependencies to the useEffect to prevent stale closures
2. Add a guard to prevent the fetch from running multiple times unnecessarily
3. Ensure localStorage restoration always happens correctly on first load

### Technical Changes

**File: `src/hooks/useFarm.tsx`**

```text
Changes needed:

1. Add a `hasInitialized` ref to prevent duplicate fetches:
   - const hasInitialized = useRef(false);

2. Update the useEffect to only run once per user session:
   - Check if we've already initialized for this user
   - Set the flag after successful initialization
   - Reset the flag when user logs out

3. Fix the dependency array to include setCurrentFarm:
   - useEffect depends on [user, setCurrentFarm]
   
4. Add the user?.id to the initialization check to prevent re-runs
```

### Why This Works
- The `hasInitialized` ref ensures `fetchFarms` only runs once per login session
- When the page refreshes, it loads the user from the stored session, runs `fetchFarms` once, properly reads from localStorage, and restores your previously selected farm
- The duplicate user state updates from `useAuth` won't trigger multiple fetches

### Expected Behavior After Fix
1. You select "Farm A" from the dropdown
2. You refresh the page
3. You're still on "Farm A" (not the newest farm)
4. Switching between farms and refreshing always maintains your selection

