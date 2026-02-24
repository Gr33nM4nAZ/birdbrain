

## Swap Egg Freshness and Selection Indicators

Currently:
- Egg icon border = freshness/age color
- Carton slot border = selection highlight

After this change:
- Carton slot border = freshness/age color (always visible for eggs)
- Egg icon = clean (no age border), showing pure shell color
- Egg icon border = selection highlight (ring appears when tapped)

### Changes

**1. `src/pages/Cartons.tsx` (~lines 270-290)**

For each carton slot `<div>`:
- When an egg is present, apply the age-based border color to the slot's border using `getEggAgeBorderColor(egg.laid_date)` as an inline style
- Use a visible 2px solid border in the freshness color (green/yellow/orange/red)
- When the egg is **selected**, add a ring/scale effect on the **egg icon itself** (not the slot)
- Remove `showAgeBorder={true}` from the `EggIcon` so the egg renders without an age border, showing clean shell color

The slot div styling becomes:
- Has egg, not selected: `border-2` with freshness color via inline style
- Has egg, selected: same freshness border on slot + `ring-2 ring-primary scale-110` on the EggIcon
- Empty slot: unchanged dashed border

**2. `src/components/EggIcon.tsx`** -- No changes needed. We simply stop passing `showAgeBorder={true}`, so the egg renders without the outer age ring.

### Visual Result
- Idle eggs: clean, colorful egg icon inside a freshness-colored slot border -- easy to see shell color
- Selected eggs: egg icon gets a primary-color ring highlight, slot still shows freshness
- Empty slots: unchanged dashed placeholder
