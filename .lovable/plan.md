

## Replace Circle Selection Ring with Egg-Shaped Outline

The current selection highlight uses `ring-2 ring-primary rounded-full` which creates a circular ring around the egg. Instead, the selection indicator should use the same egg-shaped border that `EggIcon` already supports via `showAgeBorder`, but with the primary/selection color instead of the age color.

### Changes

**1. `src/components/EggIcon.tsx`**
- Add a new optional prop `selected` (boolean) to `EggIcon`
- When `selected` is true, draw the outer egg-shaped ellipse border in the primary/selection color (e.g., `hsl(var(--primary))` or a fixed highlight color like `#22d3ee` or the theme primary)
- The `selected` border takes visual priority: if both `showAgeBorder` and `selected` are true, show the selected border color

**2. `src/pages/Cartons.tsx` (~line 282)**
- Remove the wrapper `<div>` with `ring-2 ring-primary rounded-full scale-110`
- Instead, pass `selected={isSelected}` directly to the `EggIcon` component
- Keep `showAgeBorder={false}` (freshness stays on the carton slot border)

### Result
- Idle egg: clean shell color, no egg outline, freshness shown on carton slot border
- Selected egg: egg-shaped highlight outline hugging the egg icon (not a circle), freshness still on slot border
