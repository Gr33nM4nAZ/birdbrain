

## Plan: Fix Completed Duties History View

### Problem
When the "Completed" status filter is selected, the week strip day selection still applies, so only completed duties for the selected day (or the current week) are shown. There's no way to browse the full history of completed duties across all dates. Additionally, the date filter row (Today / This Week / All Time) competes with the week strip — when "All Time" is selected the query fetches everything, but the week strip day selection then filters it back down client-side.

### Fix (`src/pages/Duties.tsx`)

1. **When `statusFilter` is `completed` or `skipped`, ignore the week strip day selection** — set `showFilteredByDay` to false so the sectioned view is used instead of the single-day view.

2. **When `statusFilter` is `completed` or `skipped`, auto-set `dateFilter` to `'all'`** so the query fetches all historical data, not just today or this week.

3. **Replace the sectioned view with a flat chronological list when viewing completed/skipped duties** — group all duties by date (most recent first) and render each date as a `DutySection`. No overdue/today/tomorrow/upcoming split needed for history. This gives a scrollable list of all completed duties grouped by date.

4. **Clear `selectedDate` when switching to completed/skipped filter** so the week strip doesn't accidentally constrain the view.

### Implementation Detail

In the `fetchDuties` function, the query already respects `statusFilter` and `dateFilter`. The main change is:
- In the `useEffect` or `onStatusChange` handler: when status becomes `completed` or `skipped`, force `dateFilter = 'all'` and `selectedDate = null`
- In the render logic: when `statusFilter === 'completed' || statusFilter === 'skipped'`, render a flat date-grouped list from `duties` (sorted by `scheduled_for_date` descending) instead of the overdue/today/tomorrow sections
- Each date group becomes a `DutySection` with the formatted date as title

### Files Changed
- **`src/pages/Duties.tsx`** — add history list mode for completed/skipped filters, clear day selection on filter change

