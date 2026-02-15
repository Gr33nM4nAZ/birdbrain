

# Refactor EggCollectionDialog to Use Shared Hooks

## The Problem

`EggCollectionDialog.tsx` was never migrated to the shared hooks. It still contains:

- Its own `generateNextCartonNumber()` function (line 51) -- duplicates `useCartonManagement`
- Its own `findNextEmptySlot()` function (line 224) -- duplicates `useEggCollection`
- Its own `handleCreateCarton()` with direct `supabase.from('cartons').insert()` (line 237) -- duplicates `useCartonManagement.createCarton`
- Its own `confirmAndSaveEggs()` with direct `supabase.from('eggs').insert()` (line 314) -- duplicates `useEggCollection.confirmAndSave`
- Its own `removeEgg()` with direct `supabase.from('eggs').delete()` (line 387) -- duplicates `useEggCollection.removeEgg`

Meanwhile, `CartonCollectionDialog` and `Cartons.tsx` were already migrated. This means eggs saved from the nesting box dialog use completely different code paths than the other two UIs.

## The Fix

Replace all duplicate logic in `EggCollectionDialog.tsx` with calls to `useEggCollection` and `useCartonManagement`.

### Specific changes in `EggCollectionDialog.tsx`:

1. **Remove** the local `generateNextCartonNumber` function (lines 50-61)
2. **Remove** the local `Carton` and `StagedEgg` interfaces (lines 29-45) -- import from shared hooks instead
3. **Replace** `useCartonEggs` import with `useEggCollection` and `useCartonManagement`
4. **Replace** `handleCreateCarton` (lines 237-264) with `useCartonManagement.createCarton()`
5. **Replace** `findNextEmptySlot` (lines 223-234) -- use the shared hook's slot-finding or keep a lightweight local version that accounts for staged eggs
6. **Replace** `confirmAndSaveEggs` (lines 314-384) with `useEggCollection.confirmAndSave()`
7. **Replace** `removeEgg` (lines 387-404) with `useEggCollection.removeEgg()`
8. **Remove** direct `supabase` import since all DB operations go through hooks

### What stays the same:
- Voice input handling (unique to this dialog)
- The visual UI layout and slot grid
- Local staging logic (stage eggs in memory before confirming)

## Technical Details

The `confirmAndSaveEggs` replacement maps staged eggs to the `StagedEgg` type from `useEggCollection`, then calls `confirmAndSave()`:

```
// Before: 150+ lines of manual supabase insert logic
// After:
const result = await confirmAndSave(
  stagedEggs.map(s => ({
    id: s.id,
    shell_color: s.shell_color,
    egg_size: s.egg_size,
    weight_g: s.weight_g,
    nesting_box_id: selectedBox.id,
    nesting_box_name: selectedBox.name_or_number,
    slot_number: s.slot_number,
  })),
  {
    farmId,
    userId: user.id,
    cartonId: activeCarton.id,
    cartonCapacity: activeCarton.capacity_eggs,
    cartonDestination: activeCarton.destination || 'sale',
    housingId: selectedBox.housing_id,
    nestingBoxId: selectedBox.id,
  }
);
```

The `handleCreateCarton` replacement:

```
// Before: direct supabase insert
// After:
const newCarton = await createCarton({
  capacity: 12,
  destination: activeCarton?.destination || 'sale',
});
if (newCarton) setActiveCartonId(newCarton.id);
```

## File to Modify

| File | Change |
|------|--------|
| `src/components/EggCollectionDialog.tsx` | Remove all duplicate DB logic; import and use `useEggCollection` + `useCartonManagement` shared hooks |

## Expected Outcome

All three egg collection UIs (EggCollectionMode, EggCollectionDialog, CartonCollectionDialog) use the exact same code paths for saving eggs, creating cartons, and finding slots. A save from any UI triggers `useCartonEggs.refetch()`, keeping everything in sync.

