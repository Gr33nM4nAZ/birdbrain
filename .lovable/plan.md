

# Fix: Duplicate Mic Button / Overflow in Egg Collection Header

## Problem

The voice controls row (line 1167) uses `flex justify-between` with **three children**:
1. Session stats ("0 saved")
2. Voice mode toggle + mic button (Quick / Smart / Voice)
3. ElevenLabs attribution badge

With three items in a `justify-between` row on a narrow mobile screen, the middle group (Quick/Smart/Voice) gets squeezed, and the Voice mic button overflows outside the card's right edge -- appearing as a second floating mic button.

## Fix

Move the ElevenLabs badge **outside** the flex row so the `justify-between` only has two children (stats on left, voice controls on right). This gives the voice controls enough room to fit within the card width.

### Changes in `EggCollectionMode.tsx`

**Lines 1166-1270** -- Restructure:

```
{/* Session stats + Voice Controls */}
<div className="mt-4 flex items-center justify-between gap-2">
  {/* Stats (left) */}
  <div className="flex items-center gap-3 flex-wrap">
    ...stats...
  </div>
  
  {/* Voice Controls (right) */}
  <div className="flex items-center gap-2">
    ...toggle + mic button...
  </div>
</div>

{/* ElevenLabs Attribution - OUTSIDE the flex row, own line */}
{isOnline && (
  <div className="mt-3 pt-3 border-t border-border/30">
    <ElevenLabsBadge variant="banner" />
  </div>
)}
```

The only actual change is moving the ElevenLabs badge div (lines 1264-1269) from **inside** the `justify-between` flex container to **after** it (after the closing `</div>` on line 1270).

Also add `flex-shrink-0` to the voice controls wrapper to prevent the toggle group from compressing on narrow screens, and reduce `min-w-[90px]` on the mic button to `min-w-[80px]` for tighter fit.

## File to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Move ElevenLabs badge outside the flex row; add flex-shrink-0 to voice controls wrapper |

