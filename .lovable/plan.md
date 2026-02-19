

# Fix: Cartons Not Showing + View Details Not Working

## Issue 1: Cartons Not Appearing in More Sheet

The "Cartons" link IS in the code (line 56 of `MoreSheet.tsx`). You're likely viewing the **published** site which hasn't been re-published with this change. However, to be safe, I'll also reorder the items so Cartons appears more prominently (right after Nesting Boxes, since they're related).

**Action:** Republish the app after this fix to push the change to production.

## Issue 2: View Details Button Not Working

The `openBatchDetails` function queries `incubation_batch_eggs` with complex relationship joins. The query uses FK hint syntax for the new `sire_bird_id` and `dam_bird_id` columns — but batches created before these columns existed may cause the query to error silently, preventing the detail dialog from appearing.

**Root cause:** The Supabase query silently fails (returns an error object instead of data), so `detailBatch` gets set but `detailEggs` stays empty — or worse, the error prevents the dialog from rendering properly.

### Fixes

| File | Change |
|------|--------|
| `src/pages/IncubationBatches.tsx` | Simplify the `openBatchDetails` query to avoid FK hint issues; add error handling with a toast on failure; ensure the detail dialog opens even if egg data fails to load |
| `src/components/MoreSheet.tsx` | Reorder Farm Infrastructure items to put Cartons right after Nesting Boxes for better visibility |

### Technical Details

**IncubationBatches.tsx - openBatchDetails fix:**
- Split the complex single query into a simpler base query (`select('*')`) followed by individual lookups for parent birds if needed
- OR simplify by selecting only the columns that exist and adding proper error handling
- Add a `toast` call if the query fails so the user sees feedback
- Ensure `setDetailBatch(batch)` runs regardless so the dialog opens

**MoreSheet.tsx:**
- Move `Cartons` to appear between `Nesting Boxes` and `Housing` for logical grouping and visibility
