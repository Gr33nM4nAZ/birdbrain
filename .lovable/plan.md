

## Plan: Add Direct Hatch Recording from Batch Page

### Problem
HatchCheckMode (the screen where you stage chicks into brooders) is **only** accessible by clicking a "Hatch Check" duty. If your current batch was created before milestone duties existed, there's no hatch check duty to click — and thus no way to record which chicks hatched and put them into brooders.

Additionally, the "End Batch" dialog only records a number — it does **not** create brooder batches or chick records. So even if you enter "12 hatched," no chicks appear in the nursery.

### Changes

#### 1. Add "Record Hatch" button on batch cards (`src/pages/IncubationBatches.tsx`)
- On active batches that are at or past hatch day (same condition as "End Batch"), add a **"Record Hatch"** button
- This navigates to a new route like `/hatch-check/:batchId` that opens HatchCheckMode directly, passing the batch ID instead of a duty ID
- This gives you access to the full hatch recording UI (brooder selection, chick staging, date picker) without needing a duty

#### 2. Make HatchCheckMode work without a duty (`src/components/duties/HatchCheckMode.tsx`)
- Accept an optional `batchId` prop as an alternative to the `duty` prop
- When launched via batch ID (no duty), skip duty status updates but still:
  - Load batch info from `incubation_batches`
  - Stage chicks into brooders with date picker
  - Update `incubation_batches.total_hatched` and `status = 'hatched'`
  - Create/update presale inventory
- On completion, navigate back to Incubation Batches page

#### 3. Create route for direct hatch recording (`src/App.tsx`)
- Add route `/hatch-check/:batchId` pointing to a thin wrapper that renders HatchCheckMode with the batch ID

#### 4. End Batch should warn if no chicks recorded
- In the End Batch dialog, if `total_hatched` is 0 and no brooder records exist, show a warning: "No chicks have been recorded in brooder yet. Use 'Record Hatch' first to add chicks to the nursery."
- Still allow manual count entry for cases where chicks were placed in brooders outside the app

### Files Changed
- **`src/pages/IncubationBatches.tsx`** — add "Record Hatch" button on eligible batch cards, add warning in End Batch dialog
- **`src/components/duties/HatchCheckMode.tsx`** — accept optional `batchId` prop, work without a duty object
- **`src/App.tsx`** — add `/hatch-check/:batchId` route
- **New: `src/pages/HatchRecord.tsx`** — thin wrapper page that extracts `batchId` from URL params and renders HatchCheckMode

