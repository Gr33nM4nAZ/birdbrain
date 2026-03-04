

## Current State

### 1. Duty Templates — NOT auto-adopted for new farms
The `global_duty_templates` table has 10 great templates (Egg Collection, Feed & Water, Health Check, Clean & Inspect, Brooder Chick Check, all incubation milestones). However, new farms do **not** automatically get `farm_duties` created from these templates. Only your farm and one test farm have duties — the "What" farm only got an Egg Collection duty because QR code scanning triggered `getOrCreateEggCollectionDuty()`. New users start with zero duties.

### 2. Starter Infrastructure — PARTIALLY done
The `handle_new_farm()` trigger currently **only** creates a `farm_users` record (owner role). Despite the memory note mentioning "Main Coop, Starter Flock, Box A1", the live function does **not** create those. Some test farms have manually created housing but no flocks or nesting boxes. New users get an empty farm.

### 3. Bird Naming — Name is optional but no guidance
`display_name` is nullable in the database, and the AddBird form doesn't require it. But there's no helper text telling users it's optional or that a name will be auto-generated. If left blank, it stays `null` and shows as "Unnamed Bird" throughout the app.

## Plan

### Fix 1: Auto-adopt starter duties on farm creation

Update the `handle_new_farm()` trigger to also insert `farm_duties` rows from the 3 most essential `global_duty_templates`:
- **Egg Collection** (daily)
- **Housing: Daily Feed & Water** (daily)  
- **Flock: Health Check** (weekly)

This gives every new farm a working duty system out of the box. Incubation duties are generated dynamically when batches are created, so they don't need to be pre-adopted.

**Implementation:** SQL migration to replace the `handle_new_farm()` function body.

### Fix 2: Auto-create starter infrastructure on farm creation

Extend `handle_new_farm()` to also create:
- **Housing** record: "Main Coop" (type: coop)
- **Nesting Box** record: "Box A1" (linked to Main Coop)
- **Flock** record: "Starter Flock"

And link the auto-adopted Feed & Water duty to the Main Coop housing, and Egg Collection duty to the Main Coop housing.

**Implementation:** Same SQL migration — extend the trigger function.

### Fix 3: Auto-generate bird names when left blank

Add a fun auto-naming system:
- Update the `AddBird.tsx` form to show helper text under the Nickname field: *"Optional — if left blank, we'll give your bird a fun auto-generated name!"*
- In the `handleSubmit` function, if `displayName` is empty, generate a name like "Bird #N" (where N = count of existing birds + 1) or pick from a pool of fun poultry names (e.g., "Clucky", "Nugget", "Henrietta", "Colonel", "Pecky").

**Implementation:** 
- `src/pages/AddBird.tsx` — Add helper text and auto-name generation logic in submit handler.

### Files to change
- **Database migration** — Replace `handle_new_farm()` to create starter housing, nesting box, flock, and 3 core duties
- **`src/pages/AddBird.tsx`** — Add "optional" helper text and auto-name generation when blank

