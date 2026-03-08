

## Bulk Add Birds

### Problem
Currently, birds can only be added one at a time through a full-page form with many fields. Farmers who purchase or hatch a group of birds (e.g., 10 chicks from the same batch) need to repeat the entire process for each bird.

### Solution
Build a **Bulk Add Birds** page accessible from the Birds list page. It uses a streamlined "shared defaults" pattern: the user sets common fields once (breed, sex, housing, flock, source, parents), then adds multiple birds in a row list where only per-bird overrides (name, band ID, band color, weight) are needed.

### UI Design

**Step 1 — Shared Defaults (top section)**
A card with the fields that are typically the same across a batch:
- **Breed** (required) — dropdown of farm_breeds
- **Sex** — dropdown (Male / Female / Unknown)
- **Housing** — dropdown with "+ Add New" quick-add (reuse existing pattern)
- **Flock** — dropdown with "+ Add New" quick-add
- **Hatch Source** — dropdown
- **Hatch Date** — date picker
- **Sire** — dropdown of male birds + "None/Unknown"
- **Dam** — dropdown of female birds + "None/Unknown"

**Step 2 — Bird Rows (bottom section)**
A table/card-list where each row represents one bird:
| # | Nickname | Band Color | Leg Band ID | Weight (lbs) | Sex (override) | Breed (override) | Remove |
Each row inherits from shared defaults but can override sex and breed individually.

- "**+ Add Row**" button appends a new row (start with 2 rows)
- "**+ Add 5**" / "**+ Add 10**" quick buttons for fast expansion
- Auto-generated fun names (reuse existing `FUN_BIRD_NAMES` logic)
- Total count badge showing "Adding X birds"

**Step 3 — Submit**
- "Save All Birds" button inserts all rows in a single batch `supabase.from('farm_birds').insert([...])` call
- Progress toast showing "Saved X of Y birds"
- Respects subscription limits via `canAddMoreBirds`
- Navigates back to `/birds` on success

### Technical Details

**New file:** `src/pages/BulkAddBirds.tsx`
- Reuses the same data-fetching pattern from `AddBird.tsx` (breeds, housing, flocks, male/female birds)
- Reuses the quick-add Housing/Flock dialogs
- State: `sharedDefaults` object + `birdRows` array
- Each row: `{ id: string, displayName, bandColor, legBandId, weight, sexOverride?, breedOverride? }`
- On submit: maps rows into `farm_birds` insert objects, merging shared defaults with per-row overrides
- Uses `species_group` from the selected breed (shared or overridden)

**Route:** Add `/birds/bulk-add` to `App.tsx`

**Entry point:** Add a "Bulk Add" button next to the existing "Add Bird" button on the Birds list page (`src/pages/Birds.tsx`)

**No database changes needed** — uses existing `farm_birds` table with batch insert.

