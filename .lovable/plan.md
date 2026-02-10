
# Plan: Daily Duty Recall Prompt

## What This Does

When you open the app (or come back to it after being away), a dialog pops up showing today's pending duties as a checklist. You can:
- Tap checkboxes to mark duties as done right there
- Hit "All Done" to complete everything at once
- Toggle off "Ask me daily" -- prominently visible every time the dialog appears

No more navigating to the Duties page just to mark off your morning routine.

## How It Works

```text
User opens app / returns to Dashboard
        |
        v
Check: Has the recall dialog been shown today?
Check: Is the feature toggled ON? (localStorage)
Check: Are there pending duties for today?
        |
    All yes?
        |
        v
+------------------------------------------+
|  Good morning! Did you do these today?   |
|                                          |
|  [x] Collect Eggs (Morning)             |
|  [x] Feed & Water All Coops             |
|  [ ] Check Incubator Temps              |
|  [ ] Clean Nesting Boxes                |
|                                          |
|  [Mark Selected as Done]  [Skip for Now] |
|                                          |
|  ┌──────────────────────────────────┐    |
|  │ 🔕 Don't ask me about this      │    |
|  │    [toggle switch]               │    |
|  └──────────────────────────────────┘    |
+------------------------------------------+
```

## Implementation Details

### 1. New Component: DailyDutyRecall

**New file:** `src/components/dashboard/DailyDutyRecall.tsx`

A dialog that:
- Fetches today's `duty_instances` with status `pending` for the current farm
- Displays them as checkboxes with duty name, time window, and related asset
- "Mark Selected as Done" button batch-updates checked duties to `completed`
- "Skip for Now" dismisses until next app open/wake
- **Prominently placed toggle** at the bottom: "Don't ask me about this" with a Switch -- always visible, not hidden in settings
- Stores state in localStorage:
  - `birdbrain_duty_recall_enabled_{userId}` (boolean, default true)
  - `birdbrain_duty_recall_last_shown_{userId}` (ISO date, to show only once per day)

### 2. Show Logic

**File:** `src/pages/Dashboard.tsx`

- Import and render `DailyDutyRecall` on the Dashboard
- The component self-manages visibility:
  - Shows if: feature is enabled AND hasn't been shown today AND there are pending duties
  - Dismisses on: "Skip", "Mark Done", or toggling off
  - Uses a `visibilitychange` event listener to detect when the user "wakes" the app (switches back to the tab or unlocks phone)

### 3. Batch Complete Duties

When the user checks duties and taps "Mark Selected as Done":
- Updates each selected `duty_instance` to `status: 'completed'`, `completed_at: now()`, `completed_by_user_id: user.id`
- Updates the user's streak in `profiles` (duty_streak_current)
- Shows a toast with points earned
- Refreshes the dashboard stats

### 4. Notification Preferences Integration

**File:** `src/pages/AccountSettings.tsx`

Add a "Daily Duty Recall" toggle in the existing notification preferences section so users can also re-enable it from settings if they previously turned it off. This reads/writes the same localStorage key.

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `src/components/dashboard/DailyDutyRecall.tsx` | Create | The recall dialog component |
| `src/pages/Dashboard.tsx` | Modify | Mount the recall dialog |
| `src/pages/AccountSettings.tsx` | Modify | Add toggle in notification settings |

## Key UX Details

- The "Don't ask me" toggle is intentionally large and always visible -- not buried in a menu
- The dialog uses a bottom sheet on mobile (Drawer) for thumb-friendly interaction
- Duties are sorted by time window (morning duties first)
- If all duties are already completed for today, the dialog doesn't appear
- The dialog won't interrupt first-time users (only shows if they have active recurring duties)
