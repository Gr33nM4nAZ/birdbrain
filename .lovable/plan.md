
# Unify Egg Collection: Eliminate Duplicate Code and Data Inconsistencies

## The Problem

There are **three separate egg collection interfaces** that each manage carton/egg data independently, causing continuity errors:

| Component | Lines | Reads Cartons From | Reads Eggs From | Creates Cartons | Saves Eggs |
|-----------|-------|-------------------|-----------------|-----------------|------------|
| `EggCollectionMode.tsx` (Duties) | 1,815 | Own query (local state) | Own query (local state) | Own function | Own insert logic |
| `EggCollectionDialog.tsx` (Nesting Box quick-add) | 768 | Props from parent | `useCartonEggs` hook | Own function | Own insert logic |
| `CartonCollectionDialog.tsx` (Cartons page) | 452 | Props from parent | `useCartonEggs` hook | N/A | Own insert logic |

### Specific inconsistencies found:

1. **EggCollectionMode does NOT use `useCartonEggs`** -- it manages its own `eggs` state array, meaning after collecting via a duty, the Cartons page won't reflect changes until a manual refresh
2. **CartonCollectionDialog has a manual "Mark for Incubation" toggle** that overrides carton-based destination inheritance, contradicting the unified destination model used by the other two components
3. **Three separate `generateNextCartonNumber` implementations** -- one in `Cartons.tsx`, one in `EggCollectionDialog.tsx`, and one in `EggCollectionMode.tsx`
4. **Three separate `confirmAndSave` / `collectEggToSlot` functions** that each build the egg insert payload slightly differently (different fields included/excluded)
5. **Slot-finding logic duplicated** in all three components with slight variations

## The Fix: Extract Shared Hooks

### Step 1: Create `useEggCollection` hook

Extract the core egg-saving logic into a single shared hook that all three UIs consume:

```
src/hooks/useEggCollection.ts
```

This hook will own:
- `stageEgg(color, options)` -- stage an egg locally
- `confirmAndSave(carton, stagedEggs, options)` -- save to DB with slot-finding, collection log creation, and carton status check
- `removeEgg(eggId)` -- remove an egg
- `findNextEmptySlot(cartonId, capacity)` -- gap-finding algorithm (single implementation)

It will use `useCartonEggs` internally so all data stays in sync.

### Step 2: Create `useCartonManagement` hook

Extract carton operations into a shared hook:

```
src/hooks/useCartonManagement.ts
```

This hook will own:
- `generateNextCartonNumber(farmId)` -- single implementation querying DB
- `createCarton(farmId, options)` -- create with destination inheritance
- `reopenCarton(cartonId)` -- change status back to open
- `cartons` state + `fetchCartons()` -- single source of carton data

### Step 3: Refactor the three UIs to use shared hooks

- **EggCollectionMode.tsx**: Replace its 200+ lines of carton/egg management with calls to `useEggCollection` and `useCartonManagement`. Keep all voice/AI/offline logic (that's unique to this component).
- **EggCollectionDialog.tsx**: Replace its carton creation and egg-saving logic with the shared hooks.
- **CartonCollectionDialog.tsx**: Replace its egg-saving logic with the shared hook. Remove the manual "Mark for Incubation" toggle (destination comes from carton).
- **Cartons.tsx**: Replace its `fetchCartons`, `generateNextCartonNumber`, and `handleReopenCarton` with `useCartonManagement`.

### Step 4: Ensure real-time sync

After any egg save from any UI, `useCartonEggs.refetch()` is called, so the Cartons page and duty page always show the same data.

## Files to Create

| File | Purpose |
|------|---------|
| `src/hooks/useEggCollection.ts` | Shared egg staging, saving, slot-finding, and removal logic |
| `src/hooks/useCartonManagement.ts` | Shared carton CRUD, number generation, status management |

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Remove ~200 lines of carton/egg management, use shared hooks |
| `src/components/EggCollectionDialog.tsx` | Remove carton creation and egg-saving logic, use shared hooks |
| `src/components/CartonCollectionDialog.tsx` | Remove egg-saving logic and incubation toggle, use shared hooks |
| `src/pages/Cartons.tsx` | Remove carton fetch/create/reopen logic, use `useCartonManagement` |

## What Does NOT Change

- Voice commands, AI parsing, offline sync (unique to EggCollectionMode)
- The visual UI/UX of each component (they keep their distinct layouts)
- The `useCartonEggs` hook (stays as-is, it's already good)
- Database tables and RLS policies (no schema changes needed)

## Expected Outcome

- Collecting eggs via a duty instantly reflects on the Cartons page (and vice versa)
- One code path for saving eggs means one set of fields, one slot-finding algorithm, one carton-full check
- Carton number generation can never produce duplicates across UIs
- Destination/purpose always comes from the carton (no manual override that conflicts)
