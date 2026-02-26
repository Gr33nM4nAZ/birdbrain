

## Problem Analysis

The "Spring Chicks 202601" batch for Drew's Farm started on **2026-02-18** with an expected hatch date of **2026-03-10**. That means:
- **Day 5 candling** was due on **2026-02-23** (missed)
- **Day 13 candling** is due on **2026-03-03**
- **Day 18 lockdown** is due on **2026-03-08**
- **Day 21 hatch check** is due on **2026-03-10**

**No incubation duty instances exist** for this farm. The `generate-daily-duties` edge function only creates station (feed/water) and nesting box duties -- it has zero logic for incubation-triggered duties. The global duty templates for candling exist but nothing wires them to active batches.

Similarly, there is no humidity monitoring table or daily humidity check duty in the system.

---

## Plan

### 1. Add incubation duty generation to `generate-daily-duties`

**`supabase/functions/generate-daily-duties/index.ts`**

Add a **PART 3: Incubation milestone duties** that:
- Queries all `incubation_batches` with status in `('set', 'incubating', 'candling', 'lockdown', 'hatching')`
- For each batch, calculates milestone dates from `start_date`: day 5, day 13, day 18, day 21
- Checks if today (in the farm's timezone) matches any milestone date
- If so, creates a `duty_instance` linked to the batch's incubator, using an auto-created `farm_duty` (category `incubation`) with the appropriate name (e.g., "Day 5 Candling")
- Skips if a duty instance already exists for that batch + milestone date

### 2. Add daily humidity check duty generation

**Database migration**: Create an `incubator_humidity_logs` table:
- `id`, `farm_id`, `incubator_id` (FK), `logged_by_user_id`, `humidity_percent` (numeric), `temperature_f` (numeric, nullable), `notes`, `created_at`

**`supabase/functions/generate-daily-duties/index.ts`** -- PART 4:
- For every active incubation batch, generate a daily "Humidity & Temp Check" duty instance
- This ensures a daily reminder to log humidity levels for each running incubator

### 3. Backfill the missed Day 5 candling duty

Use the database insert tool to manually create the missed duty instance for the "Spring Chicks 202601" batch (2026-02-23) so it shows up in the user's duty history, even if late.

### 4. Update `farm_duties` category constraint

The current `duty_category` CHECK constraint only allows `'daily', 'health', 'cleaning', 'incubation'`. We also need `'egg_collection'` (already used elsewhere). Migration to update the constraint to include all needed values.

### Technical Details

**Milestone mapping** (chicken, 21-day incubation):
| Milestone | Day offset | Template |
|-----------|-----------|----------|
| First candling | 5 | Incubation: Day 5 Candling |
| Second candling | 13 | Incubation: Day 13 Candling |
| Lockdown | 18 | Incubation: Day 18 Lockdown |
| Hatch check | 21 | Incubation: Hatch Check |

For non-chicken species with different incubation periods, milestone days will be proportionally scaled based on the breed's `incubation_period_days` from `global_breeds`.

**Humidity log table schema:**
```sql
CREATE TABLE public.incubator_humidity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  incubator_id UUID NOT NULL REFERENCES incubators(id) ON DELETE CASCADE,
  logged_by_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  humidity_percent NUMERIC(5,2) NOT NULL,
  temperature_f NUMERIC(5,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

