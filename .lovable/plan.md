

# Fix: Dam Bird Selection in Carton Mode + Auto-Breed from Dam

## Problem

1. **Dam bird selector hidden in "Select from Cartons" mode**: The dam bird dropdown is wrapped in `{creationMode === 'manual' && (...)}` (line 487), so when you use carton mode, you only see a "Dam Breed" dropdown -- not your actual birds.

2. **"Unassigned eggs need a breed" message**: Instead of pulling the breed automatically from the selected dam bird's profile, the UI asks you to manually pick a breed. This is redundant if you've already selected a dam bird.

## Fixes

| Change | Detail |
|--------|--------|
| Show dam bird selector in BOTH modes | Remove the `creationMode === 'manual'` guard around the Dam bird dropdown so it appears in carton mode too |
| Auto-populate breed from selected dam | When a dam bird is selected, automatically resolve her `farm_breed_id` and use it for unassigned eggs -- no manual breed picker needed |
| Hide breed fallback when dam bird is selected | Only show "Dam Breed for Unassigned Eggs" if the dam bird is set to "Unknown" AND there are unassigned eggs |

## Technical Details

**File: `src/pages/IncubationBatches.tsx`**

In the `ParentSelectors` component:

1. **Remove `creationMode === 'manual'` guard** from the Dam bird `<Select>` block (around line 487). The dam selector should always be visible.

2. **Auto-set `damBreedId` from selected bird**: When `damBirdId` changes to a real bird, look up that bird's `farm_breed_id` from `farmBirds` and set `damBreedId` automatically. Clear it when set back to Unknown.

3. **Update `showDamBreed` logic**: Change the condition so the breed fallback only shows when `damBirdId === UNKNOWN` AND there are unassigned eggs (in carton mode) or always in manual mode. Since the breed is now auto-resolved from the bird, the breed picker becomes optional/hidden when a bird is selected.

4. **Update `handleConfirmedSubmit`**: For unassigned eggs in carton mode, use the dam bird's `farm_breed_id` as the breed fallback, so no manual breed selection is needed.

