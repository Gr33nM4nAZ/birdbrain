

# Fix: Egg Count Mismatch in Cartons

## The Problem

The visual carton grid only renders slots 1 through capacity (e.g., 1-12), but eggs are being assigned slot numbers beyond the capacity (13, 14, 16, etc.). These "phantom" eggs are counted in the fill level but are invisible in the grid.

**Your carton right now:** CRT-001 has eggs at slots 8, 10, 12, 14, and 16. The grid shows slots 1-12, so slots 14 and 16 are invisible -- hence "5/12" count but only 3 eggs visible.

## Root Cause

In `EggCollectionMode.tsx`, the slot assignment logic finds the highest existing slot number and increments from there, rather than finding the next empty slot within the carton's capacity:

```text
highestSlot = max(existing slots)  // e.g. 12
nextSlot = highestSlot + 1         // 13 -- out of range!
```

This means if slot 12 is occupied but slot 1 is empty, new eggs get assigned to slot 13+ instead of filling the gaps.

## Fix (Two Parts)

### Part 1: Fix the slot assignment logic in EggCollectionMode

**File:** `src/components/duties/EggCollectionMode.tsx` (lines ~839-847)

Replace the "highest slot + 1" approach with the same "find next empty slot within capacity" logic already used correctly in `CartonCollectionDialog.tsx`:

```text
Before: Get max slot number, add 1 (can exceed capacity)
After:  Query all used slots, find first gap from 1 to capacity
```

Specifically:
- Query all used `carton_slot_number` values for the carton (not just the highest)
- Build a Set of used slots
- For each staged egg, iterate from 1 to capacity to find the first unused slot
- If no empty slot exists, the carton is full -- reject the insert

### Part 2: Clean up existing bad data

Run a one-time data fix for carton `5ad8bd4f` (the user's free account carton) to reassign the out-of-range slot numbers to empty slots:

- Egg at slot 14 -> move to slot 1 (or next available)
- Egg at slot 16 -> move to slot 2 (or next available)

This will be done via a database migration that finds eggs with `carton_slot_number > capacity` and reassigns them.

### Part 3: Add a database-level safety net

Add a trigger on the `eggs` table that prevents inserting/updating a `carton_slot_number` greater than the carton's `capacity_eggs`. This catches any future edge case regardless of which UI path is used.

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Replace "highest + 1" slot logic with gap-finding loop |
| Database migration | Fix existing out-of-range slots and add validation trigger |

## Result

- All egg collection paths (EggCollectionMode, CartonCollectionDialog, EggCollectionDialog) will assign slots within capacity
- The visual grid will always match the count
- The database trigger prevents this from ever happening again

