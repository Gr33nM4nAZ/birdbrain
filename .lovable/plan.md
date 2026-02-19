

# Fix: Breed Display, View Details Button, Cartons Navigation, Confirmation Dialog, and Batch Cancellation

## Issues Found

### 1. "Robot Chicken" not appearing in breed dropdown
The breed dropdown in the incubation form uses `breed.local_name || 'Unknown Breed'`. Most farm breeds have `local_name` set to `null`, so they display as "Unknown Breed" (you can see multiple "Unknown Breed" entries in your screenshot). "Robot Chicken" likely exists as a farm breed but its `local_name` is null, or it hasn't been added to your farm's breeds yet.

**Fix:** The dropdown will be updated to also fetch and display `global_breeds.common_name` as a fallback when `local_name` is null, so all breeds show a meaningful name.

### 2. "View Details" button does nothing
The "View Details" button on batch cards (line 496-499 in `IncubationBatches.tsx`) is a plain `<Button>` with no `onClick` or `Link` -- it literally does nothing when tapped.

**Fix:** This will be wired to expand/show batch details (eggs, parentage, status controls, and a cancel option).

### 3. Cartons location
Good news: Cartons is already accessible via the **"Eggs" button** in the bottom navigation bar. It just isn't listed separately in the "More" sheet. I will add it to the More sheet as well for discoverability.

### 4. Confirmation dialog before starting incubation (from previous plan)
The "Start Incubation" button currently submits immediately. A confirmation dialog will be added.

### 5. Cancel batch with egg return (from previous plan)
A "Cancel Batch" action will be added to the batch detail view, returning all eggs to their cartons.

### 6. EggSelector "Select All" bug (from previous plan)
The "Select All" and "Clear" buttons inside `EggSelector` lack `type="button"`, causing them to trigger form submission. This is the root cause of the batch auto-starting when selecting eggs.

---

## Technical Changes

### `src/components/hatchery/EggSelector.tsx`
- Add `type="button"` to the "Select All"/"Deselect All" and "Clear" buttons to prevent form submission

### `src/pages/IncubationBatches.tsx`
- **Breed display fix:** Change the farm breeds query to include `global_breeds(common_name)`, and display `local_name || global_breed.common_name || 'Unknown Breed'` in all breed dropdowns
- **View Details:** Replace the non-functional button with a real detail view (expandable card or dialog) showing batch eggs, parentage, and actions
- **Confirmation dialog:** Wrap the submit flow in an `AlertDialog` requiring explicit confirmation before creating the batch
- **Cancel batch:** Add a "Cancel Batch" button inside the detail view that:
  1. Fetches all `incubation_batch_eggs` for the batch
  2. Updates linked eggs back to `status = 'in_carton'` and `is_for_incubation = false`
  3. Marks the batch as `status = 'failed'` with `cancelled_at = now()`

### `src/components/MoreSheet.tsx`
- Add a "Cartons" link under the "Farm Infrastructure" section (using the `Box` icon that's already imported)

### Database Migration
- Add `cancelled_at TIMESTAMPTZ` to `incubation_batches` (for distinguishing cancelled vs. failed batches)

### Files Changed

| File | Change |
|------|--------|
| Database migration | Add `cancelled_at` to `incubation_batches` |
| `src/components/hatchery/EggSelector.tsx` | Add `type="button"` to prevent accidental form submission |
| `src/pages/IncubationBatches.tsx` | Fix breed display, add confirmation dialog, wire View Details, add Cancel Batch |
| `src/components/MoreSheet.tsx` | Add Cartons link to Farm Infrastructure section |
