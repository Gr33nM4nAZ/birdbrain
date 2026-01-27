

## Plan: Fix Farm Persistence + Voice Recording Issues

### Problem 1: Farm Selection Not Persisting Across Sessions

**Root Cause Analysis:**
In `useFarm.tsx`, there are two issues:
1. Line 74 uses `setCurrentFarmState(savedFarm)` when restoring - this should use `setCurrentFarm(savedFarm)` to ensure consistency
2. The logic on line 77-79 references `currentFarm` which is a stale closure - it's always null on initial load because the function is defined before state is populated

**Current Code (lines 68-82):**
```typescript
const savedFarmId = localStorage.getItem(SELECTED_FARM_KEY);
const savedFarm = savedFarmId ? data?.find(f => f.id === savedFarmId) : null;

if (savedFarm) {
  setCurrentFarmState(savedFarm);  // <-- Uses wrong setter
} else if (data && data.length > 0) {
  if (!currentFarm || !data.some(f => f.id === currentFarm.id)) {  // <-- Stale closure
    setCurrentFarm(data[0]);
  }
}
```

**Fix:**
Simplify the logic - use `setCurrentFarm` consistently and remove the stale closure reference:

```typescript
const savedFarmId = localStorage.getItem(SELECTED_FARM_KEY);
const savedFarm = savedFarmId ? data?.find(f => f.id === savedFarmId) : null;

if (savedFarm) {
  // Restore the saved farm - use setCurrentFarm for consistency
  setCurrentFarm(savedFarm);
} else if (data && data.length > 0) {
  // No saved selection, default to first farm
  setCurrentFarm(data[0]);
} else {
  setCurrentFarmState(null);
}
```

---

### Problem 2: Voice Recording Stops Too Soon + Still Duplicates

**Root Cause Analysis:**
Looking at `useVoiceInput.tsx`:
- Line 117-121: Silence timeout is still 3 seconds, not 5 seconds as previously planned
- The 5-second timeout was not applied in the previous implementation

**Fix:**
Update line 117-121 to use 5000ms instead of 3000ms:

```typescript
// Set silence timeout - stop after 5 seconds of no speech (allows natural pauses)
silenceTimeoutRef.current = setTimeout(() => {
  if (recognitionRef.current) {
    recognitionRef.current.stop();
  }
}, 5000);  // Was 3000
```

---

### Files to Modify

| File | Change |
|------|--------|
| `src/hooks/useFarm.tsx` | Fix farm restoration logic to use `setCurrentFarm` consistently and remove stale closure |
| `src/hooks/useVoiceInput.tsx` | Increase silence timeout from 3s to 5s |

---

### Expected Behavior After Fix

**Farm Selection:**
1. User selects "Farm B" from dropdown
2. Farm B ID is saved to localStorage
3. User logs out and logs back in
4. On login, localStorage is checked
5. Farm B is found in the returned farms list
6. Farm B is set as current (not the first/most recent farm)

**Voice Recording:**
1. User taps mic button
2. Says "I noticed the water was low"
3. Pauses for 3 seconds to think
4. Can continue speaking without recording stopping
5. Recording only stops after 5 seconds of silence

