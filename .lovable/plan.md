

# Parent Bird Selection for Incubation Batches

## Current State

- The incubation batch creation form has two modes: "Manual Entry" and "Select from Cartons"
- In "Select from Cartons" mode, each egg already has a `parent_bird_id` (the hen that laid it) via the egg record
- The `incubation_batch_eggs` table stores `parent_bird_id` and `farm_breed_id`
- There is only a single "fallback breed" selector that appears when eggs have no bird assigned
- No sire (rooster/drake) selection exists at all
- The `farm_birds` table has a `sex` column that can identify males vs females

## What Changes

### 1. Database: Add sire/dam columns to `incubation_batch_eggs`

Add two new nullable columns:
- `sire_bird_id` (UUID, FK to farm_birds) -- the male parent
- `dam_bird_id` (UUID, FK to farm_birds) -- the female parent (replaces the role of `parent_bird_id`)
- `sire_breed_id` (UUID, FK to farm_breeds) -- breed of sire when sire bird is unknown
- `dam_breed_id` (UUID, FK to farm_breeds) -- breed of dam when dam bird is unknown

The existing `parent_bird_id` and `farm_breed_id` columns are kept for backward compatibility.

### 2. UI: Redesign parent selection in the batch creation dialog

**For "Select from Cartons" mode:**
- Each egg already knows its hen (dam) via `egg.bird_id` -- this auto-populates the dam
- Add a **Sire (Rooster) selector** at the batch level: a dropdown listing all male birds on the farm (filtered by `sex = 'male'`)
- If a sire is selected, it applies to all eggs in the batch
- If the sire is unknown, show a **breed selector** for the sire's breed instead

**For "Manual Entry" mode:**
- Add **Dam bird selector** (optional) -- dropdown of female birds
- Add **Sire bird selector** (optional) -- dropdown of male birds
- When either parent is not selected (unknown), show a breed dropdown for that parent's breed
- The existing single "breed" field is removed in favor of the per-parent breed fields

### 3. Logic: Updated batch creation

When saving `incubation_batch_eggs`:
- `dam_bird_id` = the egg's bird_id (hen), or the manually selected dam
- `sire_bird_id` = the selected rooster
- `dam_breed_id` = if dam is unknown, the selected breed for the dam
- `sire_breed_id` = if sire is unknown, the selected breed for the sire
- `parent_bird_id` = kept as `dam_bird_id` for backward compat
- `farm_breed_id` = kept as `dam_breed_id || sire_breed_id` for backward compat

## Technical Details

### Database Migration

```text
ALTER TABLE incubation_batch_eggs
  ADD COLUMN sire_bird_id UUID REFERENCES farm_birds(id) ON DELETE SET NULL,
  ADD COLUMN dam_bird_id UUID REFERENCES farm_birds(id) ON DELETE SET NULL,
  ADD COLUMN sire_breed_id UUID REFERENCES farm_breeds(id) ON DELETE SET NULL,
  ADD COLUMN dam_breed_id UUID REFERENCES farm_breeds(id) ON DELETE SET NULL;
```

### Files Modified

| File | Change |
|------|--------|
| Database migration | Add 4 columns to `incubation_batch_eggs` |
| `src/pages/IncubationBatches.tsx` | Replace single breed fallback with sire/dam bird selectors + per-parent breed fallbacks; fetch male/female birds; update submit logic |

### UI Flow

1. User opens "Start New Batch" dialog
2. In **Select from Cartons** mode:
   - Eggs are selected (each already has its dam/hen from collection)
   - A "Sire (Rooster)" dropdown appears showing all male birds
   - If user selects "Unknown Sire", a breed dropdown appears for the sire's breed
   - If any eggs lack a hen, a "Dam Breed" dropdown appears for those eggs
3. In **Manual Entry** mode:
   - "Sire Bird" dropdown (male birds + "Unknown" option)
   - "Dam Bird" dropdown (female birds + "Unknown" option)  
   - Breed selectors appear only for whichever parent is marked unknown
4. On submit, all parentage data is saved to `incubation_batch_eggs`

