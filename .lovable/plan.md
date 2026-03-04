

## Bulk Overdue Duty Management

The screenshot shows dozens of stale overdue duties piling up. Users need a way to quickly triage these without clicking through each one individually.

### Proposed Solution: Bulk Actions Bar for Overdue Duties

Add a **bulk action mode** to the Duties page that appears when overdue duties exist:

1. **"Select All Overdue" toggle** — One tap selects all overdue duty instances
2. **Individual checkboxes** — Users can also cherry-pick specific duties
3. **Bulk action buttons** (appear when items selected):
   - **"Dismiss Selected"** — Sets status to `skipped` (new status value) with a `skipped_reason` of "Bulk dismissed as overdue"
   - **"Complete Selected"** — Marks all as `completed` with `completed_at = now()` and awards points
   - **"Reschedule to Today"** — Updates `scheduled_for_date` to today's date so they appear fresh

4. **Overdue summary banner** — Shows at the top: *"You have 47 overdue duties. Select and dismiss old ones to clean up."* with a "Select All Overdue" button.

### Technical Changes

**Database migration:**
- Add `skipped` to the allowed `status` values on `duty_instances` (currently supports `pending`, `in_progress`, `completed`)
- Add `skipped_reason TEXT` column to `duty_instances`

**`src/pages/Duties.tsx`:**
- Add `selectedDuties` state (Set of IDs) and `bulkMode` toggle
- Add overdue banner with count + "Select All Overdue" button
- Add bulk action bar (fixed at bottom when selections exist) with Dismiss / Complete / Reschedule buttons
- Bulk operations use `supabase.from('duty_instances').update(...).in('id', selectedIds)`

**`src/components/duties/DutyCard.tsx`:**
- Add optional checkbox prop for bulk selection mode
- Show checkbox on left side when `bulkMode` is true

### Files to change
- **Database migration** — Add `skipped` status and `skipped_reason` column
- **`src/pages/Duties.tsx`** — Bulk selection state, overdue banner, bulk action bar
- **`src/components/duties/DutyCard.tsx`** — Optional selection checkbox

