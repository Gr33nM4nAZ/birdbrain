

## Fix Duties Page: Default Filter & Bulk Manage

### Issues
1. **Status filter defaults to `'pending'`** (line 40 of Duties.tsx) — should default to `'all'`
2. **Date filter (Today / This Week / All Time) is missing** — the `DutyDateFilter` type exists in DutyFilters.tsx but was never wired up. It needs to be added back with default `'all'` (All Time)
3. **Bulk Manage button only shows in the Overdue section** (lines 318-336) — it should be accessible at the page level so you can bulk-manage any duties, not just overdue ones

### Changes

**`src/pages/Duties.tsx`**:
- Change default `statusFilter` from `'pending'` to `'all'`
- Add `dateFilter` state defaulting to `'all'`
- Pass `dateFilter` and `onDateChange` to `DutyFilters`
- Apply date filtering to the query (today only, this week, or no date constraint)
- Move the Bulk Manage button from the Overdue section header up to the page-level header area (next to "Templates" button), so it works across all sections

**`src/components/duties/DutyFilters.tsx`**:
- Add the date filter row (Today / This Week / All Time) next to the status filter pills
- Accept `dateFilter` and `onDateChange` props
- Render both filter groups in a single row

