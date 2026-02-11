

# Plan: Hide Points Displays (Keep Tracking)

## What Changes

Remove all visible points UI while keeping the underlying `point_value` tracking in the database untouched. This way, when you're ready to launch a points system, the data is already there.

## Places to Hide Points

### 1. Duties Page Stats Bar (`src/pages/Duties.tsx`)
- Remove the `<PointsDisplay>` component from the gamification stats bar (the "28 total pts" shown at the bottom of the stats card)
- Remove the `PointsDisplay` import
- Keep streak badge -- that stays

### 2. Duty Cards (`src/components/duties/DutyCard.tsx`)
- **Full card view**: Remove the Trophy icon + points number in the top-right corner of each duty card (lines 226-230)
- **Compact card view**: Remove the points badge (lines 153-158)
- Keep the `points` variable assignment -- it's still used for tracking

### 3. Duty Detail Page (`src/pages/DutyDetail.tsx`)
- Remove the `<PointsEarned>` animation overlay that shows "+X pts!" on completion
- Remove the points Badge next to the duty title ("3 pts")
- Change the "Complete Duty (+3 pts)" button text to just "Complete Duty"
- Change the toast message from "You earned 3 points" to "Duty completed successfully"
- Keep the `point_value` write to the database on completion

### 4. Duty Templates Page (`src/pages/DutyTemplates.tsx`)
- Hide the Trophy badge on active duty cards showing point values
- Hide the "X pts" display on available template cards
- Keep `point_value` stored when creating duties from templates

### 5. Daily Duty Recall (`src/components/dashboard/DailyDutyRecall.tsx`)
- Check if points are shown in the recall dialog and hide if so

## What Stays
- `point_value` column in `farm_duties` -- still saved
- `total_duty_points` in `profiles` -- still incremented on completion
- `PointsEarned` and `PointsDisplay` components -- kept in codebase, just not rendered
- All tracking logic remains intact for future use

## Files to Modify

| File | Change |
|------|--------|
| `src/pages/Duties.tsx` | Remove `PointsDisplay` from stats bar |
| `src/components/duties/DutyCard.tsx` | Remove Trophy + points from both card variants |
| `src/pages/DutyDetail.tsx` | Remove points animation, badge, and button text |
| `src/pages/DutyTemplates.tsx` | Remove points badges from template/duty cards |
| `src/components/dashboard/DailyDutyRecall.tsx` | Remove any points display if present |

