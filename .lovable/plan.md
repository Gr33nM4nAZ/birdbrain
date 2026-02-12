

# Add Egg Selection and Move-to-Carton Feature

## What You'll Get

Tapping individual eggs in the carton grid will select them (highlighted border). A "Move Selected" button appears, opening a dialog where you pick the destination carton. The eggs are reassigned to available slots in the new carton using the gap-finding algorithm already in place.

## How It Works

1. **Tap to select** -- Each egg slot becomes tappable. Tapping an egg toggles it as "selected" (shown with a ring/highlight). Tapping again deselects it.
2. **Selection toolbar** -- When 1+ eggs are selected, a sticky action bar appears at the bottom of the carton card with the count and a "Move to..." button.
3. **Move dialog** -- A new `MoveEggsDialog` opens showing all other cartons on the farm with their fill level. Only cartons with enough free slots are selectable.
4. **On confirm** -- The selected eggs are updated in the database: `carton_id` changes to the target, `carton_slot_number` is reassigned via gap-finding (first available slot 1 to capacity), and `is_for_incubation` is updated to match the destination carton's purpose.

## Technical Details

### New Component: `src/components/MoveEggsDialog.tsx`

A dialog that receives:
- `selectedEggs: Egg[]` -- the eggs to move
- `sourceCartonId: string` -- where they're coming from
- `cartons: Carton[]` -- all farm cartons (to show as targets)
- `getCartonEggs(id)` -- to calculate available space
- `onSuccess()` -- callback to refetch data

Logic on confirm:
1. Query used slots in target carton
2. Find available slots via gap-finding (1 to capacity)
3. For each selected egg, update `carton_id`, `carton_slot_number`, and `is_for_incubation` to match target carton's purpose
4. Toast success, call `onSuccess()`

### Modified: `src/pages/Cartons.tsx`

- Add `selectedEggs` state: `Record<string, Set<string>>` (cartonId -> set of egg IDs)
- Make each egg slot clickable with an `onClick` that toggles selection
- Show a visual ring (`ring-2 ring-primary`) on selected eggs
- Show a "Move X eggs" button when selections exist
- Wire up `MoveEggsDialog`

### Database

No schema changes needed. The existing `validate_egg_slot_number` trigger already prevents out-of-range assignments. The update just changes `carton_id` and `carton_slot_number` on existing egg rows.

### Files to Create/Modify

| File | Change |
|------|--------|
| `src/components/MoveEggsDialog.tsx` | New -- target carton picker + move logic |
| `src/pages/Cartons.tsx` | Add egg selection state, clickable egg slots, move button, dialog wiring |

