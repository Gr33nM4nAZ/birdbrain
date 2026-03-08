

## Fix Browser Push Notifications

### Problem
Browser push notifications only fire when `document.hidden === true` (line 178 of `useNotifications.tsx`). This means:
- If the tab is open but you're in another app (mobile), it may still report as "visible"
- If the tab is in the foreground at all, no push notification is sent
- There's no fallback (no in-app toast) when the tab IS visible

### Root Causes
1. **`document.hidden` is too restrictive** — on mobile browsers and PWAs, the visibility state can be unreliable
2. **No fallback for visible state** — when the tab is focused, the user only sees the bell badge increment silently

### Plan

**File: `src/hooks/useNotifications.tsx`** (lines 177-183)

1. **Remove the `document.hidden` gate for browser notifications** — always attempt to show the push notification. The browser/OS will handle deduplication (if the user is looking at the tab, they'll see it as a system notification AND the in-app update).

2. **Add an in-app toast fallback** — when the tab IS visible, show a sonner toast with the notification title and a "View" action, so users get immediate feedback either way.

The change is small — roughly 10 lines in the realtime callback:

```
// Current (broken for many cases):
if (document.hidden) {
  showBrowserNotification(...)
}

// Fixed:
// Always try browser notification (OS handles visibility)
showBrowserNotification(newNotification.title, { ... });

// Also show in-app toast when tab is visible
if (!document.hidden) {
  toast({ title: newNotification.title, description: newNotification.message });
}
```

3. **Deduplicate realtime subscriptions** — The `useNotifications` hook is mounted in multiple components simultaneously (`NotificationBell`, `Notifications` page, `AccountSettings`). Each creates its own realtime channel. To prevent duplicate browser notifications, extract the realtime subscription into a single global provider or add a guard (e.g., a ref-based "already shown" set keyed by notification ID).

**Approach**: Add a module-level `Set<string>` of recently-shown notification IDs in `useNotifications.tsx`. Before calling `showBrowserNotification`, check if the ID was already shown. This is lightweight and avoids a larger refactor.

### Summary of Changes
- **`src/hooks/useNotifications.tsx`**: Remove `document.hidden` gate, add toast fallback, add dedup guard
- No database or backend changes needed

