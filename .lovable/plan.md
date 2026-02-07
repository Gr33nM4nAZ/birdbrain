

# Plan: Fix Carton and Egg Data Synchronization Issues

## Problems Identified

After analyzing the database and code, I found **three distinct issues** causing cartons to show incorrect data:

### Issue 1: Duplicate Carton Numbers
There are **two different cartons with the same name "CRT-001"** but different database IDs:
- `5ad8bd4f...` - has 17 eggs assigned
- `deab9df0...` - has 16 eggs assigned (the one shown in your screenshot)

**Root Cause:** The `generateNextCartonNumber()` function in both `Cartons.tsx` and `EggCollectionMode.tsx` calculates the next number only from locally loaded cartons, not from the database. If two users (or components) create cartons at similar times, they can both generate "CRT-001".

### Issue 2: Duplicate Slot Assignments
Multiple eggs are being assigned to the **same slot number** within a carton:
- CRT-001 (5ad8bd4f): Slot 1 has **8 eggs**, slots 2-5 have 2 eggs each
- CRT-001 (deab9df0): Slots 2, 3, 4 have 2 eggs each

**Root Cause:** The slot calculation in `EggCollectionMode.tsx` uses stale local state:
```typescript
const currentCartonEggCount = eggs.filter(e => e.carton_id === activeCarton.id).length;
let currentSlot = currentCartonEggCount + 1;
```
This `eggs` array is fetched once per session and doesn't refresh between saves, so multiple collections can claim the same slot numbers.

### Issue 3: No Database Constraint for Unique Slots
There is no database-level constraint preventing duplicate `(carton_id, carton_slot_number)` combinations, allowing the data corruption to persist.

## Solution Overview

| Fix | Type | Impact |
|-----|------|--------|
| Add unique constraint on slot numbers | Database | Prevents future duplicates |
| Generate carton numbers from database MAX | Code | Prevents duplicate carton names |
| Calculate slot from fresh database query | Code | Prevents duplicate slots |
| Cleanup existing duplicate data | Database | Fixes current corruption |

## Implementation Details

### 1. Database Migration: Add Unique Constraint for Slot Numbers

```sql
-- First, we need to clean up existing duplicates by setting unique slot numbers
-- This is a data fix migration

-- Create a function to fix duplicate slots
DO $$
DECLARE
  r RECORD;
  next_slot INTEGER;
BEGIN
  -- For each carton with duplicate slots
  FOR r IN 
    SELECT DISTINCT carton_id 
    FROM eggs 
    WHERE status = 'in_carton' AND carton_id IS NOT NULL
  LOOP
    -- Reassign slot numbers sequentially
    next_slot := 1;
    UPDATE eggs e
    SET carton_slot_number = sub.new_slot
    FROM (
      SELECT id, ROW_NUMBER() OVER (ORDER BY created_at) as new_slot
      FROM eggs
      WHERE carton_id = r.carton_id AND status = 'in_carton'
    ) sub
    WHERE e.id = sub.id;
  END LOOP;
END $$;

-- Now add the unique constraint to prevent future duplicates
ALTER TABLE eggs 
ADD CONSTRAINT eggs_carton_slot_unique 
UNIQUE (carton_id, carton_slot_number);
```

### 2. Database Migration: Add Unique Constraint for Carton Numbers

```sql
-- Add unique constraint for carton numbers per farm
ALTER TABLE cartons
ADD CONSTRAINT cartons_farm_number_unique
UNIQUE (farm_id, carton_number);
```

### 3. Fix `EggCollectionMode.tsx`: Calculate Slots from Fresh Database Query

**Current code (lines 724-726):**
```typescript
// Uses stale local state - can cause duplicates
const currentCartonEggCount = eggs.filter(e => e.carton_id === activeCarton.id).length;
let currentSlot = currentCartonEggCount + 1;
```

**Fixed code:**
```typescript
// Fetch fresh slot count from database to avoid duplicates
const { data: slotData } = await supabase
  .from('eggs')
  .select('carton_slot_number')
  .eq('carton_id', activeCarton.id)
  .eq('status', 'in_carton')
  .order('carton_slot_number', { ascending: false })
  .limit(1)
  .single();

const highestSlot = slotData?.carton_slot_number || 0;
let currentSlot = highestSlot + 1;
```

### 4. Fix `EggCollectionMode.tsx`: Generate Carton Numbers from Database MAX

**Current code (lines 573-582):**
```typescript
const generateNextCartonNumber = () => {
  if (cartons.length === 0) return 'CRT-001';
  const numbers = cartons
    .map(c => {
      const match = c.carton_number?.match(/CRT-(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    })
    .filter(n => !isNaN(n));
  const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
  return `CRT-${String(maxNumber + 1).padStart(3, '0')}`;
};
```

**Fixed code:**
```typescript
const generateNextCartonNumber = async () => {
  // Query database for the highest carton number to avoid duplicates
  const { data } = await supabase
    .from('cartons')
    .select('carton_number')
    .eq('farm_id', currentFarm.id)
    .order('carton_number', { ascending: false })
    .limit(1)
    .single();
  
  if (!data) return 'CRT-001';
  
  const match = data.carton_number?.match(/CRT-(\d+)/);
  const maxNumber = match ? parseInt(match[1], 10) : 0;
  return `CRT-${String(maxNumber + 1).padStart(3, '0')}`;
};
```

### 5. Fix `Cartons.tsx`: Same Carton Number Generation Fix

Apply the same database-queried approach to `generateNextCartonNumber` in `Cartons.tsx` (line 24-34).

### 6. Fix `CartonCollectionDialog.tsx`: Fresh Slot Calculation

**Current code (lines 120-131):**
```typescript
const targetSlot = slotNumber ?? selectedSlot ?? findNextEmptySlot();
// ...
const slotTaken = cartonEggs.some(e => e.carton_slot_number === targetSlot);
```

**Fixed code:**
```typescript
// Query database for next available slot
const { data: existingSlots } = await supabase
  .from('eggs')
  .select('carton_slot_number')
  .eq('carton_id', carton.id)
  .eq('status', 'in_carton');

const usedSlots = new Set((existingSlots || []).map(e => e.carton_slot_number));
const targetSlot = slotNumber ?? selectedSlot ?? (() => {
  for (let i = 1; i <= carton.capacity_eggs; i++) {
    if (!usedSlots.has(i)) return i;
  }
  return null;
})();
```

### 7. Refresh Data After Each Save

In both `EggCollectionMode.tsx` and `CartonCollectionDialog.tsx`, ensure that after inserting eggs, we refresh the local `eggs` state from the database rather than just appending to the local array:

```typescript
// After successful insert, refresh from database
await fetchData(); // or await refetchEggs();
```

## Files to Modify

| File | Changes |
|------|---------|
| Database Migration | Add unique constraints, clean up duplicates |
| `src/components/duties/EggCollectionMode.tsx` | Fix slot calculation (query DB), fix carton number generation (query DB) |
| `src/pages/Cartons.tsx` | Fix carton number generation (query DB) |
| `src/components/CartonCollectionDialog.tsx` | Fix slot calculation (query DB) |
| `src/hooks/useCartonEggs.tsx` | Remove auto-assign logic (no longer needed with constraint) |

## Data Cleanup

Before adding constraints, we need to clean up existing duplicates:
1. Reassign slot numbers sequentially within each carton
2. Merge or rename duplicate carton numbers

## Result After Fix

1. **No more "16/12" displays** - Each carton can only have up to its capacity
2. **Unique slot numbers** - Database constraint prevents duplicates
3. **Unique carton names per farm** - No more duplicate CRT-001
4. **Accurate counts** - Fresh database queries ensure correct calculations
5. **Race condition protection** - Database constraints catch edge cases

