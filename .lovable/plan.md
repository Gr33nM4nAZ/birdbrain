

## Plan: Complete the Hatch-to-Brooder Lifecycle

### Problem Summary
Four gaps prevent closing out an incubation batch:
1. **HatchCheckMode never updates the incubation batch** — `total_hatched` stays 0, `status` stays `set`
2. **No hatch date picker** — hatch date is hardcoded to today, so you can't record a batch that hatched yesterday
3. **No "End Batch" action** on the Incubation Batches page to formally close a batch
4. **No "Mark Deceased" action** in ChickNursery for chicks that don't survive

### Changes

#### 1. HatchCheckMode — update batch on save (`src/components/duties/HatchCheckMode.tsx`)
After saving chicks to brooders (the existing online path), add:
- Update `incubation_batches` set `total_hatched = totalStagedChicks`, `status = 'hatched'`
- This marks the batch as having active hatch results but not yet formally closed

Add a **hatch date picker** (date input, defaults to today) at the top of the form. Use this date for:
- `brooder_batches.start_date`
- `brooder_chicks.hatch_date`
- Instead of hardcoded `new Date().toISOString().split('T')[0]`

#### 2. Incubation Batches — "End Batch" button (`src/pages/IncubationBatches.tsx`)
On the BatchCard, when the batch is past its expected hatch date or has status `hatched`:
- Show an **"End Batch"** button alongside "Log Candling" and "View Details"
- Clicking opens a confirmation dialog that:
  - Shows the batch summary (eggs set, total hatched, hatch rate)
  - Lets the user enter the actual hatch date if `total_hatched` is still 0 (for manual entry without going through HatchCheckMode)
  - Lets them enter hatched count manually if they didn't use HatchCheckMode
  - On confirm: updates `incubation_batches` set `status = 'completed'`, frees the incubator
- The batch then moves to the "Completed" tab

#### 3. ChickNursery — "Mark Deceased" action (`src/pages/ChickNursery.tsx`)
Add a small "Didn't make it" or deceased icon button on each chick card:
- Confirmation dialog: "Mark this chick as deceased?"
- On confirm: update `brooder_chicks` set `status = 'deceased'`
- Also decrement `brooder_batches.total_chicks_in` (or add a `total_losses` column — simpler to just filter by status)
- The chick disappears from the active nursery view (already filtered by `neq('status', 'deceased')`)

### Files Changed
- **`src/components/duties/HatchCheckMode.tsx`** — add hatch date picker, update incubation batch on save
- **`src/pages/IncubationBatches.tsx`** — add "End Batch" button and confirmation dialog on overdue/hatched batches
- **`src/pages/ChickNursery.tsx`** — add "Mark Deceased" button with confirmation on each chick card

### Technical Notes
- No new database tables needed. `brooder_chicks.status` already supports `'deceased'`. `incubation_batches.status` accepts `'completed'`.
- The incubator is not freed automatically today; the End Batch flow should update `incubators.is_running = false` (or equivalent) so a new batch can be started.

