

# Fix: Batch Details, Lineage Tracking & Auto-Presale Chicks

## Issues Found

### 1. Batch eggs are NOT being saved (critical bug)
The `incubation_batch_eggs` table has **zero rows** across all batches. The batch creation code attempts to insert them (lines 296-298 and 325-327), but the insert silently fails. The RLS INSERT policy requires `user_owns_farm(farm_id) OR user_has_farm_role(farm_id, 'admin')`. If the check fails for any reason, the insert is silently rejected.

**Root cause**: The error from the batch eggs insert is logged to console but not surfaced to the user, and the batch is still marked as "created" even though no eggs were recorded.

**Fix**:
- Add a `MANAGER` role to the RLS INSERT policy so more team members can create batches
- Make the code surface batch egg insert errors and abort the flow if they fail
- Add a toast error so users know something went wrong

### 2. Batch detail dialog shows limited info
Currently it only shows: status, egg count, start date, hatch date, and a list of eggs (which is empty due to issue 1).

**Missing info to add**:
- Incubator name
- Breed (from batch eggs' farm_breed_id)
- Sire and Dam bird names (batch-level, from the eggs' parentage)
- Notes
- Candling progress summary (how many viable, unclear, infertile)
- Days remaining / progress percentage
- Created by user

### 3. No auto-presale chick creation
The Technical Deep-Dive spec says: "When incubation_batches are created, marketplace_products (or presale_inventory) are automatically drafted for presale chicks." This logic does not exist anywhere in the codebase. Presale listings are entirely manual.

**Fix**: After a batch is successfully created (with eggs saved), automatically insert a draft `presale_inventory` record with:
- `farm_id` from the batch
- `farm_breed_id` from the batch eggs
- `title` auto-generated: e.g. "Chicks from [batch_name]"
- `quantity_available` = egg count (estimate, can be adjusted)
- `presale_price` = 0 (user sets real price later)
- `available_date` = expected_hatch_date
- `is_active` = false (draft state, user activates when ready)

---

## Technical Plan

### Step 1: Fix RLS policy on `incubation_batch_eggs`
Broaden the INSERT policy to include `manager` role so all farm staff who can create batches can also insert eggs:

```sql
DROP POLICY "Users can create batch eggs for their farms" ON incubation_batch_eggs;
CREATE POLICY "Users can create batch eggs for their farms" ON incubation_batch_eggs
  FOR INSERT WITH CHECK (
    user_owns_farm(farm_id)
    OR user_has_any_farm_role(farm_id, ARRAY['admin','manager']::app_role[])
  );
```

Also update the UPDATE and DELETE policies similarly.

### Step 2: Surface batch egg insert errors in `IncubationBatches.tsx`
In `handleConfirmedSubmit`, if the batch eggs insert fails, show a toast error and don't silently continue. The batch itself should also be cleaned up (deleted) if eggs fail to save.

### Step 3: Enrich the Batch Detail Dialog in `IncubationBatches.tsx`
Add the following to the detail dialog:
- Incubator name (already available on the batch object via the `incubator` join)
- Notes field
- Days remaining + progress bar
- Candling status summary (count of viable/unclear/infertile)
- Sire/Dam info at batch level (query from the first batch egg's parentage)
- Breed name

### Step 4: Auto-create presale draft in `IncubationBatches.tsx`
After batch + eggs are successfully saved, insert a draft `presale_inventory` record:
- Only if the feature module is unlocked or user is on a paid plan
- Non-blocking: if presale insert fails, log but don't block batch creation
- Show a toast: "Draft presale listing created for this batch"

### Files to modify

| File | Change |
|------|--------|
| Database migration | Fix RLS policy on `incubation_batch_eggs` |
| `src/pages/IncubationBatches.tsx` | Surface egg insert errors, enrich detail dialog, auto-create presale draft |

