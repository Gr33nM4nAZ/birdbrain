

# Sync Carton Visibility Between Duties and Cartons Page

## The Problem

Drew's Farm has a CRT-001 with `status = 'full'`. The Cartons page shows all cartons (including full ones), but the Egg Collection duty only loads `open` cartons. This creates a confusing mismatch where a carton appears in one place but not the other.

## The Fix

Two changes to make both views consistent:

### 1. Show Full Cartons in the Egg Collection Duty (Disabled)

In `EggCollectionMode.tsx`, load ALL cartons for the farm (not just `open` ones), but visually disable full/closed cartons in the carton selector. This way the user can SEE CRT-001 exists but understand it's full and can't receive eggs.

- The carton dropdown will show full cartons grayed out with a "(Full)" label
- Only `open` cartons with available slots are selectable
- This matches what the Cartons page shows

### 2. Add Clearer Status Indicators on the Cartons Page

On the Cartons page, make the "Full" badge more prominent on CRT-001 so it's obvious why eggs can't be collected into it. Optionally add a "Reopen" button so the user can change status back to `open` if eggs were removed.

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Load all cartons (remove `status = 'open'` filter), show full/closed ones as disabled in selector |
| `src/pages/Cartons.tsx` | Add a "Reopen" action on full cartons so users can manually change status back to open if needed |

## Technical Details

### EggCollectionMode carton query change:
```sql
-- Before: .eq('status', 'open')
-- After: .in('status', ['open', 'full'])
```

### Carton selector rendering:
```tsx
<SelectItem 
  value={carton.id} 
  disabled={carton.status === 'full' || carton.status === 'closed'}
>
  {carton.carton_number} {carton.status === 'full' ? '(Full)' : ''}
</SelectItem>
```

### Cartons page "Reopen" button:
A small button on full cartons that sets `status = 'open'`, useful when eggs have been moved out or consumed.

