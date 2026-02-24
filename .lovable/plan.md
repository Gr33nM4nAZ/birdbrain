

## Make Carton Egg Icons Larger

The egg icons in the carton slot grid currently use `size="sm"` (16px) inside `aspect-square` cells in a 6-column grid with `gap-1`. There's plenty of room in each cell to display a bigger egg.

### Changes

**1. `src/pages/Cartons.tsx` (line ~280)**
- Change `EggIcon` size from `"sm"` to `"md"` (16px to 24px) in the carton slot grid
- Increase the empty slot placeholder from `w-3 h-4` to `w-5 h-6` to match the larger egg size
- Increase grid gap from `gap-1` to `gap-1.5` for slightly better spacing

**2. `src/components/EggIcon.tsx`** -- No changes needed. The existing `"md"` size (24px) is already defined and will work perfectly.

### Summary
This is a one-file, two-line change in `Cartons.tsx`: bump the egg `size` prop and enlarge the empty-slot placeholder. The eggs will go from 16px to 24px, making the colors much easier to distinguish while still fitting comfortably in the grid cells.

