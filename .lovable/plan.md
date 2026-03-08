

## Monitoring & Testing Notification Delivery

### Current State

**Your batch "Spring Chicks 202601"** (started Feb 18, 21-day incubation):
- Day 5 Candling (Feb 23) — duty created ✅
- Day 13 Candling (Mar 3) — duty + notification created ✅
- **Day 18 Lockdown (today, Mar 8) — duty NOT created** ❌
- Hatch Check (Mar 11) — upcoming

**Issue found:** The `generate-daily-duties` cron job is scheduled at `0 5 * * *` (05:00 UTC) and the job exists, but no edge function logs are available and today's Lockdown duty was never created. This suggests the cron job may be failing silently or the edge function isn't being invoked successfully.

There is **no candling duty scheduled for tomorrow** — the next milestone is Hatch Check on Mar 11.

### Plan (3 parts)

**1. Manually trigger the daily duties function now**
- Call the `generate-daily-duties` edge function directly to create today's missing Lockdown duty and notification
- This also tests that the function works end-to-end

**2. Insert a test notification for browser push verification**
- Insert a test notification row into the `notifications` table for your user
- If your browser tab is open (even in background), the Supabase Realtime subscription will pick it up and fire a browser notification via the Web Notifications API
- This confirms: database → Realtime → `useNotifications` hook → `showBrowserNotification()`

**3. Verify browser permission**
- Add a small diagnostic step: after inserting the test notification, guide you to check `Notification.permission` in the browser console
- If it's `"default"`, the NotificationPermissionBanner should be visible on the dashboard — click "Enable"
- If it's `"denied"`, you'll need to reset it in browser site settings

### What to Check After

| Check | How |
|-------|-----|
| Cron job ran | Query `duty_instances` for today's Lockdown duty |
| Notification created | Query `notifications` for today's entries |
| Browser notification | Tab must be open but can be hidden; native OS notification should appear |
| Email notification | Check inbox for milestone email from `send-notification-email` function |

### No Code Changes
This is a diagnostic/testing task. I'll invoke the edge function directly and insert a test notification row — no file edits needed.

