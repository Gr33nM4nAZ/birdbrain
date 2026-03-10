

## Plan: Fix Completed/Dismissed Duties Not Displaying

### Root Cause
The `sections` useMemo in `Duties.tsx` groups duties into Overdue, Today, Tomorrow, and Upcoming. Completed and skipped duties with past dates are explicitly excluded from the Overdue bucket (`status !== 'completed' && status !== 'skipped'`), and since their date is in the past, they don't match Today, Tomorrow, or Upcoming either. They vanish from the UI despite being in the fetched data.

Your data is intact — 98 completed, 12 in-progress, 14 pending duties all exist in the database.

### Fix (`src/pages/Duties.tsx`)

1. **Add a "Past / Completed" section** to the `sections` useMemo that catches completed and skipped duties with past dates:
   - New `past` array: duties where `dateStr < farmTodayDate` AND (`status === 'completed'` OR `status === 'skipped'`)
   - These are currently dropped by all existing buckets

2. **Render the new section** after the Upcoming sections, with a collapsible "Completed & Dismissed" header so it doesn't clutter the default view

3. **Also include completed/skipped duties in the Today section** — currently a duty completed today shows in Today, but this ensures consistency

### Technical Detail
In the `for (const d of duties)` loop inside `sections` useMemo, add an `else` clause for past completed/skipped:

```text
if dateStr < today AND status not completed/skipped → overdue
else if dateStr < today AND (completed OR skipped) → past   ← NEW
else if dateStr === today → today
else if dateStr === tomorrow → tomorrow  
else if dateStr > today → upcoming
```

Then render a `<DutySection title="Past" duties={sections.past} />` at the bottom.

### Files Changed
- **`src/pages/Duties.tsx`** — add `past` bucket to sections useMemo, render it in the JSX

