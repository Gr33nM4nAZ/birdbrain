

## Investigation Findings

**Why presale inventory is empty:** The presale draft creation at batch start (line 350-371 of `IncubationBatches.tsx`) is gated by `if (breedId)` — if neither a Dam breed nor Sire breed was resolved when you created the batch, `breedId` is null and the entire presale insert is skipped silently. Your "Spring Chicks 202601" batch has no `incubation_batch_eggs` records either, suggesting the breed ID was null at creation time which caused the `farm_breed_id` NOT NULL constraint to fail on `incubation_batch_eggs`, and since the presale code runs after, it also had no breed to work with.

**Will hatched chicks auto-go into inventory?** No — currently there is zero automation linking hatch completion to presale inventory. The `HatchCheckMode` saves chicks to `brooder_batches`/`brooder_chicks` but never touches `presale_inventory`. The presale draft is a one-shot creation at batch start and is never updated afterward.

---

## Plan: Fix Presale Inventory Lifecycle

### 1. Make presale draft creation more resilient (`src/pages/IncubationBatches.tsx`)
- If `breedId` is null, still create the presale draft using a fallback title like "Mixed Chicks" and set `farm_breed_id` from the first available farm breed, or skip gracefully with a visible warning toast instead of silent failure
- Log errors from the presale insert (currently caught and swallowed)

### 2. Auto-update presale inventory on hatch completion (`src/components/duties/HatchCheckMode.tsx`)
- After successfully saving chicks to `brooder_batches`/`brooder_chicks` in `confirmAndSave`:
  - Look up the `presale_inventory` record linked to the incubation batch (via `notes` field containing the batch ID, or by matching `available_date` + `farm_breed_id`)
  - Update `quantity_available` to the actual hatched count (total chicks saved)
  - If no presale record exists, create one automatically as a draft
- This ensures the presale inventory reflects actual hatch results, not just the number of eggs set

### 3. Link presale to batch properly (`src/pages/IncubationBatches.tsx`)
- The `presale_inventory` table has a `brooder_batch_id` column but the presale draft is created before any brooder batch exists. Add the `incubation_batch_id` to the `notes` field in a parseable format so HatchCheckMode can find it, OR query by `available_date` + `farm_id` + breed match

### Files Changed
- **`src/pages/IncubationBatches.tsx`** — improve presale draft creation resilience, better error reporting
- **`src/components/duties/HatchCheckMode.tsx`** — auto-update/create presale inventory record after saving hatched chicks

