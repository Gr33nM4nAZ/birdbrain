

## Browser Push Notifications for BirdBrain

### Reminder
Set up email domain (birdbrain.site sender) after this feature is complete.

### Overview
When the app receives a new notification via the existing Supabase realtime subscription, we'll also show a native browser push notification (if the user has granted permission). This uses the **Web Notifications API** -- no external push service needed since the app is already open and listening via realtime.

### Changes

**1. Create `src/hooks/useBrowserNotifications.ts`**
- New hook that manages browser notification permission state
- Exports `requestPermission()` function and current `permission` status
- Exposes `showNotification(title, options)` to trigger a browser notification
- Uses the standard `Notification` Web API (not Push API -- simpler, no server setup needed)

**2. Update `src/hooks/useNotifications.tsx`**
- Import and use `useBrowserNotifications`
- In the realtime INSERT handler (line ~170), after updating state, call `showNotification()` with the new notification's title/message
- Only fires when the tab is not focused (using `document.hidden`) so users aren't double-notified

**3. Create `src/components/NotificationPermissionBanner.tsx`**
- A dismissible banner shown when permission is `'default'` (not yet asked)
- Friendly message: "Enable notifications to stay updated on your farm activities"
- "Enable" button calls `requestPermission()`
- "Not now" dismisses (stores dismissal in localStorage so it doesn't reappear for 7 days)

**4. Add banner to `src/components/AppLayout.tsx`**
- Render `NotificationPermissionBanner` at the top of the layout for logged-in users

**5. Update `public/sw-custom.js`**
- Add a `notificationclick` event listener so clicking a browser notification navigates to the relevant page (using the notification's `data.url`)

### How it works
```text
User grants permission → stored in browser
          ↓
Realtime INSERT fires → useNotifications handler
          ↓
Tab hidden? → Show browser Notification via SW
          ↓
User clicks notification → navigates to action_url
```

### No database changes needed
The existing `notifications` table and realtime subscription handle everything. This is purely a frontend feature using the browser's built-in Notification API.

