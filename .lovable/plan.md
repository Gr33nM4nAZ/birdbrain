
## Plan: Fix Team Management Invite Button Visibility

### Problem Identified
The "Invite Member" button on the Team Management page is not appearing. After investigating the code, I found a **race condition and initialization issue**:

1. The `isOwner` and `isAdmin` states initialize as `false`
2. The `checkUserRole()` function runs asynchronously after the component renders
3. The invite button only renders when `canManageTeam = isOwner || isAdmin` is true
4. Until `checkUserRole()` completes and sets the states, the button doesn't render
5. If there's any async delay or error, the button may never appear

### Solution
Fix the initialization and role checking logic to:
1. Show a loading state for the invite button area while role is being determined
2. Ensure owner status is checked synchronously from already-loaded data when possible
3. Add error handling to `checkUserRole` to prevent silent failures

### Technical Changes

**File: `src/pages/FarmTeam.tsx`**

1. **Move owner check to be synchronous** (lines 96-119)
   - Since `currentFarm.owner_user_id` and `user.id` are already available, check owner status immediately when these values are set, not in an async function

2. **Update the useEffect dependency** (lines 82-94)
   - Set `isOwner` synchronously inside the effect based on available data
   - Only run async `checkUserRole` for non-owners to check if they're admin

3. **Add loading indicator for the button area** (around line 282)
   - While roles are being determined, show a skeleton or disabled button
   - This prevents the confusing experience of no button appearing

### Code Changes

```text
// Line 82-94 - Update useEffect to set isOwner synchronously
useEffect(() => {
  if (currentFarm && user) {
    // Set owner status immediately (synchronous check)
    const ownerStatus = currentFarm.owner_user_id === user.id;
    setIsOwner(ownerStatus);
    if (ownerStatus) {
      setIsAdmin(true);
    } else {
      // Only need async check for non-owners
      checkUserRole();
    }
    fetchTeamData();
  } else {
    setLoading(false);
    setTeamMembers([]);
    setPendingInvitations([]);
    setIsOwner(false);
    setIsAdmin(false);
  }
}, [currentFarm, user]);

// Line 96-119 - Simplify checkUserRole to only check admin status
const checkUserRole = async () => {
  if (!currentFarm || !user) return;
  
  const { data } = await supabase
    .from('farm_users')
    .select('role')
    .eq('farm_id', currentFarm.id)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();
  
  setIsAdmin(data?.role === 'admin');
};
```

### Expected Behavior After Fix
1. Navigate to Team Management page
2. Owner status is determined immediately (no async delay)
3. Invite button appears instantly for farm owners
4. Non-owners wait for role check, then see button if they're admin

### Files to Modify

| File | Changes |
|------|---------|
| `src/pages/FarmTeam.tsx` | Move owner check to synchronous, simplify role check |
