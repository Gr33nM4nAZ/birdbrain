

## Plan: Fix Hatch Date and Clean Up Data

### Data Corrections (all via database updates)

#### 1. Fix hatch date to March 11
- Update `brooder_batches` row `7ec45762` → `start_date = '2026-03-11'`
- Update all 8 `brooder_chicks` → `hatch_date = '2026-03-11'`

#### 2. Delete 3 orphan brooder_batches
- Remove empty brooder_batches `0633fdd1`, `db52a8f1`, `b6c62669` (created from failed save attempts, have 0 chicks)

#### 3. Link chicks to incubation batch and update counts
- Update `brooder_batches` row `7ec45762` → `incubation_batch_id = 'fc8c4e34-cf2b-4751-8859-d32c335d1d8f'`
- Update `incubation_batches` row `fc8c4e34` → `total_hatched = 8`, `status = 'hatched'`
- This makes the batch show 10 eggs set, 8 hatched → 2 remaining

### How the "2 eggs" question works
The incubation batch has `total_eggs_set = 10`. Once `total_hatched` is updated to 8, the UI will correctly show 2 eggs still in incubation. Whether the batch status should be `hatched` or remain `set` depends on your intent — I'll set it to `hatched` since chicks have come out.

### Files Changed
- **Database only** — no code changes needed. All updates via SQL.

