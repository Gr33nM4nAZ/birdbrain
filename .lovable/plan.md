

## Make Egg Info Accessible on Mobile via Long-Press

Tooltips (hover) already work on desktop showing shell color and age. On mobile there's no hover, so we need a touch-friendly alternative.

### Approach: Long-Press to Show Info Popover

- **Desktop**: Keep existing Radix Tooltip (hover) -- no change
- **Mobile**: Add a long-press handler (500ms press-and-hold) that shows a small toast or popover with the egg's color and age info
- **Single tap** remains for selection/deselection (no change)

### Changes

**`src/pages/Cartons.tsx`** (~lines 270-298)

1. Add a `useRef` + touch event handlers (`onTouchStart`, `onTouchEnd`, `onTouchMove`) to detect long-press (500ms timer)
2. On long-press, show a toast via the existing `useToast` hook with the egg's shell color and age label
3. Cancel the long-press timer if the finger moves or lifts early (so normal taps still work for selection)
4. Prevent the `onClick` from firing after a long-press by tracking a flag

The tooltip hint text on mobile will change from "Tap to select" to "Hold for info, tap to select".

### Why Long-Press Instead of Double-Tap

- Double-tap conflicts with rapid selection of multiple eggs
- Long-press is a well-understood mobile gesture for "more info"
- It doesn't interfere with the existing single-tap selection flow

### Result
- Desktop: hover tooltip shows color + age (unchanged)
- Mobile: long-press (hold ~500ms) shows a toast with color + age info
- Single tap: selects/deselects egg (unchanged on both platforms)
