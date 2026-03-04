

## Problem

The `generate-daily-duties` function inserts into the `notifications` table (in-app bell) for incubation milestones, but never invokes the `send-notification-email` edge function. The email function exists and works for duty assignments, but milestone duties bypass it entirely.

## Fix

Add a call to `send-notification-email` inside `generate-daily-duties/index.ts`, right after the notification insert block. For each incubation milestone notification created, invoke the email function with `type: 'duty_reminder'` and the relevant duty data.

### Changes

**`supabase/functions/generate-daily-duties/index.ts`** — After the notification insert succeeds, loop through the created notifications and call the `send-notification-email` function for each farm owner:

```typescript
// After notification insert succeeds
for (const duty of dutiesToCreate) {
  try {
    await fetch(
      `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-notification-email`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({
          type: "duty_reminder",
          userId: farm.owner_user_id,
          data: {
            dutyName: duty.notes,  // e.g. "Day 18 Lockdown for Spring Chicks"
            farmName: farmName,
          },
        }),
      }
    );
  } catch (emailErr) {
    console.error("Failed to send milestone email:", emailErr);
  }
}
```

This reuses the existing `send-notification-email` function which already handles user preference checks (`email_duty_reminders`), email template rendering, and Resend delivery.

### Files to change
- `supabase/functions/generate-daily-duties/index.ts` — Add email invocation after milestone notification insert
- Redeploy both `generate-daily-duties` and `send-notification-email`

