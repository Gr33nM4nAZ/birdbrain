

# Fix: Farm Timezone-Aware Date Handling

## Problem

The system determines "today" inconsistently and ignores the farm's configured timezone:

| Location | How it gets "today" | Issue |
|----------|-------------------|-------|
| Edge function (`generate-daily-duties`) | `new Date().toISOString().split('T')[0]` | Uses **UTC** -- at 5am ET on the 20th, UTC says it's already the 20th, but duties were generated for the 19th UTC the day before |
| Dashboard widgets (`FeedWaterStatusWidget`, `DailyDutyRecall`, `TeamDutyOverview`) | `format(new Date(), 'yyyy-MM-dd')` | Uses **browser local time** -- better, but still doesn't match the farm's timezone |
| Duty page (`Duties.tsx`) | `format(startOfDay(now), 'yyyy-MM-dd')` | Same browser-local issue |
| Scan handler (`ScanHandler.tsx`) | `format(new Date(), 'yyyy-MM-dd')` | Same issue |
| Duty helpers (`dutyHelpers.ts`) | `new Date().toISOString().split('T')[0]` | Uses **UTC** |

The farm has a `timezone` field (e.g. `America/New_York`) that should be the single source of truth for what "today" means on that farm.

## Solution

### 1. Create a shared utility: `getFarmToday(timezone)`

A single helper function that returns `YYYY-MM-DD` for "today" in the farm's timezone. All client-side code will use this instead of `format(new Date(), 'yyyy-MM-dd')`.

```typescript
// src/lib/farmDateUtils.ts
import { toZonedTime, format as formatTz } from 'date-fns-tz';

export function getFarmToday(farmTimezone: string | null): string {
  const tz = farmTimezone || 'America/New_York';
  const nowInFarmTz = toZonedTime(new Date(), tz);
  const year = nowInFarmTz.getFullYear();
  const month = String(nowInFarmTz.getMonth() + 1).padStart(2, '0');
  const day = String(nowInFarmTz.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

### 2. Update the Edge Function to be timezone-aware

The `generate-daily-duties` edge function must query each farm's timezone and generate duties using the farm's local date. This is the most critical fix because it determines what date is stamped on `scheduled_for_date`.

Changes to `supabase/functions/generate-daily-duties/index.ts`:
- Instead of one global `today`, determine "today" per-farm by reading `farms.timezone`
- Group stations/assignments by farm, then compute the correct local date for each farm

### 3. Update all client-side "today" calculations

Replace every `format(new Date(), 'yyyy-MM-dd')` and `new Date().toISOString().split('T')[0]` with `getFarmToday(currentFarm?.timezone)` in these files:

- `src/components/dashboard/DailyDutyRecall.tsx` (line 74)
- `src/components/dashboard/FeedWaterStatusWidget.tsx` (line 50)
- `src/components/dashboard/TeamDutyOverview.tsx` (line 34)
- `src/pages/Duties.tsx` (lines 102-110)
- `src/pages/ScanHandler.tsx` (lines 179, 358, 463)
- `src/lib/dutyHelpers.ts` (line 82 area)

### 4. Fix the `wasShownToday` / `markShownToday` in DailyDutyRecall

These also use `format(new Date(), 'yyyy-MM-dd')` which should use the farm timezone so the recall prompt resets at midnight in the farm's timezone, not the browser's.

## Files to Create/Modify

| File | Action |
|------|--------|
| `src/lib/farmDateUtils.ts` | **Create** -- shared `getFarmToday()` utility |
| `supabase/functions/generate-daily-duties/index.ts` | **Modify** -- compute "today" per-farm using each farm's timezone |
| `src/components/dashboard/DailyDutyRecall.tsx` | **Modify** -- use `getFarmToday(currentFarm?.timezone)` |
| `src/components/dashboard/FeedWaterStatusWidget.tsx` | **Modify** -- use `getFarmToday(currentFarm?.timezone)` |
| `src/components/dashboard/TeamDutyOverview.tsx` | **Modify** -- use `getFarmToday(currentFarm?.timezone)` |
| `src/pages/Duties.tsx` | **Modify** -- use farm-timezone-aware date for filters |
| `src/pages/ScanHandler.tsx` | **Modify** -- use `getFarmToday()` for duty matching |
| `src/lib/dutyHelpers.ts` | **Modify** -- use `getFarmToday()` |

No database schema changes needed -- the `farms.timezone` column already exists.

