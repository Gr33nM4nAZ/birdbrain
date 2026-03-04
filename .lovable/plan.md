

## Problem

The Duties page uses a flat list with filter buttons that don't communicate urgency well. Even though the code sets `dateFilter` to `'all'`, the UX buries overdue duties in a long undifferentiated list. The separate DutyCalendar page splits attention. Users need a single, unified view that immediately surfaces what's overdue, what's due today, and what's coming up -- like Todoist, Google Tasks, or Apple Reminders.

## Redesign: Calendar-Driven Duties Page

Replace the current filter-based flat list with a **timeline-grouped layout** that has a week-strip calendar at the top and duties organized into day sections below.

### Layout (top to bottom)

```text
+--------------------------------------------------+
| My Duties                    [Manage Templates]   |
| Streak: 🔥 5 days                                |
+--------------------------------------------------+
| < Sun Mon [TUE] Wed Thu Fri Sat >   (week strip) |
|   dots showing duty count/status per day          |
+--------------------------------------------------+
| ⚠ OVERDUE (3)                    [Bulk Manage]   |
|   [ ] Egg Collection - Feb 28                     |
|   [ ] Feed & Water - Mar 1                        |
|   [ ] Health Check - Mar 2                        |
+--------------------------------------------------+
| TODAY - Mar 4                                     |
|   Egg Collection         [Start]                  |
|   Feed & Water           [Start]                  |
+--------------------------------------------------+
| TOMORROW - Mar 5                                  |
|   Health Check                                    |
+--------------------------------------------------+
| UPCOMING                                          |
|   Mar 6 - Egg Collection                          |
|   Mar 7 - Feed & Water                            |
+--------------------------------------------------+
```

### Key UX decisions

1. **Week strip at top** (borrowed from existing DutyCalendar) -- navigate weeks, tap a day to scroll to it. Dots indicate pending/complete/overdue per day.
2. **Duties grouped by day sections** -- "Overdue" pinned at top (red), then "Today", then future days. No more date filter buttons.
3. **Status filter stays** -- Pending/Completed/Dismissed tabs still useful to toggle what's shown within each section.
4. **Remove date filter buttons entirely** -- The calendar strip and day grouping replace them.
5. **Bulk mode stays** -- The overdue banner and bulk actions bar remain unchanged.
6. **Fetch all pending duties** -- Single query fetching all non-completed duties + completed from last 7 days, grouped client-side by date.

### Files to change

**`src/pages/Duties.tsx`** -- Major rewrite:
- Remove `dateFilter` state and related logic
- Add week-strip calendar (inline, not a separate page)
- Group fetched duties into sections: overdue, today, tomorrow, upcoming, and (if showing completed) recent
- Render each section with a sticky date header and DutyCard list
- Keep bulk mode, overdue banner, and all action handlers

**`src/components/duties/DutyFilters.tsx`** -- Remove date filter, keep only status filter.

**`src/pages/DutyCalendar.tsx`** -- Keep as-is (it serves a different month-level planning purpose), but the week strip component will be inlined into Duties.tsx.

No database changes needed.

