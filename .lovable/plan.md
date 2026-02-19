

# Nesting Box Duty Integration and Daily Auto-Generation

## Overview

Two changes are needed:

1. **Nesting Box "Collect" button creates a duty** instead of opening a standalone egg collection dialog directly.
2. **Daily auto-creation of nesting box egg collection duties**, assigned to configured users.

---

## Part 1: Nesting Box "Collect" Creates a Duty

Currently, the "Collect" button on each nesting box card opens `EggCollectionDialog` directly -- a standalone UI that bypasses the duty system entirely. Instead, it should:

1. Find or create an **egg collection `farm_duty`** for the farm (reusing the pattern from `ScanHandler.tsx`).
2. Create a new **`duty_instance`** for today, linked to the nesting box's housing via `related_housing_id`.
3. Navigate to `/duties/{new_duty_id}`, which already renders the full `EggCollectionMode` UI for egg collection duties.

### Technical Changes

- **Add `related_nesting_box_id`** column to `duty_instances` (UUID, nullable, FK to `nesting_boxes.id`) so we can track which specific nesting box the duty is for.
- **Update `NestingBoxes.tsx`**:
  - Remove `EggCollectionDialog` import and usage.
  - Replace `openCollectDialog(b)` with a function that creates a `duty_instance` and navigates to it.
  - Extract the `getOrCreateEggCollectionDuty` helper from `ScanHandler.tsx` into a shared utility.
- **Update `EggCollectionMode.tsx`** to accept and use `related_nesting_box_id` so the egg collection UI can pre-select the correct nesting box.

---

## Part 2: Daily Auto-Generated Nesting Box Duties

### Concept: Nesting Box Duty Assignments

A new table `nesting_box_duty_assignments` (similar to the existing `station_duty_assignments` pattern) will let farm owners assign a user to each nesting box. The `generate-daily-duties` edge function will then auto-create egg collection duty instances each day for every nesting box that has an assignment.

### Schema

```text
nesting_box_duty_assignments
  - id (UUID, PK)
  - nesting_box_id (UUID, FK -> nesting_boxes.id)
  - farm_id (UUID, FK -> farms.id)
  - assigned_user_id (UUID, nullable)
  - is_active (BOOLEAN, default TRUE)
  - created_at, updated_at (timestamps)
  - UNIQUE(nesting_box_id)
```

### Edge Function Update

Update `generate-daily-duties` to:

1. Query `nesting_box_duty_assignments` alongside `feed_water_stations`.
2. For each nesting box assignment, check if a duty instance already exists for today with that `related_nesting_box_id`.
3. If not, create a new `duty_instance` with:
   - `duty_category = 'egg_collection'`
   - `related_housing_id` from the nesting box
   - `related_nesting_box_id` set to the nesting box ID
   - `assigned_to_user_id` from the assignment

### UI for Managing Assignments

- Add an "Assignments" section to the Nesting Boxes page (or a small dialog per box).
- Each nesting box shows a dropdown to pick which farm team member is assigned.
- Uses a new `useNestingBoxAssignments` hook (mirrors `useStationAssignments`).

---

## Summary of Files Changed

| File | Change |
|------|--------|
| Database migration | Add `related_nesting_box_id` to `duty_instances`, create `nesting_box_duty_assignments` table |
| `src/pages/NestingBoxes.tsx` | Replace `EggCollectionDialog` with duty creation + navigation |
| `src/lib/dutyHelpers.ts` (new) | Shared `getOrCreateEggCollectionDuty` utility |
| `src/hooks/useNestingBoxAssignments.tsx` (new) | Hook for managing nesting box user assignments |
| `src/components/duties/EggCollectionMode.tsx` | Accept `nestingBoxId` prop to pre-filter |
| `supabase/functions/generate-daily-duties/index.ts` | Add nesting box duty auto-generation |
| `src/pages/DutyDetail.tsx` | Pass `nestingBoxId` to `EggCollectionMode` |

