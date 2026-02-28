

## Current State

The `generate-daily-duties` edge function creates candling duties **on the day they're due** (e.g., Day 5 Candling appears on day 5, Day 13 Candling on day 13). It does NOT pre-create all milestone duties when a batch is started.

The "Log Candling" button in the batch detail dialog works independently -- it's a direct candling interface, not tied to the duty system.

There are no candling duties pre-created at batch initiation time.

## What Needs to Change

When a new incubation batch is initiated, **pre-create all milestone duty instances** (Day 5 Candling, Day 13 Candling, Day 18 Lockdown, Hatch Check) with their calculated `scheduled_for_date` so they appear on the duty calendar immediately. This gives users visibility into upcoming milestones.

## Implementation

### 1. Add milestone duty pre-creation to batch initiation (`IncubationBatches.tsx`)

After the batch is successfully inserted, call a helper function that:
- Calculates milestone dates using the same scaling logic as the edge function (proportional to `incubation_period_days`)
- Creates `duty_instances` for each milestone with status `pending` and the correct `scheduled_for_date`, `related_batch_id`, and `related_incubator_id`
- Uses `getOrCreateFarmDuty` pattern (find or create a farm_duty with category `incubation`)

### 2. Create a shared helper (`src/lib/incubationMilestones.ts`)

Extract the milestone calculation logic so both the edge function and the frontend share the same constants:
- `DEFAULT_MILESTONES` array (day 5, 13, 18, 21)
- `scaleMilestones(incubationPeriodDays)` function
- `createMilestoneDuties(farmId, batchId, incubatorId, startDate, incubationPeriodDays)` function that inserts the duty instances

### 3. Deduplicate in the edge function

The daily `generate-daily-duties` function already checks for existing duties by `related_batch_id` + notes, so pre-created duties won't be duplicated. No changes needed to the edge function.

### 4. Show milestones on the duty calendar

Pre-created duties will automatically appear on `DutyCalendar.tsx` since they're standard `duty_instances` rows with future `scheduled_for_date` values.

