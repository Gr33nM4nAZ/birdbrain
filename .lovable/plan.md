
## Plan: Fix Farm Creation "Saving..." Hang Issue

### Problem Identified
When users try to create a new farm, the "Create" button stays on "Saving..." indefinitely even though the farm is actually created in the database. Investigation revealed:

1. **Farms ARE being created** - Database shows duplicate farms created ~0.3 seconds apart, indicating users clicked multiple times while waiting
2. **The issue is in error handling** - The `handleSubmit` function has no try-catch wrapper, so any unhandled exception prevents `setLoading(false)` from being called
3. **Potential RLS timing issue** - The `.select().single()` after INSERT may have intermittent issues reading back the newly created row

### Root Causes

1. **No try-catch around async operations**: If any await statement throws (insert, referral RPC, or refetch), the loading state never resets
2. **Missing await on refetch()**: While `setLoading(false)` is called after, if `refetch()` throws it could leave the component in a broken state  
3. **No double-click prevention**: The button is disabled when `loading=true`, but there's a brief window between click and state update where double-clicks can occur

### Solution

**File: `src/pages/Farms.tsx`**

1. **Wrap handleSubmit in try-catch-finally**
   - Ensures `setLoading(false)` is ALWAYS called, even if an exception occurs
   - Move `setLoading(false)` to a `finally` block

2. **Add await to refetch()**
   - Ensure farm list is refreshed before moving on
   - Better error handling if refetch fails

3. **Add defensive coding for edge cases**
   - Handle case where insert succeeds but select returns no data

### Code Changes

```typescript
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!user) return;

  setLoading(true);

  try {
    if (editingFarm) {
      const { error } = await supabase
        .from('farms')
        .update({
          farm_name: formData.farm_name,
          description: formData.description || null,
          location: formData.location || null,
          timezone: formData.timezone,
        })
        .eq('id', editingFarm.id);

      if (error) {
        toast({ variant: 'destructive', title: 'Error', description: error.message });
        return; // Early return, finally will still run
      }
      
      toast({ title: 'Success', description: 'Farm updated successfully' });
      setIsDialogOpen(false);
      await refetch();
    } else {
      const { data: newFarm, error } = await supabase.from('farms').insert({
        owner_user_id: user.id,
        farm_name: formData.farm_name,
        description: formData.description || null,
        location: formData.location || null,
        timezone: formData.timezone,
      }).select().single();

      if (error) {
        toast({ variant: 'destructive', title: 'Error', description: error.message });
        return;
      }
      
      // Process referral if code exists (non-blocking)
      const storedReferralCode = localStorage.getItem('birdbrain_referral_code');
      if (storedReferralCode && newFarm) {
        try {
          const { data: referralResult } = await supabase.rpc('process_referral', {
            _new_farm_id: newFarm.id,
            _referral_code: storedReferralCode,
          });
          
          const result = referralResult as { success?: boolean } | null;
          if (result?.success) {
            toast({ 
              title: 'Referral Applied!', 
              description: 'You and your referrer both earned credits!' 
            });
          }
        } catch (referralError) {
          console.error('Referral processing failed:', referralError);
          // Don't block farm creation if referral fails
        }
        localStorage.removeItem('birdbrain_referral_code');
      }
      
      toast({ title: 'Success', description: 'Farm created successfully' });
      setIsDialogOpen(false);
      await refetch();
    }
  } catch (error) {
    console.error('Farm operation failed:', error);
    toast({ 
      variant: 'destructive', 
      title: 'Error', 
      description: 'Something went wrong. Please try again.' 
    });
  } finally {
    setLoading(false); // Always runs, even if error occurs
  }
};
```

### Additional Improvements

1. **Add farm limit check before insert** (for Free tier enforcement):
   - Check `canAddMoreFarms(farms.length)` before attempting to create
   - Show upgrade dialog if limit reached

2. **Clean up duplicate farms** (optional admin task):
   - User `408a2598-...` has 2 duplicate "Testity test test" farms
   - Can be cleaned up via database

### Files to Modify

| File | Changes |
|------|---------|
| `src/pages/Farms.tsx` | Wrap handleSubmit in try-catch-finally, add await to refetch, add inner try-catch for referral processing |

### Expected Behavior After Fix
1. Click "Create" button
2. If successful: toast shows, dialog closes, farm list refreshes, button resets
3. If error: error toast shows, button resets to "Create" (not stuck on "Saving...")
4. No more duplicate farm creation from impatient clicks
