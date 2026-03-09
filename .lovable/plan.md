

## Implement Egg Aging Logic (14-Day Auto-Transition)

### Current State
- **Function exists**: `auto_transition_old_eggs()` already transitions eggs to `farm_consumption`
- **Wrong threshold**: Currently set to **10 days**, needs to be **14 days** per Module 12 spec
- **Not scheduled**: No `pg_cron` job is running this function automatically

### Changes Required

**1. Update DB Function (Migration)**
Update `auto_transition_old_eggs()` to use 14-day threshold:
```sql
UPDATE public.eggs
SET status = 'farm_consumption', updated_at = CURRENT_TIMESTAMP
WHERE status IN ('in_carton', 'available')
  AND is_for_incubation = FALSE
  AND laid_date < (CURRENT_DATE - INTERVAL '14 days');
```
- Also clear `carton_id` and `carton_slot_number` when transitioning to free up slots

**2. Update Analytics Views**
Update `egg_freshness_analytics` and `egg_status_summary` views to use 14-day thresholds for consistency.

**3. Schedule Cron Job**
Set up `pg_cron` to run the function daily at midnight (or hourly):
```sql
SELECT cron.schedule(
  'auto-transition-old-eggs',
  '0 0 * * *',  -- Daily at midnight UTC
  $$ SELECT public.auto_transition_old_eggs(); $$
);
```

### Technical Notes
- Uses `laid_date` column (when available) rather than `created_at` for accuracy
- Respects `is_for_incubation = FALSE` to avoid auto-consuming incubation eggs
- Returns count of transitioned eggs for logging

