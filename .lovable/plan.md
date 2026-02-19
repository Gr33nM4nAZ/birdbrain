

# Fix Incubation Batch Creation + Add Confirmation and Cancel

## Problem Identified

The "Select All" button inside `EggSelector` is rendered inside the `<form>` element in `IncubationBatches.tsx`. HTML buttons default to `type="submit"` when inside a form, so clicking "Select All" or "Clear" triggers `handleSubmit`, immediately creating the batch before the user finishes configuring it.

## What Changes

### Fix 1: Stop egg selection from submitting the form

In `EggSelector.tsx`, add `type="button"` to all `<Button>` elements (the "Select All"/"Deselect All" button per carton, and the "Clear" button in the selection summary). This prevents them from triggering the parent form's submit event.

### Fix 2: Add confirmation dialog before starting incubation

Replace the direct `<form onSubmit={handleSubmit}>` flow with a two-step process:

1. The "Start Incubation" button opens an `AlertDialog` showing a summary (batch name, egg count, incubator, parentage).
2. Only when the user clicks "Confirm" in the alert dialog does `handleSubmit` actually execute.

### Fix 3: Add "Cancel Batch" with egg return to cartons

Add a "Cancel Batch" button to each active `BatchCard`. When clicked:

1. Show a confirmation alert dialog warning that all eggs will be returned to their cartons.
2. On confirm:
   - Query `incubation_batch_eggs` for the batch to get all `egg_id` values.
   - Update those eggs back to `status = 'in_carton'` and `is_for_incubation = false`.
   - Update the batch status to `'failed'` (or a new `'cancelled'` status).
   - Refresh the batch list.

Since the `incubation_batches.status` column currently allows: set, incubating, candling, lockdown, hatching, completed, failed -- we will use `'failed'` for cancelled batches to avoid a schema change, but add a `cancelled_at` timestamp column so the UI can distinguish cancelled from truly failed batches.

## Technical Details

### Database Migration

```text
ALTER TABLE incubation_batches
  ADD COLUMN cancelled_at TIMESTAMP WITH TIME ZONE;
```

### Files Modified

| File | Change |
|------|--------|
| Database migration | Add `cancelled_at` column to `incubation_batches` |
| `src/components/hatchery/EggSelector.tsx` | Add `type="button"` to all Button elements to prevent form submission |
| `src/pages/IncubationBatches.tsx` | (1) Add confirmation AlertDialog before submission. (2) Add "Cancel Batch" button to BatchCard with egg-return logic. (3) Import AlertDialog components. |

### UI Flow

**Creating a batch:**
1. User fills in batch name, selects incubator, selects eggs -- clicking "Select All" no longer submits
2. User clicks "Start Incubation" button
3. A confirmation dialog appears: "Start incubation with X eggs in [Incubator Name]?"
4. User clicks "Confirm" to proceed, or "Cancel" to go back

**Cancelling a batch:**
1. User clicks "Cancel Batch" on an active batch card
2. Confirmation dialog: "Cancel this batch? All X eggs will be returned to their cartons."
3. On confirm: eggs are returned to cartons, batch is marked as failed with `cancelled_at` set
4. Batch moves to the "Completed" tab, shown with a "Cancelled" badge

