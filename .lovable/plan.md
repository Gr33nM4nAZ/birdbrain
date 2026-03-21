

## Plan: Fix brooder_chicks farm_breed_id NOT NULL constraint

### Problem
The `brooder_chicks.farm_breed_id` column is `NOT NULL` in the database, but batches don't always have a breed assigned. The previous code fix changed `''` to `null`, which now hits the NOT NULL constraint instead of the UUID parse error.

### Fix
1. **Database migration**: `ALTER TABLE brooder_chicks ALTER COLUMN farm_breed_id DROP NOT NULL;`
2. No code changes needed — the `null` fallback from the previous fix is correct.

### Files Changed
- **Database migration only** — make `farm_breed_id` nullable on `brooder_chicks`

