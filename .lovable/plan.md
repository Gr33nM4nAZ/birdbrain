

# Fix: Duty UI Not Showing Existing Carton Eggs

## Root Cause

The egg query in `EggCollectionMode.tsx` (line 694-697) filters by **today's date only**:

```sql
SELECT * FROM eggs WHERE farm_id = ? AND laid_date = today
```

This means any eggs in CRT-003 that were collected on previous days are invisible in the Duty UI. The Cartons page uses `useCartonEggs`, which queries `status = 'in_carton'` with **no date filter**, so it correctly shows all 10 eggs.

The slot grid at line 1100 (`eggs.filter(e => e.carton_id === activeCarton?.id)`) renders empty because the `eggs` array simply doesn't contain those older eggs.

## The Fix

Replace the local `eggs` state and its today-only query with the shared `useCartonEggs` hook for carton slot rendering. Keep the today-only query solely for the "today's total" counter.

### Changes in `EggCollectionMode.tsx`:

1. **Import `useCartonEggs`** and call it with the farm ID
2. **Use `getCartonEggs(activeCarton.id)`** for the slot grid instead of `eggs.filter()`
3. **Keep the today-only eggs query** only for the `todayTotal` stat counter
4. **Remove the local `eggs` state** for carton rendering -- it's now redundant with the shared hook

### Specific code changes:

**Line 128** -- Add `useCartonEggs` import:
```
const { getCartonEggs, refetch: refetchCartonEggs } = useCartonEggs(currentFarm?.id);
```

**Line 694-697** -- Change the eggs query to only be used for today's count:
```
// Keep for today's total count only
const todayEggsQuery = supabase
  .from('eggs')
  .select('id')
  .eq('farm_id', currentFarm.id)
  .eq('laid_date', today);
```

**Line 1100** -- Replace local filter with shared hook:
```
const cartonEggs = activeCarton ? getCartonEggs(activeCarton.id) : [];
```

**After saves** -- Also call `refetchCartonEggs()` alongside `refetchEggs()` so the slot grid updates immediately.

## File to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Use `useCartonEggs` for carton slot display; keep today-only query for daily total stat only |

## Expected Result

Both the Cartons page and the Duty UI will show the same eggs in CRT-003 because they both use `useCartonEggs` as the single source of truth.
