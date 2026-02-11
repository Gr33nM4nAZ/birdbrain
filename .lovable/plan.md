

# Hide Remaining Points in Egg Collection Mode

## The Problem

Points are still showing in two places within the Egg Collection screen (`EggCollectionMode.tsx`):

1. **Header badge**: The gold "2 pts" badge next to the Egg Collection title
2. **"2 pts" text at top of page**: Same badge rendered prominently
3. **Points animation overlay**: The `<PointsEarned>` bounce animation on completion
4. **Completion toast**: Says "earned X points!" in the success message

The trophy icons on the duty card list (first screenshot) should already be gone from the last edit -- that may just need a page refresh.

## Changes

**File: `src/components/duties/EggCollectionMode.tsx`**

| What | Action |
|------|--------|
| `<PointsEarned>` overlay (lines 1082-1087) | Remove the animated points popup |
| Gold badge with Trophy + "X pts" (lines 1118-1121) | Remove the badge entirely |
| Toast message (line 1049) | Change from "earned X points" to just "You collected X eggs" |
| `showPointsAnimation` state + `points` variable | Keep in code (harmless), or remove display references only |

## What Stays

- `point_value` still tracked in the database
- `bonusPoints` / `totalPoints` calculation still runs (writes to DB)
- Confetti celebration on completion stays
- Streaks stay visible

## Result

The Egg Collection screen will show the title, egg count, and voice controls -- but no trophy icons or point values anywhere.

