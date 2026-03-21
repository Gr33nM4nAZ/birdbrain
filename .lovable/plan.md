

## Plan: Fix Batch Actions and Integrate Candling into Duty Flow

### Issues Found

1. **"Record Hatch" and "End Batch" buttons not appearing** — The code is correct (shows when `daysUntilHatch <= 0`), but may not have deployed. However, there's also a subtle bug: the `CardDescription` import from `@/components/ui/card` is used inside `BatchCard` but never imported — it's actually missing from the import list at line 8. Let me verify... it IS imported on line 8. The real issue is likely that the latest code changes haven't been picked up. I'll add a fallback: also show "Record Hatch" when `currentDay > batch.incubation_period_days` as a safety net.

2. **"View Details" does nothing** — The dialog relies on `detailBatch` state being set, and the Dialog at line 1049 renders based on `!!detailBatch`. This should work. I'll verify the dialog isn't being blocked by the outer Dialog (Start New Batch). Since `detailBatch` Dialog uses its own state, it should be fine. May need to ensure the dialog is rendered outside of any conditional.

3. **"Log Candling" not working** — Same as above; the CandlingDialog renders conditionally at line 1347. This should work if the state is being set. Will verify no rendering issues.

4. **Candling duty (from Duties page) has no per-egg status marking** — This is the real functional gap. When you open a candling duty from the Duties page, it shows the generic duty detail view (timer, notes, checklist). It does NOT open the CandlingDialog with per-egg status marking (viable/infertile/early quit/blood ring). The infrastructure exists in `CandlingDialog` component — it just needs to be wired into `DutyDetail.tsx`.

### Changes

#### 1. Wire CandlingDialog into DutyDetail (`src/pages/DutyDetail.tsx`)
- Detect candling duties (template name contains "candling")
- When a candling duty is detected and has a `related_batch_id`, render a "Log Candling" button that opens the CandlingDialog
- The CandlingDialog already handles per-egg status marking (viable, infertile, early quit, blood ring) with notes
- After candling is complete, auto-complete the duty

#### 2. Fix "Record Hatch" visibility (`src/pages/IncubationBatches.tsx`)
- Add a secondary condition: also show when `currentDay > batch.incubation_period_days` as a safety net
- This ensures the button appears even if date calculation edge cases occur

#### 3. Verify dialog rendering for "View Details" and "Log Candling" (`src/pages/IncubationBatches.tsx`)
- Ensure the CandlingDialog and detail Dialog are not nested inside other Dialogs that could block them
- Both dialogs are already rendered at the page level (outside BatchCard), so this should be fine — will confirm no state conflicts

### Files Changed
- **`src/pages/DutyDetail.tsx`** — detect candling duties, render CandlingDialog with per-egg status marking, auto-complete after logging
- **`src/pages/IncubationBatches.tsx`** — widen "Record Hatch" button visibility condition

### Technical Notes
- CandlingDialog infrastructure is fully intact: `CANDLING_STATUSES` array includes set, viable, infertile, early_quit, blood_ring with per-egg notes
- The `incubation_batch_eggs` table has `candling_status` and `notes` columns ready
- No database changes needed

